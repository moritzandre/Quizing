/* ====================================================================
   FARM LAND — mountains, hills, woods and the meadow in front of them
   --------------------------------------------------------------------
   Framework-free. Everything here paints palette numbers onto sheets
   (farmBrush.js); farmPainter.js says what goes where. Hills carry a
   patchwork of fields that follows their shape: rows get flatter and lanes
   run together towards the top, which is what makes them look round.
   ==================================================================== */

import { bayer } from "../pixelArt.js";
import { clamp, seeded, valueNoise } from "../scene/pixelTools.js";
import { M, at, ball, curve, darker, dot, flat, oval, rect, sheet, tone } from "./farmBrush.js";

/** A soft bump, 0 … 1: `f` is on it when it is nearer than `wide` to its middle. */
export const hump = (f, middle, wide) => 0.5 + 0.5 * Math.cos(clamp(Math.abs(f - middle) / wide, 0, 1) * Math.PI);

const hash = (a, b, c) => {
  let n = Math.imul(a * 374761393 + b * 668265263 + c * 982451653, 1274126177);
  n = Math.imul(n ^ (n >>> 13), 1103515245);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};

/* ---- mountains ---- */

/**
 * A range of mountains, lit from the left.
 * @param {object[]} peaks `{x, h, w}` in pixels.
 * @param {number} foot The row they stand on.
 * @param {number} m Their material.
 * @param {number} [snow] How far down the snow reaches (0 … 1 of their height).
 */
export function* mountains(s, { peaks, foot, m, seed, snow = 0.3 }) {
  const rnd = seeded(seed);
  const noise = valueNoise(seeded(seed + 1), 32);
  const order = [...peaks].sort((a, b) => a.h - b.h);
  const white = snow > 0.5; // nearly all the way down: then nothing but light and shade says what a slope looks like
  const rough = Array.from({ length: s.w }, () => (rnd() < 0.3 ? 1 : 0));
  for (const p of order) {
    p.top = (x) => foot - p.h * (1 - Math.abs(x - p.x) / p.w) + rough[x] + noise(x / 9, p.x) * 3;
  }
  for (let x = 0; x < s.w; x++) {
    for (const p of [...order].reverse()) {
      const y0 = Math.max(0, Math.round(p.top(x)));
      for (let y = y0; y < foot; y++) {
        const down = (y - (foot - p.h)) / p.h;
        // the ridge winds down towards us; what lies to the left of it is in the light
        const ridge = p.x + Math.sin(y * 0.31 + p.x) * 2 + Math.sin(y * 0.13 + p.x * 2) * 4 + down * p.h * 0.22;
        const spur = noise(x / 7 + p.x, y / 11) - 0.5; // smaller ribs
        const lit = x < ridge + spur * 9;
        // snow lies on the upper part, in long folds
        s.px[y * s.w + x] =
          down < snow + (noise(x / 5, 40 + p.x) - 0.5) * 0.26 - (lit ? 0 : 0.05)
            ? flat(m, white ? (lit ? 0.1 : 0.54) + spur * 0.44 : clamp((lit ? 0.08 : 0.36) + spur * 0.8, 0, 0.6))
            : tone(m, clamp((lit ? 0.24 : 0.74) + down * 0.2 + spur * 0.34, 0, 1), x, y);
      }
    }
    if (x % 60 === 59) yield;
  }
}

/* ---- hills ---- */

/**
 * What a field is: its material, how its rows run (`lanes` up the hill, `rows` along it, or neither), and how much
 * lighter or darker every other row is.
 */
const FIELDS = {
  meadow: { m: M.field1, f: 0.2 },
  pasture: { m: M.field2, f: 0.28 },
  bright: { m: M.field3, f: 0.22, rows: 3, by: 0.2 },
  lanes: { m: M.field4, f: 0.3, lanes: 5, by: 0.26 },
  lines: { m: M.field5, f: 0.26, lanes: 6, by: 0.24 },
  ribs: { m: M.field2, f: 0.2, rows: 4, by: 0.16 },
  mown: { m: M.field1, f: 0.14, lanes: 3, by: 0.13 },
};

/**
 * One hill with its fields, from its skyline down.
 * @param {object} hill
 * @param {number[]} hill.top The skyline for every column.
 * @param {number} hill.foot The row where it disappears behind something else.
 * @param {number} hill.cx Where its summit is: the lanes run together there.
 * @param {number} hill.u The shorter side of the screen.
 * @param {string[]} hill.kinds Its fields, see FIELDS.
 * @param {number} [hill.size] How big the fields are.
 */
