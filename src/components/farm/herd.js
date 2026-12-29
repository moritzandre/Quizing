/* ====================================================================
   THE HERD — cow, sheep, pig and donkey
   --------------------------------------------------------------------
   Framework-free drawings for animals.js. The cow is kind, the sheep a bit
   dim, the pig content with everything as long as there is mud, and the
   donkey has its doubts. How a drawing is written down: see puppet.js.
   ==================================================================== */

import { SOIL } from "./palette.js";
import { FAR, FLIP, LINE, STEP, pictures, shut, swing, tilt, walk } from "./puppet.js";

/** Legs as [drawing, left edge, how it is laid]: standing still, or on their way. */
const standing = (legs) => legs.map(([rows, x, how]) => [rows, x, 0, how]);

/* ---- cow ---- */

// prettier-ignore
const COW_BODY = [
  "  1155       1111  ",
  " 111555511111155511",
  "1116666655111156666",
  "1126666666511126666",
  "1226666666511222666",
  "2222666776622222276",
  "2222277226622222222",
  "3222222222222222223",
  "3322222222222222233",
  " 333332222222333333",
  "    44333333344    ",
];
// prettier-ignore
const COW_LYING = [
  "  1155       1111    ",
  " 1115555111111555111 ",
  "111666665511115666621",
  "112666666651112666622",
  "122666666651122266622",
  "222266677662222227622",
  "222227722662222222222",
  "322222222222222222223",
  "334444443333344444443",
  " 3222222FF3322222222F",
];
// prettier-ignore
const COW_NECK = [
  "55    ",
  "6655  ",
  "666665",
  "766666",
  " 77666",
  "   77 ",
];
// prettier-ignore
const COW_HEAD = {
  side: [
    "   Y   Y    ",
    "   Yy  Yy   ",
    "    y511y   ",
    " 55 566111  ",
    "5pp6666111  ",
    " 766EK6112  ",
    "   6KK6112  ",
    "   66661PPP ",
    "   7662PPPNP",
    "    22PPPPPP",
    "     3pNNNp ",
  ],
  chew0: [
    "   Y   Y      ",
    "   Yy  Yy     ",
    "    y511y     ",
    " 55 566111    ",
    "5pp6666111    ",
    " 766EK6112    ",
    "   6KK6112    ",
    "   66661PPP   ",
    "   7662PPPNP  ",
    "    22PPPPPP8 ",
    "     3pNNNV8G8",
    "            8 ",
  ],
  chew1: [
    "   Y   Y      ",
    "   Yy  Yy     ",
    "    y511y     ",
    " 55 566111    ",
    "5pp6666111    ",
    " 766EK6112    ",
    "   6KK6112    ",
    "   66661PPP   ",
    "   7662PPPNP  ",
    "    22PPPPPP  ",
    "     3PNNNPV8 ",
    "      pppp 8G8",
    "            8 ",
  ],
  front: [
    "  Y       Y  ",
    "  Yy     yY  ",
    "   y55155y   ",
    "55 5566566 55",
    " p7666166667p",
    "  6EK616EK6  ",
    "  6KK616KK6  ",
    "  71PPPPP17  ",
    "   PPPPPPP   ",
    "   PNPPPNP   ",
    "   pPPPPPp   ",
    "    pNNNp    ",
  ],
  // what is that light?
  oh: [
    "  Y       Y  ",
    "  Yy     yY  ",
    "   y55155y   ",
    "55 EEE1EEE 55",
    " p7EKE1EKE7p ",
    "  6EEE1EEE6  ",
    "  666616666  ",
    "  71PPPPP17  ",
    "   PNPPPNP   ",
    "   PPPPPPP   ",
    "   pPTTTPp   ",
    "    pTTTp    ",
  ],
  down: [
    "   Y      ",
    "  yY 55   ",
    " 5 y6611  ",
    "5p766EK1  ",
    " 7766KK11 ",
    "   66611PP",
    "   7622PPP",
    "    22PPNP",
    "     pNNp ",
  ],
  moo: [
    "         PPP  ",
    "   Y Y  PPNPP ",
    "   YyY1PPPPPP ",
    " 55y5111PPPp  ",
    "5pp566111TTT  ",
    " 766kk11TTTT  ",
    "  666662ttPPp ",
    "  7666222PPp  ",
    "   772222pp   ",
  ],
};
const COW_HEAD_AT = {
  side: [20, 7],
  chew0: [20, 6],
  chew1: [20, 5],
  front: [19, 6],
  oh: [19, 7],
  down: [23, 0],
  moo: [19, 9],
};
// prettier-ignore
const COW_LEG = {
  stand: [
    "122",
    "122",
    "223",
    "223",
    "223",
    "FFf",
  ],
  ahead: [
    "2222   ",
    "122222 ",
    " 332222",
    "   3223",
    "     FF",
    "     Ff",
  ],
  behind: [
    "   2222",
    " 122222",
    "122233 ",
    "2233   ",
    "FF     ",
    "Ff     ",
  ],
};
// prettier-ignore
const COW_TAIL = {
  hang: [
    " 22",
    "22 ",
    "2  ",
    "2  ",
    "3  ",
    "66 ",
    "667",
    " 7 ",
  ],
  out: [
    "  222",
    " 22  ",
    "22   ",
    "3    ",
    "66   ",
    "667  ",
    " 7   ",
  ],
  up: [
    " 6   ",
    "667  ",
    "6722 ",
    "   22",
    "    2",
  ],
};
const COW_TAIL_AT = { hang: [4, 7], out: [2, 8], up: [2, 14] };
// prettier-ignore
const BELL = [
  " r ",
  "GGg",
  "GGg",
  " K ",
];
// prettier-ignore
const UDDER = [
  "PPPp",
  "PPPp",
  " p p",
];

