/* ====================================================================
   BAND WAGON — the barn on wheels in which the band plays
   --------------------------------------------------------------------
   Framework-free. Paints what stands still, once for every width, light and
   season: `back` is everything behind the musicians (the barn, its doors, the
   hay, the field that shows through the back door), `front` what is in front
   of them (the edge of the stage, the wheels, the ground).

   Everything is painted in the colours of the day first. At night the same
   picture is lit again (`relight`): moonlight outside, the lanterns' light
   inside and on whatever is close to them.
   ==================================================================== */

import { bayer } from "../pixelArt.js";
import { TAU, box, clamp, fractal, makeCanvas, pack, pick, ramp, rgb, seeded, smooth, stamp, valueNoise } from "../scene/pixelTools.js"; // prettier-ignore
import { dist } from "./bandPuppet.js";
import { BARN, LEAF, SOIL, STONE, STRAW, TIN, TRIM, WOOD } from "./palette.js";

export const H = 192;
/** The narrowest stage there is; it has room for three and the mouse. */
export const MIN = 236;
/** Heights: the weathercock, ridge and eaves, the beam above the stage, its floor (from … to), its edge, the ground. */
export const AT = { vane: 7, ridge: 13, eaves: 47, beam: 52, back: 128, floor: 146, board: 157, ground: 177 };

const CREAM = [TRIM, "#ecd6b0", "#cfae84", "#a98a63"];
const INK = "#2b180e";
const REDLINE = "#4a1712";
const tone = (hex) => pack(...rgb(hex));
const tones = (list) => list.map(tone);

/** What the seasons change: the ground and what lies on it, and the field behind the barn. */
const LAND = {
  spring: { bits: ["#ffffff", "#f9a8c4", "#ffd94a"], grass: ["#d9f07e", "#97d653", "#5bab40", "#387e33", "#23592b"], field: ["#d8f29a", "#a8d860", "#77b94a", "#4c9440"], hill: "#8cbf78" }, // prettier-ignore
  summer: { bits: ["#ffffff", "#ff9d7a"], grass: LEAF, field: STRAW.slice(0, 4), hill: "#7fb36a" },
  autumn: { bits: ["#e0702a", "#c9402c", "#f0b03a"], grass: ["#d8d06a", "#a9b04a", "#75883a", "#4c652f", "#334a26"], field: ["#f0c070", "#d9964a", "#b06a34", "#7f4a28"], hill: "#c08a4a" }, // prettier-ignore
  winter: { bits: [], grass: ["#ffffff", "#e6f1fa", "#bcd4ea", "#8fb0d0", "#6789ae"], field: ["#ffffff", "#eaf4fb", "#cbdff0", "#a3c0dc"], hill: "#b9cfe2" }, // prettier-ignore
};
export const seasonOf = (name) => (LAND[name] ? name : "summer");

/* ---- how everything is divided up ---- */

/**
 * @param {number} W How wide the stage is.
 * @returns {{W: number, mid: number, body: number, open: number, door: number, half: number}} The barn is `body`
 *   wide, its opening `open`; to its sides stand doors of the width `door`; the ground reaches `half` to each side.
 */
export function layoutFor(W) {
  const body = clamp(W - 6, 0, 300);
  const door = Math.round(clamp((W - 12 - body) / 2, 0, 46));
  return { W, mid: Math.round(W / 2), body, open: body - 26, door: door < 12 ? 0 : door, half: Math.min(Math.floor(W / 2) - 1, 212) }; // prettier-ignore
}

/** The ground isn't flat: how much lower it is there. */
export const surfaceAt = (x) => Math.round(1.4 * Math.sin(x * 0.045) + Math.sin(x * 0.13));

/* ---- brushes ---- */

/**
 * A sheet to paint on. What is going to be read back (`relight`), and everything that is put on it, stays off the
 * graphics card: fetching a picture from there takes longer than painting all the rest.
 */
function sheet(w, h = H, read = true) {
  const canvas = makeCanvas(w, h);
  return [canvas, canvas.getContext("2d", { willReadFrequently: read })];
}

/** Paint a rectangle pixel by pixel; `at` gets places counted from its corner and returns 0 where nothing is. */
function area(ctx, x, y, w, h, at) {
  const [layer, lc] = sheet(w, h);
  const img = lc.createImageData(layer.width, layer.height);
  const px = new Uint32Array(img.data.buffer);
  for (let j = 0, n = 0; j < img.height; j++) for (let i = 0; i < img.width; i++) px[n++] = at(i, j);
  lc.putImageData(img, 0, 0);
  ctx.drawImage(layer, Math.round(x), Math.round(y));
}

/** A wall of upright boards: every one has a tone of its own, a lit edge, a dark gap and some grain. */
function boards(ctx, x, y, w, h, list, { wide = 6, seed = 1, shade = () => 0 } = {}) {
  const colors = tones(list);
  const rnd = seeded(seed);
  const own = Array.from({ length: Math.ceil(w / wide) + 1 }, () => rnd() * 0.24);
  const grain = valueNoise(rnd, 32);
  area(ctx, x, y, w, h, (i, j) => {
    const n = Math.floor(i / wide);
    const at = i % wide;
    let f = 0.22 + own[n] + shade(i, j) + (grain(i * 0.9, j * 0.13) > 0.66 ? 0.16 : 0);
    if (at === 0) f -= 0.16;
    if (at === wide - 1) f += 0.42;
    return pick(colors, clamp(f, 0, 1), i, j);
  });
}

