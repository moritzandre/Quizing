/* ====================================================================
   RIDE FRONT — what rushes by right in front of us
   --------------------------------------------------------------------
   Framework-free. Grass, flower heads and posts along the lower edge of the
   picture, faster than the road (PACE). They are big and rather dark,
   because they are so close, and there are few of them: nothing here may
   hide the wagon.
   ==================================================================== */

import { TAU, clamp } from "../scene/pixelTools.js";
import {
  bar,
  blend,
  canvasOf,
  chance,
  createSheet,
  dot,
  each,
  ink,
  inks,
  limb,
  line,
  oval,
  tone,
  trace,
} from "./rideBrush.js";
import { PAINTS } from "./rideLooks.js";
import { SNOW } from "./rideTrees.js";

/** How much faster than the road it goes by. */
export const PACE = 1.6;

const INK = ink("#2b180e");
const GRASS = {
  spring: inks(["#c6ec6a", "#7fc04a", "#478f3f", "#2b683a", "#1c4a32"]),
  summer: inks(["#b4dd58", "#69ad40", "#3a8038", "#235c34", "#17422d"]),
  autumn: inks(["#e6cf6a", "#b39c45", "#7d7436", "#544f2f", "#383527"]),
};
const TULIP = [
  inks(["#ffb09c", "#ee5450", "#c2333f", "#8a2439"]),
  inks(["#fff2a4", "#ffd03c", "#e39a2a", "#ad661f"]),
  inks(["#ffdcea", "#f890ba", "#ce5c94", "#8e3a72"]),
];
const POPPY = inks(["#ffa680", "#f04c38", "#c42d31", "#86202d"]);
const PISTIL = inks(["#3a2430", "#a9b45a"]);
const EAR = inks(["#fff0a8", "#f8cc5c", "#d99a36", "#a06a28"]);
const CAP = inks(["#ff9a78", "#e2483a", "#ac2c30", "#741f2a"]);
const STEM = inks(["#fff8ea", "#ecdcc2", "#c9b295", "#947d68"]);
const WOOD = inks(["#cda06b", "#8f6540", "#5f412b", "#402b1f"]);

/** Blades that bend to both sides. */
function blades(s, x, foot, high, tones, seed, n) {
  for (let i = 0; i < n; i++) {
    const side = (i / (n - 1)) * 2 - 1;
    const long = high * (1 - Math.abs(side) * 0.35) * (0.72 + chance(i, seed) * 0.34);
    const bend = side * long * 0.62 + (chance(i, seed, 2) - 0.5) * 6;
    for (let j = 0; j <= long; j++) {
      const f = j / long;
      const px = x + side * n * 0.55 + bend * f * f;
      const wide = f < 0.55 ? 3 : f < 0.85 ? 2 : 1;
      for (let k = 0; k < wide; k++)
        dot(s, px + k, foot - j, tones[clamp(Math.floor((1 - f) * 2.6 + k * 0.9 + (i % 3 === 0 ? 0.6 : 0)), 0, 4)]);
    }
  }
}

/** A stalk that bends a little to one side; its upper end is at x. */
const stalk = (s, x, foot, high, tones, bend = 0) => {
  for (let j = 0; j <= high; j++) {
    const px = x + bend * (1 - j / high) ** 2;
    dot(s, px, foot - j, tones[1]);
    dot(s, px + 1, foot - j, tones[3]);
  }
};

/** A long leaf with a fold in it, which grows up from the ground and leans over. */
function leaf(s, x, foot, long, bend, wide, tones) {
  for (let j = 0; j <= long; j++) {
    const f = j / long;
    const half = (wide / 2) * Math.sin(Math.PI * Math.min(1, 0.22 + f * 0.8)) ** 0.8;
    const mid = x + bend * f * f;
    for (let k = -Math.round(half); k <= Math.round(half); k++)
      dot(s, mid + k, foot - j, tones[k === 0 ? 3 : k < 0 ? (f > 0.45 ? 0 : 1) : 2]);
  }
}

