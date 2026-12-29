/* ====================================================================
   RIDE AUTUMN — pumpkins on a stall, a scarecrow, and a wood in red and gold
   --------------------------------------------------------------------
   Framework-free. What stands beside the road in autumn, as things for
   rideAlong.js.
   ==================================================================== */

import { clamp, seeded, valueNoise } from "../scene/pixelTools.js";
import {
  bar,
  blend,
  chance,
  createSheet,
  dot,
  glowing,
  grid,
  ink,
  inks,
  lay,
  line as stroke,
  oval,
  put,
  tone,
  trace,
} from "./rideBrush.js";
import { beast, harvest, plant, prop } from "./rideProps.js";
import { broadTree, shade } from "./rideTrees.js";

const INK = ink("#2b180e");
const WOOD = inks(["#e8bd86", "#c08f58", "#946239", "#6a4229", "#46291c"]);
const DUSK = inks(["#f0b266", "#d08848", "#a5623f", "#784338", "#532f33", "#3c242c"]);
const HAZE = ink("#e8ab68");
const CLOTH = [inks(["#fffaea", "#f3e2bd", "#cfb489"]), inks(["#ffa452", "#ea7430", "#b44c25"])];
const LIT = glowing(["#fff3c4", "#ffd05e"]);

/* ---- the stall ---- */

/** A pumpkin on a board: that is what they sell here. */
const PUMPKIN = [
  "....g.....",
  "...gg.....",
  ".oooooooo.",
  "oloolooloo",
  "oloolooloo",
  "oloolooloo",
  ".oloolool.",
  "..oooooo..",
];

function paintStall(s, x, foot, night) {
  const o = createSheet(84, 72, x - 42, foot - 66);
  const box = (dx, up, w, h, c) => bar(o, x + dx, foot - up - h + 1, w, h, c);
  // the back wall, and a shelf with jars on it
  box(-28, 14, 57, 26, (px, py) =>
    tone(DUSK, 0.62 + (py - foot + 40) * 0.008 + ((px - x) % 6 === 0 ? 0.16 : 0), px, py, 0.3),
  );
  box(-26, 26, 53, 1, WOOD[1]);
  for (let i = 0; i < 9; i++) {
    const jar = inks(
      [
        ["#ffd36a", "#e08f2c"],
        ["#f58a6a", "#b73a34"],
        ["#c8d86a", "#7d9a3c"],
      ][i % 3],
    );
    box(-25 + i * 6, 27, 4, 5, (px) => jar[px - x + 25 - i * 6 < 2 ? 0 : 1]);
    box(-25 + i * 6, 32, 4, 1, WOOD[0]);
  }
  // the counter with its boards
  box(-31, 0, 63, 14, (px, py) => {
    const k = (px - x + 60) % 7;
    return tone(
      WOOD,
      clamp(
        0.3 +
          (k === 0 ? 0.42 : 0) +
          (chance((px - x + 60 - k) / 7, 2) - 0.5) * 0.24 +
          (py > foot - 3 ? 0.18 : 0) +
          (px > x + 14 ? 0.1 : 0),
        0,
        0.99,
      ),
      px,
      py,
      0.3,
    );
  });
  box(-33, 13, 67, 3, (px, py) => WOOD[py - foot + 15]);
  // posts, and the awning above them
  for (const dx of [-31, 29]) box(dx, 14, 3, 32, (px) => WOOD[px - x - dx === 0 ? 0 : px - x - dx === 1 ? 1 : 3]);
  for (let j = 0; j < 14; j++) {
    const half = 29 + j * 0.62;
    for (let px = Math.round(x - half); px <= x + half; px++) {
      const stripe = Math.floor(((px - x) / half) * 5.5 + 60);
      const shadow =
        j < 2
          ? 0
          : px > x + half * 0.5
            ? 2
            : j > 10
              ? 1
              : ((px - x) / half) * 5.5 - Math.floor(((px - x) / half) * 5.5) < 0.16
                ? 1
                : 0;
      dot(o, px, foot - 57 + j, CLOTH[stripe & 1][Math.min(2, shadow + (j > 11 ? 1 : 0))]);
    }
  }
  for (let px = x - 38; px <= x + 38; px++) {
    const f = ((px - x) / 38) * 5.5 + 60;
    const deep = Math.round(Math.sin((f - Math.floor(f)) * Math.PI) ** 0.6 * 4);
    bar(o, px, foot - 43, 1, deep + 1, (_, py) => CLOTH[Math.floor(f) & 1][py === foot - 43 + deep ? 2 : 1]);
  }
  // the board on top of it
  box(-1, 57, 3, 3, WOOD[3]);
  oval(o, x + 0.5, foot - 58, 9, 7, (px, py, dx, dy) => WOOD[dx * dx + dy * dy > 0.74 ? 3 : 0]);
  grid(o, PUMPKIN, x - 4, foot - 62, { o: "#ee7a2c", l: "#ffab50", g: "#5a9a40" });
  trace(o, (c) => blend(c, INK, 0.72));
  lay(s, o, o.x0, o.y0);
  // what is for sale: crates on the counter, corn under the awning, a lantern
  put(s, prop("cornString"), x - 11, foot - 26);
  put(s, prop("cornString"), x + 18, foot - 27);
  put(s, prop("crate"), x - 21, foot - 15);
  put(s, prop("crate"), x + 20, foot - 15);
  for (const [dx, key, up] of [
    [-26, "pumpkin", 22],
    [-17, "pumpkin", 23],
    [15, "tomato", 22],
    [20, "pepper", 24],
    [25, "tomato", 22],
    [-5, "melon", 15],
    [6, "pumpkin", 15],
  ])
    put(s, harvest(key), x + dx, foot - up);
  if (night) bar(s, x + 1, foot - 33, 3, 4, (px, py) => LIT[py === foot - 33 ? 1 : 0]);
  put(s, prop("lanternHanging"), x + 2, foot - 27);
}

