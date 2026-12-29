/* ====================================================================
   AFAR — cow and sheep, seen from the yard
   --------------------------------------------------------------------
   Framework-free drawings for animals.js. The pasture lies behind the pond,
   so whoever grazes there is smaller than the hens' neighbours in herd.js,
   and a picture that is only scaled down would lose its eyes. In winter the
   sheep have all their wool on. How a drawing is written down: see puppet.js.
   ==================================================================== */

import { HERD } from "./herd.js";
import { FAR, LINE, STEP, pictures, shut, swing, tilt, walk } from "./puppet.js";

/* ---- cow ---- */

// prettier-ignore
const COW_BODY = [
  "  155   111  ",
  " 11555111155 ",
  "1166651115566",
  "1266651122566",
  "2226622222262",
  "3222222222223",
  " 33333223333 ",
];
// prettier-ignore
const COW_LYING = [
  "  155    111  ",
  " 115551111551 ",
  "11666511155661",
  "12666511225662",
  "32222222222223",
  " 3222FF3222FF ",
];
// prettier-ignore
const COW_NECK = [
  "55  ",
  "6665",
  " 666",
  "  66",
];
// prettier-ignore
const COW_HEAD = {
  side: [
    "  Y Y   ",
    "5 y51y  ",
    "P56611  ",
    " 6EK61  ",
    " 6KK61PP",
    "  661PNP",
    "   2PPPP",
    "    pNp ",
  ],
  chew: [
    "  Y Y   ",
    "5 y51y  ",
    "P56611  ",
    " 6EK61  ",
    " 6KK61PP",
    "  661PNP",
    "   2PPPP",
    "    NNNV",
    "    ppp ",
  ],
  front: [
    " Y     Y ",
    " y51115y ",
    "P5661665P",
    " 6EK1EK6 ",
    " 6KK1KK6 ",
    " 7PPPPP7 ",
    "  PNPNP  ",
    "  pPPPp  ",
  ],
  // what is that light?
  oh: [
    " Y     Y ",
    " y51115y ",
    "PEEE1EEEP",
    " EKE1EKE ",
    " EEE1EEE ",
    " 7PPPPP7 ",
    "  PNPNP  ",
    "   TTT   ",
  ],
  down: [
    "  Y    ",
    " y5 5  ",
    "P56611 ",
    " 6EK61 ",
    " 6KK1PP",
    "  66PNP",
    "   pPp ",
  ],
  moo: [
    "   Y Y PPP",
    "   yy5PPNP",
    " 5 5611PPp",
    "P5566TTTT ",
    " 6kk1tTT  ",
    "  6662PPp ",
    "   7722p  ",
  ],
};
const COW_HEAD_AT = { side: [15, 5], chew: [15, 4], front: [14, 5], oh: [14, 5], down: [17, 0], moo: [14, 7] };
// prettier-ignore
const COW_LEG = [
  "12",
  "23",
  "23",
  "Ff",
];
// prettier-ignore
const COW_TAIL = {
  hang: [
    " 2",
    "2 ",
    "2 ",
    "3 ",
    "6 ",
  ],
  out: [
    "  2",
    " 2 ",
    "2  ",
    "6  ",
  ],
  up: [
    "6  ",
    "62 ",
    "  2",
  ],
};
const COW_TAIL_AT = { hang: [3, 4], out: [2, 5], up: [2, 9] };
const UDDER = ["PPp", " p "];

/** Legs as [drawing, left edge, how high, how it is laid]. */
const legsOf = (leg, at, step, steps) => {
  const [hind, front, gap] = at;
  const legs = [[leg, hind, LINE], [leg, front, LINE], [leg, hind + gap, FAR], [leg, front + gap, FAR]]; // prettier-ignore
  return step == null ? legs.map(([rows, x, how]) => [rows, x, 0, how]) : walk(legs, step, steps);
};
const reach = (leg, x, dx, up, how) => [swing(leg, dx), x + Math.min(0, dx), up, how];

