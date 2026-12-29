/* ====================================================================
   FARM CLOUDS — heaps of steam that drift over the valley
   --------------------------------------------------------------------
   Framework-free. A cloud is a pile of big balls with smaller ones all over
   them, and still smaller ones on these. The light comes from the upper left,
   as everywhere in the valley, so every cloud has a lit side, folds, and a
   foot in its own shade. First its shape is made, i.e. how much light arrives
   where; then it is dressed in the tones of a season, as often as needed.

   Four kinds: `heap` (fair weather), `tower` (a hot day), `low` (a row of
   them above the horizon) and `band` (long and flat, frayed by the wind). And
   one that is no cloud at all: `roll`, the dust at the front of a gust, which
   tumbles along to the right with a long tail behind it.
   ==================================================================== */

import { bayer } from "../pixelArt.js";
import { clamp, makeCanvas, ramp, seeded, smooth, valueNoise } from "../scene/pixelTools.js";

/** Where the light comes from: left, above, and a little from our side. */
const LIGHT = [-0.62, -0.62, 0.48];

/** Clouds that lie side by side: the humps along their width, [middle, half as wide, high], all of it 0 … 1. */
const HUMPS = {
  low: [
    [0.14, 0.1, 0.5],
    [0.33, 0.12, 0.92],
    [0.54, 0.1, 0.66],
    [0.72, 0.12, 0.84],
    [0.88, 0.08, 0.4],
  ],
  band: [
    [0.3, 0.22, 0.7],
    [0.56, 0.2, 0.9],
    [0.76, 0.16, 0.55],
  ],
};
/** What has risen from the others: [middle, how far below the top it ends, width, balls on top of each other]. */
const COLUMNS = {
  heap: [
    [0.4, 0.16, 0.3, 3],
    [0.62, 0.34, 0.26, 2],
    [0.24, 0.52, 0.2, 2],
  ],
  tower: [
    [0.46, 0.08, 0.3, 6],
    [0.66, 0.34, 0.26, 4],
    [0.27, 0.42, 0.24, 4],
    [0.83, 0.62, 0.18, 2],
    [0.13, 0.7, 0.16, 2],
  ],
};
/** How dark it gets towards the foot. */
const GLOOM = { heap: 0.34, tower: 0.34, low: 0.36, band: 0.4, roll: 0.16 };

/** The big balls: `{x, y, z, r, wide}`, `wide` = how much wider than high. z grows towards us. */
function pile(w, h, foot, kind, rnd) {
  const balls = [];
  const add = (x, y, z, r, wide = 1) => balls.push({ x, y, z, r, wide });
  const humps = HUMPS[kind];
  if (humps) {
    const wide = kind === "band" ? 2.6 : 1.25;
    const size = h * (kind === "band" ? 0.17 : 0.2);
    const n = Math.max(6, Math.round(w / (size * wide * 0.72)));
    for (let i = 0; i < n; i++) {
      const f = (i + 0.5) / n;
      const high = humps.reduce((v, [at, half, tall]) => Math.max(v, tall * Math.exp(-(((f - at) / half) ** 2))), 0.16);
      const top = high * (0.86 + rnd() * 0.28) * foot;
      const r = size * (0.62 + 0.5 * Math.sin(f * Math.PI)) * (0.8 + rnd() * 0.4);
      for (let y = r * 0.5; y < Math.max(r * 0.6, top - r); y += r * 0.8)
        add(
          w * (0.06 + 0.88 * f) + (rnd() - 0.5) * r,
          foot - y,
          (rnd() - 0.5) * r - y * 0.12,
          r * (1 - (y / foot) * 0.25),
          wide,
        );
    }
    return balls;
  }
  if (kind === "roll") {
    // from its head to the end of its tail the wind has drawn it out more and more, upwards or downwards …
    const tail = 0.28 + rnd() * 0.48;
    for (let i = 0; i < 15; i++) {
      const f = i / 14;
      const r = h * (0.08 + 0.24 * f ** 1.3) * (0.84 + rnd() * 0.32);
      const y = h * (tail + (0.5 - tail) * smooth(0, 0.9, f)) + (rnd() - 0.5) * h * 0.24 * (1 - f * 0.5);
      add(w * 0.05 + (w * 0.95 - h * 0.6) * f, y, (rnd() - 0.5) * r, r, 3.2 - 1.8 * f);
    }
    // … and the head is about to turn over
    for (let i = 0; i < 6; i++) {
      const a = -2.2 + (i / 5) * 3.3;
      const r = h * (0.12 + rnd() * 0.08);
      add(w - h * 0.5 + Math.cos(a) * h * 0.28, h * 0.5 + Math.sin(a) * h * 0.3, r * 0.4, r, 1.25);
    }
    return balls;
  }
  const slim = kind !== "heap";
  const n = Math.max(4, Math.round(w / (h * (slim ? 0.3 : 0.44))));
  for (let i = 0; i < n; i++) {
    const f = (i + 0.5) / n;
    const r = h * (slim ? 0.12 : 0.2) * (0.7 + 0.7 * Math.sin(f * Math.PI)) * (0.8 + rnd() * 0.4);
    add(w * (0.09 + 0.82 * f), foot - r * 0.5, (rnd() - 0.5) * h * 0.2, r);
  }
  for (const [at, top, wide, many] of COLUMNS[kind])
    for (let i = 0; i < many; i++) {
      const f = i / (many - 1);
      const r = wide * w * (0.5 - 0.16 * f) * (0.86 + rnd() * 0.28);
      add(
        w * at + (rnd() - 0.5) * r * 0.7,
        foot - r * 0.4 - (foot * (1 - top) - r * 1.3) * f,
        (rnd() - 0.4) * r * 0.6,
        r,
      );
    }
  return balls;
}

