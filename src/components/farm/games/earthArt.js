/* ====================================================================
   EARTH ART — what lies below the farm
   --------------------------------------------------------------------
   Framework-free. A cut through the ground: soil with roots, clay with old
   pots, sand with the bones of something big, slate with a river, a layer
   full of crystals, warm black stone, and at the bottom a cave full of gold.
   There are two pictures of it: as a lantern shows it, and as it is without
   one. Lamps uncover the first one on top of the second (mine.js).
   Row 0 is the grass; what is above it has negative rows.
   ==================================================================== */

import { bayer } from "../../pixelArt.js";
import {
  TAU,
  ball,
  box,
  clamp,
  fractal,
  makeCanvas,
  pack,
  paintPixels,
  pick,
  ramp,
  rasterise,
  rgb,
  seeded,
  valueNoise,
  withOutline,
} from "../../scene/pixelTools.js";
import { oneCloud } from "../../scene/sky.js";
import { BARN, LEAF, TIN, TRIM, WATER, WOOD, atNight } from "../palette.js";
import { figure } from "./figure.js";

/** Where the hard rock begins, and with it the digging: this is how deep somebody without any points is. */
export const BASE = 108;
/** What is below everything: so much rock, and under it a cave of that height. */
export const ROOF = 7;
export const CAVE = 45;

/** Where the layers of the hard rock begin if the roof of the cave is `deep` below BASE. */
export const strata = (deep) => ({
  river: [Math.round(BASE + deep * 0.13), Math.round(BASE + deep * 0.13 + clamp(deep * 0.13, 9, 24))],
  crystals: BASE + deep * 0.36,
  embers: BASE + deep * 0.7,
  cave: Math.round(BASE + deep + ROOF),
  end: Math.round(BASE + deep + ROOF + CAVE),
});

/** The layers by lantern light, from light to dark. */
const SOIL = ["#b98350", "#9c683c", "#7f512f", "#633d24", "#4a2b1a"];
const CLAY = ["#e2a06c", "#cb8453", "#ad6940", "#8c5033", "#6b3b27"];
const SAND = ["#f0d59c", "#ddb97b", "#c29a5e", "#a07a48", "#7b5b37"];
const SLATE = ["#aebfc6", "#8da2ad", "#6f8593", "#556877", "#3f4e5e"];
const VIOLET = ["#bda2d8", "#9a80bd", "#7a639d", "#5e4a7e", "#45355f"];
const EMBER = ["#bb7a62", "#985a4c", "#77423d", "#593133", "#3f252b"];
/** What shines by itself: by lantern light, and in the dark. */
const SHINES = {
  hot: ["#ffd27a", "#ffb04d"],
  warm: ["#ff8f3f", "#e0622c"],
  glow: ["#c9502c", "#8c2f2a"],
  ice0: ["#efffff", "#c8f6fb"],
  ice1: ["#9deef5", "#5cc4da"],
  ice2: ["#48bcd6", "#2b87a8"],
  rose0: ["#ffe9fb", "#f4c3ee"],
  rose1: ["#f3a0e2", "#c66fc0"],
  rose2: ["#c866bd", "#8f4396"],
  moss0: ["#e9ffd9", "#c9f2ad"],
  moss1: ["#a6e888", "#6cb768"],
  moss2: ["#5cb765", "#3a7d50"],
  gold: ["#fffbe6", "#e8c877"],
};
/** Crystals: glint, light, mid, and the line around them. */
const CRYSTAL = ["ice", "rose", "moss"].map((name, k) => [
  ...[0, 1, 2].map((i) => SHINES[name + i][0]),
  ["#1f4f6b", "#5b2a63", "#2a5a3c"][k],
]);

/* ---- light and dark ---- */

const inkOf = (hex) => pack(...rgb(hex));
const channels = (v) => [v & 255, (v >> 8) & 255, (v >> 16) & 255];
/** What a colour becomes without a lamp, unless it shines by itself. */
function dimmer(mul, add) {
  const known = new Map(Object.values(SHINES).map(([lit, dark]) => [inkOf(lit), inkOf(dark)]));
  return (v) => {
    let d = known.get(v);
    if (d === undefined) {
      d = pack(...channels(v).map((c, i) => Math.round(c * mul[i] + add[i])));
      known.set(v, d);
    }
    return d;
  };
}
const DIM = {
  day: dimmer([0.37, 0.35, 0.47], [15, 12, 30]),
  night: dimmer([0.27, 0.28, 0.42], [13, 11, 30]),
  cave: dimmer([0.1, 0.1, 0.17], [17, 13, 32]), // nobody is to see beforehand what is in there
};

/** The same picture without a lantern: `where` = "day", "night" or "cave". */
export function unlit(picture, where) {
  const { width, height } = picture;
  const canvas = makeCanvas(width, height);
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(picture, 0, 0);
  const img = ctx.getImageData(0, 0, width, height);
  const buf = new Uint32Array(img.data.buffer);
  for (let i = 0; i < buf.length; i++) if (buf[i] >>> 24 > 127) buf[i] = DIM[where](buf[i]);
  ctx.putImageData(img, 0, 0);
  return canvas;
}

/* ---- the ground ---- */

/** Stones that fit together: finds the one at a point, and how far its edge is. */
function cobbles(seed, size) {
  const random = Float32Array.from({ length: 8192 }, seeded(seed));
  const hash = (x, y, k) => random[((((x & 63) * 64 + (y & 63)) << 1) + k) & 8191];
  const found = { edge: 0, tone: 0, rise: 0 };
  return (x, y) => {
    const gx = Math.floor(x / size);
    const gy = Math.floor(y / size);
    let near = 99;
    let next = 99;
    for (let j = gy - 1; j <= gy + 1; j++)
      for (let i = gx - 1; i <= gx + 1; i++) {
        const dx = x / size - i - hash(i, j, 0);
        const dy = y / size - j - hash(i, j, 1);
        const d = dx * dx + dy * dy;
        if (d < near) {
          next = near;
          near = d;
          found.tone = hash(j, i, 1);
          found.rise = dx * 0.5 + dy; // below 0 on the upper left of the stone
        } else if (d < next) next = d;
      }
    found.edge = Math.sqrt(next) - Math.sqrt(near);
    return found;
  };
}

/**
 * The earth, from the sky above the farm to the bottom of the cave.
 * @param {object} size
 * @param {number} size.W
 * @param {number} size.sky How many rows there are above the grass.
 * @param {number} size.deep How far below BASE the rock ends.
 * @param {boolean} size.night
 * @param {(ctx: object) => void} size.furnish Puts things into it, before it gets dark (row 0 is the grass).
 * @returns {{lit: HTMLCanvasElement, dark: HTMLCanvasElement, work: (bands: number) => void, ready: () => number}}
 *   The pictures begin at row `-sky`, and whoever draws into them counts from the grass as well. They are painted
 *   from above to below, a few bands with every call of `work`; `ready` = down to which row there is something.
 */
