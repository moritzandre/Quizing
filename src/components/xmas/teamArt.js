/* ====================================================================
   TEAM ART — Santa, his reindeer and the big sleigh, close up
   --------------------------------------------------------------------
   Framework-free. Everybody who waits at the North Pole and flies to the
   first round (santasFlight.js), built from limbs (scene/sculpt.js), so that
   they can gallop, stamp and wave. All of them look to the right, and every
   picture is made when it is needed for the first time.
   Lengths are art pixels.
   ==================================================================== */

import { TAU, ball, box, clamp, makeCanvas, stamp } from "../scene/pixelTools.js";
import { bendLeg, sculpt } from "../scene/sculpt.js";
import { FESTIVE } from "../pixelSprites.js";
import { ORNAMENTS } from "./art.js";

const RED = ["#ff7a63", "#e8392f", "#c01f28", "#8c1424"];
const GOLD = ["#fff2b0", "#ffd24a", "#e09a24", "#a4611a"];
const FUR = ["#ffffff", "#f1f5fb", "#cfdbec", "#a9bbd6"];
const COAT = ["#d79a5c", "#b8783f", "#955a2c", "#6f401f"];
const COAT_FAR = ["#94602f", "#7c4c26", "#643a1d", "#4e2c16"];
const CREAM = ["#fbecd2", "#ecd0a4", "#cda574"];
const HORN = ["#e9cf9f", "#c49c63", "#8f6a3c"];
const HORN_FAR = ["#a98651", "#86673b", "#6a4f2b"];
const HOOF = ["#4a382d", "#2b2019"];
const NOSE = ["#6b5140", "#33251c"];
const RED_NOSE = ["#ffd0c4", "#ff3b36", "#cf1424"];
const SKIN = ["#ffe6cd", "#f8cba3", "#dc9d73"];
const BLUSH = ["#ffb7a0", "#ee8468"];
const MITTEN = ["#4fb57c", "#23804f", "#125b36"];
const SACK = ["#cf9a61", "#a8713d", "#84532a", "#5f391b"];
const GREEN = ["#58c884", "#2b9a5b", "#17733f", "#0e5530"];
const BEAR = ["#ffffff", "#f3f6fb", "#d9e3f0", "#b4c5dc"];

const made = new Map();
/** Made on first use. */
const once = (key, make) => {
  let picture = made.get(key);
  if (!picture) made.set(key, (picture = make()));
  return picture;
};
const dot = (canvas, x, y, color, w = 1, h = 1) => {
  box(canvas.getContext("2d"), x, y, w, h, color);
  return canvas;
};

/* ---- reindeer ---- */

/** Size of a reindeer's picture, and where on it the reins are tied. */
export const DEER = { w: 48, h: 48, foot: 47, tie: [24, 24] };
/** Pictures of one gallop. */
export const GALLOP = 10;

/**
 * @param {boolean} leader Its nose shines.
 * @param {object} pose
 * @param {number} [pose.stride] 0…1: where in its gallop it is.
 * @param {number} [pose.nod] How far it lowers its head.
 * @param {number} [pose.stamp] How high it lifts a front leg.
 * @param {number} [pose.crouch] Ready to jump.
 * @param {boolean} [pose.shut] It blinks.
 */