export function* hill(s, { top, foot, cx, u, seed, kinds, size = 1 }) {
  const noise = valueNoise(seeded(seed), 32);
  const deep = u * 0.24;
  const rowsOf = (d) => (d / deep) ** 0.7 * (4.6 / size);
  const lane = (d) => u * size * (0.05 + 0.14 * (d / deep));
  const bushes = [];
  for (let x = 0; x < s.w; x++) {
    const slope = top[Math.min(s.w - 1, x + 5)] - top[Math.max(0, x - 5)]; // > 0: it falls away to the right
    const side = clamp(slope / 9, -1, 1) * 0.2;
    const wave = (noise(x / 26, seed) - 0.5) * 0.9;
    for (let y = Math.max(0, top[x]); y < foot; y++) {
      const d = y - top[x];
      const v = rowsOf(d) + wave * Math.min(1, d / 6);
      const i = Math.floor(v);
      const wide = lane(d);
      const uu = (x - cx) / wide + hash(i, 3, seed) * 4 + (hash(i, 9, seed) - 0.5) * (v - i);
      const j = Math.floor(uu);
      const kind = FIELDS[kinds[Math.floor(hash(i, j, seed) * kinds.length)]];
      let f = kind.f + side + (d / deep) * 0.16;
      if (kind.lanes)
        f += (Math.floor((uu - j) * Math.max(2, Math.min(kind.lanes, wide / 4.4)) * 2) % 2 ? 0.5 : -0.5) * kind.by;
      if (kind.rows) f += (Math.floor((v - i) * kind.rows * 2) % 2 ? 0.5 : -0.5) * kind.by;
      f += (noise(x / 5, y / 3) - 0.5) * 0.12;
      if (d === 0) f -= 0.22; // the crest catches the light
      s.px[y * s.w + x] = flat(kind.m, clamp(f, 0, 1));
      // hedges between them
      const border = rowsOf(d + 1) + wave * Math.min(1, (d + 1) / 6) >= i + 1 || Math.floor(uu + 1 / wide) !== j;
      if (!border || d < 2) continue;
      if (hash(x >> 1, y >> 1, seed) < 0.62) s.px[y * s.w + x] = M.forest + 2 + (hash(x, y, 5) < 0.5 ? 1 : 0);
      if (hash(x, y, seed + 7) < 0.1) bushes.push([x, y, 1 + hash(x, y, 8) * (0.7 + (d / deep) * 1.8)]);
    }
    if (x % 40 === 39) yield;
  }
  bushes.sort((a, b) => a[1] - b[1]);
  bushes.forEach(([x, y, r], n) => tree(s, x, y, r, n % 5 === 0 ? M.forest2 : M.forest));
}

/** A small round tree in the distance: its foot is at x/y. */
export function tree(s, x, y, r, m) {
  const high = Math.max(1, r * 0.5);
  if (r > 2.2) rect(s, x, y - high, 1, high + 1, M.bark + 3);
  oval(s, x, y - high - r * 0.8, r, r * 0.95, (px, py, dx, dy) =>
    flat(m, clamp(0.34 + dx * 0.36 + dy * 0.44 + (bayer(px, py) - 0.5) * 0.3, 0, 1)),
  );
}

/** A small fir in the distance. */
export function fir(s, x, y, h, m = M.forest) {
  for (let i = 0; i < h; i++) {
    const half = ((i % Math.max(3, h / 3)) / Math.max(3, h / 3)) * h * 0.14 + (i / h) * h * 0.2;
    for (let dx = -Math.floor(half); dx <= half; dx++)
      dot(s, x + dx, y - h + i, m + (dx < -half * 0.25 ? 1 : dx > half * 0.4 ? 4 : 2) - (i < h * 0.2 ? 1 : 0));
  }
  dot(s, x, y, M.bark + 3);
}

/**
 * A wood: trees standing close together, those in front hide the feet of the others.
 * @param {(x: number) => number} foot Where the ground is.
 * @param {[number, number]} from `[x0, x1]`
 * @param {number} rows How deep it is.
 */
export function wood(s, { foot, from: [x0, x1], rows, r, seed, firs = 0, mix = 0.3, gap = 1 }) {
  const rnd = seeded(seed);
  for (let row = 0; row < rows; row++)
    for (let x = x0 + rnd() * r; x < x1; x += r * gap * (0.9 + rnd() * 0.8)) {
      const edge = Math.min(1, (x - x0) / (r * 4), (x1 - x) / (r * 4));
      const y = foot(x) + row * r * 0.75 + rnd() * 1.5;
      const size = r * (0.62 + rnd() * 0.5) * (0.62 + 0.38 * edge);
      if (rnd() < firs) fir(s, Math.round(x), Math.round(y), Math.round(size * 3), M.forest);
      else tree(s, Math.round(x), Math.round(y), size, rnd() < mix ? M.forest2 : M.forest);
    }
}

