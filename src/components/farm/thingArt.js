/* ====================================================================
   THING ART — the drawings behind things.js
   --------------------------------------------------------------------
   Framework-free data, made like those in cropArt.js: one letter is one
   pixel, 1 … 5 is what a thing is mostly made of, a … e and A … E what else
   there is to it, always from light to dark. The light comes from the upper
   left, and the dark line around everything is drawn by stencil.js.
   ==================================================================== */

import { BARN, LAMP, LEAF, STONE, STRAW, TIN, TRIM, WATER, WOOD } from "./palette.js";
import { inks, pens } from "./stencil.js";

/* ---- pens: light … dark, and the line around them ---- */

const OAK = pens(WOOD, "#2f1a0f");
/** Boards one can write on: lighter than any fence. */
const BOARD = pens(["#f6d79c", "#e2b26d", "#c98f50", "#a06a37", "#7f4d26"], "#3a2010");
/** Wood that has stood in the rain for years. */
const OLD = pens(["#dcc39a", "#b99a70", "#93734f", "#6c5138", "#4a3626"], "#2c1d13");
const WILLOW = pens(["#f3d596", "#d8a95d", "#ae7c3b", "#7f552a", "#54361b"], "#33200f");
const HAY = pens(STRAW, "#4b2d0d");
const IRON = pens(["#c3cdd0", "#8b9a9f", "#5f6d75", "#414c55", "#2f3840"], "#20272e");
const METAL = pens([...TIN, "#3d525e"], "#26353f");
const ROCK = pens([...STONE, "#46423c"], "#2e2a26");
const RED = pens([...BARN, "#571812"], "#42140e");
const CREAM = pens([TRIM, "#ecd9b4", "#cdb284", "#a58a60", "#7a6242"], "#4c3a24");
const CLAY = pens(["#f6b088", "#dc8052", "#b95c35", "#8c4125", "#642c1a"], "#3c190e");
const BURLAP = pens(["#f4dfb2", "#dbbc84", "#b6925b", "#8b693c", "#624828"], "#3a2810");
const DENIM = pens(["#b5cfec", "#7a9fd0", "#5379b0", "#3a5788", "#283f66"], "#182746");
const GREEN = pens(LEAF, "#14381d");
const POND = pens(WATER, "#1c4a69");
const BRASS = pens(["#fff0b0", "#f2c14e", "#c78a26", "#8a5a18"], "#43290c");
const WHITE = pens(["#ffffff"]);
const PURE = pens(["#ffffff", "#f3f1ee", "#d8d6dd", "#aeaebd", "#7f8095"], "#55566d");
const EGGS = pens(["#fffaf0", "#f7e2c4", "#dfb992", "#b98f6a"], "#6b4a33");
const SLATE = pens(["#b8d4e6", "#7fa6c4", "#557d9f", "#3a5c7d", "#29435e"], "#182a3e");
const GLASSES = pens(["#f1faf4", "#cfe5de", "#9fbfc0"]);
const LAMPS = pens(LAMP);
const HUSK = pens(["#f2e9c0", "#d9c98a", "#a8955a"], "#4b3d1c");
const SUNNY = pens(["#fff4a6", "#ffda3d", "#fbb118", "#da800e"], "#5b2f08");
const BLUES = pens(["#b9c9ff", "#7f97f2", "#5268d6", "#3546a6"], "#1f2a6b");
const REDS = pens(["#ffb59a", "#ff6a4d", "#e53a2c", "#b62428", "#7d1724"], "#4d0e1d");
const CARROTS = pens(["#ffd7a0", "#ffa04a", "#f57720", "#cb5013", "#96380d"], "#561f09");
const PEARS = pens(["#f8f7a4", "#dbe25a", "#b3c23a", "#86962a", "#5d6b20"], "#374014");
const AUBERGINES = pens(["#e0c3f4", "#9c65c4", "#6b3a98", "#48246f", "#311750"], "#2a1446");
const HEARTS = pens(["#f6fcc8", "#d3ef98", "#9fd67c", "#66b06b"], "#1f4a3c");
const KALES = pens(["#a5dba8", "#65b087", "#3a7f6b", "#235852", "#123836"], "#123836");

/* ---- the harvest, small enough for a crate, a basket or a barrow ---- */

// prettier-ignore
const HARVEST = {
  egg: {
    ink: inks("wxyz", EGGS),
    rows: [
      " wx ",
      "wwxy",
      "wxxy",
      "xxxy",
      "xxyy",
    ],
  },
  tomato: {
    ink: inks("abcd", REDS, "w", WHITE, "23", GREEN.slice(1)),
    rows: [
      "  2  ",
      " a3b ",
      "aabbc",
      "awbbd",
      "abbcd",
      " bcd ",
    ],
  },
  apple: {
    ink: inks("abcd", REDS, "w", WHITE, "34", OAK.slice(2)),
    rows: [
      "   4  ",
      " aa3b ",
      "aawbbc",
      "awbbbc",
      "abbbcd",
      "bbbccd",
    ],
  },
  pear: {
    ink: inks("abcd", PEARS, "4", OAK.slice(3)),
    rows: [
      "  4  ",
      "  ab ",
      " abc ",
      " abc ",
      "aabbd",
      "abbcd",
    ],
  },
  carrots: {
    ink: inks("1234", GREEN, "abcd", CARROTS),
    rows: [
      "  1  2 ",
      "1 12123",
      "1213223",
      " 122334",
      "  2334 ",
      " aab2ab",
      " abbabc",
      " bbcabc",
      "  bcbc ",
    ],
  },
  corn: {
    ink: inks("1234", GREEN, "abc", BRASS),
    rows: [
      " 1  b",
      " 12bc",
      " 1abc",
      "12bab",
      "12abc",
      "123b3",
      " 1234",
      " 234 ",
    ],
  },
  aubergine: {
    ink: inks("123", GREEN, "abcd", AUBERGINES, "w", WHITE),
    rows: [
      "  12 ",
      " 1223",
      "a2bb3",
      "awbbc",
      "abbbd",
      "bbbcd",
    ],
  },
  cabbage: {
    ink: inks("abcd", HEARTS, "123", KALES),
    rows: [
      "  aabb  ",
      " aabbcc ",
      "aabcbbcd",
      "1abcbcd3",
      "121bcd23",
      "22122233",
      " 222333 ",
    ],
  },
  pumpkin: {
    ink: inks("abcd", CARROTS, "w", WHITE, "23", GREEN.slice(1)),
    rows: [
      "    2    ",
      "   223   ",
      " aab2bcc ",
      "aabcbbdcd",
      "awbcbbdcd",
      "abbcbbdcd",
      "bbbcbbdcd",
      " bccbbdd ",
    ],
  },
};