export function createEarth({ W, sky, deep, night, furnish }) {
  const at = strata(deep);
  const H = sky + at.end;
  const lit = makeCanvas(W, H);
  const dark = makeCanvas(W, H);
  const extras = makeCanvas(W, H);
  const xc = extras.getContext("2d", { willReadFrequently: true }); // (its pixels are needed for every band)
  xc.translate(0, sky);
  furnish(xc);

  const fine = valueNoise(seeded(7), 64);
  const wide = valueNoise(seeded(3), 16);
  const facets = cobbles(5, 7);
  const lumps = cobbles(9, 10);
  const layers = [
    { from: 0, tones: ramp(SOIL, 7), bend: 15 },
    { from: 19, tones: ramp(CLAY, 7), bend: 15 },
    { from: 51, tones: ramp(SAND, 7), bend: 15 },
    { from: BASE - 5, tones: ramp(SLATE, 7), bend: 12 },
    { from: at.crystals, tones: ramp(VIOLET, 7), bend: Math.min(15, deep * 0.12) },
    { from: at.embers, tones: ramp(EMBER, 7), bend: Math.min(15, deep * 0.1) },
  ];
  const [hot, warm, glow] = [SHINES.hot, SHINES.warm, SHINES.glow].map(([hex]) => inkOf(hex));

  /** The colour of the ground at a point. */
  const ground = (x, y) => {
    const wave = wide(x / 38, y / 90) - 0.5; // no layer is flat
    let k = layers.length - 1;
    while (k && y + wave * layers[k].bend < layers[k].from) k--;
    const bend = wave * layers[k].bend;
    const down = y + bend - layers[k].from;
    const grain = fine(x / 2.6, y / 2) - 0.5;
    let v;
    if (k === 0) v = 0.42 + (fractal(fine, x / 7, y / 4, 3) - 0.5) * 1.1;
    else if (k === 1) v = 0.4 + (fine(3, (y + bend * 1.6 + wide(x / 12, 5) * 5) / 2.7) - 0.5) * 0.75 + grain * 0.22;
    else if (k === 2) v = 0.36 + (fine(9, (y + bend * 1.3 + wide(x / 15, 9) * 4) / 1.7) - 0.5) * 0.6 + grain * 0.3;
    else if (k === 3) {
      // plates on top of each other, a little tilted
      const plate = (y * 1.05 + x * 0.24 + (wide(x / 9, y / 7) - 0.5) * 9) / 6.5;
      const f = plate - Math.floor(plate);
      v = 0.22 + f * 0.42 + (fine(Math.floor(plate) * 3.7, x / 15) - 0.5) * 0.5 + grain * 0.14;
    } else {
      const stone = k === 4 ? facets(x, y) : lumps(x, y * 1.15);
      if (stone.edge < (k === 4 ? 0.07 : 0.12)) {
        // here and there it is still hot between the stones
        const heat = k === 5 ? wide(x / 14, y / 10) - 0.62 + (down / deep) * 0.2 : -1;
        if (heat > 0) return heat < 0.05 || stone.edge > 0.09 ? glow : heat < 0.12 || stone.edge > 0.05 ? warm : hot;
        v = 0.93;
      } else v = 0.3 + stone.tone * 0.3 + stone.rise * 0.34 + grain * 0.12;
    }
    if (k && down < 2.2) v += 0.3 - down * 0.1; // the seam between two layers
    return pick(layers[k].tones, clamp(v, 0, 1), x, y);
  };

  const dim = DIM[night ? "night" : "day"];
  /** Near the grass some of the daylight (or of the moon) gets in. */
  const dayIn = (v, f) => {
    const d = channels(dim(v));
    return pack(...channels(v).map((c, i) => Math.round(d[i] + (c - d[i]) * f)));
  };

  let done = 0;
  const [lc, dc] = [lit, dark].map((picture) => picture.getContext("2d"));
  for (const ctx of [lc, dc]) ctx.translate(0, sky);
  /** Paint the next few rows of both pictures. */
  const band = () => {
    const rows = Math.min(16, H - done);
    const patch = makeCanvas(W, rows);
    const ctx = patch.getContext("2d", { willReadFrequently: true });
    const rock = ctx.createImageData(W, rows);
    const buf = new Uint32Array(rock.data.buffer);
    for (let y = 0, i = 0; y < rows; y++)
      for (let x = 0; x < W; x++, i++) if (y + done >= sky) buf[i] = ground(x, y + done - sky);
    ctx.putImageData(rock, 0, 0);
    ctx.drawImage(extras, 0, -done);
    lc.drawImage(patch, 0, done - sky);
    const all = ctx.getImageData(0, 0, W, rows);
    const pixels = new Uint32Array(all.data.buffer);
    for (let y = Math.max(0, sky - done); y < rows; y++) {
      const row = y + done - sky;
      const day = (1 - row / 46) * (night ? 0.5 : 0.85);
      const way = row > at.cave ? DIM.cave : dim;
      for (let i = y * W; i < y * W + W; i++) pixels[i] = day > 0 ? dayIn(pixels[i], day) : way(pixels[i]);
    }
    ctx.putImageData(all, 0, 0);
    dc.drawImage(patch, 0, done - sky);
    done += rows;
  };
  return {
    lit,
    dark,
    ready: () => done - sky,
    work(bands) {
      for (let k = 0; k < bands && done < H; k++) band();
    },
  };
}

/** A mask for light that comes to an end: white dots, as dense as `dense(x, y)` (0 … 1) says. */
export function paintFray(w, h, dense) {
  const canvas = makeCanvas(w, h);
  const white = pack(255, 255, 255);
  paintPixels(canvas.getContext("2d"), w, h, (x, y) => (bayer(x, y) < dense(x, y) ? white : 0));
  return canvas;
}

/** Something that is always the same for a row: 0 … 1. */
const chance = (row, k) => (Math.imul(row + k * 57 + 1, 2654435761) >>> 20) / 4096;
export const TIMBER = {
  lit: ["#e8bd7c", "#c98f50", "#8d5a30", "#5c381f"],
  dark: ["#5b4a55", "#4a3a49", "#352a3c", "#241d30"],
};
const CUT = {
  lit: { back: "rgb(38 17 26 / .56)", corner: "rgb(26 10 20 / .5)", edge: "rgb(255 238 200 / .55)" },
  dark: { back: "rgb(9 7 24 / .5)", corner: "rgb(7 5 18 / .5)", edge: "rgb(170 180 235 / .17)" },
};
/**
 * A shaft gets deeper: rows `y0` to `y1` of it, in one of the two pictures of the earth.
 * @param {object} ctx Row 0 is the grass.
 * @param {{x: number, w: number}} shaft
 * @param {number} y0
 * @param {number} y1
 * @param {"lit" | "dark"} which
 * @param {[number, number]} river Where it goes through the river, it is boarded up.
 */