/* ---- the hamlet ---- */

/**
 * Some houses around a church, as small as a thumbnail.
 * @param {(x: number, y: number, w: number, h: number) => void} light Told about every window.
 */
export function hamlet(s, x, footAt, k, light, white) {
  const house = (hx, w, h, m) => {
    const y = Math.round(footAt(hx + w / 2));
    rect(s, hx, y - h, w, h + 1, (px) => M.plaster + (px < hx + w * 0.6 ? 1 : 3));
    const roof = Math.max(2, Math.round(w * 0.45));
    for (let i = 0; i < roof; i++)
      rect(s, hx - 1 + i * 0.8, y - h - i, w + 2 - i * 1.6, 1, m + (white && i > 0 ? 0 : i === 0 ? 3 : 1));
    light(Math.round(hx + 1 + w * 0.12), y - h + 1, 1, 1);
    if (w > 6) light(Math.round(hx + w - 3), y - h + 1, 1, 1);
  };
  const z = (n) => Math.max(1, Math.round(n * k));
  house(x - z(15), z(7), z(4), M.roof);
  house(x + z(9), z(8), z(4), M.roof);
  house(x - z(7), z(5), z(3), M.roof);
  // the church
  const foot = Math.round(footAt(x));
  const [tw, th, spire] = [z(4) + 1, z(12), z(9)];
  rect(s, x + tw - 1, foot - z(6), z(9), z(6) + 1, (px, py) => M.plaster + (py > foot - 2 ? 2 : 1));
  for (let i = 0; i < z(4); i++)
    rect(s, x + tw - 2 + i, foot - z(6) - i, z(11) - i * 2, 1, M.roof + (white ? 0 : 1 + (i === 0 ? 1 : 0)));
  rect(s, x, foot - th, tw, th + 1, (px) => M.plaster + (px < x + tw * 0.55 ? 0 : 2));
  for (let i = 0; i < spire; i++) {
    const half = (tw / 2 + 0.6) * (1 - i / spire);
    const mid = x + (tw - 1) / 2;
    for (let dx = Math.ceil(-half); dx <= half; dx++)
      dot(s, mid + dx, foot - th - i, (white && dx < 0 ? M.snow : M.slate) + (dx < 0 ? 1 : 3));
  }
  dot(s, x + (tw - 1) / 2, foot - th - spire, M.yellow + 1);
  light(x + Math.floor(tw / 2), foot - th + z(3), 1, 2);
  light(x + tw + z(2), foot - z(4), 1, 2);
  light(x + tw + z(5), foot - z(4), 1, 2);
  house(x + z(4), z(6), z(3), M.roof);
  house(x - z(12), z(6), z(3), M.roof);
}

/* ---- a river, a path ---- */

/**
 * A ribbon on the ground that comes towards us: `points` = [[x, y, half its width], …].
 * @param {(x: number, y: number, dx: number, dy: number) => number} paint
 */
function ribbon(s, points, paint, squash = 0.4) {
  for (const [x, y, r] of curve(points, 14)) oval(s, x, y, r, Math.max(0.5, r * squash), paint);
}

/** The river in the valley, with a bank on either side. */
export function river(s, points, rnd) {
  ribbon(
    s,
    points.map(([x, y, r]) => [x, y, r + 1.4]),
    M.field2 + 4,
    0.5,
  );
  ribbon(s, points, (x, y, dx) => tone(M.water, clamp(0.3 + dx * 0.28 + (rnd() - 0.5) * 0.2, 0, 1), x, y), 0.5);
}

/** A path that people walk every day: light in the middle, crumbling away at its edges. */
export function trail(s, points, { noise, m = M.path, squash = 0.36 }) {
  const paint = (x, y, dx, dy) => {
    const n = noise(x / 5, y / 2.6);
    const edge = dx * dx + dy * dy;
    if (edge > 0.62 + n * 0.55) return 0;
    return flat(m, clamp(0.2 + n * 0.32 + edge * 0.22, 0, 1));
  };
  const line = curve(points, 12);
  // the turf it is trodden into: a dark edge above, a light one below
  for (const [x, y, r] of line)
    oval(s, x, y - 1, r + 0.6, Math.max(1, r * squash), (px, py, dx, dy) => {
      const c = at(s, px, py);
      return c && dx * dx + dy * dy < 0.72 + noise(px / 5, py / 2.6) * 0.5 && c < M.path ? darker(c) : 0;
    });
  for (const [x, y, r] of line) oval(s, x, y, r, Math.max(1, r * squash), paint);
}

