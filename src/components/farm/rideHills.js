/* ====================================================================
   RIDE HILLS — mountains, hills and fields behind the road
   --------------------------------------------------------------------
   Framework-free. It is the same land all year round: the same mountains,
   crests, fields, hedges and houses, painted once in the dress of every
   season. So where the border between two seasons sweeps over it, a tree is
   in blossom on one side and green on the other.

   Heights count upwards from the road (`base`), x in the layer's own places.
   ==================================================================== */

import { bayer } from "../pixelArt.js";
import { clamp, seeded, valueNoise } from "../scene/pixelTools.js";
import {
  bar,
  blend,
  canvasOf,
  chance,
  createSheet,
  dot,
  each,
  glowing,
  ink,
  inks,
  lay,
  line,
  nightOf,
  nightfall,
  oval,
  tone,
  trace,
} from "./rideBrush.js";
import { BACKDROPS, PAINTS } from "./rideLooks.js";
import { DRESS, SNOW, broadTree, bush, dotFir, dotTree, fir } from "./rideTrees.js";

const INK = ink("#2b180e");
const LIT = glowing(["#fff3c4", "#ffd879", "#ffb04a"]);

/** Fog in between: `f` of it, in steps, so that it stays pixels. */
const hazy = (c, haze, f, x, y) => blend(c, haze, Math.floor(clamp(f, 0, 1) * 6 + bayer(x, y)) / 6);

/* ---- what grows on the fields ---- */

const CROPS = {
  tulips: [
    inks(["#ff9d8c", "#ef5350", "#c03340"]),
    inks(["#fff3a0", "#ffd93e", "#e6a22a"]),
    inks(["#ffd0e2", "#f78fbb", "#cc5c97"]),
    inks(["#ffffff", "#f6eef4", "#d6cbdd"]),
    inks(["#d9b8f7", "#a981e4", "#7c56b8"]),
    inks(["#ffc07a", "#fa8a3e", "#cc5a2c"]),
  ],
  leaf: inks(["#9bd35c", "#63ab48", "#43853f"]),
  wheat: inks(["#fff0ae", "#fbd669", "#e6b044", "#bd8333"]),
  stubble: inks(["#fae7ae", "#e7cb84", "#c9a35f", "#a07b48"]),
  plough: inks(["#d8ac7c", "#b5855a", "#906344", "#6e4b36"]),
  rape: inks(["#fff798", "#fde54c", "#ecc637", "#c49b30"]),
  lavender: inks(["#dccaf6", "#b99ce6", "#8f73ca", "#6a539f"]),
  soil: inks(["#c0905f", "#99704a", "#79563b"]),
  vines: [
    inks(["#ffd060", "#e89a36", "#b5642d"]),
    inks(["#f7935a", "#d45236", "#96332f"]),
    inks(["#d8cf5e", "#a4a043", "#747537"]),
  ],
  frost: inks(["#ffffff", "#f0f6fb", "#d9e6f2", "#bcd0e4"]),
};

/**
 * The colour of a field.
 * @param {string} kind
 * @param {number} along Across its rows.
 * @param {number} d How far below the crest.
 * @param {number} f How dark it lies there (0 … 1).
 * @param {number} size How big everything on it is.
 */
function grown(kind, x, y, along, d, f, size, meadow) {
  const wide = size * (1 + d * 0.018);
  const row = Math.floor(along / (wide * 4.4));
  const q = along / (wide * 4.4) - row;
  switch (kind) {
    case "tulips": {
      // three rows of every colour, with leaves between the rows
      const band = Math.floor(row / 3);
      if (q < 0.24) return tone(CROPS.leaf, f + (row % 3 === 0 ? 0.36 : 0.16), x, y, 0.4);
      const tones = CROPS.tulips[((band % 6) + 6) % 6];
      return tone(tones, clamp(f + (q > 0.74 ? 0.3 : 0) + (chance(x, y, 4) - 0.5) * 0.3, 0, 0.99), x, y, 0.3);
    }
    case "wheat":
      return tone(
        CROPS.wheat,
        clamp(f - 0.02 + ((x + (y >> 1)) % 4 === 0 ? 0.18 : 0) + (q < 0.12 ? 0.2 : 0), 0, 0.99),
        x,
        y,
        0.5,
      );
    case "sunflowers":
      return (x + (y >> 1) * 2) % 4 < 2 && y % 3 === 0
        ? CROPS.rape[chance(x >> 1, y) > 0.5 ? 1 : 2]
        : (x + (y >> 1) * 2) % 4 === 1 && y % 3 === 1
          ? CROPS.soil[2]
          : tone(meadow, f + 0.26, x, y, 0.4);
    case "poppies":
      return chance(x, y, 6) < 0.2 ? CROPS.tulips[0][1] : tone(meadow, f - 0.04, x, y, 0.5);
    case "lavender":
      return q < 0.34
        ? tone(meadow, f + 0.24, x, y, 0.4)
        : tone(CROPS.lavender, clamp(f + (q > 0.8 ? 0.3 : 0), 0, 0.99), x, y, 0.4);
    case "stubble":
      return tone(CROPS.stubble, clamp(f + (q < 0.3 ? 0.24 : -0.06), 0, 0.99), x, y, 0.4);
    case "plough":
      return tone(CROPS.plough, clamp(f + (q < 0.45 ? 0.26 : -0.08), 0, 0.99), x, y, 0.35);
    case "vines":
      return q < 0.4
        ? tone(CROPS.soil, f, x, y, 0.4)
        : tone(CROPS.vines[((row % 3) + 3) % 3], clamp(f + (chance(x, y) - 0.5) * 0.4, 0, 0.99), x, y, 0.3);
    case "rape":
      return tone(CROPS.rape, clamp(f + (chance(x, y, 2) - 0.5) * 0.24 + (q < 0.1 ? 0.24 : 0), 0, 0.99), x, y, 0.4);
    case "furrows":
      return tone(CROPS.frost, clamp(f + (q < 0.3 ? 0.32 : -0.06), 0, 0.99), x, y, 0.5);
    case "snow":
      return tone(CROPS.frost, clamp(f * 1.35 - 0.06, 0, 0.99), x, y, 0.7);
    case "fresh":
      return tone(meadow, clamp(f + (q < 0.3 ? 0.14 : -0.12), 0, 0.99), x, y, 0.4);
    default:
      return tone(meadow, clamp(f + (chance(x, y >> 1, 3) - 0.5) * 0.22, 0, 0.99), x, y, 0.45);
  }
}

