/* ====================================================================
   CROP ART — the drawings behind crops.js
   --------------------------------------------------------------------
   Framework-free data. One letter is one pixel: 1 … 5 are a plant's own
   green and a … e its fruit, both from light to dark, w is where it gleams,
   everything else is explained by `ink`. Rows of one drawing are all the
   same length; the middle column of a plant is where it comes out of the
   soil. The dark line around everything is drawn by stencil.js.
   ==================================================================== */

import { LEAF, STRAW, WOOD } from "./palette.js";
import { inks, pens } from "./stencil.js";

/* ---- pens: light … dark, and the line around them ---- */

const GREEN = pens(LEAF, "#14381d");
const COOL = pens(["#dff6d2", "#a5dba8", "#65b087", "#3a7f6b", "#235852"], "#123836"); // cabbages, leeks
const DEEP = pens(["#b7e070", "#69b34d", "#3b8543", "#245f38", "#16432c"], "#0c2a1f");
const KALE = pens(["#c9ecb9", "#84c795", "#4d987b", "#2f7063", "#1d4e49"], "#10312f"); // on top of the sprouts
const SAGE = pens(["#e6edbd", "#b7cb8a", "#86a46b", "#5a7b50", "#3a573d"], "#203629"); // lavender
const DUSTY = pens(["#e2f0a4", "#a9cf76", "#72a35b", "#4a7a49", "#305641"], "#1a3529"); // aubergines
const HEART = pens(["#f6fcc8", "#d3ef98", "#9fd67c", "#66b06b", "#3f875c"], "#1f4a3c"); // inside a cabbage
const SPROUT = pens(["#e8f8b4", "#b3de7c", "#78ba5c", "#498b54", "#2b6348"], "#143830");
const RADISH = pens(["#ffcfe0", "#ff83ae", "#e83c7d", "#b3215d", "#7c1747"], "#4a0d30");
const BERRY = pens(["#ffc6be", "#ff6d73", "#e92c45", "#b51938", "#821131"], "#4e0d26");
const TOMATO = pens(["#ffc7a4", "#ff7a55", "#ea4029", "#b92425", "#841725"], "#4d0e1d");
const SUN = pens(["#fff4a6", "#ffda3d", "#fbb118", "#da800e", "#a0540a"], "#5b2f08");
const SEEDS = pens(["#c08146", "#8c512b", "#5e331e", "#412110"], "#2f1609");
const ORANGE = pens(["#ffdf9e", "#ffb347", "#f58722", "#cd5d15", "#973f0f"], "#592309");
const CARROT = pens(["#ffd7a0", "#ffa04a", "#f57720", "#cb5013", "#96380d"], "#561f09");
const GOLD = pens(STRAW, "#4b2d0d");
const WHEAT = pens(["#fff0b0", "#fbd566", "#eeb23c", "#c98526", "#8f5a18"], "#4b2d0d");
const GREEN_WHEAT = pens(["#f4f3b0", "#d9e27a", "#abc957", "#7ca23f", "#527d32"], "#25441f");
const MELON = pens(["#e0f59a", "#a6d75c", "#57a340", "#2f7437", "#1b4d2c"], "#0f3020");
const FLESH = pens(["#ffb3a6", "#ff6f6c", "#ec4152", "#c22a45"], "#5b1026");
const GRAPE = pens(["#ecd0ff", "#b684e4", "#824ac0", "#592e92", "#3b1d68"], "#2a154e");
const CAP = pens(["#fbe3b6", "#dfa76b", "#b77743", "#87522d", "#5d361f"], "#392012");
const STALK = pens(["#fffaf0", "#f3e3c3", "#d8bd92", "#a98a60"], "#5a442e");
const PETAL = pens(["#ffffff", "#fbf2f4", "#e8d2de", "#c4a4bd", "#8f7391"], "#574461");
const BEET = pens(["#ffb0cd", "#dd4d87", "#aa2463", "#7b154a", "#530e36"], "#4a0d30");
const PURPLE = pens(["#e0c3f4", "#9c65c4", "#6b3a98", "#48246f", "#311750"], "#2a1446");
const ONION = pens(["#ffecbf", "#f4c069", "#d99038", "#aa6220", "#774117"], "#48260e");
const POTATO = pens(["#f8e0b4", "#dcb277", "#b9884f", "#8d6236", "#644224"], "#3c2614");
const BLUE = pens(["#dfe9ff", "#93adf0", "#5876d3", "#3d52a7", "#29367c"], "#181f50");
const LILAC = pens(["#efdeff", "#c7a6f4", "#9b77df", "#7353ba", "#523892"], "#32215e");
const TULIP = pens(["#ffd9d6", "#ff8d92", "#f24e6c", "#c52f58", "#8e1f49"], "#54122f");
const LEEK = pens(["#ffffff", "#f2f7e6", "#d3e0c0", "#9db48c"], "#4c6148");
const TIMBER = pens(WOOD, "#2f1a0f");
const EGG = pens(["#fff6e6", "#f8dcb8", "#e8bd8e", "#c9946a", "#9a6a4b"], "#5a3a28");
const PEAR = pens(["#f8f7a4", "#dbe25a", "#b3c23a", "#86962a", "#5d6b20"], "#374014");
const GLASS = pens(["#ffffff", "#eef6fa", "#cfdfe8", "#a3bccb", "#7793a6"], "#3f566a");
const CHEESE = pens(["#fff3ac", "#ffdc63", "#f5bd3a", "#d8922a", "#a4661e"], "#5b3611");
const CRUST = pens(["#ffdf9f", "#eeab55", "#cd7d33", "#9c5524", "#6d371a"], "#40200f");
const POD = pens(["#e2f891", "#b2e058", "#7cc03d", "#4c9135", "#2d672d"], "#163c1e");
/** Fruit that isn't ripe yet. */
const UNRIPE = pens(["#f1f5b0", "#cbdf72", "#97bf4c", "#669739", "#436f2f"], "#25441f");
const WHITE = pens(["#ffffff"]);

const L = "12345";
const F = "abcde";
/** White blossoms with a yellow heart. */
const BLOSSOM = inks("W", PETAL, "V", SUN.slice(1));

/* ---- parts of the bigger plants ---- */

/** A stalk: the same row, over and over. */
const column = (row, n) => Array(n).fill(row);

// One row per line, so the drawings stay drawings:
// prettier-ignore
const LEAVES = {
  bigLeft: [
    "  112  ",
    " 122233",
    "1222334",
    "2233344",
    " 23444 ",
    "  34   ",
  ],
  bigRight: [
    " 1122 ",
    "122233",
    "322334",
    "433344",
    "  3444",
    "   44 ",
  ],
  left: [
    " 122 ",
    "12233",
    " 2344",
  ],
  right: [
    " 112 ",
    "32233",
    " 4334",
  ],
  // what bushes are made of: leaves that point somewhere
  up: [
    " 1 ",
    "122",
    "123",
    "123",
    " 3 ",
  ],
  upLeft: [
    "11  ",
    "1223",
    "2234",
    " 344",
  ],
  upRight: [
    "  12",
    "1223",
    "2334",
    "344 ",
  ],
  downLeft: [
    "  12",
    " 123",
    "1234",
    "234 ",
  ],
  downRight: [
    "12  ",
    "1223",
    "2334",
    " 344",
  ],
  front: [
    " 122 ",
    "12123",
    "12134",
    " 234 ",
    "  4  ",
  ],
  // vine leaves have lobes
  vine: [
    " 1 1 ",
    "12222",
    "22123",
    " 2334",
    "  4  ",
  ],
  // those on top of the Brussels sprouts are like paddles
  paddleUp: [
    " 1 ",
    "122",
    "123",
    "213",
    "213",
  ],
  paddleLeft: [
    " 122 ",
    "12123",
    "22212",
    " 3321",
  ],
  paddleRight: [
    " 122 ",
    "12213",
    "21133",
    "1344 ",
  ],
  paddleDown: [
    "  122",
    " 1212",
    "12123",
    "2133 ",
    " 34  ",
  ],
  paddleFar: [
    "122 ",
    "2123",
    "2213",
    " 334",
  ],
  // the long blades of the corn
  bladeLeft: [
    "  1122 ",
    " 122332",
    "12   33",
    "2     3",
    "2      ",
    "3      ",
  ],
  bladeRight: [
    "  122  ",
    " 223332",
    "233   3",
    "3     3",
    "      4",
    "      4",
  ],
};

/** The dark inside of a bush: what shows between its leaves. An odd number of columns. */
const core = (w, h) =>
  Array.from({ length: h }, (_, y) => {
    const side = Math.round(((w - 1) / 2) * Math.sqrt(1 - ((2 * y + 1) / h - 1) ** 2));
    const beside = " ".repeat((w - 1) / 2 - side);
    return beside + "4".repeat(2 * side + 1) + beside;
  });

/** Leaves on a bush, each one set off from those behind it: [which one, x, y]. */
const leaves = (seam, ...places) => places.map(([which, x, y]) => [LEAVES[which], x, y, { seam }]);

/** A stick that leans: h rows high, from column `from` at the top to column `to` at the bottom. */
const slant = (letter, h, from, to) =>
  Array.from({ length: h }, (_, y) =>
    letter.padStart(Math.round(from + ((to - from) * y) / (h - 1)) + 1).padEnd(Math.max(from, to) + 1),
  );