/** A beam or a trim that lies: lit above, dark below. */
function beam(ctx, x, y, w, h, list, line) {
  box(ctx, x, y, w, h, list[1]);
  box(ctx, x, y, w, 1, list[0]);
  box(ctx, x, y + h - 1, w, 1, list[2]);
  if (line) box(ctx, x, y + h, w, 1, line);
}
/** … and one that stands: lit on the left. */
function post(ctx, x, y, w, h, list, line) {
  box(ctx, x, y, w, h, list[1]);
  box(ctx, x, y, 1, h, list[0]);
  box(ctx, x + w - 1, y, 1, h, list[2]);
  if (line) box(ctx, x + w, y, 1, h, line);
}

/** A bale of hay, its lower left corner at x/y. */
function paintBale(ctx, x, y, w, h, seed = 1) {
  const rnd = seeded(seed);
  const hay = tones(["#fff0b8", ...STRAW, "#54330d"]);
  const top = 4;
  area(ctx, x, y - h - top, w, h + top, (i, j) => {
    const f =
      j < top
        ? 0.06 + rnd() * 0.2 + (i / w) * 0.1
        : 0.3 + (i / w) * 0.16 + ((j - top) / h) * 0.2 + (rnd() - 0.4) * 0.34;
    return pick(hay, clamp(f, 0, 1), i, j);
  });
  box(ctx, x, y - h, w, 1, STRAW[2]);
  // twine, and what has come loose
  for (const f of [0.26, 0.72]) {
    box(ctx, x + w * f, y - h - top, 1, top, "#a8763a");
    box(ctx, x + w * f, y - h, 1, h, "#7a4a1e");
    box(ctx, x + w * f + 1, y - h, 1, h, "#ffe9a3");
  }
  const line = "#5d370f";
  box(ctx, x - 1, y - h - top + 1, 1, h + top - 1, line);
  box(ctx, x + w, y - h - top + 1, 1, h + top - 1, line);
  box(ctx, x, y - h - top, w, 1, "#c98f2f");
  box(ctx, x, y, w, 1, line);
  for (let i = 0; i < 5; i++) {
    const at = Math.floor(rnd() * w);
    box(ctx, x + at, y - h - top - 1, 1 + rnd() * 2, 1, STRAW[1]);
    box(ctx, x + (rnd() < 0.5 ? -2 : w), y - rnd() * h, 2, 1, STRAW[2]);
  }
}

function icicle(ctx, x, y, long) {
  box(ctx, x, y, 1, long, "#eaf5ff");
  box(ctx, x + 1, y, 1, long * 0.6, "#b7d2ec");
}

/** Where somebody stands, less light reaches the floor. */
function shadow(ctx, x, y, rx, ry) {
  const dark = pack(52, 26, 14, 128);
  area(ctx, x - rx, y - ry, rx * 2 + 1, ry * 2 + 1, (i, j) => {
    const near = 1 - dist(i / rx - 1, j / ry - 1);
    return near * 1.7 > bayer(i, j) ? dark : 0;
  });
}

/** So many steps are between dark and bright: fat ones, dithered. */
const STEPS = 7;
/**
 * Light a picture that was painted in daylight anew.
 * @param {[number, number, number, number]} part Where there is something to be lit: left, top, right and bottom.
 * @param {(x: number, y: number) => number} at How much of the bright light arrives there, 0 … 1.
 * @param {{mul: number[], add: number[]}} dark What the picture looks like without it …
 * @param {{mul: number[], add: number[]}} bright … and with all of it.
 */
function relight(ctx, part, at, dark, bright) {
  // (multiples of four, so the grain goes on as it would in the whole picture)
  const left = Math.max(0, part[0]) & ~3;
  const top = part[1] & ~3;
  const w = Math.min(ctx.canvas.width, Math.ceil(part[2])) - left;
  const h = Math.min(H, part[3]) - top;
  const img = ctx.getImageData(left, top, w, h);
  const px = new Uint32Array(img.data.buffer);
  // what becomes of red, green and blue at every step
  const tables = Array.from({ length: STEPS + 1 }, (_, n) =>
    [0, 1, 2].map((k) => {
      const mul = dark.mul[k] + ((bright.mul[k] - dark.mul[k]) * n) / STEPS;
      const add = dark.add[k] + ((bright.add[k] - dark.add[k]) * n) / STEPS;
      return Uint8ClampedArray.from({ length: 256 }, (_, v) => v * mul + add);
    }),
  );
  // light changes slowly: it's enough to ask once for four pixels
  for (let y = 0; y < h; y += 2)
    for (let x = 0; x < w; x += 2) {
      let light = -1;
      for (let j = y; j < Math.min(h, y + 2); j++)
        for (let i = x; i < Math.min(w, x + 2); i++) {
          const c = px[j * w + i];
          if (!(c >>> 24)) continue;
          if (light < 0) light = Math.max(0, at(left + x + 1, top + y + 1) * STEPS);
          const t = tables[clamp(Math.floor(light + bayer(i, j)), 0, STEPS)];
          px[j * w + i] =
            (c & 0xff000000) | (t[2][(c >> 16) & 255] << 16) | (t[1][(c >> 8) & 255] << 8) | t[0][c & 255];
        }
    }
  ctx.putImageData(img, left, top);
}
const MOON = { mul: [0.4, 0.45, 0.52], add: [6, 17, 30] };
const LANTERN = { mul: [1.06, 0.92, 0.7], add: [14, 6, 0] };
const INDOORS = { mul: [0.6, 0.54, 0.56], add: [4, 2, 12] };
const DAYLIGHT = { mul: [1.04, 1.02, 0.98], add: [4, 2, 0] };

/* ---- the field behind the barn ---- */

