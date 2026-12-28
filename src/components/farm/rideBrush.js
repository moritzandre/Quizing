/* ====================================================================
   RIDE BRUSH — painting a long landscape pixel by pixel, in memory
   --------------------------------------------------------------------
   Framework-free. The country of the hay ride consists of so many single
   pixels that a canvas call for each of them would take far too long. So
   everything is painted onto a "sheet" first: an array of ImageData integers,
   where 0 means "nothing there". Sheets know which part of the world they
   show, so everybody paints with the places of the world.

   Everything is painted the way it looks by day; `nightfall` turns a finished
   sheet into the same place by night, with light where the lamps are. Only
   then a sheet becomes canvases (`canvasOf`).

   Tones of a material run from light to dark. The light comes from the upper
   left.
   ==================================================================== */

import { bayer } from "../pixelArt.js";
import { clamp, makeCanvas, pack, rgb } from "../scene/pixelTools.js";

/* ---- colours ---- */

const known = new Map();
/** "#rrggbb" as an ImageData integer. */
export function ink(hex) {
  let c = known.get(hex);
  if (c === undefined) known.set(hex, (c = pack(...rgb(hex))));
  return c;
}
/** Tones as ImageData integers. */
export const inks = (tones) => tones.map(ink);

/** The colour `a`, pulled towards `b` (both ImageData integers). */
export function blend(a, b, f) {
  if (f <= 0) return a;
  if (f >= 1) return b;
  const mix = (shift) => {
    const from = (a >>> shift) & 255;
    return from + (((b >>> shift) & 255) - from) * f;
  };
  return pack(mix(0), mix(8), mix(16));
}

/**
 * One of a material's tones: `f` = 0 (light) … 1 (dark). Neighbours are only dithered near the border between them;
 * `soft` says how wide that is: 0 = flat shapes, 1 = all the way.
 */
export const tone = (tones, f, x, y, soft = 0.55) =>
  tones[clamp(Math.floor(f * tones.length + (bayer(x, y) - 0.5) * soft), 0, tones.length - 1)];

