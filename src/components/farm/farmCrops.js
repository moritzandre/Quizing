/* ====================================================================
   FARM CROPS — what grows in the beds, and how the game makes it grow
   --------------------------------------------------------------------
   Framework-free. A round begins with seeds. Every question lets them grow,
   a right answer makes them hop, and the recap after the round is the
   harvest: whatever is ripe jumps into the crates beside the path. By night
   it does so in the light of a lantern.

   Nobody tells this file how many questions a round has. Phones don't hear
   about questions at all, and a TV may be switched on when half of the round
   is over. So a question brings the plants only a part of the way that is
   left to them, and time alone makes them ripe as well, only not so soon.
   Somebody who comes later finds them in the middle of it.

   `plantBeds` paints (see farmPainter.js), `sow` says how a round begins,
   `tend` lets time go by, `hearInBeds` is told about the game, `drawFront`
   draws. How far everything has got is in `valley.garden`; it is handed on
   when the valley has to be painted anew.

   At the end of a quiz the best of all seasons stands in the beds, see
   `plantFeast` and farmFeast.js.
   ==================================================================== */

import { clamp, seeded } from "../scene/pixelTools.js";
import { cropPicture, fruitPicture } from "./crops.js";
import { bends, halo, turned } from "./farmBits.js";
import { M, inLight, lampLight, print2canvas, sheet } from "./farmBrush.js";
import { portrait } from "./farmProps.js";
import { isSeen, swayed } from "./farmWind.js";
import { apartOf } from "./farmYard.js";

/** The last of the stages that crops.js has; 0 is a sprout. −1 = there is nothing to be seen. */
const RIPE = 4;
/** How far everything is when the quiz gets somewhere, see newGarden(). */
const GROWN = { home: RIPE, midway: 2.7, sown: 0.5, bare: 0.5 };
/** So many seconds after the arrival the first leaves come out by themselves, if no wind has brought them until then. */
const PAUSE = 4;
/** Which part of the way to ripe a question brings. */
const QUESTION = 0.38;
/** So long they take for most of it without any questions (seconds): on a phone they are ripe after some four minutes. */
const PATIENCE = 110;

/** They stood here before anybody has sown anything: the wind doesn't bring them, it uncovers them. */
const EARLY = ["sunflowerTall"];

/** How many steps there are from dark to right beside a lamp: plants in the same light share their pictures. */
const LIGHTS = 4;

/* ---- planting ---- */

/** How much lamplight there is at a place, 0 … 1. */
const lampAt = (lamps, x, y) =>
  lamps.reduce(
    (all, l) =>
      Math.max(all, l.power * Math.max(0, 1 - Math.hypot((x - l.x) / l.r, (y - l.y) / (l.r * (l.flat || 1))))),
    0,
  );
const lightAt = ({ night, lamps }, x, y) => (night ? Math.min(1, lampAt(lamps, x, y) * 1.15) : 0);

/** How far the breeze and, with the last picture, a gust bends a plant that is so high. */
const bendsOf = (high) => (high > 24 ? [-2, -1, 0, 1, 2, 4] : high > 8 ? [-1.2, 0, 1.2, 2.6] : [0, 1.2]);

/** All stages of a plant, each with its pictures in the wind. */
function* stagesOf({ weather, colours }, crop, light) {
  const stages = [];
  for (let stage = 0; stage <= RIPE; stage++) {
    const own = inLight(cropPicture(crop, stage, weather), colours, light / LIGHTS);
    stages.push(bends(own, bendsOf(own.height), true, crop === "wheat" ? 0.3 : 0));
    yield;
  }
  return stages;
}

/** What stands at x, from the row y on. `stages` = all its pictures, the last ones are how it looks when it is ripe. */
function plantAt({ W, margin }, crop, x, y, stages, rnd) {
  const sway = stages[RIPE];
  const at = Math.round(x);
  return {
    crop,
    x: at,
    y,
    left: at - (sway[0].width >> 1),
    top: y - sway[0].height + 1,
    sway,
    stages,
    early: EARLY.includes(crop),
    phase: x * 0.045,
    late: rnd() * 0.95 - 0.6, // not all of them get up at the same time
    wave: (Math.abs(x - margin - W / 2) / W) * 0.7, // when joy reaches it
  };
}

