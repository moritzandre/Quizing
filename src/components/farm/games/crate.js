/* ====================================================================
   THE CRATE — the box the farm's minigames are played in
   --------------------------------------------------------------------
   Framework-free pictures, painted once for a size: planks, posts and a
   front painted with flowers, tin on the corners, a sign and a sheet with
   the names out of parchment, and the blind that hangs in the opening until
   the show begins. Light comes from the left; at night there are only the
   moon and the two lanterns. What moves is in crateLife.js, the page puts all
   of it together (Crate.jsx). Lengths are art pixels.
   ==================================================================== */

import { bayer } from "../../pixelArt.js";
import {
  TAU,
  box,
  clamp,
  makeCanvas,
  pack,
  paintPixels,
  pick,
  ramp,
  rgb,
  seeded,
  stamp,
  valueNoise,
} from "../../scene/pixelTools.js";
import { BARN, INK, LEAF, PARCHMENT, STRAW, TIN, TRIM, WOOD } from "../palette.js";
import { mix } from "./days.js";

/** How far the crate reaches beyond its place in the page. */
export const OUT = 5;
/** What lies on top of it (snow, leaves) needs that much room above. */
export const RIM = 5;

/** The old blue-green everything has been painted with that isn't bare wood. */
const PAINT = ["#9ad3bf", "#5fab9b", "#3a8580", "#27605f", "#193f43"];
const LINE = INK.day;

/* ---- wood ---- */

/** Planks, one above the other. Returns how dark they are at a place, 0…1, or 2 between two of them. */
function planks(W, H, seed) {
  const noise = valueNoise(seeded(seed), 64);
  const rnd = seeded(seed + 1);
  const n = Math.max(3, Math.round(H / 9));
  const at = new Int16Array(H);
  const list = Array.from({ length: n }, (_, i) => {
    const from = Math.round((i * H) / n);
    const to = Math.round(((i + 1) * H) / n);
    at.fill(i, from, to);
    const knots = Array.from({ length: Math.round(W / 90) }, () => [rnd() * W, from + 2 + rnd() * (to - from - 5)]);
    return { from, h: to - from, shade: (rnd() - 0.5) * 0.16, joint: Math.round(W * (0.25 + rnd() * 0.5)), knots };
  });
  return (x, y) => {
    const { from, h, shade, joint, knots } = list[at[y]];
    const c = y - from;
    if (c === h - 1 || x === joint) return 2;
    let bend = 0;
    for (const [kx, ky] of knots) {
      const d = Math.hypot((x - kx) / 2.1, y - ky);
      if (d < 1.1) return 0.9;
      if (d < 2) return 0.3;
      if (d < 5) bend += ((y < ky ? -1 : 1) * (5 - d)) / 2.4; // the grain runs around a knot
    }
    const grain = noise(x * 0.035 + at[y] * 9, (y - bend) * 0.75) - 0.5;
    const streak = noise(x * 0.06 + 30, (y - bend) * 1.6) > 0.74 ? 0.13 : 0;
    const edge = c === 0 || x === joint + 1 ? -0.22 : c === h - 2 ? 0.12 : 0;
    return clamp(0.36 + shade + grain * 0.5 + streak + edge, 0, 1);
  };
}

/** A batten on top of them: bare wood with a light edge on the left or above. */
function batten(ctx, x, y, w, h, tones, seed) {
  const noise = valueNoise(seeded(seed), 32);
  const lying = w > h;
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const [a, c, thick] = lying ? [i, j, h] : [j, i, w];
      const f = 0.3 + (noise(a * 0.07, c * 0.9) - 0.5) * 0.46 + (c / thick) * 0.24;
      box(ctx, x + i, y + j, 1, 1, c === 0 ? tones[0] : c === thick - 1 ? tones[3] : pick(tones, f, x + i, y + j));
    }
}

/** An iron nail with a light on it. */
const nail = (ctx, x, y) => {
  box(ctx, x, y, 2, 2, TIN[3]);
  box(ctx, x, y, 1, 1, TIN[0]);
  box(ctx, x, y + 2, 2, 1, WOOD[4]);
};

/* ---- flowers ---- */