/**
 * Rolling ground with fields side by side, from its crest down to the bottom of the sheet.
 * @returns {{borders: number[]}} Where one field meets the next one, for hedges.
 */
function* paintFields(s, { base, crest, kinds, meadow, haze, far, size, seed, first = 0 }) {
  const rnd = seeded(seed * 51);
  const noise = valueNoise(seeded(seed), 64);
  const from = s.x0 - 260;
  const width = s.w + 520;
  const field = new Uint8Array(width);
  const borders = [];
  for (let x = 0, n = 0; x < width; n++) {
    const wide = Math.round((46 + rnd() * 58) * size);
    field.fill(n, x, x + wide);
    x += wide;
    borders.push(x + from);
  }
  const bottom = s.y0 + s.h;
  for (let x = s.x0; x < s.x0 + s.w; x++) {
    if ((x - s.x0) % 20 === 19) yield;
    const top = Math.round(base - crest(x));
    const rise = (crest(x + 3) - crest(x - 3)) / 6;
    const slant = 1.5 * Math.sin(x / 150 + seed);
    for (let y = Math.max(s.y0, top); y < bottom; y++) {
      const d = y - top;
      const along = x - d * slant;
      const n = field[clamp(Math.round(along - from), 0, width - 1)];
      const f = 0.34 - rise * 0.5 + (noise(x / 24, y / 9) - 0.5) * 0.5 + d * 0.004 + (d === 0 ? -0.2 : 0);
      const c = grown(kinds[(n + first) % kinds.length], x, y, along, d, clamp(f, 0.02, 0.9), size, meadow);
      s.px[(y - s.y0) * s.w + x - s.x0] = hazy(c, haze, far, x, y);
    }
  }
  return { borders };
}

/** A wood on a hill, seen from far away: one tree-top behind the other. */
function* paintWood(s, { base, crest, deep, woods, haze, far, size, seed, bare = 0, snowy = 0 }) {
  const rnd = seeded(seed * 7);
  const noise = valueNoise(seeded(seed + 3), 64);
  const kinds = woods.map((tones) => inks(tones));
  const step = 3.1 * size;
  let n = 0;
  for (let row = 0; row * step < deep; row++) {
    for (let x = s.x0 - 6; x < s.x0 + s.w + 6; x += size * (3.6 + rnd() * 2.2)) {
      if (++n % 70 === 0) yield;
      const y = base - crest(x) + row * step + rnd() * 2;
      const at = noise(x / 34, row / 3);
      if (at < bare) continue;
      const tones = kinds[Math.floor(noise(x / 21 + 9, row / 2.4) * 0.999 * kinds.length)];
      const r = size * (2.5 + rnd() * 1.7);
      const fog = clamp(far + (row * step) / 180, 0, 1);
      if (at > 0.62) {
        dotFir(
          s,
          x,
          y + r * 1.4,
          Math.round(r * 3.4),
          tones.slice(1).map((c) => blend(c, haze, fog)),
          snowy,
        );
        continue;
      }
      each(s, x - r - 1, y - r - 1, r * 2 + 3, r * 2 + 3, (px, py) => {
        const dx = (px - x) / r;
        const dy = (py - y) / r;
        if (dx * dx + dy * dy > 1.05) return 0;
        return hazy(
          tone(tones, clamp(0.46 + dx * 0.34 + dy * 0.42 + (chance(px, py, seed) - 0.5) * 0.2, 0, 0.99), px, py, 0.3),
          haze,
          fog,
          px,
          py,
        );
      });
    }
  }
}

