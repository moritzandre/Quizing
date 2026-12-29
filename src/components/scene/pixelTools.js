/* ====================================================================
   PIXEL TOOLS — what every painted scene is made with
   --------------------------------------------------------------------
   Framework-free canvas helpers, shared by the landscapes, effects and toys
   of all editions. Pictures are painted at art resolution (one unit = one
   fat pixel), with gradients dithered between a few flat colours the way an
   old console would have done it.
   ==================================================================== */

import { bayer } from "../pixelArt.js";
import { FESTIVE } from "../pixelSprites.js";

export const TAU = Math.PI * 2;

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const between = (a, b) => a + Math.random() * (b - a);
export const oneOf = (list) => list[Math.floor(Math.random() * list.length)];
/** 0 below `a`, 1 above `b`, and a soft S-curve in between. */
export const smooth = (a, b, v) => {
  const f = clamp((v - a) / (b - a), 0, 1);
  return f * f * (3 - 2 * f);
};

/** So many pixels are a little picture, see makeCanvas. */
const LITTLE = 128 * 128;

/**
 * An empty picture to paint on. A little one stays in the computer's own memory: Chrome would put every single one on the
 * graphics card, as a surface of its own, and a scene that is put together from a hundred of them in each frame (arms,
 * leaves, puffs of smoke) then spends more time on fetching than on drawing them.
 * @param {number} w
 * @param {number} h
 */
export function makeCanvas(w, h) {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  if (c.width * c.height <= LITTLE) c.getContext("2d", { willReadFrequently: true });
  return c;
}

/** Fill a rectangle, snapped to whole pixels. */
export function box(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

/** Draw a character grid with its top-left corner at x/y. */
export function stamp(ctx, rows, x, y, palette = FESTIVE) {
  rows.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      const color = palette[row[i]];
      if (color) box(ctx, x + i, y + j, 1, 1, color);
    }
  });
}

/** A character grid as a canvas of its own, for sprites that are drawn every frame. */
export function rasterise(rows, palette) {
  const c = makeCanvas(rows[0].length, rows.length);
  stamp(c.getContext("2d"), rows, 0, 0, palette);
  return c;
}

/** The same picture with a line around everything in it; it gets one pixel wider on every side. */
export function withOutline(picture, color) {
  const out = makeCanvas(picture.width + 2, picture.height + 2);
  const ctx = out.getContext("2d");
  for (let i = 0; i < 4; i++) ctx.drawImage(picture, [0, 2, 1, 1][i], [1, 1, 0, 2][i]);
  ctx.globalCompositeOperation = "source-in";
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, out.width, out.height);
  ctx.globalCompositeOperation = "source-over";
  ctx.drawImage(picture, 1, 1);
  return out;
}

/** Seeded random numbers, so a landscape looks the same on every visit. */
export function seeded(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** "#rrggbb" as [r, g, b]. */
export const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** [r, g, b] as the integer an ImageData buffer wants (opaque unless told otherwise). */
export const pack = (r, g, b, a = 255) => ((a << 24) | (b << 16) | (g << 8) | r) >>> 0;

/** `n` colours between the given stops, as ImageData integers. */
export function ramp(stops, n) {
  const colors = stops.map(rgb);
  return Array.from({ length: n }, (_, i) => {
    const f = (i / (n - 1)) * (colors.length - 1);
    const at = Math.min(colors.length - 2, Math.floor(f));
    return pack(...colors[at].map((v, k) => Math.round(v + (colors[at + 1][k] - v) * (f - at))));
  });
}

/** The colour at position f (0..1) of a ramp, dithered between its neighbours. */
export const pick = (colors, f, x, y) =>
  colors[clamp(Math.floor(f * (colors.length - 1) + bayer(x, y)), 0, colors.length - 1)];

/** Paint per pixel; `colorAt` returns 0 where the layer should stay transparent. */
export function paintPixels(ctx, W, H, colorAt) {
  const layer = makeCanvas(W, H);
  const lc = layer.getContext("2d");
  const img = lc.createImageData(W, H);
  const buf = new Uint32Array(img.data.buffer);
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) buf[i] = colorAt(x, y);
  lc.putImageData(img, 0, 0);
  ctx.drawImage(layer, 0, 0);
}

/** A shaded ball. `tones` run from light to dark, `sun` is the side the light comes from. */
export function ball(ctx, cx, cy, r, tones, sun = 1) {
  for (let y = -r; y <= r; y++)
    for (let x = -r; x <= r; x++) {
      if (x * x + y * y > r * r + r * 0.7) continue;
      const shade = clamp(0.32 + (x * -sun * 0.6 + y * 0.7) / (r * 1.9), 0, 0.999);
      const i = clamp(Math.floor(shade * (tones.length - 1) + bayer(cx + x, cy + y)), 0, tones.length - 1);
      box(ctx, cx + x, cy + y, 1, 1, tones[i]);
    }
}

/**
 * Smooth random hills between 0 and 1. Repeats every `size` cells (a power of
 * two), so it can wrap around a planet.
 * @param {() => number} random
 * @param {number} [size]
 */
export function valueNoise(random, size = 64) {
  const mask = size - 1;
  const grid = Float32Array.from({ length: size * size }, random);
  return (x, y) => {
    const gx = Math.floor(x);
    const gy = Math.floor(y);
    let fx = x - gx;
    let fy = y - gy;
    fx *= fx * (3 - 2 * fx);
    fy *= fy * (3 - 2 * fy);
    const row = (gy & mask) * size;
    const next = ((gy + 1) & mask) * size;
    const x0 = gx & mask;
    const x1 = (gx + 1) & mask;
    const top = grid[row + x0] * (1 - fx) + grid[row + x1] * fx;
    const bottom = grid[next + x0] * (1 - fx) + grid[next + x1] * fx;
    return top * (1 - fy) + bottom * fy;
  };
}

/** Clouds: several octaves of a noise on top of each other, still between 0 and 1. */
export function fractal(noise, x, y, octaves = 4) {
  let sum = 0;
  let weight = 0.5;
  let total = 0;
  for (let i = 0; i < octaves; i++) {
    sum += noise(x, y) * weight;
    total += weight;
    weight *= 0.5;
    x *= 2;
    y *= 2;
  }
  return sum / total;
}