// prettier-ignore
const HEART = [
  " RR   RR ",
  "RWRR RRRr",
  "RWRRRRRRr",
  "RRRRRRRRr",
  " RRRRRRr ",
  "  RRRRr  ",
  "   RRr   ",
  "    r    ",
];
// prettier-ignore
const TULIP = [
  "R  R  r",
  "RR R rr",
  "RWRRRrr",
  "RWRRRrr",
  "RRRRRrr",
  " RRRrr ",
  "  gg   ",
];
// prettier-ignore
const DAISY = [
  " W W ",
  "WWYWW",
  " YYy ",
  "WWyWW",
  " W W ",
];
const FLOWERS = {
  R: BARN[1],
  r: BARN[2],
  W: TRIM,
  Y: STRAW[1],
  y: STRAW[2],
  g: LEAF[2],
};

/** A leaf on a stem, `dir` = to which side. */
const leaflet = (ctx, x, y, dir, up) => {
  box(ctx, x + dir, y - (up ? 1 : -1), 1, 1, LEAF[1]);
  box(ctx, dir > 0 ? x + 1 : x - 2, y - (up ? 2 : -2), 2, 1, LEAF[1]);
  box(ctx, dir > 0 ? x + 2 : x - 3, y - (up ? 3 : -3), 2, 1, LEAF[0]);
};

/** A garland: a heart in the middle, to both sides a stem that winds, daisies in its bends, a tulip at its end. */
function garland(ctx, x, y, w, h) {
  const mid = Math.round(x + w / 2);
  const cy = Math.round(y + h / 2);
  const reach = Math.floor(w / 2) - 8;
  const swing = Math.min(3.4, h / 2 - 3);
  for (const dir of [-1, 1]) {
    for (let i = 4; i < reach; i++) {
      const wave = Math.sin((i - 4) * 0.27) * swing * Math.min(1, (reach - i) / 9);
      const py = Math.round(cy + wave);
      box(ctx, mid + dir * i, py, 1, 1, LEAF[1]);
      box(ctx, mid + dir * i, py + 1, 1, 1, LEAF[3]);
      if (i % 12 === 8) leaflet(ctx, mid + dir * i, py, dir, true);
      if (i % 12 === 1 && i > 6) leaflet(ctx, mid + dir * i, py + 1, dir, false);
    }
    // where the stem bends, there is room on its other side
    for (let k = 0; ; k++) {
      const i = Math.round(4 + (Math.PI * (k + 0.5)) / 0.27);
      if (i > reach - 6) break;
      stamp(ctx, DAISY, mid + dir * i - 2, cy + (k % 2 ? 1 : -1) * Math.round(swing - 0.6) - 2, FLOWERS);
    }
    stamp(ctx, TULIP, mid + dir * reach - 3, cy - 4, FLOWERS);
  }
  stamp(ctx, HEART, mid - 4, cy - 4, FLOWERS);
}

/** The same on a post, from top to bottom. */
function tendril(ctx, x, y, h) {
  for (let i = 0; i < h; i++) {
    const px = Math.round(x + Math.sin(i * 0.31) * 1.4);
    box(ctx, px, y + i, 1, 1, LEAF[1]);
    if (i % 10 === 3) box(ctx, px + 1, y + i, 1, 2, LEAF[0]);
    if (i % 10 === 8) box(ctx, px - 1, y + i, 1, 2, LEAF[0]);
  }
  const n = Math.max(1, Math.round(h / 34));
  for (let k = 0; k < n; k++) {
    const cy = Math.round(y + ((k + 0.5) * h) / n);
    if (k % 2) stamp(ctx, DAISY, x - 2, cy - 2, FLOWERS);
    else stamp(ctx, [" r r ", "RRRRr", "RRRRr", " RRr ", "  r  "], x - 2, cy - 2, FLOWERS);
  }
}

/* ---- tin and parchment ---- */