function paintDeer(leader, { stride = null, nod = 0, stamp: lift = 0, crouch = 0, shut = false }) {
  const runs = stride != null;
  const swing = runs ? stride * TAU : 0;
  const down = runs ? Math.sin(swing * 2) * 1.1 : crouch * 3;
  const lean = runs ? Math.sin(swing) * 1.6 : 0; // rump up, chest down, and the other way round
  const back = [13, 28 + down - lean * 0.6];
  const chest = [27, 27 + down + lean * 0.7];
  const neck = [33.5 + nod * 2, 16.5 + down + lean + nod * 7];
  const head = [neck[0] + 1, neck[1] - 1.5];
  const snout = [head[0] + 6.2, head[1] + 2.6 + nod * 1.5];
  const ground = DEER.foot;

  // `at` = when in the gallop this leg is where the first one was before
  const leg = (hip, at, bend, far, rest, raised = 0) => {
    const phase = swing + at * TAU;
    const foot = runs
      ? [hip[0] + 1.5 + Math.cos(phase) * 12, ground - 2.5 - Math.max(0, -Math.sin(phase)) * 9]
      : [hip[0] + rest + raised * 5, ground - raised * 9];
    const { knee, foot: end } = bendLeg(hip, foot, 8.6, 10, bend);
    const tones = far ? COAT_FAR : COAT;
    const back2 = [end[0] - (end[0] - knee[0]) * 0.16, end[1] - (end[1] - knee[1]) * 0.16];
    return [
      { from: [...hip, 3], to: [...knee, 1.8], tones },
      { from: [...knee, 1.75], to: [...back2, 1.15], tones },
      { from: [...back2, 1.35], to: [...end, 1.5], tones: HOOF },
    ];
  };
  const hind = [back[0] + 0.5, back[1] + 1];
  const front = [chest[0] - 0.5, chest[1] + 1.5];
  const [hx, hy] = head;
  const antler = (dx, tones) => [
    { from: [hx - 1 + dx, hy - 2.5, 0.85], to: [hx - 3.4 + dx, hy - 8, 0.8], tones },
    { from: [hx - 3.4 + dx, hy - 8, 0.8], to: [hx - 8 + dx, hy - 11.5, 0.65], tones },
    { from: [hx - 2.4 + dx, hy - 6, 0.7], to: [hx + 1.6 + dx, hy - 9.5, 0.6], tones },
    { from: [hx - 4.4 + dx, hy - 9, 0.65], to: [hx - 2.4 + dx, hy - 13, 0.6], tones },
  ];
  const picture = sculpt(DEER.w, DEER.h, [
    ...leg([hind[0] + 3, hind[1]], 0.08, -1, true, 0.5),
    ...leg([front[0] + 2.6, front[1]], 0.6, 1, true, 0.5),
    ...antler(2.6, HORN_FAR),
    { from: [back[0] - 5.4, back[1] - 3.6, 1.7], to: [back[0] - 7.6, back[1] - 6.4, 1.1], tones: FUR }, // tail
    { from: [...back, 6], to: [...chest, 6.4], tones: COAT },
    { from: [back[0] + 3, back[1] + 4.2, 2.2], to: [chest[0] - 1, chest[1] + 4.6, 2.2], tones: CREAM }, // belly
    { from: [chest[0] + 1.5, chest[1] - 2, 5.2], to: [...neck, 3.5], tones: COAT },
    { from: [chest[0] + 5, chest[1] + 0.6, 2.9], to: [neck[0] + 0.6, neck[1] + 4.6, 2], tones: CREAM }, // mane
    // the blanket on its back, seamed with gold
    { from: [18, back[1] - 0.8, 6.3], to: [24, chest[1] - 0.8, 6.5], tones: GOLD, only: (x, y) => x > 14.6 && x < 25.4 && y < back[1] + 2.4 },
    { from: [18, back[1] - 0.8, 6.3], to: [24, chest[1] - 0.8, 6.5], tones: RED, only: (x, y) => x > 15.6 && x < 24.4 && y < back[1] + 1.2 },
    ...leg(hind, 0, -1, false, -1),
    ...leg(front, 0.5, 1, false, -0.5, lift),
    { from: [hx - 2.4, hy - 1, 1.6], to: [hx - 6.2, hy - 2.6, 0.8], tones: COAT }, // ear
    { from: [...head, 3.7], to: [...snout, 2.4], tones: COAT },
    { from: [snout[0] - 0.4, snout[1] + 0.7, 1.9], to: [snout[0] + 0.7, snout[1] + 0.7, 1.7], tones: CREAM },
    { from: [snout[0] + 2, snout[1] - 0.7, leader ? 2 : 1.35], tones: leader ? RED_NOSE : NOSE },
    ...antler(0, HORN),
    // collar and bell
    { from: [chest[0] - 1.5, chest[1] - 6.4, 1.3], to: [chest[0] + 6.6, chest[1] - 1, 1.3], tones: RED },
    { from: [chest[0] + 6.8, chest[1] + 0.8, 1.7], tones: GOLD },
  ]); // prettier-ignore
  if (shut) dot(picture, hx + 0.8, hy - 0.6, COAT[3], 3, 1);
  else {
    dot(picture, hx + 1, hy - 1.6, "#1c1410", 2, 2);
    dot(picture, hx + 1, hy - 1.6, "#ffffff");
  }
  return picture;
}

