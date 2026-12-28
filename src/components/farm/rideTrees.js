/* ====================================================================
   RIDE TREES — what grows along the road through the year
   --------------------------------------------------------------------
   Framework-free. Trees are painted straight onto a sheet (rideBrush.js),
   each one a bit different. A crown is made of bunches of leaves, and every
   leaf asks for itself what it has to wear (`wear(x, y)`): that is how a tree
   on the border between two seasons is half in blossom and half green.
   ==================================================================== */

import { TAU, clamp, seeded } from "../scene/pixelTools.js";
import {
  blend,
  chance,
  createSheet,
  dot,
  each,
  ink,
  inks,
  lay,
  limb,
  line,
  oval,
  peek,
  tone,
  trace,
} from "./rideBrush.js";

/* ---- materials ---- */

const BARK = inks(["#cfa277", "#a6794f", "#7d5838", "#5a3c29", "#3c271d"]);
const OLD_BARK = inks(["#b98d68", "#8f6749", "#6b4a37", "#4c342b", "#33231f"]);
const BARE_BARK = inks(["#ab978a", "#83705f", "#614f47", "#463938", "#32292d"]);
const BIRCH_BARK = inks(["#ffffff", "#f4f1e6", "#d9d5cb", "#b3afae", "#857f86"]);
const BIRCH_MARK = inks(["#6a5a55", "#3b3032"]);
export const SNOW = inks(["#ffffff", "#eff6fb", "#d3e2f0", "#b2c9e0", "#8fabc9"]);

/**
 * What a crown wears.
 * @typedef {object} Dress
 * @property {number[]} tones Its leaves, light → dark (ImageData integers).
 * @property {Array<[number, number]>} [bits] Single leaves of another colour, and how many of them there are.
 * @property {number} [thin] How many leaves are missing (0 … 1).
 */

const dress = (tones, bits = [], thin = 0) => ({
  tones: inks(tones),
  bits: bits.map(([c, part]) => [ink(c), part]),
  thin,
});

/** @type {Record<string, Dress>} */
export const DRESS = {
  cherry: dress(
    ["#fffafc", "#ffe4ed", "#fcc4d8", "#f09ebe", "#cc749f", "#8d4f7b"],
    [
      ["#fff6c4", 0.04],
      ["#a4d158", 0.07],
    ],
  ),
  plum: dress(
    ["#ffffff", "#fbf6f4", "#ece4ea", "#cfc4d6", "#a197b6", "#6f6688"],
    [
      ["#ffe9a0", 0.05],
      ["#b7d968", 0.09],
    ],
  ),
  first: dress(["#f4fbac", "#d6ee7c", "#abd75b", "#7bb74a", "#549042", "#3a6b3c"], [["#fff7c2", 0.05]], 0.3),
  fresh: dress(["#eefa98", "#c2e763", "#8dcb4c", "#5aa843", "#37843f", "#236039"]),
  summer: dress(["#def078", "#a5d84d", "#68b43f", "#3e903c", "#276f3a", "#195136"]),
  linden: dress(["#eef08a", "#c3da55", "#8bb845", "#5a923f", "#3a703a", "#265338"], [["#fff3a0", 0.06]]),
  turning: dress(["#fff08a", "#e8d850", "#b9bd45", "#84963e", "#5b7138", "#3f5233"], [["#f2a23a", 0.16]]),
  gold: dress(["#fff3a2", "#ffd552", "#f2a834", "#ca7a2b", "#91502a", "#603528"], [["#e2653a", 0.08]]),
  orange: dress(["#ffdc8c", "#ffa94a", "#ec7832", "#c04f2b", "#873630", "#57282f"], [["#ffd552", 0.1]]),
  red: dress(["#ffba86", "#f47a50", "#d6473b", "#a22f38", "#702437", "#491b2d"], [["#ffa94a", 0.1]]),
  last: dress(["#f7c987", "#d9935a", "#ab6644", "#7f463b", "#593238", "#3e2530"], [], 0.55),
  bare: dress(["#8f6749"], [], 1),
};

/* ---- leaves ---- */

