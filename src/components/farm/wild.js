/* ====================================================================
   WILD — nobody has invited them, and they feel at home all the same
   --------------------------------------------------------------------
   Framework-free drawings for animals.js: the crow, the mole, the owl under
   the roof, sparrows, bats, and everybody who is no bigger than a boot. How a
   drawing is written down: see puppet.js.
   ==================================================================== */

import { SOIL } from "./palette.js";
import { FAR, LINE, shut } from "./puppet.js";

/* ---- crow ---- */

// prettier-ignore
const CROW_BODY = {
  standing: [
    "    1111",
    " 5551111",
    "56666112",
    "66677222",
    "77  333 ",
  ],
  flying: [
    "    11111 ",
    "5511111112",
    "6622222222",
    "7   3333  ",
  ],
};
// prettier-ignore
const CROW_HEAD = {
  up: [
    " 111    ",
    "11kkk   ",
    "11EK1yy ",
    "1111Yyyy",
    " 111    ",
  ],
  caw: [
    " 111   yy",
    "11111yyy ",
    "1EK1yyT  ",
    "11111TTT ",
    " 1111yyyy",
    "  11     ",
  ],
  down: [
    " 111 ",
    "11kkk",
    "111EK",
    " 1111",
    "  Yyy",
    "   yy",
    "   y ",
  ],
};
// the shoulder is on the right, the ends of the feathers stick out like fingers
// prettier-ignore
const CROW_WING = {
  up: [
    "5 5     ",
    "55 55   ",
    " 5655 5 ",
    " 5666555",
    "  566666",
    "   76666",
    "     776",
  ],
  level: [
    "    55555",
    "556666667",
    " 7 7 77  ",
  ],
  down: [
    "   55555",
    "  566667",
    " 566667 ",
    " 56667  ",
    "56 67   ",
    "6 67    ",
    "  7     ",
  ],
};
// prettier-ignore
const CROW_LEG = [
  "L ",
  "LL",
];

function crow({ head = "up", x = 0, y = 0, lift = 0, fly, blink }) {
  const face = blink ? shut(CROW_HEAD[head]) : CROW_HEAD[head];
  if (fly) {
    // the wings push the body up, and it sinks while they are raised again
    const [wx, wy, rise] = { up: [4, 6, 0], level: [2, 5, 1], down: [5, -1, 2] }[fly];
    return [
      [CROW_WING[fly], wx + 2, wy + rise + 1, FAR],
      [CROW_BODY.flying, 3, 3 + rise],
      [CROW_HEAD.up, 11, 3 + rise, LINE],
      [CROW_WING[fly], wx, wy + rise, LINE],
    ];
  }
  return [
    [CROW_LEG, 10, lift ? 1 : 0, FAR],
    [CROW_LEG, 8, 0],
    [CROW_BODY.standing, 5, 2 + lift],
    [face, 9 + x, 5 + y + lift, LINE],
  ];
}

/* ---- mole ---- */

// prettier-ignore
const HEAP = {
  low: [
    "    MMMM     ",
    "  MMmmmmMMM  ",
    " MmmnmmmmmmM ",
    "mmmmmmmnmmmmn",
  ],
  moving: [
    "   D     D   ",
    " D    D      ",
    "    MMkMM    ",
    "  MMmkkmmMM  ",
    " MmmnmkmmmmM ",
    "mmmmmmmnmmmmn",
  ],
  // the rim in front of somebody who looks out
  rim: [
    " M         M ",
    "MmMMMMMMMMMmM",
    "mmmmnmmmmmmmn",
  ],
};
// prettier-ignore
const MOLE_HEAD = {
  right: [
    "   1111   ",
    " 11111112 ",
    "111111112 ",
    "11kk11kk2 ",
    "11111PPP2 ",
    "1118PPEPp ",
    "1188PPPPp ",
    "1188kpppk ",
    " 228EE822 ",
  ],
  left: [
    "   1111   ",
    " 11111112 ",
    " 111111112",
    " 1kk11kk12",
    " 1PPP11112",
    " PPEPp8112",
    " PPPPp8822",
    " kpppk8822",
    " 118EE822 ",
  ],
  peek: [
    "   1111   ",
    " 11111112 ",
    "1111111112",
    "11EK11EK12",
    "11KK11KK12",
    "1111PP1122",
    " 11PEPp22 ",
  ],
  grin: [
    "   1111   ",
    " 11111112 ",
    "1111111112",
    "11k1111k12",
    "1k1kPPk1k2",
    "118PEPPp82",
    "1k8PPPPpk2",
    " 1kEEEEk2 ",
    " 228kk822 ",
  ],
};
// prettier-ignore
const MOLE_SNOUT = [
  "  PPP  ",
  " PEPPp ",
  " PPPpp ",
  "11ppp12",
  "1111112",
];
// prettier-ignore
const MOLE_PAW = [
  " PP ",
  "PPPP",
  "FpFp",
];
// prettier-ignore
const CARROT = [
  "V V V",
  " VVV ",
  "  v  ",
  " YYy ",
  "YYYyy",
  "YYYyy",
  " YYy ",
  " YYy ",
  "  y  ",
];

