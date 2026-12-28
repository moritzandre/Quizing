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
import { atNight } from "./palette.js";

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
 * @returns {Picture}
 */
export function lined(s, stands = true) {
  const w = s.w + 2;
  const h = s.h + (stands ? 1 : 2);
  const px = Array(w * h).fill("");
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const own = at(s, x - 1, y - 1);
      if (own) px[y * w + x] = own.color;
      else {
        const [below, right, left, above] = [
          at(s, x - 1, y),
          at(s, x, y - 1),
          at(s, x - 2, y - 1),
          at(s, x - 1, y - 2),
        ];
        const pen = [below, right, left, above].find((next) => next?.line);
        // the light comes from the upper left, so the line is a little softer there
        if (pen) px[y * w + x] = left || above ? pen.line : pen.lit;
      }
    }
  return { w, h, px };
}

const SNOW = ["#ffffff", "#e6f0fb", "#bdd2ea"];

/**
 * Snow on top of it. The picture gets two pixels higher; its foot stays where it is.
 * @param {Picture} s
 * @param {object} [how]
 * @param {number} [how.deep] How much of it lies on something wide, in pixels.
 * @param {boolean} [how.endless] It goes on at both sides in a picture like itself.
 * @returns {Picture}
 */
export function snowed(s, { deep = 3, endless = false } = {}) {
  const { w } = s;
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
    for (let y = from; y <= to; y++) px[y * w + x] = SNOW[y === to && thick > 1 ? 2 : y > from + 1 ? 1 : 0];
  }
  return { w, h, px };
}

const RIME = ["#ffffff", "#d9ecfb"];

/**
 * Hoarfrost: everything that looks up into the cold sky has turned white.
 * @param {Picture} s
 * @returns {Picture}
 */
export function frosted({ w, h, px: before }) {
  const px = [...before];
  before.forEach((color, i) => {
    const [x, y] = [i % w, Math.floor(i / w)];
    if (!color || before[i - w]) return;
    px[i] = RIME[(x + y) % 3 ? 0 : 1];
    if ((x * 3 + y * 5) % 7 < 3 && before[i + w]) px[i + w] = mix(before[i + w], RIME[1], 0.55);
  });
  return { w, h, px };
}

/**
 * The same by night.
 * @param {Picture} s
 * @param {string[]} [shining] Tones that shine by themselves.
 * @returns {Picture}
 */
export const moonlit = (s, shining = []) => ({
  ...s,
  px: s.px.map((color) => (color && !shining.includes(color) ? atNight(color) : color)),
});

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