/** Pumpkins of all sizes on the ground. */
function paintPumpkins(s, x, foot, n, seed) {
  for (let i = 0; i < n; i++) {
    const dx = Math.round((i - (n - 1) / 2) * 15 + (chance(i, seed) - 0.5) * 7);
    const y = foot + Math.round(chance(i, seed, 2) * 3) - (i % 2) * 2;
    if (chance(i, seed, 3) < 0.62) put(s, plant("pumpkin", 4), x + dx, y);
    else put(s, harvest("pumpkin"), x + dx, y);
  }
}

/** Mushrooms and ferns, at the foot of a tree or in the grass. */
function paintUndergrowth(s, x, foot, n, seed) {
  for (let i = 0; i < n; i++) {
    const px = Math.round(x + (i - (n - 1) / 2) * 12 + (chance(i, seed) - 0.5) * 6);
    const kind = chance(i, seed, 2);
    put(
      s,
      kind < 0.34 ? prop("fern") : kind < 0.7 ? prop("mushroomRed") : plant("mushroom", 4),
      px,
      foot + Math.round(chance(i, seed, 3) * 3),
    );
  }
}

/* ---- the wood ---- */

/** Between the trunks it is dusky, with a little light from behind. */
function* paintDepths(s, x0, x1, line) {
  const noise = valueNoise(seeded(17), 32);
  const [from, to] = [Math.max(s.x0, x0), Math.min(s.x0 + s.w, x1)];
  for (let x = from; x < to; x++) {
    if ((x - from) % 40 === 39) yield;
    const edge = Math.sin((Math.min(1, (x - x0) / 40, (x1 - x) / 46) * Math.PI) / 2);
    const top = (52 + noise(x / 9, 2) * 26) * edge;
    const trunk = [5, 8].some((w, i) => chance(Math.floor(x / w), i, 6) > 0.72 - i * 0.12 && x % w < w - 3);
    const foot = line(x) - 17;
    for (let up = 0; up < top; up++) {
      const y = foot - up;
      const glow = Math.exp(-(((up - 26) / 17) ** 2)) * 0.42 * noise(x / 26, 8);
      const f = 0.6 - glow + (trunk ? 0.24 : 0) + (noise(x / 5, y / 4) - 0.5) * 0.24 + (up < 8 ? (8 - up) * 0.02 : 0);
      dot(s, x, y, tone(DUSK, clamp(f, 0.05, 0.99), x, y, 0.4));
    }
  }
}

/** The dresses of the trees in the wood, one after the other. */
const REDS = ["gold", "red", "orange", "gold", "orange", "red"];

/** The same dress, a bit further away. */
const faint = (wear) => {
  const seen = new Map();
  return (x, y) => {
    const own = wear(x, y);
    if (!seen.has(own)) seen.set(own, { ...own, tones: own.tones.map((c) => blend(c, HAZE, 0.3)), bits: [] });
    return seen.get(own);
  };
};

/* ---- where everything is ---- */