function cow({ head = "side", step, blink, lie, jump, tail = "hang", nod = 0, dance, float }) {
  const face = blink ? shut(COW_HEAD[head]) : COW_HEAD[head];
  const [hx, hy] = COW_HEAD_AT[head];
  if (lie)
    return [
      [COW_LYING, 5, 0],
      [face, hx - 1, hy + nod, LINE],
    ];
  if (jump)
    return [
      [COW_LEG.behind, 6, 1, FAR],
      [COW_LEG.ahead, 20, 1, FAR],
      [UDDER, 11, 3],
      [COW_LEG.behind, 3, 0],
      [COW_LEG.ahead, 17, 0],
      [COW_TAIL.up, 2, 13],
      [COW_BODY, 6, 5],
      [BELL, 23, 5, LINE],
      [face, hx, hy + 2, LINE],
    ];
  // up with the front legs, or out with the hind ones
  if (dance === "up")
    return [
      [COW_LEG.stand, 10, 0, FAR],
      [COW_LEG.ahead, 20, 6, FAR],
      [UDDER, 11, 3],
      [COW_LEG.stand, 7, 0, LINE],
      [COW_LEG.ahead, 17, 4, LINE],
      [COW_TAIL.out, 2, 7],
      [tilt(COW_BODY, 4), 6, 4],
      [BELL, 22, 8, LINE],
      [face, hx - 1, hy + 4, LINE],
    ];
  if (dance === "out")
    return [
      [COW_LEG.behind, 6, 7, FAR],
      [COW_LEG.stand, 21, 0, FAR],
      [UDDER, 11, 4],
      [COW_LEG.behind, 3, 5, LINE],
      [COW_LEG.stand, 18, 0, LINE],
      [COW_TAIL.up, 2, 17],
      [tilt(COW_BODY, -4), 6, 4],
      [BELL, 23, 3, LINE],
      [face, hx, hy - 2, LINE],
    ];
  if (float) {
    const [a, b] = float === "a" ? [2, -2] : [-1, 1];
    return [
      [swing(COW_LEG.stand, a), 10 + Math.min(0, a), 1, FAR],
      [swing(COW_LEG.stand, b), 21 + Math.min(0, b), 0, FAR],
      [UDDER, 11, 3],
      [swing(COW_LEG.stand, b), 7 + Math.min(0, b), 0, LINE],
      [swing(COW_LEG.stand, a), 18 + Math.min(0, a), 1, LINE],
      [COW_TAIL.up, 2, 14 + (float === "a" ? 1 : 0)],
      [COW_BODY, 6, 5],
      [BELL, 22, 6, LINE],
      [face, hx, hy + 1, LINE],
    ];
  }
  const legs = [
    [COW_LEG.stand, 7, LINE],
    [COW_LEG.stand, 18, LINE],
    [COW_LEG.stand, 10, FAR],
    [COW_LEG.stand, 21, FAR],
  ];
  const [nearHind, nearFront, farHind, farFront] = step == null ? standing(legs) : walk(legs, step, STEP.long);
  return [
    farHind,
    farFront,
    [UDDER, 11, 2],
    nearHind,
    nearFront,
    [COW_TAIL[tail], ...COW_TAIL_AT[tail]],
    [COW_BODY, 6, 4],
    head === "down" && [COW_NECK, 22, 7],
    head !== "down" && [BELL, 22, 4, LINE],
    [face, hx, hy + nod, LINE],
  ];
}