/** Little bunches of leaves: [x, y, how much darker]. */
const BUNCHES = [
  [
    [0, 0, 0],
    [1, 0, 0],
    [-1, 1, 1],
    [0, 1, 1],
  ],
  [
    [0, 0, 0],
    [-1, 0, 0],
    [0, 1, 1],
    [1, 1, 1],
    [1, 0, 0],
  ],
  [
    [0, 0, 0],
    [1, 0, 0],
    [1, 1, 1],
    [2, 1, 1],
  ],
  [
    [0, -1, 0],
    [0, 0, 0],
    [1, 0, 1],
    [-1, 0, 0],
  ],
  [
    [0, 0, 0],
    [1, 1, 1],
    [0, 1, 1],
  ],
];

/**
 * A bunch of leaves as big as half a tree, or a bush.
 * @param {object} s The sheet.
 * @param {number} cx Its middle.
 * @param {number} cy
 * @param {number} rx Half its size.
 * @param {number} ry
 * @param {(x: number, y: number) => Dress} wear
 * @param {object} [how]
 * @param {number} [how.seed]
 * @param {(x: number, y: number) => number} [how.dark] How much darker it is there (0 = as it is).
 * @param {number} [how.foot] From where on (−1 … 1) it is cut off flat, for whatever stands on the ground.
 */
export function leaves(s, cx, cy, rx, ry, wear, { seed = 1, dark, foot = 1 } = {}) {
  const rnd = seeded(seed * 977 + 5);
  const spots = [];
  const gap = 2.15;
  for (let y = -ry; y <= ry * foot; y += gap)
    for (let x = -rx; x <= rx; x += gap * 1.15) {
      const px = x + (rnd() - 0.5) * gap * 1.25;
      const py = y + (rnd() - 0.5) * gap * 1.25;
      const a = Math.atan2(py / ry, px / rx);
      const ragged =
        0.93 + 0.07 * Math.sin(a * 5 + seed) + 0.06 * Math.sin(a * 11 + seed * 2) + (rnd() < 0.12 ? 0.09 : 0);
      if (Math.hypot(px / rx, py / ry) < ragged) spots.push([px, py]);
    }
  spots.sort((a, b) => b[1] - a[1]); // the upper ones hang over the lower ones
  // inside it is dark, and nobody can look through
  each(s, cx - rx, cy - ry, rx * 2 + 1, ry * (1 + foot) + 1, (x, y) => {
    const dx = (x - cx) / rx;
    const dy = (y - cy) / ry;
    const d = Math.hypot(dx, dy);
    if (d > 0.8 + (chance(x >> 1, y >> 1, seed) - 0.5) * 0.24) return 0;
    const { tones, thin } = wear(x, y);
    if (thin && chance(x >> 1, y >> 1, seed + 3) < thin * 1.5) return 0;
    return tones[clamp(Math.floor((0.66 + dx * 0.14 + dy * 0.2) * tones.length), 0, tones.length - 1)];
  });
  for (const [px, py] of spots) {
    const x = cx + px;
    const y = cy + py;
    const { tones, bits, thin } = wear(x, y);
    if (thin && rnd() < thin) continue;
    const dx = px / rx;
    const dy = py / ry;
    const up = Math.sqrt(Math.max(0, 1 - dx * dx - dy * dy));
    const facing = -dx * 0.58 - dy * 0.68 + up * 0.36;
    const f = 0.47 - facing * 0.5 + (dark ? dark(x, y) : 0) + (rnd() - 0.5) * 0.17;
    const level = clamp(Math.floor(f * tones.length), 0, tones.length - 1);
    let own = 0;
    let left = rnd();
    for (const [c, part] of bits) if (!own && (left -= part) < 0 && level < 4) own = c;
    for (const [ox, oy, darker] of BUNCHES[Math.floor(rnd() * BUNCHES.length)])
      dot(s, x + ox, y + oy, own && !darker ? own : tones[Math.min(tones.length - 1, level + darker)]);
  }
}

