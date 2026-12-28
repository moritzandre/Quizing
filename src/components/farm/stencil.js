/* ====================================================================
   STENCIL — how the farm's small pictures are made
   --------------------------------------------------------------------
   Framework-free. A picture starts as rows of letters, one for every pixel,
   or is put together from several of those. After that it gets a dark line in
   its own hue, and maybe snow, hoarfrost or moonlight. All of this happens on
   plain lists of colours, so it can be tested without a canvas: only the
   last step makes one.
   ==================================================================== */

import { makeCanvas, pack, rgb } from "../scene/pixelTools.js";

/**
 * @typedef {object} Pen One tone of a material.
 * @property {string} color "#rrggbb"
 * @property {string} [line] What goes around it, in the shade …
 * @property {string} [lit] … and on the side the light comes from.
 *
 * @typedef {object} Drawing
 * @property {number} w
 * @property {number} h
 * @property {Array<Pen|null>} px Row by row, null = see-through.
 *
 * @typedef {object} Picture A drawing that has got its line.
 * @property {number} w
 * @property {number} h
 * @property {string[]} px "#rrggbb" row by row, "" = see-through.
 * @property {number[]} [rim] How bright the moon shines on each of them, 0 = not at all.
 * @property {boolean} [endless] It goes on at both sides in one like itself.
 */

