/* ====================================================================
   PLANT THEMES — what grows on the wonder plant in each type of round
   --------------------------------------------------------------------
   Framework-free. Every round type has an emblem that jumps out of the bud,
   and bits of the same kind that burst out with it like popcorn. All of them
   look as if they had grown on this farm: the question mark is a squash, the
   camera a melon with a blueberry for a lens. An emblem also has a little act
   that it performs now and then: the bulb flickers, the globe turns, the
   gavel comes down.

   An emblem is painted on 44 × 44 art pixels (one stays free at the edges:
   everything gets a dark line around it). The plant holds it at the middle
   of its lower edge. The painting itself is done by clay.js.
   ==================================================================== */

import { bayer } from "../pixelArt.js";
import { TAU, box, clamp, rgb, stamp } from "../scene/pixelTools.js";
import {
  along,
  around,
  blade,
  curve,
  cut,
  disc,
  egg,
  inked,
  joined,
  leafLine,
  mould,
  moved,
  painted,
  pointsOf,
  ribbed,
  scratch,
  slab,
  tube,
  within,
} from "./clay.js";
import { LEAF, PARCHMENT, STRAW, TIN, WOOD } from "./palette.js";

/** Width and height of an emblem's picture. */
export const EMBLEM = 44;

// What ripens on the plant, from light to dark.
const RED = ["#ffb299", "#f55a41", "#d63a2e", "#a12427", "#651722"];
const RADISH = ["#ffc2cc", "#f7647f", "#dc3a5e", "#a62348", "#6b1631"];
const ORANGE = ["#ffd598", "#ffa23c", "#ee7b20", "#bd5216", "#7c3110"];
const YELLOW = ["#fff3b4", "#ffda54", "#f4b02e", "#ca7c1d", "#874b14"];
const APPLE = ["#e6f79f", "#addd5b", "#76ba40", "#4a8c31", "#2d6329"];
const PEA = ["#f9ffd6", "#dcf392", "#b0dc61", "#7ab442", "#4d8230"];
const TEAL = ["#d2f5ee", "#7fd3c8", "#44a89f", "#2a7a78", "#1a4c50"];
const BLUE = ["#d5edff", "#84bdf3", "#4a8bda", "#2d5fab", "#1c3c75"];
const PLUM = ["#ecd3ff", "#b487e3", "#8656c0", "#5c368d", "#382060"];
const PINK = ["#ffe6ec", "#ffa5bc", "#ee7093", "#bb436c", "#772948"];
const CREAM = [...PARCHMENT, "#a98652"];
const WHITE = ["#ffffff", "#fffaf0", "#f1e4cd", "#cfb995", "#a08760"];
const POPPED = ["#ffffff", "#fff9e6", "#ffecba", "#eac27c", "#bb8942"];
const EARTHY = ["#a48f79", "#6d5847", "#4a3728", "#33241a", "#22160e"]; // seeds, film, the feelers of a butterfly
const STALK = ["#c9d06a", "#93a146", "#66772f", "#465423", "#2c3718"];
const SILVER = [...TIN, "#3b4c57"];

/** The same tones, but one step darker: for stripes, furrows and what lies in the shade. */
const darker = (tones) => [...tones.slice(1), tones.at(-1)];
const LEAF_2 = darker(LEAF);
const WOOD_2 = darker(WOOD);
const ORANGE_2 = darker(ORANGE);
const YELLOW_2 = darker(YELLOW);

const CUT_WOOD = ["#f6dca6", "#d9ac6a"]; // the rings of a tree
const INK = "#2b180e";

/* ---- letters and signs ---- */

// What is to be read is drawn here, row by row.
const SIGNS = {
  0: [" XXXX ", "XX  XX", "XX  XX", "XX  XX", "XX  XX", "XX  XX", " XXXX "],
  1: ["  XX", " XXX", "XXXX", "  XX", "  XX", "  XX", "  XX"],
  2: [" XXXX ", "XX  XX", "    XX", "   XX ", "  XX  ", " XX   ", "XXXXXX"],
  3: [" XXXX ", "XX  XX", "    XX", "  XXX ", "    XX", "XX  XX", " XXXX "],
  4: ["   XX ", "  XXX ", " XXXX ", "XX XX ", "XXXXXX", "   XX ", "   XX "],
  5: ["XXXXXX", "XX    ", "XXXXX ", "    XX", "    XX", "XX  XX", " XXXX "],
  6: ["  XXX ", " XX   ", "XX    ", "XXXXX ", "XX  XX", "XX  XX", " XXXX "],
  7: ["XXXXXX", "    XX", "   XX ", "   XX ", "  XX  ", "  XX  ", "  XX  "],
  8: [" XXXX ", "XX  XX", "XX  XX", " XXXX ", "XX  XX", "XX  XX", " XXXX "],
  9: [" XXXX ", "XX  XX", "XX  XX", " XXXXX", "    XX", "   XX ", " XXX  "],
  A: [" XXXX ", "XX  XX", "XX  XX", "XXXXXX", "XX  XX", "XX  XX", "XX  XX"],
  B: ["XXXXX ", "XX  XX", "XX  XX", "XXXXX ", "XX  XX", "XX  XX", "XXXXX "],
  C: [" XXXX ", "XX  XX", "XX    ", "XX    ", "XX    ", "XX  XX", " XXXX "],
  D: ["XXXXX ", "XX  XX", "XX  XX", "XX  XX", "XX  XX", "XX  XX", "XXXXX "],
  E: ["XXXXX", "XX   ", "XX   ", "XXXX ", "XX   ", "XX   ", "XXXXX"],
  Q: [" XXXX ", "XX  XX", "XX  XX", "XX  XX", "XX XXX", "XX  XX", " XXX X"],
  R: ["XXXXX ", "XX  XX", "XX  XX", "XXXXX ", "XXXX  ", "XX XX ", "XX  XX"],
  T: ["XXXXXX", "  XX  ", "  XX  ", "  XX  ", "  XX  ", "  XX  ", "  XX  "],
  W: ["XX   XX", "XX   XX", "XX X XX", "XX X XX", "XXXXXXX", "XXX XXX", "XX   XX"],
  "?": [" XXXX ", "XX  XX", "    XX", "   XX ", "  XX  ", "      ", "  XX  "],
  "!": ["XXX", "XXX", "XXX", " XX", " XX", "   ", " XX"],
};

// The big figures: on the sign in front of the plant, and cut into the pumpkin.
// prettier-ignore
const FIGURES = [
  [" XXXXXX ", "XXXXXXXX", "XXX  XXX", "XXX  XXX", "XXX  XXX", "XXX  XXX", "XXX  XXX", "XXX  XXX", "XXX  XXX", "XXXXXXXX", " XXXXXX "],
  ["   XXX  ", "  XXXX  ", " XXXXX  ", " XXXXX  ", "   XXX  ", "   XXX  ", "   XXX  ", "   XXX  ", "   XXX  ", " XXXXXXX", " XXXXXXX"],
  [" XXXXXX ", "XXXXXXXX", "XXX  XXX", "     XXX", "    XXXX", "   XXXX ", "  XXXX  ", " XXXX   ", "XXXX    ", "XXXXXXXX", "XXXXXXXX"],
  [" XXXXXX ", "XXXXXXXX", "XXX  XXX", "     XXX", "   XXXX ", "   XXXX ", "     XXX", "     XXX", "XXX  XXX", "XXXXXXXX", " XXXXXX "],
  ["    XXX ", "   XXXX ", "  XXXXX ", " XXXXXX ", "XXX XXX ", "XXX XXX ", "XXXXXXXX", "XXXXXXXX", "    XXX ", "    XXX ", "    XXX "],
  ["XXXXXXXX", "XXXXXXXX", "XXX     ", "XXX     ", "XXXXXXX ", "XXXXXXXX", "     XXX", "     XXX", "XXX  XXX", "XXXXXXXX", " XXXXXX "],
  [" XXXXXX ", "XXXXXXXX", "XXX  XXX", "XXX     ", "XXXXXXX ", "XXXXXXXX", "XXX  XXX", "XXX  XXX", "XXX  XXX", "XXXXXXXX", " XXXXXX "],
  ["XXXXXXXX", "XXXXXXXX", "     XXX", "     XXX", "    XXX ", "    XXX ", "   XXX  ", "   XXX  ", "  XXX   ", "  XXX   ", "  XXX   "],
  [" XXXXXX ", "XXXXXXXX", "XXX  XXX", "XXX  XXX", " XXXXXX ", " XXXXXX ", "XXX  XXX", "XXX  XXX", "XXX  XXX", "XXXXXXXX", " XXXXXX "],
  [" XXXXXX ", "XXXXXXXX", "XXX  XXX", "XXX  XXX", "XXX  XXX", "XXXXXXXX", " XXXXXXX", "     XXX", "XXX  XXX", "XXXXXXXX", " XXXXXX "],
];

