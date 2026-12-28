/* ====================================================================
   CLAY — plump things in fat pixels, modelled instead of drawn
   --------------------------------------------------------------------
   Framework-free. What grows on the wonder plant is round, ripe and a
   little too big. To paint such a thing it is enough to say how far each
   point of it bulges towards us (its shape) and what it is made of there
   (its skin). The light of the farm, from the upper left, does the rest,
   and because it is the same light everywhere, twenty different things
   look like one family.

   A shape is a function (x, y) → height, or NaN beside it; its `box` says
   where to look for it. A skin is a list of tones from light to dark, one
   plain colour (for what shines by itself), or a function (x, y) → either
   of the two, for patterns.
   ==================================================================== */

import { bayer } from "../pixelArt.js";
import { box, clamp, makeCanvas, rgb } from "../scene/pixelTools.js";
import { INK } from "./palette.js";

const SUN = [-0.52, -0.62, 0.59]; // where the light comes from: left, above, in front
const STEP = 0.55; // a slope is measured between two points that are so far away from here

/**
 * Paint a shape into a picture.
 * @param {CanvasRenderingContext2D} ctx
 * @param {(x: number, y: number) => number} shape
 * @param {string[]|string|((x: number, y: number) => string[]|string|null)} skin `null` = leave that pixel alone.
 * @param {object} [how]
 * @param {number} [how.soft] How far the tones run into each other (0 = clean bands).
 * @param {string} [how.gloss] The colour of the spot where the light is mirrored; none if left out.
 * @param {number} [how.shade] Everything a bit darker (> 0) or lighter (< 0).
 * @param {number} [how.rim] How dark its edge is on whatever lies behind it (0 = it has grown together with that).
 */
export function mould(ctx, shape, skin, { soft = 0.7, gloss, shade = 0, rim = 0.5 } = {}) {
  const { width, height } = ctx.canvas;
  const [x0, y0, x1, y1] = shape.box;
  const [left, top] = [Math.max(0, Math.floor(x0) - 1), Math.max(0, Math.floor(y0) - 1)];
  const [right, bottom] = [Math.min(width, Math.ceil(x1) + 1), Math.min(height, Math.ceil(y1) + 1)];
  if (rim) edge(ctx, shape, left, top, right, bottom, rim);
  const high = (x, y) => shape(x, y) || 0; // beside it, it is flat on the ground
  for (let y = top; y < bottom; y++)
    for (let x = left; x < right; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      if (!(shape(px, py) >= 0)) continue;
      const tones = typeof skin === "function" ? skin(px, py) : skin;
      if (!tones) continue;
      if (typeof tones === "string") {
        box(ctx, x, y, 1, 1, tones);
        continue;
      }
      const nx = high(px - STEP, py) - high(px + STEP, py);
      const ny = high(px, py - STEP) - high(px, py + STEP);
      const nz = STEP * 2;
      const light = (nx * SUN[0] + ny * SUN[1] + nz * SUN[2]) / Math.sqrt(nx * nx + ny * ny + nz * nz);
      if (gloss && light > 0.975) {
        box(ctx, x, y, 1, 1, gloss);
        continue;
      }
      const dark = (1.02 - light) / 1.62 + shade;
      const at = Math.floor(dark * tones.length + (bayer(x, y) - 0.5) * soft);
      box(ctx, x, y, 1, 1, tones[clamp(at, 0, tones.length - 1)]);
    }
}

/** Darken what is already there right beside a shape, so that this one stands out in front of it. */
function edge(ctx, shape, left, top, right, bottom, strength) {
  const w = right - left;
  const inside = new Uint8Array(w * (bottom - top));
  for (let y = top, i = 0; y < bottom; y++)
    for (let x = left; x < right; x++, i++) inside[i] = shape(x + 0.5, y + 0.5) >= 0 ? 1 : 0;
  ctx.save();
  ctx.globalCompositeOperation = "source-atop";
  ctx.globalAlpha = strength;
  for (let y = top, i = 0; y < bottom; y++)
    for (let x = left; x < right; x++, i++) {
      if (inside[i]) continue;
      if ((x > left && inside[i - 1]) || (x < right - 1 && inside[i + 1]) || inside[i - w] || inside[i + w])
        box(ctx, x, y, 1, 1, INK.day);
    }
  ctx.restore();
}

/* ---- shapes ---- */

/** A shape and the rectangle it lies in: left, top, right, bottom. */
export const within = (box, shape) => Object.assign(shape, { box });

/** An egg, or a ball; `deep` = how far it bulges. */
export const egg = (cx, cy, rx, ry = rx, deep = Math.min(rx, ry)) =>
  within([cx - rx, cy - ry, cx + rx, cy + ry], (x, y) => {
    const q = 1 - ((x - cx) / rx) ** 2 - ((y - cy) / ry) ** 2;
    return q < 0 ? NaN : deep * Math.sqrt(q);
  });