export function carve(ctx, { x, w }, y0, y1, which, [r0, r1]) {
  const wood = TIMBER[which];
  const { back, corner, edge } = CUT[which];
  for (let y = y0; y < y1; y++) {
    const wet = y >= r0 - 4 && y <= r1 + 2;
    const left = x - (!wet && chance(y >> 1, x) < 0.35 ? 1 : 0);
    const right = x + w + (!wet && chance(y >> 1, x + 1) < 0.35 ? 1 : 0);
    if (wet) {
      const board = (y - r0 + 40) % 5;
      box(ctx, left, y, right - left, 1, wood[board === 0 ? 1 : board === 4 ? 3 : 2]);
      box(ctx, left, y, 1, 1, wood[3]);
      box(ctx, right - 1, y, 1, 1, wood[3]);
      if (board === 2) for (const at of [left + 2, right - 3]) box(ctx, at, y, 1, 1, wood[0]);
      continue;
    }
    box(ctx, left, y, right - left, 1, back);
    box(ctx, left, y, 1, 1, corner);
    box(ctx, right - 1, y, 1, 1, corner);
    box(ctx, left - 1, y, 1, 1, edge);
    box(ctx, right, y, 1, 1, edge);
    // a ladder on the right, and a beam now and then
    const beam = (((y - 26) % 38) + 38) % 38;
    if (beam < 3) {
      box(ctx, left, y, right - left, 1, wood[beam + 1]);
      continue;
    }
    if (beam < 7) {
      box(ctx, left, y, 7 - beam, 1, wood[2]);
      box(ctx, right - 7 + beam, y, 7 - beam, 1, wood[3]);
    }
    if (y < 1) continue;
    if (y % 4 === 1) box(ctx, right - 6, y, 5, 1, wood[1]);
    box(ctx, right - 6, y, 1, 1, wood[2]);
    box(ctx, right - 2, y, 1, 1, wood[2]);
  }
}

/** What the mole leaves behind: a tunnel from `x` on, `w` wide, with its middle at `y`. */
export function bore(ctx, x, y, w, which) {
  const { back, corner, edge } = CUT[which];
  for (let i = x; i < x + w; i++) {
    const up = y - 6 - (chance(i >> 1, 3) < 0.4 ? 1 : 0);
    const down = y + 6 + (chance(i >> 1, 4) < 0.4 ? 1 : 0);
    box(ctx, i, up, 1, down - up, back);
    box(ctx, i, up, 1, 1, corner);
    box(ctx, i, up - 1, 1, 1, edge);
    box(ctx, i, down, 1, 1, edge);
  }
}

/* ---- what is in it ---- */

/** A line that gets thinner from a to b, two tones. */
function twig(ctx, x0, y0, x1, y1, r0, r1, [light, dark]) {
  const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0));
  for (let k = 0; k <= n; k++) {
    const f = k / n;
    const r = Math.max(1, Math.round(r0 + (r1 - r0) * f));
    const x = x0 + (x1 - x0) * f - r / 2;
    const y = y0 + (y1 - y0) * f;
    box(ctx, x, y, r, 1, dark);
    box(ctx, x, y, Math.max(1, r - 1), 1, light);
  }
}

/** The roots of a tree or a bush. */
function roots(ctx, x, y, long, wide, rnd, tones, angle = Math.PI / 2) {
  if (long < 4) return;
  const bend = angle + (rnd() - 0.5) * 0.9;
  const [x1, y1] = [x + Math.cos(bend) * long, y + Math.sin(bend) * long];
  twig(ctx, x, y, x1, y1, wide, wide * 0.6, tones);
  roots(ctx, x1, y1, long * 0.72, wide * 0.6, rnd, tones, bend + 0.35);
  roots(ctx, x1, y1, long * (0.5 + rnd() * 0.25), wide * 0.5, rnd, tones, bend - 0.5 - rnd() * 0.4);
}

/** A stone in the ground. */
function pebble(ctx, x, y, w, h, [light, mid, dark]) {
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const [dx, dy] = [((i + 0.5) / w) * 2 - 1, ((j + 0.5) / h) * 2 - 1];
      if (dx * dx + dy * dy > 1.05) continue;
      box(ctx, x + i, y + j, 1, 1, dx + dy * 1.4 < -0.7 ? light : dx + dy * 1.4 > 0.75 ? dark : mid);
    }
}

// prettier-ignore
const FINDS = {
  pot: ["  OOOOO  ", "   ooo   ", "  OOOoo  ", " OWOOOoo ", "OWOOOOooo", "oRrRrRrRo", "OOOOOoooo", " OOOOooo ", "  Ooooo  ", "   ooo   "],
  boot: ["BBBBB   ", "BbBBb   ", "BBBBb   ", "BbBBb   ", "BBBBbb  ", "BBBBBBb ", "BBBBBBBb", "kkkkkkkk", "kk  kkkk"],
  key: [" YYY       ", "Y   YYYYYYY", "Y   yyyyYyY", " YYy    y y"],
  bottle: ["  b  ", "  G  ", "  G  ", " GWg ", "GWPPg", "GWPPg", "GGPPg", "GGGgg", " ggg "],
  shell: ["   SSSS   ", "  SsSsSS  ", " SsWWWsSs ", "SsWSssWsSs", "SSWsSSsWsS", "SsWSsWsWSs", "SSsWWWsSsS", " SsSssSSs ", "  SSsSSs  ", "   ssss   "],
  shroom: [" CCC ", "CDCDC", "CCCCC", " WWw ", "  Ww "],
  fish: ["      W       ", "     W  W     ", "   WWWWWWW   W", " WWkWWwWwWwWWW", "WWWWWWWWWWWWW ", " wWWWWwWwWwWWW", "   wWWwWWw   W", "     w  w     "],
};
const FIND_PAINT = {
  O: "#f0a865", o: "#b86a3c", R: "#d9503a", r: "#fff0d0", W: "#fff6df", w: "#cdb58c",
  B: "#8a5a36", b: "#5e3a24", k: "#3c2618", Y: "#ffd45c", y: "#c98f2e", G: "#8fd3a0", g: "#4c8f6d", P: "#fbe9c0",
  S: "#dcb98a", s: "#a37d52", C: SHINES.ice1[0], D: SHINES.ice0[0],
}; // prettier-ignore