/** A trunk with roots and furrows in its bark, `r` = half as thick as it is at its foot. */
function trunk(s, x, foot, r, high, lean, bark, seed) {
  const top = foot - high;
  limb(s, x - r * 0.4, foot - r * 0.9, r * 0.6, x - r * 2, foot + 0.4, 0.9, bark);
  limb(s, x + r * 0.4, foot - r * 0.9, r * 0.6, x + r * 2.1, foot + 0.4, 0.9, bark);
  limb(s, x, foot - r * 0.4, r * 1.12, x + lean * 0.5, foot - high * 0.5, r * 0.84, bark);
  limb(s, x + lean * 0.5, foot - high * 0.5, r * 0.84, x + lean, top, r * 0.7, bark);
  for (let i = 0; i < high * 0.5; i++) {
    const px = x + (chance(i, seed, 1) - 0.42) * r * 1.6;
    const py = foot - chance(i, seed, 2) * high;
    const at = px + lean * ((foot - py) / high);
    for (let j = 0; j < 2 + chance(i, seed, 3) * 4; j++)
      if (peek(s, at, py - j)) dot(s, at, py - j, bark[px < x - r * 0.2 ? 2 : 4]);
  }
}

/** Where the bunches of a round crown hang: [x, y (−1 … 1), size, how far in front]. */
const CROWN = [
  [0.02, 0.1, 0.62, 0],
  [-0.52, 0.12, 0.42, 0],
  [0.54, 0.12, 0.42, 0],
  [0.06, -0.5, 0.48, 0],
  [-0.68, 0.3, 0.32, 1],
  [0.7, 0.32, 0.31, 1],
  [-0.34, -0.42, 0.4, 1],
  [0.4, -0.4, 0.38, 1],
  [0.03, -0.72, 0.3, 1],
  [-0.42, 0.42, 0.36, 2],
  [0.36, 0.44, 0.37, 2],
  [-0.04, -0.06, 0.42, 2],
  [-0.05, 0.56, 0.32, 2],
];

/**
 * A broad tree with a round crown, a few bunches of leaves at a time.
 * @param {object} s
 * @param {number} x Where its trunk stands.
 * @param {number} foot
 * @param {object} how `tall` and `wide` in art pixels, `seed`, `lean` = how far its head is beside its foot,
 *   `wear(x, y)` = the dress of a leaf, `stem` = how much of its height is trunk.
 */
export function* broadTree(s, x, foot, { tall, wide, seed = 1, lean = 0, wear, stem = 0.29, old = false }) {
  const bark = old ? OLD_BARK : BARK;
  const rx = wide / 2;
  const ry = (tall * (1 - stem * 0.82)) / 2;
  const cx = x + lean;
  const cy = foot - tall + ry;
  const r = Math.max(1.6, tall * 0.04);
  const fork = tall * (stem + 0.08);
  const bunches = CROWN.map(([bx, by, size, near], i) => [
    cx + (bx + (chance(i, seed) - 0.5) * 0.18) * rx,
    cy + (by + (chance(i, seed, 7) - 0.5) * 0.14) * ry,
    size * (0.92 + chance(i, seed, 9) * 0.2),
    near,
    i,
  ]);
  const crown = (near) => {
    for (const [bx, by, size, own, i] of bunches)
      if (own === near)
        leaves(s, bx, by, size * rx * 1.02, size * ry * 0.98, wear, {
          seed: seed * 31 + i,
          // the whole crown is a ball, too
          dark: (px, py) => ((px - cx) / rx) * 0.11 + ((py - cy) / ry) * 0.15 + 0.12 - near * 0.085,
        });
  };
  crown(0);
  yield;
  trunk(s, x, foot, r, fork, lean * 0.6, bark, seed);
  const [fx, fy] = [x + lean * 0.6, foot - fork];
  for (const [bx, by, , near, i] of bunches)
    if (near !== 1 && i > 0) limb(s, fx, fy + 2, r * 0.6, fx + (bx - fx) * 0.7, fy + (by - fy) * 0.7, 0.7, bark);
  crown(1);
  yield;
  crown(2);
}