function mole({ rise = 3, head = "right", grab, still, y = 0 }) {
  if (rise === 0) return [[still ? HEAP.low : HEAP.moving, 2, 0]];
  if (rise === 1)
    return [
      [HEAP.low, 2, 0],
      [MOLE_SNOUT, 5, 2, LINE],
      [HEAP.rim, 2, 0, LINE],
    ];
  return [
    [MOLE_HEAD[head], { left: 3, right: 4, peek: 4, grin: 3 }[head], 1 + y],
    [HEAP.rim, 2, 0, LINE],
    grab && [CARROT, 12, 3, LINE],
    [MOLE_PAW, 2, 1, LINE],
    [MOLE_PAW, grab ? 12 : 11, grab ? 2 : 1, LINE],
  ];
}

/* ---- owl ---- */

// prettier-ignore
const OWL_BODY = {
  sitting: [
    "151515152",
    "115151622",
    "161616162",
    "126262622",
    " 2222222 ",
    "  LL LL  ",
  ],
  flying: [
    "    11111 ",
    "5511111112",
    "6562262262",
    " 6 22222  ",
    "     LLLL ",
  ],
};
// prettier-ignore
const OWL_FACE = {
  front: [
    "1       2",
    "11     12",
    "111111112",
    "188818882",
    "8III8III9",
    "8IKI8IKI9",
    "8IIIYIII9",
    "1888y8892",
    " 2299922 ",
  ],
  blink: [
    "1       2",
    "11     12",
    "111111112",
    "188818882",
    "888888889",
    "8kkk8kkk9",
    "8888Y8889",
    "1888y8892",
    " 2299922 ",
  ],
  turned: [
    "1     2  ",
    "11   112 ",
    "111111112",
    "111188818",
    "1118III8I",
    "1118IKI8K",
    "2118IIIYI",
    "221888yY ",
    " 2229992 ",
  ],
};
// prettier-ignore
const OWL_WING = {
  up: [
    "555      ",
    "56555    ",
    " 566655  ",
    " 56566555",
    "  5666656",
    "   666666",
    "     7766",
  ],
  level: [
    "   5555555",
    "5665656667",
    "56666667  ",
    " 7 7 7    ",
  ],
  down: [
    "   55555",
    "  566656",
    " 566667 ",
    " 56567  ",
    " 5667   ",
    "  67    ",
  ],
};

function owl({ face = "front", fly }) {
  if (!fly)
    return [
      [OWL_BODY.sitting, 7, 0],
      [OWL_FACE[face], face === "turned" ? 8 : 7, 5, LINE],
    ];
  const [wx, wy, rise] = { up: [3, 8, 0], level: [2, 6, 1], down: [4, 2, 2] }[fly];
  return [
    [OWL_WING[fly], wx + 3, wy + rise + 1, FAR],
    [OWL_BODY.flying, 4, 2 + rise],
    [OWL_FACE.front, 11, 2 + rise, LINE],
    [OWL_WING[fly], wx, wy + rise, LINE],
  ];
}

/* ---- frog ---- */

// prettier-ignore
const FROG = {
  sit: [
    "    11 11",
    "   1EK1EK",
    "   1KK1KK",
    "  1111111",
    " 11511112",
    "1122kkkk2",
    "122218888",
    "123221888",
    " 22 22 22",
  ],
  croak: [
    "    11 11 ",
    "   1kk1kk ",
    "  11111111",
    " 115111112",
    "1122kkkkkk",
    "1222888888",
    "1232888889",
    " 222888899",
    "  22 999  ",
  ],
  leap: [
    "        11 11",
    "       1EK1EK",
    "       1KK1KK",
    "     1111kkk1",
    "   115111888 ",
    " 22221118822 ",
    "222 222    22",
    "2 22         ",
    "    2        ",
  ],
  land: [
    "        11 11",
    "  111  1EK1EK",
    " 1151111KK1KK",
    "222211111kkk1",
    "2  2211188882",
    " 22 22  222  ",
    "          22 ",
  ],
};
const FROG_AT = { sit: 3, croak: 3, leap: 1, land: 1 };