const BONE = ["#fff8e4", "#f0e2bd", "#d0ba8d", "#a08a62"];
// prettier-ignore
const SKULL = [
  "     WWWWWWWWW            ",
  "   WWWWWWWWWWWWWW         ",
  "  WWWKKKWWWWWWWWWWWW      ",
  " WWWKKKKKWWWWWWKKWWWWW    ",
  " WWWWKKKWWWWWWWWKWWWWWW   ",
  " wWWWWWWWWWWWWWWWWWWWWWW  ",
  " wWWWWWwwWWWWWWWWWWWWWWw  ",
  "  wWWWw  WWwWWwWWwWWwWw   ",
  "  wWWWw   K  K  K  K  K   ",
  "   WWWWw                  ",
  "   wWWWWw  W  W  W  W     ",
  "    WWWWWWWWWWWWWWWWWw    ",
  "     wWWWWWWWWWWWWWww     ",
  "       wwwwwwwwwww        ",
];
/** The skeleton of a dinosaur, 118 × 46, looking to the left. */
function paintBones() {
  const spine = (f) => [26 + f * 86, 14 - Math.sin(f * 2.5) * 6 + f * f * 26];
  const line = "#6e5233";
  const bone = (from, to) => ({ from, to, tones: BONE });
  const ribs = [0, 1, 2, 3, 4, 5, 6].map((k) => {
    const [x, y] = spine(0.16 + k * 0.055);
    const long = 11 + Math.sin(k * 0.55) * 5;
    const mid = [x + 3.4, y + long * 0.6, 1.1];
    return { limbs: [bone([x, y + 1, 1.2], mid), bone(mid, [x + 0.6, y + long, 0.8])], edge: line };
  });
  const back = Array.from({ length: 21 }, (_, k) => {
    const [x, y] = spine(k / 20);
    const r = 2.3 - Math.max(0, k - 8) * 0.12;
    return { limbs: [bone([x, y - r, r * 0.6]), bone([x, y, r])], edge: k % 2 ? line : BONE[3] };
  });
  const picture = figure(118, 46, line, [
    {
      limbs: [
        bone([74, 17, 2.2], [66, 28, 1.8]),
        bone([66, 28, 1.8], [73, 38, 1.4]),
        bone([73, 39, 1.5], [65, 41, 1.2]),
      ],
    },
    { limbs: [bone([40, 17, 1.5], [36, 24, 1.2]), bone([36, 24, 1.2], [31, 23, 0.9])] },
    ...ribs,
    ...back,
    {
      limbs: [bone([80, 18, 2.3], [88, 29, 2]), bone([88, 29, 2], [82, 40, 1.6]), bone([82, 41, 1.7], [73, 43, 1.3])],
      edge: line,
    },
  ]);
  const skull = withOutline(rasterise(SKULL, { W: BONE[0], w: BONE[2], K: "#7a5c3b" }), line);
  picture.getContext("2d").drawImage(skull, 0, 6);
  return picture;
}

/** One crystal: from its foot at x/y it grows `long` in a direction, `w` thick, with a point. */
function crystal(ctx, x, y, angle, long, w, [glint, light, mid, line]) {
  const [ux, uy] = [Math.cos(angle), Math.sin(angle)];
  const tip = w * 0.9;
  /** How far to the side a point lies in it (-1 … 1), or null if it lies outside. */
  const inside = (px, py) => {
    const along = (px - x) * ux + (py - y) * uy;
    const across = -(px - x) * uy + (py - y) * ux;
    const half = along > long - tip ? ((long - along) / tip) * (w / 2) : w / 2;
    return along >= -1 && along <= long && Math.abs(across) <= half ? across / (w / 2) : null;
  };
  const reach = long + w;
  for (let j = Math.floor(y - reach); j <= y + reach; j++)
    for (let i = Math.floor(x - reach); i <= x + reach; i++) {
      const at = inside(i + 0.5, j + 0.5);
      if (at !== null) box(ctx, i, j, 1, 1, at < -0.45 ? light : at < -0.1 ? glint : at < 0.45 ? light : mid);
      else if (
        inside(i + 1.5, j + 0.5) !== null ||
        inside(i - 0.5, j + 0.5) !== null ||
        inside(i + 0.5, j + 1.5) !== null ||
        inside(i + 0.5, j - 0.5) !== null
      )
        box(ctx, i, j, 1, 1, line);
    }
}

/** A few crystals that grow from the same place in one direction; returns where the longest one ends. */
function crystals(ctx, x, y, size, angle, kind, rnd) {
  const n = 3 + Math.round(rnd() * 2);
  const [sx, sy] = [Math.cos(angle + Math.PI / 2), Math.sin(angle + Math.PI / 2)];
  for (let k = 0; k < n; k++) {
    const off = (k - (n - 1) / 2) * 0.42 + (rnd() - 0.5) * 0.15;
    const long = size * (1 - Math.abs(off) * 0.55) * (0.8 + rnd() * 0.3);
    const [px, py] = [x + sx * off * size * 0.3, y + sy * off * size * 0.3];
    crystal(ctx, px, py, angle + off, long, Math.max(2.4, size * 0.3), CRYSTAL[kind % 3]);
  }
  return [x + Math.cos(angle) * size * 0.75, y + Math.sin(angle) * size * 0.75];
}

/** Gold, as high as `high(x)` in every column, down to row `foot`. */
function gold(ctx, W, foot, high, rnd) {
  for (let x = 0; x < W; x++) box(ctx, x, foot - high(x), 1, high(x) + 1, "#d08a2a");
  for (let k = 0; k < W * 1.6; k++) {
    const x = Math.floor(rnd() * W);
    const h = high(x + 1);
    const y = Math.round(foot - h + rnd() ** 1.4 * h);
    const near = (y - foot + h) / Math.max(1, h); // the lower, the more in the shade
    box(ctx, x, y + 1, 3, 1, near > 0.6 ? "#8f5518" : "#b56d1e");
    box(ctx, x, y, 3, 1, near < 0.25 ? "#ffe582" : near < 0.7 ? "#ffcb45" : "#e8a733");
    if (rnd() < 0.09) box(ctx, x + 1, y, 1, 1, SHINES.gold[0]);
  }
}

// prettier-ignore
const TREASURE = {
  chest: ["   bbbbbbbbbb   ", "  bBBBBYBBBBBb  ", " bBBBBBYBBBBBBb ", " bBBBBBYBBBBBBb ", " YYYYYYYYYYYYYY ", "  wYgYRYgYwYGY  ", " YYYYYYYYYYYYYY ", " BBBBBYYYBBBBBb ", " BBBBBYKYBBBBBb ", " BBBBBBYBBBBBbb ", " bbbbbbbbbbbbbb "],
  egg: ["  YY  ", " YWYy ", "YWYYYy", "YYYYYy", "YYYYyy", " yyyy "],
  cup: ["YYYYY", "YWYyy", "YYYyy", " Yyy ", "  y  ", " YYy "],
};
const TREASURE_PAINT = {
  b: "#6b3b20", B: "#a8622f", Y: "#ffd34e", y: "#d08a2a", W: "#fffbe6", w: "#efffff", g: "#6fe0ee", R: "#f0527c",
  G: "#8fe07a", K: "#4a2a18",
}; // prettier-ignore