/**
 * All the balls of a cloud, the small ones on the big ones. `on` = the big one it belongs to, whose light it shares.
 * @param {number} around How much of a big one has small ones, seen from its right: 1 = only its upper half.
 */
function allBalls(big, around, rnd) {
  const sprout = (b, n, from, more) =>
    Array.from({ length: n }, (_, i) => {
      const a = -Math.PI * (-0.08 + ((i + rnd()) / n) * around);
      const t = rnd() * 0.85;
      const out = Math.sqrt(1 - t * t) * b.r * 0.84;
      return {
        x: b.x + Math.cos(a) * out * b.wide,
        y: b.y + Math.sin(a) * out,
        z: b.z + t * b.r * 0.84,
        r: b.r * (from + rnd() * more),
        wide: 1 + (b.wide - 1) * 0.7,
        on: b.on || b,
      };
    });
  const small = big.flatMap((b) => (b.r > 3 ? sprout(b, 13, 0.24, 0.22) : []));
  const tiny = small.flatMap((b) => (b.r > 3.4 ? sprout(b, 6, 0.3, 0.2) : []));
  return [...big, ...small, ...tiny];
}

/** The wind has pulled some threads out of a long cloud, mostly at its ends. */
function fray(light, w, h, foot, rnd) {
  for (let i = 0; i < 11; i++) {
    const at = i % 2 ? 1 - rnd() * 0.34 : rnd() * 0.34;
    const long = w * (0.06 + rnd() * 0.13);
    const y = Math.round(foot + (rnd() - 0.62) * h * 0.3);
    const from = Math.round(w * at - long / 2);
    for (let x = Math.max(0, from); x < Math.min(w, from + long); x++) {
      const thick = Math.sin(((x - from) / long) * Math.PI) * 1.6;
      for (let j = 0; j < thick && y + j < h; j++) {
        const i = (y + j) * w + x;
        if (light[i] < 0) light[i] = 0.62 - j * 0.12;
      }
    }
  }
}

/** Which places look into a fold: those that lie behind their neighbours on the side of the light. */
const NEIGHBOURS = [
  [-3, -2],
  [-2, 0],
  [0, -3],
  [2, -2],
];

/**
 * The shape of a cloud, a few balls at a time.
 * @param {number} w
 * @param {number} h
 * @param {"heap" | "tower" | "low" | "band" | "roll"} kind
 * @param {number} seed
 * @returns {Generator<void, {w: number, h: number, light: Float32Array}>} How much light every pixel gets, 0 … 1, and
 *   −1 where there is only sky.
 */
