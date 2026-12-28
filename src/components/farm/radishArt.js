/* ====================================================================
   RADISH ART — a giant radish, its foliage, the soil and who lives in it
   --------------------------------------------------------------------
   Framework-free. Painted pixel by pixel from its shape, so that it can be
   squashed and its leaves can bend without a pixel getting out of place.
   radishEngine.js makes it move.
   ==================================================================== */

import { bayer } from "../pixelArt.js";
import {
  ball,
  clamp,
  makeCanvas,
  pack,
  paintPixels,
  rasterise,
  rgb,
  seeded,
  valueNoise,
  withOutline,
} from "../scene/pixelTools.js";
import { LEAF, SOIL, STONE } from "./palette.js";
import { ladder, mix } from "./tones.js";

const solid = (hex) => pack(...rgb(hex));
const SUN = [-0.5, -0.62, 0.6]; // where the light comes from: the upper left, in front of the picture

/* ---------- the root ---------- */

// Its measures in art pixels: half of its width, how far below the shoulder that is, and how long it is.
const ROOT = { half: 29, belly: 25, long: 64 };
/** The picture of a root; the shoulder is at `top` in the middle of it. */
export const ROOT_BOX = { W: 76, H: 74, top: 5 };

/** Half of its width `y` pixels below the shoulder: plump, and drawn out to a thin tip. */
const halfAt = (y) => {
  if (y < 0 || y > ROOT.long) return 0;
  if (y < ROOT.belly) return ROOT.half * (1 - ((ROOT.belly - y) / ROOT.belly) ** 2.35) ** (1 / 2.2);
  return ROOT.half * (1 - ((y - ROOT.belly) / (ROOT.long - ROOT.belly)) ** 1.55) ** 1.3;
};

// Lines in the skin: [x from the middle, y below the shoulder, length]
const FRECKLES = [
  [9, 9, 4],
  [17, 17, 3],
  [-19, 30, 4],
  [4, 33, 3],
  [20, 27, 4],
  [-6, 38, 4],
  [13, 38, 3],
];

// Thin side roots: [which side, y below the shoulder, how far they reach, how far they sink on the way]
const ROOTLETS = [
  [-1, 44, 9, 5],
  [-1, 49, 6, 5],
  [1, 42, 7, 6],
  [1, 48, 9, 5],
];

/**
 * The root in somebody's colour.
 * @param {string} color
 * @param {number} wide Stretched by this much (1 = as it grew).
 * @param {number} high
 * @returns {HTMLCanvasElement} ROOT_BOX.W × ROOT_BOX.H
 */
