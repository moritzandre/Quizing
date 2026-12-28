/* ====================================================================
   FARM CROPS — what grows in the beds, and how the game makes it grow
   --------------------------------------------------------------------
   Framework-free. A round begins with seeds. Every question lets them grow,
   a right answer makes them hop, and the recap after the round is the
   harvest: whatever is ripe jumps into the crates beside the path.

   Nobody tells this file how many questions a round has. Phones don't hear
   about questions at all, and a TV may be switched on when half of the round
   is over. So a question brings the plants only a part of the way that is
   left to them, and time alone makes them grow as well, only not quite until
   they are ripe. Somebody who comes later finds them in the middle of it.

   `plantBeds` paints (see farmPainter.js), `tend` lets time go by,
   `hearInBeds` is told about the game, `drawFront` draws. How far everything
   has got is in `valley.garden`; it is handed on when the valley has to be
   painted anew.
   ==================================================================== */

import { clamp, makeCanvas, seeded } from "../scene/pixelTools.js";
import { cropPicture, fruitPicture } from "./crops.js";
import { bends } from "./farmBits.js";
import { M, inLight } from "./farmBrush.js";
import { swayed } from "./farmWind.js";
import { thingPicture } from "./things.js";

/** The last of the stages that crops.js has; 0 is a sprout. −1 = there is nothing to be seen. */
const RIPE = 4;
/** How far everything is between two games, for whoever comes in the middle of a round, and when one begins. */
export const GROWN = { home: RIPE, midway: 2.7, sown: 0.5 };
/** Which part of the way to ripe a question brings. */
const QUESTION = 0.38;
/** How far they get without questions, and how long they take for most of it (seconds). */
const ALONE = 3.2;
const PATIENCE = 70;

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

/** The same picture lying on each of its four sides. */
const turned = (picture) =>
  [0, 1, 2, 3].map((quarter) => {
    const { width: w, height: h } = picture;
    const c = makeCanvas(quarter % 2 ? h : w, quarter % 2 ? w : h);
    const ctx = c.getContext("2d");
    ctx.translate(c.width / 2, c.height / 2);
    ctx.rotate((quarter * Math.PI) / 2);
    ctx.drawImage(picture, -w / 2, -h / 2);
    return c;
  });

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

/**
 * Plant the beds.
 * @param {object} scene From farmPainter.js, with `beds` and `lamps`.
 * @yields after every few pictures
 * @returns {Generator<void, object[]>} the plants, from back to front. `sway`, `left` and `top` are what a plant takes
 *   up when it is ripe, however small it still is.
 */
export function* plantBeds(scene) {
  const { beds, k, W, margin, weather, colours } = scene;
  const rnd = seeded(97);
  const grown = new Map(); // the same plant in the same light is only painted once
  const plants = [];
  for (const { crop, apart, ...bed } of beds) {
    const end = bed.x + bed.w - apart * 0.2;
    for (let x = bed.x + apart * (0.4 + rnd() * 0.3); x < end; x += apart * (0.94 + rnd() * 0.12)) {
      const y = bed.y + Math.floor(rnd() * 2.6);
      const light = Math.round(lightAt(scene, x, y - 8 * k) * LIGHTS);
      const key = `${crop} ${light}`;
      if (!grown.has(key)) grown.set(key, yield* stagesOf(scene, crop, light));
      const stages = grown.get(key);
      const sway = stages[RIPE];
      const at = Math.round(x);
      plants.push({
        crop,
        x: at,
        y,
        left: at - (sway[0].width >> 1),
        top: y - sway[0].height + 1,
        sway,
        stages,
        phase: x * 0.045,
        late: rnd() * 0.95 - 0.6, // not all of them get up at the same time
        wave: (Math.abs(x - margin - W / 2) / W) * 0.7, // when joy reaches it
      });
    }
  }

  // the crates: whatever is left of the middle goes into the left one
  const place = crates(scene);
  scene.crates = [];
  for (const [side, [x, y]] of place.entries()) {
    const own = plants.filter((p) => (p.x < margin + W / 2 ? 0 : 1) === side);
    own.sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x));
    own.forEach((p, i) => Object.assign(p, { crate: side, turn: i / own.length }));
    const light = lightAt(scene, x, y - 6 * k);
    const picture = inLight(thingPicture("crate", weather), colours, light);
    scene.crates.push({ x, y, picture, n: own.length, got: 0, last: -9 });
    yield;
  }
  scene.fruits = {};
  for (const crop of new Set(beds.map((bed) => bed.crop))) {
    scene.fruits[crop] = turned(inLight(fruitPicture(crop), colours, scene.night ? 0.8 : 0));
    yield;
  }
  scene.soil = [M.soil + 1, M.soil + 3].map((c) => `rgb(${colours.own[c].map(Math.round).join()})`);
  scene.plants = plants;
  return plants;
}