/** How high the gold lies at x, above the bottom of the cave; the highest heap is where somebody will land. */
export const heapOf = (W, summit, wide) => (x) =>
  Math.round(
    5.5 +
      9 * Math.exp(-(((x - summit) / wide) ** 2)) +
      3 * Math.exp(-(((x - W * 0.93) / 26) ** 2)) +
      Math.sin(x / 9) * 1.1 +
      Math.sin(x / 3.7) * 0.6,
  );

/** The cave, in its own light. */
function paintCave(ctx, W, { cave, end }, summit, wide, rnd) {
  const air = ramp(["#fffdf0", "#fff2be", "#ffdf8c", "#fabd60", "#e4904b", "#b8613e", "#8d4638"], 19);
  const noise = valueNoise(rnd, 16);
  const stones = cobbles(21, 13);
  const edge = (x) => 1.5 + Math.sin(x / 7 + 1) * 1.3 + Math.sin(x / 2.9) * 0.9;
  const cx = clamp(summit, W * 0.2, W * 0.42) + 18;
  const wall = makeCanvas(W, end - cave + 4);
  paintPixels(wall.getContext("2d"), W, wall.height, (x, row) => {
    const y = row - 4;
    if (y < edge(x)) return 0;
    const far = Math.hypot((x - cx) / (W * 0.66), (y - 27) / 62) + (noise(x / 11, y / 8) - 0.5) * 0.2;
    const seam = stones(x, y * 1.2).edge < 0.07 ? 0.07 : 0;
    return pick(air, clamp(far * 0.95 - 0.03 + seam + (y < edge(x) + 2 ? 0.12 : 0), 0, 1), x, y);
  });
  ctx.drawImage(wall, 0, cave - 4);
  // stones that have grown from the ceiling
  for (let x = 6 + rnd() * 8; x < W; x += 9 + rnd() * 21) {
    const [w, h] = [2 + rnd() * 3.2, 5 + rnd() * 11];
    if (Math.abs(x - summit) < wide * 0.7) continue; // somebody has to get through here
    for (let y = -2; y < h; y++) {
      const half = Math.max(0.5, w * (1 - y / h) ** 0.8);
      const lean = x < cx ? 1 : -1; // the side that looks to the light
      box(ctx, x - half, cave + y, half * 2, 1, EMBER[2]);
      box(ctx, lean > 0 ? x + half - 1 : x - half, cave + y, 1, 1, Math.abs(x - cx) < W * 0.36 ? "#ffcf8a" : EMBER[0]);
      if (half > 1.4) box(ctx, lean > 0 ? x - half : x + half - 1, cave + y, 1, 1, EMBER[3]);
    }
  }
  const high = heapOf(W, summit, wide);
  const groups = [
    [summit - Math.max(120, W * 0.5) * 0.24, 19, 0],
    [summit + Math.max(120, W * 0.5) * 0.17, 24, 1],
    [summit + Math.max(120, W * 0.5) * 0.27, 17, 0],
    [W * 0.86, 20, 2],
  ];
  for (const [x, size, kind] of groups)
    if (x > 4 && x < W) crystals(ctx, x, end - high(x) + 4, size, -1.57 + (rnd() - 0.5) * 0.4, kind, rnd);
  gold(ctx, W, end, high, rnd);
  const put = (name, x, sunk) => {
    const thing = withOutline(rasterise(TREASURE[name], TREASURE_PAINT), "#5b2f16");
    ctx.drawImage(thing, Math.round(x), end - high(x + thing.width / 2) - thing.height + sunk);
  };
  put("chest", summit + wide * 0.85, 4);
  put("cup", summit - wide * 0.62, 2);
  for (const f of [1.9, 2.25]) put("egg", summit + wide * f, 2);
}

/** The gold right in front of us, for what lies behind it: as wide as the cave, `h` high. */
export function paintFrontGold(W, h) {
  const canvas = makeCanvas(W, h);
  const high = (x) => Math.round(h * 0.5 + Math.sin(x / 13 + 2) * h * 0.22 + Math.sin(x / 5) * h * 0.12);
  gold(canvas.getContext("2d"), W, h, high, seeded(8));
  return canvas;
}

/* ---- above it ---- */

const DAY = { sky: ["#4c9bdc", "#7dc0ee", "#b4e0f4", "#e8f4e4", "#fff1cc"], hills: ["#a9d39c", "#86bd7c", "#66a566"] };
const NIGHT = {
  sky: ["#131a3f", "#1f2a5c", "#33427c", "#54649a", "#8093b8"],
  hills: ["#2f4d6b", "#263f5c", "#1e334d"],
};
const CROSS = [[1, 0], [-1, 0], [0, 1], [0, -1]]; // prettier-ignore
/** The farm as it stands on the meadow: `sky` rows high, and as wide as the earth. Its lower edge is the grass. */
function paintFarm(ctx, W, sky, night) {
  const P = night ? NIGHT : DAY;
  const lamp = (hex, far = 0) => (night ? atNight(hex, far) : hex);
  const rnd = seeded(41);
  const air = ramp(P.sky, 13);
  const hills = ramp(P.hills, 5);
  const patch = makeCanvas(W, sky);
  const pc = patch.getContext("2d");
  const high = (x) => sky - 13 - 6 * Math.sin(x / 41 + 1) - 3 * Math.sin(x / 17);
  paintPixels(pc, W, sky, (x, y) =>
    y > high(x) ? pick(hills, (y - high(x)) / 18, x, y) : pick(air, y / (sky - 8), x, y),
  );
  if (night)
    for (let k = 0; k < W / 7; k++) {
      const [x, y] = [Math.floor(rnd() * W), Math.floor(rnd() * (sky - 24))];
      if (k % 9 === 4) for (const [a, b] of CROSS) box(pc, x + a, y + b, 1, 1, "#7f92cf");
      box(pc, x, y, 1, 1, ["#fff6d8", "#c9d6ff", "#8fa3dc"][k % 3]);
    }
  const sun = night ? ["#fffdf0", "#f2ecd2", "#cfc9b0"] : ["#fffef2", "#ffefa8", "#ffd978"];
  ball(pc, Math.round(W * 0.8), 13, 6, sun, -1);
  const white = ["#ffffff", "#f4f8fb", "#dbe8f1", "#bfd3e3"];
  if (!night) {
    pc.drawImage(oneCloud(34, white, rnd), Math.round(W * 0.12), 3);
    pc.drawImage(oneCloud(26, white, rnd), Math.round(W * 0.52), 9);
  }

  // the barn, far away
  const [bx, by] = [Math.round(W * 0.64), sky - 27];
  for (let k = 0; k < 12; k++)
    box(pc, bx + 14 - k * 1.2, by + k * 0.75, 4 + k * 2.4, 1, lamp(k ? BARN[2] : BARN[1], 0.3));
  box(pc, bx + 2, by + 9, 28, 16, lamp(BARN[1], 0.3));
  box(pc, bx + 24, by + 9, 6, 16, lamp(BARN[2], 0.3));
  for (const x of [2, 13, 23]) box(pc, bx + x, by + 9, 1, 16, lamp(TRIM, 0.3));
  box(pc, bx + 9, by + 15, 10, 10, lamp(BARN[3], 0.3));
  box(pc, bx + 13, by + 4, 4, 4, night ? "#ffcf6b" : lamp(BARN[3], 0.3));
  ctx.drawImage(patch, 0, -sky);

  // the meadow in front
  const grass = LEAF.map((hex) => lamp(hex));
  for (let x = 0; x < W; x++) {
    const h = 5 + Math.round(Math.sin(x / 13) * 1.2 + rnd() * 2);
    box(ctx, x, -h, 1, h, grass[2]);
    box(ctx, x, -h, 1, 1 + Math.round(rnd()), grass[rnd() < 0.4 ? 0 : 1]);
    box(ctx, x, -1, 1, 2 + Math.round(rnd() * 2), grass[4]);
  }
  for (let k = 0; k < W / 11; k++) {
    const x = Math.floor(rnd() * W);
    const petal = lamp(["#fffaf0", "#ffd84d", "#f7a6c0", "#8fc8f0"][Math.floor(rnd() * 4)]);
    box(ctx, x - 1, -7, 3, 1, petal);
    box(ctx, x, -8, 1, 3, petal);
    box(ctx, x, -7, 1, 1, lamp("#e59a1f"));
  }
}