export function paintRoot(color, wide = 1, high = 1) {
  const skin = ladder(color);
  const line = skin[5];
  const white = ["#fffdf6", mix("#fbeede", color, 0.07), mix("#e6cbbd", color, 0.16), mix("#b98f86", color, 0.22)];
  const inks = [...skin, ...white].map(solid);
  const shine = solid(mix(skin[0], "#ffffff", 0.8));
  const c = makeCanvas(ROOT_BOX.W - 2, ROOT_BOX.H - 2);
  const mid = c.width / 2;
  const random = seeded(11);
  const streaks = Array.from({ length: c.width }, () => random() * 7);
  paintPixels(c.getContext("2d"), c.width, c.height, (px, py) => {
    const x = (px + 0.5 - mid) / wide;
    const y = (py + 1.5 - ROOT_BOX.top) / high;
    const half = halfAt(y);
    if (!half || Math.abs(x) > half) return 0;
    const nx = x / half;
    const ny = y < ROOT.belly ? (y - ROOT.belly) / ROOT.belly : ((y - ROOT.belly) / (ROOT.long - ROOT.belly)) * 0.75;
    const nz = Math.sqrt(Math.max(0, 1 - nx * nx * 0.92 - ny * ny * 0.8));
    const light = nx * SUN[0] + ny * SUN[1] + nz * SUN[2];
    const dither = (bayer(px, py) - 0.5) * 0.13;
    // the gloss: a bean and a dot
    const gx = (x + 13) * 0.82 + (y - 11) * 0.57;
    const gy = (y - 11) * 0.82 - (x + 13) * 0.57;
    if ((gx / 7.2) ** 2 + (gy / 2.7) ** 2 < 1 || Math.hypot(x + 21.5, (y - 21) * 0.8) < 1.8) return shine;
    const v = light + dither;
    // it gets white towards the tip, in streaks
    const pale = y - 37 - streaks[clamp(Math.round(nx * 30 + mid), 0, c.width - 1)] - Math.abs(nx) * 3;
    if (pale > 0) return inks[6 + (v > 0.42 ? 0 : v > 0.12 ? 1 : v > -0.22 ? 2 : 3)];
    let tone = v > 0.87 ? 0 : v > 0.68 ? 1 : v > 0.28 ? 2 : v > 0 ? 3 : 4;
    // light that the ground throws back, just inside the edge
    if (tone > 2 && y > 14 && half - x > 1.4 && half - x < 3.4) tone -= 1;
    if (tone < 4)
      for (const [fx, fy, n] of FRECKLES)
        if (Math.floor(y) === fy + (Math.abs(x) > 14 ? 1 : 0) && x >= fx && x < fx + n) tone += 1;
    // the shoulder dips where the leaves come out
    if (y < 5 && Math.abs(x) < 11 - y * 1.6) tone = Math.max(tone, y < 2.5 ? 4 : 3);
    return inks[tone];
  });
  const out = withOutline(c, line);
  // fine rootlets, across the line around it: first their dark edge, then themselves
  const ctx = out.getContext("2d");
  for (const edge of [1, 0])
    for (const [side, from, reach, sink] of ROOTLETS) {
      const start = halfAt(from) * wide - 1;
      let last = null;
      for (let i = 0; i < reach; i++) {
        const f = i / (reach - 1);
        const x = Math.floor(ROOT_BOX.W / 2 + side * (start + i));
        const y = Math.floor(ROOT_BOX.top + from * high + f * f * sink);
        const high1 = last === null ? 1 : Math.max(1, y - last);
        ctx.fillStyle = edge ? line : i < 2 ? white[0] : white[1];
        if (edge && i > 0) ctx.fillRect(x - 1, y - high1, 3, high1 + 2);
        else if (!edge) ctx.fillRect(x, y - high1 + 1, 1, high1);
        last = y;
      }
    }
  return out;
}

/* ---------- the foliage ---------- */

/** The picture of a leaf, and where in it the foot of its stalk is. */
export const LEAF_BOX = { W: 74, H: 56, x: 37, y: 52 };

/** The leaves from the back to the front: `at` = the way they lean, `curl` = how much more they do at the tip. */
export const FOLIAGE = [
  { at: -1.02, curl: -0.8, long: 31, wide: 7, tones: 1 },
  { at: 1.06, curl: 0.8, long: 30, wide: 7, tones: 2 },
  { at: -0.55, curl: -0.66, long: 36, wide: 7.8, tones: 0 },
  { at: 0.6, curl: 0.66, long: 35, wide: 7.8, tones: 1 },
  { at: 0.16, curl: 0.3, long: 37, wide: 7.4, tones: 1 },
  { at: -0.2, curl: -0.3, long: 33, wide: 7, tones: 0 },
  { at: 0.34, curl: 0.55, long: 22, wide: 5, tones: 0 },
];

/**
 * One leaf, bent.
 * @param {object} shape One of FOLIAGE.
 * @param {number} flex 0 as it grew, 1 pressed down by the wind of a jump, -1 all closed up.
 * @param {string} color The radish's colour: it runs a little way up the stalks.
 */