/** Mountains with facets and snow, their feet in the mist. */
function* paintPeaks(s, { base, rock, snow, snowline, haze, foot, high, seed }) {
  const rnd = seeded(seed);
  const noise = valueNoise(seeded(seed + 1), 64);
  const rocks = inks(rock);
  const caps = inks(snow);
  const peaks = [];
  for (let x = -120, n = 0; x < 1150; n++) {
    // two or three big ones, then a low saddle
    const big = [0.95, 0.62, 0.36, 0.78, 0.5, 0.3, 0.44][n % 7] * (0.88 + rnd() * 0.24);
    peaks.push({ x, tall: high * big, wide: high * big * (1.05 + rnd() * 0.4) + 14, n });
    x += 30 + high * big * (0.55 + rnd() * 0.3);
  }
  for (const { x: px, tall, wide, n } of peaks.sort((a, b) => b.tall - a.tall)) {
    if (px + wide < s.x0 || px - wide > s.x0 + s.w) continue;
    for (let x = Math.max(s.x0, Math.round(px - wide)); x <= Math.min(s.x0 + s.w - 1, px + wide); x++) {
      const side = Math.abs(x - px) / wide;
      const top = Math.round(
        base -
          foot -
          tall * (1 - side) ** 0.94 -
          (noise(x / 5, n) - 0.5) * tall * 0.13 * (1 - side) -
          (noise(x / 2, n + 7) - 0.5) * 2,
      );
      for (let y = top; y < base - foot; y++) {
        const d = y - (base - foot - tall);
        const ridge = px + (noise(d / 8, n * 3) - 0.5) * d * 0.7 + d * 0.1;
        const rib = noise((x + d * (x < ridge ? 0.75 : -0.75)) / 6, d / 26 + n) - 0.5;
        const f = (x < ridge ? 0.2 : 0.7) + rib * 0.56;
        const icy = d < tall * snowline * (0.62 + noise(x / 5, n + 20) * 0.95) + rib * 9;
        const c = tone(icy ? caps : rocks, clamp(f, 0, 0.99), x, y, 0.4);
        dot(s, x, y, hazy(c, haze, 0.12 + clamp(d / tall, 0, 1) ** 1.6 * 0.74, x, y));
      }
    }
    yield;
  }
}

/* ---- houses ---- */

const ROOFS = [
  inks(["#f59a6e", "#cf6144", "#96402f"]),
  inks(["#d98a5f", "#a95c44", "#743c33"]),
  inks(["#9fb3c0", "#738b9c", "#52677a"]),
];
const PLASTER = inks(["#fffaf0", "#efe0c4", "#c9b390"]);

/** A little house, `w` wide. */
function cottage(s, x, foot, w, kind, { haze, far, night, snowy }) {
  const c = (color, px, py) => (night && LIT.includes(color) ? color : hazy(color, haze, far, px, py));
  const h = Math.round(w * 0.5);
  const roof = Math.round(w * 0.46);
  const tones = snowy ? SNOW : ROOFS[kind % 3];
  bar(s, x, foot - h, w, h, (px, py) => c(PLASTER[px > x + w * 0.72 ? 1 : 0], px, py));
  for (let i = 0; i < Math.max(1, Math.round(w / 6)); i++)
    bar(s, x + 2 + i * 5, foot - h + Math.max(1, Math.round(h * 0.25)), w > 8 ? 2 : 1, w > 8 ? 3 : 2, (px, py) =>
      c(night ? LIT[1] : ROOFS[2][2], px, py),
    );
  for (let j = 0; j < roof; j++) {
    const inset = (j / roof) * w * 0.22 - 1;
    bar(s, x + inset, foot - h - j - 1, w - inset * 2, 1, (px, py) =>
      c(tones[clamp((px > x + w * 0.55 ? 1 : 0) + (j === 0 ? 1 : 0), 0, 2)], px, py),
    );
  }
}