/** A birch: a white trunk, and thin twigs that hang down with the first leaves on them. */
export function birch(s, x, foot, { tall, seed = 1, lean = 0, wear }) {
  const rnd = seeded(seed * 71 + 3);
  const r = Math.max(1.3, tall * 0.024);
  const top = foot - tall * 0.93;
  const at = (f) => x + lean * f + Math.sin(f * 3.4 + seed) * tall * 0.012;
  const twigs = [];
  for (let i = 0; i < 17; i++) {
    const f = 0.32 + (i / 17) * 0.66;
    const side = i % 2 ? 1 : -1;
    const long = tall * (0.27 - Math.abs(f - 0.52) * 0.3) * (0.75 + rnd() * 0.5);
    const x0 = at(f);
    const y0 = foot - tall * 0.93 * f;
    const x1 = x0 + side * long * 0.62;
    const y1 = y0 - long * 0.62;
    twigs.push([x0, y0, x1, y1, long]);
  }
  const hang = (from, to) => {
    for (const [x0, y0, x1, y1, long] of twigs.slice(from, to)) {
      line(s, x0, y0, x1, y1, BIRCH_BARK[3]);
      if (long > 9) line(s, x0, y0 + 1, x0 + (x1 - x0) * 0.4, y0 + 1 + (y1 - y0) * 0.4, BIRCH_BARK[4]);
      // from the bough the twigs hang down, with leaves like coins on a string
      const n = Math.max(3, Math.round(long / 2.1));
      for (let j = 0; j <= n; j++) {
        const f = j / n;
        let px = x0 + (x1 - x0) * (0.3 + f * 0.82);
        let py = y0 + (y1 - y0) * (0.3 + f * 0.82) - 1;
        const down = long * (0.35 + rnd() * 0.55);
        for (let k = 0; k < down; k += 1) {
          px += Math.sign(x1 - x0) * 0.13;
          py += 1;
          const { tones, thin } = wear(px, py);
          if (rnd() < 0.2 + thin) continue;
          const shade = clamp((px - x) / (tall * 0.5) + 0.36 + (k / down) * 0.3 + (rnd() - 0.5) * 0.35, 0, 0.99);
          const c = tones[Math.floor(shade * (tones.length - 1))];
          dot(s, px, py, c);
          if (rnd() < 0.42) dot(s, px + (rnd() < 0.5 ? 1 : -1), py, c);
        }
      }
    }
  };
  hang(0, 9);
  for (let y = top; y <= foot; y++) {
    const f = (foot - y) / (foot - top);
    const half = r * (1.1 - f * 0.72) + (f < 0.05 ? (0.05 - f) * 18 : 0);
    const cx = at(f);
    for (let d = -Math.round(half); d <= Math.round(half); d++) {
      const shade = clamp(0.3 + (d / (half + 0.6)) * 0.42, 0, 0.99);
      dot(s, cx + d, y, f < 0.07 && chance(d, y, seed) < 0.6 ? BIRCH_MARK[0] : tone(BIRCH_BARK, shade, cx + d, y));
    }
    if (rnd() < 0.2 && f < 0.85) {
      const long = 1 + Math.round(rnd() * half * 1.4);
      const side = rnd() < 0.5 ? -half : half - long + 1;
      for (let d = 0; d < long; d++) dot(s, cx + side + d, y, BIRCH_MARK[f < 0.4 || rnd() < 0.5 ? 1 : 0]);
    }
  }
  hang(9, 17);
}

/** A bush or a piece of hedge that stands on the ground. */
export function bush(s, x, foot, rx, ry, wear, seed = 1) {
  leaves(s, x, foot - ry * 0.55, rx, ry, wear, { seed, foot: 0.62, dark: (_, y) => 0.05 + ((y - foot) / ry) * 0.12 });
}

/* ---- firs ---- */

const NEEDLES = inks(["#8fbf9c", "#5c9a7c", "#3b7a66", "#285d54", "#1b4343", "#143236"]);

/**
 * A fir, with as much snow on its boughs as `snow(x, y)` says (0 … 1).
 */