function cow({ head = "side", step, blink, lie, jump, tail = "hang", nod = 0, dance, float }) {
  const face = blink ? shut(COW_HEAD[head]) : COW_HEAD[head];
  const [hx, hy] = COW_HEAD_AT[head];
  if (lie)
    return [
      [COW_LYING, 4, 0],
      [face, hx, hy + nod, LINE],
    ];
  const leg = COW_LEG;
  if (jump || float) {
    const [a, b] = float === "b" ? [-1, 1] : [2, float ? -1 : 2];
    return [
      reach(leg, 7, -a, 1, FAR),
      reach(leg, 14, b, 1, FAR),
      [UDDER, 8, 3],
      reach(leg, 5, -a, 0, LINE),
      reach(leg, 12, b, 0, LINE),
      [COW_TAIL.up, 2, 10],
      [COW_BODY, 4, 4],
      [face, hx, hy + 1, LINE],
    ];
  }
  if (dance) {
    const up = dance === "up" ? 1 : -1;
    return [
      up > 0 ? [leg, 7, 0, FAR] : reach(leg, 7, -2, 4, FAR),
      up > 0 ? reach(leg, 14, 2, 4, FAR) : [leg, 14, 0, FAR],
      up > 0 ? [leg, 5, 0, LINE] : reach(leg, 5, -2, 3, LINE),
      up > 0 ? reach(leg, 12, 2, 3, LINE) : [leg, 12, 0, LINE],
      up > 0 ? [COW_TAIL.out, 2, 5] : [COW_TAIL.up, 2, 12],
      [tilt(COW_BODY, up * 3), 4, 3],
      [face, hx, hy + up * 2, LINE],
    ];
  }
  const [nearHind, nearFront, farHind, farFront] = legsOf(leg, [5, 13, 2], step, STEP.middle);
  return [
    farHind,
    farFront,
    [UDDER, 8, 2],
    nearHind,
    nearFront,
    [COW_TAIL[tail], ...COW_TAIL_AT[tail]],
    [COW_BODY, 4, 3],
    head === "down" && [COW_NECK, 16, 5],
    [face, hx, hy + nod, LINE],
  ];
}

/* ---- sheep ---- */

// prettier-ignore
const SHEEP_BODY = {
  shorn: [
    "  111 111  ",
    " 111111111 ",
    "11133113311",
    "13111111112",
    "11131331122",
    "22211112222",
    "32232232233",
    " 33 333 33 ",
  ],
  woolly: [
    "   111 1111  ",
    " 11111111111 ",
    "1113311133111",
    "1111111111111",
    "1311133113312",
    "1113111111122",
    "1331113311222",
    "2222211122222",
    "3223322332233",
    " 33 333 333  ",
  ],
};
// prettier-ignore
const SHEEP_HEAD = {
  side: [
    " 1111   ",
    "111112  ",
    "6111155 ",
    "7655555 ",
    " 65EE55 ",
    "  6EK555",
    "   66555",
    "    67NN",
  ],
  front: [
    "  1111  ",
    " 111112 ",
    "55111255",
    "76555567",
    " 5E55E6 ",
    " 5K55K6 ",
    "  6NN6  ",
    "   66   ",
  ],
  bleat: [
    "  111 55",
    " 111155N",
    "66115555",
    "765EE5  ",
    " 66EKTT ",
    "  66Ttt ",
    "   77666",
  ],
};
const SHEEP_HEAD_AT = { side: [11, 5], front: [10, 5], bleat: [11, 6] };
// prettier-ignore
const SHEEP_LEG = [
  "56",
  "66",
  "66",
  "77",
];