/** Which pictures a plant needs at a place: those of its kind, in the light that there is. */
const lightStep = (scene, x, y) => Math.round(lightAt(scene, x, y - 8 * scene.k) * LIGHTS);

/**
 * Plant the beds.
 * @param {object} scene From farmPainter.js, with `beds` and `lamps`.
 * @yields after every few pictures
 * @returns {Generator<void, object[]>} the plants, from back to front. `sway`, `left` and `top` are what a plant takes
 *   up when it is ripe, however small it still is.
 */
export function* plantBeds(scene) {
  const { beds, W, margin, colours } = scene;
  const rnd = seeded(97);
  const grown = new Map(); // the same plant in the same light is only painted once
  const plants = [];
  for (const { crop, apart, ...bed } of beds) {
    const end = bed.x + bed.w - apart * 0.2;
    for (let x = bed.x + apart * (0.4 + rnd() * 0.3); x < end; x += apart * (0.94 + rnd() * 0.12)) {
      const y = bed.y + Math.floor(rnd() * 2.6);
      const light = lightStep(scene, x, y);
      const key = `${crop} ${light}`;
      if (!grown.has(key)) grown.set(key, yield* stagesOf(scene, crop, light));
      plants.push(plantAt(scene, crop, x, y, grown.get(key), rnd));
    }
  }

  // the crates: whatever is left of the middle goes into the left one
  scene.crateLantern = scene.night ? yield* lanternBetween(scene) : null;
  const inItsLight = { ...scene, lamps: scene.crateLantern?.lamps };
  scene.crates = [];
  for (const [side, place] of CRATES.entries()) {
    const [x, y] = placeOf(scene, place);
    const own = plants.filter((p) => (p.x < margin + W / 2 ? 0 : 1) === side);
    own.sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x));
    own.forEach((p, i) => Object.assign(p, { crate: side, turn: i / own.length }));
    const { picture } = portrait(inItsLight, "crate", x, y);
    // what lies in it, one after the other: to the right of its middle, and up
    const kinds = new Map(own.map(({ crop }) => [crop, null]));
    for (const crop of kinds.keys()) kinds.set(crop, inLight(fruitPicture(crop), colours, scene.night ? 0.62 : 0));
    const heap = own.length ? HEAP.map(([dx, up], i) => ({ dx, up, fruit: kinds.get(own[i % own.length].crop) })) : [];
    scene.crates.push({ x, y, picture, heap, n: own.length, got: 0, last: -9, late: side * 0.12 });
    yield;
  }
  // and on their way there they fly through the light of the lanterns
  scene.fruits = {};
  for (const crop of new Set(beds.map((bed) => bed.crop))) {
    scene.fruits[crop] = turned(inLight(fruitPicture(crop), colours, scene.night ? 0.55 : 0));
    yield;
  }
  scene.soil = [M.soil + 1, M.soil + 3].map((c) => `rgb(${colours.own[c].map(Math.round).join()})`);
  scene.plants = plants;
  return plants;
}

/** Where in a crate there is room. */
const HEAP = [
  [-4, 9],
  [4, 9],
  [0, 11],
  [-2, 15],
  [3, 14],
];

/** Where the crates stand at harvest time: beside the path, in front of the wagon. And the lantern that comes with them. */
const CRATES = [
  [-3, 264],
  [25, 262],
];
const LANTERN = [11, 266];
const placeOf = ({ W, H, k, margin }, [x, y]) => [Math.round(margin + W / 2 + x * k), Math.round((y / 270) * H)];

/**
 * By night the harvest would be as dark as everything else out there. So a lantern comes down between the crates.
 * @yields after every picture
 * @returns {Generator<void, object>} See `crates` in plantBeds(), and: `lamps` = all lamps there are then, `ground` = the
 *   part of the near layer that lies in its light, `glow` = what one sees of that in the air.
 */
