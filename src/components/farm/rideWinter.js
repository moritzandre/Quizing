/* ====================================================================
   RIDE WINTER — firs, a snowman, and the hill the road jumps off
   --------------------------------------------------------------------
   Framework-free. The last piece of the road: uphill through deep snow, past
   a sign that says what is going to happen, up to an edge of snow with
   nothing behind it. Things for rideAlong.js.
   ==================================================================== */

import { clamp, seeded, valueNoise } from "../scene/pixelTools.js";
import {
  bar,
  blend,
  chance,
  createSheet,
  dot,
  each,
  glowing,
  grid,
  ink,
  inks,
  lay,
  limb,
  line as stroke,
  peek,
  put,
  tone,
  trace,
} from "./rideBrush.js";
import { beast, prop } from "./rideProps.js";
import { SNOW, bareTree, boulder, fence, fir, shade } from "./rideTrees.js";

const COLD = ink("#2c3c58");
const DRIFT = inks(["#ffffff", "#f3f8fd", "#dfebf6", "#c3d7ea", "#a0bcd8", "#7c9cc2"]);
const ROCK = inks(["#d3dfec", "#adbfd6", "#879dbd", "#677ea3", "#4f658b", "#3f5276"]);
const WOOD = inks(["#cf9d68", "#a2754a", "#774f33", "#523425"]);
const STRAW = inks(["#ffe9a0", "#f2c65a", "#cf9636", "#96652a"]);
const RED = inks(["#ff8a6e", "#e2483c", "#a92c34"]);
const EARTH = inks(["#bd8e60", "#956842", "#6d4a30", "#4c3324"]);
const COAL = ink("#33302f");
const IRON = inks(["#5a5f6e", "#2f3340"]);
const LIT = glowing(["#fff8d8", "#ffd77a", "#ff9d3c"]);
/** Ice with a candle in it, from the middle outwards. */
const GLOW = glowing(["#fff3c4", "#ffcf7e", "#f3a566", "#b98a90"]);

/** A snowman in a summer hat. */
function paintSnowman(s, x, foot) {
  const o = createSheet(52, 60, x - 24, foot - 56);
  // twigs for arms, one of them waves
  for (const [ax, ay, bx, by] of [
    [-6, 26, -15, 34],
    [-15, 34, -18, 40],
    [-15, 34, -20, 34],
    [7, 25, 17, 22],
    [17, 22, 21, 24],
    [17, 22, 20, 18],
  ])
    stroke(o, x + ax, foot - ay, x + bx, foot - by, WOOD[2]);
  limb(o, x, foot - 9, 11.5, x, foot - 9, 11.5, DRIFT);
  limb(o, x, foot - 25, 8.4, x, foot - 25, 8.4, DRIFT);
  limb(o, x, foot - 37, 6.4, x, foot - 37, 6.4, DRIFT);
  // a scarf, its end in the wind
  bar(o, x - 6, foot - 33, 13, 3, (px, py) => RED[px > x + 3 ? 2 : py === foot - 33 ? 0 : 1]);
  for (let i = 0; i < 9; i++)
    bar(o, x - 6 - i, foot - 32 - Math.round(Math.sin(i / 2.6) * 1.6), 1, 3, RED[i % 3 === 2 ? 0 : 1]);
  // a face of coal, and the carrot
  for (const [dx, up] of [
    [-1, 39],
    [3, 39],
    [-2, 35],
    [0, 34],
    [2, 34],
    [4, 35],
  ])
    dot(o, x + dx, foot - up, COAL);
  for (const up of [28, 24, 20]) bar(o, x + 1, foot - up, 2, 2, COAL);
  for (let i = 0; i < 8; i++)
    bar(o, x + 2 + i, foot - 37 + (i >> 2), 1, i < 3 ? 2 : 1, ink(i % 3 === 1 ? "#ffb14e" : "#f0812c"));
  // the hat has stayed here since summer
  for (let i = -9; i <= 9; i++)
    bar(o, x + i, foot - 42 - (Math.abs(i) > 7 ? 1 : 0), 1, 2, STRAW[clamp(1 + Math.round(i / 7), 0, 3)]);
  bar(o, x - 5, foot - 47, 11, 5, (px, py) =>
    py === foot - 43 ? RED[1] : STRAW[clamp(1 + Math.round((px - x) / 5), 0, 3)],
  );
  bar(o, x - 4, foot - 48, 9, 1, STRAW[0]);
  grid(o, [".w.", "wyw", ".w."], x - 5, foot - 46, { w: "#ffffff", y: "#ffd23e" });
  trace(o, (c) => blend(c, COLD, 0.6));
  lay(s, o, o.x0, o.y0);
}