/* ---- sheep ---- */

// prettier-ignore
const SHEEP_BODY = [
  "    111  1111  ",
  "  111111111111 ",
  " 11133111331111",
  "111311311131131",
  "111111133111112",
  "113311131131122",
  "231131111111222",
  "222222223322222",
  "322233223223223",
  " 3323323333333 ",
  "  333  333 33  ",
];
// in winter, with all its wool on
// prettier-ignore
const FLEECE = [
  "     1111  111    ",
  "   11111111111111 ",
  "  1111331111133111",
  " 11113113111311311",
  "111111111331111111",
  "111331111311133111",
  "113113111111311312",
  "111111133111111122",
  "113311311311331222",
  "231131111113113222",
  "222222233122222222",
  "322332223322332233",
  " 3323323322332233 ",
  "  333  333  333   ",
];
// prettier-ignore
const SHEEP_HEAD = {
  side: [
    "   1111    ",
    "  111112   ",
    " 11121112  ",
    "55111155   ",
    "766555555  ",
    " 765EE555  ",
    "  66EK5555 ",
    "   66655555",
    "   77666555",
    "     7666NN",
    "       777 ",
  ],
  front: [
    "    1111    ",
    "  11111112  ",
    "  11211112  ",
    "555111111555",
    "766555555667",
    "  5EE55EE6  ",
    "  5EK55KE6  ",
    "  65555556  ",
    "   66NN66   ",
    "    6666    ",
    "     tt     ",
  ],
  bleat: [
    "   1111    ",
    "  11111255 ",
    " 11121155NN",
    "55111555555",
    "7665EE5555 ",
    " 766EK55   ",
    "   666TTT  ",
    "   666Tttt ",
    "    7766666",
    "      7777 ",
  ],
};
const SHEEP_HEAD_AT = { side: [14, 4], front: [12, 5], bleat: [14, 6] };
// prettier-ignore
const SHEEP_LEG = {
  stand: [
    "56",
    "56",
    "66",
    "66",
    "77",
  ],
  ahead: [
    "566  ",
    " 666 ",
    "  667",
    "   77",
  ],
};

