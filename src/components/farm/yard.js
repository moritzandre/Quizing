/* ====================================================================
   THE YARD — hens and their rooster, chicks, ducks, the dog and the cat
   --------------------------------------------------------------------
   Framework-free drawings for animals.js. The rooster is vain, the dog is
   glad to see you, and the cat above it all. How a drawing is written down:
   see puppet.js.
   ==================================================================== */

import { SOIL, WATER } from "./palette.js";
import { FAR, FLIP, LINE, STEP, pictures, shut, swing, tilt, walk } from "./puppet.js";

/* ---- hen ---- */

// prettier-ignore
const HEN_BODY = [
  "1         ",
  "12    11  ",
  "1121111111",
  "1115566112",
  "2256666122",
  " 22777222 ",
  "  33333   ",
];
// prettier-ignore
const HEN_SITTING = [
  "1          ",
  "12     11  ",
  "1121111111 ",
  "11155661112",
  "12566661122",
  "22267772223",
  " 22222222  ",
];
// prettier-ignore
const HEN_HEAD = {
  up: [
    " R    ",
    " RRr  ",
    " 1111 ",
    " 1K1YY",
    " 1K1Yy",
    "1111R ",
  ],
  tilted: [
    "   R   ",
    "  RRr  ",
    " 11111 ",
    "1K1111 ",
    "1K1YK1 ",
    "11YYK1 ",
    " 1RR11 ",
  ],
  down: [
    "111   ",
    "1111  ",
    " 1K1R ",
    " 1K1RR",
    "  11r ",
    "  YY  ",
    "  Y   ",
  ],
  low: [
    "  RR   ",
    "1 RRr  ",
    "11111  ",
    "111K1YY",
    " 11K1Yy",
    "  111R ",
  ],
  scared: [
    "  RR   ",
    "1 RRr  ",
    "11111YY",
    "111K1Y ",
    " 11K1TY",
    "  11RYY",
  ],
  tucked: [
    "  R   ",
    " RRr  ",
    " 1111 ",
    " 1111Y",
    " 1kk1y",
    "11111 ",
  ],
};
const HEN_HEAD_AT = { up: [9, 5], tilted: [8, 4], down: [10, 0], low: [10, 3], scared: [10, 4], tucked: [8, 3] };
// a wing that is lifted, and one that beats down: the shoulder is on the right
// prettier-ignore
const WING = {
  up: [
    "55    ",
    "5655  ",
    " 5665 ",
    "556665",
    " 56665",
    "  5776",
    "   77 ",
  ],
  out: [
    "    555 ",
    "  556665",
    " 5666665",
    "55666677",
    " 666677 ",
    "66 67   ",
    " 7      ",
  ],
};
// prettier-ignore
const HEN_LEG = {
  stand: [
    "L ",
    "L ",
    "LL",
  ],
  ahead: [
    "L   ",
    " L  ",
    "  LL",
  ],
  behind: [
    "  L",
    " L ",
    "L  ",
    "L  ",
  ],
};
// what flies away behind a hen who scratches
// prettier-ignore
const SCRATCHED = [
  [
    "D   ",
    "  D ",
    " d D",
    "Dd  ",
  ],
  [
    " D  ",
    "D  d",
    "  D ",
    "d dD",
  ],
];

function hen({ head = "up", x = 0, y = 0, step, run, blink, sit, wing, lift = 0, scratch }) {
  const face = blink ? shut(HEN_HEAD[head]) : HEN_HEAD[head];
  const [hx, hy] = HEN_HEAD_AT[head];
  if (sit)
    return [
      [HEN_SITTING, 4, 0],
      [face, hx + x, hy - 1 + y, LINE],
    ];
  const { stand, ahead, behind } = HEN_LEG;
  let legs = [
    [stand, 9, 0, FAR],
    [stand, 7, 0],
  ];
  if (step != null) legs = walk([[stand, 8], [stand, 8, FAR]], step, STEP.short).reverse(); // prettier-ignore
  if (run != null) {
    const strides = [[ahead, 9, 0], [stand, 8, 0], [behind, 5, 0], [stand, 8, 1]]; // prettier-ignore
    legs = [[...strides[(run + 2) % 4], FAR], strides[run]];
  }
  if (scratch != null) legs = [legs[0], scratch ? [behind, 4, 0] : [ahead, 8, 0], [SCRATCHED[scratch], 1, 0]];
  return [
    ...legs,
    [HEN_BODY, 4, 2 + lift],
    [face, hx + x, hy + y + lift, LINE],
    wing && [WING[wing], wing === "up" ? 4 : 2, (wing === "up" ? 5 : 1) + lift, LINE],
  ];
}

/* ---- rooster ---- */

