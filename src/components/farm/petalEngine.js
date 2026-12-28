/* ====================================================================
   SUNFLOWER — a countdown that is counted in petals
   --------------------------------------------------------------------
   Framework-free (the React side is PetalClock.jsx). Eighteen petals in two
   layers stand for the whole time. They come off clockwise, beginning at the
   top, the way a hand would sweep over them, and sail down to the foot of the
   pot. A bee keeps the flower company until time gets short; then its colours
   turn red, it trembles and leans over, and in the end it hangs its head.

   How many petals are on depends on nothing but the share of the time that is
   left, so whoever joins in the middle sees the right flower at once.
   ==================================================================== */

import { dice } from "../scene/journey.js";
import { playCanvas } from "../scene/playCanvas.js";
import { TAU, clamp, makeCanvas, rasterise, seeded, smooth, withOutline } from "../scene/pixelTools.js";
import { wantsStill } from "../scene/stage.js";
import { INK, LEAF } from "./palette.js";
import { mix } from "./tones.js";

const PETALS = 18;
const HEAD = 27; // the flower's head with everything on it, in art pixels
const MID = HEAD / 2;
/** Room around the plant for the bee and for petals on their way (art pixels). */
export const ROOM = { W: 65, air: 6 };
const CX = ROOM.W / 2;

const STEPS = 4; // from golden to red, and from a bud to a petal
const AWAY = [0.55, 0.83]; // the light comes from the upper left; this points away from it

const heated = (gold, red) =>
  Array.from({ length: STEPS }, (_, i) => gold.map((c, k) => mix(c, red[k], i / (STEPS - 1))));

// Tones of a petal from light to dark; the last one is the line where it lies on another.
const FRONT = heated(
  ["#fff4b4", "#ffe066", "#fcc734", "#eda628", "#cf841d", "#b8701a"],
  ["#ffc98a", "#ff9145", "#f0612c", "#cf4023", "#a52e1c", "#8a2417"],
);
const BACK = heated(
  ["#f7bb35", "#eba62b", "#d38a20", "#b56f19", "#96540f", "#96540f"],
  ["#ee7436", "#d95328", "#b93c20", "#96291a", "#741d15", "#741d15"],
);
const LINE = heated(["#6b3a10"], ["#5c1f10"]).flat();
const GREEN = [LEAF[0], LEAF[1], LEAF[2], LEAF[2], LEAF[3], LEAF[4]];

/* Everything that is pointed has the same shape: it begins `from` pixels away from the middle and ends at
   `to`; `wide` is half of its width, `belly` says where along it that is, `point` how blunt the tip is, and
   `bend` how far the tip hangs to one side. */
const PETAL = { from: 3.4, to: 12.4, wide: 2.3, belly: 0.5, point: 1.6 };
const UNDER = { from: 3.4, to: 12.9, wide: 2.2, belly: 0.5, point: 1.5 };
const SEPAL = { from: 3, to: 7.7, wide: 1.6, belly: 0.4, point: 1.3 };
const HOOD = { from: 1, to: 7, wide: 2, belly: 0.55, point: 1.3 };
const FOLIAGE = { from: 0, to: 13.5, wide: 3.2, belly: 0.45, point: 1.5 };

/** Where a petal sits, as an angle: the first one just right of twelve o'clock, then on clockwise. */
const angleOf = (k) => ((k + 0.5) / PETALS) * TAU - TAU / 4;

/** Where in such a shape a point lies: [0 at its foot … 1 at its tip, how far off its middle line], or null. */
function within(dx, dy, cos, sin, shape, fat = 0) {
  const s = (dx * cos + dy * sin - shape.from) / (shape.to - shape.from);
  if (s < 0 || s > 1) return null;
  const { belly, bend = 0 } = shape;
  const f =
    s < belly ? 0.55 + 0.45 * Math.sin((s / belly) * (TAU / 4)) : 1 - ((s - belly) / (1 - belly)) ** shape.point;
  const across = dy * cos - dx * sin - bend * s * s;
  return Math.abs(across) <= shape.wide * f + fat ? [s, across] : null;
}