/** How far around an egg a point lies: -π/2 at its left edge, 0 in the middle, π/2 at its right edge. */
export function around(x, y, cx, cy, rx, ry) {
  const wide = Math.sqrt(Math.max(0.0001, 1 - ((y - cy) / ry) ** 2));
  return Math.asin(clamp((x - cx) / (rx * wide), -1, 1));
}

/** An egg with furrows from its top to its bottom, like a pumpkin; `ribs` of them all around. */
export function ribbed(cx, cy, rx, ry, ribs, deep = Math.min(rx, ry)) {
  const body = egg(cx, cy, rx, ry, deep);
  return within(body.box, (x, y) => {
    const z = body(x, y);
    if (!(z >= 0)) return z;
    return z * (0.78 + 0.22 * Math.abs(Math.cos((around(x, y, cx, cy, rx, ry) * ribs) / 2)));
  });
}

/** A flat disc (or a slice of something) with a slanting edge. */
export const disc = (cx, cy, rx, ry = rx, edge = 1.4) =>
  within([cx - rx, cy - ry, cx + rx, cy + ry], (x, y) => {
    const d = Math.hypot((x - cx) / rx, (y - cy) / ry);
    return d > 1 ? NaN : Math.min((1 - d) * Math.min(rx, ry), edge);
  });

/** A board with rounded corners and a slanting edge. */
export const slab = (x, y, w, h, corner = 2, edge = 1.4) =>
  within([x, y, x + w, y + h], (px, py) => {
    const dx = Math.max(x + corner - px, px - (x + w - corner), 0);
    const dy = Math.max(y + corner - py, py - (y + h - corner), 0);
    const inside = dx && dy ? corner - Math.hypot(dx, dy) : Math.min(px - x, x + w - px, py - y, y + h - py);
    return inside < 0 ? NaN : Math.min(inside, edge);
  });

/** The points of a line: `"x,y,thickness x,y,thickness …"`, or already a list of `[x, y, thickness]`. */
export const pointsOf = (line) =>
  typeof line === "string" ? line.split(" ").map((point) => point.split(",").map(Number)) : line;

/** A smooth line through some points (everything interpolated, the thickness as well), as many short pieces. */
export function curve(line, pieces = 6) {
  const points = pointsOf(line);
  const out = [];
  for (let i = 0; i < points.length - 1; i++) {
    const [a, b, c, d] = [points[i - 1] || points[i], points[i], points[i + 1], points[i + 2] || points[i + 1]];
    for (let k = 0; k < pieces; k++) {
      const f = k / pieces;
      out.push(
        b.map((v, j) => {
          const bent = 2 * a[j] - 5 * v + 4 * c[j] - d[j];
          return 0.5 * (2 * v + (c[j] - a[j]) * f + bent * f * f + (3 * v - a[j] - 3 * c[j] + d[j]) * f ** 3);
        }),
      );
    }
  }
  out.push(points.at(-1));
  return out;
}

const near = { d: 0, at: 0, side: 0, r: 0 };
/**
 * The point of a line (as `curve` returns it) that is nearest to x/y.
 * @returns {{d: number, at: number, side: number, r: number}} How far away it is, how far along the line (0 … 1),
 *   the distance once more, but negative on the line's left, and how thick the line is there. The object is
 *   always the same one: use it at once.
 */
export function along(line, x, y) {
  let best = Infinity;
  for (let i = 0; i < line.length - 1; i++) {
    const [ax, ay, ar] = line[i];
    const [bx, by, br] = line[i + 1];
    const dx = bx - ax;
    const dy = by - ay;
    const f = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    const ox = x - ax - dx * f;
    const oy = y - ay - dy * f;
    const d = ox * ox + oy * oy;
    if (d >= best) continue;
    best = d;
    near.at = (i + f) / (line.length - 1);
    near.side = dx * oy - dy * ox < 0 ? -1 : 1;
    near.r = ar + (br - ar) * f;
  }
  near.d = Math.sqrt(best);
  near.side *= near.d;
  return near;
}
const boxAround = (line) => {
  const reach = (k, side) => line.map((p) => p[k] + p[2] * side);
  return [Math.min(...reach(0, -1)), Math.min(...reach(1, -1)), Math.max(...reach(0, 1)), Math.max(...reach(1, 1))];
};

/** A sausage along a line; with `flat` < 1 it bulges less than it is wide. */
export function tube(line, flat = 1) {
  const points = pointsOf(line);
  return within(boxAround(points), (x, y) => {
    const { d, r } = along(points, x, y);
    return d > r ? NaN : Math.sqrt(r * r - d * d) * flat;
  });
}

