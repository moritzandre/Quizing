/* ====================================================================
   RIDE SPRING — cherry trees, lambs and a brook
   --------------------------------------------------------------------
   Framework-free. The first piece of the road behind the station. What a
   season puts beside the road is a list of things (rideAlong.js says what a
   thing is), painted from the back to the front.
   ==================================================================== */

import { clamp } from "../scene/pixelTools.js";
import {
  bar,
  blend,
  chance,
  createSheet,
  dot,
  each,
  grid,
  ink,
  inks,
  lay,
  line,
  put,
  tone,
  trace,
} from "./rideBrush.js";
import { plant, prop } from "./rideProps.js";
import { boulder, broadTree, fence, shade, tuft } from "./rideTrees.js";

const INK = ink("#2b180e");
const WATER = inks(["#e6fbfb", "#a6dfe8", "#62b8d4", "#3a8bb4", "#2a6a93"]);
const PLANK = inks(["#f3d6a4", "#d8ad73", "#b58450", "#8b5e39", "#623f28"]);
const STONE = inks(["#ece5d6", "#c9c1b0", "#9d9587", "#716a63", "#4d4846"]);
const REED = inks(["#d6ee7c", "#93c653", "#569a45", "#33703c"]);

/** How far to the left and to the right of its middle the bridge goes. */
const BRIDGE = 23;

/**
 * The brook that runs under the road, from the meadow behind it to the lower edge of the picture.
 * @param {(x: number) => number} line The row the wheels stand on at x.
 */
function paintBrook(s, { x: middle }, line, bottom) {
  const from = Math.round(line(middle)) - 24;
  for (let y = Math.max(s.y0, from); y < bottom; y++) {
    const d = y - from;
    const cx = middle + 9 - d * 0.32 + 3.4 * Math.sin(d / 9);
    const half = Math.min(25, 5.5 + d * 0.27);
    each(s, cx - half - 3, y, half * 2 + 7, 1, (x) => {
      const own = (x - cx) / (half + (chance(x >> 1, y >> 1, 4) - 0.5) * 1.6);
      // the bank is in the shade on the left, and wet
      if (Math.abs(own) > 1)
        return Math.abs(x - cx) < half + 2.4 ? (own < 0 ? STONE[3] : STONE[chance(x, y) > 0.6 ? 1 : 2]) : 0;
      const wave = Math.sin(y * 1.1 + Math.sin(x / 5) * 1.6 + x * 0.08);
      const f =
        0.5 - own * 0.16 + (own < -0.72 ? 0.24 : 0) - (wave > 0.72 ? 0.3 : 0) + (chance(x >> 2, y, 3) - 0.5) * 0.2;
      return tone(WATER, clamp(f, 0, 0.99), x, y, 0.4);
    });
  }
  for (const [dx, d, r] of [
    [-3, 9, 2.6],
    [8, 45, 4],
    [-14, 58, 5],
  ])
    if (from + d < bottom - 2) boulder(s, middle + 9 - d * 0.32 + dx, from + d, r, r * 0.7, STONE, r);
}

