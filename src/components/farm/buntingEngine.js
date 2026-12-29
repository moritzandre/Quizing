/* ====================================================================
   BUNTING — pennants and lanterns on a rope, wired to the game
   --------------------------------------------------------------------
   Framework-free (the React side is Bunting.jsx, which mode is on comes from
   scene/useLightShow.js). The rope is one function of place and time, and
   everything hangs on it: a wave that runs through it takes the cloths and
   the lanterns along. By day the cloths are the show; at night they are dim,
   and warm on the side where a lantern hangs. In winter there is some snow on
   it all (what season it is says <html data-season>, see seasons.js).

   When the season changes, the gust that crosses the valley (farmWind.js)
   gets hold of the cloths as well.

   Screens stack (a recap covers the question, say), and each of them has a
   bunting of its own. As on the big stage, only the top-most one moves.
   ==================================================================== */

import { bayer } from "../pixelArt.js";
import { playCanvas } from "../scene/playCanvas.js";
import {
  TAU,
  clamp,
  makeCanvas,
  pack,
  paintPixels,
  rasterise,
  rgb,
  seeded,
  smooth,
  valueNoise,
  withOutline,
} from "../scene/pixelTools.js";
import { wantsStill } from "../scene/stage.js";
import { gustAcross } from "./farmWind.js";
import { LAMP, STRAW, WOOD, atNight } from "./palette.js";
import { mix } from "./tones.js";

/** How high the picture is, in art pixels. Things reach down to 14, or 16 when they swing; the rest is lantern light. */
export const DROP = 24;

const SPAN = 104; // art pixels from one peg to the next, more or less
// … and what hangs there: 0 = a lantern, everything else is a cloth, and how many places on its next lantern is
const ROW = [2, 1, 0, -1, 1, 0, -1, -2];
const SAG = 2; // how far the rope hangs in the middle

/* ---------- the cloths ---------- */

// [in the light, as it is, in a fold]
const CREAM = ["#fffaf0", "#f9ead0", "#dec59a"];
const TOMATO = ["#f39272", "#d9553d", "#a43425"];
const HONEY = ["#ffe391", "#f5bf42", "#c68a2b"];
const GRASS = ["#bfe273", "#74b548", "#41823a"];
const SKY = ["#aee3ee", "#5fb3d0", "#377f9f"];
const CARROT = ["#ffbd70", "#ef8a37", "#ba5f22"];
const PLUM = ["#cda3d4", "#9a65a5", "#69407a"];

const checked = (color) => (u, v) => {
  const a = (u >> 1) & 1;
  const b = (v >> 1) & 1;
  return a && b ? color : a || b ? [color[0], color[0], color[1]] : CREAM;
};
const dotted = (color, dot) => (u, v) => (v % 3 === 1 && (u + (v % 6 === 1 ? 0 : 2)) % 4 === 1 ? dot : color);
const flowers = (color, petal, heart) => (u, v) => {
  for (const [x, y] of [
    [3, 3],
    [7, 3],
    [5, 6],
  ]) {
    const off = Math.abs(u - x) + Math.abs(v - y);
    if (!off) return heart;
    if (off === 1) return petal;
  }
  return color;
};
// `u` = 0 … 10 across, `v` = 0 … 8 down; what a cloth looks like there
const CLOTHS = [
  checked(TOMATO),
  dotted(HONEY, CREAM),
  (u) => (u % 4 < 2 ? GRASS : CREAM),
  flowers(CREAM, TOMATO, HONEY),
  checked(SKY),
  (u, v) => ((u + v) % 5 < 2 ? CREAM : CARROT),
  flowers(PLUM, CREAM, HONEY),
  (u, v) => (u === 5 ? CREAM : u < 5 ? (v % 4 < 2 ? SKY : CREAM) : v % 2 ? TOMATO : HONEY), // patched up from two
  dotted(GRASS, HONEY),
];

/** A cloth in motion: how wide it swings, how far it is lifted by the wind (0 … 1), how far it is blown to the right. */
const MOVES = [
  { swing: 0.3, lift: 0 },
  { swing: 1.3, lift: 0 },
  { swing: 2.4, lift: 0.12 },
  { swing: 2, lift: 0.4 },
  { swing: 1.5, lift: 0.7 },
  // only when the season changes
  { swing: 1.6, lift: 0.15, lean: 3 },
  { swing: 1.1, lift: 0.42, lean: 6 },
];
const [LIMP, BREEZE, GUST, RISING, HIGH, LEANING, BLOWN] = MOVES.keys();
const PHASES = 10;
const LONG = 9; // how long a cloth is
const CELL = { W: 21, H: 17, x: 10, y: 2 }; // one picture; x/y = where the cloth is sewn on
const HEM = STRAW.slice(1, 4);