/** A village around its church. */
function village(s, x, foot, size, look) {
  const { haze, far, night, snowy } = look;
  const c = (color, px, py) => (night && LIT.includes(color) ? color : hazy(color, haze, far, px, py));
  for (const [dx, dy, w, kind] of [
    [-22, -3, 9, 0],
    [16, -3, 10, 1],
    [-34, -1, 10, 1],
    [27, 0, 9, 0],
  ])
    cottage(s, Math.round(x + dx * size), foot + dy, Math.round(w * size), kind, look);
  const t = Math.round(7 * size);
  const tall = Math.round(19 * size);
  bar(s, x + t, foot - Math.round(9 * size), Math.round(13 * size), Math.round(9 * size), (px, py) =>
    c(PLASTER[1], px, py),
  );
  for (let j = 0; j < 6 * size; j++)
    bar(s, x + t - 1 + j * 0.3, foot - Math.round(9 * size) - j - 1, 13 * size + 2 - j * 0.9, 1, (px, py) =>
      c(snowy ? SNOW[1] : ROOFS[0][j ? 1 : 2], px, py),
    );
  bar(s, x, foot - tall, t, tall, (px, py) => c(PLASTER[px > x + t * 0.6 ? 1 : 0], px, py));
  bar(s, x + (t >> 1), foot - tall + 3, 1, 3, (px, py) => c(night ? LIT[1] : ROOFS[2][2], px, py));
  for (let j = 0; j < 12 * size; j++) {
    const half = (t / 2 + 0.6) * (1 - j / (12 * size));
    bar(s, x + t / 2 - half, foot - tall - j - 1, Math.max(1, half * 2), 1, (px, py) =>
      c((snowy ? SNOW : ROOFS[2])[px < x + t / 2 ? 0 : 2], px, py),
    );
  }
  for (const [dx, w, kind] of [
    [-13, 10, 0],
    [9, 9, 2],
    [-45, 8, 0],
    [38, 9, 1],
  ])
    cottage(s, Math.round(x + dx * size), foot + 2, Math.round(w * size), kind, look);
}

/* ---- far away ---- */

/** The top edge of the far layer, above the road. */
const FAR_TOP = (upright) => (upright ? 176 : 132);

/**
 * Mountains, woods and hills in the distance (they move at a fifth of the speed).
 * @param {{H: number, night: boolean}} home
 * @param {object} road
 * @param {string} season
 * @param {number} from Which part of the layer.
 * @param {number} to
 * @returns {Generator<void, {canvas: HTMLCanvasElement, x: number, y: number}>} x/y = where its left upper corner belongs.
 */
export function* paintFar({ night }, { base, upright }, season, from, to) {
  const look = BACKDROPS[season];
  const top = base - FAR_TOP(upright);
  const s = createSheet(to - from, base - 12 - top, from, top);
  const haze = ink(look.haze);
  const snowy = season === "winter" ? 0.8 : 0;
  yield* paintPeaks(s, { base, ...look, haze, foot: 52, high: upright ? 112 : 70, seed: 5 });
  yield* paintWood(s, {
    base,
    crest: (x) => 67 + 7 * Math.sin(x / 61 + 1) + 4 * Math.sin(x / 27 + 2),
    deep: 22,
    woods: look.woods,
    haze,
    far: 0.52,
    size: 0.9,
    seed: 11,
    snowy,
  });
  const crest = (x) => 55 + 5 * Math.sin(x / 47 + 4) + 2.5 * Math.sin(x / 19);
  const { borders } = yield* paintFields(s, {
    base,
    crest,
    kinds: look.fields,
    meadow: PAINTS[season].meadow,
    haze,
    far: 0.4,
    size: 0.62,
    seed: 4,
  });
  const woods = look.woods.map((tones) => inks(tones).map((c) => blend(c, haze, 0.34)));
  for (const [i, x] of borders.entries())
    for (let j = 0; j < 9; j++) {
      const px = x + j * 3.4 * (i % 2 ? 1 : -1) * Math.sin(x / 150 + 4) + chance(i, j) * 2;
      dotTree(s, px, base - crest(px) + 1 + j * 2.6, 1.8 + chance(i, j, 2) * 1.5, woods[(i + j) % woods.length], i + j);
    }
  yield;
  if (night) yield* darken(s, look.night.far);
  return { canvas: canvasOf(s), x: from, y: top };
}

/** Turn a sheet into night, a few rows at a time. */
function* darken(s, mood, lamps) {
  const dark = nightOf(mood);
  for (let y = 0; y < s.h; y += 8) {
    nightfall(s, () => dark, lamps, y, Math.min(s.h, y + 8));
    yield;
  }
}

/* ---- the middle ground ---- */

/** The three crests of the middle ground, from the back to the front: how high above the road. */
const CRESTS = [
  (x) => 47 + 3.5 * Math.sin(x / 71 + 1) + 2 * Math.sin(x / 31),
  (x) => 36 + 3.5 * Math.sin(x / 63 + 4) + 1.6 * Math.sin(x / 27 + 2),
  (x) => 25 + 2.4 * Math.sin(x / 57 + 2) + 1.2 * Math.sin(x / 23),
];

/**
 * Where things are in the middle ground. `middleAt(x)` = the place in the layer that is in the middle of the screen
 * together with x on the road.
 */