/** Paint one of them, pointing in direction `a` from the middle of a square canvas. */
function paintPointed(ctx, a, shape, tones, line = true) {
  const size = ctx.canvas.width;
  const mid = size / 2;
  const cos = Math.cos(a);
  const sin = Math.sin(a);
  if (line) {
    // a darker edge, but only where it lies on something
    ctx.globalCompositeOperation = "source-atop";
    ctx.fillStyle = tones[5];
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++)
        if (within(x + 0.5 - mid, y + 0.5 - mid, cos, sin, shape, 0.9)) ctx.fillRect(x, y, 1, 1);
    ctx.globalCompositeOperation = "source-over";
  }
  const away = cos * AWAY[0] + sin * AWAY[1];
  const side = sin * AWAY[0] > cos * AWAY[1] ? 1 : -1;
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const at = within(x + 0.5 - mid, y + 0.5 - mid, cos, sin, shape);
      if (!at) continue;
      const dark = (at[1] * side) / shape.wide;
      let tone = at[0] < 0.26 ? 3 : at[0] < 0.42 ? 2 : 1;
      if (dark > 0.4) tone += 1;
      else if (dark < -0.25 && at[0] > 0.4 && away < 0.6) tone -= 1;
      if (away > 0.45) tone += 0.5;
      ctx.fillStyle = tones[clamp(Math.round(tone), 0, 4)];
      ctx.fillRect(x, y, 1, 1);
    }
}

// The disc: florets around the rim, seeds in the middle.
const SEEDS = ["#6d4422", "#5b3719", "#4a2b13"];
const FLORETS = ["#c98a3c", "#9c6129", "#6d4119", "#4f2d12"];
function paintDisc(ctx) {
  for (let y = 0; y < HEAD; y++)
    for (let x = 0; x < HEAD; x++) {
      const dx = x + 0.5 - MID;
      const dy = y + 0.5 - MID;
      const r = Math.hypot(dx, dy);
      if (r > 5.3) continue;
      const away = (dx * AWAY[0] + dy * AWAY[1]) / 5.3;
      const odd = (x + y) & 1;
      ctx.fillStyle =
        r > 4.2
          ? FLORETS[clamp(Math.floor((away + 1) * 1.7 + (odd ? 0.35 : -0.15)), 0, 3)]
          : SEEDS[odd + (away > 0.25 ? 1 : 0)];
      ctx.fillRect(x, y, 1, 1);
    }
}

/**
 * The head as it is right now.
 * @param {Uint8Array} out How far each petal is out, 0 … STEPS.
 * @param {number} tilt Turned by this much.
 * @param {number} heat 0 golden … STEPS - 1 red.
 * @param {boolean} sinks It is on its way down, so that some of the green on its back comes over the edge.
 */
function paintHead(out, tilt, heat, sinks) {
  const green = makeCanvas(HEAD, HEAD);
  for (let i = 0; i < 10; i++) paintPointed(green.getContext("2d"), (i / 10) * TAU + tilt, SEPAL, GREEN);
  const gold = makeCanvas(HEAD, HEAD);
  const ctx = gold.getContext("2d");
  for (const under of [1, 0])
    for (let k = 0; k < PETALS; k++) {
      if (k % 2 !== under || !out[k]) continue;
      const shape = under ? UNDER : PETAL;
      const to = shape.from + ((shape.to - shape.from) * out[k]) / STEPS;
      paintPointed(ctx, angleOf(k) + tilt, { ...shape, to }, (under ? BACK : FRONT)[heat]);
    }
  paintDisc(ctx);
  if (sinks) for (const a of [-0.12, -0.38, -0.25]) paintPointed(ctx, a * TAU, HOOD, GREEN);
  const head = withOutline(green, LEAF[4]);
  head.getContext("2d").drawImage(withOutline(gold, LINE[heat]), 0, 0);
  return head;
}