function sheep({ head = "side", step, blink, lie, jump, nod = 0, x = 0, dance, wool }) {
  const face = blink ? shut(SHEEP_HEAD[head]) : SHEEP_HEAD[head];
  // whoever has so much wool around the neck carries the head higher, unless there is something to eat down there
  const [body, bx, by, up] = wool ? [FLEECE, 2, 2, nod > -3 ? 1 : 0] : [SHEEP_BODY, 4, 3, 0];
  const [hx, hy] = [SHEEP_HEAD_AT[head][0], SHEEP_HEAD_AT[head][1] + up];
  if (lie)
    return [
      [body, bx, 0],
      [face, hx + x, hy + nod, LINE],
    ];
  if (jump)
    return [
      [SHEEP_LEG.ahead, 4, 1, FAR | FLIP],
      [SHEEP_LEG.ahead, 16, 1, FAR],
      [SHEEP_LEG.ahead, 2, 0, FLIP],
      [SHEEP_LEG.ahead, 14, 0],
      [body, bx, by],
      [face, hx, hy + 1, LINE],
    ];
  if (dance === "up")
    return [
      [SHEEP_LEG.stand, 9, 0, FAR],
      [SHEEP_LEG.ahead, 16, 5, FAR],
      [SHEEP_LEG.stand, 6],
      [SHEEP_LEG.ahead, 14, 3],
      [tilt(body, 3), bx, by],
      [face, hx, hy + 3, LINE],
    ];
  if (dance === "out")
    return [
      [SHEEP_LEG.ahead, 4, 6, FAR | FLIP],
      [SHEEP_LEG.stand, 16, 0, FAR],
      [SHEEP_LEG.ahead, 2, 4, FLIP],
      [SHEEP_LEG.stand, 13],
      [tilt(body, -3), bx, by],
      [face, hx, hy - 1, LINE],
    ];
  const legs = [
    [SHEEP_LEG.stand, 6],
    [SHEEP_LEG.stand, 13],
    [SHEEP_LEG.stand, 9, FAR],
    [SHEEP_LEG.stand, 16, FAR],
  ];
  const [nearHind, nearFront, farHind, farFront] = step == null ? standing(legs) : walk(legs, step, STEP.middle);
  return [farHind, farFront, nearHind, nearFront, [body, bx, by], [face, hx + x, hy + nod, LINE]];
}

/* ---- pig ---- */

// prettier-ignore
const PIG_BODY = [
  "   55511111  ",
  " 15555111111 ",
  "1155511111111",
  "1266622222222",
  "2222222222222",
  "2222226662222",
  "3222226662233",
  " 33333373333 ",
  "   3333333   ",
];
// prettier-ignore
const PIG_HEAD = {
  side: [
    "  1111     ",
    " 111111    ",
    "11111EK1   ",
    "11111KKPPP ",
    "211111PPPPp",
    "221111PNPNp",
    "222211PNPNp",
    "322222kPPPp",
    " 3222kkppp ",
    "   333     ",
  ],
  front: [
    " 22     22 ",
    "3221   1223",
    "33211111233",
    " 311111113 ",
    " 1EK111EK1 ",
    " 1KK111KK1 ",
    " 1PPPPPPP1 ",
    " 2PNPPPNP2 ",
    " 2PNPPPNP2 ",
    " 2kpppppk2 ",
    "  2kkkkk2  ",
    "   33333   ",
  ],
  // upside down, and smiling all the same
  under: [
    "    111    ",
    "  111kPPP  ",
    " 1111kPPPPp",
    "111111PNPNp",
    "111111PNPNp",
    "211111PPPp ",
    "22kk11122  ",
    " 2222222   ",
    "  33333    ",
  ],
};
// prettier-ignore
const PIG_EAR = {
  down: [
    "222 ",
    "3222",
    "3332",
    " 33 ",
  ],
  up: [
    " 2 ",
    "22 ",
    "223",
    "223",
  ],
};
// prettier-ignore
const PIG_LEG = {
  stand: [
    "122",
    "122",
    "223",
    "223",
    "FFf",
  ],
  ahead: [
    "222  ",
    "22222",
    " 332F",
    "   Ff",
  ],
  // in the air, when it lies on its back
  up: [
    "Ff ",
    "12 ",
    "122",
    "122",
  ],
};
// prettier-ignore
const PIG_TAIL = [
  "LL ",
  "l L",
  " L ",
];
// prettier-ignore
const PIG_SITTING = [
  "      1111 ",
  "    1111112",
  "  155111112",
  " 1555511122",
  " 1566622222",
  "12222222223",
  "12223332223",
  "22232223223",
  "22322222323",
  "3232222332F",
  " 3322FF3FFf",
];
// prettier-ignore
const PIG_BELLY = [
  "   1111111   ",
  " 11111111111 ",
  "1112222222222",
  "1222222222222",
  "2222222222222",
  "3222222222233",
  " 33333333333 ",
];
// what flies when a snout is at work
// prettier-ignore
const CRUMBS = [
  [
    "  M   ",
    "M   M ",
    " mMM M",
    "mmmmMm",
    "nmmmmn",
  ],
  [
    "M   M ",
    "      ",
    " M MM ",
    "MmmmMM",
    "nmmmmn",
  ],
];
// prettier-ignore
const MUD = [
  "   MMMM      MMMMM     ",
  " MMmmmmMMMMMMmmmmmMMM  ",
  "nmmmnnnmmmmmmmmnnnmmmmn",
];