export function layMiddle({ W }, road) {
  const { at, base, upright } = road;
  const middleAt = (x) => W / 2 + (x - W / 2) * 0.5;
  const mid = (a, b, f) => Math.round(middleAt(at[a] + (at[b] - at[a]) * f));
  const on = (x, crest, up = 0) => ({ x, y: Math.round(base - CRESTS[crest](x)) - up });
  const mill = on(mid("summer", "autumn", 0.42), 1);
  // the frozen lake and the hut lie in the valley behind the last hill: that is where one looks while the wagon climbs
  const valley = (f) => Math.round(road.cameraAt(upright ? 9.1 : 8.7).x * 0.5 + W * f);
  const hut = on(valley(0.94), 1, -3);
  const lake = on(valley(upright ? 0.98 : 0.86), 2, 4);
  return {
    middleAt,
    village: on(Math.round(W * (upright ? 0.8 : 0.6)), 0, -1),
    /** What the sails of the windmill turn around. */
    mill: { ...mill, hub: { x: mill.x + 1, y: mill.y - 34 } },
    /** `slide` = from where to where the cow slides on it in winter (−1 … 1): the part that can be seen for long. */
    lake: { ...lake, rx: upright ? 40 : 58, ry: 7, slide: upright ? [-0.8, -0.25] : [-0.4, 0.5] },
    hut: { ...hut, chimney: { x: hut.x + 9, y: hut.y - 25 } },
    chapel: on(mid("autumn", "winter", 0.55), 0, -1),
    farm: on(mid("spring", "summer", 0.62), 1, -2),
  };
}

const RAIL = inks(["#f2f0ea", "#a89c96", "#6f625e"]);
const SLEEPER = inks(["#8d6b52", "#5f4638"]);
const GRAVEL = inks(["#d9cdba", "#bcae9b", "#998b7d"]);
const WIRE = ink("#b7b4b0");

/** The railway that has brought the guests: along the road first, then in a bend into the distance. */
function* paintRails(s, { W, base, upright }) {
  const [cx, horizon, h, depth] = [W * (upright ? 0.8 : 0.69), base - 51, 27, 105];
  const [bend, rx, rz] = [W * (upright ? 0.05 : 0.15), 130, 96];
  const gauge = 13;
  const see = (X, z) => {
    const Z = 1 + z / depth;
    return [cx + X / Z, horizon + h / Z, Z];
  };
  // the way of the rails, piece by piece: [X, z, direction]
  const way = [];
  for (let X = -W; X < bend; X += 3) way.push([X, 0, 0]);
  for (let a = 0; a < 1; a += 0.02)
    way.push([bend + rx * Math.sin((a * Math.PI) / 2), rz * (1 - Math.cos((a * Math.PI) / 2)), (a * Math.PI) / 2]);
  for (let z = rz; z < depth * 9; z += 3 + (z - rz) * 0.03) way.push([bend + rx, z, Math.PI / 2]);
  const beside = ([X, z, a], off) => see(X - Math.sin(a) * off, z + Math.cos(a) * off);
  for (const [i, p] of way.entries()) {
    if (i % 90 === 89) yield;
    // the bed
    const [ax, ay] = beside(p, -gauge * 0.95);
    const [bx, by] = beside(p, gauge * 0.95);
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(by - ay))));
    for (let j = 0; j <= n; j++) {
      const [x, y] = [Math.round(ax + ((bx - ax) * j) / n), Math.round(ay + ((by - ay) * j) / n)];
      dot(s, x, y, GRAVEL[Math.floor(chance(x, y, 3) * 3)]);
      dot(s, x + 1, y, GRAVEL[Math.floor(chance(x + 1, y, 3) * 3)]);
    }
  }
  yield;
  let last = null;
  for (const p of way) {
    const Z = see(p[0], p[1])[2];
    if (last && Math.hypot(p[0] - last[0], p[1] - last[1]) < 7 + Z * 2.4) continue;
    last = p;
    const [ax, ay] = beside(p, -gauge * 0.78);
    const [bx, by] = beside(p, gauge * 0.78);
    line(s, ax, ay, bx, by, SLEEPER[Z > 2 ? 0 : 1]);
    if (Z < 1.3) line(s, ax + 1, ay, bx + 1, by, SLEEPER[0]);
  }
  for (const side of [1, -1])
    for (let i = 1; i < way.length; i++) {
      const [ax, ay, Z] = beside(way[i - 1], side * gauge * 0.5);
      const [bx, by] = beside(way[i], side * gauge * 0.5);
      if (Z < 1.7) line(s, ax, ay + 1, bx, by + 1, RAIL[2]);
      line(s, ax, ay, bx, by, RAIL[Z < 3 ? 0 : 1]);
    }
  yield;
  // telegraph poles along it, with wires from one to the next
  const wood = inks(["#a98a72", "#765a49", "#4e3a31"]);
  let before = null;
  const list = [];
  for (let z = rz - 40; z < depth * 7; z = z * 1.32 + 22) list.push([bend + rx + 26, z]);
  for (let X = bend + rx * 0.62; X > -W; X -= 92) list.unshift([X, 20]);
  for (const [X, z] of list) {
    const [x, y, Z] = see(X, z);
    const tall = 46 / Z;
    const top = y - tall;
    if (tall > 4) {
      line(s, x, y, x, top, wood[Z > 1.6 ? 1 : 0]);
      if (Z < 1.7) line(s, x + 1, y, x + 1, top + 1, wood[2]);
      for (const down of [1, 5]) line(s, x - 3 / Z, top + down / Z, x + 4 / Z, top + down / Z, wood[1]);
    }
    if (before) {
      const n = Math.ceil(Math.abs(x - before.x)) || 1;
      for (const down of Z < 2.4 ? [0, 4] : [0])
        for (let i = 0; i <= n; i++) {
          const f = i / n;
          const wx = before.x + (x - before.x) * f;
          const wy =
            before.top +
            down / before.Z +
            (top + down / Z - before.top - down / before.Z) * f +
            Math.sin(f * Math.PI) * Math.min(6, n * 0.075);
          if ((i & 1) === 0 || Z < 1.7) dot(s, wx, wy, WIRE);
        }
    }
    before = { x, top, Z };
  }
}