/** Write a sign (a key of SIGNS), with its shadow one pixel below. */
function write(ctx, sign, x, y, color, shadow) {
  if (shadow) stamp(ctx, SIGNS[sign], x, y + 1, { X: shadow });
  stamp(ctx, SIGNS[sign], x, y, { X: color });
}

/** Write a number in the big figures: each is 8 wide and 11 high, and there is one pixel between two of them. */
export function writeNumber(ctx, n, x, y, color) {
  [...String(n)].forEach((digit, i) => stamp(ctx, FIGURES[digit], x + i * 9, y, { X: color }));
}

/* ---- brushes ---- */

/** A leaf that begins at x/y (see `leafLine`), with a rib down its middle. */
function leaf(ctx, x, y, angle, long, wide, bend = 0, tones = LEAF) {
  const line = leafLine(x, y, angle, long, wide, bend);
  mould(ctx, blade(line), tones, { soft: 0.5 });
  scratch(ctx, line.slice(1, -2), tones[0]);
}

/** The green star that a tomato hangs on. */
function calyx(ctx, x, y, r = 3) {
  for (const a of [-2.75, -2, -1.15, -0.4])
    scratch(ctx, [[x, y], [x + Math.cos(a) * r, y - Math.sin(a) * r * 0.5]], LEAF[2]); // prettier-ignore
  box(ctx, x - 1, y - 1, 2, 2, LEAF[3]);
}

/** A heart, `w` = half its width; x/y is the middle of its upper half. */
const heart = (cx, cy, w) =>
  within([cx - w, cy - w, cx + w, cy + w * 1.2], (x, y) => {
    const dx = Math.abs(x - cx) / w;
    const dy = (y - cy) / w;
    const inside = dy < 0 ? (dx - 0.48) ** 2 + dy * dy < 0.3 : dx < 1.03 * (1 - (dy / 1.16) ** 1.3);
    return inside ? Math.sqrt(Math.max(0.03, 1.1 - dx * dx - dy * dy * 0.7)) * w * 0.8 : NaN;
  });

/** The rings of a tree, around x/y. */
const rings = (cx, cy, rx, ry, n) => (x, y) => CUT_WOOD[Math.floor(Math.hypot((x - cx) / rx, (y - cy) / ry) * n) % 2];

/** There and back, in the part of an act from `a` to `b`: 0 → 1 → 0. */
const hump = (f, a = 0, b = 1) => Math.sin(clamp((f - a) / (b - a), 0, 1) * Math.PI);

/* ---- what some of the emblems need ---- */

// The earth in steps of 7.5 × 10 degrees, from 80° north down to 60° south.
const EARTH = [
  "        XXXXXX  XXXXXX              XX XXXXXXXX  ",
  "  XXXXXXXXXXXXXX XXX X   XXXX XXXXXXXXXXXXXXXXXX",
  "       XXXXXXXXXX      X XXXXXXXXXXXXXXXXXX  X  ",
  "       XXXXXXXXX        XXXXXX XXXXXXXXXXXXX    ",
  "        XXXXXX         XX  XXXXXX XXXXXXX X     ",
  "         XX  X        XXXXXXX XXX XXXXXXX       ",
  "           XX         XXXXXXXX X   X  XX X      ",
  "              XXX      XXXXXXXX    X   X X      ",
  "             XXXXXXX      XXXX          XXXXX   ",
  "              XXXXX       XXXX X          XXXX  ",
  "               XXX        XXX            XXXXXX ",
  "              XXX          X                XX X",
  "              XX                              X ",
  "              X                                 ",
];

/** The two wings on the right side of a butterfly, seen from where they are joined. */
const WINGS = [
  { angle: -0.72, long: 24, veins: [-1.16, -0.72, -0.3], tones: ["#ffe08a", "#ffb03c", "#f5852a", "#dd651d"] },
  { angle: 0.74, long: 20.5, veins: [0.3, 1.2], tones: ["#fff0a8", "#ffd95c", "#f7b43a", "#e09024"] },
];
/** The colour of these wings at a point, or null beside them. */
function wingAt(x, y) {
  for (const [i, { angle, long, veins, tones }] of WINGS.entries()) {
    const turn = Math.atan2(y, x) - angle;
    const far = Math.hypot(x, y) / (long * Math.max(0, Math.cos(turn * 1.5)) ** 0.42);
    if (!(far < 1) || (i && y < 0.6)) continue;
    if (far > 0.84) return far > 0.88 && Math.abs(Math.sin(turn * 9)) > 0.72 ? "#fff6e2" : "#40271a";
    if (i) {
      const eye = Math.hypot(x - 9.4, y - 8.6);
      if (eye < 3.6) return eye < 1.2 ? "#ffffff" : eye < 2.6 ? BLUE[2] : "#40271a";
    }
    const vein = (v) => Math.abs(x * Math.sin(v) - y * Math.cos(v)) < 0.55;
    if (far > 0.3 && veins.some(vein)) return i ? "#c46a1c" : "#a8430f";
    return tones[clamp(Math.floor(far * 3.8 + bayer(x & 3, y & 3) * 0.5 - 0.1), 0, 3)];
  }
  return null;
}
/** The same in squares of `size` pixels: what is mostly in a square fills all of it. */
function coarseWing(x, y, size) {
  const [x0, y0] = [Math.floor(x / size) * size, Math.floor(y / size) * size];
  const sum = [0, 0, 0];
  let n = 0;
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const color = wingAt(x0 + i + 0.5, y0 + j + 0.5);
      if (!color) continue;
      rgb(color).forEach((v, k) => (sum[k] += v));
      n++;
    }
  return n < size * size * 0.42 ? null : `rgb(${sum.map((v) => Math.round(v / n)).join(" ")})`;
}

/* ---- the emblems ----
   `act: [seconds, pause, poses]` is how long the little act takes, how long it rests afterwards, and in how many
   pictures it is shown; `paint(ctx, f)` paints it, f from 0 (at rest) to 1. `isOut(f)`: right now it doesn't shine. */