const painted = new Map();
/** Paint something once. */
function once(key, make) {
  if (!painted.has(key)) painted.set(key, make());
  return painted.get(key);
}

// The end: the head hangs from its stem, asleep, and all we see from above is its green hood.
// prettier-ignore
const HANGING = [
  "       llg        ",
  "     llllggd      ",
  "    lLlllgggdd    ",
  "   lLLllggggddd   ",
  "  lLLllgggggdddk  ",
  "  lLllggdggdgddk  ",
  " lLllgkdggkdggdkk ",
  "lLlgkdskdgksddkddk",
  "lg gkssksskssksdkk",
  "    fsssssssssf   ",
  "    fseesseesSF   ",
  "    FsSsSsSsSSF   ",
  "     FFsSsSsFF    ",
  "       FFFFF      ",
];
const HANGS = {
  L: LEAF[0],
  l: LEAF[1],
  g: LEAF[2],
  d: LEAF[3],
  k: LEAF[4],
  s: SEEDS[0],
  S: SEEDS[1],
  f: FLORETS[1],
  F: FLORETS[2],
  e: INK.day,
};

const TURNS = 24; // directions a loose petal or a leaf is painted in
const turnOf = (a) => ((Math.round((a / TAU) * TURNS) % TURNS) + TURNS) % TURNS;

/** A petal by itself; `thin` = seen from its edge. */
const loosePetal = (turn, heat, thin) =>
  once(`petal ${turn} ${heat} ${thin}`, () => {
    const c = makeCanvas(15, 15);
    const shape = { from: -4.4, to: 4.6, wide: thin ? 1.2 : 2.1, belly: 0.5, point: 1.6 };
    paintPointed(c.getContext("2d"), (turn / TURNS) * TAU, shape, FRONT[heat], false);
    return withOutline(c, LINE[heat]);
  });

/** A leaf that grows out of the middle of its picture; its tip hangs down, on whichever side it is. */
const LEAF_MID = 16.5; // of the picture with its outline
const leaf = (turn) =>
  once(`leaf ${turn}`, () => {
    const c = makeCanvas(31, 31);
    const ctx = c.getContext("2d");
    const a = (turn / TURNS) * TAU;
    const bend = 5 * Math.cos(a);
    paintPointed(ctx, a, { ...FOLIAGE, bend }, GREEN, false);
    ctx.fillStyle = LEAF[0]; // its vein
    for (let i = 3; i < 11; i++) {
      const off = bend * (i / FOLIAGE.to) ** 2;
      ctx.fillRect(
        Math.floor(15.5 + Math.cos(a) * i - Math.sin(a) * off),
        Math.floor(15.5 + Math.sin(a) * i + Math.cos(a) * off),
        1,
        1,
      );
    }
    return withOutline(c, LEAF[4]);
  });

// prettier-ignore
const POT = [
  "ooooooooooooo",
  "oLssSSSSSSsdo",
  "oLLRRRRRRrrdo",
  "ooRRRRRRrrdoo",
  " oddddddddDo ",
  " oLRRRRRrrdo ",
  "  oLRRRRrdo  ",
  "  oRRRRrrdo  ",
  "  ooooooooo  ",
];
const CLAY = {
  o: "#5a2413",
  L: "#f6b083",
  R: "#dd7a47",
  r: "#c05f33",
  d: "#9c4425",
  D: "#7d3419",
  s: "#6d4427", // soil
  S: "#4f2f1a",
};