function pig({ head = "side", ear = "down", step, blink, nod = 0, x = 0, jump, sit, sleep, roll, root, dance }) {
  const face = blink ? shut(PIG_HEAD[head]) : PIG_HEAD[head];
  /** Head and ear, so many pixels away from where they usually are. */
  const headAt = (dx, dy) =>
    head === "front"
      ? [[face, 12 + dx, 3 + dy, LINE]]
      : [
          [face, 13 + dx, 4 + dy, LINE],
          ear === "up" ? [PIG_EAR.up, 14 + dx, 11 + dy, LINE] : [PIG_EAR.down, 14 + dx, 9 + dy, LINE],
        ];
  if (roll != null) {
    const kick = roll ? 1 : 0;
    return [
      [PIG_LEG.up, 7 - kick, 7 + kick, FAR],
      [PIG_LEG.up, 15 - kick, 8 - kick, FAR | FLIP],
      [PIG_BELLY, 4, 1],
      [PIG_LEG.up, 4 + kick, 7 - kick, LINE],
      [PIG_LEG.up, 11 + kick, 6 + kick, LINE | FLIP],
      [PIG_HEAD.under, 14, 1 + kick, LINE],
      [PIG_EAR.down, 15, 0 + kick, LINE],
      [MUD, 2, 0],
    ];
  }
  if (sit) return [[PIG_TAIL, 2, 1], [PIG_SITTING, 5, 0], ...headAt(-2, 4)];
  if (sleep) return [[PIG_TAIL, 1, 4], [PIG_BODY, 4, 0], ...headAt(0, nod - 4)];
  if (jump)
    return [
      [PIG_LEG.ahead, 4, 1, FAR | FLIP],
      [PIG_LEG.ahead, 15, 1, FAR],
      [PIG_LEG.ahead, 2, 0, FLIP],
      [PIG_LEG.ahead, 13, 0],
      [PIG_TAIL, 1, 8],
      [PIG_BODY, 4, 3],
      ...headAt(0, 1),
    ];
  if (dance === "up")
    return [
      [PIG_LEG.stand, 8, 0, FAR],
      [PIG_LEG.ahead, 15, 5, FAR],
      [PIG_LEG.stand, 5, 0, LINE],
      [PIG_LEG.ahead, 13, 3, LINE],
      [PIG_TAIL, 1, 6],
      [tilt(PIG_BODY, 3), 4, 3],
      ...headAt(-1, 3),
    ];
  if (dance === "out")
    return [
      [PIG_LEG.ahead, 4, 6, FAR | FLIP],
      [PIG_LEG.stand, 15, 0, FAR],
      [PIG_LEG.ahead, 2, 4, FLIP],
      [PIG_LEG.stand, 12, 0, LINE],
      [PIG_TAIL, 1, 11],
      [tilt(PIG_BODY, -3), 4, 3],
      ...headAt(0, -1),
    ];
  const legs = [
    [PIG_LEG.stand, 5, LINE],
    [PIG_LEG.stand, 12, LINE],
    [PIG_LEG.stand, 8, FAR],
    [PIG_LEG.stand, 15, FAR],
  ];
  const [nearHind, nearFront, farHind, farFront] = step == null ? standing(legs) : walk(legs, step, STEP.short);
  return [
    farHind,
    farFront,
    nearHind,
    nearFront,
    [PIG_TAIL, 1, 7],
    [PIG_BODY, 4, 3],
    ...headAt(x, nod),
    root != null && [CRUMBS[root], 19, 0],
  ];
}