/** What the sign shows: the road ends, the tractor doesn't. */
const LEAP = [
  "..........kkk....",
  "........k.k.k....",
  "......kkkkkkkk...",
  ".....kkkkkkkkkk..",
  "...k.k..kkkk..k..",
  "..k..k..k.kk..k..",
  ".k....kk....kk...",
  ".................",
  "kkkkk............",
  "kkkkkk...........",
  "kkkkkk...........",
  ".kkkkk...........",
];

/** A tall sign on a post, so that it can be seen over the wagon; a lantern hangs on it. */
function paintSign(s, x, foot, night) {
  const o = createSheet(44, 88, x - 21, foot - 84);
  bar(o, x - 1, foot - 56, 4, 57, (px) => WOOD[clamp(px - x + 1, 0, 3)]);
  const [cx, cy, r] = [x + 1, foot - 60, 18];
  each(o, cx - r - 1, cy - r - 1, r * 2 + 3, r * 2 + 3, (px, py) => {
    const d = Math.abs(px - cx) + Math.abs(py - cy);
    if (d > r) return 0;
    return d > r - 2 ? RED[px + py > cx + cy ? 2 : 1] : ink(px + py > cx + cy + 8 ? "#f3b83a" : "#ffd84e");
  });
  grid(o, LEAP, cx - 8, cy - 6, { k: "#3a2a1e" });
  bar(o, x - 11, foot - 40, 10, 1, IRON[0]);
  stroke(o, x - 2, foot - 33, x - 7, foot - 39, IRON[1]);
  trace(o, (c) => blend(c, COLD, 0.66));
  // snow on its upper edges
  for (let i = -r; i <= r; i++) {
    const top = cy - r + Math.abs(i) - 1;
    const deep = i < 3 ? 3 - (Math.abs(i) > 13 ? 1 : 0) : 2;
    for (let j = 0; j < deep; j++) dot(o, cx + i, top - j, SNOW[j === deep - 1 ? 0 : 1]);
  }
  lay(s, o, o.x0, o.y0);
  if (night) bar(s, x - 12, foot - 34, 3, 4, (px, py) => LIT[py === foot - 34 ? 1 : 0]);
  put(s, prop("lanternHanging"), x - 11, foot - 28);
}

const HARE = [
  "..w...w....",
  "..wp..wp...",
  "..wp..wp...",
  "..wpw.wp...",
  "...wwwww...",
  "..wwwwwww..",
  "..wkwwwkw..",
  "..wwwnwww..",
  "...wwwwgg..",
  "..wwwwwwgg.",
  ".wwwwwwwwg.",
  ".wwwwwwwwgg",
];
const DIGITS = {
  0: ["###", "#.#", "#.#", "#.#", "###"],
  1: [".#.", "##.", ".#.", ".#.", "###"],
  8: ["###", "#.#", "###", "#.#", "###"],
  9: ["###", "#.#", "###", "..#", "###"],
};

/** Three snow hares who say how good the jump was. By night, candles in blocks of ice stand beside them. */
function paintJury(s, x, foot, night) {
  const o = createSheet(76, 50, x - 38, foot - 46);
  for (const [i, marks] of ["9", "10", "8"].entries()) {
    const hx = x + (i - 1) * 21;
    const up = 9 + (i === 1 ? 3 : 0);
    // they hold their cards up
    stroke(o, hx + 7, foot - up - 5, hx + 7, foot - up - 20, WOOD[1]);
    const wide = marks.length * 4 + 5;
    bar(o, hx + 7 - (wide >> 1), foot - up - 28, wide, 10, (px, py) => (py === foot - up - 19 ? SNOW[3] : SNOW[0]));
    [...marks].forEach((digit, k) =>
      grid(o, DIGITS[digit], hx + 7 - (wide >> 1) + 3 + k * 4, foot - up - 26, {
        "#": marks === "10" ? "#d8402f" : "#3a3f52",
      }),
    );
    grid(o, HARE, hx - 7, foot - up - 11, { w: "#ffffff", p: "#ffb9c2", k: "#3a2f3a", n: "#e8808e", g: "#cbd9ea" });
  }
  // the wall they sit behind, made of blocks of snow
  bar(o, x - 32, foot - 10, 65, 11, (px, py) => {
    const row = Math.floor((py - foot + 10) / 5);
    const k = (px - x + 64 + (row & 1) * 6) % 12;
    return k === 0 || (py - foot + 10) % 5 === 4 ? DRIFT[4] : DRIFT[(py - foot + 10) % 5 === 0 ? 0 : k > 8 ? 2 : 1];
  });
  trace(o, (c) => blend(c, COLD, 0.62));
  lay(s, o, o.x0, o.y0);
  if (night)
    for (const side of [-1, 1])
      bar(s, x + side * ICE_AT - 3, foot - 8, 7, 9, (px, py) => {
        const d = Math.hypot(px - x - side * ICE_AT, (py - foot + 3.4) * 0.8);
        return (px === x + side * ICE_AT - 3 || px === x + side * ICE_AT + 3) && py === foot - 8
          ? 0
          : GLOW[clamp(Math.floor(d), 0, 3)];
      });
}
/** How far from the middle of the wall the blocks of ice stand. */
const ICE_AT = 38;