/** A galloping reindeer; `frame` counts on and on. */
export const runningDeer = (leader, frame) => {
  const f = ((Math.floor(frame) % GALLOP) + GALLOP) % GALLOP;
  return once(`run${leader}${f}`, () => paintDeer(leader, { stride: f / GALLOP }));
};

const STANCES = {
  stand: {},
  blink: { shut: true },
  nod: { nod: 0.45 },
  bow: { nod: 1 },
  lift: { stamp: 0.6, nod: 0.12 },
  stamp: { stamp: 1, nod: 0.25 },
  ready: { crouch: 1, nod: 0.2 },
};
/** A reindeer that waits: "stand", "blink", "nod", "bow", "lift", "stamp" or "ready". */
export const waitingDeer = (leader, stance) =>
  once(`wait${leader}${stance}`, () => paintDeer(leader, STANCES[stance] || STANCES.stand));

/* ---- Santa ---- */

/** Santa's picture, and where on it his seat and the hand with the reins are. */
export const SANTA = { w: 46, h: 46, seat: [20, 45], hand: [35, 33] };

/** `arm`: "rest", "wave0", "wave1" or "go" (he points ahead). `blow` 0…1 = how much wind there is in his hat. */
function paintSanta(arm, blow, shut) {
  const x = 4;
  const y = 7;
  const tip = blow ? [x + 3.5, y + 1.5] : [x + 5.5, y + 9.5];
  const bend = blow ? [x + 8.5, y - 0.8] : [x + 8, y + 2.2];
  const near = {
    rest: [
      [x + 11, y + 26.5],
      [x + 15.5, y + 32],
      [x + 25, y + 28.5],
    ],
    wave0: [
      [x + 10, y + 26],
      [x + 4, y + 22.5],
      [x + 1.8, y + 13],
    ],
    wave1: [
      [x + 10, y + 26],
      [x + 4, y + 22],
      [x + 6.6, y + 13],
    ],
    go: [
      [x + 12, y + 26],
      [x + 20, y + 23],
      [x + 30, y + 17.5],
    ],
  }[arm];
  const [shoulder, elbow, hand] = near;
  const wrist = [hand[0] - (hand[0] - elbow[0]) * 0.24, hand[1] - (hand[1] - elbow[1]) * 0.24];
  const picture = sculpt(SANTA.w, SANTA.h, [
    // the arm behind him holds the reins
    { from: [x + 18, y + 26, 3], to: [x + 26, y + 27.6, 2.6], tones: ["#c01f28", "#a01a26", "#7a1220"] },
    { from: [x + 26.6, y + 27.4, 2.8], tones: FUR },
    { from: [x + 29.6, y + 26.6, 2.3], tones: MITTEN },
    // coat, with fur down the front
    { from: [x + 14, y + 37, 9.6], to: [x + 15.4, y + 27, 7.6], tones: RED },
    { from: [x + 21.5, y + 38, 1.9], to: [x + 21.3, y + 27, 1.6], tones: FUR },
    { from: [x + 5, y + 36.4, 1.6], to: [x + 23.6, y + 36.4, 1.6], tones: HOOF },
    { from: [x + 19.8, y + 36.4, 1.9], tones: GOLD },
    // head
    { from: [x + 17.4, y + 15.6, 6.4], tones: SKIN },
    { from: [x + 12.6, y + 15.6, 2.6], to: [x + 14.6, y + 21.6, 4], tones: FUR },
    { from: [x + 18.4, y + 21.4, 5], to: [x + 20.6, y + 27.4, 3], tones: FUR },
    { from: [x + 19.2, y + 18.6, 1.6], to: [x + 24.2, y + 19.8, 1.2], tones: FUR },
    { from: [x + 23.8, y + 16.4, 1.8], tones: BLUSH },
    // hat
    { from: [x + 17, y + 9, 5.7], to: [...bend, 3], tones: RED, only: (_, py) => py < y + 11 },
    { from: [...bend, 3], to: [...tip, 1.7], tones: RED },
    { from: [x + 11.4, y + 11.8, 2.2], to: [x + 22.6, y + 10, 2.1], tones: FUR },
    { from: [tip[0] - (blow ? 1.6 : 0.6), tip[1] + (blow ? 0.6 : 1.8), 2.5], tones: FUR },
    // the arm in front
    { from: [...shoulder, 3.7], to: [...elbow, 3.2], tones: RED },
    { from: [...elbow, 3.2], to: [...wrist, 2.7], tones: RED },
    { from: [...wrist, 3], tones: FUR },
    { from: [...hand, 2.6], tones: MITTEN },
  ]);
  if (shut) dot(picture, x + 19, y + 14, SKIN[2], 3, 1);
  else dot(picture, x + 20, y + 13, "#1c1410", 1, 3);
  dot(picture, x + 17, y + 17, "#f2a58c", 3, 2); // red cheeks
  return picture;
}
/** Santa from the waist up. */
export const santa = (arm = "rest", { blow = false, shut = false } = {}) =>
  once(`santa${arm}${blow}${shut}`, () => paintSanta(arm, blow, shut));