// prettier-ignore
const ROOSTER_TAIL = [
  "  AAA  ",
  " AaaaA ",
  "Aab aaA",
  "ab AAaA",
  "a Aabaa",
  "b aabaa",
  "  b  bb",
];
// prettier-ignore
const ROOSTER_BODY = [
  "1    111",
  "11555111",
  "12666612",
  " 2677722",
  "  33333 ",
];
// prettier-ignore
const ROOSTER_HEAD = {
  up: [
    "  R R R ",
    "  RRRRr ",
    "  8888r ",
    "  8RK8YY",
    "  8RK8Yy",
    "  889R  ",
    " 88899R ",
    " 88999  ",
    "889990  ",
    " 9 9 9  ",
  ],
  back: [
    " R R R ",
    " RRRRr ",
    " 8888r ",
    " 8RK8YY",
    " 8RK8Yy",
    " 889R  ",
    "88899R ",
    "888999 ",
    "8899990",
    " 9 9 9 ",
  ],
  crow: [
    "      YY ",
    "  RR YY  ",
    " RRR8YTTY",
    "RRr88TYY ",
    "R r8k8R  ",
    "  8888RR ",
    "  8889 R ",
    "  8899   ",
    " 88999   ",
    " 889990  ",
    "  9 9 9  ",
  ],
};
const ROOSTER_HEAD_AT = { up: [10, 4], back: [9, 4], crow: [10, 5] };
// prettier-ignore
const ROOSTER_LEG = [
  "L ",
  "L ",
  "L ",
  "LL",
];

function rooster({ head = "up", x = 0, y = 0, step, blink, wing, tail = 0, tall = 0 }) {
  const face = blink ? shut(ROOSTER_HEAD[head]) : ROOSTER_HEAD[head];
  const [hx, hy] = ROOSTER_HEAD_AT[head];
  let legs = [
    [ROOSTER_LEG, 11, 0, FAR],
    [ROOSTER_LEG, 9, 0],
  ];
  if (step != null) legs = walk([[ROOSTER_LEG, 10], [ROOSTER_LEG, 10, FAR]], step, STEP.short).reverse(); // prettier-ignore
  return [
    ...legs,
    [ROOSTER_TAIL, 4, 5 + tail],
    [ROOSTER_BODY, 7, 3 + tall],
    [face, hx + x, hy + y, LINE],
    wing && [WING[wing], wing === "up" ? 6 : 5, (wing === "up" ? 6 : 1) + tall, LINE],
  ];
}

/* ---- chick ---- */

// prettier-ignore
const CHICK = {
  stand: [
    " 111  ",
    "11K11 ",
    "11111Y",
    "12221 ",
    " 222  ",
    " L L  ",
  ],
  up: [
    " 111  ",
    "11K11 ",
    "11111Y",
    "21221 ",
    " 222  ",
    " L L  ",
    "      ",
  ],
  peck: [
    " 11   ",
    "11111 ",
    "122K1 ",
    " 2221Y",
    " L L  ",
  ],
};
// prettier-ignore
const EGG = {
  whole: [
    "  88 ",
    " 8889",
    "88889",
    "88899",
    "88999",
    " 990 ",
  ],
  crack: [
    "  88 ",
    " 8N89",
    "88N89",
    "8NN99",
    "888N9",
    " 990 ",
  ],
  peep: [
    "  88  ",
    " 8889 ",
    "88899 ",
    "N8N8N ",
    "1K11YY",
    "88N89 ",
    "88899 ",
    " 990  ",
  ],
  hatched: [
    "  88  ",
    " 8889 ",
    "N8N8N ",
    "11K11 ",
    "11111Y",
    "12221 ",
    " 222  ",
    " L L  ",
  ],
};

const chick = ({ body, egg, blink }) => [[egg ? EGG[egg] : blink ? shut(CHICK[body]) : CHICK[body], 3]];

/* ---- duck ---- */

// prettier-ignore
const DUCK_BODY = [
  "1        ",
  "11   111 ",
  "F15551111",
  "f16666112",
  " 2277722 ",
  "  33333  ",
];
// prettier-ignore
const DUCK_HEAD = {
  up: [
    " AAA    ",
    "AAKAaYY ",
    "AAKAaYYY",
    "aAAaayy ",
    " 888    ",
    " 555    ",
  ],
  gasp: [
    " AAAa   ",
    "AAEKaYYY",
    "AAKKaYY ",
    "aAKKaTT ",
    " aaa yyy",
    " 888    ",
    " 555    ",
  ],
  // (its eye is so narrow that a shut one would only look smaller)
  asleep: [
    " AAA    ",
    "AAAAaYY ",
    "AkkAaYYY",
    "aAAaayy ",
    " 888    ",
    " 555    ",
  ],
};
// head under water, feet in the air
// prettier-ignore
const DUCK_DIVING = [
  [
    "  F      ",
    "  11     ",
    "LL111  LL",
    " L11112L ",
    "  111122 ",
    "  155662 ",
    "WW156662W",
    "  wwwwww ",
  ],
  [
    "  F      ",
    " L11     ",
    "LL111    ",
    "  11112LL",
    "  1111222",
    "  155662 ",
    " W156662W",
    "WWwwwwwwW",
  ],
];
// prettier-ignore
const RIPPLES = [
  ["W ww wwww  W"],
  [" W  www  wW "],
];
// it has sat down and is on its way
// prettier-ignore
const DUCK_SITTING = [
  "     111 ",
  "1   15511",
  "11 156611",
  "F11566112",
  "f21266222",
  "  333333 ",
];
// prettier-ignore
const WEB = {
  stand: [
    "L  ",
    "LLL",
  ],
  up: [
    "  L",
    " LL",
    "LL ",
  ],
};