// prettier-ignore
const CUP = [
  "..a...a...b..",
  ".aab.aab.bbc.",
  ".aabcaabbcbc.",
  "aabbcaabbccbd",
  "aabbcaabbbccd",
  "aabbcaabbbccd",
  "aabcaaabbbbcd",
  "aabcaaabbbbcd",
  "aabcaabbbbccd",
  "abbcaabbbbccd",
  ".bbcabbbbbcd.",
  ".cbbcabbbccd.",
  "..cbbbbbccd..",
  "...ccbbccd...",
  ".....ddd.....",
];
// prettier-ignore
const PAPER = [
  ".....aaabbb.....",
  "..aaaaabbbbbb...",
  ".aabaaabbbcbbcc.",
  "aabbbaabbbcbbbcc",
  "aabbbakkkkbbbccc",
  "abbbbkkykykbbbcd",
  "bbbcbkykkykbbccd",
  "bbccbbkkkkbbcccd",
  ".bbcccbbbbbcccd.",
  ".cbbbbcccccccdd.",
  "..ccbbbccccddd..",
  "....cccdddd.....",
];
/** The white spots of a toadstool: where they are on its cap (−1 … 1), and how big. */
const SPOTS = [
  [-0.5, -0.28, 0.17],
  [0.08, -0.62, 0.17],
  [0.46, -0.22, 0.2],
  [-0.12, -0.1, 0.13],
];
/** A blossom, with the middle of its lowest row on x/foot. */
const blossom = (s, rows, x, foot, tones) =>
  each(s, x - (rows[0].length >> 1), foot - rows.length + 1, rows[0].length, rows.length, (px, py) => {
    const letter = rows[py - Math.round(foot) + rows.length - 1][px - Math.round(x - (rows[0].length >> 1))];
    return letter === "." ? 0 : letter === "k" ? PISTIL[0] : letter === "y" ? PISTIL[1] : tones["abcd".indexOf(letter)];
  });

const PICTURES = {
  tulips(s, x, foot) {
    for (const [dx, long, bend, wide] of [
      [-6, 19, -9, 5],
      [6, 23, 8, 5],
      [15, 14, 9, 4],
    ])
      leaf(s, x + dx, foot, long, bend, wide, GRASS.spring);
    for (const [i, [dx, high, bend]] of [
      [-15, 15, 5],
      [1, 22, -2],
      [16, 12, -4],
    ].entries()) {
      stalk(s, x + dx, foot, high, GRASS.spring, bend);
      blossom(s, CUP, x + dx, foot - high, TULIP[i]);
    }
    leaf(s, x - 1, foot, 12, -7, 5, GRASS.spring);
  },
  meadow(s, x, foot) {
    blades(s, x, foot, 24, GRASS.spring, 3, 11);
    for (const [dx, up] of [
      [-10, 17],
      [8, 22],
    ]) {
      stalk(s, x + dx, foot, up, GRASS.spring);
      for (let a = 0; a < 9; a++)
        limb(
          s,
          x + dx,
          foot - up,
          1,
          x + dx + Math.cos((a / 9) * TAU) * 5,
          foot - up + Math.sin((a / 9) * TAU) * 4.4,
          1.3,
          SNOW.slice(0, 3),
          0,
        );
      oval(s, x + dx, foot - up, 2, 2, (px, py) => TULIP[1][py > foot - up ? 2 : 1]);
    }
  },
  poppies(s, x, foot) {
    blades(s, x + 2, foot, 17, GRASS.summer, 5, 9);
    for (const [dx, high, bend] of [
      [-12, 18, 6],
      [7, 25, -3],
    ]) {
      stalk(s, x + dx, foot, high, GRASS.summer, bend);
      blossom(s, PAPER, x + dx, foot - high + 2, POPPY);
    }
    // … and one that is still asleep
    stalk(s, x + 21, foot, 17, GRASS.summer, -7);
    oval(s, x + 23, foot - 16, 2.6, 3.4, (px, py, ax, ay) => GRASS.summer[ay > 0.55 ? 0 : ax > 0.2 ? 3 : 1]);
    dot(s, x + 23, foot - 13, POPPY[1]);
  },
  wheat(s, x, foot) {
    for (let i = 0; i < 7; i++) {
      const high = 22 + chance(i, 2) * 10;
      const top = x + (i - 3) * 6 + (chance(i, 3) - 0.3) * 8;
      line(s, x + (i - 3) * 4, foot, top, foot - high, EAR[2]);
      for (let j = 0; j < 11; j++) {
        const y = foot - high + j - 2;
        const wide = j < 2 || j > 8 ? 1 : 2;
        bar(s, top - wide + 1, y, wide * 2, 1, (px) => EAR[px < top ? (j % 3 === 0 ? 0 : 1) : j % 3 === 2 ? 3 : 2]);
        if (j % 2) dot(s, top + (j % 4 === 1 ? 3 : -2), y - 2, EAR[1]);
      }
    }
  },
  grass: (s, x, foot) => blades(s, x, foot, 25, GRASS.summer, 8, 12),
  dry: (s, x, foot) => blades(s, x, foot, 24, GRASS.autumn, 11, 11),
  toadstool(s, x, foot) {
    blades(s, x + 13, foot, 15, GRASS.autumn, 13, 7);
    bar(s, x - 4, foot - 14, 9, 15, (px) => STEM[clamp((px - x + 4) >> 1, 0, 3)]);
    oval(s, x, foot - 14, 14, 11, (px, py, ax, ay) => {
      if (ay > 0.18) return ay < 0.34 && Math.abs(ax) < 0.86 ? STEM[2] : 0;
      if (SPOTS.some(([bx, by, r]) => Math.hypot(ax - bx, (ay - by) * 0.8) < r)) return STEM[ax > 0.3 ? 1 : 0];
      return tone(CAP, clamp(0.34 + ax * 0.34 + ay * 0.3 + 0.1, 0, 0.99), px, py, 0.4);
    });
  },
  post(s, x, foot) {
    bar(
      s,
      x - 5,
      foot - 26,
      10,
      27,
      (px, py) => WOOD[clamp(Math.floor((px - x + 5) / 3) + (chance(px, py >> 3) > 0.86 ? 1 : 0), 0, 3)],
    );
    bar(s, x - 24, foot - 17, 48, 5, (px, py) => WOOD[py - foot + 17 < 1 ? 0 : py - foot + 17 < 3 ? 1 : 2]);
    each(s, x - 26, foot - 34, 53, 20, (px, py) => {
      const d = Math.abs(px - x + 0.5);
      const top = d < 7 ? foot - 32 + (d / 7) ** 2 * 3 : foot - 20 + Math.sin(px / 3) * 0.7;
      const under = d < 7 ? foot - 26 : foot - 17;
      if (py < top || py >= under || d > 24) return 0;
      return SNOW[py >= under - 1 ? 3 : py > top + 2 ? 1 : 0];
    });
  },
  drift(s, x, foot) {
    for (const [dx, long, bend] of [
      [-8, 25, -6],
      [-3, 29, 3],
      [3, 21, 8],
    ]) {
      line(s, x + dx, foot, x + dx + bend, foot - long, WOOD[2]);
      line(s, x + dx + bend * 0.5, foot - long * 0.5, x + dx + bend * 0.5 + 6, foot - long * 0.5 - 7, WOOD[2]);
    }
    each(s, x - 27, foot - 14, 55, 15, (px, py) => {
      const f = Math.abs(px - x) / 27;
      if (f >= 1 || py < foot - 13 * Math.sqrt(1 - f * f) * (0.86 + 0.14 * Math.sin(px / 4))) return 0;
      return tone(SNOW, clamp(0.06 + ((px - x) / 27) * 0.2 + ((py - foot + 13) / 13) * 0.5, 0, 0.9), px, py, 0.6);
    });
  },
};
const OF_SEASON = {
  spring: ["tulips", "meadow", "tulips"],
  summer: ["poppies", "wheat", "grass", "poppies"],
  autumn: ["dry", "toadstool", "dry"],
  winter: ["drift", "post"],
};
const SIZE = { w: 62, h: 42, foot: 38 };