/** Sheet metal around a corner. `dx`, `dy` = −1 or 1: which one. */
function corner(ctx, x, y, dx, dy, size) {
  const thick = 5;
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      if (i >= thick && j >= thick) continue;
      if ((i === size - 1 && (j === 0 || j === thick - 1)) || (j === size - 1 && (i === 0 || i === thick - 1)))
        continue;
      const [px, py] = [dx < 0 ? x + i : x - 1 - i, dy < 0 ? y + j : y - 1 - j];
      // the edges on the left and above are lit
      const inner = (i >= thick - 1 && j >= thick - 1) || i === size - 1 || j === size - 1 || (i === thick - 1 && j > thick) || (j === thick - 1 && i > thick); // prettier-ignore
      const lit = (dx < 0 && i === 0) || (dy < 0 && j === 0);
      box(ctx, px, py, 1, 1, lit ? TIN[0] : inner ? TIN[3] : (px + py) % 11 < 2 ? TIN[0] : (px + py) % 11 < 7 ? TIN[1] : TIN[2]); // prettier-ignore
    }
  for (const [i, j] of [
    [2, 2],
    [size - 4, 1],
    [1, size - 4],
  ]) {
    const [px, py] = [dx < 0 ? x + i : x - 2 - i, dy < 0 ? y + j : y - 2 - j];
    box(ctx, px, py, 2, 2, TIN[3]);
    box(ctx, px, py, 1, 1, TIN[0]);
  }
}

/** A sheet of parchment, nailed on. Its ends are `rolled`, or a corner of it has come loose. */
function sheet(ctx, x, y, w, h, { rolled, night }) {
  const tones = night ? ["#efdcb2", "#e2cc9c", "#cdb07c", "#a5834f"] : PARCHMENT;
  const edge = night ? "#5b3f22" : "#8f6536";
  const noise = valueNoise(seeded(17), 64);
  const paper = ramp(tones, 9);
  const roll = rolled ? 5 : 0;
  // its shadow on the wood
  ctx.fillStyle = "rgb(25 14 8 / 0.42)";
  ctx.fillRect(x + 2, y + 2, w, h);
  paintPixels(ctx, x + w, y + h, (px, py) => {
    if (px < x || py < y) return 0;
    const [i, j] = [px - x, py - y];
    const side = Math.min(i, w - 1 - i);
    if (side < roll || (!rolled && !side && (!j || j === h - 1))) return 0;
    const rim = j === h - 2 || side === roll + 1 ? 0.3 : j === h - 3 ? 0.1 : 0;
    const hollow = rolled ? clamp((roll + 6 - side) / 14, 0, 0.4) : 0; // it bends away from the ends
    const f = 0.16 + (noise(px * 0.06, py * 0.14) - 0.5) * 0.34 + (j / h) * 0.16 + rim + hollow;
    return pick(paper, clamp(f, 0, 1), px, py);
  });
  if (rolled)
    for (const right of [false, true])
      for (let i = 0; i < roll; i++) {
        // a roll, seen from the side
        const px = right ? x + w - 1 - i : x + i;
        const tone = tones[[1, 0, 1, 2, 3][right ? roll - 1 - i : i]];
        box(ctx, px, y - (i % 4 ? 1 : 0), 1, h + (i % 4 ? 2 : 0), tone);
      }
  // a thin line around it
  ctx.fillStyle = edge;
  if (rolled) {
    for (const px of [x + 1, x + w - 4]) for (const py of [y - 2, y + h + 1]) ctx.fillRect(px, py, 3, 1);
    for (const px of [x - 1, x + w]) ctx.fillRect(px, y, 1, h);
    for (const px of [x + 5, x + w - 6]) ctx.fillRect(px, y, 1, h);
    ctx.fillRect(x + 6, y, w - 12, 1);
    ctx.fillRect(x + 6, y + h - 1, w - 12, 1);
  } else {
    for (const py of [y, y + h - 1]) ctx.fillRect(x + 1, py, w - 2, 1);
    for (const px of [x, x + w - 1]) ctx.fillRect(px, y + 1, 1, h - 2);
    for (let i = 0; i < 6; i++)
      for (let j = 0; i + j < 9 && j < 6; j++) {
        const wood = night ? mix(WOOD[3], "#16324a", 0.5) : WOOD[3];
        const tone = i + j < 5 ? wood : i + j === 5 ? edge : tones[i + j === 6 ? 3 : 0];
        box(ctx, x + w - 1 - i, y + h - 1 - j, 1, 1, tone);
      }
  }
  // (there is no room for nails on the sign, nor below the names on a phone)
  if (!rolled && (h > w || w > 220)) for (const px of [x + 2, x + w - 4]) nail(ctx, px, y + 2);
}

