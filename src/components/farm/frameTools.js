/* ====================================================================
   FRAME TOOLS — paper, pen and light for the picture on the barn wall
   --------------------------------------------------------------------
   Framework-free. Everything on that wall is painted in its daylight colours
   onto a sheet of pixels first. A finished sheet gets its lines, each in the
   dark tone of what it runs along, and by night the moonlight, and the warm
   light of the two lanterns on whatever hangs near them.
   ==================================================================== */

import { bayer } from "../pixelArt.js";
import { clamp, makeCanvas, pack, rgb, seeded, valueNoise } from "../scene/pixelTools.js";
import { INK } from "./palette.js";

/* ---- measures, in art pixels ---- */

export const BEAM = 9; // how thick the timber is; there is a dark line on either side of it
export const SILL = 10; // the lower one
export const OUT = 20; // everything there is ends so far to the left and right of the picture …
export const UP = 23; // … above …
export const DOWN = 23; // … and below it

/** Soft random numbers for whatever has grown or weathered; everything looks at another place of them. */
export const noise = valueNoise(seeded(3), 64);

/* ---- sheets ---- */

const packed = new Map();
/** "#rrggbb" as a pixel of a sheet. */
export const ink = (hex) => {
  let c = packed.get(hex);
  if (!c) packed.set(hex, (c = pack(...rgb(hex))));
  return c;
};

/** An empty sheet; `ox`/`oy` = where its 0/0 is. */
export const sheet = (w, h, ox = 0, oy = 0) => ({ w, h, ox, oy, px: new Uint32Array(w * h) });

/** What is at a place of a sheet, 0 = nothing. */
export const at = (s, x, y) => {
  const i = x + s.ox;
  const j = y + s.oy;
  return i < 0 || j < 0 || i >= s.w || j >= s.h ? 0 : s.px[j * s.w + i];
};
export function dot(s, x, y, c) {
  const i = Math.round(x) + s.ox;
  const j = Math.round(y) + s.oy;
  if (i >= 0 && j >= 0 && i < s.w && j < s.h) s.px[j * s.w + i] = c;
}
export function rect(s, x, y, w, h, c) {
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) dot(s, i, j, c);
}
/** Print rows of letters; `key` = letter → colour. */
export function print(s, rows, x, y, key) {
  rows.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) if (key[row[i]]) dot(s, x + i, y + j, ink(key[row[i]]));
  });
}
/** Rows of letters the other way round. */
export const mirrored = (rows) => rows.map((row) => [...row].reverse().join(""));
/** Lay a sheet onto another one, both by their own 0/0. */
export function lay(s, piece, dx = 0, dy = 0) {
  for (let j = 0; j < piece.h; j++)
    for (let i = 0; i < piece.w; i++) {
      const c = piece.px[j * piece.w + i];
      if (c) dot(s, i - piece.ox + dx, j - piece.oy + dy, c);
    }
}

const channels = (c) => [c & 255, (c >> 8) & 255, (c >> 16) & 255];
const DEEP = rgb(INK.day);
/** A colour in the shade. */
export const shaded = (c, f) => pack(...channels(c).map((v, k) => Math.round(v * (1 - f) + DEEP[k] * f)));
/** A deep, rich tone of the same hue, for lines. */
const deep = (c, f) => pack(...channels(c).map((v, k) => Math.round(((v * v) / 255) * f * 0.7 + DEEP[k] * 0.3)));

/** The line around everything on a sheet; softer where the light comes from. */
export function outline(s) {
  const { w, h, px } = s;
  const from = px.slice();
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const n = j * w + i;
      if (from[n]) continue;
      const before = (i > 0 && from[n - 1]) || (j > 0 && from[n - w]);
      const after = (i < w - 1 && from[n + 1]) || (j < h - 1 && from[n + w]);
      if (before) px[n] = deep(before, 0.4);
      else if (after) px[n] = deep(after, 0.62);
    }
  return s;
}

/* ---- the light ---- */

const [LEFT, HIGH] = [-14, 6];
/** Where the lanterns hang, one on either side: the flames themselves. */
export const lanternsAt = (W) => [
  [LEFT, HIGH],
  [W - 1 - LEFT, HIGH],
];
/** The light by day: everything gets the same. */
export const NOON = { night: false, glow: 0 };
/** How far the lanterns shine, and in how many steps it gets darker. */
const REACH = 98;
const STEPS = 8;
/** How near a place is to one of them: 1 = right there, 0 = too far away. */
const nearness = (W, x, y) => clamp(1 - Math.hypot(Math.min(x, W - 1 - x) - LEFT, y - HIGH) / REACH, 0, 1);