function* lanternBetween(scene) {
  const { k, floor, look, colours, lamps } = scene;
  const [x, y] = placeOf(scene, LANTERN);
  const wide = 56 * k;
  const own = [
    { x, y: y - 5, r: 40 * k, power: 0.9 },
    { x, y: y - 1, r: wide, flat: 0.32, power: 0.85 },
  ];
  const all = [...lamps, ...own];
  const { picture } = portrait({ ...scene, lamps: all }, "lantern", x, y);
  yield;
  // (cut out in such a way that the dots of its pattern fall into place)
  const [left, top] = [x - wide, y - wide * 0.32].map((v) => Math.floor(v / 8) * 8);
  const [w, h] = [Math.ceil(x + wide) - left, floor.h - top];
  const lit = lampLight(w, h, own, left, top);
  const piece = sheet(w, h);
  for (let j = 0, i = 0; j < h; j++)
    for (let n = 0; n < w; n++, i++) if (lit[i]) piece.px[i] = floor.px[(top + j) * floor.w + left + n];
  const air = { far: look.air.near || 0, glow: lampLight(w, h, all, left, top) };
  const ground = { x: left, y: top, picture: print2canvas(piece, colours, air) };
  yield;
  const crate = { heap: [], n: 1, got: 0, last: -9, late: -0.1 }; // nothing falls into it, and it is the first one there
  return { ...crate, x, y, picture, lamps: all, ground, glow: halo(Math.round(19 * k)) };
}

/** What grows best in every season, for the harvest festival: what stands low, and what stands high. */
const BEST = [
  ["pumpkin", "radish", "cabbage", "strawberry", "melon", "hellebore", "carrot", "mushroom"],
  ["corn", "grape", "sunflower", "leek", "tomato", "wheat", "pea", "sprouts"],
];
/** By night the lanterns on the garlands shine on all of it, at least so much (of LIGHTS). */
const LANTERNS = 2;

/**
 * The beds as they are at the harvest festival: with one of everything next to each other, all of it ripe.
 * @param {object} v The finished valley.
 * @yields after every kind
 * @returns {Generator<void, {plants: object[], front: object[]}>} See plantBeds(), and `front` in farmPainter.js.
 */
export function* plantFeast(v) {
  const { beds, W, H, k, margin, weather, colours, front, night } = v;
  const rnd = seeded(98);
  const grown = new Map();
  const plants = [];
  let n = 0;
  for (const bed of beds) {
    const aside = Math.abs(bed.x + bed.w / 2 - margin - W / 2) > W * 0.3;
    const kinds = BEST[+(aside && bed.y < H - 9 * k)]; // high ones behind the others, and where they don't hide the houses
    let x = bed.x;
    for (;;) {
      const crop = kinds[n++ % kinds.length];
      const apart = apartOf(v, crop);
      if (x + apart > bed.x + bed.w + apart * 0.3) break;
      const y = bed.y + Math.floor(rnd() * 2.6);
      const light = Math.max(night ? LANTERNS : 0, lightStep(v, x + apart / 2, y));
      const key = `${crop} ${light}`;
      if (!grown.has(key)) {
        const ripe = inLight(cropPicture(crop, RIPE, weather), colours, light / LIGHTS);
        grown.set(key, bends(ripe, bendsOf(ripe.height)));
        yield;
      }
      plants.push(plantAt(v, crop, x + apart / 2, y, Array(RIPE + 1).fill(grown.get(key)), rnd));
      x += apart * 1.04;
    }
  }
  return { plants, front: [...front.filter((p) => !p.crop), ...plants].sort((a, b) => a.y - b.y) };
}

/* ---- growing ---- */

/**
 * The state of the beds when the quiz gets somewhere.
 * @param {"home"|"midway"|"sown"|"bare"} how Between two games everything is ripe. Whoever tunes in while a round is
 *   going on finds it in the middle of its growth. When a round begins it has been sown. Bare = the first round is
 *   about to begin.
 * @param {number} t Now.
 * @param {(x: number) => number} [outAt] A wind has sown it: when the first leaves come out at a place on the screen.
 *   Until then there is still whatever was there before.
 */
export const newGarden = (how, t, outAt) => ({
  sown: t,
  from: GROWN[how],
  grown: GROWN[how],
  goal: GROWN[how],
  outAt: outAt || (how === "bare" ? () => t + PAUSE : () => -Infinity),
  windy: !!outAt,
  cheer: -9, // when somebody was right the last time
  harvest: null, // when it began
});

/** From now on this is what grows there. */
export function sow(v, garden, now) {
  v.garden = garden;
  if (!garden.windy) for (const p of v.plants) p.stage = undefined;
  tend(v, now, 0);
}

/** The harvest: first everything has to get ripe, then one after the other jumps, and that is how long it flies. */
const RIPEN = 0.7;
const PICKING = 2.6;
const FLIGHT = 0.75;
const leavesAt = (garden, p) => garden.harvest + RIPEN + p.turn * PICKING;