function duck({ head = "up", x = 0, step, blink, swim, dive, wing, slide, sleep, nod = 0 }) {
  const face = blink ? shut(DUCK_HEAD[head]) : DUCK_HEAD[head];
  if (dive != null) return [[DUCK_DIVING[dive], 5, 0]];
  // the head on its own back
  if (sleep)
    return [
      [DUCK_SITTING, 3, 0],
      [face, 6, 4 + nod, LINE],
    ];
  if (swim != null)
    return [
      [DUCK_BODY, 3, swim - 2],
      [face, 8, 2 + swim, LINE],
      [RIPPLES[swim], 2, 0],
    ];
  if (slide)
    return [
      [WEB.up, 13, 1, FAR],
      [DUCK_SITTING, 3, 0],
      [WEB.up, 11, 0],
      [face, 8, 4, LINE],
      [WING.up, 1, 3, LINE],
    ];
  let legs = [
    [WEB.stand, 8, 0, FAR],
    [WEB.stand, 6, 0],
  ];
  if (step != null) legs = walk([[WEB.stand, 6], [WEB.stand, 7, FAR]], step, STEP.short).reverse(); // prettier-ignore
  // whoever waddles goes up and down with every step
  const up = (step ?? 0) % 2 || (wing ? 1 : 0);
  return [
    ...legs,
    [DUCK_BODY, 3, 1 + up],
    [face, 8 + x, 5 + up, LINE],
    wing && [WING[wing], wing === "up" ? 3 : 1, (wing === "up" ? 4 : 0) + up, LINE],
  ];
}

/* ---- dog ---- */

// prettier-ignore
const DOG_BODY = {
  long: [
    " 1111118  ",
    "1111111888",
    "2222222888",
    "3222228899",
    " 33388990 ",
  ],
  round: [
    "   1111  ",
    " 11111188",
    "112222888",
    "122222889",
    "222228899",
    " 33388990",
    "  3 990  ",
  ],
  sitting: [
    "     118  ",
    "    11888 ",
    "   112888 ",
    "  1122889 ",
    " 11222889 ",
    " 11232289 ",
    "122232 89 ",
    "125532 89 ",
    " 55588 888",
  ],
  lying: [
    "  111118     ",
    "11111111888  ",
    "1222322288888",
    " 225588988888",
  ],
  // it comes towards us, and it goes away
  ahead: [
    "  11811  ",
    " 1188811 ",
    " 1288821 ",
    " 2288822 ",
    "  28882  ",
  ],
  behind: [
    "   111   ",
    "  11111  ",
    " 1111111 ",
    " 1122211 ",
    " 1222221 ",
    " 2223222 ",
  ],
};
// prettier-ignore
const DOG_HEAD = {
  side: [
    "1   1    ",
    "12  12   ",
    "122111   ",
    " 151118  ",
    " 21EK888 ",
    " 25KK88NN",
    "  558899N",
    "   00kk  ",
  ],
  bark: [
    "1   1    ",
    "12  12 NN",
    "12211888N",
    " 5118889 ",
    " 21K55TT ",
    " 2555Ttt ",
    "  558999 ",
    "    00   ",
  ],
  pant: [
    "1   1    ",
    "12  12   ",
    "122111   ",
    " 151118  ",
    " 21EK888 ",
    " 25KK88NN",
    "  558899N",
    "   0kkkk ",
    "     tt  ",
  ],
  // in full flight the ears lie back
  run: [
    "11 111   ",
    " 2211118 ",
    "  1EK888 ",
    " 25KK88NN",
    "  558899N",
    "   0kkkk ",
    "    0tt  ",
  ],
  front: [
    "1       1",
    "12     12",
    "122111122",
    " 1118111 ",
    " EK181EK ",
    " KK181KK ",
    " 558N855 ",
    "  88N88  ",
    "   9k9   ",
  ],
  back: [
    "1     1",
    "11   11",
    "2111112",
    " 11111 ",
    " 11111 ",
  ],
  // into the wind, eyes shut
  windy0: [
    " 1  1      ",
    " 11 11     ",
    "  121121   ",
    "   221111  ",
    "   1511188 ",
    "   15kk888 ",
    "   255588NN",
    "    558899N",
    "     00kk  ",
  ],
  windy1: [
    "11  11     ",
    "11111111   ",
    " 22112211  ",
    "   1111118 ",
    "   15kk888 ",
    "   255588NN",
    "    558899N",
    "     00kk  ",
  ],
};
// prettier-ignore
const DOG_LEG = {
  front: [
    "88",
    "88",
    "89",
    "88",
  ],
  hind: [
    "222",
    "22 ",
    " 55",
    " 88",
  ],
  // the gallop: reaching out, landing, pushing off, folded
  frontAhead: [
    "88   ",
    "8888 ",
    "  888",
  ],
  frontDown: [
    "88 ",
    "888",
    " 89",
    " 88",
  ],
  frontBack: [
    " 88",
    " 88",
    "89 ",
    "88 ",
  ],
  frontFolded: [
    " 88",
    "889",
    "88 ",
  ],
  hindBack: [
    "   22",
    " 5522",
    "885  ",
  ],
  hindFolded: [
    "222",
    " 22",
    "855",
  ],
  hindAhead: [
    "22   ",
    "2255 ",
    "  588",
  ],
  hindDown: [
    "22 ",
    " 22",
    " 55",
    " 88",
  ],
};
// prettier-ignore
const DOG_TAIL = {
  up: [
    " 88 ",
    "881 ",
    "112 ",
    " 122",
  ],
  left: [
    "88  ",
    "8811",
    "  12",
  ],
  back: [
    "88   ",
    "88111",
    "  222",
  ],
  down: [
    "    2",
    " 1122",
    "8812 ",
  ],
};