/** What stands beside the road in autumn. */
export function layAutumn({ u, night }, { road, line, dressed }) {
  const { at, upright } = road;
  const span = at.winter - at.autumn;
  const place = (f) => Math.round(at.autumn + span * f);
  const big = clamp(u / 270, 0.9, 1.2);
  const things = [];
  const light = [];
  const wears = (dress) => dressed({ summer: "summer", autumn: dress, winter: "last" });

  /* the clearing: stall, scarecrow, pumpkins */
  const stall = { x: place(upright ? 0.24 : 0.14), d: upright ? 56 : -11 };
  stall.y = line(stall.x) + stall.d;
  things.push({
    x: stall.x,
    half: 62,
    d: stall.d,
    paint(s, x, foot) {
      shade(s, x + 4, foot + 1, 40, 3, (c) => blend(c, ink("#4a4028"), 0.4));
      paintStall(s, x, foot, night);
      paintPumpkins(s, x - 44, foot + 2, 2, 3);
      paintPumpkins(s, x + 45, foot + 2, 2, 4);
      put(s, prop("basketFull"), x + 30, foot + 2);
    },
  });
  const lantern = { x: stall.x + 2, y: stall.y - 31, r: 46 };
  light.push(lantern, { x: stall.x + 2, y: stall.y + 4, r: 62, flat: 0.4, power: 0.8 });

  const crowd = { x: place(upright ? 0.62 : 0.3), d: upright ? 48 : -13 };
  crowd.y = line(crowd.x) + crowd.d;
  things.push({
    x: crowd.x,
    half: 40,
    d: crowd.d,
    paint(s, x, foot) {
      for (const [dx, d, key] of [
        [-27, -1, "cabbage"],
        [-13, 1, "cabbage"],
        [14, 0, "cabbage"],
        [28, 1, "cabbage"],
      ])
        put(s, plant(key, 4), x + dx, foot + d);
      put(s, prop("scarecrow"), x, foot - 1);
      paintPumpkins(s, x + 3, foot + 4, 1, 7);
    },
  });

  /* a tree on the border, then the wood */
  const [w0, w1] = [place(upright ? 0.12 : 0.36), place(1) + (upright ? 18 : 34)];
  things.push({ x: (w0 + w1) / 2, half: (w1 - w0) / 2, d: -19, paint: (s) => paintDepths(s, w0, w1, line) });
  if (!upright)
    things.push({
      x: place(0.02),
      half: 44,
      d: -17,
      *paint(s, x, foot) {
        shade(s, x + 7, foot + 1, 24, 3, (c) => blend(c, ink("#4a4028"), 0.42));
        yield* broadTree(s, x, foot, { tall: 84 * big, wide: 66 * big, seed: 61, lean: -2, wear: wears("turning") });
      },
    });
  for (let x = w0 + 6, i = 0; x < w1 - 4; x += 24, i++) {
    const px = Math.round(x + (chance(i, 3) - 0.5) * 9);
    const wear = faint(wears(REDS[(i * 2 + 1) % REDS.length]));
    things.push({
      x: px,
      half: 34,
      d: -18,
      paint: (s, tx, foot) =>
        broadTree(s, tx, foot, {
          tall: (78 + chance(i, 4) * 14) * big,
          wide: 50 * big,
          seed: i + 81,
          lean: 0,
          wear,
          old: true,
          stem: 0.4,
        }),
    });
  }
  const trunks = [];
  for (let x = w0 + 26, i = 0; x < w1 - 14; x += 49 * big, i++) {
    const px = Math.round(x + (chance(i, 5) - 0.5) * 10);
    const d = i % 2 ? -15 : -12;
    const tall = (101 + (i % 3) * 7) * big;
    trunks.push({ x: px, y: line(px) + d, tall });
    things.push({
      x: px,
      half: 52,
      d,
      *paint(s, tx, foot) {
        shade(s, tx + 6, foot + 1, 26, 3, (c) => blend(c, ink("#4a3428"), 0.45));
        yield* broadTree(s, tx, foot, {
          tall,
          wide: 74 * big,
          seed: i + 41,
          lean: i % 2 ? 3 : -3,
          wear: wears(REDS[i % REDS.length]),
          old: true,
          stem: 0.4,
        });
        if (i % 2 === 0) paintUndergrowth(s, tx + 16, foot + 2, 2, i + 5);
      },
    });
  }
  // somebody lives in the wood; by day he is asleep
  const home = trunks[Math.min(2, trunks.length - 1)];
  const owl = home && { x: home.x - 13, y: Math.round(home.y - home.tall * 0.42) };
  if (owl)
    things.push({
      x: owl.x,
      half: 22,
      d: owl.y - line(owl.x),
      z: 0,
      paint(s, x, y) {
        for (let k = 0; k < 3; k++) stroke(s, x - 9, y + 1 + k, home.x + 2, y + 4 + k, WOOD[2 + k]);
        put(s, beast("owl", night ? "sit" : "blink"), x, y);
      },
    });

  /* the lower edge; on a phone the snowman stands there right behind the border */
  for (const d of upright ? [32, 46, 62, 74] : [16])
    for (
      let x = at.autumn + 10, i = d;
      x < at.winter + (upright ? -14 : 8);
      x += (upright ? 40 : 58) + chance(i, 9) * 44, i++
    ) {
      const px = Math.round(x);
      if (upright && d < 70 && [stall, crowd].some((one) => Math.abs(one.x - px) < 52)) continue;
      const kind = chance(i, d, 5);
      const n = 1 + Math.floor(chance(i, d) * 3);
      things.push({
        x: px,
        half: 28,
        d: d + Math.round(chance(i, 2) * 3),
        paint: (s, tx, foot) => (kind < 0.4 ? paintPumpkins(s, tx, foot, n, i) : paintUndergrowth(s, tx, foot, n, i)),
      });
    }

  return { things, light, lantern, scarecrow: crowd };
}