/** Where the crates stand at harvest time: beside the path, in front of the wagon. */
const crates = ({ W, H, k, margin }) =>
  [
    [-3, 264],
    [25, 262],
  ].map(([x, y]) => [Math.round(margin + W / 2 + x * k), Math.round((y / 270) * H)]);

/* ---- growing ---- */

/**
 * The state of the beds.
 * @param {number} t When everything was sown.
 * @param {number} grown How far it was then, see GROWN.
 * @param {(x: number) => number} [outAt] When the first leaves come out of the ground at a place on the screen.
 */
export const newGarden = (t, grown, outAt = () => -Infinity) => ({
  sown: t,
  from: grown,
  grown,
  goal: grown,
  outAt,
  cheer: -9, // when somebody was right the last time
  harvest: null, // when it began
});

/** The harvest: first everything has to get ripe, then one after the other jumps, and that is how long it flies. */
const RIPEN = 0.7;
const PICKING = 2.6;
const FLIGHT = 0.75;
const leavesAt = (garden, p) => garden.harvest + RIPEN + p.turn * PICKING;

const stageOf = (garden, p) => clamp(Math.floor(garden.grown + p.late + 0.5), 0, RIPE);

/** Time goes by. @param {object} v The valley. @param {{t: number}} now @param {number} dt */
export function tend(v, { t }, dt) {
  const { garden: g, plants, margin } = v;
  const alone = g.from + Math.max(0, ALONE - g.from) * (1 - Math.exp((g.sown - t) / PATIENCE));
  const goal = g.harvest ? RIPE + 0.2 : Math.max(g.goal, alone);
  g.grown += (goal - g.grown) * (1 - Math.exp(-dt * (g.harvest ? 7 : 0.9)));
  for (const crate of v.crates) crate.got = 0;
  for (const p of plants) {
    let stage = -1;
    if (g.harvest && t > leavesAt(g, p)) {
      const landed = leavesAt(g, p) + FLIGHT;
      const crate = v.crates[p.crate];
      if (t > landed) {
        crate.got++;
        crate.last = Math.max(crate.last, landed);
      }
    } else if (t > g.outAt(p.x - margin)) stage = stageOf(g, p);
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
    const goal = g.goal + (RIPE - g.goal) * QUESTION;
    // (only a TV that has tried out its sound had its harvest in the middle of a round)
    if (g.harvest) v.garden = newGarden(t, GROWN.sown);
    v.garden.goal = goal;
  }
  if (kind === "correct") g.cheer = t;
  if (kind === "fanfare" && !g.harvest) g.harvest = t;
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

function drawPlant(ctx, v, p, now, ox, oy) {
  const { t, snap, still } = now;
  const { garden: g } = v;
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

/** How they lie in a crate, one after the other: to the right of its middle, and up. */
const HEAP = [
  [-4, 9],
  [4, 9],
  [0, 11],
  [-2, 15],
  [3, 14],
];

/** The harvest: the crates come down from somewhere, and what is ripe jumps in. */
function drawHarvest(ctx, v, { t, snap }, ox, oy) {
  const { garden: g, crates: all, plants, fruits, k } = v;
  if (!g.harvest) return;
  const age = t - g.harvest;
  for (const [side, c] of all.entries()) {
    const fall = clamp((age - side * 0.12) / 0.3, 0, 1);
    if (!fall) continue;
    const y =
      c.y + oy - snap((1 - fall * fall) * 46 * k + hop(age - side * 0.12 - 0.3, 0.2) * 4 + hop(t - c.last, 0.1));
    const x = c.x + ox;
    const some = plants.filter((p) => p.crate === side);
    for (let i = 0; i < Math.ceil((c.got / c.n) * HEAP.length); i++) {
      const [dx, up] = HEAP[i];
      const [picture] = fruits[some[i % some.length].crop];
      ctx.drawImage(picture, x + dx - (picture.width >> 1), y - up - (picture.height >> 1));
    }
    ctx.drawImage(c.picture, x - (c.picture.width >> 1), y - c.picture.height + 1);
  }
  for (const p of plants) {
    const f = (t - leavesAt(g, p)) / FLIGHT;
    if (f < 0 || f > 1) continue;
    const { x, y } = all[p.crate];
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
  for (const p of v.front) {
    if (p.crop) drawPlant(ctx, v, p, now, ox, oy);
    else {
      const picture = p.turns ? p.turns[Math.floor((turn - Math.floor(turn)) * p.turns.length)] : p.picture;
      ctx.drawImage(picture, p.left + ox, p.top + oy);
    }
  }
  drawHarvest(ctx, v, now, ox, oy);
}