/** What is to be seen through the back door. */
function paintField(ctx, x, y, w, h, time, season) {
  const { field, hill } = LAND[season];
  const night = time === "night";
  const dim = (hex) => (night ? `#${rgb(hex).map((v, k) => Math.round(v * [0.3, 0.36, 0.42][k] + [8, 24, 42][k]).toString(16).padStart(2, "0")).join("")}` : hex); // prettier-ignore
  const sky = ramp(
    night ? ["#0c1f3a", "#14385a", "#25607a", "#4a8a94"] : ["#78c4ea", "#a5dcf2", "#d6f0f0", "#fff3d2"],
    10,
  );
  const horizon = Math.round(h * 0.52);
  const rnd = seeded(12);
  area(ctx, x, y, w, h, (i, j) => pick(sky, clamp(j / horizon, 0, 1), i, j));
  if (night) {
    for (let i = 0; i < 26; i++)
      box(ctx, x + rnd() * w, y + rnd() * horizon * 0.8, 1, 1, i % 3 ? "#8fb7cc" : "#ffffff");
    const moon = ["#fffbe0", "#fff1b8", "#e8cf86"];
    for (let j = -6; j <= 6; j++)
      for (let i = -6; i <= 6; i++)
        if (i * i + j * j < 40) box(ctx, x + 15 + i, y + 13 + j, 1, 1, moon[i + j > 5 ? 2 : i + j > -1 ? 1 : 0]);
    for (const [i, j] of [[-2, -1], [2, 2], [-1, 3]]) box(ctx, x + 15 + i, y + 13 + j, 2, 1, moon[2]); // prettier-ignore
  } else {
    for (const [cx, cy, r] of [[14, 13, 5], [21, 11, 6], [28, 14, 4], [48, 22, 4], [54, 21, 3]]) for (let j = -r; j <= 2; j++) { const half = Math.sqrt(r * r - Math.min(0, j) ** 2) + (j > 0 ? 2 : 0); box(ctx, x + clamp(cx - half, 0, w), y + cy + j, Math.min(half * 2, w - cx + half), 1, j > 0 ? "#e0eef0" : "#ffffff"); } // prettier-ignore
  }
  // hills, a wood, and a neighbour
  for (let i = 0; i < w; i++) {
    const far = horizon - 5 - Math.round(3 * Math.sin(i * 0.07 + 1) + 1.5 * Math.sin(i * 0.19));
    box(ctx, x + i, y + far, 1, horizon - far + 2, dim(hill));
    const wood = horizon - 2 - Math.round(1.6 + 1.6 * Math.abs(Math.sin(i * 0.42)) + Math.sin(i * 1.1) * 0.6);
    if (i < w * 0.36 || i > w * 0.7) box(ctx, x + i, y + wood, 1, horizon - wood + 1, dim(season === "autumn" ? "#a8662c" : season === "winter" ? "#7c97ae" : "#4b8a48")); // prettier-ignore
  }
  const hx = x + Math.round(w * 0.5);
  box(ctx, hx, y + horizon - 6, 9, 6, dim("#fff3dc"));
  for (let j = 0; j < 4; j++)
    box(ctx, hx - 1 + j, y + horizon - 6 - j, 11 - j * 2, 1, dim(season === "winter" ? "#ffffff" : BARN[1]));
  box(ctx, hx + 3, y + horizon - 4, 2, 2, night ? "#ffd98a" : "#7a9aa8");
  // the field itself: rows that come closer
  const crop = tones(field.map(dim));
  const noise = valueNoise(seeded(3), 32);
  area(ctx, x, y + horizon, w, h - horizon, (i, j) => {
    const deep = j / (h - horizon);
    const row = Math.sin((i - w * 0.42) / (1.2 + deep * 9)) * 0.14;
    return pick(
      crop,
      clamp(
        0.12 + deep * 0.42 + row * deep * 2 + (noise(i * (0.9 - deep * 0.5), j * 0.7) - 0.5) * 0.7 * (0.4 + deep),
        0,
        1,
      ),
      i,
      j,
    );
  });
  if (season === "summer")
    for (let i = 0; i < 60; i++) {
      const deep = Math.sqrt(rnd());
      const ex = x + rnd() * (w - 2);
      const ey = y + horizon + deep * (h - horizon - 3);
      box(ctx, ex, ey, 1, 2 + deep * 2, dim(i % 3 ? STRAW[0] : STRAW[1]));
      box(ctx, ex, ey + 2 + deep * 2, 1, 1, dim(STRAW[3]));
    }
  // a path leads there
  for (let j = 0; j < h - horizon; j++) {
    const deep = j / (h - horizon);
    const at = w * 0.56 - deep * w * 0.1 + Math.sin(deep * 4) * 3;
    const half = 1 + deep * 8;
    box(
      ctx,
      x + at - half,
      y + horizon + j,
      half * 2,
      1,
      dim(season === "winter" ? "#d3e2f0" : j % 3 ? "#d9b27c" : "#cba069"),
    );
  }
}

/* ---- inside ---- */

// One row per line, so the drawings stay drawings:
// prettier-ignore
const CORN = [
  "..h..",
  ".hHh.",
  ".HHh.",
  ".YyY.",
  "YYyYo",
  "YyYyo",
  "YYyYo",
  "YyYyo",
  ".YyYo",
  "..oo.",
];
const ONION = ["..s..", ".OOo.", "OwOOo", "OOOOo", ".OOo."];
const PANTRY = {
  H: "#eee6b4",
  h: "#a8a45a",
  Y: "#ffe27a",
  y: "#eda92c",
  o: "#a8661c",
  O: "#e39a60",
  w: "#ffdcae",
  s: "#c9a467",
};