export function paintLeaf({ at, curl, long, wide, tones }, flex, color) {
  const side = Math.sign(at);
  const greens = [LEAF[0], LEAF[1], mix(LEAF[1], LEAF[2], 0.55), LEAF[2], LEAF[3], mix(LEAF[3], LEAF[4], 0.5)].map(
    solid,
  );
  const skin = ladder(color);
  const stalk = [skin[2], skin[1], mix(LEAF[0], skin[1], 0.4), LEAF[0]].map(solid);
  const { W, H } = LEAF_BOX;
  const picture = new Uint32Array((W - 2) * (H - 2));
  let x = LEAF_BOX.x - 1;
  let y = LEAF_BOX.y - 1;
  const steps = long * 2;
  for (let i = 0; i <= steps; i++) {
    const s = i / steps;
    const a = at + side * flex * 0.4 * s + (curl + side * flex * 0.85) * s * s;
    x += Math.sin(a) / 2;
    y -= Math.cos(a) / 2;
    // stalk, then a blade that gets broader and ends round, with a wavy edge
    const u = (s - 0.2) / 0.8;
    const blade = u < 0 ? 0 : Math.sin(Math.min(1, u ** 0.92) * Math.PI) ** 0.62 * (0.62 + 0.42 * u);
    const half = Math.max(1, wide * blade * (1 + 0.15 * Math.sin(s * long * 0.95)));
    const nx = Math.cos(a);
    const ny = Math.sin(a);
    for (let v = -half; v <= half; v += 0.45) {
      const px = Math.floor(x + nx * v);
      const py = Math.floor(y + ny * v);
      if (px < 0 || py < 0 || px >= W - 2 || py >= H - 2) continue;
      let ink;
      if (u < 0.02) ink = stalk[s < 0.05 ? 0 : s < 0.1 ? 1 : s < 0.15 ? 2 : 3];
      else {
        const off = Math.abs(v);
        const lit = Math.sign(v) * (nx * SUN[0] + ny * SUN[1]) > 0;
        const vein = (s * long - off * 0.8 + 40) % 5 < 0.9 && off < half - 1.2;
        let tone = lit ? 1.6 : 3.4;
        if (off > half - 1.3) tone += lit ? -0.6 : 0.9;
        if (vein) tone += lit ? 1 : -1;
        tone += tones * 0.45 + (1 - s) * 0.8 - 0.4 + (bayer(px, py) - 0.5) * 0.7;
        if (off < 0.75 && s < 0.93) tone = tones > 1 ? 1 : 0; // its rib
        ink = greens[clamp(Math.round(tone), 0, 5)];
      }
      picture[py * (W - 2) + px] = ink;
    }
  }
  const c = makeCanvas(W - 2, H - 2);
  paintPixels(c.getContext("2d"), W - 2, H - 2, (px, py) => picture[py * (W - 2) + px]);
  const leaf = withOutline(c, LEAF[4]);
  // it grows out of the root without a line in between
  const foot = leaf.getContext("2d");
  foot.clearRect(LEAF_BOX.x - 6, LEAF_BOX.y, 13, H - LEAF_BOX.y);
  return leaf;
}

/* ---------- the soil ---------- */

/** The heap it stands in. */
export const HEAP = { W: 88, H: 24 };
const DARK = "#3a2113";

/** Where the heap ends at the top, `x` from the left. */
const crest = (x, bumps, back) => {
  const f = (x + 0.5 - HEAP.W / 2) / (HEAP.W / 2);
  const hill = 14.5 * (1 - Math.abs(f) ** 2.6) ** 0.8;
  const hole = back ? 0 : 3.4 * (1 - clamp((Math.abs(f) - 0.2) / 0.14, 0, 1));
  return HEAP.H - 5 - hill + hole - (back ? 2.5 : 0) + (bumps(x * 0.23, back ? 3 : 9) - 0.5) * 3.4;
};

// A daisy at the edge of the heap.
// prettier-ignore
const DAISY = [
  " ww ww ",
  "wwwwwww",
  "wwYYYww",
  " wYYyw ",
  "wwYyyvv",
  "vwwwwvv",
  " vv vv ",
];
const DAISY_INKS = { w: "#fffaf0", v: "#d9d3e2", Y: "#ffd23f", y: "#e89a1c" };