/** The deck of the bridge, its far railing, and the arch in front. */
function paintBridge(s, { x: middle }, line) {
  for (let x = middle - BRIDGE; x <= middle + BRIDGE; x++) {
    const at = Math.round(line(x));
    const k = (((x - middle) % 5) + 5) % 5;
    bar(s, x, at - 8, 1, 16, (px, y) => {
      if (k === 0) return PLANK[4];
      const f =
        0.3 +
        (chance((x - middle - k) / 5, 3) - 0.5) * 0.34 +
        (y === at - 8 ? 0.3 : 0) +
        (chance(px, y >> 1) > 0.9 ? 0.2 : 0);
      return tone(PLANK, clamp(f, 0, 0.9), px, y, 0.3);
    });
    // the side of it: a beam, and the arch below
    bar(s, x, at + 8, 1, 2, (_, y) => PLANK[y === at + 8 ? 1 : 3]);
    const d = Math.abs(x - middle + 1) / (BRIDGE - 5);
    const arch = d < 1 ? Math.round((1 - Math.sqrt(1 - d * d)) * 7) : 9;
    bar(s, x, at + 10, 1, arch, (px, y) => STONE[((px + ((y >> 1) & 1) * 2) % 5 === 0 ? 3 : 1) + (x > middle ? 1 : 0)]);
    if (d < 1) bar(s, x, at + 10 + arch, 1, 2, INK);
  }
  const rail = createSheet(BRIDGE * 2 + 6, 28, middle - BRIDGE - 3, line(middle) - 26);
  for (let x = middle - BRIDGE; x <= middle + BRIDGE; x++) {
    const at = Math.round(line(x)) - 8;
    dot(rail, x, at - 10, PLANK[0]);
    dot(rail, x, at - 9, PLANK[2]);
    dot(rail, x, at - 5, PLANK[2]);
  }
  for (const dx of [-BRIDGE, -8, 7, BRIDGE - 1]) {
    const at = Math.round(line(middle + dx)) - 8;
    bar(rail, middle + dx, at - 12, 2, 13, (x) => PLANK[x === middle + dx ? 1 : 3]);
  }
  trace(rail, (c) => blend(c, INK, 0.7));
  lay(s, rail, rail.x0, rail.y0);
}

/** The railing between us and whoever is on the bridge: a picture of its own, because it has to be in front of them. */
export function railing(line, middle) {
  const top = Math.round(Math.min(line(middle), line(middle - BRIDGE), line(middle + BRIDGE))) - 6;
  const s = createSheet(BRIDGE * 2 + 6, 22, middle - BRIDGE - 3, top);
  for (let x = middle - BRIDGE; x <= middle + BRIDGE; x++) {
    const at = Math.round(line(x)) + 9;
    dot(s, x, at - 9, PLANK[0]);
    dot(s, x, at - 8, PLANK[1]);
    dot(s, x, at - 7, PLANK[3]);
    dot(s, x, at - 4, PLANK[2]);
  }
  for (const dx of [-BRIDGE, -8, 7, BRIDGE - 1]) {
    const at = Math.round(line(middle + dx)) + 9;
    bar(s, middle + dx, at - 11, 2, 13, (x) => PLANK[x === middle + dx ? 0 : 2]);
  }
  trace(s, (c) => blend(c, INK, 0.7));
  return s;
}

/** Reeds and yellow irises on the bank. */
export function paintReeds(s, x, foot, seed, tones = REED, blossom = "#ffd84a") {
  tuft(s, x, foot, 13, tones, seed, 7);
  for (let i = 0; i < 3; i++) {
    const px = Math.round(x - 4 + i * 4 + chance(i, seed) * 2);
    const high = 11 + Math.round(chance(i, seed, 2) * 5);
    line(s, px, foot, px, foot - high, tones[2]);
    if (blossom) grid(s, ["y.y", "yyy", ".o."], px - 1, foot - high - 2, { y: blossom, o: "#d98a2c" });
    else bar(s, px, foot - high - 3, 1, 5, ink("#7a4a2c"));
  }
}

/** Petals that lie under a tree. */
function paintPetals(s, x, foot, half, seed) {
  const pinks = inks(["#fff4f8", "#fccadb", "#f3a6c4"]);
  for (let i = 0; i < half * 2.6; i++) {
    const a = chance(i, seed) * 6.28;
    const r = Math.sqrt(chance(i, seed, 2));
    const [px, py] = [Math.round(x + Math.cos(a) * r * half), Math.round(foot + 3 + Math.sin(a) * r * 9)];
    each(s, px, py, 1 + (i % 3 === 0 ? 1 : 0), 1, (_x, _y, before) => (before ? pinks[i % 3] : 0));
  }
}

/**
 * Flowers of the library as they grow: a few together, some higher than the others, with grass between them.
 * @param {string[]} kinds Names of THINGS.
 */