/** The bit of meadow the pot stands on: round below, with blades of different heights. */
const TURF = { w: 33, h: 6 };
const turf = () =>
  once("turf", () => {
    const c = makeCanvas(TURF.w, TURF.h);
    const ctx = c.getContext("2d");
    const random = seeded(7);
    for (let x = 0; x < TURF.w; x++) {
      const edge = Math.min(x, TURF.w - 1 - x);
      const bottom = TURF.h - (edge < 2 ? 2 : 1);
      const high = Math.min(1 + Math.floor(random() * 3.2), 1 + (edge >> 1));
      for (let i = 0; i <= high; i++) {
        const tone = i === high && high > 1 ? 1 : i > 1 ? 2 : i ? 3 : 4;
        ctx.fillStyle = LEAF[Math.min(4, tone + (x > TURF.w * 0.7 ? 1 : 0))];
        ctx.fillRect(x, bottom - i, 1, 1);
      }
    }
    return c;
  });

// Looking right; wings up, wings down.
// prettier-ignore
const BEE = [
  [
    " ww ww  ",
    " wwwww  ",
    "  oooo  ",
    " oYoYoYo",
    "ooYoYoKo",
    " oyoyoo ",
    "  oooo  ",
  ],
  [
    "        ",
    " wwww   ",
    "wwooww  ",
    " oYoYoYo",
    "ooYoYoKo",
    " oyoyoo ",
    "  oooo  ",
  ],
];
const FUR = { w: "#eefaff", o: "#3a2412", Y: "#ffd84a", y: "#e39a25", K: "#3a2412" };

/** Who looks out between the seeds; x/y = the corner of the head's picture. */
function drawFace(ctx, x, y, worried, blink) {
  ctx.fillStyle = INK.day;
  const tall = blink ? 1 : 2;
  ctx.fillRect(x + 12, y + 15 - tall, 1, tall);
  ctx.fillRect(x + 16, y + 15 - tall, 1, tall);
  ctx.fillRect(x + 13, y + (worried ? 16 : 17), 3, 1);
  ctx.fillRect(x + 12, y + (worried ? 17 : 16), 1, 1);
  ctx.fillRect(x + 16, y + (worried ? 17 : 16), 1, 1);
}

/**
 * Let a sunflower grow in a canvas.
 * @param {HTMLCanvasElement} canvas Its size on screen is up to the caller: ROOM.W × (ROOM.air + tall) art pixels.
 * @param {{tall: number, sub: number, left: number, hurry: boolean}} options `tall` = the height of the plant (from
 *   33 art pixels on), `sub` = canvas pixels per art pixel.
 * @returns {{show: (left: number, hurry: boolean) => void, stop: () => void}}
 */
