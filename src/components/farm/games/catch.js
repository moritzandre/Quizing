/* ====================================================================
   THE CATCH — what bites when the farm goes fishing
   --------------------------------------------------------------------
   Framework-free drawings for fishing.js: fish, and whatever else has sunk
   to the bottom of the pond over the years. Everything looks to the right
   and is lit from the upper left. `catchOf(name)` is the painted picture.
   ==================================================================== */

import { rasterise, withOutline } from "../../scene/pixelTools.js";

/** Tones that all of them share. */
const BASE = { K: "#2b180e", W: "#fffaf0", w: "#d9d3c3" };

// D the back, B the side, L its light, A the belly, F the fins, S stripes or spots
// prettier-ignore
const MINNOW = [
  "   DDDDD   ",
  "F DBLLBBD  ",
  "FFBLBBBBWK ",
  " FBBBBBBBBB",
  "FFBAAAAAAB ",
  "F  AAAAA   ",
  "    F      ",
];
// prettier-ignore
const PERCH = [
  "     F FF      ",
  "    FFFFFFF    ",
  "F  DDSDDSDDD   ",
  "FFDBLSLBSBBBD  ",
  " FFBBSBBSBBWKB ",
  " FFBBSBBSBBBBBB",
  "FFBBASAASAABB  ",
  "F  AAAAAAAAA   ",
  "     FF  FF    ",
  "     F   F     ",
];
// prettier-ignore
const CARP = [
  "       FFFFF        ",
  "      DDDDDDDD      ",
  "F   DDBLLLLBBBDD    ",
  "FF DBLSLSLSBBBBBD   ",
  "FFFBSLSLSLSBDBBWKB  ",
  " FFBBSLSBSBBDBBWWBB ",
  " FFBSBSBSBSBDBBBBBBB",
  "FFFBBSBSBSBBDBBBBK  ",
  "FF  BBAAAAAABBBB K  ",
  "F     AAAAAAAAA     ",
  "      FFF   FF      ",
  "       F     F      ",
];
// prettier-ignore
const PIKE = [
  "       FF               ",
  "F     DDDDDDDDDD        ",
  "FF DDDLSBSBSBLDDWKDD    ",
  " FFDBBSBSBSBSBBBBBBBDDD ",
  " FFBBSBSBSBSBSBBBBBBBBBB",
  "FF ABBBBBBBBBBAAAAWAWAW ",
  "F   AAAAAAAAAAAAABBBBB  ",
  "     FF      FF         ",
];
// prettier-ignore
const PUFFER = [
  "    S  S  S    ",
  "  S  DDDDD  S  ",
  "    DBBLBBD    ",
  "S DBBLBBBBBD S ",
  "F DBLBBSBWWBB  ",
  "FFBBBBBBBWKBBK ",
  "FFBBSBBBBBBBKK ",
  "F BBABBABBABB  ",
  "S  AAAAAAAAA  S",
  "    AAAAAAA    ",
  "  S  AAAAA  S  ",
  "    S  S  S    ",
];

const FISH = {
  bleak: [MINNOW, { D: "#4f7f9c", B: "#9fc6d4", L: "#e6f6f6", A: "#f6fbf2", F: "#7fa9bd" }],
  goldfish: [MINNOW, { D: "#c9541f", B: "#f08a34", L: "#ffd27a", A: "#ffe9b0", F: "#e2622a" }],
  roach: [MINNOW, { D: "#4d7a4a", B: "#8dbb62", L: "#d8ec9c", A: "#f4f2cf", F: "#d3553a" }],
  perch: [PERCH, { D: "#4a6f33", B: "#9cb84a", L: "#d6e484", A: "#f3efc4", F: "#e0653a", S: "#3b5a2c" }],
  parrot: [PERCH, { D: "#2f6fa6", B: "#49a9cf", L: "#a9e4ea", A: "#e6f7e8", F: "#f2b53f", S: "#24598c" }],
  carp: [CARP, { D: "#8a4f1f", B: "#cf8a34", L: "#ffd98a", A: "#ffeec0", F: "#a8571f", S: "#b8712a" }],
  koi: [CARP, { D: "#d9482a", B: "#fff1dc", L: "#ffffff", A: "#fffaf0", F: "#f0a08a", S: "#ee6a3c" }],
  pike: [PIKE, { D: "#44683a", B: "#7fa04e", L: "#c2d67c", A: "#f1ecc2", F: "#c98f50", S: "#5b8040" }],
  puffer: [PUFFER, { D: "#c98a24", B: "#f7cb55", L: "#ffe9a3", A: "#fff6dc", F: "#ee8560", S: "#a86a1a" }],
};