/* ---- mouse ---- */

// prettier-ignore
const MOUSE = {
  sit: [
    "  11  11  ",
    " 1PP1 1P  ",
    " 1PPP111  ",
    " 31PP1K1  ",
    " 13311111P",
    " 1222118  ",
    "L12228PP  ",
    "L 2228PP  ",
    " LL33 33  ",
  ],
  nibble0: [
    "  11  11  ",
    " 1PP1 1P  ",
    " 1PPP111  ",
    " 31PP1K1  ",
    " 13311111P",
    " 122211PYY",
    "L12228PYYy",
    "L 2228PPyy",
    " LL33 33  ",
  ],
  nibble1: [
    "  11  11  ",
    " 1PP1 1P  ",
    " 1PPP111  ",
    " 31PP1K1  ",
    " 1331111PY",
    " 122211PYY",
    "L12228PYyy",
    "L 2228PP  ",
    " LL33 33  ",
  ],
  run0: [
    " LL    11  ",
    "L     1PP1 ",
    " L 1111PP1 ",
    "  L111111K1",
    "   12221111",
    "  P 333  P ",
    " P        P",
  ],
  run1: [
    "       11  ",
    "LL    1PP1 ",
    "  L1111PP1 ",
    "  L111111K1",
    "   12221111",
    "    333PP  ",
    "     PP P  ",
  ],
};
const MOUSE_AT = { sit: 3, nibble0: 3, nibble1: 3, run0: 2, run1: 2 };

/* ---- sparrow, bat ---- */

// prettier-ignore
const SPARROW = {
  sit: [
    "    111 ",
    "   11K1Y",
    "  511888",
    " 5561889",
    "5566889 ",
    "7  LL   ",
  ],
  peck: [
    "7       ",
    " 55511  ",
    " 566111 ",
    "  8811K ",
    "   LL8Y ",
  ],
  // (it hops instead of walking)
  hop: [
    "    111 ",
    "   11K1Y",
    "  511888",
    "75661889",
    " 56 889 ",
    "    L L ",
    "        ",
    "        ",
  ],
  up: [
    " 5      ",
    " 55     ",
    " 555 11 ",
    "7 5511KY",
    "77211888",
    "  8889  ",
    "        ",
  ],
  down: [
    "     11 ",
    "7 1111KY",
    "77551888",
    "  5568  ",
    "  55    ",
    "  5     ",
  ],
};
// prettier-ignore
const BAT = {
  up: [
    "1           5",
    "11   1 1   55",
    "112  I1I  566",
    " 21111115556 ",
    "   221 66    ",
    "     2 6     ",
  ],
  level: [
    "     1 1     ",
    "  11 I1I 55  ",
    "1111111155555",
    "22 1112666 66",
    "2    2 6    6",
  ],
  down: [
    "     1 1     ",
    "     I1I     ",
    "   1111155   ",
    " 111122666 6 ",
    "112  2 6  666",
    "2           6",
  ],
};

/* ---- bee, butterfly, snail, worm ---- */

// prettier-ignore
const BEE = [
  [
    " WW   ",
    " WWw  ",
    "515115",
    "51515K",
    " 5151 ",
  ],
  [
    "      ",
    "WW    ",
    "5WW115",
    "51W15K",
    " 5151 ",
  ],
];
// prettier-ignore
const BUTTERFLY = {
  open: [
    "55   55",
    "565 565",
    "5865685",
    " 66K66 ",
    " 65K56 ",
    " 5   5 ",
  ],
  half: [
    " 5   5 ",
    " 55 55 ",
    " 58K85 ",
    "  6K6  ",
    "  5K5  ",
    "       ",
  ],
  shut: [
    "  55   ",
    "  565  ",
    "  58K  ",
    "   6K  ",
    "   5K  ",
    "       ",
  ],
  sit: [
    " 555   ",
    "56665 K",
    "58665K ",
    " 5665K ",
    "  566KK",
    "  KKKK ",
  ],
};
// prettier-ignore
const SNAIL = {
  crawl0: [
    "  111   k k",
    " 12221  L L",
    "1123321 888",
    "1232321 88K",
    "1223321888 ",
    " 8888888889",
    "88899999999",
  ],
  crawl1: [
    "   111   k k",
    "  12221  L L",
    " 1123321 888",
    " 1232321 88K",
    " 1223321888 ",
    " 88888888889",
    "888999999999",
  ],
  crawl2: [
    "   111   k  ",
    "  12221  Lk ",
    " 1123321 LL ",
    " 1232321 888",
    " 122332188K ",
    " 8888888889 ",
    "88889999999 ",
  ],
  hide: [
    "  111  ",
    " 12221 ",
    "1123321",
    "1232321",
    "1223321",
    "2222228",
    " 222299",
  ],
};
const SNAIL_AT = { crawl0: 2, crawl1: 1, crawl2: 1, hide: 3 };
// prettier-ignore
const WORM = {
  peek: [
    "  111  ",
    " 1K1K2 ",
    " 11k12 ",
    "  122  ",
    "  112  ",
    " DM2mD ",
    "DmmmmmD",
  ],
  wriggle0: [
    "  11   11 ",
    " 1221 1K1K",
    "12  111 2 ",
    "2    22   ",
  ],
  wriggle1: [
    " 1    11  ",
    "121  1K1K ",
    "  1211 2  ",
    "   22     ",
  ],
  wriggle2: [
    "     111  ",
    "    12K1K ",
    "11 12  2  ",
    " 1112     ",
  ],
};