const EMBLEMS = {
  // somebody asks something: a squash with a crooked neck, and a tomato for the dot
  classic: {
    act: [0.8, 3.6, 16],
    paint(ctx, f) {
      const neck = curve(
        "9.8,14.8,2.8 10,10,3.8 14.8,6.4,4.4 23.4,6.2,4.6 30.8,9.4,4.9 31,15,4.8 25.6,18.8,4.5 22.4,21.8,4.3 22,23.6,4.1",
      );
      const skin = (x, y) => {
        const { at, side } = along(neck, x, y);
        if (at < 0.06) return LEAF;
        return Math.abs(Math.abs(side) - 2.2) < 0.55 && at > 0.1 ? YELLOW_2 : YELLOW;
      };
      mould(ctx, tube(neck), skin, { gloss: "#fffdf0" });
      mould(ctx, tube("9.7,15,2.1 8.6,19,2.6"), LEAF, { rim: 0 });
      box(ctx, 7, 20, 3, 1, LEAF[0]);
      leaf(ctx, 9, 16.2, 2.6, 8, 2.6, -0.9);
      mould(ctx, tube("22,35,1.8 22,43,2.4"), LEAF);
      leaf(ctx, 23, 40, -0.35, 10, 2.8, -0.4);
      // the dot hops twice
      const up = Math.abs(Math.sin(f * TAU)) * (f < 0.5 ? 4 : 1.8);
      const flat = f > 0 && up < 0.8 ? 0.7 : 0;
      mould(ctx, egg(22, 33 - up + flat, 5.2 + flat, 4.9 - flat), RED, { gloss: "#fff3ea" });
      calyx(ctx, 22, 29.4 - up + flat, 2.8);
    },
  },

  // the board: the grains of a corn cob are its fields, and one has popped open
  jeopardy: {
    act: [1.6, 3, 12],
    paint(ctx, f) {
      leaf(ctx, 21, 42, -2.62, 36, 6.4, 1.3);
      leaf(ctx, 23, 42, -0.52, 36, 6.4, -1.3);
      for (let i = 0; i < 6; i++)
        scratch(ctx, `${17 + i * 2},5 ${16.5 + i * 2.2},${1.5 + (i % 3)}`, STRAW[i % 2 ? 2 : 1]);
      mould(ctx, slab(9.6, 3.6, 24.8, 35, 7, 3), EARTHY);
      // a light jumps from field to field
      const lit = f > 0 ? [5, 14, 8, 11, 17, 4, 10, 7, 19, 13, 6, 6][Math.floor(f * 12)] : -1;
      for (let i = 0; i < 20; i++) {
        const [col, row] = [i % 4, Math.floor(i / 4)];
        const corner = (row === 0 || row === 4) && (col === 0 || col === 3) ? 3 : 1.6;
        const [x, y] = [10 + col * 6, 4 + row * 6.2];
        mould(ctx, slab(x, y, 5.6, 5.8, corner, 1.6), i === lit ? YELLOW : row ? BLUE : RED, {
          shade: [-0.08, -0.02, 0.05, 0.2][col],
          soft: 0.2,
          rim: 0.35,
        });
        if (!row) box(ctx, x + 1.4, y + 2, 3, 1, "#fff3dc");
        else box(ctx, x + 1.4, y + 2, row > 2 ? 3 : 2, 1, i === lit ? "#ffffff" : YELLOW[0]);
      }
      for (const [x, y, r] of pointsOf("25,18,3.2 31.4,21.6,3.2 26,23.4,3 30,17,3.4"))
        mould(ctx, egg(x, y, r), POPPED, { soft: 0.4, rim: 0.42 });
      mould(ctx, egg(28.2, 20.4, 2.4), POPPED, { rim: 0.2 });
      leaf(ctx, 21, 43, -2.75, 19, 5.6, 0.7);
      leaf(ctx, 23, 43, -0.39, 19, 5.6, -0.7);
    },
  },

  // it dawns on you: a glass gourd with a glowing sprout in it
  hints: {
    act: [0.9, 2.8, 9],
    isOut: (f) => [1, 2, 5].includes(Math.round(f * 9)), // it flickers
    paint(ctx, f) {
      const dark = this.isOut(f);
      const glass = joined(egg(22, 15.4, 13.6, 13.4), tube("22,22,9.4 22,30.6,6"));
      const tones = dark
        ? ["#e9dfb9", "#dccf9d", "#cbb981", "#b39c65", "#947b4c", "#735b37"]
        : ["#ffffff", "#fffde2", "#fff4b0", "#ffe37a", "#fcc648", "#e59a2a"];
      mould(ctx, glass, (x, y) => {
        if (Math.abs(Math.cos(around(x, y, 22, 16, 14, 17) * 3)) < 0.17 && y > 4 && y < 29) return tones[4];
        const out = Math.hypot(x - 21, y - 16) / 17;
        return tones[clamp(Math.floor(out * 6 + bayer(x | 0, y | 0) - 0.5), 0, 5)];
      });
      const wire = dark ? "#8a5a2c" : "#c4620f";
      for (const side of [-1, 1]) {
        const [a, b, c, d, e] = [2, 1.5, 3.6, 7.2, 4.6].map((v) => 22 + v * side);
        scratch(ctx, curve(`${a},31,0 ${b},24,0 ${c},18,0 ${d},16.5,0 ${d},20,0 ${e},20.6,0`, 4), wire);
      }
      mould(ctx, blade(leafLine(22, 21, -Math.PI / 2, 10, 3.2)), dark ? tones : ["#ffffff", "#ffffff", "#fff3b4"], {
        rim: 0.4,
      });
      scratch(ctx, curve("11.4,17,0 12,11,0 16,6,0", 4), "#ffffff");
      box(ctx, 12, 9, 2, 3, "#ffffff");
      // its thread is a tendril
      for (let i = 0; i < 3; i++)
        mould(ctx, tube(`${15.6 + i},${33 + i * 3},1.9 ${28.4 - i},${31.6 + i * 3},1.9`), LEAF, { soft: 0.4 });
      mould(ctx, egg(22, 41, 3.6, 2.2), EARTHY);
      leaf(ctx, 16, 32, 2.95, 11, 3.4, 0.7);
    },
  },

  // two links of a chain, one grown through the other
  connect: {
    act: [0.9, 3.4, 12],
    paint(ctx, f) {
      const slack = (hump(f, 0, 0.5) + hump(f, 0.5, 1)) * 1.7; // they get loose, and tight again, twice
      const link = (cx, cy) =>
        Array.from({ length: 29 }, (_, i) => {
          const [c, s] = [Math.cos((i / 28) * TAU), Math.sin((i / 28) * TAU)];
          return [cx + Math.sign(c) * Math.abs(c) ** 0.7 * 10.4, cy + Math.sign(s) * Math.abs(s) ** 0.7 * 8.6, 4.3];
        });
      const [a, b] = [link(15.4 + slack, 14.2 + slack), link(28.6 - slack, 28.8 - slack)];
      const cucumber = (x, y) => {
        const { at, side } = along(a, x, y);
        return Math.sin(at * 150) + Math.abs(side) * 0.35 > 1.05 ? LEAF : LEAF_2;
      };
      const pumpkin = (x, y) => (Math.abs(Math.abs(along(b, x, y).side) - 1.6) < 0.5 ? ORANGE_2 : ORANGE);
      mould(ctx, tube(a), cucumber, { gloss: "#f4ffd8" });
      mould(ctx, tube(b), pumpkin, { gloss: "#fff3d8" });
      const over = cut(tube(a), (x, y) => x > 21 && x < 33 && y < 24.5);
      mould(ctx, over, cucumber, { gloss: "#f4ffd8" });
      leaf(ctx, 7 + slack, 6.4 + slack, -0.5, 9, 3, 0.4);
      mould(ctx, moved(tube("36,38.4,1.8 38,41,1.4"), -slack, -slack), WOOD);
    },
  },

  // the reel is the middle of a sunflower, and off it comes the film
  video: {
    act: [2.4, 4, 24],
    paint(ctx, f) {
      const [cx, cy] = [20.4, 19.6];
      mould(ctx, tube(curve("20,30,2.2 20.6,37,2.2 22,43,2.4")), LEAF);
      for (const [turn, long, wide, tones] of [
        [0.24, 9.6, 3.6, YELLOW_2],
        [0, 9.2, 3.2, YELLOW],
      ])
        for (let i = 0; i < 13; i++) {
          const a = (i / 13) * TAU + turn;
          const line = leafLine(cx + Math.cos(a) * 9, cy + Math.sin(a) * 9, a, long, wide, 0, 0.75);
          mould(ctx, blade(line), tones, { soft: 0.3 });
        }
      // the film hangs down on the right: little holes at both edges, and pictures of sky and meadow
      const edge = (y) => 29.5 + Math.round(Math.sin(y * 0.26 + f * TAU) * 1.3);
      const film = within([27, 24, 43, 43], (x, y) => (x > edge(y) && x < edge(y) + 12 ? 1 : NaN));
      mould(ctx, film, (x, y) => {
        const across = Math.floor(x - edge(y));
        const row = (Math.floor(y) + Math.floor(f * 28)) % 7;
        if (across < 2 || across > 9) return (across === 1 || across === 10) && row % 3 === 1 ? "#fbf0d6" : EARTHY[2];
        if (!row) return EARTHY[2];
        return row > 4 ? LEAF[1] : row === 2 && across > 5 && across < 8 ? "#fff6c4" : row < 3 ? "#a9e4ee" : "#7fd3e0";
      });
      mould(ctx, disc(cx, cy, 12.2, 12.2, 2.4), (x, y) => (((x | 0) * 3 + (y | 0) * 5) % 4 ? EARTHY : WOOD_2));
      mould(ctx, disc(cx, cy, 9.8, 9.8, 1.6), SILVER, { soft: 1 });
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * TAU + (f * TAU * 2) / 5 - 0.3;
        const [hx, hy] = [cx + Math.cos(a) * 5.7, cy + Math.sin(a) * 5.7];
        mould(ctx, egg(hx, hy, 2.6), (x, y) => (y - hy + x - hx < -1 ? "#24170e" : "#573f28"), { rim: 0 });
      }
      mould(ctx, egg(cx, cy, 1.7), EARTHY, { rim: 0 });
    },
  },

  // a gramophone with a morning glory for a horn
  clip: {
    act: [2.2, 3.6, 18],
    paint(ctx, f) {
      mould(ctx, slab(3, 32, 34, 11, 2.4, 1.6), (x, y) =>
        (x * 0.35 + Math.sin(y * 1.1) + 3) % 3 < 0.7 ? WOOD_2 : WOOD,
      );
      box(ctx, 5, 39, 30, 1, WOOD[4]);
      mould(ctx, tube("37,37,1 40.6,37,1 40.6,40.4,1"), SILVER);
      mould(ctx, egg(40.6, 41, 1.7), RED);
      // the record is a slice of a dark tree
      mould(ctx, egg(20, 32, 13, 3.9), (x, y) => {
        const [dx, dy] = [(x - 20) / 13, (y - 32) / 3.9];
        const d = Math.hypot(dx, dy);
        const turn = Math.atan2(dy, dx) - f * TAU * 2;
        if (d < 0.32) return Math.cos(turn) > 0 ? RED[1] : RED[3];
        if (Math.abs(Math.sin(turn + 0.7)) > 0.95) return "#9b8674";
        return Math.floor(d * 9) % 2 ? "#46342a" : "#2b1d15";
      });
      mould(ctx, tube(curve("23,19,4.6 15,24,3 10.6,28,2 11,31.4,1.5")), LEAF);
      // the blossom has five lobes, a white star and a golden throat, and breathes with the music
      const swell = 1 + hump((f * 4) % 1) * (f ? 0.06 : 0);
      const [cx, cy] = [27.4, 14];
      const angle = (x, y) => Math.atan2((y - cy) * 1.1, x - cx);
      const far = (x, y) =>
        Math.hypot((x - cx) / 14, (y - cy) / 12.4) / swell / (0.92 + 0.08 * Math.cos(angle(x, y) * 5 + 0.4));
      const horn = cut(disc(cx, cy, 15, 13.2, 1.6), (x, y) => far(x, y) < 1);
      mould(ctx, horn, (x, y) => {
        const d = far(x, y);
        const grain = bayer(x | 0, y | 0);
        if (d < 0.22) return EARTHY[2];
        if (d < 0.36) return grain < 0.5 ? YELLOW[1] : YELLOW[0];
        if (Math.abs(Math.sin(angle(x, y) * 2.5 + 0.2)) > 0.93 + d * 0.05) return ["#ffffff", "#f6ecff", "#dcc8f7"];
        // it is a funnel: the light falls on the side that is turned away from it
        const lit = (x - cx) * 0.4 + (y - cy) * 0.55 > 0 ? 1 : -1;
        const tones = ["#d9c6ff", "#a98cf0", "#8163dd", "#5f44b8", "#3f2c86"];
        return tones[clamp(Math.floor(2.2 - lit * (1 - d) * 1.6 + grain - 0.5), 0, 4)];
      });
    },
  },

  // say cheese: a melon with a blueberry for a lens
  image: {
    act: [0.7, 3.8, 10],
    paint(ctx, f) {
      const flash = f > 0.35 && f < 0.75;
      const [light, dark] = [
        ["#e6f5a6", "#b9dd72", "#8abf55", "#5f9a42", "#3f7434"],
        ["#7fc35c", "#4a9742", "#2f7434", "#20562b", "#143a20"],
      ];
      const rind = (x, y) => {
        const v = (x + Math.sin(y * 0.55) * 1.1) % 6.4;
        return v < 1.6 ? light : v < 2.4 || v > 5.6 ? LEAF_2 : dark;
      };
      mould(ctx, slab(12, 4.4, 19, 12, 3.4, 2.4), rind);
      box(ctx, 17, 7, 9, 2, "#1b2850");
      box(ctx, 17, 7, 4, 1, "#8fb0ee");
      mould(ctx, egg(7.4, 11, 3.9, 3.8), RED, { gloss: "#fff3ea" });
      mould(ctx, slab(1.6, 12.4, 40.8, 29, 8, 5), rind, { soft: 0.8 });
      // the flash is a daisy
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU;
        mould(ctx, egg(36 + Math.cos(a) * 4, 9.4 + Math.sin(a) * 3.8, 2.1), WHITE, { rim: 0.3 });
      }
      mould(ctx, egg(36, 9.4, 2.5, 2.3), flash ? "#ffffff" : YELLOW, { rim: 0.2 });
      // the lens
      mould(ctx, disc(22, 27, 12.6, 12.6, 2.4), CREAM);
      mould(ctx, egg(22, 27, 9.8), ["#b9d3ff", "#6f92df", "#4462b4", "#2c4180", "#1b2850"], { soft: 0.9 });
      const open = 4.1 - hump(f) * 2.6; // the shutter
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * TAU - Math.PI / 2;
        const line = leafLine(22 + Math.cos(a) * 0.6, 27.4 + Math.sin(a) * 0.6, a, open + 1.6, 1.7, 0, 0.8);
        mould(ctx, blade(line), ["#8fb0ee", "#5673c0", "#334a8d"], { rim: 0.35 });
      }
      mould(ctx, egg(22, 27.4, Math.max(1, open - 2.3)), "#141d3d", { rim: 0 });
      box(ctx, 16, 21, 4, 2, "#ffffff");
      box(ctx, 15, 23, 2, 2, "#ffffff");
      box(ctx, 27, 32, 2, 1, "#8fb0ee");
    },
  },

  // a picture that gets clearer: half of the butterfly still is a few big squares
  morph: {
    act: [2.4, 3, 16],
    paint(ctx, f) {
      const clear = hump(f) * 30; // how far it has cleared up, from the middle outwards
      for (let y = 1; y < 43; y++)
        for (let x = 1; x < 43; x++) {
          const out = Math.abs(x - 21.5);
          const color =
            x >= 22 || out < clear - 5
              ? wingAt(out, y - 20.5)
              : coarseWing(x < 22 ? 22 - x - 0.5 : out, y - 20.5, out < clear ? 2 : 5);
          if (color) box(ctx, x, y, 1, 1, color);
        }
      mould(ctx, tube("22,13,2.2 22,25,2.5 22,36,1.2"), (x, y) => (y > 20 && y % 4 < 1.4 ? YELLOW : EARTHY));
      mould(ctx, egg(22, 11, 3, 2.8), EARTHY);
      for (const side of [-1, 1]) {
        scratch(ctx, curve(`${22 + side},9,0 ${22 + side * 3},5,0 ${22 + side * 6},2.6,0`, 4), EARTHY[2]);
        box(ctx, 21 + side * 6.5, 1, 2, 2, EARTHY[1]);
      }
    },
  },

  // two in one: half a strawberry, half a pineapple
  fusion: {
    act: [3.2, 2.8, 32],
    paint(ctx, f) {
      // the seam wanders to one side, and then to the other
      const seam = (y) => 21 + Math.sin(f * TAU) * 24 + [0, 1, 2, 1][Math.floor(y / 2) & 3];
      const left = (shape) => cut(shape, (x, y) => x < seam(y));
      const right = (shape) => cut(shape, (x, y) => x >= seam(y));
      const berry = tube("22,23.6,14.6 22,30,11.6 22,38.4,4.4");
      const pine = egg(22, 27, 14.4, 15.8);
      for (const [a, long, wide] of pointsOf("-2.5,13,3 -0.64,13,3 -2.06,14,3.2 -1.08,14,3.2 -1.57,15,3.4"))
        mould(ctx, right(blade(leafLine(22, 15, a, long, wide, (a + 1.57) * 0.7))), LEAF, { soft: 0.4 });
      mould(ctx, right(pine), (x, y) => {
        const lon = around(x, y, 22, 27, 14.4, 15.8) * 4.4;
        const v = (y - 27) * 0.32;
        const [p, q] = [(lon + v + 40.5) % 2, (lon - v + 40.5) % 2];
        if (p < 0.32 || q < 0.32) return ["#d08a2a", "#a8641c", "#844813", "#5f310e"];
        return Math.hypot(p - 1.16, q - 1.16) < 0.36 ? ORANGE_2 : YELLOW;
      });
      mould(ctx, left(berry), RED, { gloss: "#fff0ea" });
      for (let i = 0; i < 42; i++) {
        const row = Math.floor(i / 7);
        const [x, y] = [4 + (i % 7) * 6 + (row % 2) * 3, 16 + row * 4.2];
        if (x > seam(y) - 1 || !(berry(x, y) > 3.2)) continue;
        box(ctx, x, y, 1, 2, YELLOW[1]);
        box(ctx, x, y + 2, 1, 1, RED[4]);
      }
      for (const [a, long] of pointsOf("2.75,13 2.1,11 0.25,13 0.8,11 1.45,9"))
        mould(ctx, left(blade(leafLine(22, 9.4, a, long, 2.8, a > 1.5 ? -0.5 : 0.5))), LEAF, { soft: 0.4 });
      mould(ctx, left(tube("22,9,1.7 20.4,3.4,1.5")), LEAF);
      const both = joined(berry, pine);
      for (let y = 1; y < 43; y++) if (both(seam(y) + 0.5, y + 0.5) >= 0) box(ctx, seam(y), y, 1, 1, "#fff8e6");
    },
  },

  // around the world: a melon with continents, and a radish for a pin
  map: {
    act: [4.2, 4, 48],
    paint(ctx, f) {
      const [cx, cy, r, lean] = [20, 26, 16, 0.35];
      const [sea, furrow] = [
        ["#b2ebea", "#6cc6d3", "#419cbb", "#2a6f97", "#1b466b"],
        ["#a0dfe2", "#59b1c4", "#3788a9", "#235f85", "#163a5b"],
      ];
      const skin = (x, y) => {
        const [dx, dy] = [(x - cx) / r, (y - cy) / r];
        const east = dx * Math.cos(lean) + dy * Math.sin(lean);
        const south = dy * Math.cos(lean) - dx * Math.sin(lean);
        const lat = Math.asin(clamp(south, -1, 1));
        const lon = Math.atan2(east, Math.sqrt(Math.max(0, 1 - east * east - south * south))) + f * TAU + 0.35;
        const row = Math.floor((lat / Math.PI) * 18 + 8.5);
        if (row > 14 || row < 0) return CREAM; // the ice at the poles
        const col = Math.floor((lon / TAU) * 48 + 24);
        if (EARTH[row]?.[((col % 48) + 48) % 48] === "X") return LEAF;
        return Math.abs(Math.sin(lon * 6)) < 0.24 ? furrow : sea;
      };
      mould(ctx, egg(cx, cy, r), skin, { soft: 0.8, gloss: "#ffffff" });
      leaf(ctx, 32.2, 5.4, -2.2, 6, 2, -0.5);
      leaf(ctx, 33, 5.4, -0.6, 8, 2.2, 0.6);
      mould(ctx, tube("31.5,8.6,5.8 29.4,13.4,3.6 26.6,20.4,0.7"), (x, y) => (y > 14.5 ? WHITE : RADISH), {
        gloss: "#ffffff",
      });
    },
  },

  // four berries on one twig, and one of them is right
  choice: {
    act: [2.2, 3, 22],
    paint(ctx, f) {
      mould(ctx, tube("22,3,1.6 22,42,1.8"), LEAF);
      for (const [i, tones] of [RED, BLUE, YELLOW, APPLE].entries()) {
        const x = i % 2 ? 32.6 : 11.4;
        const y = (i > 1 ? 33 : 12.4) - hump(f, i / 4, (i + 1) / 4) * 2; // one after the other
        mould(ctx, tube(`22,${y - 7},1 ${x},${y - 8},1.1`), LEAF);
        mould(ctx, egg(x, y, 9.7, 9.2), tones, { gloss: "#ffffff" });
        calyx(ctx, x, y - 8, 3.8);
        write(ctx, "ABCD"[i], x - 3, y - 3, "#fffaf0", tones[4]);
      }
    },
  },

  // right: a pea pod. Wrong: two chillies
  truefalse: {
    act: [1.6, 3.2, 16],
    paint(ctx, f) {
      // both hang on the same twig
      mould(ctx, tube(curve("22,43,1.9 20.4,37,1.7 14.6,33,1.5 10,28,1.3")), LEAF_2);
      mould(ctx, tube(curve("22,43,1.9 23.4,36,1.7 29,33,1.5 33,27,1.3")), LEAF_2);
      leaf(ctx, 21, 38, -2.85, 11, 3.2, 0.5);
      leaf(ctx, 24, 37, -0.2, 12, 3.2, -0.5);
      const shake = f > 0.5 ? Math.sin(f * 50) * 2.8 * (1 - f) : 0;
      for (const [line, cap] of [
        ["40,12,2.8 34.4,18.8,3.2 26.4,28.4,0.9", "40,12,3.2 38.8,13.4,3.2"],
        ["28.4,11.6,2.8 34,19.6,3.2 41.6,28,0.9", "28.4,11.6,3.2 29.4,13,3.2"],
      ]) {
        mould(ctx, moved(tube(curve(line)), shake, 0), RED, { gloss: "#fff0ea" });
        mould(ctx, moved(tube(cap), shake, 0), LEAF);
      }
      const hop = 3.4 - hump(f, 0, 0.5) * 3;
      const pod = curve("3.2,17,2.2 5.4,21,3.8 8.6,24,4.2 12.2,17.6,4.3 16.2,9.6,3.8 19.6,3.4,1.3");
      mould(ctx, moved(tube(pod), 0, hop), LEAF, { gloss: "#f4ffd8" });
      for (const at of [0.1, 0.22, 0.52, 0.65, 0.78]) {
        const [x, y] = pod[Math.round(at * (pod.length - 1))];
        mould(ctx, egg(x, y + hop, 2.3), PEA, { soft: 0.3 });
      }
    },
  },

  // up: the leaf of an arrowhead. Down: a carrot
  higherlower: {
    act: [1.6, 3, 16],
    paint(ctx, f) {
      const up = 2.4 - hump(f, 0, 0.5) * 2.6;
      mould(ctx, tube(`11.4,${16 + up},3.4 11.4,${40.6 + up},3.2`), LEAF_2, { gloss: "#eaffb8" });
      const half = (side) =>
        blade([4, 12, 20, 24].map((y, i) => [11.4 + side * [0, 3.6, 7, 8.4][i], y, [1, 4.6, 2.6, 0.6][i]]));
      const head = joined(half(-1), half(1), blade("11.4,1.4,0.6 11.4,7,4.6 11.4,14,7 11.4,19,3"));
      mould(ctx, moved(head, 0, up), ["#dcf58c", "#9fdc52", "#62b83f", "#3b8a36", "#22602c"], { soft: 0.6 });
      scratch(ctx, `11.4,${3 + up} 11.4,${18 + up}`, "#e9ffb0");
      for (const side of [-1, 1]) {
        scratch(ctx, `11.4,${13 + up} ${11.4 + side * 6.4},${20.5 + up}`, "#e9ffb0");
        scratch(ctx, `11.4,${9 + up} ${11.4 + side * 4},${13 + up}`, "#c3ec76");
      }
      const down = hump(f, 0.5, 1) * 2.4 - 1;
      for (const stalk of [
        "32,18,1.6 30,12,1.6 27.4,5.6,2.4",
        "33,18,1.6 34.4,12,1.6 37.4,6.2,2.4",
        "32.4,18,1.6 32.4,4.4,2.4",
      ])
        mould(ctx, moved(tube(curve(stalk)), 0, down), LEAF);
      const root = tube("32.4,20.6,8.6 32.4,24.4,8 32.4,32,4.8 32.4,41.4,0.9");
      mould(ctx, moved(root, 0, down), ORANGE, { gloss: "#fff3d8" });
      for (const [x, y, w] of pointsOf("25.6,21,4 35,24,4 28.4,28,4 33.4,32,3 30.8,36,2"))
        box(ctx, x, y + down, w, 1, ORANGE[3]);
    },
  },

  // who comes closest? A number, cut into a pumpkin with a light in it
  number: {
    act: [1.4, 2.8, 14],
    paint(ctx, f) {
      mould(ctx, tube(curve("22,13,3 22.6,7.6,2.4 27,4,2.6")), STALK);
      leaf(ctx, 20, 10, -2.75, 14, 4.6, -0.5);
      scratch(ctx, curve("25,9,0 31,6,0 35,9,0 32.4,11.4,0 31.6,8.6,0", 5), LEAF[2]);
      mould(ctx, ribbed(22, 26.4, 20.6, 16.2, 9), ORANGE, { gloss: "#fff3d8", soft: 0.8 });
      const n = f > 0 ? [58, 73, 19, 86, 34, 67][Math.floor(f * 6)] : 42;
      const [x, y] = [14, 21];
      for (let i = 0; i < 9; i++) writeNumber(ctx, n, x - 1 + (i % 3), y - 1 + Math.floor(i / 3), "#5f210c");
      writeNumber(ctx, n, x, y, "#ffcf4a");
      // the candle stands in the middle
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y + 3, 17, 5);
      ctx.clip();
      writeNumber(ctx, n, x, y, "#fff6c4");
      ctx.restore();
    },
  },

  // going, going, gone: a gavel as it grows in the wood
  whoknows: {
    act: [1.5, 3, 18],
    paint(ctx, f) {
      // the slice of a trunk that it comes down on
      mould(ctx, tube("9,40,3 17,40,3", 0.6), WOOD_2);
      mould(ctx, slab(1.4, 35, 23, 8, 3, 2), (x) => ((x * 1.7) % 4 < 1.1 ? WOOD_2 : WOOD), { shade: 0.16 });
      mould(ctx, egg(12.9, 35.6, 11.4, 3), rings(12.9, 35.6, 11.4, 3, 5));
      const lift = f > 0 ? 1 - hump((f * 3) % 1) : 1; // three knocks
      const a = 0.5 + lift * 0.56;
      const at = (far, side) =>
        [38 - Math.cos(a) * far - Math.sin(a) * side, 41 - Math.sin(a) * far + Math.cos(a) * side].join();
      mould(ctx, tube(`${at(0, 0)},2.7 ${at(12, 0.6)},2.3 ${at(26, 0)},2.6`), WOOD, { gloss: "#ffe9c0" });
      const twig = at(9, -1.6).split(",").map(Number);
      leaf(ctx, ...twig, -0.9, 9.5, 3, 0.7);
      const line = `${at(27, -8.6)},7 ${at(27, 7.6)},7`;
      const points = line.split(" ").map((p) => p.split(",").map(Number));
      mould(ctx, tube(line), (x, y) => {
        const { at: long, side } = along(points, x, y);
        if (Math.abs(long - 0.12) < 0.09 || Math.abs(long - 0.84) < 0.09) return LEAF;
        return Math.sin(side * 2.1 + long * 7) > 0.72 ? WOOD_2 : WOOD;
      });
    },
  },

  // who is it? Somebody in the bed wears a mask
  anythingle: {
    act: [2.4, 2.6, 24],
    paint(ctx, f) {
      for (const [a, long, wide, bend] of pointsOf(
        "-2.7,14,3.6,0.5 -0.44,14,3.6,-0.5 -2.1,13,3.8,0.3 -1.05,13,3.8,-0.3 -1.57,12,3.6,0",
      ))
        leaf(ctx, 22, 13.6, a, long, wide, bend);
      const body = tube("22,26,15.4 22,33,9 22,42.6,0.8");
      mould(ctx, body, (x, y) => (y + Math.sin(x * 0.9) > 34 ? WHITE : RADISH), { gloss: "#ffffff", soft: 0.8 });
      // the mask, with its knot on the right
      leaf(ctx, 36, 24, 0.2, 7, 2.4, 0.8, PLUM);
      leaf(ctx, 36, 24, -0.5, 7, 2.4, -0.5, PLUM);
      const wave = (x) => Math.sin(x * 0.29 + 1.4) * 1.2;
      mould(
        ctx,
        cut(body, (x, y) => y > 18.6 + wave(x) && y < 29.4 + wave(x)),
        PLUM,
        { shade: 0.14 },
      );
      const look = Math.sin(f * TAU) * 2;
      const shut = Math.abs(f - 0.5) < 0.05 || f > 0.93;
      for (const x of [15.4, 28.6]) {
        if (shut) {
          scratch(ctx, `${x - 4},25 ${x},26.4 ${x + 4},25`, "#fffaf0");
          continue;
        }
        mould(ctx, egg(x, 24.2, 4.8, 4), "#fffdf6");
        mould(ctx, egg(x + look + 0.4, 24.4, 2.3, 2.6), INK, { rim: 0 });
        box(ctx, x + look - 1, 23, 1, 1, "#ffffff");
      }
      scratch(ctx, curve("17,32.6,0 21,34.6,0 26.6,32,0", 4), RADISH[4]);
    },
  },

  // everybody has an opinion: a pod full of chatterboxes
  crowdsays: {
    act: [2.4, 2.6, 24],
    paint(ctx, f) {
      // what they say: a bubble with a heart that beats
      mould(ctx, blade("25,15,4 27.6,20,2.6 29.6,23.6,0.6"), PINK);
      mould(ctx, slab(8, 1.4, 28, 17.4, 7, 2.4), ["#ffffff", "#ffeef2", "#ffc6d4", "#f093ad", "#b9527a"], {
        shade: -0.1,
      });
      mould(ctx, heart(22, 8.6, 6.6 + (f ? hump((f * 4) % 1) * 1 : 0)), RED, { gloss: "#fff0ea", rim: 0.35 });
      // the pod: its back, the peas, its front
      const boat = tube(curve("2.4,25,1.2 8,32.6,5 22,36.2,6.2 36,32.6,5 41.6,25,1.2"));
      mould(ctx, moved(boat, 0, -2.4), LEAF_2);
      for (const [i, [x, y, r]] of [
        [8.2, 27.4, 4.8],
        [17.2, 29.6, 5.8],
        [27.2, 29.6, 5.8],
        [36, 27.4, 4.8],
      ].entries()) {
        const talks = f > 0 && Math.floor(f * 8) % 4 === i;
        const top = y - (talks ? 1.4 : 0);
        mould(ctx, egg(x, top, r), PEA, { soft: 0.5 });
        for (const side of [-1, 1]) box(ctx, x + side * 2.2 - 0.5, top - 2, 1, 2, INK);
        if (talks || (!f && i === 2)) box(ctx, x - 1, top + 1, 2, 2, RADISH[4]);
        else scratch(ctx, `${x - 1.4},${top + 1.6} ${x},${top + (i === 1 ? 1.6 : 2.4)} ${x + 1.4},${top + 1.6}`, INK);
      }
      const front = cut(moved(boat, 0, 0.4), (x, y) => y > 34.6 - ((x - 22) / 19.6) ** 2 * 6);
      mould(ctx, front, LEAF, { gloss: "#f4ffd8" });
    },
  },

  // a typewriter from the kitchen garden: a cucumber, a tomato, three rows of peas
  typeit: {
    act: [2, 2.8, 20],
    paint(ctx, f) {
      // birch bark is what it writes on
      mould(ctx, slab(11, 1.4, 22, 17, 1.4, 1), CREAM, { shade: -0.16 });
      const typed = f > 0 ? Math.floor(f * 16) : 9;
      for (let i = 0; i < Math.min(12, typed); i++)
        if (i % 6 !== 4) box(ctx, 13.4 + (i % 6) * 3, 5 + Math.floor(i / 6) * 4, 2, 2, EARTHY[1]);
      box(ctx, 12, 2, 5, 1, "#d8bf8f");
      box(ctx, 26, 12, 5, 1, "#d8bf8f");
      mould(ctx, tube("3.6,17.4,2.2 40.4,17.4,2.2"), EARTHY);
      const cucumber = (x, y) => ((x + Math.floor(y) * 1.7) % 5 < 1 ? LEAF : LEAF_2);
      mould(ctx, tube("7.6,17.4,4.2 36.4,17.4,4.2"), cucumber, { gloss: "#f4ffd8" });
      const slope = (y) => (y - 20) * 0.24;
      const body = cut(slab(1.4, 20, 41.2, 22.6, 5, 4), (x, y) => x > 7 - slope(y) && x < 37 + slope(y));
      mould(ctx, body, RED, { soft: 0.8 });
      const pressed = f > 0 ? (Math.floor(f * 16) * 7) % 19 : -1;
      for (let i = 0; i < 19; i++) {
        const row = i < 6 ? 0 : i < 13 ? 1 : 2;
        const x = [7, -26, -58][row] + i * 5;
        const y = 24 + row * 5;
        const [light, middle, dark] = i === pressed ? YELLOW : PEA;
        stamp(ctx, [" XX ", "XXXX", "XXXX", "XXXX", " XX "], x, y, { X: RED[4] });
        stamp(ctx, [" ll ", "lmmd", "mmdd", " dd "], x, y + (i === pressed ? 1 : 0), { l: light, m: middle, d: dark });
      }
      mould(ctx, slab(13, 39, 18, 2.4, 1, 1), CREAM, { soft: 0.2 });
    },
  },

  // from one end to the other: half a flower, and its pistil is the needle
  spectrum: {
    act: [2.6, 2.8, 26],
    paint(ctx, f) {
      const [cx, cy] = [22, 31.5];
      for (const [i, tones] of [PLUM, BLUE, TEAL, APPLE, YELLOW, ORANGE, RED].entries()) {
        const a = Math.PI + ((i + 0.5) / 7) * Math.PI;
        const at = (far) => [cx + Math.cos(a) * far, cy + Math.sin(a) * far];
        const long = 17 + Math.abs(Math.sin(a)) ** 2 * 9;
        mould(ctx, blade([[...at(5), 2], [...at(long * 0.72), 4.3], [...at(long), 3]], 0.45), tones, { soft: 0.4 }); // prettier-ignore
        scratch(ctx, [at(10), at(long * 0.8)], tones[3]);
      }
      leaf(ctx, 22, 42, -2.98, 19, 4.4, -0.4);
      leaf(ctx, 22, 42, -0.16, 19, 4.4, 0.4);
      mould(ctx, tube("22,38,3.4 22,43,2.6"), LEAF);
      const seeds = (x, y) => (((x | 0) + (y | 0) * 2) % 5 ? EARTHY : YELLOW_2);
      mould(
        ctx,
        cut(disc(cx, cy, 9, 9, 3), (_, y) => y < cy + 4),
        seeds,
      );
      const a = -1.02 + Math.sin(f * TAU) * 0.95 - hump(f) * (f ? 0.4 : 0);
      const tip = [cx + Math.cos(a) * 17, cy + Math.sin(a) * 17];
      mould(ctx, tube([[cx, cy, 1.8], [...tip, 1]]), WHITE); // prettier-ignore
      mould(ctx, egg(...tip, 2.6), RED, { gloss: "#ffffff" });
      mould(ctx, egg(cx, cy, 3.6), YELLOW, { gloss: "#ffffff" });
    },
  },

  // the best of all: three stumps, and on the highest one a star fruit
  toplist: {
    act: [1.2, 3, 14],
    paint(ctx, f) {
      for (const [place, x, top] of pointsOf("2,8.4,27.4 3,35.6,30.6 1,22,21")) {
        const bark = (px, py) =>
          py < top + 1 ? null : Math.sin(px * 2.3 + Math.sin(py * 0.5) * 0.8) > 0.6 ? WOOD_2 : WOOD;
        mould(ctx, tube(`${x},${top + 3},7 ${x},36,7 ${x},40,7.6`), bark, { shade: 0.05 });
        mould(ctx, egg(x, top + 1.6, 7, 2.9), rings(x, top + 1.6, 7, 2.9, 4), { rim: 0.3 });
        write(ctx, place, x - (place === 1 ? 2 : 3), top + 5.8, "#fff3dc", WOOD[4]);
      }
      const cy = 12.4 - hump(f, 0, 0.5) * 1.6 - hump(f, 0.5, 1);
      const wide = Math.max(0.15, Math.abs(Math.cos(f * TAU))); // it turns around
      const arms = Array.from({ length: 5 }, (_, i) => {
        const a = (i / 5) * TAU - Math.PI / 2;
        const [dx, dy] = [Math.cos(a) * wide, Math.sin(a)];
        return blade([[22, cy, 4.8], [22 + dx * 5, cy + dy * 5, 3.2], [22 + dx * 9.6, cy + dy * 9.2, 0.7]], 0.8); // prettier-ignore
      });
      mould(ctx, joined(...arms), YELLOW, { gloss: "#ffffff" });
    },
  },
};