/** The winding tower, 50 × 54; its wheel turns by itself (`wheels`, with their middle at `hub`). */
export function paintTower(night) {
  const lamp = (hex) => (night ? atNight(hex) : hex);
  const wood = WOOD.map(lamp);
  const canvas = makeCanvas(48, 52);
  const ctx = canvas.getContext("2d");
  const beam = (x0, y0, x1, y1, w = 3) => {
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0));
    for (let k = 0; k <= n; k++) {
      const [x, y] = [x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n];
      box(ctx, x, y, w, 1, wood[2]);
      box(ctx, x, y, 1, 1, wood[0]);
      box(ctx, x + w - 1, y, 1, 1, wood[3]);
    }
  };
  // the hut of the winch, with a red roof
  box(ctx, 28, 33, 18, 18, lamp("#d8a468"));
  for (let k = 0; k < 18; k += 4) box(ctx, 28 + k, 33, 1, 18, wood[2]);
  box(ctx, 41, 33, 5, 18, lamp("#a9713c"));
  box(ctx, 32, 39, 6, 6, night ? "#ffcf6b" : lamp("#5a86a0"));
  box(ctx, 34, 39, 1, 6, wood[3]);
  box(ctx, 32, 41, 6, 1, wood[3]);
  for (let k = 0; k < 8; k++) box(ctx, 26 + k * 1.1, 32 - k, 22 - k * 2.2, 1, lamp(k % 3 ? BARN[1] : BARN[2]));
  beam(4, 51, 10, 9);
  beam(24, 51, 17, 9);
  beam(8, 36, 22, 24, 2);
  beam(21, 36, 9, 24, 2);
  beam(28, 45, 17, 12, 2);
  box(ctx, 5, 37, 20, 2, wood[1]);
  box(ctx, 5, 39, 20, 1, wood[3]);
  box(ctx, 7, 21, 15, 2, wood[1]);
  box(ctx, 7, 23, 15, 1, wood[3]);
  const rim = [lamp(TIN[1]), lamp(TIN[3])];
  const wheels = [0, 1, 2, 3].map((f) => {
    const wheel = makeCanvas(17, 17);
    const wc = wheel.getContext("2d");
    for (let k = 0; k < 6; k++) {
      const a = (k / 6 + f / 24) * TAU;
      for (let d = 0; d < 7; d += 0.6) box(wc, 8 + Math.cos(a) * d, 8 + Math.sin(a) * d, 1, 1, rim[1]);
    }
    for (let a = 0; a < TAU; a += 0.1) box(wc, 8 + Math.cos(a) * 7, 8 + Math.sin(a) * 7, 1, 1, rim[0]);
    box(wc, 7, 7, 3, 3, rim[0]);
    return withOutline(wheel, lamp("#3b2a22"));
  });
  return { tower: withOutline(canvas, lamp("#3f2414")), wheels, hub: [16, 10] };
}

/**
 * Put everything into the ground, and the farm on top.
 * @param {object} ctx Row 0 is the grass.
 * @param {object} size
 * @param {number} size.W
 * @param {number} size.sky
 * @param {number} size.deep
 * @param {boolean} size.night
 * @param {number} size.summit Where in the cave the gold lies highest …
 * @param {number} size.wide … and how wide that heap is.
 * @returns {Array<[number, number, string]>} Where something glitters.
 */