export function* shapeCloud(w, h, kind, seed) {
  const rnd = seeded(seed);
  w = Math.max(12, Math.round(w));
  h = Math.max(8, Math.round(h));
  const round = kind === "roll";
  const foot = round ? h : Math.round(h * 0.88);
  const depth = new Float32Array(w * h).fill(-1e9);
  const light = new Float32Array(w * h).fill(-1);
  const noise = valueNoise(seeded(seed + 9), 32);
  // its foot is flat, but not cut with a ruler: it wanders, and at both ends it is round
  const wander = kind === "band" ? 1.4 : clamp(h * 0.07, 1.6, 4.4);
  const hem = Array.from({ length: w }, (_, x) => {
    if (round) return h;
    const end = clamp((Math.abs((x + 0.5) / w - 0.5) - 0.3) / 0.2, 0, 1);
    return foot - noise(x / 9, 5) * wander - noise(x / 2.4, 11) * 1.2 - end ** 2.4 * h * 0.16;
  });

  let work = 0;
  for (const b of allBalls(pile(w, h, foot, kind, rnd), round ? 2 : 1.16, rnd)) {
    const { x: bx, y: by, z: bz, r, wide, on = b } = b;
    const rx = r * wide;
    for (let y = Math.max(0, Math.floor(by - r)); y <= Math.min(foot, h - 1, Math.ceil(by + r)); y++)
      for (let x = Math.max(0, Math.floor(bx - rx)); x <= Math.min(w - 1, Math.ceil(bx + rx)); x++) {
        const dx = (x + 0.5 - bx) / rx;
        const dy = (y + 0.5 - by) / r;
        const d = dx * dx + dy * dy;
        if (d > 1 || y > hem[x]) continue;
        const up = Math.sqrt(1 - d);
        const z = bz + up * r;
        const i = y * w + x;
        if (z <= depth[i]) continue;
        depth[i] = z;
        // its own light, and that of the big ball it sits on
        const own = dx * LIGHT[0] + dy * LIGHT[1] + up * LIGHT[2];
        const [ax, ay, az] = [(x - on.x) / on.wide, y - on.y, z - on.z];
        const far = Math.max(Math.hypot(ax, ay, az) || 1, on.r * 0.6);
        light[i] = 0.5 + own * 0.27 + ((ax * LIGHT[0] + ay * LIGHT[1] + az * LIGHT[2]) / far) * 0.27;
      }
    if ((work += rx * r) > 2600) {
      work = 0;
      yield;
    }
  }
  if (kind === "band") fray(light, w, h, foot, rnd);
  yield;

  // folds are darker, and so is the foot; the edge that faces the light shines
  const out = light.slice();
  for (let y = 0, i = 0; y < h; y++) {
    const down = smooth(0.42, 1, clamp(y / foot, 0, 1)) * GLOOM[kind];
    for (let x = 0; x < w; x++, i++) {
      if (light[i] < 0) continue;
      let fold = 0;
      for (const [dx, dy] of NEIGHBOURS) {
        const [nx, ny] = [x + dx, y + dy];
        if (nx < 0 || nx >= w || ny < 0 || light[ny * w + nx] < 0) continue;
        fold += clamp((depth[ny * w + nx] - depth[i]) / (h * 0.16), 0, 1);
      }
      const rim = !x || light[i - 1] < 0 || !y || light[i - w] < 0 ? 0.2 : 0;
      out[i] = clamp(light[i] - fold * 0.1 - down + (noise(x / 5, y / 4) - 0.5) * 0.08 + rim, 0, 1);
    }
    if (y % 40 === 39) yield;
  }
  return { w, h, light: out };
}

/**
 * The wind eats a cloud up, streak by streak.
 * @param {{w: number, h: number, light: Float32Array}} shape
 * @param {(f: number) => number} left How much of it is still there, 1 = everything … 0.2 = hardly anything, for a
 *   place f = 0 (its left end) … 1 (its right one).
 * @param {number} seed
 * @returns {{w: number, h: number, light: Float32Array}}
 */
export function eaten({ w, h, light }, left, seed) {
  const noise = valueNoise(seeded(seed), 32);
  const out = light.slice();
  for (let y = 0, i = 0; y < h; y++)
    for (let x = 0; x < w; x++, i++) if (noise(x / 9, y / 3.2) * 0.72 + bayer(x, y) * 0.28 > left(x / w)) out[i] = -1;
  return { w, h, light: out };
}

/**
 * A cloud in the tones of a season.
 * @param {{w: number, h: number, light: Float32Array}} shape
 * @param {string[]} tones From the side in the light to the foot.
 * @param {number} [dim] How much of its light it loses: at night only the edges shine.
 * @returns {HTMLCanvasElement}
 */
export function dressCloud({ w, h, light }, tones, dim = 0) {
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext("2d");
  const img = ctx.createImageData(w, h);
  const buf = new Uint32Array(img.data.buffer);
  const n = tones.length;
  const colors = ramp(tones, n);
  for (let y = 0, i = 0; y < h; y++)
    for (let x = 0; x < w; x++, i++) {
      if (light[i] < 0) continue;
      const dark = 1 - light[i] + dim * (1 - light[i] ** 3);
      buf[i] = colors[clamp(Math.floor(dark * n + (bayer(x, y) - 0.5) * 0.6), 0, n - 1)];
    }
  ctx.putImageData(img, 0, 0);
  return canvas;
}