/** For somebody whose pictures are drawn in one piece. */
const whole =
  (drawings, at) =>
  ({ draw, blink }) => [[blink ? shut(drawings[draw]) : drawings[draw], at[draw] ?? at, 0]];

const EARTH = { soil: SOIL, dirt: SOIL.slice(1, 3) };

export const WILD = {
  crow: {
    w: 22,
    build: crow,
    poses: {
      stand: [{}],
      blink: [{ blink: true }],
      hop: [{ y: -1 }, { lift: 1 }],
      fly: [{ fly: "up" }, { fly: "level" }, { fly: "down" }],
      caw: [{ head: "caw" }],
      peck: [{ head: "down", x: 1, y: -5 }],
    },
    coats: [
      {
        coat: ["#7a84a8", "#48506e", "#2f344c", "#25283f", "#1d2036"],
        mark: ["#66709a", "#3b4260", "#282c44", "#1d2036"],
        horn: ["#b9b2b4", "#7b747b", "#322d35"],
        legs: ["#5a5560", "#3d3944"],
        face: { k: "#1d2036" },
      },
    ],
  },
  mole: {
    w: 18,
    build: mole,
    poses: {
      rise: [{ rise: 0 }, { rise: 1 }, { y: -1 }],
      look: [{ head: "left" }, { head: "right" }],
      grab: [{ head: "grin", grab: true }],
      duck: [{ head: "peek" }],
      // what he leaves behind
      heap: [{ rise: 0, still: true }],
    },
    coats: [
      {
        coat: ["#8d7a82", "#67555f", "#483a43", "#372c35", "#2b2129"],
        pale: ["#d9c3bb", "#b39a94", "#8a736f", "#4a3a3c"],
        skin: ["#ffc0b3", "#f0968d", "#c96c69", "#7b3a3f"],
        hoof: ["#fff3e0", "#d9c3a8", "#7b3a3f"],
        horn: ["#ff9d3c", "#e0701f", "#8a3d10"],
        plant: ["#4fa33a", "#37802b", "#1f5128"],
        ...EARTH,
      },
    ],
  },
  owl: {
    w: 24,
    build: owl,
    poses: {
      sit: [{}],
      blink: [{ face: "blink" }],
      turn: [{ face: "turned" }],
      fly: [{ fly: "up" }, { fly: "level" }, { fly: "down" }],
    },
    coats: [
      {
        coat: ["#d3a56c", "#a87643", "#7a4f2b", "#5a391f", "#3b2413"],
        mark: ["#e6c08a", "#8f6136", "#6a4526", "#3b2413"],
        pale: ["#fff3dc", "#ecd3a8", "#c9a877", "#6e4f30"],
        horn: ["#ffb63e", "#c97a1f", "#6e3f10"],
        legs: ["#e0a040", "#a86f22"],
        face: { I: "#ffc93a" },
      },
    ],
  },
  frog: {
    w: 16,
    build: whole(FROG, FROG_AT),
    poses: {
      sit: [{ draw: "sit" }],
      blink: [{ draw: "sit", blink: true }],
      croak: [{ draw: "croak" }],
      jump: [{ draw: "leap" }, { draw: "land" }],
    },
    coats: [
      {
        coat: ["#b4e35f", "#7cc142", "#4b9636", "#34752f", "#1f4a24"],
        mark: ["#d5f28a", "#a3d957", "#6cb040", "#1f4a24"],
        pale: ["#fbf6c8", "#e2dc93", "#b9b562", "#4b6a2c"],
        face: { k: "#2f5a26" },
      },
    ],
  },
  mouse: {
    w: 16,
    build: whole(MOUSE, MOUSE_AT),
    poses: {
      sit: [{ draw: "sit" }],
      blink: [{ draw: "sit", blink: true }],
      nibble: [{ draw: "nibble0" }, { draw: "nibble1" }],
      run: [{ draw: "run0" }, { draw: "run1" }],
    },
    pace: { run: 3 },
    coats: [
      {
        coat: ["#d8c3b1", "#b09784", "#85705f", "#665447", "#45372f"],
        pale: ["#fff6ea", "#e6d5c3", "#bba691", "#5c4a3f"],
        skin: ["#ffbdb0", "#e58f86", "#b9655f", "#6e3a38"],
        horn: ["#ffd65c", "#df9f2f", "#7d4d14"],
        legs: ["#d98a80", "#b36a62"],
        face: { k: "#b09784" },
      },
    ],
  },
  sparrow: {
    w: 10,
    build: whole(SPARROW, 1),
    poses: {
      sit: [{ draw: "sit" }],
      blink: [{ draw: "sit", blink: true }],
      peck: [{ draw: "peck" }, { draw: "sit" }],
      hop: [{ draw: "hop" }],
      fly: [{ draw: "up" }, { draw: "down" }],
    },
    coats: [
      {
        coat: ["#c8925c", "#9c673c", "#7a4c2a", "#5b3720", "#38200f"],
        mark: ["#a06a3c", "#6b4324", "#4d2f1a", "#38200f"],
        pale: ["#fff3dc", "#dcc39c", "#b89b74", "#5b3f28"],
        horn: ["#ffc45a", "#c9812a", "#6e4313"],
        legs: ["#b5713a", "#8a5028"],
        face: { k: "#6b4324" },
      },
    ],
  },
  bat: {
    w: 16,
    build: whole(BAT, 1),
    poses: { fly: [{ draw: "up" }, { draw: "level" }, { draw: "down" }] },
    coats: [
      {
        coat: ["#9a86c0", "#75609c", "#54447a", "#3d315c", "#2a2145"],
        mark: ["#75609c", "#54447a", "#3d315c", "#2a2145"],
        face: { I: "#ffd873" },
      },
    ],
  },
  bee: {
    w: 8,
    build: whole(BEE, 1),
    poses: { fly: [{ draw: 0 }, { draw: 1 }] },
    coats: [
      {
        coat: ["#ffe27a", "#ffc93a", "#e0962a", "#b06a1c", "#5a3512"],
        mark: ["#6a4422", "#4a2d16", "#33200f", "#2b180e"],
        water: ["#f2fbff", "#bfe2ee"],
      },
    ],
  },
  butterfly: {
    w: 10,
    build: whole(BUTTERFLY, 1),
    poses: { fly: [{ draw: "open" }, { draw: "half" }, { draw: "shut" }], sit: [{ draw: "sit" }] },
    coats: [
      ["#ffb63e", "#ec7f22", "#b4541a", "#5e2a10", "#fff3c4"],
      ["#9fd8ff", "#4d9fe6", "#2c6cb0", "#173a66", "#ffffff"],
      ["#fff6a8", "#ffd84e", "#dba52e", "#75501a", "#ff9d3c"],
      ["#ffc6e2", "#ee7fb6", "#b84e8a", "#5e2348", "#ffffff"],
    ].map(([lit, base, shade, line, spot]) => ({
      coat: [lit, base, shade, shade, line],
      mark: [lit, base, shade, line],
      pale: [spot, spot, spot, line],
    })),
  },
  snail: {
    w: 14,
    build: whole(SNAIL, SNAIL_AT),
    poses: {
      crawl: [{ draw: "crawl0" }, { draw: "crawl1" }, { draw: "crawl2" }],
      hide: [{ draw: "hide" }],
    },
    pace: { crawl: 1 / 3 },
    coats: [
      {
        coat: ["#f3c27a", "#d1883f", "#94552a", "#6b3a1c", "#4a2613"],
        pale: ["#f4e6b8", "#d8c284", "#a99257", "#5e4a26"],
        legs: ["#d8c284", "#a99257"],
      },
    ],
  },
  worm: {
    w: 14,
    build: whole(WORM, { peek: 3, wriggle0: 2, wriggle1: 2, wriggle2: 2 }),
    poses: {
      peek: [{ draw: "peek" }],
      wriggle: [{ draw: "wriggle0" }, { draw: "wriggle1" }, { draw: "wriggle2" }],
    },
    coats: [{ coat: ["#ffb9ad", "#ee8a80", "#c46460", "#a04d4c", "#6e2f33"], ...EARTH }],
  },
};