/* ---- the bits ---- */

const paint = (w, h, draw) => inked(painted(w, h, draw));

/** A letter or a sign by itself. */
const sign = (name, tones) => {
  const rows = SIGNS[name];
  return paint(rows[0].length + 2, rows.length + 2, (ctx) => {
    stamp(ctx, rows, 1, 1, { X: tones[1] });
    stamp(ctx, rows.slice(0, 2), 1, 1, { X: tones[0] });
    stamp(ctx, rows.slice(-2), 1, rows.length - 1, { X: tones[2] });
  });
};
const tomato = (tones = RED) =>
  paint(10, 10, (ctx) => {
    mould(ctx, egg(5, 5.4, 4, 3.7), tones, { gloss: "#ffffff" });
    box(ctx, 3, 1, 4, 1, LEAF[2]);
    box(ctx, 4, 2, 2, 1, LEAF[3]);
  });
const popcorn = (turn) =>
  paint(12, 12, (ctx) => {
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + turn;
      mould(ctx, egg(6 + Math.cos(a) * 2.5, 6 + Math.sin(a) * 2.4, 2.4), POPPED, { rim: 0.35 });
    }
    mould(ctx, egg(6, 6, 2), POPPED, { rim: 0.15 });
  });
const grain = (tones) => paint(8, 9, (ctx) => mould(ctx, slab(1, 1, 6, 7, 2.6, 2), tones));
const bulb = (tones) =>
  paint(10, 13, (ctx) => {
    mould(ctx, joined(egg(5, 5, 4), tube("5,7,2.6 5,9,2")), tones, { gloss: "#ffffff" });
    box(ctx, 3, 9, 4, 1, LEAF[1]);
    box(ctx, 3, 10, 4, 1, LEAF[3]);
    box(ctx, 4, 11, 2, 1, LEAF[2]);
  });