/* ---- the light ---- */

/** After sunset: the moon, and as far as they reach, the lanterns. */
function duskOver(canvas, lamps) {
  const ctx = canvas.getContext("2d");
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const { data } = img;
  const moon = rgb("#16324a");
  for (let y = 0, i = 0; y < canvas.height; y++)
    for (let x = 0; x < canvas.width; x++, i += 4) {
      if (!data[i + 3]) continue;
      let near = 0;
      for (const [lx, ly] of lamps) near = Math.max(near, 1.12 - Math.hypot(x - lx, y - ly) / 92);
      // in steps with rough edges
      const glow = clamp(Math.floor(near * 5 + bayer(x, y)) / 5, 0, 1);
      const warm = [1.04, 0.9, 0.7];
      for (let k = 0; k < 3; k++) {
        const cold = data[i + k] * 0.47 + moon[k] * 0.36;
        data[i + k] = Math.min(255, cold + (data[i + k] * warm[k] - cold) * glow);
      }
    }
  ctx.putImageData(img, 0, 0);
}

/* ---- what lies on top ---- */

function snow(ctx, W, night) {
  const [edge, body, foot, shade] = night
    ? ["#dbe8f6", "#b5cae4", "#8fabcd", "#6684aa"]
    : ["#ffffff", "#eef5fb", "#d3e2f0", "#aac3da"];
  const noise = valueNoise(seeded(8), 64);
  for (let x = 0; x < W; x++) {
    const end = Math.min(x, W - 1 - x);
    const h = Math.min(end * 0.8 + 1, 2.4 + noise(x * 0.09, 1) * 3);
    const down = noise(x * 0.23, 5) > 0.55 ? 1 + Math.round(noise(x * 0.5, 9) * 2) : 0;
    const top = Math.round(RIM - h);
    for (let y = top; y < RIM + 1 + down; y++)
      box(ctx, x, y, 1, 1, y === top ? edge : y < RIM ? body : y < RIM + down ? foot : shade);
  }
}

/** On a frosty day there is only rime on the wood, and icicles hang from the upper batten. */
function rime(ctx, W, night) {
  const [edge, body, shade] = night ? ["#e3edfb", "#a9c0e6", "#6a86bd"] : ["#ffffff", "#e2ecf8", "#a3bcdc"];
  const noise = valueNoise(seeded(19), 64);
  const rnd = seeded(27);
  for (let x = 1; x < W - 1; x++) {
    if (noise(x * 0.21, 1) > 0.3) box(ctx, x, RIM - 1, 1, 1, edge);
    if (noise(x * 0.34, 4) > 0.34) box(ctx, x, RIM, 1, 1, body);
  }
  for (let x = 14; x < W - 15; x += 3 + rnd() * 9) {
    const long = 2 + rnd() ** 2 * 7;
    for (let j = 0; j < long; j++) {
      box(ctx, x, RIM + 4 + j, 1, 1, j < long - 1 ? edge : body);
      if (j < long * 0.45) box(ctx, x + 1, RIM + 4 + j, 1, 1, shade);
    }
  }
}

/** After a shower there are drops where the icicles hang in winter. */
function drops(ctx, W) {
  const rnd = seeded(29);
  for (let x = 15; x < W - 15; x += 4 + rnd() * 15) {
    box(ctx, x, RIM + 4, 1, 2, "#d9f0fa");
    box(ctx, x, RIM + 6, 1, 1, "#ffffff");
  }
}

/**
 * Small things on the upper edge: one of `shapes` after so many pixels, or a single one that has crept up there.
 * Where the rooster looks over it, nothing is in his way.
 */