export function fir(s, x, foot, { tall, wide, seed = 1, snow = () => 0, tones = NEEDLES }) {
  bar3(s, x, foot, Math.max(2, Math.round(tall * 0.045)), Math.round(tall * 0.1));
  const n = Math.max(4, Math.round(tall / 9));
  const from = foot - tall * 0.05;
  const step = (tall * 0.95) / (n + 0.75);
  for (let i = 0; i < n; i++) {
    const f = i / n; // 0 = the lowest boughs
    const half = (wide / 2) * (1 - f) ** 0.86 * (0.93 + chance(i, seed) * 0.16) + 1.2;
    const low = from - i * step;
    const high = step * 2.05;
    const shift = (chance(i, seed, 4) - 0.5) * 1.6;
    for (let k = Math.ceil(-half); k <= half; k++) {
      const px = Math.round(x + k + shift);
      const d = Math.abs(k) / half;
      // the boughs hang down a little, and end in tips
      const tip = chance(px >> 1, i, seed) * 2.6 + (((px + i) & 3) === 0 ? 1.6 : 0);
      const bottom = Math.round(low + d * d * step * 0.42 - tip * (0.5 + d * 0.5));
      const top = Math.round(low - high * (1 - d ** 0.9));
      const heap = snow(px, low) * (1.2 + (1 - d) * step * 0.72 + chance(px >> 2, i, seed + 2) * 2.4);
      for (let py = top; py <= bottom; py++) {
        const g = (py - top) / Math.max(1, bottom - top);
        if (py - top < heap && bottom - py > 0) {
          dot(s, px, py, tone(SNOW, 0.1 + (k / half) * 0.26 + g * 0.42, px, py, 0.5));
          continue;
        }
        const strand = chance(px, py >> 1, seed + i) * 0.22 - 0.11;
        dot(s, px, py, tone(tones, 0.42 + (k / half) * 0.28 + g * 0.26 - 0.08 + strand, px, py, 0.4));
      }
    }
  }
  if (snow(x, foot - tall) > 0.3) dot(s, x, foot - tall - 1, SNOW[0]);
}
const bar3 = (s, x, foot, w, h) =>
  each(s, x - w / 2, foot - h, w, h + 1, (px) => BARK[clamp(Math.round(((px - x) / w + 0.5) * 3) + 1, 1, 4)]);

/** A small tree far away: a ragged ball of three tones on a dash of a trunk. */
export function dotTree(s, x, foot, r, tones, seed = 1, high = 1.05) {
  const cy = foot - r * high - 1;
  line(s, x, foot, x, foot - r, tones[tones.length - 1]);
  each(s, x - r - 1, cy - r * high - 1, r * 2 + 3, r * high * 2 + 3, (px, py) => {
    const dx = (px - x) / r;
    const dy = (py - cy) / (r * high);
    const own = chance(px >> 1, py, seed) * 0.3;
    if (dx * dx + dy * dy > 0.92 + own * 0.6 - 0.1) return 0;
    return tones[clamp(Math.floor((0.45 + dx * 0.32 + dy * 0.42 + own - 0.12) * tones.length), 0, tones.length - 1)];
  });
}

/** A fir far away. */
export function dotFir(s, x, foot, tall, tones, snowy = 0) {
  [x, foot] = [Math.round(x), Math.round(foot)];
  for (let j = 0; j < tall; j++) {
    const y = foot - j;
    const half = Math.max(0, ((tall - j) / tall) * tall * 0.26 * (0.72 + ((j % 4) / 3) * 0.4));
    for (let k = -Math.round(half); k <= Math.round(half); k++) {
      const f = 0.5 + (k / (half + 0.5)) * 0.38 + (chance(x + k, y) - 0.5) * 0.24;
      const white = snowy && (j + Math.abs(k)) % 4 >= 2 && k < half * 0.6 && chance(x + k, y >> 1, 3) < snowy;
      dot(s, x + k, y, white ? SNOW[k > 0 ? 2 : 1] : tones[clamp(Math.floor(f * tones.length), 0, tones.length - 1)]);
    }
  }
}

/* ---- without leaves ---- */

/**
 * A bough and everything that grows out of it, as a list of short pieces {x0, y0, r0, x1, y1, r1}. Every bough has a
 * part of the sky to itself (`wide` = that angle) and shares it out among its branches: so they fan out and hardly ever
 * cross, or a crown would be nothing but scribble.
 */