/** A torch in the snow; its flame flickers, so it is drawn in every frame (rideLife.js). */
function paintTorch(s, x, foot) {
  bar(s, x, foot - 15, 2, 16, (px) => WOOD[px === x ? 1 : 3]);
  bar(s, x - 1, foot - 17, 4, 3, (px, py) => IRON[px > x || py === foot - 15 ? 1 : 0]);
}

/** A little flag on a stick, as at a ski jump. */
function paintPennant(s, x, foot, color) {
  const o = createSheet(16, 26, x - 3, foot - 23);
  bar(o, x, foot - 20, 1, 21, WOOD[1]);
  for (let i = 0; i < 9; i++) bar(o, x + 1 + i, foot - 20 + (i >> 1), 1, 8 - (i >> 1) * 2, color[i % 4 > 1 ? 1 : 0]);
  trace(o, (c) => blend(c, COLD, 0.6));
  lay(s, o, o.x0, o.y0);
}

/** Snow blown together, with a twig or a stone that looks out of it. */
function paintHeap(s, x, foot, wide, seed) {
  const high = wide * 0.34;
  if (seed % 3 === 0) boulder(s, x + wide * 0.24, foot - high * 0.6, 5, 5, ROCK, seed);
  each(s, x - wide / 2, foot - high - 1, wide + 1, high + 4, (px, py) => {
    const d = ((px - x) / wide) * 2;
    const top = foot - high * Math.max(0, 1 - Math.abs(d) ** 2.1) * (0.9 + 0.14 * Math.sin(px / 5 + seed));
    if (Math.abs(d) >= 1 || py < top) return 0;
    const f = 0.06 + (d + 1) * 0.16 + ((py - top) / (high + 3)) * 0.42;
    return tone(DRIFT, clamp(f, 0, 0.8), px, py, 0.6);
  });
  if (seed % 3 === 1)
    for (const [dx, long] of [
      [-2, 9],
      [1, 12],
      [4, 7],
    ])
      stroke(s, x + dx, foot - high * 0.8, x + dx * 1.8, foot - high * 0.8 - long, WOOD[2]);
}

/** A mole who wants to know what is going on up there, in a heap of fresh earth. */
function paintMole(s, x, foot) {
  each(s, x - 15, foot - 10, 31, 14, (px, py) => {
    const d = (px - x) / 15;
    if (Math.abs(d) >= 1) return 0;
    const top = foot - 8 * (1 - d * d) ** 0.8 - (chance(px >> 1, 5) - 0.5) * 2;
    if (py < top || py > foot + 2.4 * Math.sqrt(1 - d * d)) return 0;
    const f = 0.16 + d * 0.26 + (py - top) / 16 + (chance(px >> 1, py >> 1, 3) - 0.5) * 0.5;
    return EARTH[clamp(Math.floor(f * 4), 0, 3)];
  });
  for (const [dx, dy] of [
    [-18, 1],
    [-16, -2],
    [17, 0],
    [19, 2],
    [14, 3],
  ])
    bar(s, x + dx, foot + dy, 2, 1, EARTH[1]);
  put(s, beast("mole", "look", 0), x, foot - 2);
}

/** Tracks of a hare across the slope. */
function paintTracks(s, x0, x1, at) {
  for (let x = x0, i = 0; x < x1; x += 9, i++) {
    const y = at(x) + Math.round(Math.sin(i / 2.2) * 3);
    for (const [dx, dy] of [
      [0, 0],
      [2, 1],
      [5, -1],
      [5, 1],
    ])
      if (peek(s, x + dx, y + dy)) dot(s, x + dx, y + dy, DRIFT[4]);
  }
}