const ring = (tones) =>
  paint(12, 12, (ctx) => {
    const line = Array.from({ length: 13 }, (_, i) => [6 + Math.cos((i / 12) * TAU) * 3.2, 6 + Math.sin((i / 12) * TAU) * 3.2, 1.8]); // prettier-ignore
    mould(ctx, tube(line), tones, { rim: 0 });
  });
const note = (tones, two) =>
  paint(two ? 13 : 10, 13, (ctx) => {
    scratch(ctx, "5.5,9 5.5,2", LEAF[3]);
    if (two) {
      scratch(ctx, "11.5,8 11.5,2", LEAF[3]);
      mould(ctx, slab(5, 1, 7, 2.6, 0.6, 0.6), LEAF);
      mould(ctx, egg(9.6, 9, 2.4), tones, { gloss: "#ffffff" });
    } else mould(ctx, blade("5.6,2,1.3 8,5,1"), LEAF);
    mould(ctx, egg(3.6, 9.4, 2.6), tones, { gloss: "#ffffff" });
  });
const photo = (sky, ground, thing) =>
  paint(11, 12, (ctx) => {
    box(ctx, 1, 1, 9, 10, "#fffaf0");
    box(ctx, 1, 10, 9, 1, "#ddbd84");
    box(ctx, 2, 2, 7, 6, sky);
    box(ctx, 2, 6, 7, 2, ground);
    box(ctx, 5, 4, 3, 3, thing);
  });