function grow(pieces, x, y, a, wide, long, r, depth, rnd) {
  const n = depth > 0 ? 5 : 3;
  const bend = (rnd() - 0.5) * 0.8;
  const first = rnd() < 0.5 ? 1 : -1;
  for (let i = 0; i < n; i++) {
    const [x0, y0] = [x, y];
    x += (Math.cos(a) * long) / n;
    y += (Math.sin(a) * long) / n;
    pieces.push({ x0, y0, r0: r * (1 - (i / n) * 0.35), x1: x, y1: y, r1: r * (1 - ((i + 1) / n) * 0.35), depth });
    a += bend / n + (-Math.PI / 2 - a) * 0.05;
    // short shoots on both sides, on the way
    if (depth > 0 && (i === 1 || i === 3))
      grow(
        pieces,
        x,
        y,
        a + (i === 1 ? first : -first) * (0.62 + rnd() * 0.3),
        wide * 0.6,
        long * (0.4 + rnd() * 0.16),
        r * 0.42,
        depth - 2,
        rnd,
      );
  }
  if (depth <= 0) return;
  for (const side of [-1, 1])
    grow(
      pieces,
      x,
      y,
      a + side * wide * (0.42 + rnd() * 0.22),
      wide * 0.7,
      long * (0.64 + rnd() * 0.16),
      r * 0.62,
      depth - 1,
      rnd,
    );
}

/**
 * A tree without leaves. `snow` = how deep it lies on the boughs (0 = none), `wear` = the dress its last leaves come from.
 */
export function bareTree(s, x, foot, { tall, seed = 1, snow = 1.6, lean = 0, wear }) {
  const own = createSheet(tall * 1.5, tall * 1.2, x - tall * 0.75, foot - tall * 1.15);
  const rnd = seeded(seed * 17 + 1);
  const r = tall * 0.042;
  const pieces = [];
  // boughs leave the trunk one after the other, the lowest ones lie flat; its top forks
  const flip = seed % 2 ? 1 : -1;
  for (const [up, side, off, long, thick] of [
    [0.3, 1, 1.12, 0.2, 0.5],
    [0.35, -1, 1.02, 0.22, 0.52],
    [0.43, 1, 0.68, 0.2, 0.46],
    [0.48, -1, 0.56, 0.19, 0.44],
    [0.54, 1, 0.2, 0.18, 0.42],
    [0.54, -1, 0.16, 0.17, 0.42],
  ])
    grow(
      pieces,
      x + lean * (up / 0.36),
      foot - tall * up,
      -Math.PI / 2 + side * flip * (off + (rnd() - 0.5) * 0.14),
      0.66,
      tall * long,
      r * thick,
      2,
      rnd,
    );
  // twigs first, so that the big boughs lie in front of them
  pieces.sort((a, b) => a.depth - b.depth);
  for (const { x0, y0, r0, x1, y1, r1 } of pieces) limb(own, x0, y0, r0, x1, y1, r1, BARE_BARK, 0.3);
  limb(own, x + lean * 0.9, foot - tall * 0.34, r * 0.72, x + lean * 1.5, foot - tall * 0.55, r * 0.42, BARE_BARK, 0.3);
  trunk(own, x, foot, r, tall * 0.36, lean, BARE_BARK, seed);
  // snow lies along every bough that isn't too steep
  for (const { x0, y0, r0, x1, y1, depth } of pieces) {
    const long = Math.hypot(x1 - x0, y1 - y0);
    const flat = Math.abs(x1 - x0) / long;
    const deep = Math.min(depth > 0 ? 3 : 1, Math.round(snow * flat * (depth > 1 ? 1.1 : 0.9) - 0.25));
    for (let i = 0; i <= long; i++) {
      const [px, py] = [x0 + ((x1 - x0) * i) / long, y0 + ((y1 - y0) * i) / long - Math.max(0, r0 - 0.4)];
      for (let j = 0; j < deep; j++) dot(own, px, py - 1 - j, SNOW[j === deep - 1 ? 0 : x1 > x0 ? 2 : 1]);
    }
  }
  if (wear)
    for (const [i, { x1, y1, depth }] of pieces.entries())
      if (depth <= 0 && chance(i, seed, 6) < 0.2) {
        const { tones } = wear(x1, y1);
        const c = tones[Math.floor(chance(i, seed, 7) * 3.2)];
        dot(own, x1, y1 + 1, c);
        dot(own, x1 + 1, y1 + 1, c);
        dot(own, x1, y1 + 2, tones[3]);
      }
  lay(s, own, own.x0, own.y0);
}

/* ---- things made of leaves and wood ---- */

const RAIL = inks(["#efcf9f", "#cda06b", "#a3764a", "#785236", "#4f3425"]);

/**
 * A fence of posts and two rails, a bit crooked, from x0 to x1.
 * @param {(x: number) => number} foot The row its posts stand on.
 * @param {(x: number) => number} [snow] How much of it is snowed in (0 … 1).
 */