const SUNFLOWER_INK = inks(L, GREEN, F, SUN, "ABCD", SEEDS);

/** What is harvested of it. */
// prettier-ignore
const SUNFLOWER_CUT = [
  "     a   b     ",
  "  a  ab ab  b  ",
  "  ba ababb bb  ",
  "  bbabbbbbbbc  ",
  "   bbcccccbb   ",
  "aabbcCBBCCcbbbc",
  " abbCBABCBCcbb ",
  "  bcBABCBCDcb  ",
  " abcBBCBCCDcbb ",
  "abbbCCBCCDDcbbc",
  "   bcCCCDDccc  ",
  "  bbbcccccccb  ",
  "  bb cbbcbb cc ",
  "  b  bb cc  c  ",
  "     b   c     ",
];

// prettier-ignore
const SUNFLOWER_HEAD = [
  "    a   b    ",
  "  a ba ab b  ",
  "  bababbabc  ",
  " abbcccccbbb ",
  "  acCCCCCcb  ",
  "aabCBACBCCcbb",
  " bcCABCBCDcc ",
  "babCBCBCDDcbc",
  "  bcCBCDDcc  ",
  "  bbcDDDcccc ",
  " bb cbccbc c ",
  "  b bc cc c  ",
  "    c   d    ",
];

/** It is about to open. */
// prettier-ignore
const SUNFLOWER_BUD = [
  "  b a b  ",
  " abbabbb ",
  " 2bbbbc3 ",
  "122bbc233",
  "112232334",
  " 1223334 ",
  "  22344  ",
  "   334   ",
];

/** The top of a stalk that still grows. */
// prettier-ignore
const TIP = [
  "  1 2  ",
  " 12223 ",
  "1223334",
  " 23344 ",
  "  344  ",
];

/** The leaves of a sunflower that grows taller than a man: [which one, x, how far up on its stalk]. */
const UP_THE_STALK = [
  ["left", 2, 6],
  ["bigRight", 9, 11],
  ["bigLeft", 0, 15],
  ["right", 9, 19],
  ["left", 2, 23],
  ["bigRight", 9, 30],
  ["bigLeft", 0, 34],
];

/** One of those, h pixels high: only the stalk gets longer, a leaf stays where it is. `top` is `x` from the left. */
const tallSunflower = (h, top, x) => ({
  size: [15, h],
  parts: [
    [column("34", h - top.length + 1), 7, top.length - 1],
    ...UP_THE_STALK.filter(([, , up]) => up <= h - top.length + 1).map(([which, at, up]) => [
      LEAVES[which],
      at,
      h - up,
    ]),
    [top, x, 0],
  ],
});

// prettier-ignore
const TOMATO_BALL = [
  " 4 4 ",
  "ab4bc",
  "awbcd",
  "bbccd",
  " cdd ",
];

// prettier-ignore
const COB = [
  "  S  ",
  " sSs ",
  " aab ",
  "1abac",
  "2aabc",
  "2bab3",
  "2aab4",
  " 2bc4",
  "  34 ",
];

// prettier-ignore
const GRAPES = [
  "ababab",
  "bcbcbd",
  " abab ",
  " bcbd ",
  " aab  ",
  " bcd  ",
  "  d   ",
];

// prettier-ignore
const FEW_GRAPES = [
  "abab ",
  "bcbcd",
  " abc ",
  " bcd ",
  "  d  ",
];

// prettier-ignore
const AUBERGINE = [
  " 23 ",
  "2334",
  "ab4c",
  "awbd",
  "abbd",
  "abcd",
  "bbcd",
  " cd ",
];

// prettier-ignore
const BELL_PEPPER = [
  "  3  ",
  " 234 ",
  "abdbc",
  "awdbd",
  "abdbd",
  "bbdcd",
  " c d ",
];

// prettier-ignore
const OPEN_POD = [
  "  3 ",
  " cd ",
  "cwad",
  "cbed",
  "cwad",
  "cbed",
  "cwad",
  " bed",
  "  d ",
];

// prettier-ignore
const CABBAGE_LEAVES = {
  left: [
    "12     ",
    "2122   ",
    "22132  ",
    "322132 ",
    " 332213",
    "  43331",
  ],
  right: [
    "     23",
    "   3324",
    "  33244",
    " 332434",
    "3324344",
    "324344 ",
  ],
};

/** The old wood of a vine. */
// prettier-ignore
const TRUNK = [
  " BC  ",
  " BCD ",
  "  BCD",
  "  BC ",
  " BCD ",
  " BC  ",
  " BCD ",
  "  BCD",
  "  BCD",
  "  BC ",
  " BBCD",
  " BCCD",
  "BBCCD",
];

// prettier-ignore
const LITTLE_SPROUT = [
  "aab",
  "abc",
  "bcd",
];

// prettier-ignore
const LITTLE_BERRY = [
  "abb",
  "bec",
  "ccd",
];

// prettier-ignore
const TUBER = [
  " aab ",
  "awbbc",
  "abcbd",
  " bcd ",
];

// prettier-ignore
const EAR = [
  " a ",
  "aab",
  "bcd",
  "aab",
  "bcd",
  "aab",
  "bcd",
  " c ",
];

/**
 * Wheat: fat ears on thin stalks, golden or still green.
 * @param {import("./stencil.js").Pen[]} tones
 * @param {number} h
 * @param {Array<[number, number]>} front Where the ears are …
 * @param {Array<[number, number]>} [behind] … and those that look out between them.
 */
function wheat(tones, h, front, behind = []) {
  const near = inks("abcd", tones);
  const far = inks("abcd", tones.slice(1));
  return {
    size: [11, h],
    parts: [
      ...behind.map(([x, y]) => [column("c", h - y - 7), x + 1, y + 7, { ink: far }]),
      ...behind.map(([x, y]) => [EAR, x, y, { ink: far }]),
      [["c   ", "c   ", "c   ", "c   ", "bc  ", " c  ", " bc ", "  c "], 1, h - 8, { ink: near }],
      [column("b", 11), 5, h - 11, { ink: near }],
      [["  c", "  c", "  c", " cc", " c ", " c ", "cc "], 7, h - 7, { ink: near }],
      ...front.map(([x, y]) => [EAR, x, y, { ink: near, seam: tones[4] }]),
    ],
  };
}

const TINY_DAISY = [" W ", "WVW", " W "];
const PEA_BLOSSOM = ["WW ", "WVW", " W "];

/* ---- the drawings ---- */