const daisy = (tones = WHITE) =>
  paint(11, 11, (ctx) => {
    for (let i = 0; i < 6; i++)
      mould(ctx, egg(5.5 + Math.cos((i / 6) * TAU) * 2.8, 5.5 + Math.sin((i / 6) * TAU) * 2.8, 1.7), tones, {
        rim: 0.25,
      });
    mould(ctx, egg(5.5, 5.5, 1.6), YELLOW, { rim: 0 });
  });
const square = (tones) => paint(7, 7, (ctx) => mould(ctx, slab(1, 1, 5, 5, 0, 1), tones, { soft: 0 }));
const moth = ([, light, middle]) =>
  paint(11, 9, (ctx) => {
    for (const side of [-1, 1]) {
      mould(ctx, egg(5.5 + side * 2.6, 3.4, 2.2), light, { rim: 0 });
      mould(ctx, egg(5.5 + side * 2, 6.2, 1.6), middle, { rim: 0 });
    }
    box(ctx, 5, 2, 1, 6, INK);
  });
const half = (tones, side) =>
  paint(11, 12, (ctx) => {
    const shape = side < 0 ? tube("5.5,5,4.2 5.5,9,1.6") : egg(5.5, 6.4, 4.2, 4.6);
    mould(
      ctx,
      cut(shape, (x) => (x - 5.5) * side > -1),
      tones,
    );
    mould(ctx, tube(`5.5,2,1 ${5.5 + side * 2.6},1.6,0.9`), LEAF, { rim: 0 });
    for (const [x, y] of pointsOf("2,5 3.4,7.6 2.6,9")) box(ctx, side < 0 ? x : 10 - x, y, 1, 1, tones[side < 0 ? 0 : 3]); // prettier-ignore
  });