export function furnishEarth(ctx, { W, sky, deep, night, summit, wide }) {
  const rnd = seeded(17);
  const at = strata(deep);
  const spots = [];
  const find = (name, x, y, line = "#4a2a1a") =>
    ctx.drawImage(withOutline(rasterise(FINDS[name], FIND_PAINT), line), Math.round(x), Math.round(y));
  /** As many as there is room for, between two rows. */
  const scatter = (from, to, area, put) => {
    for (let k = 0; k < (W * (to - from)) / area; k++) put(rnd() * W, from + rnd() * (to - from), k);
  };

  paintFarm(ctx, W, sky, night);
  for (let k = 0; k < W / 34; k++)
    roots(ctx, 12 + k * 34 + rnd() * 14, 0, 9 + rnd() * 6, 3, rnd, ["#d9b07a", "#8d6038"]);
  // the vegetables of the farm, seen from below
  for (let k = 0; k < W / 26; k++) {
    const x = Math.round(20 + k * 26 + rnd() * 6);
    const beet = k % 3 === 2;
    for (let j = 0; j < 11; j++) {
      const half = beet ? (j > 7 ? 0.6 : Math.sqrt(16 - (j - 3.5) ** 2)) : 2.6 - j * 0.24;
      box(ctx, x - half, 1 + j, Math.max(1, half * 2), 1, beet ? "#b8416e" : "#f08a35");
      if (half > 1) box(ctx, x - half, 1 + j, 1, 1, beet ? "#e87aa0" : "#ffb867");
    }
  }
  const stones = [
    [4, 18, 160, ["#c9b79a", "#99866c", "#6b5b49"]],
    [22, 48, 340, ["#f2c194", "#c98f64", "#945c3c"]],
    [54, BASE - 10, 660, ["#f7e4b8", "#cfae78", "#95774c"]],
    [at.embers + 6, at.cave - ROOF, 420, ["#d9927a", "#8f5348", "#4d2b30"]],
  ];
  for (const [from, to, area, tones] of stones)
    scatter(from, to, area, (x, y) =>
      pebble(ctx, Math.floor(x), Math.floor(y), 2 + Math.floor(rnd() * 5), 2 + Math.floor(rnd() * 3), tones),
    );
  for (let k = 0; k < W / 60; k++) {
    // a worm
    const x = Math.floor(rnd() * (W - 20)) + 6;
    const y = 8 + rnd() * 30;
    for (let j = 0; j < 11; j++)
      box(ctx, x + j, y + Math.sin(j * 0.8 + k) * 1.6, 1, 2, j % 4 === 3 ? "#c9626c" : "#f29a98");
  }
  ["pot", "boot", "key", "bottle"].forEach((name, k) =>
    find(name, W * (0.08 + k * 0.25 + rnd() * 0.08), 25 + rnd() * 12),
  );
  ctx.drawImage(paintBones(), Math.round(W * 0.5 - (W < 200 ? 59 : 20)), 46);
  for (const f of [0.06, 0.27, 0.93]) find("shell", W * f, 58 + rnd() * 14);

  // the bed of the river: a low cave from one side to the other
  const [r0, r1] = at.river;
  scatter(r1 + 8, at.crystals - 14, 2600, (x, y) => find("fish", x, y, "#4d5f6d"));
  for (let x = 0; x < W; x++) {
    const up = r0 - 3 - Math.sin(x / 11) * 1.5 - Math.sin(x / 4.3);
    box(ctx, x, up, 1, r1 + 2 - up, "#26333f");
    box(ctx, x, up - 1, 1, 1, "#4d5f6d");
    box(ctx, x, r1 + 2 + Math.sin(x / 6), 1, 1, "#93a7b2");
  }
  const wet = ["#c5d3d8", "#8b9faa", "#566775"];
  for (let k = 0; k < W / 24; k++)
    pebble(ctx, Math.floor(rnd() * W), r1 - 1 + Math.floor(rnd() * 2), 4 + Math.floor(rnd() * 4), 3, wet);
  for (let k = 0; k < W / 44; k++) {
    // mushrooms that shine
    const x = rnd() * W;
    find("shroom", x, r0 - 11 + Math.sin(x / 11) * 1.5, "#33424f");
    spots.push([x + 3, r0 - 8, SHINES.ice0[0]]);
  }

  // crystals hang from above and grow from below, and where there is room in between as well
  const [c0, c1] = [at.crystals + 4, at.embers - 2];
  const rows = Math.max(2, Math.round((c1 - c0) / 24));
  for (let row = 0; row < rows; row++)
    for (let k = 0; k < W / 60; k++) {
      const x = 8 + (k + (row % 2) / 2) * 60 + rnd() * 22;
      const down = row === 0 || (row < rows - 1 && rnd() < 0.5);
      const y = c0 + ((c1 - c0) * row) / (rows - 1) + (down ? 1 : -1) * rnd() * 4;
      const size = 9 + rnd() * clamp(deep * 0.07, 3, 9);
      spots.push([...crystals(ctx, x, y, size, down ? 1.57 : -1.57, k + row, rnd), CRYSTAL[(k + row) % 3][0]]);
    }
  paintCave(ctx, W, at, summit, wide, rnd);
  for (let k = 0; k < W / 22; k++) spots.push([rnd() * W, at.end - 3 - rnd() * 7, SHINES.gold[0]]);
  return spots;
}

/* ---- what moves in it ---- */

/** The river: `w` wide, and it goes on after 64 pixels. */
export function paintRiver(w, h) {
  const canvas = makeCanvas(w, h);
  const noise = valueNoise(seeded(31), 8);
  const tones = ramp([WATER[0], WATER[1], WATER[2], WATER[3], "#1f5679"], 9);
  paintPixels(canvas.getContext("2d"), w, h, (x, y) => {
    if (y < 1) return noise(x / 8, 3.5) > 0.45 ? tones[0] : 0;
    const crest = noise(x / 8 + 2, y * 0.62) > 0.7 ? -0.35 : 0;
    return pick(tones, clamp(0.34 + (y / h) * 0.6 + crest + (noise(x / 16, y * 0.5) - 0.5) * 0.3, 0, 1), x, y);
  });
  return canvas;
}

// prettier-ignore
const LANTERN_FISH = [
  ["  kkk         ", " k   k        ", "YY   FFFFF    ", "YY  FFfFFFF  F", "   FFWKFFFfFFF", "  FFFFFFFFFFf ", "  WkWkWFFFfFFF", "  FFFFFFFff  f", "    fffff     "],
  ["  kkk         ", " k   k        ", "YY   FFFFF    ", "YY  FFfFFFF   ", "   FFWKFFFfFFF", "  FFFFFFFFFFFF", "  WkWkWFFFffFf", "  FFFFFFFff   ", "    fffff     "],
];
const FISH_PAINT = { F: "#f59a6a", f: "#c4603f", W: "#fff6df", K: "#2b1a1c", k: "#7a3b2a", Y: SHINES.gold[0] };
/** A fish with a lantern of its own, looking to the left; the lamp is at 2/4. */
export const paintFish = () => LANTERN_FISH.map((rows) => withOutline(rasterise(rows, FISH_PAINT), "#4a1f22"));

/** Where a curve through the points is at f (0 … 1). */
function along(points, f) {
  const at = clamp(f, 0, 0.9999) * (points.length - 1);
  const k = Math.floor(at);
  const q = at - k;
  const p = (i) => points[clamp(i, 0, points.length - 1)];
  return [0, 1].map((i) => {
    const [a, b, c, d] = [p(k - 1)[i], p(k)[i], p(k + 1)[i], p(k + 2)[i]];
    return 0.5 * (2 * b + (c - a) * q + (2 * a - 5 * b + 4 * c - d) * q * q + (3 * b - a - 3 * c + d) * q * q * q);
  });
}

const SCALES = ["#a5ecc4", "#5cc39a", "#37937c", "#226a62"];
const BELLY = ["#fff0bd", "#f6cf7c", "#d99a4e"];
const SPIKES = ["#ffe19a", "#f0a05a", "#c9703f"];
const HIDE = "#123c3c"; // the line around the dragon