// prettier-ignore
export const ART = {
  /* roots and bulbs */

  radish: {
    ink: inks(L, GREEN, F, RADISH, "w", WHITE, "WV", STALK),
    stages: [
      [
        "12 12",
        " 232 ",
        "  3  ",
      ],
      [
        " 12 12 ",
        "1223223",
        " 23 34 ",
        "  234  ",
        "   3   ",
      ],
      [
        "  1   2  ",
        " 122 122 ",
        "1223 2233",
        " 23423344",
        "  33434  ",
        "   234   ",
        "   24    ",
      ],
      [
        "  12   1 ",
        " 1223 122",
        "122332234",
        "223342344",
        " 23342345",
        "  334345 ",
        "   2342  ",
        "   abc   ",
        "  bbccd  ",
      ],
      [
        "  12   1 ",
        " 1223 122",
        "12234 223",
        "223341234",
        " 23342345",
        "  334345 ",
        "   4345  ",
        "  aabbc  ",
        " awbbccd ",
        " bbbccdd ",
      ],
    ],
    fruit: [
      "  112   12   ",
      " 12233 1223  ",
      " 22334 2234  ",
      "  2334123344 ",
      "   334433444 ",
      "    34444    ",
      "  aaab4bccd  ",
      " aawwbbbccdd ",
      " awwbbbbccdd ",
      " abbbbbbccde ",
      " bbbbbbcccdd ",
      "  bbbbccddd  ",
      "   VWbcVV    ",
      "     WV      ",
    ],
  },

  carrot: {
    ink: inks(L, GREEN, F, CARROT, "w", WHITE),
    stages: [
      [
        "1   2",
        " 2 3 ",
        "  3  ",
      ],
      [
        "  1 2  ",
        "1 2 3 2",
        "12 2 23",
        " 22 33 ",
        "  233  ",
        "   3   ",
      ],
      [
        "    1    ",
        " 1 122 2 ",
        "12 123 23",
        " 12123 23",
        " 12223233",
        "1 223333 ",
        "1223 3334",
        " 2334344 ",
        "   34    ",
      ],
      [
        "     1     ",
        "    122  2 ",
        " 1  123 23 ",
        "1221122 223",
        " 12312 2333",
        "  12232233 ",
        "1222323 333",
        " 2334334334",
        "   33434   ",
        "    abc    ",
        "   abbcd   ",
      ],
      [
        "     1     ",
        "    122  2 ",
        " 1  123 23 ",
        "1221122 223",
        " 12312 2333",
        "  12232233 ",
        " 1 223233 2",
        "1222323 333",
        " 2334334334",
        "   33434   ",
        "   aab4c   ",
        "  awbbbcd  ",
        "  abbbccd  ",
        "  bbccbcd  ",
      ],
    ],
    fruit: [
      "         1  2 ",
      "     1  12 12 ",
      "     12 1223 2",
      "      122 2323",
      "     aab23334 ",
      "    awbbb4334 ",
      "   aawbbbc33  ",
      "   abbcbbcd   ",
      "  abbbbbcdd   ",
      "  bcbbbccd    ",
      " bbbcbcdd     ",
      " bbbccdd      ",
      "bbccdd        ",
      "cdd           ",
    ],
  },

  beetroot: {
    ink: inks(L, GREEN, F, BEET, "w", WHITE),
    stages: [
      [
        "12 12",
        " b3c ",
        "  c  ",
      ],
      [
        "  1  2 ",
        " 122 23",
        "12b323 ",
        " 2b3c4 ",
        "  bcc  ",
        "   c   ",
      ],
      [
        "   12    ",
        "  122  1 ",
        " 122b3122",
        " 22b34b23",
        "  3b4b34 ",
        "   bbc3  ",
        "   bcc   ",
        "    c    ",
      ],
      [
        "   12   1  ",
        "  1223 122 ",
        " 1223b 2233",
        " 22b34 2b34",
        " 223b422b34",
        "  23b423b4 ",
        "   34b4b4  ",
        "    bb4    ",
        "    bbc    ",
        "   abbcc   ",
        "  abbbccd  ",
      ],
      [
        "   12   1  ",
        "  1223 122 ",
        " 1223b 2233",
        " 22b34 2b34",
        " 223b422b34",
        "  23b423b4 ",
        "   34b4b4  ",
        "    bb4    ",
        "   abbbc   ",
        "  awbbbcc  ",
        " aawbbbccd ",
        " abbbbbccd ",
        " bbbbbccdd ",
      ],
    ],
    fruit: [
      "  12     12  ",
      " 1223   1223 ",
      " 22b33 122b34",
      "  23b34 2b34 ",
      "   33b3b344  ",
      "    3bbb4    ",
      "   aabbbcc   ",
      "  awwbbbccd  ",
      " aawbbbbcccd ",
      " abbbbbbccdd ",
      " bbbbbbcccdd ",
      " cbbbbcccdde ",
      "  cccccddde  ",
      "    cccdd    ",
      "      cd     ",
      "       c     ",
    ],
  },

  onion: {
    ink: inks(L, COOL, F, ONION, "w", WHITE, "V", STALK.slice(1)),
    stages: [
      [
        "1  2 ",
        " 2 3 ",
        "  3  ",
      ],
      [
        "   1   ",
        "1  2  2",
        "12 2 23",
        " 2233  ",
        "  233  ",
      ],
      [
        "   1     ",
        "   12  2 ",
        "1  12  23",
        "12 12 123",
        " 21222 3 ",
        " 122223  ",
        "  2233   ",
        "   234   ",
        "   234   ",
      ],
      [
        "   1     ",
        "   12    ",
        "   12  2 ",
        "1  12  23",
        "12 12 123",
        "12 122 23",
        " 12122 23",
        " 1222223 ",
        "  12223  ",
        "   123   ",
        "   abc   ",
        "  abbcd  ",
        "  bbccd  ",
      ],
      [
        "   1     ",
        "   12    ",
        "   12  2 ",
        "1  12  23",
        "12 12 123",
        "12 122 23",
        " 12122 23",
        " 1222223 ",
        "  12223  ",
        "   123   ",
        "   abc   ",
        "  aabcd  ",
        " awbbccd ",
        " abcbcbd ",
        " bbcbcdd ",
      ],
    ],
    fruit: [
      "     1  2    ",
      "     12 3    ",
      "      223    ",
      "     bbcd    ",
      "     abcd    ",
      "    abbccd   ",
      "  aabbcbccd  ",
      " aawbbcbbccd ",
      "aawbbbcbbbccd",
      "awbbbccbbbcdd",
      "abbbbcbbbbcdd",
      "bbbbbcbbbccdd",
      " bbbbcbbbcdd ",
      "  cbbbcccdd  ",
      "    VccVV    ",
      "    V  V V   ",
    ],
  },

  potato: {
    ink: { ...inks(L, GREEN, F, POTATO, "w", WHITE), ...BLOSSOM },
    stages: [
      [
        " 1 2 ",
        "12323",
        " 233 ",
      ],
      [
        "  1 2  ",
        " 12223 ",
        "1223223",
        " 23334 ",
        "   3   ",
      ],
      {
        size: [11, 8],
        parts: [
          [core(7, 5), 2, 3],
          ...leaves(GREEN[3], ["up", 4, 0], ["upLeft", 1, 1], ["upRight", 6, 1], ["left", 0, 4], ["right", 6, 4], ["front", 3, 3]),
        ],
      },
      {
        size: [15, 11],
        parts: [
          [core(11, 7), 2, 4],
          ...leaves(GREEN[3], ["up", 6, 1], ["upLeft", 2, 2], ["upRight", 9, 2], ["left", 0, 5], ["right", 10, 5], ["front", 5, 4]),
          ...leaves(GREEN[3], ["downLeft", 1, 7], ["downRight", 10, 7], ["front", 3, 6], ["front", 8, 6]),
          [TINY_DAISY, 3, 0],
          [TINY_DAISY, 9, 0],
          [TINY_DAISY, 12, 3],
        ],
      },
      {
        size: [15, 13],
        parts: [
          [core(11, 7), 2, 3],
          ...leaves(GREEN[3], ["up", 6, 1], ["upLeft", 2, 2], ["upRight", 9, 2], ["left", 0, 5], ["right", 10, 5], ["front", 5, 5]),
          [TINY_DAISY, 3, 0],
          [TINY_DAISY, 11, 0],
          [TUBER, 0, 9, { seam: POTATO[4] }],
          [TUBER, 10, 9, { seam: POTATO[4] }],
          [TUBER.slice(0, 3), 5, 10, { seam: POTATO[4] }],
        ],
      },
    ],
    fruit: [
      "       bbbc    ",
      "     bbbbccd   ",
      "   aaabbbbccd  ",
      "  aawbbbbbcccd ",
      " aawbbbdbbbccd ",
      " abbbbbbbbbccdd",
      " abbdbbbbbdccdd",
      " bbbbbbbbbbccdd",
      " bbbbbbbdbccdd ",
      "  bbcbbbbccdd  ",
      "   ccbccccdd   ",
      "     dddddd    ",
    ],
  },

  leek: {
    ink: inks(L, COOL, "abcd", LEEK),
    stages: [
      [
        "1   2",
        "12 23",
        "  3  ",
      ],
      [
        "1  1   ",
        "12 2 23",
        " 2223  ",
        "  233  ",
        "   3   ",
      ],
      [
        "    1    ",
        " 11 12 2 ",
        "1 22121 3",
        "2  212 23",
        " 112223 4",
        "1 2 2233 ",
        "2  222 3 ",
        "   123   ",
        "   123   ",
        "   223   ",
      ],
      [
        "    1      ",
        "    12  2  ",
        " 11 12 122 ",
        "1 221212  3",
        "2  212223 4",
        "  1122233  ",
        " 12212233  ",
        "12 21223333",
        "2  212233 4",
        "   12234  4",
        "   12234   ",
        "   a2235   ",
        "   aa2cd   ",
        "   aabcd   ",
      ],
      [
        "     1       ",
        "     12   2  ",
        "  11 12  123 ",
        " 122212 122 3",
        "12  2122223 3",
        "2   122223  4",
        "3 1 122233   ",
        " 1222122322  ",
        "12 221223233 ",
        "2   2222333 4",
        "3   12233   4",
        "    12234    ",
        "    a2235    ",
        "    aa2cd    ",
        "    aabcd    ",
        "    aabcd    ",
        "    aabcd    ",
        "    abbcd    ",
      ],
    ],
    fruit: [
      "     1       ",
      "  11 12  22  ",
      " 122212 122 3",
      "12  2122223 3",
      "2   122223  4",
      "  1 122233   ",
      " 1222122322  ",
      "12 221223233 ",
      "2   222233  4",
      "    12234    ",
      "    b2234    ",
      "    ab2cd    ",
      "    aabcd    ",
      "    aabcd    ",
      "   aabbccd   ",
      "    d c d    ",
    ],
  },

  /* what lies on the ground */

  strawberry: {
    ink: { ...inks(L, GREEN, F, BERRY, "w", WHITE, "y", GOLD, "gh", UNRIPE), ...BLOSSOM },
    stages: [
      [
        " 122 ",
        "12 23",
        "  3  ",
      ],
      [
        "  122  ",
        " 1 3 2 ",
        "122 223",
        " 23 34 ",
        "   3   ",
      ],
      [
        "    122    ",
        " 12 223 12 ",
        "1222342223 ",
        " 2334 23344",
        "  34 3 344 ",
        "    343    ",
      ],
      [
        "     112  W  ",
        " 122 1222WVW ",
        "12223223342W2",
        "2W33422342234",
        "WVW4344334443",
        "2W34334 3hh3 ",
        " gh  343 gh  ",
        "      3      ",
      ],
      [
        "     112  W  ",
        " 122 1222WVW ",
        "1222322334W23",
        "2233422342234",
        "3443344334443",
        "abbc4334 abbc",
        "bybd5abbcbybd",
        " cd  bybd cd ",
        "      cd     ",
      ],
    ],
    fruit: [
      "      23     ",
      "  12  23 12  ",
      "  122223223  ",
      " ab2233334cc ",
      " awb3b34b4cd ",
      "awwbbbybbccdd",
      "awybbbbbbycdd",
      "abbbbybbbccdd",
      " bbbbbbbyccd ",
      " bybbybbbcdd ",
      "  bbbbbbccd  ",
      "   bbybccd   ",
      "    bbcdd    ",
      "     bcd     ",
    ],
  },

  pumpkin: {
    ink: inks(L, GREEN, F, ORANGE, "w", WHITE, "fghi", UNRIPE, "yz", SUN.slice(1)),
    stages: [
      [
        "11   12",
        "1223223",
        " 23 34 ",
        "   3   ",
      ],
      [
        "  112    ",
        " 12223 1 ",
        "1222334 3",
        "2233443 3",
        " 344 343 ",
        "    34   ",
      ],
      [
        "   112         ",
        "  12223   112  ",
        " 1222334 12223 ",
        " 22334432223344",
        "  34434 3334 44",
        "    344yz4  3  ",
        " 3    34z  3   ",
        "  333334333    ",
      ],
      [
        "         34        ",
        "   112   34    2   ",
        " 1122233334   2 3  ",
        "12223334fghgg   3  ",
        " 2334 ffhfgghgh 4  ",
        "  34 ffhgfgghghh4  ",
        "  3 ffghgfgghgihi  ",
        " 3  fgghgfgghgihi  ",
        "  33ggghgggghgihi  ",
        "     gghhgggihih   ",
        "       hihhihi     ",
      ],
      [
        "         344       ",
        "   112    34    2  ",
        " 1122233  334  2 3 ",
        "122233aab344bc   3 ",
        " 233aacacabbcbbdc4 ",
        "  3aabcacabbbdbdcc ",
        "  aabcabcawbbdbcdcd",
        "  abbcabcabbbdbcdcd",
        "  abbcabdabbbdbcdcd",
        "  bbbcbbdbbbbdccdcd",
        "  bbcdbbdbbbcdccdcd",
        "   bcbdbdbbbcdcdcd ",
        "    ccdcdcccdcddd  ",
        "      dcdcccded    ",
      ],
    ],
    fruit: [
      "        44     ",
      "  112   34     ",
      " 12223  334    ",
      " 22334a334bb 2 ",
      "  3aacabbcbbc3 ",
      " aacabcabbdbdc ",
      "abcabcawbbdbcdc",
      "abcabdawbbdbcdc",
      "abcabdabbbdbcdd",
      "bbcbbdbbbbdccdd",
      "bbdbbdbbbcdccdd",
      " bcdbdbbbcdcdd ",
      "  cddcdccddcd  ",
      "    dddcddd    ",
    ],
  },

  melon: {
    ink: { ...inks(L, GREEN, F, MELON, "w", WHITE, "yz", SUN.slice(1), "RST", FLESH, "P", pens(["#f3ffd9"], "#3f6b34"), "k", pens(["#4a1a22"])) },
    stages: [
      [
        "12  12 ",
        " 23 23 ",
        "  234  ",
      ],
      [
        "   12    ",
        " 1 223 1 ",
        "122 34223",
        " 2334 34 ",
        "   343   ",
        "    3    ",
      ],
      [
        "    12     yz  ",
        "  1 223   yz2  ",
        " 122 33 1 122  ",
        "1223342312233 4",
        " 2334 233343  4",
        "  3  34  34  3 ",
        "   3333333334  ",
      ],
      [
        "   12              ",
        " 1 223  2          ",
        "122 332 3    yz    ",
        " 2333434aabbbbz2   ",
        "  34 adddddddddc 3 ",
        "  3 aabbabbbbbccc3 ",
        "   3addddddddddddc ",
        "    bbbbbbbbbbcccd ",
        "     ddddddddddde3 ",
        "       cccccddd    ",
      ],
      [
        "   12              ",
        " 1 223  3          ",
        "122 332 aaabbb     ",
        " 23334aadddddddb   ",
        "  34 addabbbbbddcc ",
        "  3 aabbwabbbbbbbcc",
        "    abddddddddddddc",
        "   3addbabbbbbbcddd",
        "    bbbbbbbbbbbcccd",
        "    bdddddddddddddd",
        "     cddcbbbcccddd ",
        "      cceeeeeeee   ",
      ],
    ],
    fruit: [
      " RRRRRSSSSSSSS ",
      "4PRRSSSSSSSSTP5",
      "3PRSkSSkSSkSTP5",
      "3PPSSSSSSSSTPP5",
      " 3PRSkSSkSTTP5 ",
      " 33PSSSSSSTPP5 ",
      "  33PPSSTPP55  ",
      "   333PPP555   ",
      "     33455     ",
    ],
  },

  cabbage: {
    ink: { ...inks(L, COOL, F, HEART) },
    stages: [
      [
        "12 12",
        " 232 ",
        "  3  ",
      ],
      [
        "  12   ",
        "122 122",
        "2233233",
        " 23334 ",
        "   3   ",
      ],
      {
        size: [11, 7],
        parts: [
          [[" 1 2 ", "12123", "12123", "22133"], 3, 0],
          [CABBAGE_LEAVES.left.slice(1), 0, 2, { seam: COOL[4] }],
          [CABBAGE_LEAVES.right.slice(1), 4, 2, { seam: COOL[4] }],
        ],
      },
      {
        size: [13, 9],
        parts: [
          [["  aab  ", " aabac ", "aabbadc", "abbadbc", "abbadbd", "bbadbcd", " badcd "], 3, 0],
          [CABBAGE_LEAVES.left, 0, 3, { seam: COOL[4] }],
          [CABBAGE_LEAVES.right, 6, 3, { seam: COOL[4] }],
        ],
      },
      {
        size: [13, 11],
        parts: [
          [["  aabbb  ", " aabbbac ", "aabbbadbc", "abbbbadbc", "abbbadbbc", "abbbadbcd", "abbadbbcd", "bbbadbccd", " bbadccd "], 2, 0],
          [CABBAGE_LEAVES.left, 0, 5, { seam: COOL[4] }],
          [CABBAGE_LEAVES.right, 6, 5, { seam: COOL[4] }],
        ],
      },
    ],
    fruit: {
      size: [15, 13],
      parts: [
        [
          [
            "   aabbb   ",
            " aaabbbbac ",
            "aaabbbbbadc",
            "aabbbbbadbc",
            "aabbbbbadbc",
            "abbbbbadbbd",
            "abbbbbadbcd",
            "abbbbadbbcd",
            "bbbbbadbcd ",
            " bbbbadccd ",
          ],
          2,
          0,
        ],
        [
          ["12      ", "2122    ", "221322  ", "3221322 ", "32221322", " 3322132", "  433213", "   44332"],
          0,
          5,
          { seam: COOL[4] },
        ],
        [
          ["      23", "    3324", "  333244", " 3332434", "33324344", "3324344 ", "324344  ", "33444   "],
          7,
          5,
          { seam: COOL[4] },
        ],
      ],
    },
  },

  mushroom: {
    ink: inks(L, GREEN, F, CAP, "w", WHITE, "ABCD", STALK),
    stages: [
      [
        "  a  ",
        "aabbc",
        " BBC ",
      ],
      [
        "   ab  ",
        "ab abbc",
        "abcBBC ",
        "BC ABC ",
      ],
      [
        "   abc   ",
        "  abbcd  ",
        "ab bbcd  ",
        "abc ABCab",
        "ABC ABCBC",
        "AB  ABC C",
      ],
      [
        "    abbc     ",
        "   awbbcd    ",
        "  aabbbccd   ",
        "  bbcccdd ab ",
        "ab  ABBCDabbc",
        "abcdABBC bccd",
        "ABC ABBC  BC ",
        "AB  ABBCD BC ",
      ],
      [
        "    abbbc    ",
        "   awbbbcc   ",
        "  awwbbbbccd ",
        " aabbbbbbbccd",
        " bbcccccccddd",
        "   DCABBCDC  ",
        " abb ABBC abc",
        "awbbcABBCawbd",
        "bccdd BBCbcdd",
        " ABC ABBCD BC",
      ],
    ],
    fruit: [
      "    aabbb    ",
      "  aaabbbbcc  ",
      " aawwbbbbccd ",
      " awwbbbbbbccd",
      "aabbbbbbbbccd",
      "bbbbbbbbbcccd",
      "bbccccccccddd",
      " ddCDCDCDCdd ",
      "    AABBC    ",
      "    AABBC    ",
      "    AABBC    ",
      "    AABBCC   ",
      "   4ABBBC 3  ",
      "  2 3BB34 2  ",
    ],
  },

  hellebore: {
    ink: inks(L, DEEP, F, PETAL, "yz", SUN.slice(1), "g", UNRIPE.slice(1)),
    stages: [
      [
        " 1 2 ",
        "12323",
        "  4  ",
      ],
      [
        "  1  2 ",
        "12 223 ",
        " 233 23",
        "1223334",
        "   4   ",
      ],
      [
        "    1      ",
        " 12 22 12  ",
        "1 2234223  ",
        "12 334 2323",
        " 2334233 34",
        "12 33434 4 ",
        "    44     ",
      ],
      [
        "      ab     ",
        "     abbc    ",
        "  1  bbc  ab ",
        " 12 2 3  abb ",
        "1 223 32 bbc ",
        "12 33 322 3  ",
        " 2333433 332 ",
        "12 23434433 3",
        "2 233 4 4 33 ",
        "   3  4  4   ",
      ],
      [
        "     aab     ",
        "    abyba    ",
        "  12byzyb ab ",
        " 1 2abybcabbb",
        "aab  b3cbayyb",
        "abybb 43abyzc",
        "byzyc 32 bbc ",
        "abybb 32233 2",
        " b34433 334 3",
        "12 333344 33 ",
        "2 233 4 34 3 ",
        "  3   4  4   ",
      ],
    ],
    fruit: [
      "     aabb     ",
      "    aaabbc    ",
      " aa aabbbc ab ",
      "aaaabaybababbc",
      "aaabbybygybbbc",
      "babbbygzgybbcc",
      " cbbbbygybbbc ",
      "bbbbbybbbybc  ",
      " aaabbbybbbcc ",
      "aaabbbcbbbbbcd",
      "aabbbc4cbbbbcd",
      " bbcc333ccccd ",
      "  2233  3344  ",
    ],
  },

  /* what stands upright */

  sunflower: {
    ink: SUNFLOWER_INK,
    stages: [
      [
        "11 12",
        "12323",
        "  3  ",
      ],
      [
        "  1 2  ",
        " 12323 ",
        "  233  ",
        "11 3 12",
        "1223223",
        " 23334 ",
        "   3   ",
        "   4   ",
      ],
      [
        "    1 2    ",
        "   12223   ",
        "   12334   ",
        " 12 234 12 ",
        "1222 342233",
        "223334 2334",
        " 34 34  34 ",
        "     34    ",
        " 12  34    ",
        "1223 34 12 ",
        "2233334 223",
        " 344 342334",
        "     34 34 ",
        "     34    ",
        "     34    ",
      ],
      {
        size: [15, 27],
        parts: [
          [column("34", 20), 7, 7],
          [LEAVES.bigLeft, 0, 10],
          [LEAVES.bigRight, 9, 13],
          [LEAVES.left, 2, 19],
          [LEAVES.right, 9, 21],
          [SUNFLOWER_BUD, 3, 0],
        ],
      },
      {
        size: [15, 33],
        parts: [
          [column("34", 21), 7, 12],
          [LEAVES.bigLeft, 0, 15],
          [LEAVES.bigRight, 9, 18],
          [LEAVES.left, 2, 24],
          [LEAVES.right, 9, 27],
          [SUNFLOWER_HEAD, 1, 0],
        ],
      },
    ],
    fruit: SUNFLOWER_CUT,
  },

  // for the corners of the valley
  sunflowerTall: {
    ink: SUNFLOWER_INK,
    stages: [
      tallSunflower(24, TIP, 4),
      tallSunflower(31, TIP, 4),
      tallSunflower(38, TIP, 4),
      tallSunflower(45, SUNFLOWER_BUD, 3),
      tallSunflower(50, SUNFLOWER_HEAD, 1),
    ],
    fruit: SUNFLOWER_CUT,
  },

  tomato: {
    ink: inks(L, GREEN, F, TOMATO, "w", WHITE, "ABCD", TIMBER, "yz", SUN.slice(1)),
    stages: [
      [
        "11 22",
        "  3  ",
        "  3  ",
      ],
      [
        "  12 2 ",
        " 122323",
        "  2334 ",
        "12 3   ",
        "122323 ",
        " 23 334",
        "   3   ",
      ],
      {
        size: [11, 13],
        parts: [
          [column("C", 13), 5, 0],
          [["A"], 5, 0],
          [core(7, 8), 2, 4],
          ...leaves(GREEN[3], ["up", 4, 1], ["upLeft", 1, 3], ["upRight", 6, 3], ["left", 0, 7], ["right", 6, 7], ["front", 3, 6]),
          ...leaves(GREEN[3], ["downLeft", 1, 9], ["downRight", 6, 9]),
        ],
      },
      {
        size: [13, 18],
        parts: [
          [column("C", 18), 6, 0],
          [["A"], 6, 0],
          [core(9, 14), 2, 4],
          ...leaves(GREEN[3], ["up", 5, 1], ["upLeft", 2, 3], ["upRight", 7, 3], ["left", 0, 7], ["right", 8, 7], ["front", 4, 6]),
          ...leaves(GREEN[3], ["left", 0, 11], ["right", 8, 11], ["front", 4, 10], ["downLeft", 1, 14], ["downRight", 8, 14]),
          [TOMATO_BALL, 1, 8, { ink: inks("4", GREEN.slice(3), F, UNRIPE, "w", UNRIPE), seam: GREEN[4] }],
          [TOMATO_BALL, 7, 11, { ink: inks("4", GREEN.slice(3), F, UNRIPE, "w", UNRIPE), seam: GREEN[4] }],
          [["yz", "z4"], 9, 5],
          [["yz", "z4"], 4, 14],
        ],
      },
      {
        size: [13, 21],
        parts: [
          [column("C", 21), 6, 0],
          [["A"], 6, 0],
          [core(11, 17), 1, 4],
          ...leaves(GREEN[3], ["up", 5, 1], ["upLeft", 2, 3], ["upRight", 7, 3], ["left", 0, 7], ["right", 8, 7], ["front", 4, 6]),
          ...leaves(GREEN[3], ["left", 0, 12], ["right", 8, 12], ["front", 4, 11], ["downLeft", 0, 16], ["downRight", 9, 17], ["front", 4, 16]),
          [TOMATO_BALL, 1, 6, { seam: GREEN[4] }],
          [TOMATO_BALL, 7, 8, { seam: GREEN[4] }],
          [TOMATO_BALL, 2, 12, { seam: GREEN[4] }],
          [TOMATO_BALL, 8, 14, { seam: GREEN[4] }],
        ],
      },
    ],
    fruit: [
      "      34     ",
      "   12 3 12   ",
      "  122233223  ",
      "  a2333343c  ",
      " aabb34bb3cc ",
      "aawwb4bbbbccd",
      "awwbbbbbbbccd",
      "abbbbbbbbcccd",
      "bbbbbbbbccccd",
      "bbbbbbbcccddd",
      " bbbbcccccdd ",
      "  ccccccddd  ",
      "    ddddd    ",
    ],
  },

  corn: {
    ink: inks(L, GREEN, F, GOLD, "Ss", pens(["#c9603a", "#8a3622"], "#4a1a12")),
    stages: [
      [
        "1  2 ",
        " 2 3 ",
        "  3  ",
      ],
      [
        "1   2  ",
        " 2 1  2",
        " 22 23 ",
        "  223  ",
        "  233  ",
        "   3   ",
      ],
      [
        "    1      ",
        "    12  2  ",
        " 11  2 223 ",
        "1 22 2 3  3",
        "2  2223   3",
        "   1233    ",
        "  12 33 22 ",
        " 12  3322 3",
        "12   333  3",
        "2    233  4",
        "2   2233   ",
        "     34    ",
        "     34    ",
        "     34    ",
      ],
      {
        size: [15, 24],
        parts: [
          [column("24", 20), 7, 4],
          [LEAVES.bladeLeft, 0, 5],
          [LEAVES.bladeRight, 8, 7],
          [LEAVES.bladeLeft, 0, 12],
          [LEAVES.bladeRight, 8, 15],
          [["  b  ", " bab ", " abc ", "  b  "], 5, 0],
          [["  S  ", " 1s2 ", " 122 ", "12223", "12233", " 2234", "  34 "], 9, 10],
        ],
      },
      {
        size: [15, 29],
        parts: [
          [column("24", 23), 7, 6],
          [LEAVES.bladeLeft, 0, 7],
          [LEAVES.bladeRight, 8, 8],
          [LEAVES.bladeLeft, 0, 15],
          [LEAVES.bladeRight, 8, 20],
          [LEAVES.left, 2, 24],
          [["   b   ", " b a b ", " ab bc ", "  bab  ", "b  b  c", " bbabc ", "   b   "], 4, 0],
          [COB, 9, 11],
          [COB, 2, 16],
        ],
      },
    ],
    fruit: [
      "     S     ",
      "    sSs    ",
      "    aab    ",
      "   abacb   ",
      " 1 aabbc 2 ",
      " 12abacc23 ",
      " 12aabbc23 ",
      " 122bacb233",
      "1223abc2334",
      "12233bb2334",
      " 2233cb334 ",
      " 22333 334 ",
      "  2334334  ",
      "   33444   ",
      "    34     ",
    ],
  },

  pea: {
    ink: inks(L, DEEP, F, POD, "w", pens(["#fbffd6"]), "BC", TIMBER.slice(1), "WV", [PETAL[0], GRAPE[1]]),
    stages: [
      [
        " 1 2 ",
        "12 23",
        "  3  ",
      ],
      [
        "   1 2 ",
        " 12 2  ",
        " 2 323 ",
        "  23 3 ",
        "12 3   ",
        " 2 34  ",
        "   3   ",
      ],
      {
        size: [11, 14],
        parts: [
          [slant("B", 14, 7, 1), 0, 0],
          [slant("C", 14, 3, 9), 0, 0],
          [core(5, 9), 3, 5],
          ...leaves(DEEP[3], ["upLeft", 2, 3], ["upRight", 5, 4], ["left", 0, 7], ["right", 6, 8], ["front", 3, 9]),
        ],
      },
      {
        size: [13, 18],
        parts: [
          [slant("B", 18, 8, 1), 0, 0],
          [slant("C", 18, 4, 11), 0, 0],
          [core(9, 14), 2, 4],
          ...leaves(DEEP[3], ["up", 5, 2], ["upLeft", 2, 4], ["upRight", 7, 5], ["left", 0, 8], ["right", 8, 9], ["front", 4, 8]),
          ...leaves(DEEP[3], ["downLeft", 1, 11], ["downRight", 8, 13], ["front", 4, 13]),
          [PEA_BLOSSOM, 1, 5],
          [PEA_BLOSSOM, 9, 7],
          [PEA_BLOSSOM, 4, 11],
        ],
      },
      {
        size: [15, 20],
        parts: [
          [slant("B", 20, 9, 1), 0, 0],
          [slant("C", 20, 5, 13), 0, 0],
          [core(11, 16), 2, 4],
          ...leaves(DEEP[3], ["up", 6, 2], ["upLeft", 3, 4], ["upRight", 8, 4], ["left", 0, 8], ["right", 10, 9], ["front", 5, 8]),
          ...leaves(DEEP[3], ["downLeft", 0, 13], ["downRight", 11, 14], ["left", 2, 17], ["right", 9, 17]),
          [OPEN_POD, 2, 6, { seam: DEEP[4] }],
          [OPEN_POD, 9, 4, { seam: DEEP[4] }],
          [OPEN_POD, 6, 10, { seam: DEEP[4] }],
          [PEA_BLOSSOM, 5, 3],
          [PEA_BLOSSOM, 11, 12],
          [PEA_BLOSSOM, 2, 15],
        ],
      },
    ],
    fruit: {
      size: [15, 13],
      parts: [
        [
          [
            "             2 ",
            "           123 ",
            "         11234 ",
            "       1122334 ",
            "     11223334  ",
            "    112233344  ",
            "  1122333344   ",
            " 11223333444   ",
            " 1223333444    ",
            "122333344      ",
            "12333444       ",
            " 23444         ",
            "  3            ",
          ],
          0,
          0,
          { ink: inks("1234", POD.slice(1)) },
        ],
        [["aab", "abc", "bcd"], 10, 1, { seam: POD[4] }],
        [["aaab", "awbc", "abbc", "bccd"], 7, 2, { seam: POD[4] }],
        [["aaab", "awbc", "abbc", "bccd"], 4, 4, { seam: POD[4] }],
        [["aaab", "awbc", "abbc", "bccd"], 1, 7, { seam: POD[4] }],
      ],
    },
  },

  wheat: {
    ink: inks(L, UNRIPE, F, WHEAT, "RS", TOMATO.slice(2)),
    stages: [
      [
        "1  2 ",
        " 2 3 ",
        "  3  ",
      ],
      [
        "1  1   ",
        "2 2  23",
        " 2323  ",
        " 2323  ",
        "   33  ",
      ],
      [
        "  1  2   ",
        "1 2  2  2",
        "2 2  3 23",
        " 2 23  3 ",
        " 2 23 23 ",
        " 22 3 3  ",
        "  2 323  ",
        "  2333   ",
        "   334   ",
        "   334   ",
      ],
      wheat(GREEN_WHEAT, 17, [[0, 3], [8, 4], [4, 0]]),
      wheat(WHEAT, 19, [[0, 4], [8, 5], [4, 3]], [[2, 0], [6, 1]]),
    ],
    fruit: [
      "      a      ",
      "     aab     ",
      "  a  bcd  a  ",
      " aab aab aab ",
      " bcd bcd bcd ",
      " aab aab aab ",
      " bcd bcd bcd ",
      " aab aab aab ",
      " bcd bcd bcd ",
      "  c  aab  c  ",
      "  bb bcd bc  ",
      "   bb c bc   ",
      "    RRRSS    ",
      "    RRSSS    ",
      "   bb c cd   ",
      "  bb bc  cd  ",
    ],
  },

  tulip: {
    ink: inks(L, GREEN, F, TULIP, "w", WHITE),
    stages: [
      [
        "  1  ",
        " 12  ",
        " 23  ",
      ],
      [
        "   1   ",
        "1 12  2",
        "12 2 23",
        " 2223  ",
        "  233  ",
      ],
      [
        "    1    ",
        "   123   ",
        "   123   ",
        "1  23   2",
        "12  3  23",
        " 12 3 23 ",
        " 1223233 ",
        "  22334  ",
        "   234   ",
      ],
      [
        "    a      ",
        "   1b2     ",
        "   122  a  ",
        "   123 1b3 ",
        "    3  123 ",
        " 1  3  23  ",
        " 12 3  3  2",
        " 12 3 3  23",
        "  12 33 23 ",
        "  122323 3 ",
        "   122334  ",
        "    2334   ",
        "    234    ",
      ],
      [
        "  a b c    ",
        "  abbcd    ",
        "  awbcd a c",
        "  bbccd abd",
        "   bcd abcd",
        "    3  bbcd",
        " 1  3   cd ",
        "12  3   3 2",
        "122 3  3 23",
        " 12  3 3 23",
        " 122 33 23 ",
        "  122323 3 ",
        "   122334  ",
        "    2334   ",
        "    2334   ",
        "    234    ",
      ],
    ],
    fruit: [
      "  a  ab  c ",
      " aab abb cd",
      " awbbabbccd",
      " awbbbbbccd",
      " abbbbbbccd",
      " bbbbbbcccd",
      "  bbbbcccd ",
      "   bcccdd  ",
      "1    3     ",
      "12   3    2",
      "122  3  223",
      " 1222 32233",
      "  12232234 ",
      "   222334  ",
      "     34    ",
    ],
  },

  lavender: {
    ink: inks(L, SAGE, F, LILAC, "RST", TULIP.slice(1)),
    stages: [
      [
        " 1 2 ",
        "1 2 3",
        " 233 ",
      ],
      [
        "  1  2 ",
        "1 2 2  ",
        " 2 2 3 ",
        " 22333 ",
        "  233  ",
      ],
      [
        "    1    ",
        " 1  2  2 ",
        " 2  2  3 ",
        "1 2 2 2 3",
        "2 2 2 3 3",
        " 22 2 33 ",
        "  242433 ",
        "  224334 ",
      ],
      [
        "      b      ",
        "   1  b  2   ",
        "   b  b  b   ",
        "   b  2  b   ",
        " 1 2  2  3 2 ",
        " b  2 2  3 b ",
        " 2  2 2 3  3 ",
        "  2 2 2 3 3  ",
        "  2 24243 3  ",
        " 1 24243433 3",
        "  122434343  ",
        "   2224334   ",
      ],
      [
        "       a       ",
        "      abc      ",
        "   a  bbc b    ",
        "   ab abc bc   ",
        "   bb bcd bc   ",
        "   ab abc cd   ",
        "a  bc bbc bc b ",
        "ab bb abc cd bc",
        "bb bc bcd bc bc",
        "ab  2  c  3  cd",
        "bc  2  2  3  c ",
        " 2   2 2 3  3  ",
        " 22  2 2 3 33  ",
        "  22 242 3 3   ",
        " 122 242433 32 ",
        "12222242434333 ",
        " 2222424343334 ",
        "  22242434334  ",
      ],
    ],
    fruit: [
      "      a      ",
      "  a  abc  b  ",
      " ab  bbc  bc ",
      " bb  abc  bc ",
      " ab  bcd  cd ",
      " bc  abc  bc ",
      " ab  bbc  cd ",
      "  bc abc bc  ",
      "  bc bcd cd  ",
      "   2  c  3   ",
      "    2 2 3    ",
      "    2 23     ",
      "    RRSST    ",
      "    2S23T    ",
      "   2 232 3   ",
      "  2  2 3  3  ",
    ],
  },

  sprouts: {
    ink: inks(L, KALE, F, SPROUT, "XY", STALK.slice(1)),
    stages: [
      [
        "12 12",
        " 232 ",
        "  3  ",
      ],
      [
        " 12 12 ",
        "1223223",
        " 23 34 ",
        "  234  ",
        "   3   ",
        "   3   ",
      ],
      {
        size: [11, 11],
        parts: [
          [column("234", 6), 4, 5],
          ...leaves(KALE[4], ["paddleUp", 4, 0], ["paddleLeft", 0, 1], ["paddleRight", 6, 1]),
        ],
      },
      {
        size: [11, 16],
        parts: [
          [column("234", 11), 4, 5],
          [["ab", "cd"], 2, 9],
          [["ab", "cd"], 7, 8],
          [["ab", "cd"], 3, 12],
          [["ab", "cd"], 6, 11],
          ...leaves(KALE[4], ["paddleUp", 4, 0], ["paddleLeft", 0, 1], ["paddleRight", 6, 1], ["paddleDown", 1, 4]),
          ...leaves(KALE[4], ["paddleFar", 6, 5]),
        ],
      },
      {
        size: [11, 20],
        parts: [
          [column("234", 15), 4, 5],
          [LITTLE_SPROUT, 0, 7],
          [LITTLE_SPROUT, 4, 7],
          [LITTLE_SPROUT, 8, 7],
          [LITTLE_SPROUT, 2, 10, { seam: SPROUT[4] }],
          [LITTLE_SPROUT, 6, 10, { seam: SPROUT[4] }],
          [LITTLE_SPROUT, 0, 13, { seam: SPROUT[4] }],
          [LITTLE_SPROUT, 4, 13, { seam: SPROUT[4] }],
          [LITTLE_SPROUT, 8, 13, { seam: SPROUT[4] }],
          [LITTLE_SPROUT, 2, 16, { seam: SPROUT[4] }],
          [LITTLE_SPROUT, 6, 16, { seam: SPROUT[4] }],
          ...leaves(KALE[4], ["paddleUp", 4, 0], ["paddleLeft", 0, 1], ["paddleRight", 6, 1], ["paddleDown", 1, 4]),
          ...leaves(KALE[4], ["paddleFar", 6, 5]),
        ],
      },
    ],
    fruit: {
      size: [15, 14],
      parts: [
        [["  bbcc  ", " bbbdcd ", "bbbdbccd", "bbdbbccd", "bbdbbdcd", "bccdbdcd", " bccddd ", "  cXYd  "], 7, 0],
        [
          [
            "   aabb   ",
            "  aabbdc  ",
            " aabbdbcc ",
            " abbdbbbcd",
            "aabdbbbdcd",
            "abbdbbbdcd",
            "abbdbbcdcd",
            "bbbbdbdccd",
            " bbbbdccd ",
            "  ccbdcd  ",
            "    XY    ",
          ],
          0,
          3,
          { seam: SPROUT[4] },
        ],
      ],
    },
  },

  aubergine: {
    ink: inks(L, DUSTY, F, PURPLE, "w", WHITE, "vVy", [LILAC[1], LILAC[2], SUN[1]]),
    stages: [
      [
        "12 12",
        " 232 ",
        "  3  ",
      ],
      [
        "  12   ",
        "12223 2",
        "2234223",
        "  3 334",
        "  334  ",
        "   3   ",
      ],
      {
        size: [11, 12],
        parts: [
          [column("34", 7), 5, 5],
          [core(7, 7), 2, 3],
          ...leaves(DUSTY[3], ["up", 4, 0], ["upLeft", 1, 1], ["upRight", 6, 1], ["bigLeft", 0, 4], ["bigRight", 5, 5]),
        ],
      },
      {
        size: [13, 15],
        parts: [
          [column("34", 9), 6, 6],
          [core(9, 8), 2, 3],
          ...leaves(DUSTY[3], ["up", 5, 0], ["upLeft", 2, 1], ["upRight", 7, 1], ["bigLeft", 0, 4], ["bigRight", 7, 4], ["front", 4, 4]),
          [[" v ", "vyV", " V "], 5, 9],
          [["23", "ab", "bc", "cd"], 2, 10],
        ],
      },
      {
        size: [13, 17],
        parts: [
          [column("34", 11), 6, 6],
          [core(9, 8), 2, 3],
          ...leaves(DUSTY[3], ["up", 5, 0], ["upLeft", 2, 1], ["upRight", 7, 1], ["bigLeft", 0, 3], ["bigRight", 7, 3], ["front", 4, 4]),
          [AUBERGINE, 1, 8, { seam: DUSTY[4] }],
          [AUBERGINE, 8, 9, { seam: DUSTY[4] }],
        ],
      },
    ],
    fruit: [
      "       23    ",
      "      23     ",
      "    12233    ",
      "   1223334   ",
      "  a2ab3c34c  ",
      "  aabbbccdd  ",
      " aawbbbccdd  ",
      " awwbbbcccdd ",
      " awbbbbbccdd ",
      " abbbbbbccde ",
      " bbbbbbcccde ",
      " bbbbbbccdde ",
      "  cbbbccdde  ",
      "   ccccddd   ",
      "     ddd     ",
    ],
  },

  pepper: {
    ink: inks(L, GREEN, F, TOMATO, "w", WHITE),
    stages: [
      [
        "1   2",
        "12 23",
        "  3  ",
      ],
      [
        "  1 2  ",
        " 12 23 ",
        " 23 34 ",
        "1223223",
        " 3 3 4 ",
        "   3   ",
      ],
      {
        size: [11, 10],
        parts: [
          [column("34", 5), 5, 5],
          [core(7, 5), 2, 3],
          ...leaves(GREEN[3], ["up", 4, 0], ["upLeft", 1, 1], ["upRight", 6, 1], ["left", 0, 4], ["right", 6, 4], ["front", 3, 4]),
        ],
      },
      {
        size: [13, 14],
        parts: [
          [column("34", 8), 6, 6],
          [core(9, 8), 2, 3],
          ...leaves(GREEN[3], ["up", 5, 0], ["upLeft", 2, 1], ["upRight", 7, 1], ["left", 0, 4], ["right", 8, 4], ["front", 4, 4]),
          [BELL_PEPPER, 0, 6, { ink: inks("234", GREEN.slice(1), F, UNRIPE, "w", UNRIPE), seam: GREEN[4] }],
          [BELL_PEPPER, 8, 6, { ink: inks("234", GREEN.slice(1), F, UNRIPE, "w", UNRIPE), seam: GREEN[4] }],
        ],
      },
      {
        size: [13, 17],
        parts: [
          [column("34", 9), 6, 8],
          [core(9, 8), 2, 3],
          ...leaves(GREEN[3], ["up", 5, 0], ["upLeft", 2, 1], ["upRight", 7, 1], ["left", 0, 4], ["right", 8, 4], ["front", 4, 4]),
          [BELL_PEPPER, 0, 7, { seam: GREEN[4] }],
          [BELL_PEPPER, 8, 6, { ink: inks("234", GREEN.slice(1), F, SUN, "w", WHITE), seam: GREEN[4] }],
          [BELL_PEPPER, 4, 9, { ink: inks("234", GREEN.slice(1), F, ORANGE, "w", WHITE), seam: GREEN[4] }],
        ],
      },
    ],
    fruit: [
      "      23     ",
      "      3      ",
      "   122334    ",
      "  a2333344c  ",
      " aaac34dbbcc ",
      "aawbbcddbbccd",
      "awwbbbcdbbbcd",
      "awbbbbcdbbbcd",
      "abbbbbcdbbbcd",
      "abbbbbcdbbcdd",
      "bbbbbbcdbbcdd",
      " bbbbbcdbbcd ",
      " bbbbccdbcdd ",
      "  bcc  dccd  ",
    ],
  },

  blueberry: {
    ink: inks(L, DEEP, F, BLUE, "w", WHITE, "W", PETAL, "B", TIMBER.slice(2)),
    stages: [
      [
        " 1 2 ",
        "12 23",
        "  3  ",
      ],
      [
        "  12   ",
        " 122 2 ",
        "12 3223",
        " 23234 ",
        "  3 3  ",
        "   3   ",
      ],
      {
        size: [11, 9],
        parts: [
          [column("B4", 4), 5, 5],
          [core(7, 5), 2, 3],
          ...leaves(DEEP[3], ["up", 4, 0], ["upLeft", 1, 1], ["upRight", 6, 1], ["left", 0, 4], ["right", 6, 4], ["front", 3, 4]),
        ],
      },
      {
        size: [15, 12],
        parts: [
          [column("B4", 4), 7, 8],
          [core(11, 8), 2, 3],
          ...leaves(DEEP[3], ["up", 6, 0], ["upLeft", 2, 1], ["upRight", 9, 1], ["left", 0, 5], ["right", 10, 5], ["downLeft", 1, 7]),
          ...leaves(DEEP[3], ["downRight", 10, 7], ["front", 5, 4]),
          [["W", "W"], 4, 4],
          [["W", "W"], 9, 4],
          [["W", "W"], 11, 6],
          [["W", "W"], 6, 8],
          [["W", "W"], 3, 7],
        ],
      },
      {
        size: [15, 14],
        parts: [
          [column("B4", 5), 7, 9],
          [core(11, 9), 2, 3],
          ...leaves(DEEP[3], ["up", 6, 0], ["upLeft", 2, 1], ["upRight", 9, 1], ["left", 0, 5], ["right", 10, 5], ["downLeft", 1, 8]),
          ...leaves(DEEP[3], ["downRight", 10, 8]),
          [LITTLE_BERRY, 3, 4, { seam: DEEP[4] }],
          [LITTLE_BERRY, 5, 6, { seam: DEEP[4] }],
          [LITTLE_BERRY, 8, 3, { seam: DEEP[4] }],
          [LITTLE_BERRY, 11, 5, { seam: DEEP[4] }],
          [LITTLE_BERRY, 9, 7, { seam: DEEP[4] }],
          [LITTLE_BERRY, 2, 8, { seam: DEEP[4] }],
          [LITTLE_BERRY, 6, 10, { seam: DEEP[4] }],
        ],
      },
    ],
    fruit: {
      size: [15, 14],
      parts: [
        [["  112  122 ", " 122331233 ", "12233422334", " 334 4 344 "], 3, 0],
        [["  aab  ", " aeebb ", "aeebeec", "abebebc", "bbeebcd", " bbccd ", "  ccd  "], 4, 2, { seam: BLUE[4] }],
        [["  aab  ", " awbbb ", "aabebbc", "abeeebc", "bbbebcd", " bbccd ", "  ccd  "], 0, 7, { seam: BLUE[4] }],
        [["  aab  ", " awbbb ", "aabebbc", "abeeebc", "bbbebcd", " bbccd ", "  ccd  "], 8, 7, { seam: BLUE[4] }],
      ],
    },
  },

  grape: {
    ink: inks(L, GREEN, F, GRAPE, "ABCDE", TIMBER),
    stages: [
      [
        " 12  ",
        "  2B ",
        "  BC ",
        "  C  ",
      ],
      [
        "    A  ",
        " 12 C  ",
        "1223C2 ",
        " 23BC23",
        "   CD3 ",
        "  B C  ",
        "  C D  ",
        "   BC  ",
      ],
      {
        size: [11, 14],
        parts: [
          [TRUNK.slice(0, 9), 3, 5],
          [column("C", 6), 5, 1],
          [["A"], 5, 0],
          ...leaves(GREEN[3], ["vine", 0, 6], ["vine", 6, 6], ["vine", 0, 1], ["vine", 6, 2], ["vine", 3, 4]),
        ],
      },
      {
        size: [15, 18],
        parts: [
          [TRUNK.slice(0, 11), 5, 7],
          [column("C", 7), 7, 1],
          [["A"], 7, 0],
          [["BBBBBBBBBBBBC"], 1, 1],
          ...leaves(GREEN[3], ["vine", 0, 2], ["vine", 10, 2], ["vine", 3, 4], ["vine", 8, 4], ["vine", 5, 1]),
          [FEW_GRAPES, 0, 8, { ink: inks(F, UNRIPE), seam: GREEN[4] }],
          [FEW_GRAPES, 10, 9, { ink: inks(F, UNRIPE), seam: GREEN[4] }],
        ],
      },
      {
        size: [15, 21],
        parts: [
          [TRUNK, 5, 8],
          [column("C", 7), 7, 1],
          [["A"], 7, 0],
          [["BBBBBBBBBBBBC"], 1, 1],
          ...leaves(GREEN[3], ["vine", 0, 2], ["vine", 10, 2], ["vine", 3, 4], ["vine", 8, 4], ["vine", 5, 1]),
          [GRAPES, 0, 8, { seam: GREEN[4] }],
          [GRAPES, 9, 9, { seam: GREEN[4] }],
        ],
      },
    ],
    fruit: [
      "      B      ",
      "  112 C 122  ",
      " 122332C2233 ",
      " 2223442334  ",
      "  2ab4ab4ab4 ",
      "  abbabbabb  ",
      " abbcbbcbbcd ",
      " bcabcabcab  ",
      "  abbabbabbd ",
      "  bbcbbcbbcd ",
      "   cabcabcd  ",
      "   abbabbd   ",
      "   bbcbbcd   ",
      "    cabcd    ",
      "     bbcd    ",
      "      cd     ",
    ],
  },

  /* harvested elsewhere: from the trees, the stable and the kitchen */

  apple: {
    ink: inks(L, GREEN, F, TOMATO, "w", WHITE, "ABCD", TIMBER.slice(1)),
    fruit: [
      "      C 112  ",
      "      C12233 ",
      "  aaa C2334  ",
      " aabbbCbbbcc ",
      "aawbbbbbbbccd",
      "awwbbbbbbbccd",
      "awbbbbbbbbccd",
      "abbbbbbbbccdd",
      "bbbbbbbbbccdd",
      "bbbbbbbbcccdd",
      " bbbbbbcccdd ",
      " cbbbbccccdd ",
      "  ccbccccdd  ",
      "   ddd ddd   ",
    ],
  },

  pear: {
    ink: inks(L, GREEN, F, PEAR, "w", WHITE, "C", TIMBER.slice(3), "r", pens(["#e8a04a"])),
    fruit: [
      "      C 12 ",
      "     C1223 ",
      "    aC23   ",
      "   aabbc   ",
      "   awbbc   ",
      "   awbbcd  ",
      "  aawbbccd ",
      " aawbbbbccd",
      " awwbbbbccd",
      " abbbbbrccd",
      " bbbbbrrcdd",
      " bbbbbrccdd",
      "  bbbcccdd ",
      "   dddddd  ",
    ],
  },

  cherry: {
    ink: inks(L, GREEN, F, BERRY, "w", WHITE, "G", GREEN.slice(3)),
    fruit: [
      "        G 122 ",
      "       GG12233",
      "      G G2334 ",
      "     G  G34   ",
      "    G   G     ",
      "   G     G    ",
      "  aGbc   G    ",
      " awGbbc abGbc ",
      "awwbbbcawbGbbc",
      "awbbbccawwbbcd",
      "abbbbcdabbbbcd",
      "bbbbccdbbbbccd",
      " bbccd bbbccd ",
      "  ddd   dddd  ",
    ],
  },

  egg: {
    ink: inks(F, EGG, "w", WHITE, "r", pens(["#c98f64"])),
    fruit: [
      "    aab    ",
      "   aabbc   ",
      "  aawbbbc  ",
      "  awwbbrc  ",
      " aawbbbbcc ",
      " aabbbbbccd",
      " abbbrbbccd",
      "aabbbbbbccd",
      "abbbbbbcccd",
      "abrbbbbcrdd",
      "bbbbbbcccdd",
      " bbbbccccd ",
      "  ccccddd  ",
      "    ddd    ",
    ],
  },

  goldenEgg: {
    ink: inks(F, SUN, "w", WHITE),
    fruit: [
      "    aab    ",
      "   aabbc   ",
      "  aawbbbc  ",
      "  awwwbbc  ",
      " aaawbbbcc ",
      " aabbbbbccd",
      " abbbbbbccd",
      "aabbbbbbccd",
      "abbbbbbcccd",
      "abbbbbbccdd",
      "bbbbbbcccde",
      " bbbbccced ",
      "  ccccded  ",
      "    ddd    ",
    ],
  },

  honey: {
    ink: inks(F, GOLD, "w", WHITE, "ABCD", STALK, "RS", TOMATO.slice(2), "gh", GLASS.slice(1)),
    fruit: [
      "   RARARS   ",
      "  RARARASR  ",
      "  ARARARAS  ",
      "   DDDDDD   ",
      "  gabbbbch  ",
      " gaabbbbccd ",
      " gwabbbbbcd ",
      " gwAAAAABcd ",
      " gaAbbbABcd ",
      " gaAAbAABcd ",
      " gaAAAAABcd ",
      " gabbbbbccd ",
      " bbbbbbcccd ",
      "  cccccddd  ",
    ],
  },

  cheese: {
    ink: inks(F, CHEESE),
    fruit: [
      "       aaa     ",
      "     aaaaabb   ",
      "   aaaabbaaabb ",
      " aaaaaaaaaaaabb",
      "aabbbbbbbbbbccc",
      "bbbbdcbbbbbbbcd",
      "bbbdeecbbbbbbcd",
      "bbbbecbbbbdcbcd",
      "bbbbbbbbbdeecdd",
      "bcdbbbbbbcecccd",
      "bdecbbbbbbbbccd",
      "ccccccccccccddd",
    ],
  },

  bread: {
    ink: inks(F, CRUST, "A", STALK.slice(1)),
    fruit: [
      "    aabbbb     ",
      "  aaAbbAbbAb   ",
      " aaAbbAbbAbbbc ",
      "aaAbbAbbAbbbbcc",
      "abbbAbbAbbAbbcd",
      "abbbbbbbbbbbccd",
      "bbbbbbbbbbbcccd",
      "bbbbbbbbbbccccd",
      "ccbbbbbcccccddd",
      " ccccccccddddd ",
      "  dddddddddd   ",
    ],
  },

  milk: {
    ink: inks(F, GLASS, "ABCD", STALK, "RST", BLUE.slice(1)),
    fruit: [
      "   RSST   ",
      "   RSST   ",
      "    bcd   ",
      "   aAcd   ",
      "   aABc   ",
      "  aAAABc  ",
      " aAAAABCd ",
      " aAAAAABd ",
      " aRSSSSTd ",
      " aRSSSSTd ",
      " aRSSSSTd ",
      " aAAAAABd ",
      " bAAAABCd ",
      "  cccddd  ",
    ],
  },

  flower: {
    ink: inks(F, PETAL, "xyz", SUN),
    fruit: [
      "     aab     ",
      " aa  aab  ab ",
      " aab aab abb ",
      "  aababbabb  ",
      "   abyyybb   ",
      "aaabyxyyzbbbc",
      "aaabyyyzzbbbc",
      "bbbbyyzzzbbcc",
      "   bbzzzbc   ",
      "  abbbbbbcc  ",
      " abb bbc bcc ",
      " bb  bbc  cc ",
      "     bcc     ",
    ],
  },
};