/* ---- the sleigh ---- */

/**
 * How a sleigh for so many passengers is built. They sit in one row, or in two when it gets narrow.
 * All places are seen from its rear end and the ground it stands on (y downwards, so up is negative).
 */
export function sleighPlan(passengers) {
  const n = Math.max(3, passengers);
  const rows = n > 4 ? 2 : 1;
  const inRow = Math.ceil(n / rows);
  const gap = inRow > 5 ? 11 : inRow > 4 ? 12 : 13.5;
  const cabin = 27; // where the passengers' part begins
  const bench = cabin + (inRow - 1) * gap + 13;
  const long = Math.round(bench + 34);
  // the first ones sit in front, where everybody can see them
  const seats = Array.from({ length: n }, (_, i) => {
    const row = rows - 1 - Math.floor(i / inRow); // 0 = at the back
    const inThis = Math.floor(i / inRow) ? n - inRow : inRow;
    return {
      x: cabin + ((i % inRow) + (inRow - inThis) / 2) * gap + (rows > 1 && !row ? 3 : 0),
      y: rows > 1 && !row ? -46 : -29,
      back: rows > 1 && !row,
    };
  });
  return { long, seats, bench: { x: bench, y: -20 }, rim: 23, sack: { x: 17, y: -20 } };
}

/** Room around the picture of a sleigh, for what sticks out of it. */
export const MARGIN = { left: 8, top: 20, right: 16, bottom: 3 };