/** How bright it is by lantern light at a place, 0 … 1, in clear steps with rough edges. */
export const glowAt = (W, x, y) =>
  Math.min(1, Math.floor(nearness(W, x, y) ** 1.6 * 1.15 * STEPS + bayer(x + OUT, y + UP) * 0.9) / STEPS);

/** What a colour looks like by night, `glow` = how much of the lanterns' light gets there. */
export function byNight(c, glow = 0) {
  const out = channels(c).map((v, k) => {
    const moonlit = v * [0.55, 0.53, 0.62][k] + [4, 11, 23][k];
    const warm = Math.min(255, v * [1.03, 0.87, 0.64][k] + [15, 9, 2][k]);
    return Math.round(moonlit + (warm - moonlit) * glow);
  });
  return pack(...out, c >>> 24);
}

/**
 * The light a whole thing gets that hangs at a place, in fifths: that way nothing has to be painted too often.
 * @returns {{night: boolean, glow: number}}
 */
export function lightAt(W, x, y, night) {
  if (!night) return NOON;
  return { night, glow: Math.min(1, Math.round(nearness(W, x, y) ** 1.4 * 1.2 * 5) / 5) };
}

const styles = new Map();
/** A colour for what is drawn anew in every frame, in the light of its place. */
export function tint(hex, { night, glow }) {
  if (!night) return hex;
  const name = `${hex} ${glow}`;
  let style = styles.get(name);
  if (!style) styles.set(name, (style = `rgb(${channels(byNight(ink(hex), glow)).join(" ")})`));
  return style;
}

/**
 * A finished sheet as a picture: a canvas that knows where its 0/0 is (`ox`, `oy`).
 * @param {object} s
 * @param {{night?: boolean, glow?: number, W?: number}} [light] `glow` = how much of the lanterns' light falls on
 *   all of it; or, for a sheet as large as the frame, `W` = the picture's width: then every pixel gets its own.
 */
export function develop(s, { night = false, glow = 0, W = 0 } = {}) {
  const canvas = makeCanvas(s.w, s.h);
  const ctx = canvas.getContext("2d");
  const img = ctx.createImageData(s.w, s.h);
  const buf = new Uint32Array(img.data.buffer);
  if (!night) buf.set(s.px);
  else
    for (let j = 0, n = 0; j < s.h; j++)
      for (let i = 0; i < s.w; i++, n++)
        if (s.px[n]) buf[n] = byNight(s.px[n], W ? glowAt(W, i - s.ox, j - s.oy) : glow);
  ctx.putImageData(img, 0, 0);
  return Object.assign(canvas, { ox: s.ox, oy: s.oy });
}

/** The same sheet without what is empty around it: there are many pictures on the frame, and each pixel costs. */
function trimmed(s) {
  let [left, top, right, bottom] = [s.w, s.h, 0, 0];
  for (let j = 0, n = 0; j < s.h; j++)
    for (let i = 0; i < s.w; i++, n++) {
      if (!s.px[n]) continue;
      left = Math.min(left, i);
      right = Math.max(right, i + 1);
      top = Math.min(top, j);
      bottom = j + 1;
    }
  const cut = sheet(right - left, bottom - top, s.ox - left, s.oy - top);
  lay(cut, s);
  return cut;
}

/** Paints a small thing when it is needed for the first time, and develops it once for every light that falls on it. */
export function kept() {
  const things = new Map();
  return (name, { night, glow }, paint) => {
    let thing = things.get(name);
    if (!thing) things.set(name, (thing = { s: trimmed(paint()), pictures: new Map() }));
    const light = night ? glow : -1;
    let picture = thing.pictures.get(light);
    if (!picture) thing.pictures.set(light, (picture = develop(thing.s, { night, glow })));
    return picture;
  };
}

/** Draw a picture so that its 0/0 is at a place. */
export const stamp = (ctx, picture, x, y) =>
  ctx.drawImage(picture, Math.round(x) - picture.ox, Math.round(y) - picture.oy);

/** The same with something that hangs by its upper end and swings; `far` = how far its lower end is off. */
export function hang(ctx, picture, x, y, far) {
  const { width, height, ox, oy } = picture;
  for (let row = 0; row < height; row += 3) {
    const high = Math.min(3, height - row);
    const off = Math.round(far * ((row + 1) / height) ** 1.4);
    ctx.drawImage(picture, 0, row, width, high, Math.round(x) - ox + off, Math.round(y) - oy + row, width, high);
  }
}