const OTHER = {
  // an old boot, with a hole where the big toe was
  boot: [
    // prettier-ignore
    [
      " aaaaaaa   ",
      " bLbbbbc   ",
      "  bbbbbc   ",
      "  bLbKbc   ",
      "  bbbWbc   ",
      "  bLbKbc   ",
      "  bbbbbcc  ",
      "  bLbbbbbc ",
      " bbbbbbbbbc",
      " bbbbbbbKKc",
      " ccccccccc ",
      " KKKK KKKK ",
    ],
    { a: "#c98f50", b: "#8a5a35", c: "#5e3b22", L: "#b07a4a" },
  ],
  // a tin can; somebody was at home in it
  can: [
    // prettier-ignore
    [
      "     llm ",
      "    lLm  ",
      " llllmm  ",
      "lLKKKKKm ",
      "mllllllmd",
      "lLlmmmmd ",
      "RrRWWRRr ",
      "RLRWKWRr ",
      "RrRWWRRr ",
      "lLlmmmmd ",
      "mlllmmdd ",
      "  dddd   ",
    ],
    { l: "#d9e4e2", L: "#ffffff", m: "#9db2b8", d: "#5f7782", R: "#d3553a", r: "#8f3022" },
  ],
  // a sock that has been missing since the last wash
  sock: [
    // prettier-ignore
    [
      " WWWWWW   ",
      " wWWWWw   ",
      " RRRRRr   ",
      " WWWWWw   ",
      " RRRRRr   ",
      " WWWWWw   ",
      " RRRRRRr  ",
      " WWWWWWWw ",
      " RRRRRRWWw",
      "  RRRRWWWw",
      "   rrrwww ",
    ],
    { R: "#d3553a", r: "#97341f" },
  ],
  // a rubber duck
  duck: [
    // prettier-ignore
    [
      "     YYY    ",
      "    YLYYY   ",
      "    YYYWKO  ",
      "    YYYYYOOO",
      "Y   yYYYY   ",
      "YY YYYYYYY  ",
      "YYYYLLYYYYY ",
      " YYYYYLYYYy ",
      " yYYYYYYYyy ",
      "  yyyyyyyy  ",
    ],
    { Y: "#ffd34a", L: "#fff3b8", y: "#d9942a", O: "#ee7a34" },
  ],
  // a letter in a bottle
  bottle: [
    // prettier-ignore
    [
      "  bb  ",
      "  BB  ",
      "  gG  ",
      "  gG  ",
      " gLGG ",
      "gLGGGd",
      "gLWWwd",
      "gLWwwd",
      "gLWWwd",
      "gLWwwd",
      "gGWWwd",
      "gGGGGd",
      " dddd ",
    ],
    { b: "#e8bd7c", B: "#a9713c", g: "#8fd0b8", G: "#4f9f8a", L: "#dff7ec", d: "#2f6f66" },
  ],
  // an alarm clock, still running
  clock: [
    // prettier-ignore
    [
      " mm d mm ",
      "mLmdddmLm",
      "mm RRR mm",
      "  RWWWR  ",
      " RWWKWWR ",
      "RLWWKWWWr",
      "RLWWKKWWr",
      "RWWWWWWWr",
      " RWWWWWr ",
      "  RRRrr  ",
      " d     d ",
    ],
    { m: "#e0a93a", L: "#fff0b0", d: "#5f4a2a", R: "#46a6c9", r: "#2b739f" },
  ],
};

/** A crab in two pictures: with its claws open, and shut. */
const CRAB = [
  // prettier-ignore
  [
    " R   R       R   R ",
    "RRL  RR     RR  LRR",
    "RRL RRR     RRR LRR",
    "RRRRRRR K K RRRRRRR",
    " RRRRR  W W  RRRRR ",
    "   RR  RRRRR  RR   ",
    "    RRRLLRRRRRR    ",
    "    RRLRRRRRRRr    ",
    "   RRRRKRRRKRRrr   ",
    "  r RRRRKKKRRrr r  ",
    " r  r rrrrrrr r  r ",
    "    r         r    ",
  ],
  // prettier-ignore
  [
    "                   ",
    "  RRR         RRR  ",
    " RRLRR       RRLRR ",
    " RRLRRR K K RRRLRR ",
    " RRKKRR W W RRKKRR ",
    "  RRR  RRRRR  RRR  ",
    "    RRRLLRRRRRR    ",
    "    RRLRRRRRRRr    ",
    "   RRRRKRRRKRRrr   ",
    "  r RRRRKKKRRrr r  ",
    " r  r rrrrrrr r  r ",
    "    r         r    ",
  ],
];
const SHELL = { R: "#e8593a", r: "#a8321f", L: "#ffa27c" };

const LINE = "#2b180e";
const paint = ([rows, palette]) => withOutline(rasterise(rows, { ...BASE, ...palette }), LINE);
const made = {};

/** What sticks out of a basket when a fish has landed in it: its tail, or its head. */
// prettier-ignore
const TAIL = [
  "F    F",
  "FF  FF",
  " FFFF ",
  "  BB  ",
  " LBBD ",
  " LBBD ",
  " LBBD ",
];
// prettier-ignore
const HEAD = [
  "  LB  ",
  " LBBB ",
  " WKBBD",
  "LBBBBD",
  "LBBBBD",
  "FAABBD",
  "FAABBD",
];

/** The names of everything that can bite: fish by their size, and the rest. */
export const SMALL = ["bleak", "goldfish", "roach"];
export const LARGE = ["perch", "parrot", "carp", "koi", "pike", "puffer"];
export const JUNK = ["boot", "can", "sock", "duck", "bottle", "clock", "crab"];

/**
 * The part of a catch that sticks out of a basket: a fish's tail or its head, the upper end of anything else.
 * @param {string} name One of SMALL, LARGE or JUNK.
 * @returns {HTMLCanvasElement}
 */
export function lootOf(name) {
  return (made[`${name} in a basket`] ??= FISH[name]
    ? paint([Object.keys(FISH).indexOf(name) % 3 === 1 ? HEAD : TAIL, FISH[name][1]])
    : paint([OTHER[name][0].slice(0, 7), OTHER[name][1]]));
}

/**
 * Something that has been caught, as a picture with a dark line around it.
 * @param {string} name One of SMALL, LARGE or JUNK.
 * @param {number} [frame] Of a crab, whose claws open and shut.
 * @returns {HTMLCanvasElement}
 */
export function catchOf(name, frame = 0) {
  const key = name === "crab" ? `crab${frame % 2}` : name;
  return (made[key] ??= paint(name === "crab" ? [CRAB[frame % 2], SHELL] : FISH[name] || OTHER[name]));
}