/** Some of it, in its own colours, at this place of a picture. */
const some = (key, x, y, seam) => [HARVEST[key].rows, x, y, { ink: HARVEST[key].ink, seam }];

// prettier-ignore
const CRATE = [
  "121111111111123",
  "1n22232222222n3",
  "125555555555523",
  "121111121111123",
  "1n22222223222n3",
  "125555555555523",
  "122222222222223",
  "233333333333334",
];

// prettier-ignore
const BARROW = {
  tub: [
    "111111111111111112",
    "122222222222222223",
    " 222223222222222 3",
    " 4444444444444444 ",
    "  12222222322223  ",
    "  22322222222233  ",
    "   2222222222233  ",
    "   333333333334   ",
  ],
  leg: ["23", "23", "23", "23", "24", "34"],
  shaft: [
    "1122                     ",
    " 333112222               ",
    "     33331122222         ",
    "           33331122222   ",
    "                 33331122",
    "                       33",
  ],
  wheel: [
    "  BBCC  ",
    " B1122C ",
    "B1 22 2C",
    "B221122C",
    "B223533D",
    "C2 33 3D",
    " C2333D ",
    "  CDDD  ",
  ],
};

/** A wheelbarrow, with something in it or without. */
function barrow(load = []) {
  const up = load.length && 7;
  return {
    size: [28, 15 + up],
    parts: [
      ...load,
      [BARROW.tub, 6, up, load.length ? { seam: OAK[4] } : {}],
      [BARROW.leg, 9, 9 + up],
      [BARROW.shaft, 0, 6 + up, { seam: OAK[4] }],
      [BARROW.wheel, 20, 7 + up, { seam: OAK[4] }],
    ],
  };
}

/* ---- the scarecrow ---- */

// prettier-ignore
const SCARECROW = {
  hat: [
    "      aabbb      ",
    "     aabbbbc     ",
    "     abPPbcc     ",
    "     RRRRSSS     ",
    "  aaabbbbbbbccc  ",
    "aabbbbbbbccccccdd",
    " ccccccccddddddd ",
  ],
  head: [
    " xxyyyyyzz ",
    "axxyyyyyzzb",
    "bxykyyykzzc",
    "axykyyykzzb",
    "bxqyyzyyqzc",
    " xykyyykzz ",
    " yyykkkzzz ",
    "  yyzzzzz  ",
  ],
  scarf: [
    " RRRRSSST  ",
    "  RRRSSTT  ",
    "     RST   ",
    "     RSS   ",
  ],
  coat: [
    "  1122333  ",
    " 122224333 ",
    "12222243334",
    "1222224n334",
    "12PQ2243334",
    "12QP224n334",
    "12222243334",
    "abababbcbcc",
    "12222243344",
    "122222433YZ",
    "222232433ZY",
    "223234343 4",
    "3b3 3b4 b4 ",
    " b   b  c  ",
  ],
  // sleeves, with straw instead of hands
  left: [
    "     112",
    " a 12222",
    "ab222223",
    " bb22333",
    "ab  4344",
    " b      ",
  ],
  right: [
    "333     ",
    "33333 b ",
    "222333bc",
    "33344bc ",
    "444   bc",
    "      c ",
  ],
  pole: ["234", "234", "234", "234", "244", "334"],
};

/** Its clothes, the straw that looks out of them, and its face. */
const RAGS = {
  ...inks("12345", DENIM, "n", BRASS, "RST", RED.slice(1), "PQ", RED.slice(1), "YZ", SUNNY.slice(1)),
  ...inks("abcd", HAY, "xyz", BURLAP, "k", pens(["#3a2415"]), "q", pens(["#ee9a72"])),
};

/**
 * It sways in the wind: the higher up, the farther to the side.
 * @param {number} way -1 to the left, 0 stands still, 1 to the right.
 */
function scarecrow(way) {
  const { hat, head, scarf, coat, left, right, pole } = SCARECROW;
  const parts = [
    [pole, 13, 28, { ink: inks("234", OAK.slice(1)) }],
    [left, 1 + way, 15 - way],
    [right, 20 + way, 15 + way],
    [coat.slice(0, 7), 9 + way, 14],
    [coat.slice(7), 9, 21],
    [head, 9 + 2 * way, 6],
    [scarf, 9 + way, 14, { seam: DENIM[4] }],
    [hat, 6 + 2 * way, 0, { seam: BURLAP[4] }],
  ];
  return { ink: RAGS, spots: { hat: [14 + 2 * way, 0] }, art: { size: [29, 34], parts } };
}

/* ---- the drawings ---- */