// Six pictures of a gallop: in the air with all legs stretched, front feet down, off with them, in the air
// with all legs under the body, hind feet down, off with them. [body, its height, head, tail, near front, far
// front, near hind, far hind]
// prettier-ignore
const DOG_RUN = [
  ["long", 3, [12, 4], [2, 5], ["frontAhead", 14, 2], ["frontAhead", 16, 2], ["hindBack", 3, 1], ["hindBack", 4, 2]],
  ["long", 2, [12, 3], [2, 5], ["frontDown", 15, 0], ["frontAhead", 16, 1], ["hindBack", 3, 2], ["hindBack", 4, 3]],
  ["round", 2, [12, 3], [2, 5], ["frontBack", 12, 0], ["frontDown", 14, 0], ["hindFolded", 7, 1], ["hindFolded", 8, 2]],
  ["round", 2, [11, 5], [2, 6], ["frontFolded", 12, 1], ["frontBack", 13, 1], ["hindAhead", 8, 0], ["hindAhead", 10, 1]],
  ["round", 2, [11, 5], [2, 5], ["frontAhead", 14, 3], ["frontFolded", 13, 2], ["hindDown", 6, 0], ["hindAhead", 8, 0]],
  ["long", 3, [12, 5], [2, 5], ["frontAhead", 14, 3], ["frontAhead", 16, 3], ["hindBack", 3, 0], ["hindDown", 5, 0]],
];

/** After its own tail: coming towards us, bent round while it passes, going away. */
const DOG_SPIN = {
  ahead: [
    [DOG_TAIL.up, 3, 5, FAR],
    [DOG_LEG.hind, 9, 1, FAR],
    [DOG_LEG.front, 8, 0],
    [DOG_LEG.front, 13, 1],
    [DOG_BODY.ahead, 7, 3],
    [DOG_HEAD.front, 6, 4, LINE],
  ],
  across: [
    [DOG_LEG.hindAhead, 8, 0, FAR],
    [DOG_LEG.frontBack, 14, 1, FAR],
    [DOG_TAIL.up, 3, 6],
    [DOG_LEG.hindDown, 6, 0, LINE],
    [DOG_LEG.frontAhead, 13, 0, LINE],
    [DOG_BODY.round, 6, 3],
    [DOG_HEAD.pant, 6, 6, LINE | FLIP],
  ],
  behind: [
    [DOG_HEAD.back, 9, 8, FAR],
    [DOG_LEG.hind, 13, 1, FLIP],
    [DOG_LEG.hind, 7, 0],
    [DOG_BODY.behind, 7, 3],
    [DOG_TAIL.up, 9, 7, LINE],
  ],
};