const pin = (tones) =>
  paint(11, 14, (ctx) => {
    mould(ctx, tube("5.5,5.6,3.8 5.5,8.6,2.4 5.5,12.4,0.6"), (_, y) => (y > 9.4 ? WHITE : tones), { gloss: "#ffffff" });
    box(ctx, 4, 1, 3, 1, LEAF[1]);
    box(ctx, 5, 2, 1, 1, LEAF[3]);
  });
const right = () =>
  paint(14, 12, (ctx) => mould(ctx, tube(curve("2.4,6,1.3 5,9,1.7 12,2.4,1.1")), LEAF, { gloss: "#f4ffd8" }));
const wrong = () =>
  paint(12, 12, (ctx) => {
    for (const line of ["9.6,2.6,1.6 2.4,10,0.8", "2.6,2.6,1.6 9.6,10,0.8"]) mould(ctx, tube(line), RED);
    for (const x of [2, 9]) box(ctx, x, 1, 2, 2, LEAF[2]);
  });
const upward = () =>
  paint(11, 13, (ctx) => {
    mould(ctx, tube("5.5,6,1.2 5.5,10.9,1.2"), LEAF_2);
    mould(
      ctx,
      joined(blade("5.5,1,0.4 5.5,4,2.4 5.5,7,1.6"), blade("5.5,3,1 1.6,8,0.8"), blade("5.5,3,1 9.4,8,0.8")),
      LEAF,
    );
  });