/**
 * Cloth `kind` in one of the MOVES, in all phases next to each other.
 * @param {number} kind
 * @param {number} move
 * @param {"day"|"night"|number} light -2 … 2 = by lantern light from that side.
 */
function paintCloth(kind, move, light) {
  const { swing, lift, lean = 0 } = MOVES[move];
  const lamplit = typeof light === "number";
  const inks = new Map();
  const ink = (hex, warm) => {
    const key = hex + warm;
    if (!inks.has(key)) {
      const shown = light === "day" ? hex : warm ? mix(atNight(hex), mix(hex, LAMP[2], 0.22), warm) : atNight(hex);
      inks.set(key, pack(...rgb(shown)));
    }
    return inks.get(key);
  };
  const short = 1 - lift * 0.55;
  const c = makeCanvas(CELL.W * PHASES - 2, CELL.H - 2);
  paintPixels(c.getContext("2d"), c.width, c.height, (px, py) => {
    const r = (py + 1.5 - CELL.y) / short; // how far down the cloth
    if (r < 0 || r > LONG) return 0;
    const k = Math.floor((px + 1) / CELL.W);
    const phase = (k / PHASES) * TAU;
    const bend = (r / LONG) ** 1.3;
    const x = px + 1.5 - k * CELL.W - CELL.x - (Math.sin(phase - r * 0.5) * swing + lean) * bend;
    const half = 5.6 * (1 - Math.max(0, r - 0.8) / LONG);
    if (Math.abs(x) > half) return 0;
    const u = clamp(Math.floor(x + 5.5), 0, 10);
    const v = Math.floor(r);
    // folds run through it with the wind; the light comes from the left
    const fold = Math.sin(phase - r * 0.5 + x * 0.55 - 0.8) * Math.min(1, swing * 0.5) * (0.3 + bend * 0.7);
    const shade = fold + (x > half - 1.3 ? -0.55 : x < 1.3 - half ? 0.25 : 0);
    const tone = shade > 0.42 ? 0 : shade < -0.42 ? 2 : 1;
    const hem = v < 1; // it is sewn on with that
    const color = hem ? ((u + 1) % 3 ? HEM[tone] : CREAM[0]) : CLOTHS[kind](u, v - 1)[tone];
    if (!lamplit) return ink(color, 0);
    const warm = (Math.abs(light) === 1 ? 0.95 : 0.5) * (0.62 + (0.38 * Math.sign(light) * x) / 5);
    return ink(color, clamp(Math.floor(warm * 4 + bayer(px, py)) / 4, 0, 1));
  });
  return withOutline(c, light === "day" ? "#5a3018" : lamplit ? "#3b2415" : "#0f2029");
}

/* ---------- the lanterns ---------- */

// H/k/K tin from light to dark, w a glint, g/f/F the glass and the flame in it
// prettier-ignore
const LANTERN = [
  "  ooo  ",
  "  o o  ",
  " oHkKo ",
  "oHkkkKo",
  " owggo ",
  " owfgo ",
  " ogFfo ",
  " ofFfo ",
  "oHkkkKo",
  " ooooo ",
];
const TINNED = { H: "#e0a35a", k: "#a8693a", K: "#70432a", o: "#3b2415" };
const lantern = (night, lit) =>
  rasterise(LANTERN, {
    ...Object.fromEntries(Object.entries(TINNED).map(([key, hex]) => [key, night && !lit ? atNight(hex) : hex])),
    ...(lit
      ? { w: LAMP[0], g: LAMP[2], f: LAMP[1], F: "#fffdf0" }
      : night
        ? { w: "#41606d", g: "#2a4450", f: "#22394a", F: "#1b2f3c" }
        : { w: "#ffffff", g: "#cfeaf0", f: "#a9d3de", F: "#8a6a48" }),
  });

/** The light around a lantern, in a few steps that run into each other: warm at night, pale by day. */
function paintHalo(night) {
  const R = 15;
  const [near, far] = (night ? [LAMP[2], "#ff7e26"] : ["#fffbe6", LAMP[1]]).map(rgb);
  const c = makeCanvas(R * 2 + 1, R * 2 + 1);
  paintPixels(c.getContext("2d"), c.width, c.height, (x, y) => {
    const f = 1 - Math.hypot(x - R, y - R) / R;
    const step = Math.floor(clamp(f, 0, 1) ** 1.5 * 7 + bayer(x, y) * 0.9) / 7;
    return step > 0 ? pack(...near.map((v, i) => Math.round(far[i] + (v - far[i]) * step)), Math.round(step * 150)) : 0;
  });
  return c;
}