/* ---- the meadow ---- */

/**
 * The ground right in front of us, from its edge `top[x]` down to the lower edge of the sheet.
 * @param {object} meadow `top`, `u`, `seed`, `white` = under hoarfrost or snow, `drifts` = the wind has piled that up
 */
export function* meadow(s, { top, u, seed, white, drifts }) {
  const noise = valueNoise(seeded(seed), 64);
  const deep = s.h - Math.min(...top);
  for (let y = 0; y < s.h; y++) {
    for (let x = 0; x < s.w; x++) {
      const d = y - top[x];
      if (d < 0) continue;
      const big = noise(x / (u * 0.16), y / (u * 0.045));
      const small = noise(x / 7 + 30, y / 2.6);
      let f = white
        ? 0.08 + (big - 0.36) * 0.62 + (small - 0.5) * 0.12 + (d / deep) * 0.12
        : 0.3 + (big - 0.5) * 0.58 + (small - 0.5) * 0.3 + (d / deep) * 0.14;
      if (drifts) {
        // each one begins with a crest in the light and ends in the shade, before the next one rises
        const wave = (d / u) ** 0.8 * 13 + noise(x / (u * 0.24), y / (u * 0.16) + 7) * 3.4 + x / (u * 0.8);
        const down = wave - Math.floor(wave);
        const high = clamp((noise(x / (u * 0.3) + 60, Math.floor(wave) * 1.7) - 0.24) * 2.4, 0.15, 1);
        f = down < 0.14 ? 0 : (0.06 + down * down * 0.62) * high + (small - 0.5) * 0.1;
      }
      if (d < 2) f -= 0.2;
      s.px[y * s.w + x] = flat(M.grass, clamp(f, 0, 1));
    }
    if (y % 20 === 19) yield;
  }
}

/** Blades, tufts and clods: what stops a meadow from looking like a carpet. */
export function blades(s, { top, n, seed, white }) {
  const rnd = seeded(seed);
  for (let i = 0; i < n; i++) {
    const x = Math.floor(rnd() * s.w);
    const y = Math.floor(top[x] + 1 + rnd() ** 0.8 * (s.h - top[x] - 2));
    const c = at(s, x, y);
    if (!c || (c - 1) % 6 === 5 || c < M.grass || c >= M.grass + 6) continue;
    const up = rnd() < 0.6;
    if (white) {
      if (rnd() < 0.3) dot(s, x, y, darker(c));
      continue;
    }
    const mark = up ? M.grass : darker(c);
    dot(s, x, y, mark + (up && rnd() < 0.6 ? 1 : 0));
    if (rnd() < 0.55) dot(s, x + (rnd() < 0.5 ? 1 : -1), y - 1, mark + (up ? 1 : 0));
    if (rnd() < 0.3) dot(s, x, y - 1, mark);
  }
  // the edge against the hills is a fringe
  for (let x = 0; x < s.w; x++)
    if (rnd() < (white ? 0.12 : 0.5)) dot(s, x, top[x] - 1, M.grass + (rnd() < 0.5 ? 0 : 1));
}

/**
 * The pond: `cx`, `cy`, `rx`, `ry`.
 * @returns {Array<[number, number, number]>} places where it can glitter: [x, y, width]
 */
export function pond(s, { cx, cy, rx, ry, seed, frozen }) {
  const noise = valueNoise(seeded(seed), 32);
  const rnd = seeded(seed + 1);
  const shape = (x, y, grow = 0) => {
    const a = Math.atan2(y / (ry + grow * 0.6), x / (rx + grow));
    const r = 1 + (noise(Math.cos(a) * 2 + 8, Math.sin(a) * 2 + 8) - 0.5) * 0.5;
    return Math.hypot(x / (rx + grow), y / (ry + grow * 0.6)) / r;
  };
  const span = (paint) => rect(s, cx - rx * 1.5, cy - ry * 1.6, rx * 3, ry * 3.2 + 2, paint);
  // the bank: trodden earth, with a dark edge right above the water
  span((x, y) => (shape(x - cx, y - cy, 3) < 1 ? (frozen ? M.snow : M.path) + (y < cy ? 2 : 1) : 0));
  span((x, y) => {
    const d = shape(x - cx, y - cy);
    if (d >= 1) return 0;
    if (shape(x - cx, y - 1.6 - cy) >= 1) return frozen ? M.water + 3 : M.soil + 3;
    if (shape(x - cx, y - 3 - cy) >= 1) return M.water + (frozen ? 2 : 4);
    const f = 0.16 + ((y - cy) / ry + 1) * 0.2 + (noise(x / 9, y / 1.6) - 0.5) * (frozen ? 0.3 : 0.42);
    return flat(M.water, clamp(f, 0, 1));
  });
  const glints = [];
  for (let i = 0; i < 16; i++) {
    const x = Math.round(cx + (rnd() - 0.5) * rx * 1.7);
    const y = Math.round(cy + (rnd() - 0.4) * ry * 1.4);
    if (shape(x - cx, y - cy) < 0.72 && shape(x + 4 - cx, y - cy) < 0.8) glints.push([x, y, 2 + Math.floor(rnd() * 4)]);
  }
  return glints;
}