/** Everything is in the crates. */
export const isHarvested = ({ garden: g }, t) => !!g.harvest && t > g.harvest + RIPEN + PICKING + FLIGHT;

const stageOf = (garden, p) => clamp(Math.floor(garden.grown + p.late + 0.5), 0, RIPE);

/** Time goes by. @param {object} v The valley. @param {{t: number}} now @param {number} dt */
export function tend(v, { t }, dt) {
  const { garden: g, plants, margin, crates } = v;
  const alone = g.from + (RIPE - g.from) * (1 - Math.exp((g.sown - t) / PATIENCE));
  const goal = g.harvest ? RIPE + 0.2 : Math.max(g.goal, alone);
  g.grown += (goal - g.grown) * (1 - Math.exp(-dt * (g.harvest ? 7 : 0.9)));
  for (const crate of crates) crate.got = 0;
  for (const p of plants) {
    let stage = -1;
    if (g.harvest && t > leavesAt(g, p)) {
      const landed = leavesAt(g, p) + FLIGHT;
      const crate = crates[p.crate];
      if (t > landed) {
        crate.got++;
        crate.last = Math.max(crate.last, landed);
      }
    } else if (t > g.outAt(p.x - margin) || (p.early && p.stage === undefined)) stage = stageOf(g, p);
    else if ((p.early || g.windy) && p.stage !== undefined) continue;
    if (stage === p.stage) continue;
    // whoever sees them for the first time doesn't see them jump
    p.since = p.stage === undefined ? -9 : t;
    p.stage = stage;
  }
}

/** Something has happened in the game. @param {string} kind The cue. @param {number} t */
export function hearInBeds(v, kind, t) {
  const { garden: g } = v;
  if (kind === "advance") {
    // (only a TV that has tried out its sound had its harvest in the middle of a round)
    const soFar = g.harvest ? g.goal : Math.max(g.goal, g.grown);
    if (g.harvest) v.garden = newGarden("sown", t);
    v.garden.goal = soFar + (RIPE - soFar) * QUESTION;
  }
  if (kind === "correct") g.cheer = t;
  if (kind === "fanfare" && !g.harvest) g.harvest = t;
}

/** With reduced motion nobody sees anything grow: whatever is under way is finished already. */
export function skipAhead(v, now) {
  const { garden: g } = v;
  g.grown = Math.max(g.goal, g.grown);
  if (g.harvest) g.harvest = -Infinity;
  sow(v, { ...g, outAt: () => -Infinity, windy: false }, now);
}

/* ---- drawing ---- */

/** 0 … 1 … 0 while something is in the air, `long` seconds. */
const hop = (age, long = 0.32) => (age > 0 && age < long ? Math.sin((age / long) * Math.PI) : 0);

/** Crumbs of earth, when something comes out of the ground or grows. */
function crumbs(ctx, v, x, y, age, snap) {
  if (age < 0 || age > 0.42) return;
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = v.soil[i % 2];
    const dx = (i - 1.5) * 13 * age;
    ctx.fillRect(snap(x + dx), snap(y - (34 + i * 5) * age + 120 * age * age), 1, 1);
  }
}

function drawPlant(ctx, v, g, p, now, ox, oy) {
  const { t, snap, still } = now;
  const [x, y] = [p.x + ox, p.y + oy];
  if (p.stage < 0) {
    if (!g.harvest) return;
    ctx.fillStyle = v.soil[1];
    ctx.fillRect(x - 1, y, 3, 1);
    crumbs(ctx, v, x, y, t - p.since, snap);
    return;
  }
  const picture = swayed(p.stages[p.stage], p.phase, now, p.x - v.margin, 0.5);
  const cheer = t - g.cheer - p.wave;
  const up = still ? 0 : hop(t - p.since) * 2.5 + hop(cheer) * 5 + hop(cheer - 0.32, 0.22) * 2;
  ctx.drawImage(picture, x - (picture.width >> 1), y - picture.height + 1 - snap(up));
  if (!still) crumbs(ctx, v, x, y, t - p.since, snap);
}

/**
 * What stands beside the crates, as it looks when the lantern is there.
 * @param {object} scene From farmPainter.js, with `crateLantern`. @param {{name: string, x: number, y: number}} thing
 * @returns {?HTMLCanvasElement} null = its light doesn't get there
 */