function litter(ctx, W, perch, { shapes, colors, every }) {
  const rnd = seeded(23);
  const n = every ? Math.floor(W / every) : 1;
  for (let i = 0; i < n; i++) {
    const rows = shapes[i % shapes.length];
    const x = Math.round(every ? 16 + ((i + rnd() * 0.8) / n) * (W - 40) : W * 0.13);
    if (x + rows[0].length > perch + 4 && x < perch + 30) continue;
    stamp(ctx, rows, x, RIM + 1 - rows.length, colors[i % colors.length]);
  }
}
// prettier-ignore
const LEAVES = [
  [
    "      LL ",
    "   LLLLd ",
    "  LLLddL ",
    " LLddLLd ",
    "ddLLLdd  ",
  ],
  [
    "         ",
    "  LLL    ",
    " LLLLLL  ",
    "LLdddLLLd",
    " dLLLdd d",
  ],
];
// prettier-ignore
const PETALS = [
  [
    "     ",
    "     ",
    "  LL ",
    " LLLd",
    " Ldd ",
  ],
  [
    "         ",
    "     LL  ",
    "    LLLd ",
    " LL Lddd ",
    "LLLd dd  ",
  ],
];
// prettier-ignore
const STRAWS = [
  "        L     L ",
  " y  LL   y  LL  ",
  "  yyy LLyy LL yy",
  " LLLyyyLLLyyyy  ",
  "yLyLLyyyLyLLyyLy",
];
// prettier-ignore
const MELON = [
  [
    "GWRRRRRRRRRWG",
    "GWRRKRRRKRRWG",
    " GWRRRKRRRWg ",
    "  GWWRRRWWg  ",
    "   GGGGggg   ",
  ],
  // somebody has had a bite
  [
    "GWR       RWG",
    "GWRR R R RRWG",
    " GWRRRKRRRWg ",
    "  GWWRRRWWg  ",
    "   GGGGggg   ",
  ],
];
// prettier-ignore
const TOADSTOOLS = [
  [
    "  RRR       ",
    " RWRRr      ",
    "RRRRWrr  RR ",
    "  WWw   RWRr",
    "  WWw    Ww ",
  ],
  [
    "   RRR ",
    " RRWRRr",
    " RRRRWr",
    "   WWw ",
    "   WWw ",
  ],
];
// prettier-ignore
const SNAIL = [
  "k  k   sss  ",
  " k k  sSSSS ",
  " BBB sSdddSd",
  " BBB SSdSdSd",
  "  BBbSSSddSd",
  "  BBBBBBBBBb",
];
// prettier-ignore
const CATERPILLAR = [
  "k  k         ",
  " kk    LL    ",
  "LLLL  LGGL   ",
  "LKGKG LGGGLLG",
  "GGGGgLGg GGGG",
  " GGg GGg  Gg ",
];

/** What there is on top of it on a day of the year, by the key of the season. */
const ON_TOP = {
  blossom: {
    shapes: PETALS,
    colors: [
      { L: "#ffd3df", d: "#f09ab4" },
      { L: "#fff3f4", d: "#f3bccb" },
    ],
    every: 34,
  },
  sunflower: {
    shapes: [CATERPILLAR],
    colors: [{ L: "#cdea7c", G: "#8cc44c", g: "#4f8f38", K: LINE, k: "#5b3a20" }],
  },
  harvest: {
    shapes: LEAVES,
    colors: [
      { L: "#f0a63c", d: "#b5651d" },
      { L: "#d9603a", d: "#8f3022" },
      { L: "#e8c24a", d: "#a3741d" },
    ],
    every: 44,
  },
  rain: {
    shapes: [SNAIL],
    colors: [{ s: "#f2c08a", S: "#cf8446", d: "#8a4a26", B: "#e8d3a8", b: "#b99a6c", k: "#8f7048" }],
  },
  wheat: {
    shapes: [STRAWS, MELON[0], STRAWS, MELON[1]],
    colors: [{ L: "#ffe38f", y: "#d39a35", R: "#ee5a4a", W: "#fff3dc", G: "#5fa348", g: "#3a7a3c", K: LINE }],
    every: 46,
  },
  mist: {
    shapes: [TOADSTOOLS[0], LEAVES[1], TOADSTOOLS[1]],
    colors: [{ R: "#e2563a", r: "#a83422", W: "#fff3dc", w: "#cfb894", L: "#d9a25c", d: "#8f5a30" }],
    every: 42,
  },
};

