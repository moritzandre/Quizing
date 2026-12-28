/* ====================================================================
   CARVE — round things with a weight, in fat pixels
   --------------------------------------------------------------------
   Framework-free. What is as small as a thumbnail can be drawn with
   letters (cropArt.js, thingArt.js). Something bigger needs a belly, a side
   in the sun and one in the shade. Here a picture is put together from
   solids: eggs, sausages, leaves and tubs, lit from the upper left, later
   ones in front, with a dark line in their own hue wherever they cover
   another one. The result is a drawing for stencil.js, which draws the line
   around the whole and makes a canvas of it.
   ==================================================================== */

import { bayer } from "../pixelArt.js";
import { clamp, smooth } from "../scene/pixelTools.js";

/** @typedef {import("./stencil.js").Drawing} Drawing */
/** @typedef {import("./stencil.js").Pen} Pen */

const SUN = [-0.5, -0.66, 0.56]; // it stands on the left, high up, and a little in front of the picture

/**
 * How dark a round thing is, 0 (in the sun) … 1, at a spot that is u to the right and v below its middle (1 = its edge).
 */
export function dusk(u, v) {
  const lit = u * SUN[0] + v * SUN[1] + Math.sqrt(Math.max(0, 1 - u * u - v * v)) * SUN[2];
  const back = lit < 0 ? smooth(0.74, 1, u * u + v * v) * 0.17 : 0; // the ground throws a little light back
  return clamp(((1 - lit) / 1.86) ** 0.78 - back, 0, 0.999);
}

/** What a skin returns where a solid is made of something else: its pens, and how dark it is there. */
export const as = (pens, dark) => ({ pens, dark });

/**
 * Put a solid in front of everything that is there already.
 * @param {Drawing} s
 * @param {Pen[]} pens Its tones from light to dark.
 * @param {[number, number, number, number]} room Left, top, right, bottom: where to look for it.
 * @param {(x: number, y: number) => null|number|{pens: Pen[], dark: number}} at How dark it is there; null = beside it.
 * @param {object} [how]
 * @param {string|null} [how.seam] The colour of the line where it covers something else, if it isn't to be the dark one
 *   that goes around it; null = none.
 * @param {number} [how.soft] How much its tones run into each other.
 */
export function solid(s, pens, [left, top, right, bottom], at, { seam, soft = 0.5 } = {}) {
  const found = new Map();
  for (let y = Math.max(0, Math.floor(top)); y < Math.min(s.h, Math.ceil(bottom)); y++)
    for (let x = Math.max(0, Math.floor(left)); x < Math.min(s.w, Math.ceil(right)); x++) {
      const spot = at(x + 0.5, y + 0.5);
      if (spot === null) continue;
      const { pens: tones, dark } = spot.pens ? spot : { pens, dark: spot };
      const i = Math.floor(dark * tones.length + (bayer(x, y) - 0.5) * soft);
      found.set(y * s.w + x, tones[clamp(i, 0, tones.length - 1)]);
    }
  if (seam !== null) {
    const line = { ...pens[0], color: seam || pens[0].line };
    for (const i of found.keys()) {
      const x = i % s.w;
      for (const j of [x ? i - 1 : -1, x < s.w - 1 ? i + 1 : -1, i - s.w, i + s.w])
        if (s.px[j] && !found.has(j)) s.px[j] = line;
    }
  }
  for (const [i, pen] of found) s.px[i] = pen;
}

/**
 * An egg, or a ball.
 * @param {Drawing} s
 * @param {Pen[]} pens
 * @param {number} x Its middle.
 * @param {number} y
 * @param {number} rx
 * @param {number} ry
 * @param {object} [how] As for `solid`, and:
 * @param {number} [how.turn] Turned clockwise.
 * @param {(v: number) => number} [how.shape] How wide it is at a height (-1 = the top … 1), compared to an egg: a pear is
 *   narrower on top, a radish has a tail.
 * @param {(dark: number, u: number, v: number) => null|number|object} [how.skin] What it looks like at u/v, -1 … 1 from
 *   its middle: ribs, seeds, a bite.
 */
export function egg(s, pens, x, y, rx, ry, { turn = 0, shape, skin, ...how } = {}) {
  const [c, q] = [Math.cos(turn), Math.sin(turn)];
  const reach = Math.max(rx, ry);
  solid(
    s,
    pens,
    [x - reach, y - reach, x + reach, y + reach],
    (px, py) => {
      const v = ((py - y) * c - (px - x) * q) / ry;
      const u = ((px - x) * c + (py - y) * q) / (rx * (shape && Math.abs(v) < 1 ? shape(v) : 1));
      if (u * u + v * v > 1) return null;
      const dark = dusk(u * c - v * q, v * c + u * q);
      return skin ? skin(dark, u, v) : dark;
    },
    how,
  );
}

/**
 * A sausage from one place to another, as thick as it wants to be at either end.
 * @param {Drawing} s
 * @param {Pen[]} pens
 * @param {[number, number, number]} from x, y and radius.
 * @param {[number, number, number]} to
 * @param {object} [how] As for `solid`, and `skin(dark, along 0 … 1, across -1 … 1)`.
 */