// One row per line, so the drawings stay drawings:
// prettier-ignore
export const THING_ART = {
  /* boards, boxes and baskets */

  sign: {
    ink: inks("12345", BOARD, "n", IRON.slice(3)),
    spots: { face: [2, 1, 13, 8] },
    art: [
      " 111111111111111 ",
      "12222222222222223",
      "1n2222222222222n3",
      "12222222222222223",
      "12222222222222223",
      "1222222222222224 ",
      "12222222222222223",
      "12222222222222223",
      "1n2222222222222n3",
      "23333333333333334",
      " 444444444444444 ",
      "       234       ",
      "       234       ",
      "       234       ",
      "       234       ",
      "      22344      ",
    ],
  },

  arrow: {
    ink: inks("12345", BOARD, "n", IRON.slice(3), "abcde", OAK),
    spots: { right: [6, 3, 9, 4], left: [4, 10, 9, 3] },
    art: [
      "        abc        ",
      "        bcd        ",
      "   11111111111111  ",
      "   122222222222223 ",
      "   1n2222222222n223",
      "   1222222222222223",
      "   222222222222224 ",
      "   44444444444444  ",
      "        cde        ",
      "   11111111111111  ",
      " 1222222222222223  ",
      "122n2222222222n23  ",
      " 222222222222223   ",
      "   4444444444444   ",
      "        cde        ",
      "        bcd        ",
      "        bcd        ",
      "        bcd        ",
      "        bcd        ",
      "        bcd        ",
      "       bbcdd       ",
    ],
  },

  letterbox: {
    ink: inks("12345", OAK, "abcde", CREAM, "ABCD", RED, "n", IRON.slice(1)),
    art: [
      "          AAAB",
      "          ABBC",
      "          BBCD",
      "  aaabbbbbn   ",
      " aabbbbbbbnc  ",
      "aaccaabbbbncc ",
      "aceccabbbbncc ",
      "acccccabbbbbcc",
      "accnccabbbcccc",
      "accccdbbbbcccd",
      "accccdbbbccccd",
      "bccccdcccccddd",
      "  ddd123dddd  ",
      "     123      ",
      "     123      ",
      "     123      ",
      "     124      ",
      "     123      ",
      "     123      ",
      "     123      ",
      "    12234     ",
    ],
  },

  crate: {
    ink: inks("12345", OAK, "n", IRON.slice(4)),
    art: [
      " 3333333333333 ",
      "355555555555554",
      "121111111111123",
      "1n22232222222n3",
      "125555555555523",
      "121111121111123",
      "1n22222223222n3",
      "125555555555523",
      "122222222222223",
      "233333333333334",
    ],
  },

  crateFull: {
    ink: inks("12345", OAK, "n", IRON.slice(4)),
    art: {
      size: [17, 18],
      parts: [
        [[" 3333333333333 ", "355555555555554"], 1, 8],
        some("corn", 12, 1),
        some("carrots", 0, 0),
        some("cabbage", 5, 1, KALES[4]),
        some("aubergine", 11, 5, AUBERGINES[4]),
        some("tomato", 1, 6, REDS[4]),
        some("tomato", 7, 6, REDS[4]),
        [CRATE, 1, 10, { seam: OAK[4] }],
      ],
    },
  },

  basket: {
    ink: inks("12345", WILLOW),
    art: [
      "    11222    ",
      "  11     22  ",
      " 12       23 ",
      " 1         3 ",
      " 2         3 ",
      "1121121121223",
      "2442442442445",
      " 12331233123 ",
      " 33123312334 ",
      " 12331233134 ",
      "  3312331344 ",
      "   33344444  ",
    ],
  },

  basketFull: {
    ink: inks("12345", WILLOW),
    art: {
      size: [15, 17],
      parts: [
        [["    11222    ", "  112   232  ", " 12       23 ", " 1         3 ", " 2         3 ", " 2         3 ", " 2         3 ", " 2         3 ", " 2         3 "], 1, 0],
        some("pear", 8, 3, PEARS[4]),
        some("apple", 1, 4, REDS[4]),
        some("carrots", 4, 2, CARROTS[4]),
        some("tomato", 8, 7, REDS[4]),
        [["1121121121223", "2442442442445", " 12331233123 ", " 33123312334 ", " 12331233134 ", "  3312331344 ", "   33344444  "], 1, 10, { seam: WILLOW[4] }],
      ],
    },
  },

  barrel: {
    ink: inks("12345", OAK, "ABCDE", IRON),
    art: [
      "   3333333   ",
      " 33555555533 ",
      " 12222222233 ",
      " 12242234334 ",
      " AABBBCCCDDD ",
      "1122422343345",
      "1122422343345",
      "1122422343345",
      "1122422343345",
      "1122422343345",
      "AABBBBCCCDDDD",
      "1222422343345",
      " 22242234345 ",
      " 22242234345 ",
      "  333344455  ",
    ],
  },

  bucket: {
    ink: inks("12345", OAK, "ABCDE", IRON),
    art: [
      "   ABBBC   ",
      "  A     C  ",
      " B       C ",
      " B       D ",
      "12222223333",
      "35555555554",
      "12242243334",
      "AABBBCCCDDD",
      " 224224334 ",
      " 224224334 ",
      "  BBCCCDD  ",
    ],
  },

  sack: {
    ink: inks("abcde", BURLAP, "RS", RED.slice(1), "1234", GREEN.slice(1)),
    art: [
      "   ab  abc   ",
      "   abbabbc   ",
      "    abbcc    ",
      "    RRRSS    ",
      "   aabbcdd   ",
      "  aabbbbccd  ",
      " aabbbb12ccd ",
      " abbb11223cd ",
      "aabbb12323cdd",
      "abbb12323ccdd",
      "abbb12233ccdd",
      "abbbb333cccdd",
      "bbbb4bbbcccde",
      " bbbbbbccccd ",
      "  ccccccddd  ",
    ],
  },

  /* tools */

  can: {
    ink: inks("ABCDE", METAL, "abcd", BRASS),
    spots: { rose: [18, 2] },
    art: [
      "      BBBBC     bb  ",
      "     B     C   abbc ",
      "     C     C   bbccd",
      "    ABBBBBCCD   BCd ",
      "    AEEEEEEED  BC   ",
      "  BBABBBBBCCD BBC   ",
      " B  AABBBCCCDBBC    ",
      " C  AABBBCCCDBC     ",
      " C  CCCCDDDDDCC     ",
      " CC AABBBCCCDC      ",
      "  CDAABBBCCCD       ",
      "    AABBBCCCD       ",
      "    BCCCCDDDE       ",
    ],
  },

  canTilted: {
    ink: inks("ABCDE", METAL, "abcd", BRASS),
    spots: { rose: [20, 14] },
    art: [
      "         BBB          ",
      "       BB   B         ",
      "       C    C         ",
      "  BB  AAB   C         ",
      " B  BABBEEB C         ",
      " C  ABBBBEEEB         ",
      " C  ABBBCCEEED        ",
      " C ABBBCCCCED         ",
      "  CABBCCCCCDDBB       ",
      "  ABBBCCCDDCCBBBB     ",
      "  CCBBCCDDCDD CCBBBbb ",
      "   DCCBDCCDD     CCabc",
      "    DDCCCDD       abbd",
      "      DDDE        bbcd",
      "                  ccd ",
    ],
  },

  spade: {
    ink: inks("12345", OAK, "ABCDE", METAL),
    art: [
      " 111223 ",
      " 1    3 ",
      " 12  33 ",
      "  1233  ",
      "   13   ",
      "   23   ",
      "   23   ",
      "   23   ",
      "   24   ",
      "   23   ",
      "   23   ",
      "   13   ",
      "   23   ",
      "   AC   ",
      "   BD   ",
      "AABBCCCD",
      "ABBCBCCD",
      "ABBCBCCD",
      "ABBCBCDD",
      "BBBCCCDD",
    ],
  },

  fork: {
    ink: inks("12345", OAK, "ABCDE", METAL),
    art: [
      "A   AB   C",
      "A   AC   C",
      "A   BC   C",
      "B   BC   D",
      "B   BC   D",
      "BB  BC  CD",
      " BBBBCCCD ",
      "  BCCCDD  ",
      "    13    ",
      "    23    ",
      "    23    ",
      "    23    ",
      "    24    ",
      "    23    ",
      "    23    ",
      "    13    ",
      "    23    ",
      "    23    ",
      "    23    ",
      "    24    ",
      "    23    ",
      "    23    ",
    ],
  },

  rake: {
    ink: inks("12345", OAK, "ABCDE", METAL),
    art: [
      "AABBBBBBCCCCCD",
      "BBCCCC13CCCDDD",
      "A  B  23  B  C",
      "A  B  23  B  C",
      "B  B  23  C  D",
      "      23      ",
      "      24      ",
      "      23      ",
      "      23      ",
      "      13      ",
      "      23      ",
      "      23      ",
      "      23      ",
      "      24      ",
      "      23      ",
      "      23      ",
      "      13      ",
      "      23      ",
      "      23      ",
      "      23      ",
      "      23      ",
    ],
  },

  hoe: {
    ink: inks("12345", OAK, "ABCDE", METAL),
    art: [
      "      ABBBC ",
      "     AB CD3 ",
      "   AABC  23 ",
      " AABBBC  23 ",
      "AABBBBCC 23 ",
      "ABBBBCCD 23 ",
      "CCCCCDD  13 ",
      "         23 ",
      "         23 ",
      "         23 ",
      "         24 ",
      "         23 ",
      "         23 ",
      "         13 ",
      "         23 ",
      "         23 ",
      "         23 ",
      "         24 ",
      "         23 ",
      "         23 ",
      "         23 ",
    ],
  },

  ladder: {
    ink: inks("12345", OAK),
    art: [
      "12      34",
      "12      34",
      "1211111234",
      "1233333334",
      "12      34",
      "12      34",
      "12      34",
      "1211111234",
      "1233333334",
      "12      34",
      "12      34",
      "22      34",
      "1211111234",
      "1233333334",
      "12      34",
      "12      34",
      "12      34",
      "1211111234",
      "1233333334",
      "12      34",
      "12      34",
      "12      33",
      "1211111234",
      "1233333334",
      "12      34",
      "12      34",
      "12      34",
      "1211111234",
      "1233333334",
      "12      34",
      "12      34",
      "22      34",
    ],
  },

  barrow: {
    ink: inks("12345", OAK, "ABCDE", IRON),
    art: barrow(),
  },

  barrowFull: {
    ink: inks("12345", OAK, "ABCDE", IRON),
    art: barrow([
      some("corn", 19, 1),
      some("carrots", 5, 0),
      some("cabbage", 16, 3, KALES[4]),
      some("pumpkin", 9, 1, CARROTS[4]),
      some("tomato", 6, 5, REDS[4]),
      some("tomato", 15, 5, REDS[4]),
    ]),
  },

  /* straw and corn */

  bale: {
    ink: inks("abcde", HAY),
    art: [
      "      aaaabbbbbb       ",
      "    aabbbbbbbaaabbb    ",
      "   aabbccccbbbbbbaabb  ",
      "  aabccbbbccbbbabbbbbb ",
      " aabcbbaabbccbbbbbbccb ",
      " abcbbacccbbccbbccbbbbb",
      " abcbaccbbcbbcbbbbbccbb",
      "abbcbbcbabcbbccbccccbbc",
      "abcbbccbbccbbccccbbcccc",
      "abbcbbcccbbbcccccccccdc",
      " bbcbbbbbbbccdccddccccc",
      " bbccbbbbbccdcdcccccddd",
      " bbbccccccccddddddccccd",
      "  bbbbbbcccdcddccddddd ",
      "   cbbbcccddcddddddcd  ",
      "    ccccccddeedddeee   ",
      "      dddddd  eeee     ",
    ],
  },

  block: {
    ink: inks("abcde", HAY, "RS", RED.slice(1)),
    art: [
      "   aabaaaRbaaabaRbab ",
      "  aaaabaRaaabaaRbaaac",
      " abaaaabRabaaabRaabcd",
      "aaaaaaaRaaaaaaRbbbccd",
      "bbabbbbRbbbbabRbbbcde",
      "bcbbbccRbccbbbRbccdce",
      "cbbbbbcRcbbbccRbbbdde",
      "bbccbbbRbbccbbRccbcde",
      "bccbbccRcccbbcRbccdde",
      "cbbccccSbbcccdScccdee",
      "ccdccbcSccccddScdcde ",
      "dccdddcSddccdcSddded ",
    ],
  },

  stack: {
    ink: inks("abcde", HAY, "RST", RED.slice(1)),
    art: [
      "    a  a  b    ",
      "  a ab aab bb  ",
      "  ab aeabeabc  ",
      "a aeabdcbdcbcb ",
      "abbdcaebaebdcbc",
      "aebaebdcbdcaebc",
      "bdcbdcaebaebdcd",
      " aebaebdcbdcbd ",
      " bdcbdcaebaebc ",
      "  bcbbcbdcbcd  ",
      "   bcbbcbccd   ",
      "    RRRRSST    ",
      "    RRRSSTT    ",
      "    bcbbccd    ",
      "   abcbcbccd   ",
      "   bcbbcbccd   ",
      "  abcbcbbcbcd  ",
      "  bcbbcbccbcd  ",
      " abcbcbbcbccdd ",
      " bcb bcbcb cbd ",
    ],
  },

  cornString: {
    ink: inks("12345", WILLOW, "abcde", HAY, "xyz", HUSK),
    hangs: true,
    art: {
      size: [31, 13],
      parts: [
        [["2                             2", "32                           23", " 332                       233 ", "   3322                 2233   ", "     333222         222333     ", "        3333222222223333       "], 0, 0],
        [["xyx", "yzy", "abc", "bac", "abd", "bac", "abd", " c "], 3, 2],
        [["xyx", "yzy", "abc", "bac", "abd", "bac", "abd", " c "], 8, 4],
        [["xyx", "yzy", "abc", "bac", "abd", "bac", "abd", " c "], 14, 5],
        [["xyx", "yzy", "abc", "bac", "abd", "bac", "abd", " c "], 20, 4],
        [["xyx", "yzy", "abc", "bac", "abd", "bac", "abd", " c "], 25, 2],
      ],
    },
  },

  /* for the animals */

  trough: {
    ink: inks("12345", OAK, "ABCD", POND, "n", IRON.slice(3)),
    spots: { water: [1, 1, 21, 3] },
    art: [
      " 2333333333333333333333 ",
      "2BBBAABBBBBBBBBAABBBBCC3",
      "2BAABBBBBCBBBBBBBBBBCCC3",
      "2BBBBBCCBBBBBAABBBBCCCC3",
      "111111111111111111111123",
      "1n22222222322222222222n3",
      "122232222222222223222233",
      "144444444444444444444444",
      " 2222223222222222223333 ",
      " 3333333333333333334444 ",
      "  123              234  ",
      "  123              234  ",
    ],
  },

  churn: {
    ink: inks("ABCDE", METAL),
    art: [
      "     ABC     ",
      "   AABBCCD   ",
      "   CDDDDEE   ",
      "    ABBCD    ",
      " BB ABBCD CD ",
      " C  ABBCD  D ",
      " C ABBBCCD D ",
      "  AABBBBCCD  ",
      " AABBBBBCCCD ",
      " ABBBBBBCCCD ",
      " ABBBBBBCCDD ",
      " ABBBBBBCCDD ",
      " CDDDDDDDDDE ",
      " ABBBBBBCCDD ",
      " ABBBBBBCCDD ",
      " ABBBBBBCCDD ",
      " CCDDDDDDEEE ",
    ],
  },

  hive: {
    ink: inks("abcde", HAY, "k", pens(["#4a2a12"]), "12345", OAK),
    spots: { door: [6, 10, 3, 3] },
    art: [
      "      aabb       ",
      "    aabbbbcc     ",
      "    ccccdddd     ",
      "   aabbbbbccc    ",
      "  aabbbbbbbccd   ",
      "  cccccdddddde   ",
      "  aabbbbbbbccc   ",
      " aabbbbbbbbbccd  ",
      " cccccccdddddde  ",
      " aabbbbbbbbbccc  ",
      " abbbbkkkbbbccd  ",
      " ccccckkkdddddde ",
      " aabbbkkkbbbbccd ",
      "11111111111122223",
      "23333333333333334",
      "  23         34  ",
      "  23         34  ",
    ],
  },

  nest: {
    ink: inks("abcde", HAY),
    art: [
      "   abbabbbc   ",
      " aabeeeeeebbc ",
      "ababbeeeebbccb",
      "bbabbaabbcbccd",
      " cbabbcbabccd ",
      " dcbbccbbccdd ",
      "   dccdccdd   ",
    ],
  },

  nestFull: {
    ink: inks("abcde", HAY),
    art: {
      size: [14, 10],
      parts: [
        some("egg", 1, 1),
        some("egg", 9, 1),
        some("egg", 5, 0, EGGS[3]),
        [["aab    bb  ccb", "babbabbaabbccb", "bbabbaabbcbccd", " cbabbcbabccd ", " dcbbccbbccdd ", "   dccdccdd   "], 0, 4, { seam: HAY[4] }],
      ],
    },
  },

  kennel: {
    ink: inks("12345", OAK, "ABCDE", RED, "wx", CREAM, "k", pens(["#2d1a10"]), "l", pens(["#4a2c1a"])),
    spots: { door: [7, 12, 7, 6] },
    art: [
      "          AB          ",
      "         AABB         ",
      "        AABBCC        ",
      "       AAB22BCC       ",
      "      AAB2223BCC      ",
      "     AAB222323BCC     ",
      "    AAB22232233BCC    ",
      "   AAB2222323333BCC   ",
      "  AAB2wwwwwwwwx33BCC  ",
      " AAB22wkwkkwkwx323BCC ",
      "AAB422wwwwwwwwx3343BCC",
      "BB 122342222223433 CD ",
      "   12223lkkkk3223334  ",
      "   1223lkkkkkk323334  ",
      "   1223kkkkkkk323334  ",
      "   1223kkkkkkk323334  ",
      "   1223kkkkkkk323334  ",
      "   2233kkkkkkk333344  ",
    ],
  },

  birdhouse: {
    ink: inks("12345", OAK, "abcde", CREAM, "ABCDE", SLATE, "k", pens(["#3a2415"])),
    spots: { door: [5, 6, 3, 4] },
    art: [
      "      A      ",
      "     ABB     ",
      "    ABbCC    ",
      "   ABabbCC   ",
      "  ABabbbbCC  ",
      " ABaabbbbcCC ",
      "ABaabdkdbccCC",
      "B aabkkkbcc C",
      "  aabkkkbcd  ",
      "  aabdkdbcd  ",
      "  aabbbbbcd  ",
      "  abb123bcd  ",
      "  cccccccdd  ",
      " 12222222334 ",
      "     234     ",
      "     234     ",
      "     234     ",
      "     234     ",
      "     244     ",
      "     234     ",
      "     234     ",
      "     234     ",
      "     234     ",
      "     234     ",
    ],
  },

  /* around the yard */

  post: {
    ink: inks("12345", OLD),
    spots: { top: [1, 0, 2] },
    art: [
      " 11 ",
      "1112",
      "2234",
      "1224",
      "1224",
      "1234",
      "1224",
      "1224",
      "1224",
      "1324",
      "1224",
      "1224",
      "1224",
      "1234",
      "1224",
    ],
  },

  rail: {
    ink: inks("12345", OLD),
    endless: true,
    spots: { top: [0, 3, 16] },
    art: [
      "                ",
      "                ",
      "                ",
      "1111121111111111",
      "2222222322222222",
      "3333333333343333",
      "                ",
      "                ",
      "1111111111211111",
      "2223222222222222",
      "3333334333333333",
      "                ",
      "                ",
      "                ",
    ],
  },

  gate: {
    ink: inks("12345", OLD, "n", IRON.slice(2)),
    art: [
      "         11 122        ",
      "    112 1122122 112    ",
      "    122 1223122 122    ",
      "112 122 1224122 123 112",
      "122 123 1223122 123 122",
      "1n251n251n251n251n251n3",
      "12341234123412341234123",
      "122 122 1224122 122 122",
      "122 122 1223132 122 122",
      "123 122 1223122 124 122",
      "122 132 1223122 122 132",
      "1n251n251n251n251n251n3",
      "12341234123412341234123",
      "122 122 1223122 122 122",
      "122 123 1223122 122 124",
      "223 223 2233223 223 223",
    ],
  },

  well: {
    ink: inks("12345", OAK, "ABCDE", RED, "abcde", ROCK, "r", WILLOW.slice(1), "ijk", IRON),
    art: [
      "     AAAAAAAAAAAAAAAB     ",
      "    ABBBBBBBBBBBBBBBCC    ",
      "    DDCDDDCDDDCDDDCDDD    ",
      "   ABBBBDBBBBDBBBBDBBCC   ",
      "   DDCDDDCDDDCDDDCDDDCD   ",
      "  ABBDBBBBDBBBBDBBBBDBCC  ",
      "  DDDCDDDCDDDCDDDCDDDCDD  ",
      " AABBBBDBBBBDBBBBDBBBBCCC ",
      " DDDDDDDDDDDDDDDDDDDDDDDD ",
      "    1234            1234  ",
      "    1234            1234  ",
      "    1234   122223   1234ij",
      "    123422222r222333123 ik",
      "    1234   444r44   1234  ",
      "    1234      r     1234  ",
      "    1234      r     1234  ",
      "    1234     ijk    1234  ",
      "    1234    i   k   1234  ",
      "    1234    12223   1234  ",
      "    1234    12234   1234  ",
      "  aaa234aaaaij jkbbb234b  ",
      " abbbbbeeeeeeeeeeeebbbbcc ",
      "abbbeeeeeeeeeeeeeeeeeecccd",
      "abbbbbbbbbbbbbbbbbbbbccccd",
      " ddddddddddddddddddddddde ",
      " abbbbdabbbbcdabbbccdabcd ",
      " bbbccdbbbcccdbbcccddbccd ",
      " ddddddddddddddddddddddde ",
      " abcdabbbbcdabbbbcdabbcce ",
      " bccdbbbcccdbbbcccdbccdde ",
      " ddddddddddddddddddddddde ",
      " abbbcdabbbccdabbcccdbcde ",
    ],
  },

  stump: {
    ink: inks("12345", OAK, "ABCDE", METAL, "wxyz", BOARD),
    art: [
      "                12 ",
      "               123 ",
      "              123  ",
      "             123   ",
      "      AB    123    ",
      "     ABBC  123     ",
      "    AABBCC123      ",
      "    ABBBCC23       ",
      "   wABBBCCDxxxx    ",
      " wwxxABBCDyxxxxxy  ",
      "wxxxyyxDDyyyyyxxxy ",
      "wxxyxxxxxxxxxxyxxy ",
      "zwxxxyyyyyyyyyxxyz ",
      "1zzxxxxxxxxxxxyzz3 ",
      "122zzzzzzzzzzzz343 ",
      "1223223242232243343",
      "1223223242232243345",
      "122233243232243344 ",
    ],
  },

  wheel: {
    ink: inks("12345", OAK, "ABCDE", IRON),
    hangs: true,
    art: [
      "      BBBBB      ",
      "    BB11111CC    ",
      "   B111122222C   ",
      "  B111  2  222C  ",
      " B112   2   222C ",
      " B11 2  2  2 22C ",
      "B11   21122   22C",
      "B12   11223   33D",
      "B122221153333333D",
      "B22   12233   33D",
      "B22   22233   33D",
      " B22 2  3  3 33D ",
      " C223   3   334D ",
      "  C222  3  334D  ",
      "   C222333344D   ",
      "    CC33344DD    ",
      "      DDDDD      ",
    ],
  },

  horseshoe: {
    ink: inks("ABCDE", IRON),
    hangs: true,
    art: [
      "AAB     BCC",
      "ABB     CCD",
      "AEB     CED",
      "ABB     CCD",
      "AEB     CED",
      "ABB     CCD",
      "AEBB   CCED",
      " ABBBCCCCD ",
      "  BBEBECD  ",
      "    CCD    ",
    ],
  },

  bell: {
    ink: inks("abcd", BRASS, "ABCDE", IRON, "e", pens(["#5f3c12"], "#43290c")),
    hangs: true,
    art: [
      "     BC      ",
      "    B  C     ",
      "     BC      ",
      "    abbc     ",
      "   abbbcc    ",
      "   abbbccd   ",
      "   abbbccd   ",
      "   abbbccd   ",
      "   abbbccd   ",
      "  aabbbbccd  ",
      "  ccccccddd  ",
      " aabbbbbccdd ",
      "aabbbbbbcccdd",
      " eeeeBCeeee  ",
      "     CD      ",
    ],
  },

  bellLeft: {
    ink: inks("abcd", BRASS, "ABCDE", IRON, "e", pens(["#5f3c12"], "#43290c")),
    hangs: true,
    art: [
      "         BC        ",
      "        B  C       ",
      "        aBCc       ",
      "       abbbcc      ",
      "       abbbccd     ",
      "      aabbbccd     ",
      "      abbbbccd     ",
      "     aabbbbccd     ",
      " a  aabbbbbccd     ",
      "abaacccbbbccd      ",
      " eabbbbccccdd      ",
      "  eeabbbbccccd     ",
      "   BCeeabbbccdd    ",
      "   CD   eeabccd    ",
      "           eed     ",
    ],
  },

  bellRight: {
    ink: inks("abcd", BRASS, "ABCDE", IRON, "e", pens(["#5f3c12"], "#43290c")),
    hangs: true,
    art: [
      "        BC         ",
      "       B  C        ",
      "       aBCc        ",
      "      abbbcd       ",
      "     aabbbcd       ",
      "     abbbbccd      ",
      "     abbbbccd      ",
      "     abbbbcccd     ",
      "     abbbbbcccd  c ",
      "      abbbbcdddccdd",
      "      abbcccbbcccd ",
      "     aaccbbbbccee  ",
      "    aabbbbbceeBC   ",
      "    abbbcee   CD   ",
      "     aee           ",
    ],
  },

  lantern: {
    ink: inks("ABCDE", RED, "yYz", GLASSES, "wkg", [GLASSES[0], IRON[3], BRASS[2]], "f", GLASSES.slice(1), "123", IRON),
    lit: inks("yYz", LAMPS.slice(1), "wkg", [LAMPS[1], WHITE[0], LAMPS[3]], "f", LAMPS),
    spots: { flame: [4, 9] },
    art: [
      "   112   ",
      "  1   2  ",
      "  2   3  ",
      "   ABC   ",
      "  ABBCD  ",
      " AABBCCD ",
      " CDDDDDE ",
      " BwyYYzD ",
      " ByyfYzD ",
      " ByfkfzD ",
      " BYfkfzD ",
      " BYYgYzD ",
      " ABBCCCD ",
      "AABBBCCCD",
      "CCDDDDDEE",
    ],
  },

  lanternHanging: {
    ink: inks("ABCDE", RED, "yYz", GLASSES, "wkg", [GLASSES[0], IRON[3], BRASS[2]], "f", GLASSES.slice(1), "123", IRON),
    lit: inks("yYz", LAMPS.slice(1), "wkg", [LAMPS[1], WHITE[0], LAMPS[3]], "f", LAMPS),
    hangs: true,
    spots: { flame: [4, 12] },
    art: [
      "    2    ",
      "    3    ",
      "    2    ",
      "    3    ",
      "   123   ",
      "  1   3  ",
      "   ABC   ",
      "  ABBCD  ",
      " AABBCCD ",
      " CDDDDDE ",
      " BwyYYzD ",
      " ByyfYzD ",
      " ByfkfzD ",
      " BYfkfzD ",
      " BYYgYzD ",
      " ABBCCCD ",
      "  CCDDE  ",
    ],
  },

  /* who keeps the birds away */

  scarecrow: scarecrow(0),
  scarecrowLeft: scarecrow(-1),
  scarecrowRight: scarecrow(1),

  /* flowers and stones */

  pot: {
    ink: inks("abcde", CLAY, "s", pens(["#5c3a22"], "#3c190e")),
    art: [
      " sssssss ",
      "abbbbbccd",
      "abbbbbccd",
      "eddddddee",
      " abbbccd ",
      " abbbccd ",
      " abbbccd ",
      "  bbbcd  ",
      "  cccdd  ",
    ],
  },

  potFull: {
    ink: { ...inks("abcde", CLAY, "12345", GREEN), ...inks("ABCD", REDS, "y", SUNNY) },
    art: [
      "    AB    AB  ",
      "  A ABC1 ABCC ",
      " ABC12C2BByBC ",
      "ABBCC232ABBCD ",
      " ByBC123 CC22 ",
      " 1BC22231223  ",
      "12232322323233",
      " 23423432344  ",
      "  abbbbbccd   ",
      "  abbbbbccd   ",
      "  eddddddee   ",
      "   abbbccd    ",
      "   abbbccd    ",
      "   abbbccd    ",
      "    bbbcd     ",
      "    cccdd     ",
    ],
  },

  daisy: {
    ink: inks("12345", GREEN, "abc", PURE, "yz", BRASS.slice(1)),
    art: [
      "  a a  ",
      " aaaab ",
      "aayybbb",
      " ayyzb ",
      "aabzbbc",
      " abbbc ",
      "  b3c  ",
      "   3   ",
      " 1 3 2 ",
      " 12333 ",
      "  133  ",
      "   3   ",
    ],
  },

  poppy: {
    ink: inks("12345", GREEN, "abcd", REDS, "k", pens(["#3a1420"])),
    art: [
      "  ab b  ",
      " abbbcc ",
      "aabbbbcc",
      "abbkkbcd",
      "bbbkkbcd",
      " bccccd ",
      "   3    ",
      "    3   ",
      "    3 2 ",
      " 1  323 ",
      " 12 33  ",
      "  133   ",
      "    3   ",
    ],
  },

  cornflower: {
    ink: inks("12345", GREEN, "abcd", BLUES),
    art: [
      " a b a ",
      "ababbbc",
      " bcccb ",
      "abcdccb",
      " bcccc ",
      "b c3c c",
      "   3   ",
      "   3 2 ",
      " 1 323 ",
      " 1233  ",
      "  133  ",
      "   3   ",
    ],
  },

  dandelion: {
    ink: inks("12345", GREEN, "abcd", SUNNY),
    art: [
      "  aab  ",
      " aabab ",
      "aababbc",
      " bbabcc",
      " bcbcc ",
      "  3c4  ",
      "   3   ",
      "   3   ",
      "1  3  2",
      "12 3 23",
      " 12323 ",
      "  133  ",
    ],
  },

  blowball: {
    ink: inks("12345", GREEN, "abc", PURE),
    art: [
      "  a b  ",
      " abaab ",
      "aabacbb",
      " baccba",
      "ababbbc",
      " bbcbc ",
      "  b3c  ",
      "   3   ",
      "   3   ",
      "1  3  2",
      "12 3 23",
      " 12323 ",
      "  133  ",
    ],
  },

  tulip: {
    ink: inks("12345", GREEN, "abcd", REDS),
    art: [
      " a b c ",
      " abbbc ",
      " abbcd ",
      " bbbcd ",
      "  bcd  ",
      "   3   ",
      "1  3  2",
      "12 3  3",
      "12 3 23",
      " 12323 ",
      " 12323 ",
      "  2334 ",
    ],
  },

  snowdrop: {
    ink: inks("12345", GREEN, "abc", PURE),
    art: [
      "    33   ",
      "   3  3  ",
      "  3   2  ",
      "  3  122 ",
      "  3  aab ",
      "2 3 aabbc",
      "2 3 aabbc",
      "23 3a2b2c",
      "23 3a b c",
      " 2333    ",
      "  2334   ",
    ],
  },

  fern: {
    ink: inks("12345", GREEN),
    art: [
      "         1         ",
      "        122        ",
      "   111  123  222   ",
      " 1122221122223333  ",
      "12 2 22 123 33 3 3 ",
      "2  3  21123 3  3  3",
      "  1111 2223 2222   ",
      "11222222233333333  ",
      "2 22 23322333 33 3 ",
      "  3  3 2334 4  4  4",
      "       2334        ",
    ],
  },

  tuft0: {
    ink: inks("12345", GREEN),
    art: [
      "   1   2 ",
      "1  12 23 ",
      "12 12 23 ",
      " 12123233",
      " 1223233 ",
      "  122334 ",
    ],
  },

  tuft1: {
    ink: inks("12345", GREEN),
    art: [
      " 1   2 ",
      " 12 23 ",
      "  2123 ",
      "2 1233 ",
      " 22334 ",
    ],
  },

  tuft2: {
    ink: inks("12345", GREEN),
    art: [
      "     1       ",
      "  1  12   2  ",
      "  12 12  23  ",
      "1 12 122 23 2",
      "12 12123233 3",
      " 12122323333 ",
      "  122233334  ",
    ],
  },

  stone0: {
    ink: inks("abcde", ROCK),
    art: [
      "  aab  ",
      " aabbcc",
      "abbbccd",
      "bbccddd",
    ],
  },

  stone1: {
    ink: inks("abcde", ROCK),
    art: [
      "    aaab    ",
      "  aaabbbbc  ",
      " aabbbbccccd",
      "aabbbbccbccd",
      "abbccbbbcddd",
      "bbbbbcccdde ",
    ],
  },

  stone2: {
    ink: inks("abcde", ROCK, "123", GREEN.slice(1)),
    art: [
      "     1121       ",
      "   11aa1223     ",
      "  1aaaabb1bcc   ",
      " aaaabbbbbbccd  ",
      " aabbbbccbbbccd ",
      "aabbbbccbbbbbcdd",
      "abbbccbbbbbcccdd",
      "abbbbbbbccccddde",
      "bbbcccccccdddde ",
    ],
  },

  mushroomRed: {
    ink: inks("abcd", REDS, "w", pens(["#fff6ea"], "#4d0e1d"), "xyz", CREAM),
    art: [
      "   aabb   ",
      "  awwbbc  ",
      " aawbbbwc ",
      "aabbbwwbcd",
      "wabbbwbbcw",
      "bbccccccdd",
      "   xyyz   ",
      "   xyyz   ",
      "  xxyyzz  ",
    ],
  },
};