const hex = (channels) => `#${channels.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;
/** A colour on the way from one to another, f = 0 … 1. */
export const mix = (from, to, f) => {
  const b = rgb(to);
  return hex(rgb(from).map((v, i) => v + (b[i] - v) * f));
};

/* ---- pens ---- */

/**
 * The tones of a material from light to dark, with the dark line that goes around it.
 * @param {string[]} tones
 * @param {string} [line] Without one it is up to whatever lies beside it.
 * @returns {Pen[]}
 */
export const pens = (tones, line) =>
  tones.map((color) => (line ? { color, line, lit: mix(line, tones.at(-1), 0.6) } : { color }));

/**
 * Which letter is drawn with which pen: inks("123", LEAF, "abc", WOOD).
 * @returns {Record<string, Pen>}
 */
export function inks(...pairs) {
  const found = {};
  for (let i = 0; i < pairs.length; i += 2) [...pairs[i]].forEach((letter, k) => (found[letter] = pairs[i + 1][k]));
  return found;
}

/* ---- drawing ---- */

/** @returns {Drawing} an empty one */
export const sheet = (w, h) => ({ w, h, px: Array(w * h).fill(null) });

const at = (s, x, y) => (x < 0 || y < 0 || x >= s.w || y >= s.h ? null : s.px[y * s.w + x]);

/** Fill a rectangle; null cuts a hole. */
export function fill(s, x, y, w, h, pen) {
  for (let j = Math.max(0, y); j < Math.min(s.h, y + h); j++)
    for (let i = Math.max(0, x); i < Math.min(s.w, x + w); i++) s.px[j * s.w + i] = pen;
}

/** Print rows of letters with their upper left corner at x/y. */
export function print(s, rows, x, y, ink) {
  rows.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) if (ink[row[i]]) fill(s, x + i, y + j, 1, 1, ink[row[i]]);
  });
}

/**
 * The same, with a dark seam around it wherever something lies behind it: that is how a pod stands out
 * against leaves of nearly its own colour.
 */
export function printInFront(s, rows, x, y, ink, seam) {
  rows.forEach((row, j) => {
    for (let i = 0; i < row.length; i++)
      if (ink[row[i]])
        for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) // prettier-ignore
          if (at(s, x + i + dx, y + j + dy)) fill(s, x + i + dx, y + j + dy, 1, 1, seam);
  });
  print(s, rows, x, y, ink);
}

/** Rows of letters as a drawing of their own. */
export function drawn(rows, ink) {
  const s = sheet(rows[0].length, rows.length);
  print(s, rows, 0, 0, ink);
  return s;
}

/**
 * A finished drawing: just rows, or something bigger put together from its parts, later ones in front.
 * @param {Record<string, Pen>} ink
 * @param {string[] | {size: [number, number], parts: Array}} art A part is [rows, x, y, {ink, seam}].
 * @returns {Drawing}
 */
export function sketch(ink, art) {
  if (Array.isArray(art)) return drawn(art, ink);
  const s = sheet(...art.size);
  for (const [rows, x, y, { ink: own = ink, seam } = {}] of art.parts)
    if (seam) printInFront(s, rows, x, y, own, seam);
    else print(s, rows, x, y, own);
  return s;
}

/* ---- what happens to a finished drawing ---- */

/**
 * The dark line around everything: one pixel wider on both sides and on top.
 * @param {Drawing} s
 * @param {boolean} [stands] It stands on the ground: no line below it.
 * @param {boolean} [endless] It goes on at both sides in one like itself: no line there, and no wider.
 * @returns {Picture}
 */
export function lined(s, stands = true, endless = false) {
  const w = s.w + (endless ? 0 : 2);
  const h = s.h + (stands ? 1 : 2);
  const px = Array(w * h).fill("");
  const rim = Array(w * h).fill(0);
  const own = (x, y) => at(s, endless ? (x + w) % w : x - 1, y - 1);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const pen = own(x, y);
      const [below, right, left, above] = [own(x, y + 1), own(x + 1, y), own(x - 1, y), own(x, y - 1)];
      if (pen) {
        px[i] = pen.color;
        rim[i] = above ? (left ? 0 : 0.14) : 0.28; // the moon stands in the upper left
      } else {
        const next = [below, right, left, above].find((neighbour) => neighbour?.line);
        // so does the sun: the line is a little softer there
        if (next) px[i] = left || above ? next.line : next.lit;
      }
    }
  return { w, h, px, rim, endless };
}

const DARK = rgb("#16324a");
const MOONBEAM = "#cfe6f7";

/**
 * A tone by night. The dark takes the colour from hills and meadows (`atNight` in palette.js), but what stands right in
 * front of us keeps most of it, like the animals: a tomato has to be red even then.
 */
function byNight(color) {
  const tones = rgb(color);
  const grey = tones[0] * 0.3 + tones[1] * 0.59 + tones[2] * 0.11;
  return hex(tones.map((v, i) => Math.max(0, (grey + (v - grey) * 1.3) * 0.64) + DARK[i] * 0.3));
}

/**
 * The same by night, with a rim of moonlight just inside of the line.
 * @param {Picture} s
 * @param {string[]} [shining] Tones that shine by themselves and stay as they are.
 * @returns {Picture}
 */
export function moonlit(s, shining = []) {
  const tone = (color, i) => (shining.includes(color) ? color : mix(byNight(color), MOONBEAM, s.rim?.[i] ?? 0));
  return { ...s, px: s.px.map((color, i) => color && tone(color, i)) };
}

const SNOW = ["#ffffff", "#e6f0fb", "#bdd2ea"];

/**
 * Snow on top of it. The picture gets two pixels higher; its foot stays where it is.
 * @param {Picture} s
 * @param {object} [how]
 * @param {number} [how.deep] How much of it lies on something wide, in pixels.
 * @param {boolean} [how.night] It falls on a picture that is moonlit already.
 * @returns {Picture}
 */
export function snowed(s, { deep = 3, night = false } = {}) {
  const tones = night ? SNOW.map(byNight) : SNOW;
  const { w, endless } = s;
  const h = s.h + 2;
  const px = [...Array(w * 2).fill(""), ...s.px];
  const top = Array.from({ length: w }, (_, x) => {
    for (let y = 0; y < h; y++) if (px[y * w + x]) return y;
    return -1;
  });
  const topAt = (x) => (endless ? top[(x + w) % w] : (top[x] ?? -1));
  const flat = (x, dir) => topAt(x + dir) >= 0 && Math.abs(topAt(x + dir) - topAt(x)) < 2;
  for (let x = 0; x < w; x++) {
    if (top[x] < 0) continue;
    // the farther from an edge, the thicker
    let edge = 0;
    while (edge < deep && flat(x - edge, -1) && flat(x + edge, 1)) edge++;
    if (!edge && !flat(x, -1) && !flat(x, 1)) continue;
    const thick = Math.min(deep, edge + 1);
    const from = Math.max(0, top[x] - thick + 1);
    const to = Math.min(h - 1, top[x] + ((x * 5) % 7 < 3 && edge ? 1 : 0)); // here and there it hangs over
    for (let y = from; y <= to; y++) px[y * w + x] = tones[y === to && thick > 1 ? 2 : y > from + 1 ? 1 : 0];
  }
  return { w, h, px };
}

const RIME = ["#ffffff", "#d9ecfb"];

/**
 * Hoarfrost: everything that looks up into the cold sky has turned white.
 * @param {Picture} s
 * @param {boolean} [night] It forms on a picture that is moonlit already.
 * @returns {Picture}
 */
export function frosted(s, night = false) {
  const [white, pale] = night ? RIME.map(byNight) : RIME;
  const { w, px: before } = s;
  const px = [...before];
  before.forEach((color, i) => {
    const [x, y] = [i % w, Math.floor(i / w)];
    if (!color || before[i - w]) return;
    px[i] = (x + y) % 3 ? white : pale;
    if ((x * 3 + y * 5) % 7 < 3 && before[i + w]) px[i + w] = mix(before[i + w], pale, 0.55);
  });
  return { ...s, px };
}

/**
 * All of that, as far as it applies. The night comes first: a lantern shines, but not the snow that lies on it.
 * @param {Picture} s
 * @param {{night?: boolean, snow?: boolean, frost?: boolean}} [when]
 * @param {{shining?: string[], deep?: number}} [how] See `moonlit` and `snowed`.
 * @returns {Picture}
 */
export function weathered(s, { night = false, snow = false, frost = false } = {}, { shining, deep } = {}) {
  if (night) s = moonlit(s, shining);
  if (frost) s = frosted(s, night);
  return snow ? snowed(s, { deep, night }) : s;
}

/* ---- onto the screen ---- */

/**
 * @param {Picture} s
 * @returns {HTMLCanvasElement}
 */
export function toCanvas(s) {
  const canvas = makeCanvas(s.w, s.h);
  const ctx = canvas.getContext("2d");
  const img = ctx.createImageData(s.w, s.h);
  const buf = new Uint32Array(img.data.buffer);
  s.px.forEach((color, i) => {
    if (color) buf[i] = pack(...rgb(color));
  });
  ctx.putImageData(img, 0, 0);
  return canvas;
}

/** Paint every picture only once: remember()(key, make). */
export function remember() {
  const made = new Map();
  return (key, make) => {
    if (!made.has(key)) made.set(key, make());
    return made.get(key);
  };
}