/** The sleigh without anybody in it: `{back, front}`, so that they can sit between the two. */
function paintSleigh(long, rim) {
  const H = 46;
  const w = long + MARGIN.left + MARGIN.right;
  const h = H + MARGIN.top + MARGIN.bottom;
  const ground = MARGIN.top + H;
  const make = () => {
    const canvas = makeCanvas(w, h);
    const ctx = canvas.getContext("2d");
    ctx.translate(MARGIN.left, 0);
    return { canvas, ctx };
  };
  const front = make();
  const back = make();
  const ease = (a, b, v) => {
    const f = clamp((v - a) / (b - a), 0, 1);
    return f * f * (3 - 2 * f);
  };
  // the upper edge: a high back, a low side to look over, and a nose that curls up
  const upper = (x) =>
    ground - rim - 15 * (1 - ease(1, 17, x)) - 12 * ease(long - 22, long - 3, x) + Math.sin((x / long) * Math.PI) * 1.2;
  const lower = (x) => ground - 9 - 9 * (1 - ease(-3, 9, x)) ** 2 - 15 * ease(long - 19, long + 3, x) ** 1.4;

  // inside: dark, with a rim behind the passengers
  for (let x = 2; x < long - 2; x++) {
    const top = Math.round(upper(x) - 3);
    box(back.ctx, x, top, 1, Math.round(lower(x)) - top, "#5a1020");
    box(back.ctx, x, top, 1, 1, "#ffd24a");
    box(back.ctx, x, top + 1, 1, 1, "#a4611a");
  }

  const { ctx } = front;
  // runners, one behind the other
  const runner = (dy, tones) => {
    const y = ground - 2 + dy;
    for (let x = -4; x <= long - 2; x++) {
      box(ctx, x, y, 1, 1, tones[0]);
      box(ctx, x, y + 1, 1, 1, tones[1]);
    }
    // … and they roll up in front
    for (let a = 0; a < 5.1; a += 0.04) {
      const r = 11 - a * 1.35;
      const px = long - 2 + Math.sin(a) * r;
      const py = y - 10.5 + Math.cos(a) * r;
      box(ctx, px, py, 2, 2, Math.cos(a) > 0.2 ? tones[1] : tones[0]);
    }
    box(ctx, -6, y - 1, 3, 1, tones[0]);
    box(ctx, -7, y - 2, 2, 1, tones[0]);
  };
  runner(-3, ["#a4611a", "#7a4412"]);
  for (const f of [0.13, 0.42, 0.72]) {
    const x = Math.round(long * f);
    for (let y = Math.round(lower(x)) - 1; y < ground - 1; y++) {
      const bow = Math.round(Math.sin(((y - lower(x)) / 9) * Math.PI) * 1.6);
      box(ctx, x + bow, y, 2, 1, "#e09a24");
      box(ctx, x + bow, y, 1, 1, "#ffd24a");
      box(ctx, x + 9 - bow, y, 2, 1, "#e09a24");
      box(ctx, x + 9 - bow, y, 1, 1, "#ffd24a");
    }
  }
  runner(0, ["#ffd24a", "#c07a1c"]);

  // the body, lit from above
  for (let x = 0; x < long; x++) {
    const top = Math.round(upper(x));
    const bottom = Math.round(lower(x));
    for (let y = top; y < bottom; y++) {
      const f = (y - top) / Math.max(8, bottom - top);
      const tone = clamp(Math.floor(f * 3.6 + (((x + y) & 1) - 0.5) * 0.35), 0, 3);
      box(ctx, x, y, 1, 1, RED[tone]);
    }
    box(ctx, x, top - 1, 1, 1, GOLD[0]);
    box(ctx, x, top, 1, 1, GOLD[1]);
    box(ctx, x, top + 1, 1, 1, GOLD[3]);
    box(ctx, x, bottom - 1, 1, 1, GOLD[2]);
    if (x > 6 && x < long - 12) box(ctx, x, bottom - 4, 1, 1, x % 3 ? "#8c1424" : "#ffd24a");
  }
  // both ends roll up as well
  const curl = (cx, cy, turn, r0) => {
    for (let a = 0; a < 5.4; a += 0.05) {
      const r = r0 - a * (r0 / 6.6);
      box(ctx, cx + Math.cos(a * turn + (turn > 0 ? 2.4 : 0.7)) * r, cy + Math.sin(a * turn + (turn > 0 ? 2.4 : 0.7)) * r, 2, 2, a > 2.4 ? GOLD[2] : GOLD[1]);
    }
  }; // prettier-ignore
  curl(-1.5, upper(0) + 1.5, -1, 4.4);
  curl(long + 0.5, upper(long - 1) + 1, 1, 4.6);
  // golden tendrils on the side
  const tendril = (x0, dir) => {
    const y0 = ground - 17;
    for (let i = 0; i < 17; i++) box(ctx, x0 + dir * i, y0 + Math.sin(i * 0.42) * 3, 1, 1, i % 5 === 4 ? GOLD[0] : GOLD[1]);
    for (let a = 0; a < 5; a += 0.2) box(ctx, x0 + dir * (17 + Math.cos(a) * (3 - a * 0.45)), y0 - 1 + Math.sin(a) * (3 - a * 0.45), 1, 1, GOLD[1]);
  }; // prettier-ignore
  const middle = Math.round(long * 0.47);
  tendril(middle + 6, 1);
  tendril(middle - 6, -1);
  ball(ctx, middle, ground - 17, 5, GOLD);
  stamp(ctx, [" W W ", "WWWWW", " WWW ", " W W "], middle - 2, ground - 19, { W: "#8c1424" });
  // snow that lies on the back
  box(ctx, 0, upper(1) - 3, 5, 2, "#ffffff");
  box(ctx, 1, upper(1) - 4, 3, 1, "#ffffff");
  return { back: back.canvas, front: front.canvas, ground };
}
/** `{back, front, ground}`; `ground` is the row of the pictures that stands on the snow, MARGIN.left its rear end. */
export const sleigh = ({ long, rim }) => once(`sleigh${long}`, () => paintSleigh(long, rim));