export function sausage(s, pens, [ax, ay, ar], [bx, by, br], { skin, ...how } = {}) {
  const reach = Math.max(ar, br);
  const [dx, dy] = [bx - ax, by - ay];
  const long = dx * dx + dy * dy || 1;
  solid(
    s,
    pens,
    [Math.min(ax, bx) - reach, Math.min(ay, by) - reach, Math.max(ax, bx) + reach, Math.max(ay, by) + reach],
    (px, py) => {
      const f = clamp(((px - ax) * dx + (py - ay) * dy) / long, 0, 1);
      const r = ar + (br - ar) * f;
      const [u, v] = [(px - ax - dx * f) / r, (py - ay - dy * f) / r];
      if (u * u + v * v > 1) return null;
      return skin ? skin(dusk(u, v), f, (v * dx - u * dy) / Math.sqrt(long)) : dusk(u, v);
    },
    how,
  );
}

const STEPS = 22;
/**
 * A leaf (or a petal, a husk, a feather) along a bent line, one half of it in the sun and the other one in the shade.
 * @param {Drawing} s
 * @param {Pen[]} pens
 * @param {[number, number]} from Where it grows …
 * @param {[number, number]} over … what it bends towards …
 * @param {[number, number]} to … and its tip.
 * @param {number} wide Half of its width at the widest spot.
 * @param {object} [how] As for `solid`, and:
 * @param {number} [how.belly] Where it is widest, 0 … 1.
 * @param {number} [how.vein] How much lighter the line along its middle is; 0 = none.
 * @param {number} [how.ribs] How many veins branch off it.
 * @param {number} [how.teeth] How many teeth its edges have.
 * @param {number} [how.dark] 0 … 1: how dark it is altogether.
 * @param {(dark: number, along: number, across: number) => null|number|object} [how.skin]
 */
export function leaf(s, pens, from, over, to, wide, how = {}) {
  const { belly = 0.42, vein = 0.3, ribs = 0, teeth = 0, dark = 0.46, skin, ...rest } = how;
  const spine = Array.from({ length: STEPS + 1 }, (_, i) => {
    const f = i / STEPS;
    const k = 1 - f;
    return [0, 1].map((a) => k * k * from[a] + 2 * k * f * over[a] + f * f * to[a]);
  });
  const bend = Math.log(0.5) / Math.log(belly);
  const xs = spine.map(([x]) => x);
  const ys = spine.map(([, y]) => y);
  solid(
    s,
    pens,
    [Math.min(...xs) - wide, Math.min(...ys) - wide, Math.max(...xs) + wide, Math.max(...ys) + wide],
    (px, py) => {
      let near = 0;
      let best = Infinity;
      for (let i = 0; i <= STEPS; i++) {
        const d = (px - spine[i][0]) ** 2 + (py - spine[i][1]) ** 2;
        if (d < best) [near, best] = [i, d];
      }
      const [ax, ay] = spine[Math.max(0, near - 1)];
      const [bx, by] = spine[Math.min(STEPS, near + 1)];
      const long = Math.hypot(bx - ax, by - ay) || 1;
      const [nx, ny] = [-(by - ay) / long, (bx - ax) / long]; // to its right side
      const across = (px - spine[near][0]) * nx + (py - spine[near][1]) * ny;
      const f = near / STEPS;
      const teethed = teeth ? 1 - ((f * teeth) % 1) * 0.28 : 1;
      const half = Math.max(0.55, wide * Math.sin(Math.PI * f ** bend) ** 0.8 * teethed);
      if (Math.sqrt(best) > half) return null;
      const side = Math.abs(across) < 0.5 ? 0 : Math.sign(across);
      let shade = dark - side * (nx * SUN[0] + ny * SUN[1]) * 0.34 + (Math.abs(across) / wide) * 0.1;
      if (!side) shade -= vein * (1 - f * 0.5);
      else if (ribs && (f * ribs + Math.abs(across) * 0.16) % 1 < 0.24) shade += 0.12;
      return skin ? skin(shade, f, across / half) : clamp(shade, 0, 0.999);
    },
    rest,
  );
}

/**
 * Something that stands on the ground and has been turned on a wheel, seen a little from above: a pot, a bucket, a
 * basket.
 * @param {Drawing} s
 * @param {Pen[]} pens
 * @param {object} shape
 * @param {number} shape.x Its middle.
 * @param {number} shape.top
 * @param {number} shape.bottom
 * @param {(down: number) => number} shape.wide Half of its width, from the top (0) to the bottom (1).
 * @param {number} [shape.bow] How much its edges bend down in the middle.
 * @param {object} [how] As for `solid`, and `skin(dark, around -1 … 1, row)`, where a row is counted in pixels from its
 *   upper edge: whatever goes around it (a hoop, a twig) bends with it.
 */
export function tub(s, pens, { x, top, bottom, wide, bow = 2 }, { skin, ...how } = {}) {
  const most = Math.max(wide(0), wide(0.5), wide(1));
  solid(
    s,
    pens,
    [x - most, top, x + most, bottom + 1],
    (px, py) => {
      const out = clamp((px - x) / wide(clamp((py - top) / (bottom - top), 0, 1)), -1, 1);
      const row = py - top - bow * Math.sqrt(1 - out * out);
      const down = row / (bottom - top - bow);
      if (down < 0 || down > 1) return null;
      const u = (px - x) / wide(down);
      if (Math.abs(u) > 1) return null;
      const dark = clamp(Math.sqrt((1 + u * 0.55 - Math.sqrt(1 - u * u) * 0.83) / 1.56) + down * 0.07, 0, 0.999);
      return skin ? skin(dark, u, Math.floor(row)) : dark;
    },
    how,
  );
}