export function fence(s, x0, x1, foot, snow = () => 0, seed = 1) {
  const o = createSheet(x1 - x0 + 8, 60, x0 - 4, Math.min(foot(x0), foot(x1)) - 22);
  const gap = 15;
  const tilt = (i, n) => Math.round((chance(i, seed, n) - 0.5) * 2.6);
  for (let x = x0, i = 0; x + gap <= x1; x += gap, i++)
    for (const [up, n] of [
      [5, 1],
      [10, 2],
    ])
      for (let k = 0; k <= gap; k++) {
        const y = Math.round(foot(x + k) - up + tilt(i, n) + ((tilt(i + 1, n + 4) - tilt(i, n)) * k) / gap);
        dot(o, x + k, y - 1, RAIL[chance((x + k) >> 2, up) > 0.8 ? 2 : 1]);
        dot(o, x + k, y, RAIL[3]);
      }
  for (let x = x0, i = 0; x <= x1; x += gap, i++) {
    const high = 14 + tilt(i, 9);
    for (let j = 0; j <= high; j++)
      for (let k = 0; k < 3; k++) dot(o, x + k - 1, foot(x) - j, RAIL[j === high ? 0 : [1, 2, 4][k]]);
  }
  trace(o, (c) => blend(c, ink("#2b180e"), 0.72));
  for (let x = x0 - 2; x <= x1 + 2; x++) {
    const deep = snow(x);
    if (deep <= 0) continue;
    for (let y = o.y0 + 1; y < o.y0 + o.h; y++)
      if (peek(o, x, y) && !peek(o, x, y - 1)) {
        dot(o, x, y, SNOW[2]);
        for (let j = 1; j <= Math.round(deep * 2.2); j++) dot(o, x, y - j, SNOW[j > 1 ? 0 : 1]);
        y += 2;
      }
  }
  lay(s, o, o.x0, o.y0);
}

/** Grass blades that stand together. */
export function tuft(s, x, foot, high, tones, seed = 1, n = 5) {
  for (let i = 0; i < n; i++) {
    const a = (i - (n - 1) / 2) * 0.3 + (chance(i, seed) - 0.5) * 0.3;
    const long = high * (0.6 + chance(i, seed, 2) * 0.5);
    for (let j = 0; j <= long; j++) {
      const f = j / long;
      dot(
        s,
        x + (i - (n - 1) / 2) * 0.9 + Math.sin(a) * j * (0.5 + f * 0.7),
        foot - j,
        tones[clamp(Math.floor((1 - f) * tones.length * 0.9 + (a > 0 ? 0.6 : 0)), 0, tones.length - 1)],
      );
    }
  }
}

/** A stone, lit from the upper left. */
export function boulder(s, x, foot, rx, ry, tones, seed = 1) {
  oval(s, x, foot - ry * 0.62, rx, ry, (px, py, dx, dy) =>
    py > foot
      ? 0
      : tone(tones, 0.42 + dx * 0.34 + dy * 0.4 + (chance(px >> 1, py >> 1, seed) - 0.5) * 0.2, px, py, 0.4),
  );
}

/** A hanging or standing garland of round leaves along a line (ivy, creepers). */
export function creeper(s, points, wear, seed = 1) {
  for (let i = 0; i + 1 < points.length; i++) {
    const [ax, ay] = points[i];
    const [bx, by] = points[i + 1];
    const n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / 2.4));
    for (let j = 0; j < n; j++) {
      const f = j / n;
      const x = ax + (bx - ax) * f;
      const y = ay + (by - ay) * f;
      leaves(s, x, y, 2.4 + chance(i, j, seed) * 1.6, 2 + chance(i, j, seed + 1) * 1.4, wear, {
        seed: seed + i * 13 + j,
      });
    }
  }
}

const PETALS = inks(["#fff17a", "#ffdf40", "#f7b92c", "#d68a22"]);
const SEEDS = inks(["#a8672f", "#7a4522", "#54301a", "#3a2013"]);
const STALK = inks(["#b8df62", "#7fbf48", "#4e973d", "#2f7035", "#1f5230"]);
/**
 * A sunflower, taller than a wagon, its face turned to us. In a wall of them, the petals of one would cut pieces out of
 * the next one's face; so its parts are painted one by one.
 * @returns {{stalk: (s: object) => void, petals: (s: object) => void, face: (s: object) => void}}
 */