/* ---- the beds ---- */

/**
 * A bed: a long mound of soil for one row of crops.
 * @param {{x: number, y: number, w: number}} bed Where its crops come out of the ground, and how long it is.
 * @param {number} k Size.
 */
export function mound(s, { x, y, w }, k, { rnd, white, wet }) {
  const high = Math.round(4 * k);
  const low = Math.round(5 * k);
  const noise = valueNoise(seeded(Math.round(x + y * 3)), 32);
  for (let i = -3; i < w + 3; i++) {
    const end = clamp(Math.min(i + 4, w + 3 - i) / (8 * k), 0, 1) ** 0.5;
    const up = Math.round(high * end + (noise(i / 6, 2) - 0.5) * 2 * k);
    const down = Math.round(low * end + (noise(i / 9, 7) - 0.5) * 1.4);
    for (let j = -up; j <= down; j++) {
      const f = (j + up) / (up + down + 0.01);
      let c = flat(M.soil, clamp(f * 1.02 - 0.06 + (noise(i / 3.2, j / 1.7) - 0.5) * 0.5 + (wet ? 0.2 : 0), 0, 1));
      if (white && f < 0.34 + (noise(i / 5, 9) - 0.5) * 0.3) c = M.snow + (j === -up ? 0 : f > 0.24 ? 2 : 1);
      if (j === down) c = M.soil + 5;
      dot(s, x + i, y + j, c);
    }
  }
  // clods
  for (let n = 0; n < w / 9; n++) {
    const cx = Math.round(x + rnd() * w);
    const cy = Math.round(y + (rnd() - 0.2) * low);
    dot(s, cx, cy, M.soil + (rnd() < 0.5 ? 0 : 1));
    dot(s, cx + 1, cy, M.soil + 1);
    dot(s, cx, cy + 1, M.soil + 4);
  }
}

/* ---- fences ---- */

/** Pickets with pointed heads. `paintOf(i)` = the material of the i-th one. */
export function picketFence(n, high, { paintOf = () => M.trim, seed = 5, step = 5 } = {}) {
  const rnd = seeded(seed);
  const s = sheet(n * step + 8, high + 8);
  const base = high + 5;
  for (const up of [0.34, 0.7])
    for (let i = 0; i < n * step - 1; i++) {
      const m = paintOf(Math.floor(i / step));
      dot(s, 4 + i, base - Math.round(high * up), m + 1);
      dot(s, 4 + i, base - Math.round(high * up) + 1, m + 3);
    }
  const heads = [];
  for (let i = 0; i < n; i++) {
    const x = 4 + i * step;
    const h = high - (rnd() < 0.3 ? 1 : 0);
    const m = paintOf(i);
    rect(s, x, base - h, 3, h + 1, (px, py) => m + (px === x ? 0 : px === x + 1 ? 1 : 2) + (py > base - 2 ? 1 : 0));
    dot(s, x + 1, base - h - 1, m);
    heads.push([x + 1, base - h - 2]);
  }
  return { sheet: s, x: -4, y: -base, heads };
}

/* ---- small things on the ground ---- */

/** A stone, and the shade below it. */
export function pebble(s, x, y, r) {
  ball(s, x, y, r, M.stone, 0, r * 0.7);
  for (let dx = -r; dx <= r; dx++)
    dot(s, x + dx, y + Math.ceil(r * 0.7), darker(at(s, x + dx, y + Math.ceil(r * 0.7))));
}

/** The skyline as whole rows for every column of a sheet. */
export const skyline = (w, f) => Array.from({ length: w }, (_, x) => Math.round(f(x)));