/* ---------- the rope ---------- */

const ROPE = 3; // how thick it is

/** Twisted hemp, `W` art pixels long. */
function paintRope(W, night) {
  const tones = ["#f0ca84", "#cf9c55", "#9a6a35", WOOD[4]].map((hex) => (night ? atNight(hex) : hex));
  const c = makeCanvas(W, ROPE);
  const ctx = c.getContext("2d");
  for (let x = 0; x < W; x++)
    for (let y = 0; y < ROPE; y++) {
      ctx.fillStyle = tones[y > 1 ? 3 : y + ((x + y) % 3 ? 0 : 1)]; // its strands run at a slant
      ctx.fillRect(x, y, 1, 1);
    }
  return c;
}

// prettier-ignore
const PEG = [
  " ooo ",
  "olwdo",
  "olwdo",
  "oswdo",
  " ooo ",
];
const paintPeg = (night) => {
  const inks = { o: WOOD[4], l: WOOD[0], w: WOOD[1], d: WOOD[2], s: STRAW[2] };
  return rasterise(PEG, night ? Object.fromEntries(Object.entries(inks).map(([k, hex]) => [k, atNight(hex)])) : inks);
};

/* ---------- the snow ---------- */

const snowTones = (night) => (night ? { w: "#c3d3e6", s: "#8aa3c2" } : { w: "#ffffff", s: "#c4d9ea" });
const DEPTH = 3; // how high it lies at the most

/** Small heaps on the rope, `W` art pixels long. */
function paintSnow(W, night) {
  const { w, s } = snowTones(night);
  const bumps = valueNoise(seeded(9), 64);
  const highAt = (x) => clamp(Math.round(bumps(x * 0.27, 4) * 5.4 - 1.4), 0, DEPTH);
  const c = makeCanvas(W, DEPTH);
  const ctx = c.getContext("2d");
  for (let x = 0; x < W; x++) {
    const high = highAt(x);
    for (let i = 0; i < high; i++) {
      ctx.fillStyle = (!i && high > 1) || highAt(x + 1) <= i ? s : w; // in the shade below and at its right end
      ctx.fillRect(x, DEPTH - 1 - i, 1, 1);
    }
  }
  return c;
}

// What lies on the roof of a lantern.
// prettier-ignore
const CAP = [
  " w   s ",
  "www sss",
];

/* ---------- all of it ---------- */

const painted = new Map();
/** Paint something once: however many screens come and go, the bunting stays the same. */
function once(key, make) {
  if (!painted.has(key)) painted.set(key, make());
  return painted.get(key);
}

const clothOf = (kind, move, light) => once(`cloth ${kind} ${move} ${light}`, () => paintCloth(kind, move, light));

/** Some number between 0 and 1 for lantern `i`, a new one several times a second. */
const jitter = (i, t) => Math.abs((Math.sin(i * 12.9 + Math.floor(t * 14) * 78.2) * 43758.5) % 1);

const buntings = []; // all there are, the top-most last
/** What covers something comes later in the page, whichever of the two was hung up first. */
const upwards = (a, b) => (a.canvas.compareDocumentPosition(b.canvas) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1);

/**
 * Hang it up.
 * @param {HTMLCanvasElement} canvas Its size on screen is up to the caller: `W` × DROP art pixels.
 * @param {{W: number, sub: number}} options `W` = how wide the screen is in art pixels, `sub` = canvas pixels per art
 *   pixel.
 * @returns {{play: (mode: string) => void, stop: () => void}} `mode` as in scene/useLightShow.js.
 */