function dog({ head = "side", tail = "up", blink, sit, lie, run, step, bow, wind, spin, nod = 0, x = 0 }) {
  if (spin) return DOG_SPIN[spin];
  const face = blink ? shut(DOG_HEAD[head]) : DOG_HEAD[head];
  // the invitation to play: chest on the ground, and the other end up in the air
  if (bow)
    return [
      [DOG_LEG.hind, 7, 0, FAR],
      [DOG_LEG.frontAhead, 14, 0, FAR],
      [DOG_LEG.hind, 5, 0, LINE],
      [DOG_LEG.frontAhead, 12, 0, LINE],
      [DOG_TAIL[tail], tail === "up" ? 3 : 2, 8],
      [tilt(DOG_BODY.long, -3), 5, 1],
      [DOG_HEAD.pant, 12, 2, LINE],
    ];
  // it stands with its legs apart and hopes that this will be over soon
  if (wind != null)
    return [
      [swing(DOG_LEG.hind, -1), 6, 0, FAR],
      [swing(DOG_LEG.front, 1), 14, 0, FAR],
      [swing(DOG_LEG.hind, -2), 3, 0, LINE],
      [swing(DOG_LEG.front, 2), 12, 0, LINE],
      [DOG_TAIL.back, 1, wind ? 4 : 5],
      [DOG_BODY.long, 5, 2],
      [DOG_HEAD[`windy${wind}`], 9, 3, LINE],
    ];
  if (sit)
    return [
      [DOG_TAIL.down, 3, 0],
      [DOG_BODY.sitting, 6, 0],
      [face, 10 + x, 7 + nod, LINE],
    ];
  if (lie)
    return [
      [DOG_TAIL.down, 2, 0],
      [DOG_BODY.lying, 5, 0],
      [face, 11 + x, 3 + nod, LINE],
    ];
  if (run != null) {
    const [body, y, headAt, tailAt, nearFront, farFront, nearHind, farHind] = DOG_RUN[run];
    const leg = ([name, lx, ly], how) => [DOG_LEG[name], lx, ly, how];
    return [
      leg(farHind, FAR),
      leg(farFront, FAR),
      [DOG_TAIL.back, ...tailAt],
      leg(nearHind, LINE),
      leg(nearFront, LINE),
      [DOG_BODY[body], 5, y],
      [DOG_HEAD.run, ...headAt, LINE],
    ];
  }
  if (step != null) {
    const legs = [[DOG_LEG.hind, 5, LINE], [DOG_LEG.front, 12, LINE], [DOG_LEG.hind, 7, FAR], [DOG_LEG.front, 14, FAR]]; // prettier-ignore
    const [nearHind, nearFront, farHind, farFront] = walk(legs, step, STEP.middle);
    const wag = step % 4 < 2 ? "up" : "left";
    return [
      farHind,
      farFront,
      nearHind,
      nearFront,
      [DOG_TAIL[wag], wag === "up" ? 3 : 2, 6],
      [DOG_BODY.long, 5, 3],
      [face, 11, 5 + nod, LINE],
    ];
  }
  return [
    [DOG_LEG.hind, 7, 0, FAR],
    [DOG_LEG.front, 14, 0, FAR],
    [DOG_LEG.hind, 5, 0, LINE],
    [DOG_LEG.front, 12, 0, LINE],
    [DOG_TAIL[tail], tail === "up" ? 3 : 2, 6],
    [DOG_BODY.long, 5, 3],
    [face, 11 + x, 5 + nod, LINE],
  ];
}

/* ---- cat ---- */

// prettier-ignore
const CAT_BODY = {
  sitting: [
    "   1118 ",
    "  15188 ",
    " 151288 ",
    " 1512289",
    "11222 89",
    "15223289",
    "1222328 ",
    "2223 888",
    "55666888",
    " 5566   ",
  ],
  walking: [
    " 1151151 ",
    "111511511",
    "226226228",
    " 33388999",
  ],
  stretching: [
    " 111          ",
    "11511         ",
    "1151151       ",
    "2221151       ",
    "12 22111      ",
    "12   221118888",
    "88     8888888",
  ],
  curled: [
    "   15111    ",
    " 111511151  ",
    "11151115111 ",
    "115111511122",
    "122222222222",
    "552223332222",
    " 5551155115 ",
  ],
  loafing: [
    "  1115111  ",
    " 1511151115",
    "11511151111",
    "22622262288",
    " 3333388888",
  ],
};
// prettier-ignore
const CAT_HEAD = {
  proud: [
    "1     1",
    "11   11",
    "1P151P1",
    "1115111",
    "1kk1kk1",
    "1IK1IK1",
    " 18p81 ",
    "  8k8  ",
  ],
  side: [
    "1  1   ",
    "11 11  ",
    "111511 ",
    "115kk1k",
    "111IK1I",
    " 21188p",
    "  2888k",
  ],
  lick: [
    "1     1",
    "11   11",
    "1P151P1",
    "1115111",
    "1111111",
    "1kk1kk1",
    " 18p81 ",
    "  8t8  ",
  ],
  // to the moon, with feeling
  up: [
    "     88p",
    " 1  188k",
    " 11 1888",
    "111kk18 ",
    "115111  ",
    " 11112  ",
    "  122   ",
  ],
  sing: [
    "    88p ",
    " 1  18TT",
    " 11 18t8",
    "111kk88 ",
    "115111  ",
    " 11112  ",
    "  122   ",
  ],
};
// prettier-ignore
const CAT_LEG = [
  "12",
  "12",
  "12",
  "88",
];
// prettier-ignore
const CAT_PAW = [
  [
    "  88",
    " 188",
    "112 ",
    "12  ",
  ],
  [
    "88 ",
    "88 ",
    "18 ",
    "11 ",
    "12 ",
    "2  ",
  ],
];
// at something that flies past
// prettier-ignore
const CAT_REACH = [
  [
    " 188",
    "1288",
    "12  ",
  ],
  [
    "  88",
    " 188",
    "122 ",
    "12  ",
  ],
];
// prettier-ignore
const CAT_TAIL = {
  hook: [
    "15 ",
    " 51",
    "  1",
    "  5",
    " 1 ",
    " 5 ",
    " 11",
  ],
  // it hangs down from an edge and swings
  middle: [
    "  2",
    " 5 ",
    " 1 ",
    " 1 ",
    " 5 ",
    " 1 ",
    " 11",
    "  5",
  ],
  left: [
    "   2",
    "  5 ",
    "  1 ",
    " 1  ",
    " 5  ",
    "1   ",
    "1   ",
    "5   ",
  ],
  right: [
    " 2  ",
    " 5  ",
    " 1  ",
    "  1 ",
    "  5 ",
    "  1 ",
    "   1",
    "   5",
  ],
};
/** How far the tail of a cat that lies on an edge hangs down below it. */
export const TAIL_BELOW = 7;