/* ---- donkey ---- */

// prettier-ignore
const DONKEY_BODY = [
  " 1111      111 ",
  "111111111171111",
  "112222222272222",
  "122222222272222",
  "222222222222222",
  "322222222222223",
  " 3388888888333 ",
  "   99999999    ",
];
// prettier-ignore
const DONKEY_HEAD = {
  side: [
    " 11  11      ",
    " 1P2 1P2     ",
    " 1P2 1P2     ",
    " 1PP21P2     ",
    "  12665522   ",
    "  66555511   ",
    " 766111111   ",
    " 76188kkk1   ",
    " 76188EK81   ",
    " 772118818888",
    "  7222288888N",
    "    22288888k",
    "     33998kk ",
  ],
  front: [
    "11       11",
    "1P1     1P1",
    "1PP2   1PP2",
    " 1PP2 1PP2 ",
    "  1165611  ",
    "  1115111  ",
    "  kkk1kkk  ",
    "  8EK1EK8  ",
    "  1181811  ",
    "  2888882  ",
    "  8888888  ",
    "  8N888N8  ",
    "  9888889  ",
    "   9kkk9   ",
  ],
  bray0: [
    "        888  ",
    "       888N8 ",
    "     118888  ",
    "   kk11888   ",
    " 55111188TT  ",
    "16551111TTT  ",
    "1P661111TT   ",
    " 1P722TTtt9  ",
    " 11P222tt889 ",
    "  1P2229889  ",
    "    22 999   ",
  ],
  bray1: [
    "       118888",
    "  55 1111888N",
    " 1655kk118888",
    "1P655111EEEE ",
    "11P661111TTT ",
    " 1P62111TTT  ",
    "  1P22TTTtt  ",
    "   22222EEEE ",
    "    33328888 ",
    "       3999  ",
  ],
};
const DONKEY_HEAD_AT = { side: [16, 8], front: [17, 8], bray0: [17, 10], bray1: [17, 10] };
// prettier-ignore
const DONKEY_LEG = [
  "122",
  "122",
  "12 ",
  "12 ",
  "12 ",
  "23 ",
  "FF ",
];
// prettier-ignore
const DONKEY_TAIL = [
  "  11",
  " 12 ",
  " 1  ",
  " 2  ",
  " 2  ",
  "56  ",
  "56  ",
  "567 ",
  " 7  ",
];

function donkey({ head = "side", step, blink, nod = 0, kick }) {
  const face = blink ? shut(DONKEY_HEAD[head]) : DONKEY_HEAD[head];
  const [hx, hy] = DONKEY_HEAD_AT[head];
  const legs = [
    [DONKEY_LEG, 6, LINE],
    [DONKEY_LEG, 14, LINE],
    [DONKEY_LEG, 9, FAR],
    [DONKEY_LEG, 17, FAR],
  ];
  if (kick)
    return [
      [swing(DONKEY_LEG, -5), 5, 5, FAR],
      [DONKEY_LEG, 17, 0, FAR],
      [swing(DONKEY_LEG, -5), 2, 4, LINE],
      [DONKEY_LEG, 14, 0, LINE],
      [DONKEY_TAIL, 2, 8],
      [tilt(DONKEY_BODY, -4), 5, 5],
      [face, hx, hy - 2, LINE],
    ];
  const [nearHind, nearFront, farHind, farFront] = step == null ? standing(legs) : walk(legs, step, STEP.long);
  return [farHind, farFront, nearHind, nearFront, [DONKEY_TAIL, 2, 4], [DONKEY_BODY, 5, 5], [face, hx, hy + nod, LINE]];
}