/**
 * The pictures of the front layer.
 * @param {object} home
 * @param {object} road
 * @returns {Generator<void, {list: Array<{canvas: HTMLCanvasElement, x: number}>}>} `x` = the picture's left edge in the
 *   places of its own layer; on the screen that is `x − camera.x * PACE`, with its lower edge at the bottom.
 */
export function* paintFront({ W, night }, road) {
  const pictures = {};
  for (const [season, names] of Object.entries(OF_SEASON))
    for (const name of new Set(names)) {
      const s = createSheet(SIZE.w, SIZE.h, 0, 0);
      PICTURES[name](s, SIZE.w >> 1, SIZE.foot);
      trace(s, (c) => (SNOW.includes(c) ? SNOW[4] : blend(c, INK, 0.66)));
      const { dark } = PAINTS[season];
      for (let i = 0; i < s.px.length; i++) if (s.px[i] && night) s.px[i] = dark(s.px[i]);
      pictures[name] = canvasOf(s);
      yield;
    }
  const own = (x) => W / 2 + (x - W / 2) * PACE; // where a place of the road is in this layer
  const list = [];
  const { spring, summer, autumn, winter, lip } = road.at;
  for (const [season, from, to] of [
    ["spring", spring + 30, summer],
    ["summer", summer, autumn],
    ["autumn", autumn, winter],
    ["winter", winter, lip - 60],
  ]) {
    const names = OF_SEASON[season];
    for (let x = own(from) + 20, i = 0; x < own(to) - 30; x += 110 + chance(i, Math.round(from)) * 120, i++) {
      // the bridge has to be seen when the wagon is on it
      const gap = x + SIZE.w / 2 - own(road.brook.x);
      if (Math.abs(gap) < 74) x += 74 - gap;
      list.push({ canvas: pictures[names[i % names.length]], x: Math.round(x) });
    }
  }
  return { list };
}