function sheep({ head = "side", step, blink, lie, jump, nod = 0, dance, wool = "shorn" }) {
  const face = blink ? shut(SHEEP_HEAD[head]) : SHEEP_HEAD[head];
  const [hx, hy] = SHEEP_HEAD_AT[head];
  const body = SHEEP_BODY[wool];
  // with so much wool one is a head wider, and the legs are short
  const [bx, by] = wool === "woolly" ? [2, 2] : [3, 3];
  if (lie)
    return [
      [body, bx, 0],
      [face, hx, hy + nod, LINE],
    ];
  const leg = SHEEP_LEG;
  if (jump)
    return [
      reach(leg, 6, -2, 1, FAR),
      reach(leg, 11, 2, 1, FAR),
      reach(leg, 5, -2, 0),
      reach(leg, 10, 2, 0),
      [body, bx, by + 1],
      [face, hx, hy + 1, LINE],
    ];
  if (dance) {
    const up = dance === "up" ? 1 : -1;
    return [
      up > 0 ? [leg, 7, 0, FAR] : reach(leg, 7, -2, 4, FAR),
      up > 0 ? reach(leg, 11, 2, 4, FAR) : [leg, 11, 0, FAR],
      up > 0 ? [leg, 5, 0] : reach(leg, 5, -2, 3),
      up > 0 ? reach(leg, 10, 2, 3) : [leg, 10, 0],
      [tilt(body, up * 2), bx, by],
      [face, hx, hy + up * 2, LINE],
    ];
  }
  const [nearHind, nearFront, farHind, farFront] = legsOf(leg, [5, 10, 2], step, STEP.middle);
  return [farHind, farFront, nearHind, nearFront, [body, bx, by], [face, hx, hy + nod, LINE]];
}

/* ---- what they can do ---- */

/** All the pictures of a walk; the head nods twice, once for each front foot. */
const strolling = ({ length: n }) => pictures(n, (step) => ({ step, nod: step % (n / 2) < n / 4 ? 0 : -1 }));

const SHEEP = {
  stand: [{}],
  blink: [{ blink: true }],
  look: [{ head: "front" }],
  graze: [{ nod: -5 }, { nod: -4 }],
  walk: strolling(STEP.middle),
  jump: [{ jump: true }],
  dance: [{ dance: "up" }, { nod: -1 }, { dance: "out" }, { nod: -1 }],
  lie: [{ lie: true, nod: -3 }],
  // chewing the cud
  cud: [
    { lie: true, nod: -3 },
    { lie: true, nod: -2 },
  ],
  sleep: [
    { lie: true, blink: true, nod: -5 },
    { lie: true, blink: true, nod: -4 },
  ],
  bleat: [{ head: "bleat" }],
};
const inWool = (list) => list.map((options) => ({ ...options, wool: "woolly" }));

export const AFAR = {
  cowAfar: {
    w: 26,
    build: cow,
    poses: {
      stand: [{}],
      blink: [{ blink: true }],
      look: [{ head: "front" }],
      graze: [{ head: "down" }, { head: "down", nod: 1 }],
      chew: [{}, { head: "chew" }],
      walk: strolling(STEP.middle),
      tail: [{ tail: "out" }, { tail: "up" }],
      moo: [{ head: "moo" }],
      jump: [{ jump: true }],
      dance: [{ dance: "up" }, { blink: true, nod: -1 }, { dance: "out" }, { blink: true, nod: -1, tail: "out" }],
      float: [
        { head: "oh", float: "a" },
        { head: "oh", float: "b" },
      ],
      lie: [{ lie: true, nod: -2 }],
      cud: [
        { lie: true, nod: -2 },
        { lie: true, nod: -2, head: "chew" },
      ],
      sleep: [
        { lie: true, blink: true, nod: -4 },
        { lie: true, blink: true, nod: -3 },
      ],
    },
    pace: { walk: 1 },
    coats: HERD.cow.coats,
  },
  sheepAfar: { w: 20, build: sheep, poses: SHEEP, pace: { walk: 1 }, coats: HERD.sheep.coats },
  sheepInWool: {
    w: 20,
    build: sheep,
    poses: Object.fromEntries(Object.entries(SHEEP).map(([pose, list]) => [pose, inWool(list)])),
    pace: { walk: 1 },
    coats: HERD.sheep.coats,
  },
};