/** The edge: snow that hangs over, and below it the wall of rock and ice, in the shade. */
function* paintCliff(s, lip, line) {
  const noise = valueNoise(seeded(29), 32);
  const top = line(lip);
  const bottom = s.y0 + s.h;
  // where the slope we look at breaks off, and how far the wall behind that edge can be seen
  const edge = (d) => lip - 5 - d * 0.16 + (noise(d / 8, 9) - 0.5) * 9 + (noise(d / 2.5, 4) - 0.5) * 3;
  const reach = (d) => edge(d) + 6 + Math.min(1, d / 26) * 15 + d * 0.2 + (noise(d / 6, 2) - 0.5) * 9;
  const slab = (x, d) => Math.floor(noise((x - d * 0.4) / 6, (d + x * 0.5) / 10) * 6);
  for (let y = top + 5; y < bottom; y++) {
    const d = y - top;
    if (d % 10 === 9) yield;
    const from = edge(d);
    const to = reach(d);
    for (let x = Math.round(from); x <= to; x++) {
      const f = (x - from) / (to - from);
      // slabs that lean to the right, with snow where they give it a place to lie
      const shelf = noise(x / 11 + 7, (d - x * 0.3) / 4.5);
      if (shelf > 0.7) {
        dot(s, x, y, DRIFT[shelf > 0.78 ? (f < 0.4 ? 1 : 2) : 4]);
        continue;
      }
      // each slab has a bright edge towards the light and a dark one behind it
      const own = slab(x, d);
      const step = own - slab(x - 1, d - 1);
      const deep =
        0.24 + f * 0.34 + (own - 2.5) * 0.1 + (step < 0 ? -0.24 : step > 0 ? 0.26 : 0) + (f < 0.1 ? -0.2 : 0);
      dot(s, x, y, tone(ROCK, clamp(deep, 0, 0.99), x, y, 0.2));
    }
  }
  // the last snow of the road reaches out over nothing
  for (let x = lip - 16; x <= lip + 13; x++) {
    const out = (x - lip + 16) / 29;
    const upper = x <= lip ? line(x) : top + Math.round(((x - lip) / 13) ** 2 * 5);
    const lower =
      top +
      6 +
      Math.round(Math.sqrt(Math.max(0, 1 - ((x - lip + 3) / 16) ** 2)) * 7 * (1 - out * 0.3) + noise(x / 3, 3) * 2);
    for (let y = x > lip - 3 ? upper : top + 7; y <= lower; y++)
      dot(s, x, y, tone(DRIFT, clamp(0.02 + ((y - upper) / 15) * 0.86, 0, 0.99), x, y, 0.5));
    if (x > lip - 9 && x < lip + 11 && x % 3 === 0)
      bar(s, x, lower + 1, 1, 2 + Math.round(chance(x, 5) * 7), (_, y) => DRIFT[y > lower + 3 ? 2 : 1]);
  }
}