/** Where the fairy lights along the side of a sleigh hang (from its rear end and the ground). */
export const sleighLights = ({ long }) =>
  Array.from({ length: Math.floor((long - 26) / 6) }, (_, i) => ({ x: 14 + i * 6, y: -21 + (i % 2) }));

/** The sack of presents: its lower edge and its middle. */
export const SACK_AT = { x: 16, y: 38 };
export const sack = () =>
  once("sack", () => {
    const picture = makeCanvas(34, 40);
    const ctx = picture.getContext("2d");
    // what looks out at the top
    const gift = (x, y, R, r, Y) => stamp(ctx, ORNAMENTS.gift, x, y, { ...FESTIVE, R, r, Y });
    gift(3, 5, "#2f7de0", "#1f5cae", "#ffffff");
    gift(19, 3, "#2fa35a", "#1b7440", "#ffd24a");
    stamp(ctx, ORNAMENTS.cane, 11, 1);
    ctx.drawImage(
      sculpt(34, 40, [
        { from: [10.5, 28, 9.6], to: [21, 28, 10.4], tones: SACK },
        { from: [16, 30, 10], to: [16.4, 17, 7.6], tones: SACK },
        { from: [9.5, 14.6, 2.3], to: [23, 14, 2.3], tones: SACK },
        { from: [11, 17.6, 1], to: [21.6, 17.2, 1], tones: GOLD },
      ]),
      0,
      0,
    );
    // a patch
    box(ctx, 19, 25, 6, 6, "#b9473d");
    box(ctx, 20, 26, 1, 1, "#ffe28a");
    box(ctx, 23, 26, 1, 1, "#ffe28a");
    box(ctx, 20, 29, 1, 1, "#ffe28a");
    box(ctx, 23, 29, 1, 1, "#ffe28a");
    return picture;
  });

/* ---- who stays at home ---- */

const [DX, DY] = [5, 6]; // room for its arms