export function sunflower(x, foot, tall, seed = 1) {
  const lean = (chance(seed, 1) - 0.5) * 6;
  const at = (f) => x + lean * f + Math.sin(f * 2.4 + seed) * 1.2;
  const r = clamp(tall * 0.115, 4.5, 8) * (0.92 + chance(seed, 5) * 0.2);
  const cx = at(1);
  const cy = foot - tall + r * 0.5;
  return {
    stalk(s) {
      for (let y = 0; y < tall - 4; y++) {
        const px = at(y / tall);
        dot(s, px, foot - y, STALK[1]);
        dot(s, px + 1, foot - y, STALK[3]);
      }
      const n = Math.round(tall / 9);
      for (let i = 0; i < n; i++) {
        const f = 0.12 + i * (0.72 / n);
        const long = tall * (0.21 - f * 0.1) * (0.85 + chance(i, seed, 3) * 0.3);
        bigLeaf(s, at(f), foot - tall * f, (i + seed) % 2 ? 1 : -1, long, tall * 0.08, seed + i);
      }
    },
    petals(s) {
      const n = 13;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + seed;
        const long = r * (1.62 + chance(i, seed, 6) * 0.22);
        for (let d = r * 0.7; d < long; d += 0.5) {
          const wide = Math.max(0, (1 - (d - r * 0.7) / (long - r * 0.7)) * r * 0.36);
          for (let q = -wide; q <= wide + 0.01; q += 0.6) {
            const px = cx + Math.cos(a) * d - Math.sin(a) * q;
            const py = cy + Math.sin(a) * d * 0.96 + Math.cos(a) * q;
            const f =
              0.36 +
              ((px - cx) / long) * 0.24 +
              ((py - cy) / long) * 0.34 +
              (1 - (d - r * 0.6) / long) * 0.22 +
              (i % 2) * 0.12;
            dot(s, px, py, PETALS[clamp(Math.floor(f * PETALS.length), 0, PETALS.length - 1)]);
          }
        }
      }
    },
    face(s) {
      // the short petals around it, in the shade of the long ones
      oval(s, cx, cy, r, r * 0.97, (px, py, dx, dy) => PETALS[dx + dy < -0.2 ? 2 : 3]);
      oval(s, cx, cy, r * 0.82, r * 0.8, (px, py, dx, dy) => {
        const ring = Math.hypot(dx, dy);
        const grain = ((px + py) & 1) * 0.16;
        return SEEDS[
          clamp(Math.floor((0.2 + dx * 0.2 + dy * 0.26 + (ring < 0.45 ? 0.34 : 0.06) + grain) * SEEDS.length), 0, 3)
        ];
      });
    },
  };
}

/** A broad leaf with a rib, from its stalk to one side. */
export function bigLeaf(s, x, y, side, long, drop, seed = 1, tones = STALK) {
  const n = Math.max(3, Math.round(long));
  for (let i = 0; i <= n; i++) {
    const f = i / n;
    const px = x + side * i;
    const mid = y - Math.sin(f * Math.PI * 0.75) * long * 0.32 + f * f * drop;
    const half = Math.sin(Math.min(1, f * 1.05 + 0.08) * Math.PI) ** 0.8 * long * 0.24;
    for (let q = -Math.round(half); q <= Math.round(half); q++) {
      const shade = q < 0 ? (side < 0 ? 0 : 1) : q === 0 ? 2 : side < 0 ? 2 : 3;
      dot(s, px, mid + q, tones[clamp(shade + (chance(i, q, seed) < 0.12 ? 1 : 0), 0, tones.length - 1)]);
    }
  }
}

/** A shadow-shaped patch of ground under something: darkens what is there already. */
export function shade(s, x, y, rx, ry, darker) {
  each(s, x - rx, y - ry, rx * 2 + 1, ry * 2 + 1, (px, py, before) => {
    const d = ((px - x) / rx) ** 2 + ((py - y) / ry) ** 2;
    return before && d < 1 - (chance(px >> 1, py, 5) - 0.5) * 0.3 ? darker(before) : 0;
  });
}