/**
 * The crate for a size. Its picture is RIM higher than the crate itself.
 * @param {object} plan
 * @param {number} plan.W
 * @param {number} plan.H
 * @param {{x: number, y: number, w: number, h: number}} plan.hole Where the game is to be seen.
 * @param {{x: number, y: number, w: number, h: number}} plan.sign The sign with its name.
 * @param {{x: number, y: number, w: number, h: number}} plan.list The sheet with the players' names.
 * @param {Array<[number, number]>} plan.lamps Where the lanterns hang.
 * @param {number} plan.perch Where the rooster is, behind the upper edge.
 * @param {string} plan.day The day of the year: the key of a season, see seasons.js.
 * @param {boolean} plan.night
 * @returns {HTMLCanvasElement}
 */
export function paintCrate({ W, H, hole, sign, list, lamps, perch, day, night }) {
  const canvas = makeCanvas(W, H + RIM);
  const ctx = canvas.getContext("2d");
  const post = Math.max(6, Math.min(hole.x, 11) - 2); // how broad the posts are
  const front = hole.y - 2; // the painted front above the opening ends here
  ctx.translate(0, RIM);

  // planks: painted above, bare below
  const dark = planks(W, H, 31);
  const worn = valueNoise(seeded(12), 64);
  const wood = ramp(WOOD, 15);
  const paint = ramp(PAINT, 15);
  const gap = pack(...rgb("#2f1a0e"));
  const filled = pack(...rgb(PAINT[4])); // where the paint has run into the gaps
  paintPixels(ctx, W, H, (x, y) => {
    const f = dark(x, y);
    if (f > 1) return y < front ? filled : gap;
    const bare = y >= front || worn(x * 0.11, y * 0.32) + (f - 0.4) * 0.3 > 0.9;
    return pick(bare ? wood : paint, bare ? f : f * 0.8, x, y);
  });

  // the posts, and the battens above and below
  for (const x of [0, W - post]) {
    batten(ctx, x, 0, post, H, WOOD, 3 + x);
    for (let y = 4; y < H - 4; y++)
      for (let i = 1; i < post - 1; i++) {
        const f = 0.24 + (i / post) * 0.4 + (worn(i * 0.5 + x, y * 0.06) - 0.5) * 0.4;
        if (worn(i * 0.7 + 9 + x, y * 0.12) < 0.8) box(ctx, x + i, y, 1, 1, pick(PAINT, f, x + i, y));
      }
    box(ctx, x === 0 ? post : x - 1, 0, 1, H, "#2f1a0e");
    const from = OUT + 9;
    tendril(ctx, x + (post >> 1), from, H - from - 14);
  }
  batten(ctx, 0, 0, W, 4, WOOD, 7);
  box(ctx, post, 4, W - post * 2, 1, "rgb(25 14 8 / 0.5)");
  batten(ctx, 0, H - 4, W, 4, WOOD, 9);
  box(ctx, post, H - 5, W - post * 2, 1, "#2f1a0e");
  for (const s of [0, 1]) {
    // flowers beside the sign
    const x = s ? sign.x + sign.w + 3 : post + 2;
    const w = s ? W - post - 2 - x : sign.x - 3 - x;
    if (w > 30) garland(ctx, x, 5, w, front - 5);
  }

  // a moulding around the opening
  const { x, y, w, h } = hole;
  box(ctx, x - 3, y - 3, w + 6, h + 6, "#2f1a0e");
  batten(ctx, x - 2, y - 2, w + 4, 2, WOOD, 11);
  batten(ctx, x - 2, y - 2, 2, h + 4, WOOD, 12);
  batten(ctx, x - 2, y + h, w + 4, 2, WOOD, 13);
  batten(ctx, x + w, y - 2, 2, h + 4, WOOD, 14);
  box(ctx, x - 1, y - 1, w + 2, h + 2, LINE);
  ctx.clearRect(x, y, w, h);

  for (const [cx, cy, dx, dy] of [
    [0, 0, -1, -1],
    [W, 0, 1, -1],
    [0, H, -1, 1],
    [W, H, 1, 1],
  ])
    corner(ctx, cx, cy, dx, dy, 13);
  // a line around everything
  for (const [bx, by, bw, bh] of [
    [0, 0, W, 1],
    [0, H - 1, W, 1],
    [0, 0, 1, H],
    [W - 1, 0, 1, H],
  ]) {
    ctx.fillStyle = LINE;
    ctx.fillRect(bx, by, bw, bh);
  }
  for (const cx of [0, W - 1]) for (const cy of [0, H - 1]) ctx.clearRect(cx, cy, 1, 1);

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (ON_TOP[day]) litter(ctx, W, perch, ON_TOP[day]);
  if (day === "rain") drops(ctx, W);
  if (night)
    duskOver(
      canvas,
      lamps.map(([lx, ly]) => [lx, ly + RIM]),
    );

  // (these shine by themselves)
  if (day === "snow") snow(ctx, W, night);
  if (day === "frost") rime(ctx, W, night);

  // (paper can be read by any light)
  ctx.translate(0, RIM);
  sheet(ctx, sign.x, sign.y, sign.w, sign.h, { rolled: true, night });
  sheet(ctx, list.x, list.y, list.w, list.h, { night });

  // the edge of the opening casts a shadow on what is to be seen in it
  for (const [i, alpha] of [0.5, 0.3, 0.14].entries()) {
    ctx.fillStyle = `rgb(25 14 8 / ${alpha})`;
    ctx.fillRect(x + i, y + i, w - i, 1);
    ctx.fillRect(x + i, y + i + 1, 1, h - i - 1);
  }
  return canvas;
}