function cat({ sit, head = "proud", blink, step = 0, stretch, curl, hang, wash, bat, leap, nod = 0 }) {
  const face = blink ? shut(CAT_HEAD[head]) : CAT_HEAD[head];
  if (sit)
    return [
      [CAT_BODY.sitting, 6, 0],
      [face, head === "side" ? 9 : 8, wash == null ? 7 : 6, LINE],
      wash != null && [CAT_PAW[wash], 11, 3 + wash, LINE],
      bat != null && [CAT_REACH[bat], 14, [5, 7][bat], LINE],
    ];
  if (leap)
    return [
      [swing(CAT_LEG, -4), 4, 0, FAR],
      [swing(CAT_LEG, 4), 13, 1, FAR],
      [swing(CAT_LEG, -4), 2, 0, LINE],
      [swing(CAT_LEG, 4), 11, 1, LINE],
      [CAT_TAIL.hook, 2, 5],
      [CAT_BODY.walking, 5, 3],
      [face, 11, 6, LINE],
    ];
  if (stretch)
    return [
      [CAT_TAIL.hook, 3, 6],
      [CAT_BODY.stretching, 4, 0],
      [face, 11, 2, LINE],
    ];
  if (curl)
    return [
      [CAT_BODY.curled, 4, 0],
      [face, 10, 1 + nod, LINE],
    ];
  if (hang)
    return [
      [CAT_BODY.loafing, 4, TAIL_BELOW],
      [face, 11, TAIL_BELOW + 1, LINE],
      [CAT_TAIL[hang], hang === "left" ? 3 : 4, 0],
    ];
  const legs = [
    [CAT_LEG, 6, LINE],
    [CAT_LEG, 11, LINE],
    [CAT_LEG, 8, FAR],
    [CAT_LEG, 13, FAR],
  ];
  const [nearHind, nearFront, farHind, farFront] = walk(legs, step, STEP.middle);
  return [farHind, farFront, nearHind, nearFront, [CAT_TAIL.hook, 3, 5], [CAT_BODY.walking, 5, 2], [face, 11, 5, LINE]];
}

/* ---- what they are made of ---- */

const HENS = {
  comb: ["#ee4a3a", "#b72a26", "#6e1a18"],
  horn: ["#ffc04a", "#e08a22", "#8a4d12"],
  legs: ["#f0a030", "#b8701c"],
  dirt: SOIL.slice(1, 3),
};
const DUCKS = { legs: ["#f29a2e", "#bd6a1a"], water: WATER.slice(0, 2) };