/**
 * The heap of crumbly soil: what lies behind the radish and what lies in front of it.
 * @param {boolean} back
 */
export function paintHeap(back) {
  const { W, H } = HEAP;
  const c = makeCanvas(W, H);
  const ctx = c.getContext("2d");
  const random = seeded(5);
  const bumps = valueNoise(seeded(3), 64);
  const inks = [SOIL[0], SOIL[1], SOIL[2], SOIL[3], DARK].map(solid);
  paintPixels(ctx, W, H, (x, y) => {
    const top = crest(x, bumps, back);
    const f = Math.abs((x + 0.5 - W / 2) / (W / 2));
    const bottom = H - 1 - f ** 3 * 5;
    if (y < top || y > bottom) return 0;
    if (y > bottom - 1) return inks[4];
    if (back) return inks[y - top < 1 ? 2 : 3 + (y - top > 5 ? 1 : 0)];
    // crumbs: lit where the noise rises towards the light
    const crumb = bumps(x * 0.42, y * 0.6) - bumps(x * 0.42 - 0.5, y * 0.6 - 0.6);
    const slope = crest(x - 2, bumps, false) - crest(x + 2, bumps, false);
    let tone = 1.5 - crumb * 3.2 + (y - top) * 0.1 + clamp(-slope * 0.12, -0.5, 0.5) + (bayer(x, y) - 0.5) * 0.5;
    if (y - top < 1.2) tone -= 0.9;
    return inks[clamp(Math.round(tone), 0, 3)];
  });
  if (back) return c;
  // clods and stones that have rolled down
  const clod = (x, y, r, tones) => {
    const one = makeCanvas(r * 2 + 3, r * 2 + 3);
    ball(one.getContext("2d"), r + 1, r + 1, r, tones, -1);
    ctx.drawImage(withOutline(one, tones === STONE ? "#4a443b" : DARK), Math.round(x - r - 2), Math.round(y - r - 2));
  };
  for (const [x, r] of [
    [9, 2],
    [18, 3],
    [66, 2],
    [79, 2],
  ])
    clod(x, crest(x, bumps, false) + 1.5, r, SOIL);
  clod(26, 18, 2, STONE);
  clod(71, 17, 2, STONE);
  clod(57, 19, 1, STONE);
  // grass at the foot of it
  for (let i = 0; i < 26; i++) {
    const left = i % 2;
    const x = Math.round(left ? random() * 21 : W - 1 - random() * 21);
    const f = Math.abs((x + 0.5 - W / 2) / (W / 2));
    const y = Math.round(H - 1 - f ** 3 * 5);
    const high = 2 + Math.floor(random() * 3);
    for (let k = 0; k < high; k++) {
      ctx.fillStyle = LEAF[clamp(3 - k + (left ? 0 : 1), 1, 4)];
      ctx.fillRect(x + (k > 2 ? (left ? -1 : 1) : 0), y - k, 1, 1);
    }
  }
  ctx.drawImage(withOutline(rasterise(DAISY, DAISY_INKS), LEAF[4]), 3, H - 12);
  return c;
}

/* ---------- the neighbour ---------- */

// Looking left and right.
// prettier-ignore
const WORM = [
  "   ooooo  ",
  "  olPPPpo ",
  " olPPPPPpo",
  " olPwePwep",
  " olPeePeep",
  " olPPPPPpo",
  "  olkkkpo ",
  "  odddddo ",
  "  olPPPpo ",
  "  olPPPpo ",
  "  odddddo ",
  "  olPPPpo ",
  "  olPPPpo ",
  "  odddddo ",
  "  olPPPpo ",
];
const WORM_INKS = {
  o: "#6e2a37",
  l: "#ffc9bf",
  P: "#f59e98",
  p: "#dd7a7c",
  d: "#c2606a",
  w: "#fffaf0",
  e: "#2b180e",
  k: "#a8434f",
};

/** Somebody who looks out of the soil now and then. */
export const paintWorm = () => rasterise(WORM, WORM_INKS);