const STONES = inks(["#fff8ea", "#ecdcc0", "#cbb596", "#a08a72", "#76655a"]);

/** The windmill without its sails. */
function paintMill(s, { x, y }, night, snowy) {
  const o = createSheet(40, 52, x - 19, y - 48);
  for (let j = 0; j < 32; j++) {
    const half = 9.5 - j * 0.14;
    bar(o, x - half, y - j, half * 2 + 1, 1, (px, py) => {
      const d = (px - x) / half;
      const joint =
        (j % 5 === 0 || (px + (Math.floor(j / 5) & 1) * 4 + 60) % 9 === 0) && chance(px >> 1, py, 2) > 0.35 ? 0.14 : 0;
      return tone(STONES, clamp(0.34 + d * 0.38 + joint, 0, 0.99), px, py, 0.4);
    });
  }
  bar(o, x - 11, y - 14, 23, 2, (px, py) => inks(["#c98f50", "#7f4d26"])[py - y + 14]);
  for (let i = -10; i <= 11; i += 3) bar(o, x + i, y - 17, 1, 3, ink("#a9713c"));
  bar(o, x - 11, y - 18, 23, 1, ink("#c98f50"));
  bar(o, x - 2, y - 8, 5, 9, ink("#7f4d26"));
  bar(o, x - 1, y - 7, 3, 8, ink("#53301a"));
  for (const [dx, dy] of [
    [-4, 24],
    [4, 20],
  ])
    bar(o, x + dx, y - dy, 2, 3, night ? LIT[1] : ink("#6f8fa2"));
  for (let j = 0; j < 9; j++) {
    const half = 8 - j * 0.86;
    bar(
      o,
      x - half,
      y - 32 - j,
      half * 2 + 1,
      1,
      (px) => (snowy && j > 2 ? SNOW : ROOFS[1])[clamp(Math.floor(((px - x) / half + 1) * 1.4), 0, 2)],
    );
  }
  bar(o, x - 1, y - 42, 2, 2, ink("#f2b63c"));
  trace(o, (c) => blend(c, INK, 0.62));
  lay(s, o, o.x0, o.y0);
}

/**
 * The sails of the windmill: pictures of a quarter turn, after which it looks the same again.
 * @returns {Array<{canvas: HTMLCanvasElement, x: number, y: number}>} x/y = from the hub to the picture's corner.
 */
export function paintSails(night, dark) {
  const WOOD = inks(["#c98f50", "#8a5a33"]);
  const CLOTH = inks(["#fff8e6", "#eddcb8", "#cdb58c"]);
  return Array.from({ length: 10 }, (_, n) => {
    const o = createSheet(47, 47, -23, -23);
    for (let arm = 0; arm < 4; arm++) {
      const a = ((arm + n / 10) * Math.PI) / 2;
      const [dx, dy] = [Math.cos(a), Math.sin(a)];
      for (let d = 5; d < 20; d += 0.5)
        for (let q = 0; q < 5; q += 0.5) {
          const rung = Math.round(d) % 5 === 0 || q > 4;
          dot(o, dx * d - dy * q, dy * d + dx * q, rung ? WOOD[0] : CLOTH[dy > 0.3 ? 2 : dx > 0 ? 0 : 1]);
        }
      line(o, 0, 0, dx * 21, dy * 21, WOOD[1]);
    }
    oval(o, 0, 0, 2.4, 2.4, WOOD[1]);
    dot(o, 0, 0, ink("#f2b63c"));
    trace(o, blend(WOOD[1], INK, 0.55));
    if (night) for (let i = 0; i < o.px.length; i++) if (o.px[i]) o.px[i] = dark(o.px[i]);
    return { canvas: canvasOf(o), x: -23, y: -23 };
  });
}