/** Things that hang on the wall and stand around, as in every barn. */
function paintStuff(ctx, l, door) {
  const half = l.open / 2;
  // corn and onions hang from the beam to dry
  const string = (x, long) => box(ctx, x, AT.beam, 1, long, "#c9a467");
  const corn = (x) => {
    string(x, 8);
    for (const [u, v] of [[-5, 3], [1, 2], [-2, 7]]) stamp(ctx, CORN, x + u, AT.beam + v, PANTRY); // prettier-ignore
  };
  const onions = (x) => {
    string(x, 18);
    for (const [u, v] of [[-4, 2], [0, 4], [-4, 7], [0, 10], [-3, 13]]) stamp(ctx, ONION, x + u, AT.beam + v, PANTRY); // prettier-ignore
  };
  corn(-half + 9);
  onions(-half + 19);
  corn(half - 48);
  onions(half - 23);
  // a horseshoe over the back door brings luck
  stamp(ctx, [".AAAA.", "AB..BC", "AB..BC", "AB..BC", ".B..C."], door.x - 3, door.y - 11, { A: TIN[0], B: TIN[1], C: TIN[3] }); // prettier-ignore
}

function paintInside(l, time, season) {
  const { W, mid, open } = l;
  const [canvas, ctx] = sheet(W);
  const half = open / 2;
  const door = { x: l.donkey + 2, y: 66, half: 29 };
  ctx.translate(mid, 0);
  // the back wall, dark under the roof
  boards(
    ctx,
    -half,
    AT.beam - 2,
    open,
    AT.back - AT.beam + 3,
    ["#b07a46", "#96643a", "#7c4f2c", "#623c20", "#4a2c17", "#35200f"],
    {
      wide: 8,
      seed: 4,
      shade: (i, j) => 0.26 * (1 - j / 76) + 0.3 * smooth(0.72, 1, Math.abs(i - half) / half),
    },
  );
  for (const y of [74, 104]) beam(ctx, -half, y, open, 4, ["#b9834c", "#8f5e34", "#5f3a1e"], "#3a2210");
  for (const x of [-half + 44, half - 47])
    post(ctx, x, AT.beam, 5, AT.back - AT.beam, ["#b9834c", "#8f5e34", "#5f3a1e"], "#3a2210");
  // hay hangs down from the loft
  const rnd = seeded(8);
  for (let x = -half; x < half; x++) {
    const long = 3 + Math.max(0, Math.sin(x * 0.045 + 1) * 7 + Math.sin(x * 0.4) * 2 + rnd() * 3);
    box(ctx, x, AT.beam - 2, 1, long, STRAW[rnd() < 0.3 ? 1 : rnd() < 0.6 ? 2 : 3]);
    box(ctx, x, AT.beam - 2 + long, 1, 1, STRAW[4]);
  }
  paintStuff(ctx, l, door);
  // the floor runs towards us
  const planks = tones(["#f0cd90", ...WOOD]);
  const deep = AT.floor - AT.back;
  const side = l.body / 2;
  const grain = valueNoise(seeded(6), 32);
  area(ctx, -side, AT.back, side * 2, deep, (i, j) => {
    const x = (i + 0.5 - side) / (0.82 + (0.18 * j) / deep); // where that plank reaches the edge
    if (Math.abs(i + 0.5 - side) > half + 2 + (j / deep) * (side - half - 2)) return 0;
    const at = ((x % 13) + 13) % 13;
    const n = Math.floor(x / 13);
    let f = 0.34 + ((((n * 7) % 5) + 5) % 5) * 0.03 - (j / deep) * 0.16 + (grain(x * 0.22, j * 0.9) > 0.62 ? 0.14 : 0);
    if (at < 1) f = 0.92;
    else if (at < 2.2) f -= 0.12;
    if (j === 0) f = 1;
    return pick(planks, clamp(f, 0, 1), i, j);
  });
  // bales along the back wall: the mouse needs a place where everybody can see it
  for (const [x, y, w, h, seed] of l.bales) {
    shadow(ctx, x + w / 2 + 3, y, w / 2 + 5, 3);
    paintBale(ctx, x, y, w, h, seed);
  }
  for (const [who, x, y] of l.places) if (who !== "mouse") shadow(ctx, x + 2, y - 1, who === "hen" ? 34 : 24, 5);
  ctx.setTransform(1, 0, 0, 1, 0, 0);

  const lamps = l.lamps;
  const part = [mid - side - 1, AT.beam - 2, mid + side + 1, AT.floor + 1];
  if (time === "night")
    relight(ctx, part, (x, y) => {
      let light = 0.12;
      for (const [lx, ly] of lamps) light = Math.max(light, 1.15 - dist((x - mid - lx) * 0.8, y - ly) / 92);
      return light - 0.3 * smooth(0.86, 1, Math.abs(x - mid) / half);
    }, { mul: [0.44, 0.38, 0.42], add: [4, 4, 16] }, LANTERN); // prettier-ignore
  else
    relight(ctx, part, (x, y) => {
      // daylight comes in through the front, and the back door throws a patch of it on the floor
      const patch = y >= AT.back ? smooth(1.15, 0.85, Math.abs(x - mid - door.x - (y - AT.back) * 0.8) / (door.half + (y - AT.back) * 0.5)) : 0; // prettier-ignore
      return Math.max(0.5 + 0.42 * smooth(AT.beam, AT.back, y) - 0.35 * smooth(0.8, 1, Math.abs(x - mid) / half), patch);
    }, INDOORS, DAYLIGHT); // prettier-ignore

  // the back door stands open
  ctx.translate(mid, 0);
  const { x, y, half: dh } = door;
  const wood = time === "night" ? ["#d9a45c", "#a8713c", "#6c4120"] : [CREAM[0], CREAM[1], CREAM[2]];
  box(ctx, x - dh - 5, y - 5, dh * 2 + 10, AT.back - y + 5, "#3a2210");
  box(ctx, x - dh - 4, y - 4, dh * 2 + 8, AT.back - y + 4, wood[1]);
  box(ctx, x - dh - 4, y - 4, dh * 2 + 8, 1, wood[0]);
  box(ctx, x - dh - 4, y - 4, 1, AT.back - y + 4, wood[0]);
  box(ctx, x + dh + 3, y - 4, 1, AT.back - y + 4, wood[2]);
  box(ctx, x - dh - 1, y - 1, dh * 2 + 2, AT.back - y + 1, "#3a2210");
  paintField(ctx, x - dh, y, dh * 2, AT.back - y, time, season);
  if (time === "day") {
    // and the cracks between the boards let some of that light through
    for (let i = -half + 7; i < half - 6; i += 8) {
      if (Math.abs(i - x) < dh + 8) continue;
      const from = 80 + rnd() * 14;
      const long = 6 + rnd() * 16;
      if (rnd() < 0.62) box(ctx, i, from, 1, long, rnd() < 0.5 ? "#ffe9b0" : "#f7cf86");
    }
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  return canvas;
}

/* ---- outside ---- */

const LOFT = { day: tones(["#3a2114", "#341d13", "#2b170f"]), night: tones(["#ffd983", "#f2a848", "#b9682a", "#6b3318"]) }; // prettier-ignore

/** The roof line of the barn: how high it is `d` away from the middle. */
const roofAt = (l, d) => {
  const knee = l.body * 0.36;
  const edge = l.body / 2 + 7;
  return d < knee
    ? AT.ridge + (d / knee) * 12
    : AT.ridge + 12 + ((d - knee) / (edge - knee)) * (AT.eaves - AT.ridge - 9);
};

/** One of the two big doors, wide open; `side` −1 is the left one. */
function paintDoor(ctx, l, side) {
  const w = l.door;
  if (!w) return;
  const near = side * (l.body / 2 + 1); // the hinges
  const grow = clamp((44 - w) * 0.16, 0, 5); // the end that is closer to us is bigger
  const top = AT.beam - 6;
  const list = tones(side < 0 ? BARN : [BARN[1], BARN[2], BARN[2], BARN[3]]);
  const trim = tones(side < 0 ? CREAM : CREAM.slice(1).concat("#86694a"));
  const gap = tone(BARN[3]);
  const line = tone(REDLINE);
  const wide = Array.from({ length: w }, (_, i) => Math.round((grow * (i + 0.5)) / w));
  area(ctx, side < 0 ? near - w : near, top, w, AT.floor + 5 - top, (column, y) => {
    const i = side < 0 ? w - 1 - column : column; // counted from the hinges
    const y0 = AT.beam - wide[i];
    const y1 = AT.floor - 2 + wide[i];
    const above = y + top - y0;
    const below = y1 - 1 - y - top;
    if (above < 0 || below < 0) return 0;
    // a frame with a bar in the middle and a cross in each half
    const tall = y1 - y0;
    const v = ((above / tall) % 0.5) * 2;
    const at = Math.min(i, w - 1 - i);
    const edge = Math.min(above, below);
    const bar = Math.abs(above - tall / 2);
    if (at === 0 || edge === 0) return line;
    if (at < 4) return trim[at === 1 && side < 0 === i > w / 2 ? 0 : 1];
    if (edge < 4 || bar < 2) return trim[edge === 1 || bar < 0.6 ? 0 : 1];
    if (at === 4 || edge === 4 || bar < 3) return line;
    const f = (i + 0.5) / w;
    const cross = Math.min(Math.abs(v - f), Math.abs(1 - v - f)) * w * 0.72;
    if (cross < 1.7) return trim[cross < 0.8 ? 0 : 1];
    if (cross < 2.7) return line;
    return i % 5 ? list[(i % 5 === 1 ? 0 : 1) + ((y * 7 + i * 3) % 23 ? 0 : 1)] : gap;
  });
  // iron hinges
  for (const y of [AT.beam + 12, AT.floor - 20]) box(ctx, side < 0 ? near - 9 : near - 1, y, 10, 2, "#4a4440");
}

/** A pitchfork leans on the door; its foot is in the grass. */
function paintFork(ctx, x, y) {
  const line = "#3a2012";
  for (let j = 0; j < 62; j++) {
    const at = x + Math.round(j * 0.13);
    box(ctx, at - 1, y + 17 + j, 4, 1, line);
    box(ctx, at, y + 17 + j, 1, 1, WOOD[0]);
    box(ctx, at + 1, y + 17 + j, 1, 1, WOOD[2]);
  }
  const prongs = [-5, -2, 2, 5];
  for (const i of prongs) box(ctx, x + i - 1, y, 4, 13, line);
  box(ctx, x - 6, y + 11, 14, 5, line);
  for (const i of prongs) {
    box(ctx, x + i, y + 1, 1, 11, TIN[0]);
    box(ctx, x + i + 1, y + 2, 1, 10, TIN[2]);
  }
  box(ctx, x - 5, y + 12, 12, 1, TIN[1]);
  box(ctx, x - 4, y + 13, 10, 1, TIN[3]);
  box(ctx, x - 1, y + 14, 4, 4, TIN[2]);
}

function paintOutside(l, time, season) {
  const { W, mid, body, open } = l;
  const [canvas, ctx] = sheet(W);
  ctx.translate(mid, 0);
  const half = body / 2;
  const edge = half + 7;
  paintDoor(ctx, l, -1);
  paintDoor(ctx, l, 1);
  if (l.door > 34) paintFork(ctx, half + 21, 98);
  // red boards, up to the roof
  const red = tones([...BARN, "#5e1c16"]);
  const rnd = seeded(5);
  const own = Array.from({ length: 80 }, () => rnd() * 0.2);
  const grain = valueNoise(rnd, 32);
  const roofs = Array.from({ length: body }, (_, i) => roofAt(l, Math.abs(i + 0.5 - half)));
  area(ctx, -half, 0, body, AT.floor + 2, (i, j) => {
    const under = j - roofs[i];
    if (under < 3 || (j > AT.beam && Math.abs(i + 0.5 - half) < open / 2)) return 0;
    const at = i % 5;
    let f = 0.26 + own[Math.floor(i / 5)] + (grain(i * 0.8, j * 0.12) > 0.68 ? 0.14 : 0) + (i / body) * 0.12;
    if (at === 0) f -= 0.12;
    if (at === 4) f = 0.86;
    if (under < 11) f += 0.4 * smooth(11, 5, under); // the roof throws a shadow
    return pick(red, clamp(f, 0, 1), i, j);
  });
  // corner boards and the big beam
  for (const side of [-1, 1]) {
    post(ctx, side < 0 ? -half : half - 4, AT.eaves, 4, AT.floor + 2 - AT.eaves, CREAM, side < 0 ? REDLINE : undefined);
    box(ctx, side < 0 ? -half - 1 : half, AT.eaves, 1, AT.floor + 2 - AT.eaves, REDLINE);
    post(
      ctx,
      side < 0 ? -open / 2 - 4 : open / 2,
      AT.beam - 1,
      4,
      AT.floor + 3 - AT.beam,
      CREAM,
      side < 0 ? undefined : REDLINE,
    );
    if (side < 0) box(ctx, -open / 2 - 5, AT.beam - 1, 1, AT.floor + 3 - AT.beam, REDLINE);
  }
  beam(ctx, -half, AT.beam - 5, body, 5, CREAM, REDLINE);
  for (let x = -half + 8; x < half; x += 36) box(ctx, x, AT.beam - 3, 1, 1, "#7a5a3c");
  // the pole the weathercock turns on
  box(ctx, -1, AT.vane, 3, AT.ridge - AT.vane, "#33242a");
  box(ctx, 0, AT.vane, 1, AT.ridge - AT.vane, "#d99327");
  // the roof: a trim, and the shingles seen from the side
  const roof = season === "winter" ? ["#ffffff", "#e3eef8", "#b4cbe2", "#7c97b4"] : TIN;
  for (let x = -edge; x < edge; x++) {
    const y = Math.round(roofAt(l, Math.abs(x + 0.5)));
    const lit = x < 0;
    box(ctx, x, y - 1, 1, 1, "#33242a");
    box(ctx, x, y, 1, 1, lit ? roof[0] : roof[1]);
    box(ctx, x, y + 1, 1, 2, lit ? roof[1] : roof[2]);
    box(ctx, x, y + 3, 1, 1, "#33242a");
    if (Math.abs(x + 0.5) < half + 4) {
      box(ctx, x, y + 4, 1, 3, lit ? CREAM[0] : CREAM[1]);
      box(ctx, x, y + 7, 1, 1, REDLINE);
    }
  }
  if (season === "winter") {
    // snow lies on it, and icicles hang from it
    for (let x = -edge; x < edge; x++) {
      const y = Math.round(roofAt(l, Math.abs(x + 0.5)));
      const thick = 2 + Math.round(1 + Math.sin(x * 0.23) + Math.sin(x * 0.51 + 1));
      box(ctx, x, y - thick, 1, thick, "#ffffff");
      box(ctx, x, y, 1, 1, "#cfe0f2");
    }
    for (let x = -half + 3; x < half - 4; x += 4 + rnd() * 13)
      icicle(ctx, x, roofAt(l, Math.abs(x)) + 7, 3 + rnd() * 4);
  }
  for (const side of [-1, 1]) box(ctx, side < 0 ? -edge - 1 : edge, roofAt(l, edge) - 1, 1, 6, "#33242a");
  // the hatch of the loft, with hay in it: somebody lives there
  box(ctx, -13, 21, 26, 15, REDLINE);
  box(ctx, -12, 22, 24, 13, CREAM[1]);
  box(ctx, -12, 22, 24, 1, CREAM[0]);
  box(ctx, 11, 22, 1, 13, CREAM[2]);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (time === "night")
    relight(ctx, [mid - half - l.door - 10, 0, mid + half + l.door + 10, AT.ground + 1], (x, y) => {
      // light spills out of the barn
      const dx = Math.max(0, Math.abs(x - mid) - open / 2);
      const dy = Math.max(0, AT.beam - y);
      let light = 0.62 - dist(dx, dy * 1.5) / 60;
      for (const [lx, ly] of l.lamps) light = Math.max(light, 0.95 - dist(x - mid - lx, (y - ly) * 1.2) / 44);
      return Math.max(light, 0.9 - dist(x - mid, y - 29) / 26);
    }, MOON, LANTERN); // prettier-ignore
  // whoever lives in the loft has a light on at night
  area(ctx, mid - 10, 24, 20, 11, (i, j) => {
    const near = 1 - dist((i - 9.5) / 13, (j - 7) / 9);
    return pick(LOFT[time], clamp(1 - near, 0, 1), i, j);
  });
  return canvas;
}

/* ---- in front ---- */

/** A wheel with spokes, as they made them for hay wagons. */
function paintWheel(ctx, cx, cy, r) {
  const wood = tones([...WOOD, "#3a2012"]);
  const line = pack(...rgb(INK));
  const tyre = tones(["#8d9296", "#646a70", "#454a52"]);
  area(ctx, cx - r - 1, cy - r - 1, r * 2 + 2, r * 2 + 2, (i, j) => {
    const x = i - r - 0.5;
    const y = j - r - 0.5;
    const d = dist(x, y);
    const light = clamp(0.5 + (x * 0.44 + y * 0.9) / (r * 2.2), 0, 1);
    if (d > r) return 0;
    if (d > r - 1) return line;
    if (d > r - 2.4) return tyre[light < 0.42 ? 0 : light < 0.66 ? 1 : 2];
    if (d > r - 5.6) return pick(wood, clamp((d > r - 3.4 ? 0.2 : 0) + light * 0.6, 0, 1), i, j);
    if (d > r - 6.6) return line;
    if (d < 1.6) return line;
    if (d < 4.4) return pick(wood, clamp(light * 0.7, 0, 1), i, j);
    if (d < 5.2) return line;
    const a = (((Math.atan2(y, x) / TAU) * 10) % 1) + 1;
    const off = Math.abs((a % 1) - 0.5) * (TAU / 10) * d;
    return off < 1 ? wood[light < 0.5 ? 1 : 2] : off < 1.9 ? line : 0;
  });
}

/** It is dark under the wagon; behind it lies the meadow in its shadow, and the wheels of the other side. */
function paintUnderneath(ctx, l, meadow) {
  const side = l.wheels[1] + 9; // the wheels hide where it ends
  const dark = tones(["#20120d", "#2b1a14", "#38251a"]);
  const shade = pack(...rgb(meadow).map((v, k) => Math.round(v * 0.62 + [16, 12, 8][k] * 0.6)));
  const wood = tones(["#5e3f28", "#4a3020"]);
  const high = AT.ground - 1 - AT.board;
  area(ctx, -side, AT.board, side * 2, high, (i, j) => {
    const x = i - side;
    if (j > high - 7 && (j - high + 7) / 8 > bayer(i, j)) return 0; // the sun reaches the grass again
    for (const wheel of l.wheels) {
      const d = dist(x - wheel + Math.sign(wheel) * 15, j - 3);
      if (d < 14 && d > 11) return wood[d > 12.6 ? 0 : 1];
      if (d < 11 && (Math.abs(x - wheel + Math.sign(wheel) * 15) < 1 || Math.abs(j - 3) < 1)) return wood[1];
    }
    if (j > 1 && j < 5) return wood[j === 2 ? 0 : 1]; // the axle's beam
    if (j > high - 9 - Math.sin(x * 0.11) * 1.4) return shade;
    return pick(dark, clamp(j / 11, 0, 1), i, j);
  });
}

/** Where the shaft lies, from the wagon down to the ground. */
export const shaftAt = (l, x) => Math.round(AT.board + 3 + (10 - l.body / 2 - x) * 0.3);

const CARROT = ["..G.G..", ".GGgG..", "..GgG..", ".OoooR.", ".OoooR.", "..OoR..", "..ooR..", "...o...", "...o..."];
const ROCKS = [["..AAA..", ".ABBBC.", "ABBBCCD", ".CCDDD."], [".AAB.", "ABBCD", ".CDD."]]; // prettier-ignore

function paintFront(l, time, season) {
  const { W, mid, body, half } = l;
  const [canvas, ctx] = sheet(W);
  const side = body / 2;
  const { grass, bits } = LAND[season];
  const rnd = seeded(31);
  const noise = valueNoise(seeded(2), 32);
  ctx.translate(mid, 0);

  // a slice of the ground: grass, soil, and what is in it
  const soil = tones(["#b9814f", ...SOIL, "#3d2414"]);
  const green = tones(grass);
  const surface = (x) => AT.ground - 5 + surfaceAt(x) + Math.round(5 * smooth(0.93, 1, Math.abs(x) / half));
  const under = (x) => {
    const f = Math.abs(x) / half;
    return H - 1 - Math.round(2.4 * fractal(noise, x * 0.09 + 50, 1, 3) + 11 * smooth(0.82, 1, f) ** 1.6);
  };
  const columns = Array.from({ length: half * 2 }, (_, i) => {
    const x = i - half;
    const roots = 5 + Math.round(fractal(noise, x * 0.21, 7, 2) * 5) + (x % 3 === 0 ? 1 : 0);
    return [surface(x), under(x), roots];
  });
  const from = AT.ground - 12;
  area(ctx, -half, from, half * 2, H - from, (i, y) => {
    const j = y + from;
    const x = i - half;
    const [top, bottom, roots] = columns[i];
    if (j < top || j > bottom) return 0;
    if (j === bottom) return soil[5];
    const deep = j - top;
    if (deep < roots)
      return pick(green, clamp(0.16 + (deep / roots) * 0.72 + (noise(x * 0.5, j * 0.6) - 0.5) * 0.3, 0, 1), i, j);
    if (deep === roots) return soil[5];
    return pick(soil, clamp(0.28 + ((deep - roots) / 14) * 0.5 + (noise(x * 0.24, j * 0.3) - 0.5) * 0.7, 0, 1), i, j);
  });
  for (let i = 0; i < half / 9; i++) {
    const x = (rnd() * 2 - 1) * (half - 20);
    stamp(ctx, ROCKS[i % 2], x, H - 11 + rnd() * 4, { A: STONE[0], B: STONE[1], C: STONE[2], D: STONE[3] });
  }
  stamp(ctx, CARROT, half * 0.62, AT.ground - 1, { G: LEAF[1], g: LEAF[3], O: "#ffb057", o: "#f0801f", R: "#b8520f" });
  stamp(ctx, CARROT, -half * 0.76, AT.ground - 1, { G: LEAF[1], g: LEAF[3], O: "#ff9db0", o: "#e2476a", R: "#a12446" });

  paintUnderneath(ctx, l, grass[4]);
  // the shaft in front of the wagon, where there is room
  if (l.door) {
    for (let x = -side + 10; x > -side - l.door - 6; x--) {
      const y = shaftAt(l, x);
      box(ctx, x, y - 1, 1, 1, INK);
      box(ctx, x, y, 1, 1, WOOD[0]);
      box(ctx, x, y + 1, 1, 2, WOOD[1]);
      box(ctx, x, y + 3, 1, 1, WOOD[3]);
      box(ctx, x, y + 4, 1, 1, INK);
    }
    const tip = -side - l.door - 8;
    box(ctx, tip, shaftAt(l, tip) - 1, 4, 6, TIN[2]);
    box(ctx, tip, shaftAt(l, tip) - 1, 4, 1, TIN[0]);
  }
  for (const x of l.wheels) paintWheel(ctx, x, AT.board + 4, 16);

  // the edge of the stage
  const red = tones([...BARN, "#5e1c16"]);
  const grain = valueNoise(seeded(9), 32);
  box(ctx, -side - 3, AT.floor - 1, body + 6, 1, "#5c3a1e");
  beam(ctx, -side - 3, AT.floor, body + 6, 3, [WOOD[0], WOOD[1], WOOD[2]], INK);
  area(ctx, -side - 2, AT.floor + 4, body + 4, AT.board - AT.floor - 4, (i, j) => {
    const at = i % 44;
    let f = 0.3 + (j / 7) * 0.34 + (grain(i * 0.12, j * 0.9) > 0.6 ? 0.16 : 0) + (i / body) * 0.1;
    if (j === 0) f = 0.05;
    if (at === 0) f = 1;
    return pick(red, clamp(f, 0, 1), i, j);
  });
  for (let x = -side + 1; x < side; x += 44)
    for (const y of [AT.floor + 6, AT.board - 3]) box(ctx, x, y, 1, 1, "#ffcf9a");
  box(ctx, -side - 3, AT.board, body + 6, 1, INK);
  for (const s of [-1, 1]) box(ctx, s < 0 ? -side - 4 : side + 3, AT.floor, 1, AT.board - AT.floor, INK);
  // tufts of grass around the wheels
  for (let i = 0; i < half / 3; i++) {
    const x = Math.round((rnd() * 2 - 1) * (half - 4));
    const y = surface(x);
    const tall = 2 + rnd() * 4;
    for (let k = -2; k <= 2; k++)
      box(ctx, x + k, y - tall + Math.abs(k) * 1.4, 1, tall - Math.abs(k), grass[k < 0 ? 1 : 2]);
  }
  // small flowers, or leaves that have come down
  for (let i = 0; i < half / 5 && bits.length; i++) {
    const x = Math.round((rnd() * 2 - 1) * (half - 8));
    const y = surface(x) + Math.round(rnd() * 4);
    const color = bits[i % bits.length];
    if (season === "autumn") {
      box(ctx, x, y, 3, 1, color);
      box(ctx, x + 1, y - 1, 2, 1, color);
    } else {
      box(ctx, x - 1, y, 3, 1, color);
      box(ctx, x, y - 1, 1, 3, color);
      box(ctx, x, y, 1, 1, "#e8952a");
    }
  }
  if (season === "winter")
    for (let x = -side; x < side - 2; x += 3 + rnd() * 12) icicle(ctx, x, AT.board, 2 + rnd() * 4);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (time === "night")
    relight(ctx, [mid - half - 2, AT.floor - 2, mid + half + 2, H], (x, y) => {
      let light = 0.5 - Math.max(0, Math.abs(x - mid) - side + 26) / 60 - Math.max(0, y - AT.ground) / 26;
      for (const [lx] of l.lamps) light = Math.max(light, 0.86 - dist((x - mid - lx) * 0.9, (y - AT.floor) * 1.5) / 70);
      return light;
    }, MOON, LANTERN); // prettier-ignore
  return canvas;
}

/* ---- */

const painted = new Map();
/** Is there a barn of any size already? */
export const hasBarn = () => [...painted.values()].some((set) => !set.todo.length);
/**
 * The barn for a stage: `back` and `front` are canvases as large as the stage. Painting it takes longer than a frame
 * may, so every call does a part of the work and returns null, until there is nothing left to do; or it's done `atOnce`.
 * @param {object} l What `layoutFor` returned, and who stands where (`places`, `donkey`, `bales`, `lamps`, `wheels`;
 *   bandEngine.js).
 * @param {"day"|"night"} time
 * @param {string} season As in <html data-season>.
 * @param {boolean} [atOnce]
 */
export function bandWagon(l, time, season, atOnce) {
  const key = `${l.W}-${time}-${season}`;
  let set = painted.get(key);
  if (!set) {
    // a window that is being resized asks for a new width all the time
    if (painted.size > 5) painted.delete(painted.keys().next().value);
    const [back, b] = sheet(l.W, H, false);
    const [front, f] = sheet(l.W, H, false);
    const todo = [
      () => b.drawImage(paintInside(l, time, season), 0, 0),
      () => b.drawImage(paintOutside(l, time, season), 0, 0),
      () => f.drawImage(paintFront(l, time, season), 0, 0),
    ];
    painted.set(key, (set = { back, front, todo }));
  }
  const { todo } = set;
  if (atOnce) while (todo.length) todo.shift()();
  if (!todo.length) return set;
  todo.shift()();
  return null;
}