/** What stands beside the road in winter. */
export function layWinter({ u, night }, { road, year, line, dressed }) {
  const { at, upright } = road;
  const span = at.lip - at.winter;
  const place = (f) => Math.round(at.winter + span * f);
  const big = clamp(u / 270, 0.9, 1.2);
  const things = [];
  const snow = (x) => clamp(year.part("winter", x) * 1.35 - 0.12, 0, 1);

  things.push({ x: at.lip, half: 70, d: 0, z: -200, paint: (s) => paintCliff(s, at.lip, line) });

  for (const [f, tall, seed] of upright
    ? [[0.16, 84, 4]]
    : [
        [0.1, 82, 4],
        [0.27, 66, 7],
      ])
    things.push({
      x: place(f),
      half: tall * 0.8 * big,
      d: -17,
      paint: (s, x, foot) =>
        bareTree(s, x, foot, {
          tall: tall * big,
          seed,
          snow: 0.6 + snow(x) * 1.4,
          wear: dressed({ autumn: "orange", winter: "last" }),
        }),
    });

  for (const [f, tall, wide, d] of upright
    ? [
        [-0.04, 78, 36, -18],
        [0.34, 92, 42, -17],
        [0.66, 74, 36, -18],
        [0.86, 52, 27, -15],
      ]
    : [
        [-0.04, 74, 36, -18],
        [0.19, 88, 42, -18],
        [0.38, 98, 46, -17],
        [0.5, 70, 36, -18.5],
        [0.71, 86, 42, -18],
        [0.83, 60, 31, -17.5],
        [0.91, 42, 24, -15],
      ]) {
    const x = place(f);
    things.push({
      x,
      half: wide * 0.7 * big,
      d,
      paint(s, px, foot) {
        shade(s, px + 6, foot + 1, wide * 0.42, 3, (c) => blend(c, DRIFT[5], 0.42));
        fir(s, px, foot, { tall: tall * big, wide: wide * big, seed: Math.round(f * 100) + 9, snow });
      },
    });
  }

  const sign = { x: place(upright ? 0.6 : 0.56), d: -11 };
  const [f0, f1] = [place(0.02), upright ? place(0.8) : sign.x - 16];
  things.push({
    x: (f0 + f1) / 2,
    half: (f1 - f0) / 2 + 6,
    d: -13,
    paint: (s) => fence(s, f0, f1, (x) => line(x) - 11, snow, 3),
  });

  const snowman = { x: place(upright ? 0.24 : 0.3), d: upright ? 60 : -10 };
  things.push({
    x: snowman.x,
    half: 26,
    d: snowman.d,
    paint(s, x, foot) {
      shade(s, x + 6, foot + 1, 16, 3, (c) => blend(c, DRIFT[5], 0.5));
      paintSnowman(s, x, foot);
      paintHeap(s, x - 3, foot + 3, 30, 2);
    },
  });

  things.push({
    x: sign.x,
    half: 24,
    d: sign.d,
    paint(s, x, foot) {
      paintSign(s, x, foot, night);
      paintHeap(s, x + 1, foot + 2, 20, 5);
    },
  });

  const jury = { x: place(upright ? 0.72 : 0.75), d: upright ? 40 : -12 };
  things.push({ x: jury.x, half: 44, d: jury.d, paint: (s, x, foot) => paintJury(s, x, foot, night) });

  /* pennants at the edge; by night, torches show the way up to it */
  for (const [back, i] of [
    [23, 1],
    [6, 0],
  ])
    things.push({
      x: at.lip - back,
      half: 12,
      d: -9,
      paint: (s, x, foot) => paintPennant(s, x, foot, i % 2 ? STRAW : RED),
    });
  const torches = (night ? [place(upright ? 0.2 : 0.12), place(upright ? 0.5 : 0.43), at.lip - 14] : []).map((x) => ({
    x,
    y: line(x) - 27,
  }));
  for (const { x } of torches) things.push({ x, half: 6, d: -9, paint: paintTorch });

  // the slope below the road
  things.push({
    x: place(0.6),
    half: span * 0.42,
    d: 12,
    paint: (s) => paintTracks(s, place(0.24), at.lip - 20, (x) => line(x) + 24 + Math.round((x - at.winter) * 0.05)),
  });
  for (const [f, down, tall, wide] of [
    [0.52, 38, 34, 20],
    [0.62, 52, 42, 23],
    [0.86, 58, 40, 23],
    [0.8, 44, 26, 16],
  ])
    things.push({
      x: place(f),
      half: wide,
      d: down,
      paint: (s, x, foot) => fir(s, x, foot, { tall, wide, seed: down, snow: () => 0.9 }),
    });
  for (const [f, down, wide, seed] of [
    [0.04, 13, 34, 1],
    [0.2, 16, 40, 3],
    [0.44, 22, 38, 4],
    [0.7, 33, 44, 3],
    [0.94, 26, 34, 6],
  ])
    things.push({ x: place(f), half: wide, d: down, paint: (s, x, foot) => paintHeap(s, x, foot, wide, seed) });
  if (!upright) things.push({ x: place(0.38), half: 21, d: 24, paint: paintMole });

  const lanterns = [{ x: sign.x - 11, y: line(sign.x) + sign.d - 32 }];
  const ice = [-1, 1].map((side) => ({ x: jury.x + side * ICE_AT, y: line(jury.x) + jury.d - 4 }));
  const light = [
    { ...lanterns[0], r: 40 },
    { x: sign.x - 8, y: line(sign.x) + sign.d + 2, r: 44, flat: 0.4, power: 0.7 },
    ...ice.map((one) => ({ ...one, r: 26, power: 0.8 })),
    ...torches.map((one) => ({ ...one, r: 40 })),
  ];
  return { things, light, lanterns, torches };
}