/** A farm between fields. */
function paintFarm(s, { x, y }, look) {
  cottage(s, x - 4, y, 20, 1, look);
  cottage(s, x + 20, y + 2, 13, 0, look);
  bar(s, x + 36, y - 13, 6, 15, (px, py) =>
    hazy(inks(["#e6eef0", "#aebfc6", "#7f939d"])[clamp((px - x - 36) >> 1, 0, 2)], look.haze, look.far, px, py),
  );
  for (let j = 0; j < 4; j++)
    bar(s, x + 36 + j * 0.7, y - 14 - j, 6 - j * 1.4, 1, (px, py) => hazy(ink("#8ea3ac"), look.haze, look.far, px, py));
}

const ICE = inks(["#f0fbff", "#b6def0", "#83bfdf", "#5899c6"]);
const POND = inks(["#e2fbfa", "#96d8e4", "#57aecb", "#3780a8"]);

/** A lake; in winter it is frozen, and somebody has drawn circles on it. */
function paintLake(s, { x, y, rx, ry }, frozen, rim) {
  oval(s, x, y + 1, rx + 2, ry + 1.4, (px, py) => rim[(px + py) % 3 === 0 ? 1 : 2]);
  oval(s, x, y, rx, ry, (px, py, dx, dy) => {
    if (dy < -0.62) return rim[3];
    const f = 0.42 + dy * 0.24 - dx * 0.16 + (chance(px >> 3, py, 4) - 0.5) * 0.4;
    return tone(frozen ? ICE : POND, clamp(f, 0, 0.99), px, py, 0.5);
  });
  if (frozen)
    for (const [cx, cy, r] of [
      [-0.3, 0.1, 9],
      [-0.12, 0.3, 7],
      [0.34, 0.16, 11],
    ])
      for (let a = 0; a < 40; a++)
        dot(s, x + cx * rx + Math.cos(a / 6.4) * r, y + cy * ry + Math.sin(a / 6.4) * r * 0.24, ICE[a % 5 ? 0 : 3]);
}

/** Logs under a thick roof of snow, and a light in the window. */
function paintHut(s, { x, y }, night) {
  const o = createSheet(52, 42, x - 22, y - 36);
  const LOG = inks(["#c98f5c", "#a06a42", "#774a30", "#523226"]);
  bar(
    o,
    x - 13,
    y - 13,
    28,
    14,
    (px, py) => LOG[clamp(((y - py) % 3 === 0 ? 2 : (y - py) % 3 === 1 ? 1 : 0) + (px > x + 7 ? 1 : 0), 0, 3)],
  );
  bar(o, x - 2, y - 9, 6, 10, LOG[3]);
  bar(o, x - 1, y - 8, 4, 9, LOG[2]);
  for (const at of [-10, 7]) {
    bar(o, x + at, y - 10, 6, 6, LOG[3]);
    bar(o, x + at + 1, y - 9, 4, 4, night ? LIT[0] : LIT[1]);
    bar(o, x + at + 3, y - 9, 1, 4, LOG[2]);
  }
  bar(o, x + 7, y - 25, 5, 8, (px) => STONES[px < x + 9 ? 2 : 3]);
  for (let j = 0; j < 12; j++) {
    const half = 19 - j * 1.35;
    bar(
      o,
      x + 1 - half,
      y - 13 - j,
      half * 2,
      1,
      (px, py) => SNOW[clamp((j < 2 ? 2 : 0) + (px > x + 6 ? 1 : 0) + (chance(px >> 1, py, 3) > 0.86 ? 1 : 0), 0, 3)],
    );
  }
  bar(o, x + 6, y - 26, 7, 2, SNOW[0]);
  trace(o, (c) => blend(c, ink("#33405a"), 0.55));
  lay(s, o, o.x0, o.y0);
}

/**
 * Fields and hedges between the road and the hills (they move at half the speed), in the dress of a season.
 * @param {{W: number, H: number, night: boolean}} home
 * @param {object} road
 * @param {object} middle From `layMiddle`.
 * @param {string} season
 * @param {number} from
 * @param {number} to
 */