export const YARD = {
  hen: {
    w: 20,
    build: hen,
    poses: {
      stand: [{}],
      blink: [{ blink: true }],
      look: [{ head: "tilted" }],
      peck: [{ head: "low", y: -1 }, { head: "down" }],
      scratch: [
        { head: "low", scratch: 0 },
        { head: "low", y: -1, scratch: 1 },
      ],
      // the head stays behind and is thrust forward with every step
      walk: pictures(4, (step) => ({ step, x: step % 2 ? 0 : 1 })),
      run: pictures(4, (run) => ({ run, head: "scared", wing: run % 2 ? "up" : "out", lift: run % 2 })),
      flap: [
        { wing: "up", lift: 1 },
        { wing: "out", lift: 2 },
      ],
      sit: [{ sit: true }],
      // (whoever sleeps breathes, here and everywhere)
      sleep: [
        { sit: true, head: "tucked" },
        { sit: true, head: "tucked", y: 1 },
      ],
    },
    pace: { walk: 1, run: 3 },
    coats: [
      {
        ...HENS,
        coat: ["#ffffff", "#f1e8d8", "#d2c3aa", "#a8967c", "#6e5a48"],
        mark: ["#fbf3e4", "#e6d9c2", "#c4b295", "#6e5a48"],
      },
      {
        ...HENS,
        coat: ["#e8a562", "#c67a3c", "#94522a", "#6b381b", "#46230f"],
        mark: ["#d38c4a", "#a8602e", "#7c4220", "#46230f"],
      },
      {
        ...HENS,
        coat: ["#f4eee2", "#c9c0b4", "#8f867e", "#645c57", "#3a322f"],
        mark: ["#8a817a", "#5d5550", "#403937", "#2f2625"],
      },
    ],
  },
  rooster: {
    w: 22,
    build: rooster,
    poses: {
      stand: [{}],
      blink: [{ blink: true }],
      walk: pictures(4, (step) => ({ step, x: step % 2 ? 0 : 1 })),
      crow: [{ head: "back" }, { y: 2, tall: 1 }, { head: "crow", y: 2, tall: 1, tail: 1 }],
      flap: [
        { wing: "up", tall: 1, y: 1 },
        { wing: "out", tall: 2, y: 2 },
      ],
    },
    pace: { walk: 1 },
    coats: [
      {
        coat: ["#d9693a", "#b0472a", "#7f2f20", "#5c2018", "#3f1510"],
        mark: ["#e07c48", "#a5452b", "#6f2b1d", "#3f1510"],
        pale: ["#ffe08a", "#f0a93c", "#c87526", "#6f3d12"],
        tail: ["#4fbf94", "#23755f", "#154a45", "#0f2f30"],
        comb: ["#f04a3a", "#bb2a26", "#6e1a18"],
        horn: ["#ffd05a", "#e0922a", "#8a4d12"],
        legs: ["#f0a030", "#b8701c"],
      },
    ],
  },
  chick: {
    w: 12,
    build: chick,
    poses: {
      stand: [{ body: "stand" }],
      blink: [{ body: "stand", blink: true }],
      hop: [{ body: "stand" }, { body: "up" }],
      peck: [{ body: "peck" }],
      egg: [{ egg: "whole" }, { egg: "crack" }, { egg: "peep" }, { egg: "hatched" }],
    },
    coats: [
      {
        coat: ["#fff0a0", "#ffd84e", "#eeb02e", "#c17f1c", "#8f5a16"],
        pale: ["#fffaf0", "#ecd9ba", "#c9b08a", "#8f6f4c"],
        horn: ["#ff9d3c", "#d96f1e", "#8a4212"],
        legs: ["#f0912c", "#b8641c"],
        face: { k: "#d1912a", N: "#4a2c1c" },
      },
      {
        coat: ["#e5b47c", "#c08647", "#95602f", "#6d421e", "#4d2c13"],
        pale: ["#f6d9b4", "#ddb083", "#b98558", "#7a5030"],
        horn: ["#ffb04a", "#e0822a", "#8a4212"],
        legs: ["#f0912c", "#b8641c"],
        face: { k: "#95602f", N: "#4a2c1c" },
      },
    ],
  },
  duck: {
    w: 18,
    build: duck,
    poses: {
      stand: [{}],
      blink: [{ blink: true }],
      waddle: pictures(4, (step) => ({ step, x: [0, 1, 0, -1][step] })),
      swim: [{ swim: 0 }, { swim: 1 }],
      dive: [{ dive: 0 }, { dive: 1 }],
      flap: [{ wing: "up" }, { wing: "out" }],
      slide: [{ slide: true, head: "gasp" }],
      sleep: [
        { sleep: true, head: "asleep" },
        { sleep: true, head: "asleep", nod: 1 },
      ],
    },
    pace: { waddle: 1 },
    coats: [
      {
        ...DUCKS,
        coat: ["#ffffff", "#f0ece2", "#d0c9ba", "#a29a8b", "#6b6156"],
        mark: ["#f8f4ea", "#e2dccd", "#bdb5a5", "#6b6156"],
        pale: ["#ffffff", "#f0ece2", "#d0c9ba", "#6b6156"],
        tail: ["#ffffff", "#ece7db", "#cfc8b9", "#6b6156"],
        hoof: ["#ffffff", "#f0ece2", "#6b6156"],
        horn: ["#ffb63e", "#ea8422", "#97500f"],
      },
      {
        ...DUCKS,
        coat: ["#ece8de", "#cdc7bb", "#a39c90", "#7b746a", "#4b4440"],
        mark: ["#b08468", "#8a5b43", "#66402f", "#40261b"],
        pale: ["#ffffff", "#ece7db", "#cfc8b9", "#4b4440"],
        tail: ["#4fc58a", "#238a5e", "#135c44", "#0e3a30"],
        hoof: ["#4b4440", "#332c2a", "#2b2321"],
        horn: ["#ffd45a", "#dda02c", "#80560f"],
      },
    ],
  },
  dog: {
    w: 24,
    build: dog,
    poses: {
      stand: [{}],
      blink: [{ blink: true }],
      sit: [{ sit: true }],
      wag: [
        { tail: "up", head: "pant" },
        { tail: "left", head: "pant" },
      ],
      walk: pictures(STEP.middle.length, (step) => ({ step, nod: step % 4 < 2 ? 0 : -1 })),
      run: pictures(6, (run) => ({ run })),
      look: [{ head: "front", x: 1 }],
      bow: [
        { bow: true, tail: "up" },
        { bow: true, tail: "left" },
      ],
      wind: [{ wind: 0 }, { wind: 1 }],
      // round and round: from the right end over the near side to the left end and back on the far side
      spin: ["ahead", "across", "behind", "across"].map((spin) => ({ spin })),
      sniff: [
        { nod: -4, x: 1 },
        { nod: -5, x: 1 },
      ],
      bark: [{}, { head: "bark", nod: 1 }],
      lie: [{ lie: true }],
      doze: [{ lie: true, blink: true }],
      sleep: [
        { lie: true, blink: true, nod: -3, x: 1 },
        { lie: true, blink: true, nod: -2, x: 1 },
      ],
    },
    pace: { walk: 1, run: 4 },
    coats: [
      {
        coat: ["#6b6169", "#483f47", "#342c33", "#2b232a", "#251c23"],
        mark: ["#e2a561", "#bd7a3d", "#8c5628", "#4f2d14"],
        pale: ["#ffffff", "#ebe4d8", "#c3b8a9", "#62564f"],
        face: { N: "#2b180e" },
      },
      {
        coat: ["#f6cb86", "#dda04e", "#b0742f", "#824f1e", "#54320f"],
        mark: ["#eab568", "#c98a3f", "#986127", "#54320f"],
        pale: ["#fff5dc", "#f4dfb4", "#d3b581", "#75532c"],
        face: { N: "#2b180e" },
      },
      // (chestnut: to be seen on sand as well as on grass, stone and snow)
      {
        coat: ["#c9743f", "#9f5029", "#76371d", "#562514", "#39180c"],
        mark: ["#dd9355", "#b56a38", "#834520", "#39180c"],
        pale: ["#ffffff", "#f3e8d6", "#cfb99c", "#6b4f3c"],
        face: { N: "#2b180e" },
      },
    ],
  },
  cat: {
    w: 22,
    build: cat,
    poses: {
      sit: [{ sit: true }],
      blink: [{ sit: true, blink: true }],
      walk: pictures(8, (step) => ({ step, head: "side" })),
      stretch: [{ stretch: true, head: "side", blink: true }],
      wash: [
        { sit: true, wash: 0, head: "lick" },
        { sit: true, wash: 1, head: "lick" },
      ],
      sleep: [
        { curl: true, blink: true },
        { curl: true, blink: true, nod: 1 },
      ],
      lie: [{ hang: "middle" }, { hang: "left" }, { hang: "middle" }, { hang: "right" }],
      look: [{ sit: true, head: "side" }],
      sing: [
        { sit: true, head: "up" },
        { sit: true, head: "sing" },
      ],
      bat: [
        { sit: true, head: "side", bat: 0 },
        { sit: true, head: "side", bat: 1 },
      ],
      leap: [{ leap: true, head: "side" }],
    },
    pace: { walk: 1 },
    coats: [
      {
        coat: ["#ffc679", "#f49d45", "#cb722a", "#9a5019", "#5e2d0e"],
        mark: ["#dc7b2f", "#b75d1f", "#8c4315", "#5e2d0e"],
        pale: ["#fffaf0", "#f4e4cc", "#cfb797", "#7c5a3a"],
        skin: ["#ffb3a4", "#e8857a", "#b85a55", "#5e2d0e"],
        face: { I: "#b9d957" },
      },
      {
        coat: ["#c7cad2", "#9a9eaa", "#707483", "#525665", "#343743"],
        mark: ["#808492", "#656978", "#4b4e5c", "#343743"],
        pale: ["#f6f7f9", "#dcdee4", "#b2b5bf", "#4f5260"],
        skin: ["#f3b1a9", "#d0847f", "#a05f60", "#343743"],
        face: { I: "#ffc23f", K: "#262630", k: "#343743" },
      },
      {
        coat: ["#6a6270", "#443d4a", "#312a37", "#2a232f", "#231c29"],
        mark: ["#5c5462", "#3b3541", "#2c2531", "#231c29"],
        pale: ["#ffffff", "#e4e0e6", "#b4aeb8", "#4a4350"],
        skin: ["#d99a9a", "#ad7276", "#7f5056", "#231c29"],
        face: { I: "#d7ea55", K: "#231c29", k: "#231c29" },
      },
    ],
  },
};