/* ---- what they are made of ---- */

// what every cow has, whatever her coat looks like
const COWS = {
  skin: ["#ffc9b8", "#f0a394", "#cf7a70", "#8c463f"],
  horn: ["#fff0c9", "#d9b87f", "#7d5c34"],
  hoof: ["#6b4a36", "#47301f", "#2b180e"],
  comb: ["#d8442f", "#a02a20", "#5e1712"],
  gold: ["#ffd65c", "#d99327", "#6f4312"],
  // the daisy she chews on
  pale: ["#ffffff", "#e6dccb", "#c3b69f", "#5c4030"],
  plant: ["#5f9e35", "#3f7a28", "#2c5a1e"],
};
const PIGS = {
  coat: ["#ffd3c6", "#f9afa2", "#e08883", "#b96467", "#7e3b42"],
  mark: ["#ffd3c6", "#f9afa2", "#e08883", "#7e3b42"],
  skin: ["#ff9f97", "#e87c7b", "#c65d63", "#7e3b42"],
  hoof: ["#8d5a52", "#64403c", "#472a2a"],
  legs: ["#c9666b", "#9d484f"],
  soil: SOIL,
};

/** All the pictures of a walk; the head nods twice, once for each front foot. */
const strolling = ({ length: n }) => pictures(n, (step) => ({ step, nod: step % (n / 2) < n / 4 ? 0 : -1 }));

const SHEEP = {
  w: 28,
  build: sheep,
  poses: {
    stand: [{}],
    blink: [{ blink: true }],
    look: [{ head: "front" }],
    graze: [{ nod: -4 }, { nod: -3 }],
    walk: strolling(STEP.middle),
    jump: [{ jump: true }],
    dance: [{ dance: "up" }, { nod: -1 }, { dance: "out" }, { nod: -1 }],
    lie: [{ lie: true, nod: -2 }],
    // chewing the cud
    cud: [
      { lie: true, nod: -2 },
      { lie: true, nod: -1 },
    ],
    // (whoever sleeps breathes)
    sleep: [
      { lie: true, blink: true, nod: -4 },
      { lie: true, blink: true, nod: -3 },
    ],
    bleat: [{ head: "bleat" }],
  },
  pace: { walk: 1 },
  coats: [
    {
      coat: ["#fffdf4", "#f2e9d8", "#d3c3aa", "#a8957c", "#6a5646"],
      mark: ["#8a726a", "#5f4b46", "#43332f", "#2b1f1c"],
      face: { N: "#2b1f1c" },
    },
    {
      coat: ["#fff2cf", "#efd6a4", "#cfae78", "#a08353", "#634a2b"],
      mark: ["#dba878", "#b9804f", "#8d5a35", "#573319"],
    },
    {
      coat: ["#756a6e", "#524a4e", "#393337", "#2e272b", "#2a2124"],
      mark: ["#5c5054", "#3e3539", "#2e272b", "#2a2124"],
      face: { N: "#2a2124" },
    },
  ],
};