/** The blind that hangs in the opening until the show begins: striped cloth on a stick, with a ring to pull at. */
export function paintBlind(W, H, night) {
  const canvas = makeCanvas(W, H);
  const ctx = canvas.getContext("2d");
  const noise = valueNoise(seeded(5), 64);
  const cream = ramp(night ? ["#cdb68c", "#a98f68", "#77634a"] : ["#fff6e0", "#f1dcae", "#cfae78"], 9);
  const green = ramp(night ? ["#4f8f86", "#2f6b69", "#1d4548"] : [PAINT[0], PAINT[1], PAINT[2], PAINT[3]], 9);
  const foot = H - 9; // where the scallops are cut
  const n = Math.round(W / 15) | 1; // an odd number of stripes: both ends are light
  const wide = W / n;
  paintPixels(ctx, W, H, (x, y) => {
    const stripe = Math.floor(x / wide);
    const across = (x % wide) / wide;
    const arch = Math.sin(across * Math.PI) * 5;
    if (y > foot + arch) return 0;
    const fold = Math.sin((x / W) * TAU * 5 + noise(x * 0.02, y * 0.02) * 4) * 0.12;
    const f = 0.34 + fold + (y / H) * 0.16 - Math.sin(across * Math.PI) * 0.14 + (y < 4 ? 0.4 - y * 0.1 : 0);
    const hem = y > foot + arch - 1.4;
    return pick(stripe % 2 ? green : cream, clamp(f + (hem ? 0.4 : 0), 0, 1), x, y);
  });
  // hearts along its lower edge
  const red = night ? { R: "#a8452f", r: "#7c3022", W: "#d8b890" } : FLOWERS;
  for (let i = 0; i < n; i += 2) stamp(ctx, HEART, Math.round((i + 0.5) * wide) - 4, foot - 13, red);
  batten(ctx, 0, foot - 3, W, 3, night ? WOOD.map((hex) => mix(hex, "#16324a", 0.45)) : WOOD, 21);
  box(ctx, 0, foot, W, 1, LINE);
  // the cord and its ring
  const mid = W >> 1;
  box(ctx, mid, foot, 1, 4, TRIM);
  for (const [dx, dy, w, h] of [
    [-1, 4, 3, 1],
    [-2, 5, 1, 3],
    [2, 5, 1, 3],
    [-1, 8, 3, 1],
  ])
    box(ctx, mid + dx, foot + dy, w, h, STRAW[1]);
  return canvas;
}