export function clump(s, x, foot, kinds, n, seed) {
  for (let i = 0; i < n; i++) {
    const px = Math.round(x + (i - (n - 1) / 2) * 7 + (chance(i, seed) - 0.5) * 4);
    const up = Math.round(chance(i, seed, 2) * 5);
    put(s, prop(i % 2 ? "tuft1" : "tuft0"), px + 4, foot + 1);
    put(s, prop(kinds[Math.floor(chance(i, seed, 3) * kinds.length)]), px, foot - up);
  }
}

/**
 * What stands beside the road in spring.
 * @param {object} home
 * @param {object} land From rideAlong.js: `road`, `line(x)`, `year`, `dressed`, `bottom`.
 */
export function laySpring({ W, u }, { road, line, dressed, bottom }) {
  const { at, brook, upright } = road;
  const things = [];
  const big = clamp(u / 270, 0.9, 1.2);

  // the first tree looks into the picture of the station already
  const first = Math.max(at.spring + 27, W + 13);
  const crowns = [];
  for (let x = first, i = 0; x < at.summer + 26; x += 53 * big, i++) {
    const own = Math.abs(x - brook.x) < 27 ? brook.x + (x < brook.x ? -29 : 29) : x;
    const tall = Math.round((94 + (i % 2) * 9) * big);
    const wide = Math.round((70 + ((i * 5) % 3) * 4) * big);
    const wear = dressed({ early: "first", spring: i % 4 === 2 ? "plum" : "cherry", summer: "fresh" });
    const d = i % 2 ? -16 : -13;
    crowns.push({ x: own, y: line(own) + d - tall * 0.62, r: wide / 2 });
    things.push({
      x: own,
      half: wide / 2 + 8,
      d,
      *paint(s, px, foot) {
        shade(s, px + 7, foot + 1, 24, 3, (c) => blend(c, ink("#2c5a38"), 0.42));
        paintPetals(s, px, foot, wide * 0.55, i + 3);
        yield* broadTree(s, px, foot, {
          tall,
          wide,
          seed: i + 21,
          lean: (i % 2 ? -1 : 1) * 3,
          wear,
          old: true,
          stem: 0.33,
        });
      },
    });
  }

  things.push(
    { x: brook.x, half: 34, d: -19, paint: (s) => paintBrook(s, brook, line, bottom) },
    { x: brook.x, half: 28, d: -18.5, paint: (s) => paintBridge(s, brook, line) },
    { x: brook.x + 24, half: 12, d: -9, paint: (s, x, foot) => paintReeds(s, x, foot, 3) },
    { x: brook.x - 20, half: 12, d: -12, paint: (s, x, foot) => paintReeds(s, x, foot, 5) },
  );
  // a fence behind the trees
  const [f0, f1] = [brook.x + 32, at.summer + (upright ? 6 : 30)];
  things.push({
    x: (f0 + f1) / 2,
    half: (f1 - f0) / 2 + 6,
    d: -18,
    paint: (s) => fence(s, f0, f1, (x) => line(x) - 17),
  });

  // tulips and daisies along the lower edge
  if (upright)
    for (const [f, d] of [
      [0.14, 40],
      [0.86, 34],
    ])
      things.push({
        x: Math.round(at.spring + (at.summer - at.spring) * f),
        half: 30,
        d,
        paint(s, x, foot) {
          for (let row = 0; row < 3; row++)
            for (let i = -2; i <= 2; i++)
              put(s, i % 2 ? plant("tulip", 4) : prop("tulip"), x + i * 9 + row * 4, foot + row * 7);
        },
      });

  /** Where the lambs jump: `x` = their middle, `y` = the row under their feet. */
  const lambs = (
    upright
      ? [
          [brook.x - 34, 46],
          [brook.x - 48, 60],
          [brook.x + 42, 52],
        ]
      : [
          [brook.x - 40, -11],
          [brook.x + 44, -12],
          [brook.x + 62, -10],
        ]
  ).map(([x, d], i) => ({ x, y: Math.round(line(x)) + d, seed: i }));
  return { things, lambs, crowns };
}