export function* paintMiddle(home, road, middle, season, from, to) {
  const { night, W } = home;
  const { base, upright } = road;
  const look = BACKDROPS[season];
  const top = base - 104;
  const snowy = season === "winter";
  // behind the edge at the end of the road one can look down on it
  const s = createSheet(to - from, base + 34 + (snowy ? road.dip : 0) - top, from, top);
  const haze = ink(look.haze);
  const meadow = PAINTS[season].meadow;
  const lamps = [];
  const lit = (x, y, r = 12) => night && lamps.push({ x, y, r, power: 0.7 });
  const dress = {
    spring: [DRESS.fresh, DRESS.cherry, DRESS.first, DRESS.plum],
    summer: [DRESS.summer, DRESS.linden, DRESS.summer],
    autumn: [DRESS.gold, DRESS.red, DRESS.orange, DRESS.turning],
    winter: [DRESS.last],
  }[season];

  for (const [i, crest] of CRESTS.entries()) {
    const far = [0.3, 0.16, 0.05][i];
    const how = { haze, far, night, snowy };
    if (i === 0) {
      village(s, middle.village.x, middle.village.y, 1, how);
      lit(middle.village.x + 6, middle.village.y - 4, 26);
      yield;
      village(s, middle.chapel.x, middle.chapel.y, 0.8, how);
      lit(middle.chapel.x + 6, middle.chapel.y - 4, 22);
      yield;
    }
    // trees on the crest, some behind it, some in front
    const woods = look.woods.map((tones) => inks(tones).map((c) => blend(c, haze, far)));
    const rnd = seeded(31 + i);
    const grove = valueNoise(seeded(60 + i), 64);
    const list = [];
    for (let x = -40; x < 1500; x += (4 + rnd() * 9) * (1 + i * 0.7)) {
      const size = rnd();
      const kind = rnd();
      if (x < from - 24 || x > to + 24) continue;
      // they stand together; where a village or the mill is, there are none
      const free =
        [middle.village, middle.chapel].every((p) => i !== 0 || Math.abs(x - p.x) > 48) &&
        (i < 1 || (Math.abs(x - middle.mill.x) > 26 && Math.abs(x - middle.hut.x) > 28)) &&
        (i !== 1 || Math.abs(x - middle.farm.x - 14) > 34);
      if (free && grove(x / 27, 3) > 0.46) list.push([x, size, kind]);
    }
    for (const [j, [x, size, kind]] of list.entries()) {
      const foot = base - crest(x) + 2;
      if (i === 2) {
        // these are close enough for leaves
        const tall = 26 + size * 14;
        if (snowy || kind > 0.86)
          fir(s, x, foot + 2, { tall: tall * 0.95, wide: tall * 0.5, seed: j, snow: () => (snowy ? 0.95 : 0) });
        else
          yield* broadTree(s, x, foot + 2, {
            tall,
            wide: tall * (0.8 + kind * 0.2),
            seed: j,
            wear: () => dress[Math.floor(kind * 7) % dress.length],
          });
        if (j % 2) yield;
      } else if (kind > (snowy ? 0.25 : 0.78))
        dotFir(
          s,
          x,
          foot,
          Math.round((12 + size * 8) * (1 + i * 0.35)),
          woods[woods.length - 1].slice(1),
          snowy ? 0.9 : 0,
        );
      else dotTree(s, x, foot, (3.4 + size * 2.6) * (1 + i * 0.4), woods[Math.floor(kind * 5) % woods.length], j);
    }
    yield;
    if (i === 1) {
      paintMill(s, middle.mill, night, snowy);
      lit(middle.mill.x, middle.mill.y - 18, 20);
      yield;
      paintFarm(s, middle.farm, how);
      lit(middle.farm.x + 8, middle.farm.y - 4, 22);
      if (snowy) {
        paintHut(s, middle.hut, night);
        lit(middle.hut.x - 7, middle.hut.y - 2, 24);
        lit(middle.hut.x + 9, middle.hut.y - 2, 24);
      }
    }
    const kinds = season === "spring" && i === 2 ? ["grass", "tulips", "fresh", "tulips"] : look.fields;
    yield* paintFields(s, {
      base,
      crest,
      kinds,
      meadow,
      haze,
      far,
      size: [0.75, 1, 1.35][i],
      seed: 14 + i * 5,
      first: [2, 0, season === "spring" ? 2 : 1][i],
    });
  }

  if (season === "spring") yield* paintRails(s, { W, base, upright });
  yield;
  paintLake(s, middle.lake, snowy, meadow);
  yield;
  // bushes along the lower edge, half hidden by the road's meadow
  const rnd = seeded(8);
  for (let x = from - 10; x < to + 10; x += 30 + rnd() * 62) {
    const kind = Math.floor(rnd() * dress.length);
    if (season === "spring" && x < W * 0.98) continue;
    if (Math.abs(x - middle.lake.x) < middle.lake.rx + 6) continue;
    yield;
    if (snowy) {
      // little firs, half buried
      for (let i = 0; i < 1 + rnd() * 3; i++) {
        const tall = 17 + rnd() * 13;
        fir(s, x + i * 11, base - 12, { tall, wide: tall * 0.62, seed: Math.round(x) + i, snow: () => 0.95 });
      }
      continue;
    }
    // a piece of hedge: a few bushes that have grown into each other
    for (let i = 0; i < 2 + rnd() * 4; i++)
      bush(s, x + i * 5 + rnd() * 3, base - 15, 4.5 + rnd() * 3.5, 4 + rnd() * 5, () => dress[kind], Math.round(x) + i);
  }
  yield;
  if (night) yield* darken(s, look.night.middle, lamps);
  return { canvas: canvasOf(s), x: from, y: top };
}