export function byLantern(scene, { name, x, y }) {
  const { crateLantern: lantern, k } = scene;
  if (!lantern || Math.abs(x - lantern.x) > 48 * k) return null;
  return portrait({ ...scene, lamps: lantern.lamps }, name, x, y).picture;
}

/** How bright the lantern between the crates is, 0 … 1: it is lit as soon as it stands there. */
const burns = ({ garden: g, crateLantern: l }, t) =>
  l && g.harvest ? clamp((t - g.harvest - l.late - 0.3) / 0.25, 0, 1) : 0;

/** What lies in its light: the ground, below everything that stands there. */
export function drawLitGround(ctx, v, { t }, ox, oy) {
  const lit = burns(v, t);
  if (!lit) return;
  const { x, y, picture } = v.crateLantern.ground;
  ctx.globalAlpha = lit;
  ctx.drawImage(picture, x + ox, y + oy);
  ctx.globalAlpha = 1;
}

/** A crate: when the harvest begins, it comes down from somewhere, and then it fills up. */
function drawCrate(ctx, v, c, { t, snap }, ox, oy) {
  const age = t - v.garden.harvest - c.late;
  const fall = clamp(age / 0.3, 0, 1);
  if (!fall) return;
  const x = c.x + ox;
  const y = c.y + oy - snap((1 - fall * fall) * 46 * v.k + hop(age - 0.3, 0.2) * 4 + hop(t - c.last, 0.1));
  for (const { dx, up, fruit } of c.heap.slice(0, Math.ceil((c.got / c.n) * c.heap.length)))
    ctx.drawImage(fruit, x + dx - (fruit.width >> 1), y - up - (fruit.height >> 1));
  ctx.drawImage(c.picture, x - (c.picture.width >> 1), y - c.picture.height + 1);
}

/** Whatever is ripe jumps into them. */
function drawFruits(ctx, v, { t, snap }, ox, oy) {
  const { garden: g, crates, plants, fruits, k } = v;
  for (const p of plants) {
    const f = (t - leavesAt(g, p)) / FLIGHT;
    if (f < 0 || f > 1) continue;
    const { x, y } = crates[p.crate];
    const picture = fruits[p.crop][Math.floor(f * 5) % 4];
    const from = p.y - 6;
    const px = p.x + (x - p.x) * f;
    const py = from + (y - 12 - from) * f - (30 * k + Math.abs(x - p.x) * 0.16) * 4 * f * (1 - f);
    ctx.drawImage(picture, snap(px - picture.width / 2) + ox, snap(py - picture.height / 2) + oy);
  }
}

/** Everything in front of the wagon: the plants, and whatever stands between them; and the harvest. */
export function drawFront(ctx, v, now, ox, oy) {
  const turn = now.t * 0.7 + Math.sin(now.t * 0.31) * 0.6 + now.turned * 2;
  const { front, garden } = v.feast || v;
  const { crateLantern: lantern } = v;
  const crates = v.garden.harvest ? [...v.crates, ...(lantern ? [lantern] : [])].sort((a, b) => a.y - b.y) : [];
  const lit = burns(v, now.t);
  if (lit) {
    const { x, y, glow } = lantern;
    ctx.globalAlpha = lit * (0.56 + 0.06 * Math.sin(now.t * 5.1) * Math.sin(now.t * 2.3));
    ctx.drawImage(glow, x - (glow.width >> 1) + ox, y - 5 - (glow.height >> 1) + oy);
    ctx.globalAlpha = 1;
  }
  for (const p of front) {
    while (crates[0]?.y < p.y) drawCrate(ctx, v, crates.shift(), now, ox, oy);
    if (!isSeen(now, p.left + ox, (p.picture || p.sway[0]).width)) continue;
    if (p.crop) drawPlant(ctx, v, garden, p, now, ox, oy);
    else {
      const picture = p.turns ? p.turns[Math.floor((turn - Math.floor(turn)) * p.turns.length)] : p.picture;
      ctx.drawImage(picture, p.left + ox, p.top + oy);
      if (!lit || !p.lit) continue;
      ctx.globalAlpha = lit;
      ctx.drawImage(p.lit, p.left + ox, p.top + oy);
      ctx.globalAlpha = 1;
    }
  }
  for (const c of crates) drawCrate(ctx, v, c, now, ox, oy);
  if (v.garden.harvest) drawFruits(ctx, v, now, ox, oy);
}