/** The elf who gives the signal to start: "wait", "wave0", "wave1", "ready" or "go". Its feet are at the lower edge. */
export const ELF = { w: 40, h: 40 };
export const elf = (pose) =>
  once(`elf${pose}`, () => {
    const [left, right] = {
      wait: [
        [7, 25],
        [22, 25],
      ],
      wave0: [
        [6, 11],
        [22, 25],
      ],
      wave1: [
        [3, 15],
        [22, 25],
      ],
      ready: [
        [8.5, 9],
        [21, 9],
      ],
      go: [
        [22, 13.4],
        [24, 18],
      ],
    }[pose].map(([hx, hy]) => [hx + DX, hy + DY]);
    const at = (x, y, r) => [x + DX, y + DY, r];
    const arm = (sx, hand, far) => [
      { from: at(sx, 18.6, 1.9), to: [...hand, 1.6], tones: far ? GREEN.slice(1) : GREEN },
      { from: [...hand, 1.8], tones: SKIN },
    ];
    // a torch in each hand, that points on in the arm's direction
    const torch = (sx, [hx, hy], color) => {
      const [ox, oy] = [hx - sx - DX, hy - 18.6 - DY];
      const d = Math.hypot(ox, oy) || 1;
      const [ux, uy] = pose === "wait" ? [0, 1] : [ox / d, oy / d];
      return { from: [hx + ux * 2, hy + uy * 2, 1], to: [hx + ux * 7, hy + uy * 7, 1.3], tones: color };
    };
    const white = ["#ffffff", "#f1f5fb"];
    const picture = sculpt(ELF.w, ELF.h, [
      torch(17, right, ["#d8ffe4", "#4fe08a", "#23a85a"]),
      ...arm(17, right, true),
      { from: at(12.4, 26, 1.7), to: at(11.8, 31, 1.5), tones: white },
      { from: at(16.8, 26, 1.7), to: at(17.2, 31, 1.5), tones: white },
      { from: at(11.4, 32.4, 1.7), to: at(14.6, 32.6, 1.3), tones: RED },
      { from: at(17, 32.4, 1.7), to: at(20.2, 32.6, 1.3), tones: RED },
      { from: at(14.5, 25, 4.6), to: at(14.6, 19.6, 3.6), tones: GREEN },
      { from: at(10.6, 24.4, 0.9), to: at(18.8, 24.4, 0.9), tones: HOOF },
      { from: at(14.8, 13.6, 4.4), tones: SKIN },
      { from: at(10.8, 13.6, 1.4), to: at(7.6, 11.6, 0.7), tones: SKIN },
      { from: at(14.4, 9, 3.9), to: at(11.4, 3.6, 2), tones: GREEN, only: (_, y) => y < 10 + DY },
      { from: at(11.4, 3.6, 1.8), to: at(7.4, 4.4, 1.1), tones: GREEN },
      { from: at(10.4, 10, 1.3), to: at(18.6, 9.4, 1.3), tones: RED },
      { from: at(6.4, 5.4, 1.5), tones: GOLD },
      torch(12, left, ["#ffe0d6", "#ff5a4a", "#c21f2a"]),
      ...arm(12, left),
    ]);
    const ctx = picture.getContext("2d");
    ctx.translate(DX, DY);
    for (const y of [27, 29]) {
      box(ctx, 10, y, 4, 1, "#e23b3b"); // striped stockings
      box(ctx, 15, y, 4, 1, "#e23b3b");
    }
    box(ctx, 16, 12, 1, 2, "#1c1410");
    box(ctx, 18, 15, 1, 1, "#e58a6d");
    box(ctx, 15, 16, 3, 1, "#c0563f");
    box(ctx, 14, 24, 2, 1, "#ffd24a");
    return picture;
  });

/** A polar bear who has come to watch: "sit", "blink" or "wave". */
export const BEAR_SIZE = { w: 40, h: 36 };
export const bear = (pose) =>
  once(`bear${pose}`, () => {
    const waving = pose === "wave";
    const picture = sculpt(
      BEAR_SIZE.w,
      BEAR_SIZE.h,
      [
        { from: [27, 32, 3.6], to: [31, 33, 2.8], tones: BEAR },
        { from: [23, 25, 9.6], to: [20, 17, 7], tones: BEAR },
        waving && { from: [24, 17, 3], to: [31, 8, 2.8], tones: BEAR },
        { from: [18, 31.6, 4], to: [12, 33, 3], tones: BEAR },
        { from: [12.4, 5.4, 2.1], tones: BEAR },
        { from: [20.6, 5.2, 2.1], tones: BEAR },
        { from: [16.6, 10, 6.6], tones: BEAR },
        { from: [12, 12, 3.6], to: [9.4, 13, 2.8], tones: BEAR },
        { from: [12.6, 17.6, 1.9], to: [24, 17, 2.1], tones: RED },
        { from: [22, 18, 1.8], to: [24, 25, 1.6], tones: RED },
        { from: [16, 19.4, 3], to: [12.6, 26, 2.6], tones: BEAR },
      ],
      { sun: [0.3, -0.95] },
    );
    const ctx = picture.getContext("2d");
    box(ctx, 6, 11, 3, 2, "#1c1410");
    if (pose === "blink") box(ctx, 12, 9, 2, 1, "#a9bbd6");
    else box(ctx, 12, 8, 2, 2, "#1c1410");
    box(ctx, 23, 23, 3, 1, "#ffffff");
    box(ctx, 22, 20, 3, 1, "#ffffff");
    return picture;
  });