export const HERD = {
  cow: {
    w: 36,
    build: cow,
    poses: {
      stand: [{}],
      blink: [{ blink: true }],
      look: [{ head: "front" }],
      graze: [{ head: "down" }, { head: "down", nod: 1 }],
      chew: [{ head: "chew0" }, { head: "chew1" }],
      walk: strolling(STEP.long),
      tail: [{ tail: "out" }, { tail: "up" }],
      moo: [{ head: "moo" }],
      jump: [{ jump: true }],
      dance: [{ dance: "up" }, { blink: true, nod: -1 }, { dance: "out" }, { blink: true, nod: -1, tail: "out" }],
      float: [
        { head: "oh", float: "a" },
        { head: "oh", float: "b" },
      ],
      lie: [{ lie: true, nod: -4 }],
      cud: [
        { lie: true, nod: -4, head: "chew0" },
        { lie: true, nod: -4, head: "chew1" },
      ],
      sleep: [
        { lie: true, blink: true, nod: -7 },
        { lie: true, blink: true, nod: -6 },
      ],
    },
    pace: { walk: 1 },
    coats: [
      {
        ...COWS,
        coat: ["#fffdf5", "#f3e7d3", "#d5c0a4", "#a78c70", "#5c4030"],
        mark: ["#c98348", "#a05e2e", "#74401f", "#43230f"],
      },
      {
        ...COWS,
        coat: ["#ffffff", "#ecebe6", "#c6c5c4", "#93928f", "#45403f"],
        mark: ["#625a5c", "#423a3b", "#322a2a", "#2a1f1e"],
        hoof: ["#5b5048", "#3a302b", "#2b180e"],
        comb: ["#3f7fc0", "#2b5a8e", "#1a3556"],
      },
      {
        ...COWS,
        coat: ["#d99a5c", "#b8733b", "#8d5227", "#683a1a", "#43230f"],
        mark: ["#c98a4d", "#a86532", "#7e4822", "#43230f"],
        skin: ["#ffd9c2", "#eeb59e", "#c98570", "#7c463a"],
      },
    ],
  },
  sheep: SHEEP,
  sheepInFleece: { ...SHEEP, build: (pose) => sheep({ ...pose, wool: true }) },
  pig: {
    w: 26,
    build: pig,
    poses: {
      stand: [{}],
      blink: [{ blink: true }],
      look: [{ head: "front" }],
      root: [
        { nod: -4, root: 0 },
        { nod: -3, root: 1 },
      ],
      walk: pictures(STEP.short.length, (step) => ({ step })),
      jump: [{ jump: true, ear: "up", blink: true }],
      dance: [
        { dance: "up", ear: "up", blink: true },
        { nod: -1, blink: true },
        { dance: "out", ear: "up", blink: true },
        { nod: -1, blink: true },
      ],
      sit: [{ sit: true }],
      doze: [{ sit: true, blink: true }],
      // (whoever sleeps breathes)
      sleep: [
        { sleep: true, blink: true },
        { sleep: true, blink: true, nod: 1 },
      ],
      roll: [{ roll: 0 }, { roll: 1 }],
    },
    pace: { walk: 1 },
    coats: [PIGS, { ...PIGS, mark: ["#7b605e", "#5a4344", "#433032", "#33242a"] }],
  },
  donkey: {
    w: 32,
    build: donkey,
    poses: {
      stand: [{}],
      blink: [{ blink: true }],
      look: [{ head: "front" }],
      walk: strolling(STEP.long),
      bray: [{ head: "bray0" }, { head: "bray1" }],
      kick: [{ nod: -1 }, { kick: true }],
    },
    pace: { walk: 1 },
    coats: [
      {
        coat: ["#c4bab0", "#9d928a", "#766c67", "#574e4b", "#3a3231"],
        mark: ["#6b5f5a", "#4c4240", "#372f2e", "#2a2222"],
        pale: ["#fbf3e4", "#dfd1bb", "#b5a48e", "#5c4e44"],
        skin: ["#f3b6a6", "#cf8a7d", "#a5665d", "#5c3a36"],
        hoof: ["#5b4f49", "#3d3431", "#2a2222"],
        face: { N: "#574e4b" },
      },
    ],
  },
};