export function growSunflower(canvas, { tall, sub, left, hurry }) {
  const still = wantsStill();
  const H = ROOM.air + tall;
  const snap = (v) => Math.round(v * sub) / sub;
  const ground = H - 2;
  const rim = H - 1 - POT.length; // the upper edge of the pot
  const top = ROOM.air + 13.5; // where the middle of the head is while the flower is well
  // how far it moves until it hangs: to the left, where the last petals are, and away from the number next to it
  const reach = { x: -10.5, y: Math.min(8.5, rim - top - 4.5) };

  const flower = {
    on: 0, // petals, with fractions; `goal` is where that is going, `rate` how fast
    goal: 0,
    rate: 0,
    out: new Uint8Array(PETALS), // how far each one is out, as painted
    grown: new Float32Array(PETALS), // … and exactly
    hurry: false,
    heat: 0,
    bow: 0, // 0 upright … 1 it hangs its head
    speed: 0,
    kick: 0, // it winces with every second
  };
  const loose = []; // petals on their way, and on the ground
  const guest = { x: 0, y: 0, dir: 1, mode: "gone", since: 0, until: 0, turn: 0 };
  let head = null; // the painted head, and what it was painted for
  let sign = -1;

  const counted = () => Math.ceil(flower.on - 1e-6);
  const bowNow = () => (flower.goal <= 0 ? 1 : flower.hurry ? 0.3 * (1 - flower.on / PETALS) : 0);

  /** Where the head is, and how far it is turned. */
  const pose = (t) => {
    const wind = still ? 0 : Math.sin(t * 1.3) * 0.7 + Math.sin(t * 0.53 + 2) * 0.5;
    const shaky = still || !flower.hurry || !flower.goal ? 0 : 0.35 + 0.5 * (1 - flower.on / PETALS);
    const a = (flower.bow * TAU) / 4;
    return {
      x:
        CX +
        Math.sin(a) * reach.x +
        wind * (1 - flower.bow * 0.6) +
        (Math.sin(t * 47) + Math.sin(t * 71)) * 0.5 * shaky,
      y: top + (1 - Math.cos(a)) * reach.y + flower.kick * 1.6,
      tilt: -flower.bow,
    };
  };

  /** Petal k comes off. */
  const letGo = (k, at) => {
    const a = angleOf(k) + at.tilt;
    const side = Math.cos(a) >= 0 ? 1 : -1;
    const x = at.x + Math.cos(a) * 8;
    loose.push({
      x,
      from: x,
      to: CX + side * [8.5, 13, 10.5][k % 3], // side by side, so that one can still tell them apart
      slant: [-0.5, 0.35, 0][k % 3] * side, // how it comes to lie
      arc: side * Math.max(0, 13 - Math.abs(x - CX)), // the ones from the top don't fall across its face
      y: at.y + Math.sin(a) * 8,
      a,
      flat: side > 0 ? 0 : TAU / 2,
      side,
      phase: dice(k, 5) * 2,
      heat: Math.round(flower.heat),
      age: 0,
      lies: 0,
    });
  };

  const moveFlower = (t, dt) => {
    const before = counted();
    const way = flower.goal - flower.on;
    flower.on += Math.sign(way) * Math.min(Math.abs(way), flower.rate * dt);
    const now = counted();
    if (now < before) {
      const at = pose(t);
      for (let k = PETALS - before; k < PETALS - now; k++) letGo(k, at);
    }
    for (let k = 0; k < PETALS; k++) {
      flower.grown[k] = k >= PETALS - now ? Math.min(1, flower.grown[k] + dt * 5) : 0;
      flower.out[k] = Math.ceil(flower.grown[k] * STEPS);
    }
    const warm = flower.hurry ? STEPS - 1 : 0;
    flower.heat += clamp(warm - flower.heat, -dt * 3, dt * 0.6);
    // it gives way like something that has some spring left in it
    const h = Math.min(dt, 0.03);
    flower.speed += ((bowNow() - flower.bow) * 34 - flower.speed * 6.5) * h;
    flower.bow = clamp(flower.bow + flower.speed * h, -0.05, 1.12);
    flower.kick *= Math.exp(-9 * dt);
  };

  const moveLoose = (dt) => {
    for (let i = loose.length - 1; i >= 0; i--) {
      const p = loose[i];
      p.age += dt;
      if (p.lies) {
        if (p.age - p.lies > 3) loose.splice(i, 1);
        continue;
      }
      // rocking like a leaf: slow where it turns, fast in between
      p.phase += dt * 5.2;
      const free = smooth(0, 0.5, p.age);
      p.y += (3 + (8 + 13 * Math.cos(p.phase) ** 2) * free) * dt;
      const down = clamp(1 - (ground - 2 - p.y) / 14, 0, 1);
      p.x =
        p.from +
        (p.to - p.from) * smooth(0, 1.7, p.age) +
        p.arc * Math.sin((clamp(p.age / 1.6, 0, 1) * TAU) / 2) +
        Math.sin(p.phase) * 3.6 * free * (1 - down);
      if (p.y >= ground - 2) {
        p.y = ground - 2;
        p.x = p.to;
        p.lies = p.age;
      }
    }
  };

  const moveGuest = (t, dt, at) => {
    const sx = at.x - 5.5; // its seat, on the petals that go last
    const sy = at.y - 8.5;
    if (flower.hurry && (guest.mode === "sits" || guest.mode === "flies")) {
      guest.mode = "flees";
      guest.since = t;
    } else if (!flower.hurry && guest.mode === "gone" && t > guest.until) {
      Object.assign(guest, { mode: "flies", x: -5, y: 8, until: t + 1.2, turn: 3 });
    }
    if (guest.mode === "sits") {
      guest.x = sx;
      guest.y = sy;
      if (t > guest.until) Object.assign(guest, { mode: "flies", until: t + 3.4, turn: 3.6 });
    } else if (guest.mode === "flies") {
      const home = t > guest.until;
      guest.turn += dt * 2.9;
      const tx = home ? sx : at.x + Math.cos(guest.turn) * 17;
      const ty = home ? sy : at.y - 5 + Math.sin(guest.turn * 2) * 6;
      const f = 1 - Math.exp(-(home ? 6 : 4.5) * dt);
      const step = (tx - guest.x) * f;
      if (Math.abs(step) > dt) guest.dir = Math.sign(step);
      guest.x += step;
      guest.y += (ty - guest.y) * f;
      if (home && Math.hypot(sx - guest.x, sy - guest.y) < 0.6)
        Object.assign(guest, { mode: "sits", dir: 1, until: t + 5 + Math.random() * 5 });
    } else if (guest.mode === "flees") {
      // a start, and then away
      const s = t - guest.since;
      guest.dir = -1;
      guest.y = Math.max(5, guest.y - (s < 0.16 ? 34 : 12) * dt); // not out of the picture at the top
      guest.x -= (s < 0.16 ? -10 : 30 + s * 150) * dt;
      if (guest.x < -8) Object.assign(guest, { mode: "gone", until: t + 1.5 });
    }
  };

  const drawStem = (ctx, at) => {
    const b = Math.max(0, flower.bow);
    // from the soil straight up, and over like a walking stick when the head gets too heavy
    const line = [
      [CX, rim + 2],
      [CX + b * 2.5, rim - 5 - b * (rim - top - 1)],
      [at.x + b, at.y + 6 - b * 17],
      [at.x + b, at.y + 1 - b * 6],
    ];
    const along = (f, i) =>
      (1 - f) ** 3 * line[0][i] +
      3 * f * (1 - f) ** 2 * line[1][i] +
      3 * f * f * (1 - f) * line[2][i] +
      f ** 3 * line[3][i];
    for (const [wide, tone] of [
      [4, LEAF[4]],
      [2, LEAF[2]],
    ])
      for (let i = 0; i <= 40; i++) {
        const x = Math.round(along(i / 40, 0) - wide / 2);
        const y = Math.round(along(i / 40, 1) - wide / 2);
        ctx.fillStyle = tone;
        ctx.fillRect(x, y, wide, wide);
        if (wide > 2) continue;
        ctx.fillStyle = LEAF[1];
        ctx.fillRect(x, y, 1, 1);
      }
  };

  const drawLeaves = (ctx, t) => {
    const breeze = still ? 0 : Math.sin(t * 1.3 - 0.7) * 0.1;
    const tired = clamp(flower.bow, 0, 1) * 1.1;
    ctx.drawImage(leaf(turnOf(TAU / 2 + 0.36 - tired + breeze)), CX - 0.5 - LEAF_MID, Math.round(rim - LEAF_MID));
    ctx.drawImage(leaf(turnOf(-0.55 + tired + breeze)), CX + 0.5 - LEAF_MID, Math.round(rim - 1.5 - LEAF_MID));
  };

  const drawHead = (ctx, t, at) => {
    const x = snap(at.x - MID - 1);
    const y = snap(at.y - MID - 1);
    if (flower.bow > 0.68) {
      const hanging = once("hanging", () => withOutline(rasterise(HANGING, HANGS), LEAF[4]));
      ctx.drawImage(hanging, x + 4.5, y + 5.5);
      return;
    }
    const turn = Math.round(at.tilt * 9);
    const heat = Math.round(flower.heat);
    const sinks = flower.bow > 0.42;
    let now = (heat * 32 + turn + 16) * 2 + (sinks ? 1 : 0);
    for (let k = 0; k < PETALS; k++) now = now * (STEPS + 1) + flower.out[k];
    if (now !== sign) {
      sign = now;
      head = paintHead(flower.out, turn / 9, heat, sinks);
    }
    ctx.drawImage(head, x, y);
    drawFace(ctx, x - (sinks ? 1 : 0), y + (sinks ? 1 : 0), flower.hurry, !still && (t + 1.3) % 4.1 < 0.1);
  };

  const drawLoose = (ctx, p) => {
    const gone = p.lies ? p.age - p.lies - 2.4 : 0;
    ctx.globalAlpha = gone > 0 ? clamp(1 - gone / 0.6, 0, 1) : 1;
    const free = p.lies ? 1 : smooth(0, 0.55, p.age);
    const rock = p.lies ? p.slant : -Math.sin(p.phase) * 0.62;
    let around = p.flat - p.a; // the short way from where it grew to lying flat
    around -= Math.round(around / TAU) * TAU;
    const thin = !!p.lies || (free > 0.6 && Math.abs(Math.cos(p.phase)) > 0.55);
    ctx.drawImage(loosePetal(turnOf(p.a + (around + rock) * free), p.heat, thin), snap(p.x - 8.5), snap(p.y - 8.5));
  };

  const drawGuest = (ctx, t) => {
    const flying = guest.mode !== "sits";
    const wings = flying && t % 0.1 < 0.05 ? 0 : 1;
    ctx.save();
    ctx.globalAlpha = clamp((guest.x + 4) / 8, 0, 1);
    ctx.translate(snap(guest.x), snap(guest.y + (flying ? Math.sin(t * 9) * 0.6 : 0)));
    ctx.scale(guest.dir, 1);
    ctx.drawImage(
      once(`bee ${wings}`, () => rasterise(BEE[wings], FUR)),
      -4,
      -4,
    );
    ctx.restore();
  };

  const draw = (ctx, t, dt) => {
    if (dt) moveFlower(t, dt);
    const at = pose(t);
    drawStem(ctx, at);
    drawLeaves(ctx, t);
    ctx.drawImage(
      once("pot", () => rasterise(POT, CLAY)),
      CX - 6.5,
      rim,
    );
    ctx.drawImage(turf(), CX - TURF.w / 2, H - TURF.h);
    drawHead(ctx, t, at);
    moveLoose(dt);
    for (const p of loose) drawLoose(ctx, p);
    ctx.globalAlpha = 1;
    moveGuest(t, dt, at);
    if (guest.mode !== "gone") drawGuest(ctx, t);
  };

  const listen = (l, h) => {
    const goal = clamp(l, 0, 1) * PETALS;
    // what is due comes off within the second, what is given back grows back sooner; the last one can't wait
    flower.rate = goal > flower.on ? (goal - flower.on) / 0.7 + 1 : goal ? flower.on - goal : flower.on / 0.2 + 4;
    if (h && goal < flower.goal) flower.kick = 1;
    flower.goal = goal;
    flower.hurry = h || goal <= 0;
  };
  /** Be there at once. */
  const settle = () => {
    flower.on = flower.goal;
    flower.heat = flower.hurry ? STEPS - 1 : 0;
    flower.bow = bowNow();
    flower.kick = 0;
    flower.grown.fill(0).fill(1, PETALS - counted());
    flower.out.fill(0).fill(STEPS, PETALS - counted());
    Object.assign(guest, { mode: flower.hurry ? "gone" : "sits", until: 4 });
  };
  const run = () => playCanvas(canvas, ROOM.W, H, draw, { sub, still: 0 });

  listen(left, hurry);
  settle();
  const stop = run();
  return {
    show(l, h) {
      listen(l, h);
      if (!still) return;
      settle();
      run();
    },
    stop,
  };
}