/** A leaf or a petal along a line: its two halves slope down from the middle. */
export function blade(line, steep = 0.5) {
  const points = pointsOf(line);
  return within(boxAround(points), (x, y) => {
    const { d, r } = along(points, x, y);
    return d > r ? NaN : (r - d) * steep;
  });
}

/** The line of a leaf that begins at x/y and points to `angle`, bending by `bend` on its way to the tip. */
export function leafLine(x, y, angle, long, wide, bend = 0, belly = 0.62) {
  const line = [];
  for (let i = 0; i <= 10; i++) {
    const f = i / 10;
    line.push([x, y, wide * Math.max(0.08, Math.sin(Math.PI * f ** belly) ** 0.85)]);
    const a = angle + bend * (f + 0.05);
    x += (Math.cos(a) * long) / 10;
    y += (Math.sin(a) * long) / 10;
  }
  return line;
}

/**
 * A line that is given "along and across" (a leaf in its own terms), laid down at x/y in the direction `angle`
 * (0 = to the side, negative = up). `side` -1 lays it to the left, 1 to the right.
 */
export function laid(line, x, y, angle, side = 1) {
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  return pointsOf(line).map(([u, v, r]) => [x + side * (u * c - v * s), y + u * s + v * c, r]);
}

/** A drum that stands upright, from `top` to `bottom`. */
export const drum = (cx, top, bottom, r) =>
  within([cx - r, top, cx + r, bottom], (x, y) =>
    y < top || y > bottom || Math.abs(x - cx) > r ? NaN : Math.sqrt(r * r - (x - cx) ** 2),
  );

/** Only the part of a shape for which `keep(x, y)` is true. */
export const cut = (shape, keep) => within(shape.box, (x, y) => (keep(x, y) ? shape(x, y) : NaN));

/** The same shape somewhere else. */
export const moved = (shape, dx, dy) =>
  within(
    shape.box.map((v, k) => v + (k % 2 ? dy : dx)),
    (x, y) => shape(x - dx, y - dy),
  );

/** Several shapes grown together. */
export const joined = (...shapes) =>
  within(
    [0, 1, 2, 3].map((k) => Math[k < 2 ? "min" : "max"](...shapes.map((s) => s.box[k]))),
    (x, y) => {
      let best = NaN;
      for (const shape of shapes) {
        const z = shape(x, y);
        if (z >= 0 && !(z <= best)) best = z;
      }
      return best;
    },
  );

/* ---- small strokes ---- */

/** A line through points, one pixel wide. */
export function scratch(ctx, line, color) {
  const points = pointsOf(line);
  for (let i = 0; i < points.length - 1; i++) {
    const [ax, ay] = points[i];
    const [bx, by] = points[i + 1];
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(by - ay))));
    for (let k = 0; k <= n; k++) box(ctx, ax + ((bx - ax) * k) / n - 0.5, ay + ((by - ay) * k) / n - 0.5, 1, 1, color);
  }
}

/* ---- pictures ---- */

/** A new picture, painted by `paint(ctx)`. It is kept where single pixels are quick to set and to read. */
export function painted(w, h, paint) {
  const picture = makeCanvas(w, h);
  paint(picture.getContext("2d", { willReadFrequently: true }));
  return picture;
}

const BESIDE = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];
/**
 * The same picture with a dark line around it, everywhere in the hue of what it runs along. The picture has to
 * leave one pixel free at its edges.
 * @param {HTMLCanvasElement} picture
 * @param {boolean} [night]
 * @param {string} [line] Another colour for the whole line, for what is so light that a dark one would be too hard.
 */
export function inked(picture, night = false, line) {
  const { width: w, height: h } = picture;
  const img = picture.getContext("2d").getImageData(0, 0, w, h);
  const from = img.data.slice();
  const ink = rgb(line || (night ? INK.night : INK.day));
  const [hue, dark] = line ? [0, 1] : [0.26, 0.62];
  const solid = (x, y) => x >= 0 && y >= 0 && x < w && y < h && from[(y * w + x) * 4 + 3] > 127;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (solid(x, y)) continue;
      const sum = [0, 0, 0];
      let n = 0;
      for (const [dx, dy] of BESIDE) {
        if (!solid(x + dx, y + dy)) continue;
        for (let k = 0; k < 3; k++) sum[k] += from[((y + dy) * w + x + dx) * 4 + k];
        n++;
      }
      if (!n) continue;
      const at = (y * w + x) * 4;
      for (let k = 0; k < 3; k++) img.data[at + k] = Math.round((sum[k] / n) * hue + ink[k] * dark);
      img.data[at + 3] = 255;
    }
  const out = makeCanvas(w, h);
  out.getContext("2d").putImageData(img, 0, 0);
  return out;
}