export function hangBunting(canvas, { W, sub }) {
  const still = wantsStill();
  const isNight = () => document.documentElement.classList.contains("dark");
  const isWinter = () => document.documentElement.dataset.season === "winter";
  const snap = (v) => Math.round(v * sub) / sub;
  const long = Math.ceil(W / 256) * 256; // of the rope as it is painted: a few lengths do for all windows

  const spans = Math.max(1, Math.round(W / SPAN));
  const wide = W / spans;
  const hangs = Array.from({ length: spans * ROW.length }, (_, i) => ({
    i,
    x: ((i + 0.5) * wide) / ROW.length,
    near: ROW[i % ROW.length],
  }));
  const cloths = hangs.filter((one) => one.near).map((one, n) => ({ ...one, kind: n % CLOTHS.length }));
  const lanterns = hangs.filter((one) => !one.near).map((one, n) => ({ ...one, n }));
  // how bright each lantern is right now
  const glow = new Float32Array(hangs.length);
  // the pictures that will be needed sooner or later: one is painted with every frame, before a show asks for many
  const ahead = [];
  const lookAhead = (night) => {
    ahead.length = 0;
    for (const move of MOVES.keys())
      // (after 18 cloths the row repeats itself)
      for (const { kind, near } of cloths.slice(0, 18))
        for (const light of night ? ["night", near] : ["day"]) ahead.push([kind, move, light]);
  };
  let was = null; // whether it was night a moment ago

  let mode = "idle";
  let since = 0;
  let began = 0;
  let now = 0;
  let slack = 0; // of the rope, after a miss
  let dance = 0; // how high everything jumps
  let phase = 0;

  /** The crest of the wave that runs along at a buzz: there, and weaker back again. */
  const crest = (s) => {
    const f = s < 0.62 ? s / 0.62 : 1 - (s - 0.62) / 0.62;
    return { x: -30 + f * (W + 60), high: s < 0.62 ? 1 : 0.5 };
  };
  const waveAt = (x) => {
    if (mode !== "buzz") return 0;
    const { x: at, high } = crest(since);
    return high * Math.exp(-(((x - at) / Math.max(16, W * 0.06)) ** 2));
  };
  const ropeAt = (x) => {
    const u = (x / wide) % 1;
    const free = 4 * u * (1 - u); // 0 at the pegs
    const wind = Math.sin(now * 1.7 - x * 0.03) * 0.35;
    const jump = Math.abs(Math.sin(now * 5.4 - x * 0.045)) * dance;
    return 0.5 + (SAG + slack * 2.6 + wind) * free - (waveAt(x) * 3.4 + jump) * (0.35 + 0.65 * free);
  };

  const brightness = ({ i, x, n }, night) => {
    const rest = night ? 0.86 + Math.sin(now * 2.3 + i * 1.7) * 0.06 + Math.sin(now * 7.1 + i) * 0.05 : 0;
    const p = Math.abs(x / W - 0.5) * 2; // how far from the middle
    switch (mode) {
      case "buzz":
        return Math.max(rest, waveAt(x) * 1.4);
      case "good":
        return since > p * 0.5 ? 1 : rest;
      case "bad":
        return since < 0.45 ? jitter(i, now) * 0.8 : since < 2.1 ? 0 : rest;
      case "party":
        return (Math.floor(now * 7) - n) % 3 ? 0.28 : 1;
      default:
        return rest;
    }
  };
  const moveOf = (x) => {
    // the wind that brings another season is stronger than any dance
    const wind = gustAcross(x / W);
    if (wind > 0.3) return wind > 0.7 ? BLOWN : LEANING;
    const gust = Math.sin(now * 0.5 - x * 0.011) + Math.sin(now * 0.23 - x * 0.004 + 2) * 0.7;
    const calm = gust > 0.95 ? GUST : gust < -1.25 ? LIMP : BREEZE;
    const p = Math.abs(x / W - 0.5) * 2;
    if (mode === "buzz") {
      const wave = waveAt(x);
      return wave > 0.55 ? HIGH : wave > 0.2 ? RISING : GUST;
    }
    if (mode === "good") {
      const s = since - p * 0.5;
      return s < 0 ? calm : s < 0.3 ? HIGH : s < 0.5 ? RISING : GUST;
    }
    if (mode === "bad") return LIMP;
    if (mode === "party") return Math.sin(now * 10.8 - x * 0.09) > 0 ? HIGH : GUST;
    return calm;
  };

  const drawRope = (ctx, night, winter) => {
    const rope = once(`rope ${long} ${night}`, () => paintRope(long, night));
    const snow = winter && once(`snow ${long} ${night}`, () => paintSnow(long, night));
    let from = 0;
    let y = snap(ropeAt(0));
    for (let x = 2; x <= W; x += 2) {
      const next = x < W ? snap(ropeAt(x)) : null;
      if (next === y) continue;
      ctx.drawImage(rope, from, 0, x - from, ROPE, from, y - 1, x - from, ROPE);
      if (snow) ctx.drawImage(snow, from, 0, x - from, DEPTH, from, y - DEPTH, x - from, DEPTH);
      from = x;
      y = next;
    }
  };

  const drawCloth = (ctx, { i, x, kind, near }, night) => {
    const step = (((Math.floor(((phase - x * 0.055) / TAU) * PHASES) % PHASES) + PHASES) % PHASES) * CELL.W;
    const move = moveOf(x);
    const left = snap(x - CELL.x);
    const top = snap(ropeAt(x) + 1 - CELL.y);
    const show = (light) =>
      ctx.drawImage(clothOf(kind, move, light), step, 0, CELL.W, CELL.H, left, top, CELL.W, CELL.H);
    show(night ? "night" : "day");
    if (!night) return;
    ctx.globalAlpha = glow[i + near]; // the lantern next to it lights it up
    show(near);
    ctx.globalAlpha = 1;
  };

  /** Where the lantern at `x` hangs, and how far it swings to one side. */
  const hung = (x) => {
    const wide = mode === "party" || mode === "buzz" ? 1.4 : 0.7;
    const lean = Math.sin(now * 1.9 - x * 0.05) * wide + gustAcross(x / W);
    return { left: snap(x - 3.5), y: snap(ropeAt(x)), lean: snap(lean) };
  };

  const drawHalo = (ctx, { x, i }, night) => {
    if (glow[i] < 0.05) return;
    const { left, y, lean } = hung(x);
    const halo = once(`halo ${night}`, () => paintHalo(night));
    ctx.globalAlpha = Math.min(1, glow[i]);
    ctx.drawImage(halo, left + lean + 3.5 - halo.width / 2, y + 6 - halo.height / 2);
    ctx.globalAlpha = 1;
  };

  const drawLantern = (ctx, { x, i }, night, winter) => {
    const { left, y, lean } = hung(x);
    for (const lit of [false, true]) {
      ctx.globalAlpha = lit ? clamp(glow[i] * 1.2, 0, 1) : 1;
      if (!ctx.globalAlpha) continue;
      const picture = once(`lantern ${night} ${lit}`, () => lantern(night, lit));
      // it hangs from its ring, so that only its lower part swings
      ctx.drawImage(picture, 0, 0, 7, 3, left + snap(lean * 0.3), y, 7, 3);
      ctx.drawImage(picture, 0, 3, 7, 7, left + lean, y + 3, 7, 7);
    }
    ctx.globalAlpha = 1;
    if (winter)
      ctx.drawImage(
        once(`cap ${night}`, () => rasterise(CAP, snowTones(night))),
        left + lean,
        y + 1,
      );
  };

  const draw = (ctx, t, dt) => {
    now = began + t;
    since += dt;
    const night = isNight();
    const winter = isWinter();
    const near = (value, goal, rate) => (dt ? value + (goal - value) * (1 - Math.exp(-rate * dt)) : goal);
    slack = near(slack, mode === "bad" && since < 2 ? 1 : 0, 6);
    dance = near(dance, mode === "party" ? 2.6 : mode === "good" ? 2.4 * (1 - smooth(0.5, 1.4, since)) : 0, 9);
    phase += dt * (mode === "party" || mode === "buzz" ? 11 : 6);
    for (const one of lanterns) glow[one.i] = near(glow[one.i], brightness(one, night), 16);
    if (night !== was) lookAhead((was = night));
    if (dt && ahead.length) clothOf(...ahead.shift());
    for (const one of lanterns) drawHalo(ctx, one, night);
    for (const one of cloths) drawCloth(ctx, one, night);
    drawRope(ctx, night, winter);
    for (const one of lanterns) drawLantern(ctx, one, night, winter);
    const peg = once(`peg ${night}`, () => paintPeg(night));
    for (let s = 0; s <= spans; s++) ctx.drawImage(peg, Math.round(s * wide) - 2.5, -1);
  };

  const me = {
    canvas,
    rest: null, // what it shows then stays on the canvas
    run() {
      if (!still) began = performance.now() / 1000; // the wind blows on from one page to the next
      me.rest = playCanvas(canvas, W, DROP, draw, { sub, still: 0, isCalm: () => mode === "idle" });
    },
  };
  const before = buntings.at(-1);
  buntings.push(me);
  buntings.sort(upwards);
  me.run();
  (buntings.at(-1) === me ? before : me)?.rest();
  const watch = still && new MutationObserver(me.run); // the picture that stands still has to notice by itself
  if (watch) watch.observe(document.documentElement, { attributeFilter: ["class", "data-season"] });
  return {
    play(next) {
      if (still) return;
      mode = next;
      since = 0;
    },
    stop() {
      me.rest();
      if (watch) watch.disconnect();
      const covered = buntings.at(-1) !== me;
      buntings.splice(buntings.indexOf(me), 1);
      if (!covered) buntings.at(-1)?.run();
    },
  };
}