/** The tail of a dragon along a line of points, `thick` at its beginning. */
export function paintTail(w, h, points, thick) {
  const n = 44;
  const r = (f) => 2 + (thick - 2) * (1 - f) ** 0.8;
  const at = Array.from({ length: n + 1 }, (_, k) => along(points, k / n));
  const parts = [];
  for (let k = 3; k < n - 2; k += 3) {
    // the ridge: always on the side that is up
    const [[x0, y0], [x1, y1]] = [at[k - 1], at[k + 1]];
    const long = Math.hypot(x1 - x0, y1 - y0) || 1;
    const side = x1 < x0 ? 1 : -1;
    const [sx, sy] = [((y1 - y0) / long) * -side, ((x1 - x0) / long) * side];
    const out = r(k / n);
    const [x, y] = at[k];
    const from = [x + sx * out, y + sy * out, out * 0.34 + 0.6];
    parts.push({ limbs: [{ from, to: [x + sx * (out * 1.5 + 1.5), y + sy * (out * 1.5 + 1.5), 0.5], tones: SPIKES }] });
  }
  const tones = [SCALES[1], SCALES[1], SCALES[2], SCALES[3]];
  const limbs = at.slice(0, n).map((p, k) => ({ from: [...p, r(k / n)], to: [...at[k + 1], r((k + 1) / n)], tones }));
  const dots = [];
  for (let k = 1; k < n - 2; k++) {
    const out = r(k / n);
    const f = k % 2 ? -0.45 : 0.1;
    if (out > 3.2) dots.push([at[k][0] + f * out, at[k][1] + f * out * 0.6 - out * 0.2, 2, 1, SCALES[0]]);
  }
  parts.push({ limbs, dots });
  const [tx, ty] = at[n];
  const [bx, by] = at[n - 2];
  const long = Math.hypot(tx - bx, ty - by) || 1;
  const [ux, uy] = [(tx - bx) / long, (ty - by) / long];
  const barb = (side) => [tx + ux * 2 - uy * 5 * side, ty + uy * 2 + ux * 5 * side, 0.8];
  parts.push({
    limbs: [
      { from: [tx + ux * 2, ty + uy * 2, 3.4], to: [tx + ux * 9, ty + uy * 9, 0.6], tones: SPIKES },
      { from: [tx + ux, ty + uy, 1.6], to: barb(1), tones: SPIKES },
      { from: [tx + ux, ty + uy, 1.6], to: barb(-1), tones: SPIKES },
    ],
    edge: HIDE,
  });
  return figure(w, h, HIDE, parts);
}

/**
 * The dragon to that tail, asleep on its gold and looking to the left: 130 × 56 pixels, times `s`.
 * @param {number} s
 * @returns {{body: HTMLCanvasElement, heads: HTMLCanvasElement[], root: [number, number], nose: [number, number]}}
 *   Pictures of the same size, one on top of the other: the body, and the head asleep, awake, and pleased. `root` =
 *   where the tail leaves through the ceiling, `nose` = where it breathes out.
 */
export function paintDragon(s) {
  const [w, h] = [Math.round(130 * s), Math.round(56 * s)];
  const p = (x, y, r) => [x * s, y * s, Math.max(0.6, r * s)];
  const skin = [SCALES[0], SCALES[1], SCALES[1], SCALES[2], SCALES[3]];
  const limb = (from, to, tones = skin) => ({ from: p(...from), to: to && p(...to), tones });
  const spikes = Array.from({ length: 9 }, (_, k) => {
    const a = -2.75 + k * 0.27;
    const [x, y] = [77 + Math.cos(a) * 27, 40 + Math.sin(a) * 21];
    return { limbs: [limb([x, y, 3], [x + Math.cos(a) * 8 + 1.5, y + Math.sin(a) * 7, 0.5], SPIKES)], edge: HIDE };
  });
  const wing = ["#ffc98a", "#ef8f5e", "#c7613f", "#9c4236"];
  const ribs = [[107, 43], [99, 47], [89, 49], [78, 48]].map(([x, y], k) => ({ limbs: [limb([66, 27, 3.4], [x, y, 5.2 - k * 0.5], wing)], edge: "#5e2430" })); // prettier-ignore
  const body = figure(w, h, HIDE, [
    {
      limbs: [
        limb([106, 46, 7], [120, 37, 5.4]),
        limb([120, 37, 5.4], [122, 22, 4.4]),
        limb([122, 22, 4.4], [117, 6, 3.6]),
        limb([117, 6, 3.6], [116, -6, 3.4]),
      ],
    },
    ...spikes,
    { limbs: [limb([64, 40, 14], [90, 42, 15]), limb([90, 42, 15], [104, 46, 10])], edge: HIDE },
    { limbs: [limb([60, 36, 10], [44, 42, 8])] },
    ...ribs,
    { limbs: [limb([66, 27, 2.6], [90, 25, 1.8], wing), limb([90, 25, 1.8], [109, 41, 1.2], wing)], edge: "#5e2430" },
    { limbs: [limb([98, 51, 5], [86, 53, 3.6])], edge: HIDE },
    { limbs: [limb([54, 48, 5.5], [40, 53, 4]), limb([40, 53, 4], [32, 53, 3])], edge: HIDE },
  ]);
  const horn = ["#fff3d0", "#f0cf9a", "#b98a5c"];
  const heads = ["asleep", "awake", "pleased"].map((mood) => {
    const dots = [
      [12 * s, 40 * s, 2, 1, SCALES[3]], // nostril
      [16 * s, 47.5 * s, Math.round(17 * s), 1, SCALES[3]], // mouth
      [15 * s, 46.5 * s, 1, 1, SCALES[3]],
      [33 * s, 46.5 * s, 2, 1, SCALES[3]],
      [19 * s, 48 * s, 1, 2, "#fffbe6"], // a tooth that doesn't fit in
      [34 * s, 43 * s, 3, 2, "#f79a94"], // cheek
    ];
    const [ex, ey] = [26 * s, 36 * s];
    if (mood === "awake") {
      dots.push(
        [ex - 2, ey - 3, 5, 5, "#fffbe6"],
        [ex - 1, ey - 4, 3, 1, "#fffbe6"],
        [ex - 2, ey - 3, 2, 4, "#e58a2a"],
      );
      dots.push([ex - 2, ey - 3, 1, 4, "#2b1a1c"], [ex - 3, ey - 5, 6, 1, HIDE], [ex - 3, ey + 2, 6, 1, SCALES[2]]);
    } else {
      const bow = mood === "asleep" ? 1 : -1; // a lid that hangs, or one that smiles
      dots.push([ex - 2, ey, 5, 1, HIDE], [ex - 3, ey - bow, 1, 1, HIDE], [ex + 3, ey - bow, 1, 1, HIDE]);
    }
    return figure(w, h, HIDE, [
      { limbs: [limb([40, 34, 3], [54, 24, 0.8], horn)] },
      { limbs: [limb([15, 47, 3.2], [34, 46, 5.4], BELLY)] },
      { limbs: [limb([36, 39, 8.6]), limb([32, 40, 7], [15, 43, 4.8])], edge: HIDE },
      { limbs: [limb([41, 40, 2.6], [50, 36, 0.8], SPIKES)], edge: HIDE },
      { limbs: [limb([33, 33, 2.6], [44, 21, 0.8], horn)], edge: HIDE },
      { dots },
    ]);
  });
  return { body, heads, root: [116 * s, 0], nose: [12 * s, 40 * s] };
}