/** The same "random" number (0 … 1) for the same place. */
export function chance(x, y, n = 0) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(n | 0, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/* ---- sheets ---- */

/**
 * An empty sheet.
 * @param {number} w
 * @param {number} h
 * @param {number} [x0] Which place of the world its left upper corner is.
 * @param {number} [y0]
 */
export function createSheet(w, h, x0 = 0, y0 = 0) {
  w = Math.max(1, Math.round(w));
  h = Math.max(1, Math.round(h));
  return { w, h, x0: Math.round(x0), y0: Math.round(y0), px: new Uint32Array(w * h) };
}

export function dot(s, x, y, c) {
  x = Math.round(x) - s.x0;
  y = Math.round(y) - s.y0;
  if (x >= 0 && y >= 0 && x < s.w && y < s.h) s.px[y * s.w + x] = c;
}

/** What is at x/y; 0 = nothing. */
export function peek(s, x, y) {
  x = Math.round(x) - s.x0;
  y = Math.round(y) - s.y0;
  return x >= 0 && y >= 0 && x < s.w && y < s.h ? s.px[y * s.w + x] : 0;
}

/** Every pixel of a rectangle: `at(x, y, before)` returns its colour, or 0 to leave it as it is. */
export function each(s, x, y, w, h, at) {
  const left = Math.max(s.x0, Math.round(x));
  const right = Math.min(s.x0 + s.w, Math.round(x) + Math.round(w));
  const top = Math.max(s.y0, Math.round(y));
  const bottom = Math.min(s.y0 + s.h, Math.round(y) + Math.round(h));
  for (let j = top; j < bottom; j++) {
    let i = (j - s.y0) * s.w + left - s.x0;
    for (let k = left; k < right; k++, i++) {
      const c = at(k, j, s.px[i]);
      if (c) s.px[i] = c;
    }
  }
}

/** A filled rectangle; `c` = a colour or `(x, y) => colour`. */
export const bar = (s, x, y, w, h, c) => each(s, x, y, w, h, typeof c === "function" ? c : () => c);

/** A line, one pixel wide. */
export function line(s, x0, y0, x1, y1, c) {
  const n = Math.max(1, Math.round(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
  for (let i = 0; i <= n; i++) dot(s, x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, c);
}

/** A filled ellipse; `c` = a colour or `(x, y, dx, dy) => colour`, with the place relative to its middle (−1 … 1). */
export function oval(s, cx, cy, rx, ry, c) {
  const paint = typeof c === "function" ? c : () => c;
  each(s, cx - rx - 1, cy - ry - 1, rx * 2 + 3, ry * 2 + 3, (x, y) => {
    const dx = (x - cx) / rx;
    const dy = (y - cy) / ry;
    return dx * dx + dy * dy <= 1 ? paint(x, y, dx, dy) : 0;
  });
}

/** A filled polygon `[[x, y], …]`; `c` = a colour or `(x, y) => colour`. */
export function area(s, points, c) {
  const paint = typeof c === "function" ? c : () => c;
  const ys = points.map(([, y]) => y);
  for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y++) {
    const cuts = [];
    for (let i = 0; i < points.length; i++) {
      const [ax, ay] = points[i];
      const [bx, by] = points[(i + 1) % points.length];
      const at = y + 0.5;
      if (ay <= at !== by <= at) cuts.push(ax + ((at - ay) / (by - ay)) * (bx - ax));
    }
    cuts.sort((a, b) => a - b);
    for (let i = 0; i + 1 < cuts.length; i += 2)
      for (let x = Math.ceil(cuts[i] - 0.5); x + 0.5 < cuts[i + 1]; x++) {
        const c = paint(x, y);
        if (c) dot(s, x, y, c);
      }
  }
}

/** Something round and long from one place to another (a trunk, a limb, a snowball), lit from the upper left. */
export function limb(s, x0, y0, r0, x1, y1, r1, tones, soft = 0.5) {
  const long = (x1 - x0) ** 2 + (y1 - y0) ** 2 || 1;
  const r = Math.max(r0, r1);
  const left = Math.min(x0, x1) - r;
  const top = Math.min(y0, y1) - r;
  if (r < 0.8) return line(s, x0, y0, x1, y1, tones[Math.min(2, tones.length - 1)]);
  each(s, left - 1, top - 1, Math.abs(x1 - x0) + r * 2 + 3, Math.abs(y1 - y0) + r * 2 + 3, (x, y) => {
    const f = clamp(((x - x0) * (x1 - x0) + (y - y0) * (y1 - y0)) / long, 0, 1);
    const own = r0 + (r1 - r0) * f;
    const dx = (x - x0 - (x1 - x0) * f) / own;
    const dy = (y - y0 - (y1 - y0) * f) / own;
    const d = dx * dx + dy * dy;
    if (d > 1) return 0;
    return tone(tones, 0.46 + dx * 0.36 + dy * 0.3 - Math.sqrt(1 - d) * 0.16, x, y, soft);
  });
}

/**
 * A character grid; x/y = its left upper corner.
 * @param {string[]} rows
 * @param {Record<string, string>} palette Letter → "#rrggbb". Whatever isn't in it stays empty.
 */
export function grid(s, rows, x, y, palette, flip = false) {
  x = Math.round(x);
  y = Math.round(y);
  for (let j = 0; j < rows.length; j++)
    for (let i = 0; i < rows[j].length; i++) {
      const c = palette[rows[j][i]];
      if (c) dot(s, x + (flip ? rows[j].length - 1 - i : i), y + j, ink(c));
    }
}

/** Lay one sheet on another, its left upper corner at x/y. `keep(x, y)` = false where it isn't wanted. */
export function lay(s, top, x, y, { flip = false, keep } = {}) {
  x = Math.round(x);
  y = Math.round(y);
  for (let j = 0; j < top.h; j++) {
    const ty = y + j - s.y0;
    if (ty < 0 || ty >= s.h) continue;
    for (let i = 0; i < top.w; i++) {
      const c = top.px[j * top.w + (flip ? top.w - 1 - i : i)];
      const tx = x + i - s.x0;
      if (c && tx >= 0 && tx < s.w && (!keep || keep(x + i, y + j))) s.px[ty * s.w + tx] = c;
    }
  }
}

/**
 * Something that stands with the middle of its bottom row on x/foot.
 * @param {object} s
 * @param {object} thing A sheet of its own (rideProps.js).
 */
export function put(s, thing, x, foot, how) {
  lay(s, thing, Math.round(x) - (thing.w >> 1), Math.round(foot) - thing.h + 1, how);
}
/** A line around everything on a sheet, where nothing is yet; `c` = a colour or `(neighbour) => colour`. */
export function trace(s, c) {
  const { w, h, px } = s;
  const was = px.slice();
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (was[i]) continue;
      const next =
        (x > 0 && was[i - 1]) || (x < w - 1 && was[i + 1]) || (y > 0 && was[i - w]) || (y < h - 1 && was[i + w]);
      if (next) px[i] = typeof c === "function" ? c(next) : c;
    }
}

/**
 * Snow on everything that has nothing above it.
 * @param {number[]} tones White … shade.
 * @param {(x: number, y: number) => number} deep How many pixels lie there (0 = none).
 */
export function snowOn(s, tones, deep, left = s.x0, right = s.x0 + s.w, bottom = s.y0 + s.h) {
  const { w, px } = s;
  for (let k = Math.max(s.x0, Math.round(left)); k < Math.min(s.x0 + s.w, Math.round(right)); k++) {
    const x = k - s.x0;
    let free = true;
    for (let y = 1; y < Math.min(s.h, bottom - s.y0); y++) {
      const i = y * w + x;
      const full = px[i] !== 0;
      if (full && free) {
        // steep places can't hold much
        const steep = (x > 0 && !px[i - 1 + w * 2] ? 1 : 0) + (x < w - 1 && !px[i + 1 + w * 2] ? 1 : 0);
        const n = Math.round(deep(k, y + s.y0)) - steep;
        for (let j = 0; j < n && y - j >= 0; j++) px[i - j * w] = tones[j >= n - 1 ? 0 : 1];
        if (n > 0) px[i + w] = tones[Math.min(2, tones.length - 1)];
      }
      free = !full;
    }
  }
}

/* ---- night ---- */

/** Colours that shine by themselves: the night leaves them alone. */
const shining = new Set();
/** Tones of something that is its own light (a lit window, a star). */
export function glowing(tones) {
  const list = inks(tones);
  list.forEach((c) => shining.add(c));
  return list;
}

/** A lit thing is warm: what a colour looks like right below a lantern. */
const byLamp = (c) =>
  pack(
    Math.min(255, (c & 255) * 1.02 + 14),
    Math.min(255, ((c >>> 8) & 255) * 0.86 + 8),
    Math.min(255, ((c >>> 16) & 255) * 0.58),
  );

/**
 * What the night does to colours.
 * @param {{own: number, moon: string, shine?: number, air?: number}} mood `own` = how much of a colour is left,
 *   `moon` = what is added to it, `shine` = how much whatever is bright (snow, blossoms, white walls) gleams in the
 *   moonlight, `air` = how much of the moon's colour lies on bright things as well (0 … 1): all of it on far hills.
 * @returns {(c: number, lit?: number) => number} `lit` = 0 … 4: how close a lantern is.
 */
export function nightOf({ own, moon, shine = 0.07, air = 0.5 }) {
  const [r, g, b] = rgb(moon);
  const shelves = Array.from({ length: 5 }, () => new Map());
  return (c, lit = 0) => {
    if (shining.has(c)) return c;
    const shelf = shelves[lit];
    let to = shelf.get(c);
    if (to === undefined) {
      const [red, green, blue] = [c & 255, (c >>> 8) & 255, (c >>> 16) & 255];
      const light = (red * 0.3 + green * 0.59 + blue * 0.11) / 255;
      const pale = (light ** 4 * Math.min(red, green, blue)) / Math.max(red, green, blue, 1);
      // what is close and bright keeps more of its own colour, or blossoms would look like ashes
      const keep = own * (1 + (1 - air) * 0.6 * pale);
      const haze = 1 - (1 - air) * light * light;
      const gleam = shine * light ** 4 * 255;
      const dark = pack(
        Math.min(255, red * keep + r * haze + gleam * 0.72),
        Math.min(255, green * keep + g * haze + gleam * 0.94),
        Math.min(255, blue * keep + b * haze + gleam),
      );
      shelf.set(c, (to = lit ? blend(dark, byLamp(c), lit * 0.23) : dark));
    }
    return to;
  };
}

/**
 * Turn some rows of a sheet into night.
 * @param {(x: number, y: number) => (c: number, lit?: number) => number} moodAt From `nightOf`.
 * @param {Array<{x: number, y: number, r: number, flat?: number, power?: number}>} [lamps] Where light falls: `r` = how far, `flat` = how much less
 *   far up and down.
 */
export function nightfall(s, moodAt, lamps = [], from = 0, to = s.h) {
  const { w, px } = s;
  for (let y = from; y < to; y++) {
    const wy = y + s.y0;
    const near = lamps.filter((l) => Math.abs(wy - l.y) < l.r * (l.flat || 1));
    for (let x = 0, i = y * w; x < w; x++, i++) {
      if (!px[i]) continue;
      const wx = x + s.x0;
      let light = 0;
      for (const l of near) {
        const d = Math.hypot(wx - l.x, (wy - l.y) / (l.flat || 1)) / l.r;
        if (d < 1) light = Math.max(light, (1 - d) ** 1.3 * (l.power || 1));
      }
      px[i] = moodAt(wx, wy)(px[i], light ? clamp(Math.floor(light * 4.4 + bayer(wx, wy)), 0, 4) : 0);
    }
  }
}

/* ---- finished pictures ---- */

/** A part of a sheet as a canvas (all of it, if nothing else is said). x/y are places of the world. */
export function canvasOf(s, x = s.x0, y = s.y0, w = s.w, h = s.h) {
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext("2d");
  const img = ctx.createImageData(canvas.width, canvas.height);
  const to = new Uint32Array(img.data.buffer);
  for (let j = 0; j < canvas.height; j++) {
    const row = y - s.y0 + j;
    if (row < 0 || row >= s.h) continue;
    const from = row * s.w + x - s.x0;
    const left = Math.max(0, s.x0 - x);
    const right = Math.min(canvas.width, s.x0 + s.w - x);
    if (right > left) to.set(s.px.subarray(from + left, from + right), j * canvas.width + left);
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

/**
 * A long piece of work, done bit by bit while there is time. `steps` is a generator that yields every now and then
 * (after a millisecond or two) and returns the finished picture's properties.
 * @returns {{work: (until?: number) => boolean}} What scene/journey.js' `lazily` can go on with: `work` stops at that
 *   moment (performance.now()) and returns true once everything is done; then the properties are there, too.
 */
export function inSteps(steps) {
  let done = false;
  const piece = {
    work(until = Infinity) {
      while (!done) {
        const step = steps.next();
        if (step.done) {
          done = true;
          Object.assign(piece, step.value);
        } else if (performance.now() >= until) break;
      }
      return done;
    },
  };
  return piece;
}