const carrot = () =>
  paint(9, 14, (ctx) => {
    mould(ctx, tube("4.5,6,3 4.5,12.4,0.6"), ORANGE, { gloss: "#fff3d8" });
    for (const [x, y, h] of pointsOf("2,1,3 4,1,3 6,1,3")) box(ctx, x, y, 1, h, LEAF[x === 4 ? 1 : 2]);
  });
const priceTag = (n, tones) =>
  paint(12, 16, (ctx) => {
    mould(ctx, tube("6,10,1.1 6,13.8,1"), WOOD);
    mould(ctx, slab(1, 1, 10, 11, 2, 1), CREAM);
    write(ctx, n, n === "1" ? 4 : 3, 3, tones[2]);
  });
const masked = (tones) =>
  paint(12, 13, (ctx) => {
    mould(ctx, egg(6, 7, 5, 4.8), tones, { gloss: "#ffffff" });
    box(ctx, 5, 1, 2, 2, LEAF[2]);
    box(ctx, 1, 5, 10, 3, PLUM[3]);
    for (const x of [3, 7]) box(ctx, x, 5, 2, 2, "#ffffff");
    for (const x of [4, 8]) box(ctx, x, 6, 1, 1, INK);
  });
const love = (tones) => paint(11, 11, (ctx) => mould(ctx, heart(5.5, 4.4, 4.5), tones, { gloss: "#ffffff" }));
const chatter = () =>
  paint(11, 11, (ctx) => {
    mould(ctx, egg(5.5, 5.5, 4.4), PEA);
    for (const x of [3, 7]) box(ctx, x, 4, 1, 2, INK);
    box(ctx, 5, 7, 2, 2, RADISH[4]);
  });
const key = (letter) =>
  paint(13, 13, (ctx) => {
    mould(ctx, egg(6.5, 7, 5.4), CREAM[4], { rim: 0 });
    mould(ctx, disc(6.5, 6, 5.4, 5, 1.4), PEA, { rim: 0 });
    write(ctx, letter, SIGNS[letter][0].length > 6 ? 3 : 4, 3, LEAF[4]);
  });
const petal = (tones) => paint(9, 13, (ctx) => mould(ctx, blade("4.5,1.6,1 4.5,6,3.4 4.5,11.6,0.8"), tones));
const starFruit = (tones) =>
  paint(13, 13, (ctx) => {
    const arms = Array.from({ length: 5 }, (_, i) => {
      const a = (i / 5) * TAU - Math.PI / 2;
      return blade([[6.5, 6.8, 2.6], [6.5 + Math.cos(a) * 5.4, 6.8 + Math.sin(a) * 5.4, 0.6]], 0.8); // prettier-ignore
    });
    mould(ctx, joined(...arms), tones);
  });
const mushroom = () =>
  paint(11, 11, (ctx) => {
    mould(ctx, tube("5.5,6,1.7 5.5,8.4,1.7"), WHITE);
    mould(
      ctx,
      cut(egg(5.5, 5.6, 4.6, 4.4), (_, y) => y < 6),
      RED,
      { gloss: "#ffffff" },
    );
    for (const [x, y] of pointsOf("4,2 7,3 2,4")) box(ctx, x, y, 1, 1, "#fffaf0");
  });

const BITS = {
  classic: () => [sign("?", YELLOW), sign("!", RED), sign("?", ORANGE), tomato(), sign("?", LEAF)],
  jeopardy: () => [popcorn(0.3), grain(BLUE), popcorn(0.9), grain(YELLOW), grain(RED)],
  hints: () => [bulb(YELLOW), sign("?", RED), bulb(ORANGE), sign("!", BLUE)],
  connect: () => [LEAF_2, ORANGE, PLUM, RED, YELLOW].map(ring),
  video: () => [film(), daisy(YELLOW), strawberry(), film()],
  clip: () => [note(RED, true), note(RED), note(PLUM), note(PLUM, true)],
  image: () => [photo("#8fd3ec", LEAF[2], RED[2]), daisy(), photo("#ffc061", LEAF[3], YELLOW[0]), tomato(BLUE), photo("#ecd3ff", BLUE[3], "#ffffff")], // prettier-ignore
  morph: () => [square(ORANGE), moth(ORANGE), square(YELLOW), square(BLUE), moth(BLUE), square(PINK)],
  fusion: () => [half(RED, -1), half(YELLOW, 1)],
  map: () => [RADISH, YELLOW, PLUM, APPLE].map(pin),
  choice: () => [sign("A", RED), sign("B", BLUE), sign("C", YELLOW), sign("D", APPLE)],
  truefalse: () => [right(), wrong()],
  higherlower: () => [upward(), carrot()],
  number: () => ["3", "7", "2", "9", "5", "8"].map((n, i) => sign(n, [ORANGE, YELLOW, RED, APPLE][i % 4])),
  whoknows: () => ["7", "3", "9", "5"].map((n, i) => priceTag(n, [RED, LEAF_2, BLUE, ORANGE][i])),
  anythingle: () => [masked(RED), square(LEAF), sign("?", PLUM), square(YELLOW), masked(PEA), square(SILVER)],
  crowdsays: () => [love(RED), chatter(), love(PINK), love(PLUM)],
  typeit: () => ["Q", "W", "E", "R", "T", "A"].map(key),
  spectrum: () => [PLUM, BLUE, TEAL, APPLE, YELLOW, ORANGE, RED].map(petal),
  toplist: () => [starFruit(YELLOW), mushroom(), starFruit(ORANGE)],
};

function film() {
  return paint(14, 11, (ctx) => {
    box(ctx, 1, 1, 12, 9, EARTHY[2]);
    for (let i = 0; i < 4; i++) for (const y of [2, 8]) box(ctx, 2 + i * 3, y, 1, 1, "#fbf0d6");
    box(ctx, 2, 4, 10, 3, "#7fd3e0");
    box(ctx, 2, 6, 10, 1, "#8fcf4d");
    box(ctx, 9, 4, 1, 1, "#fff3b4");
  });
}
function strawberry() {
  return paint(11, 11, (ctx) => {
    mould(ctx, tube("3.4,5.5,2.6 8.6,5.5,0.8"), RED, { gloss: "#ffffff" });
    box(ctx, 1, 3, 1, 5, LEAF[2]);
  });
}

/** The round types that have something of their own on the plant, an emblem as well as bits. */
export const THEME_KEYS = Object.keys(EMBLEMS).filter((type) => BITS[type]);

/** Where the lowest pixel of a picture ends: that is where the plant holds it. */
function footOf(picture) {
  const { width, height } = picture;
  const { data } = picture.getContext("2d").getImageData(0, 0, width, height);
  let i = data.length - 1;
  while (i > 0 && !data[i]) i -= 4;
  return Math.ceil(i / 4 / width);
}

const grown = {}; // type → its pictures

/**
 * What grows on the plant of this round type.
 * @param {string} type A ROUND_TYPES key.
 * @returns {{pose: (i: number) => HTMLCanvasElement, steps: number, seconds: number, pause: number,
 *   bits: HTMLCanvasElement[], foot: number, isOut: (i: number) => boolean}} `pose(0)` is the emblem at rest,
 *   `pose(i)` its act (`steps` pictures that take `seconds`, then a `pause`). `foot` is the emblem's lower edge.
 *   `isOut(i)`: in this pose no light comes from it. All pictures are painted when they are asked for the first time.
 */
export function themeOf(type) {
  const key = EMBLEMS[type] ? type : "classic";
  if (grown[key]) return grown[key];
  const emblem = EMBLEMS[key];
  const [seconds, pause, steps] = emblem.act;
  const poses = [];
  let bits;
  let foot;
  return (grown[key] = {
    steps,
    seconds,
    pause,
    isOut: (i) => !!emblem.isOut?.(i / steps),
    pose: (i) => (poses[i] ??= paint(EMBLEM, EMBLEM, (ctx) => emblem.paint(ctx, i / steps))),
    get bits() {
      return (bits ??= BITS[key]());
    },
    get foot() {
      return (foot ??= footOf(painted(EMBLEM, EMBLEM, (ctx) => emblem.paint(ctx, 0))) + 1);
    },
  });
}
