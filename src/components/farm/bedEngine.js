/* ====================================================================
   BED ENGINE — what happens in the long bed when a round begins
   --------------------------------------------------------------------
   Framework-free. Somebody of the farm comes over from the last plot to this
   one, and there the plant of the round shoots up: a fright, a closer look,
   and then everyday life goes on, with a bee that comes by. By night a
   lantern is lit first.

   What stands still is painted once (bedPainter.js). Where everybody is
   depends on nothing but the seconds since the start, so every moment can be
   shown by itself.
   ==================================================================== */

import { box, clamp, makeCanvas, seeded, smooth } from "../scene/pixelTools.js";
import { animal, POSES } from "./animals.js";
import { paintBeds } from "./bedPainter.js";
import { cropOfRound, FRONT } from "./bedPlan.js";
import { crop } from "./crops.js";
import { BARN, SOIL, STRAW, TRIM, WET_SOIL, WOOD } from "./palette.js";
import * as art from "./plotArt.js";
import { EDGE } from "./plotPlan.js";
import { remember } from "./stencil.js";

/** When what happens, in seconds: the plant that opens the round has its show above the bed first. */
const LIGHT = 1.6;
const LEAVE = 1.8;
const GROW = 3;
/** When each stage of the plant is reached after that. The last one is for crops that stay low: they get a giant one. */
const STAGES = [0, 0.17, 0.36, 0.6, 0.86, 1.3];
const LOW = 17;
/** When everything has calmed down. */
const SETTLED = GROW + 2.1;
/** A good moment for a picture that doesn't move. */
export const STILL = SETTLED + 2.2;

/**
 * Who comes along. `speed` in art pixels per second, and with every picture of their `gait` they get `stride` pixels
 * farther (so no foot slides); `wow` = what they do when the plant shoots up, `acts` = and for the rest of the day.
 */
const WALKERS = [
  {
    kind: "hen",
    child: "chick",
    gait: "walk",
    stride: 1,
    speed: 20,
    wow: "flap",
    acts: ["peck", "look", "stand", "scratch", "peck", "stand"],
  },
  { kind: "dog", gait: "run", stride: 4, speed: 38, wow: "bark", acts: ["wag", "sit", "sit", "stand", "wag"] },
  {
    kind: "duck",
    gait: "waddle",
    stride: 1,
    speed: 18,
    wow: "flap",
    acts: ["stand", "flap", "stand", "look", "stand"],
  },
  { kind: "cat", gait: "walk", stride: 1, speed: 22, wow: "stretch", acts: ["sit", "wash", "sit", "sit", "wash"] },
];
/** Pictures per second of what they do on the spot; everything else is a single picture. */
const RATE = { flap: 12, bark: 8, peck: 5, scratch: 6, wag: 8, wash: 5 };
/** Where they go, one step to the side after the other, and how long that takes with a break. */
const STROLL = [0, 0, -5, -5, -2, -8, -3, 0];
const BEAT = 1.7;

const once = remember();

/** A tall plant stands deeper in the soil. */
function rooted(picture, most) {
  if (picture.height <= most) return picture;
  const canvas = makeCanvas(picture.width, most);
  canvas.getContext("2d").drawImage(picture, 0, 0);
  return canvas;
}

/**
 * @param {object} quiz
 * @param {ReturnType<import("./bedPlan.js").planBed>} quiz.plan
 * @param {number} quiz.current The round that begins (0-based).
 * @param {boolean} quiz.night
 * @param {string} quiz.season
 * @returns {(ctx: CanvasRenderingContext2D, t: number) => void} Draws the bed as it is after t seconds.
 */
export function createBed({ plan, current, night, season }) {
  const { places, build, ends, W, H } = plan;
  const { tallest } = build;
  const here = places[current];
  const quiz = { plan, current, season };

  /* ---- light ---- */

  const lamp = { x: here.left + here.width - 1, y: here.bed.y + here.bed.h - FRONT - 1 };
  // it hangs at the side, but what it is there for is the plant
  const light = { x: here.x + 4, y: lamp.y - 3, r: 62 };
  const near = (x, y) => 1.25 - Math.hypot(x - light.x, y - light.y) / light.r;
  /** What stands still, and what it looks like next to the lantern: the rows in front of this one, or all the rest. */
  const still = (front) => {
    const canvas = makeCanvas(W, H);
    paintBeds(canvas.getContext("2d"), quiz, night, front);
    return [canvas, night && art.inLight(W, H, [light], (ctx, dark) => paintBeds(ctx, quiz, dark, front))];
  };
  const ground = still(false);
  const before = here.bed !== places.at(-1).bed && still(true);
  /** How bright the lantern is: it takes two attempts to light it, and after that it flickers a little. */
  const brightness = (t) => {
    if (!night || t < LIGHT) return 0;
    if (t < LIGHT + 0.2) return t < LIGHT + 0.1 ? 0.75 : 0.2;
    return 0.94 + Math.sin(t * 7.3) * Math.sin(t * 2.9) * 0.06;
  };
  /** Something that moves, and what it looks like next to the lantern. */
  const both = (key, make) =>
    once(`${key} ${night}`, () => {
      const picture = make(night);
      const { width, height } = picture;
      return [picture, night && art.inLight(width, height, null, (ctx, dark) => ctx.drawImage(make(dark), 0, 0))];
    });
  function show(ctx, [picture, warm], x, y, lightness, t) {
    ctx.drawImage(picture, x, y);
    if (!warm) return;
    ctx.globalAlpha = (Math.round(clamp(lightness, 0, 1) * 5) / 5) * brightness(t);
    ctx.drawImage(warm, x, y);
    ctx.globalAlpha = 1;
  }
  const shade = art.toned(WET_SOIL[3], night);

  /* ---- the plant ---- */

  const key = cropOfRound(current);
  const snow = season === "winter";
  const growing = (many, most) =>
    Array.from({ length: many }, (_, i) =>
      both(`${key} ${i} ${snow} ${most}`, (dark) => rooted(crop(key, i, { night: dark, snow }), most)),
    );
  const own = growing(5, tallest);
  const giant = own[4][0].height < LOW;
  if (giant) own.push(both(`${key} giant ${snow} ${tallest}`, (dark) => art.giant(key, { night: dark, snow, most: tallest }))); // prettier-ignore
  const ripe = GROW + STAGES[own.length - 1];
  const grown = own.at(-1)[0];
  const plants = [{ x: here.x, y: here.foot, late: 0, stages: own }];
  // where there is room for it, it brings two smaller ones of its kind along, which stand behind it
  if (here.roomy && grown.width < here.width - 4) {
    const stages = growing(4, tallest - 7);
    const aside = giant ? here.width / 2 - 4 : Math.min(here.width / 2 - 5, grown.width * 0.62);
    const y = here.foot - build.depth;
    for (const side of [-1, 1])
      plants.unshift({ x: here.x + Math.round(side * aside), y, late: 0.2 + side * 0.07, stages });
  }
  const random = seeded(current * 7 + 5);
  const crumbs = Array.from({ length: 18 }, (_, i) => ({
    at: i < 11 ? GROW : ripe,
    vx: (random() - 0.5) * 40,
    vy: -28 - random() * 38,
    tone: art.toned(["#c9965f", SOIL[0], SOIL[1]][i % 3], night),
  }));

  function drawPlant(ctx, { x, y, late, stages }, t) {
    const since = t - GROW - late;
    if (since < 0) {
      // the soil stirs before there is anything to be seen
      if (since > -0.6 && Math.floor(t * 16) % 2) box(ctx, x - 2, y - 1, 4, 1, art.toned(SOIL[0], night));
      return;
    }
    const last = stages.length - 1;
    const stage = Math.min(
      last,
      STAGES.findLastIndex((from) => since >= from),
    );
    const age = since - STAGES[stage];
    const spring = Math.exp(-age * 6.2) * Math.cos(age * 20) * (stage > 3 ? 0.32 : 0.24);
    // every few seconds it can't keep still
    const whole = since - STAGES[last];
    const jump = whole > 2.6 ? ((whole - 2.6) % 5.4) / 0.6 : 9;
    const hop = jump < 1 ? Math.sin(jump * Math.PI) * 3 : 0;
    const landing = jump >= 1 && jump < 1.5 ? Math.sin((jump - 1) * Math.PI * 2) * 0.13 : 0;
    const tall = 1 - spring - landing;
    const wind = t - x * 0.03;
    const lean = (Math.sin(wind * 1.9) * 0.05 + Math.sin(wind * 0.7 + 1) * 0.05) * smooth(0.2, 1.2, whole);
    const { width: w, height: h } = stages[stage][0];
    ctx.globalAlpha = 0.45;
    box(ctx, x - w * 0.36 + 1 + hop * 0.5, y - 1, w * 0.8 - hop, 2, shade);
    ctx.globalAlpha = 1;
    ctx.save();
    ctx.transform(1 / tall ** 0.7, 0, -lean, tall, x, y - hop);
    show(ctx, stages[stage], -Math.floor(w / 2), -h, 1, t);
    ctx.restore();
  }
  function drawCrumbs(ctx, t) {
    for (const { at, vx, vy, tone } of crumbs) {
      const s = t - at;
      if (s < 0 || s > 0.8) continue;
      const y = here.foot - 2 + vy * s + 85 * s * s;
      if (y < here.foot + 3) box(ctx, here.x + vx * s, y, 1, 1, tone);
    }
  }

  /* ---- whoever comes along ---- */

  const who = WALKERS[current % WALKERS.length];
  const road = here.bed.y + here.bed.h + build.road;
  const goal = here.x - Math.max(10, Math.round(here.width * 0.42));
  // nobody is to be cut off at the edge of the picture: where there is no room beside the first plot of a row, everything
  // happens on the other side of the plant
  const edge = who.child ? 16 : 12;
  const mirrored = goal - 3 < edge;
  // otherwise that plot is reached from the edge of the turf
  const first = here.left === here.bed.x + EDGE.side;
  const start = mirrored ? here.x - 36 : first ? here.bed.x - ends + 6 : places[current - 1].x - 10;
  const legs = (goal - start) / who.speed;

  /** Where they are and what they do: {x, up, dir, pose, i, moving}. */
  function doing(t) {
    const now = beside(t);
    return mirrored ? { ...now, x: 2 * here.x - now.x, dir: -now.dir } : now;
  }
  /** The same as if there was always room on the left. */
  function beside(t) {
    const s = t - LEAVE;
    const idle = (pose, x = goal, since = 0) => ({
      x,
      up: 0,
      dir: 1,
      pose,
      i: since * (RATE[pose] ?? 0),
      moving: false,
    });
    const walk = (from, dir, since) => {
      const way = since * who.speed;
      return { x: from + dir * way, up: 0, dir, pose: who.gait, i: way / who.stride, moving: true };
    };
    if (s < 0) return idle(Math.floor(t / 0.7) % 2 ? "look" : "stand", start);
    if (s < legs) return walk(start, 1, s);
    // the first fright takes them a step back, and there is another one if it gets even bigger
    const first = t - GROW - 0.08;
    if (first < 0) return idle("look");
    const again = giant ? t - ripe - 0.05 : -1;
    const wow = again < 0 ? first : again;
    if (wow < 0.7) {
      const f = Math.min(1, wow / 0.45);
      return { ...idle(who.wow, goal - 3 * smooth(0, 1, first / 0.45), wow), up: Math.sin(f * Math.PI) * 6 };
    }
    if (t < SETTLED) return idle("look", goal - 3);
    const beat = Math.floor((t - SETTLED) / BEAT);
    const at = (t - SETTLED) % BEAT;
    const [from, to] = [beat ? STROLL[beat % 8] : -3, STROLL[(beat + 1) % 8]].map((off) =>
      mirrored ? goal + off : Math.max(edge, goal + off),
    );
    const needs = Math.abs(to - from) / who.speed;
    if (at < needs) return walk(from, Math.sign(to - from), at);
    const pose = who.acts[(beat * 7 + current) % who.acts.length];
    return idle(pose === "stand" && at % 1.3 > 1.15 ? "blink" : pose, to, at - needs);
  }

  function drawSomebody(ctx, kind, { x, up, dir, pose, i }, t) {
    // a cat doesn't stand about, it sits
    const name = [pose, "stand", "sit"].find((able) => POSES[kind][able]);
    const frame = Math.floor(i) % POSES[kind][name];
    const picture = both(`${kind} ${name} ${frame}`, (dark) => animal(kind, name, frame, { night: dark }));
    const { width: w, height: h } = picture[0];
    const y = road - h - up;
    ctx.globalAlpha = 0.35;
    box(ctx, x - w * 0.34 + up * 0.3, road - 1, w * 0.74 - up * 0.6, 1, shade);
    ctx.globalAlpha = 1;
    ctx.save();
    ctx.translate(Math.round(x * 2) / 2, Math.round(y * 2) / 2);
    ctx.scale(dir, 1);
    show(ctx, picture, -Math.floor(w / 2), 0, near(x, y), t);
    ctx.restore();
  }
  /** A child does what its mother has done a moment ago. */
  function drawChild(ctx, t) {
    const { x, up, dir, moving } = doing(t - 0.45);
    const calm = Math.floor(t * 1.4) % 3 ? "stand" : "peck";
    const hop = moving || up > 0;
    const behind = mirrored ? x + 10 : x - 10;
    drawSomebody(ctx, who.child, { x: behind, up, dir, pose: hop ? "hop" : calm, i: hop ? t * 9 : 0 }, t);
  }

  /* ---- somebody who has no business here ---- */

  // where nothing has come up yet, he can
  const burrow = places[current + 4 + (current % Math.max(1, places.length - current - 4))];
  const VISIT = [["rise", 0, 0.12], ["rise", 1, 0.24], ["rise", 2, 0.4], ["look", 0, 1.1], ["look", 1, 1.8], ["look", 0, 2.3], ["duck", 0, 2.5], ["rise", 1, 2.62], ["rise", 0, 2.75]]; // prettier-ignore
  function drawMole(ctx, t) {
    const s = (t - SETTLED - 3) % 12;
    const step = burrow && t > SETTLED + 3 && VISIT.find(([, , until]) => s < until);
    if (!step) return;
    const [pose, i] = step;
    const picture = both(`mole ${pose} ${i}`, (dark) => animal("mole", pose, i, { night: dark }));
    const { width: w, height: h } = picture[0];
    const x = burrow.x - Math.floor(w / 2) - (burrow.roomy ? 6 : 0);
    show(ctx, picture, x, burrow.foot + 1 - h, near(burrow.x, burrow.foot), t);
  }

  /* ---- a visitor ---- */

  function drawVisitor(ctx, t) {
    const s = t - GROW - 1.6;
    if (s < 0) return;
    const top = here.foot - grown.height - 1;
    const far = 1 - smooth(0, 1.7, s);
    // once in a while it sits down
    const round = s % 7;
    const busy = 1 - smooth(3.4, 4, round) * (1 - smooth(5.4, 6, round));
    const x = here.x + 1 + far * 44 + (Math.sin(t * 1.3) * (6 + here.width * 0.1) + Math.sin(t * 3.1) * 1.6) * busy;
    // (a tall plant leaves it hardly any air above)
    const y = top - far * 16 + (Math.sin(t * 2.2 + 1) * 3 + Math.max(-2, 6 - top)) * busy;
    if (night) {
      // after dark it is a firefly
      const on = 0.5 + Math.sin(t * 2.6) * 0.5;
      ctx.globalAlpha = 0.3 * on;
      box(ctx, x - 1, y, 3, 1, STRAW[1]);
      box(ctx, x, y - 1, 1, 3, STRAW[1]);
      ctx.globalAlpha = 0.35 + 0.65 * on;
      box(ctx, x, y, 1, 1, "#fdffc4");
      ctx.globalAlpha = 1;
      return;
    }
    const picture = animal("bee", "fly", busy > 0.05 ? Math.floor(t * 22) : 0);
    ctx.save();
    ctx.translate(Math.round(x * 2) / 2, Math.round(y * 2) / 2);
    if (far > 0 || Math.cos(t * 1.3) < 0) ctx.scale(-1, 1);
    ctx.drawImage(picture, -Math.floor(picture.width / 2), -Math.floor(picture.height / 2));
    ctx.restore();
  }

  /* ---- where the quiz ends ---- */

  const last = places.at(-1).bed;
  const pole = { x: last.x + last.w + 3, y: last.y + last.h - 2, h: last.h + 3 };
  const cloth = [...BARN, TRIM].map((hex) => art.toned(hex, night));
  const wood = WOOD.map((hex) => art.toned(hex, night));
  function drawPennant(ctx, t) {
    if (ends < 12) return;
    const { x, y, h } = pole;
    box(ctx, x - 1, y - h, 4, h, wood[4]);
    box(ctx, x, y - h + 1, 1, h - 1, wood[0]);
    box(ctx, x + 1, y - h + 1, 1, h - 1, wood[2]);
    for (let i = 0; i < 8; i++) {
      const wave = Math.sin(t * 5 - i * 0.75) * Math.min(1.4, i * 0.3);
      const tall = 8 - i * 0.75;
      const from = y - h + 2 + i * 0.36 + wave;
      box(ctx, x + 3 + i, from - 1, 1, tall + 2, cloth[3]);
      box(ctx, x + 3 + i, from, 1, tall, cloth[i === 3 || i === 4 ? 4 : wave > 0.3 ? 2 : wave < -0.4 ? 0 : 1]);
    }
  }

  /* ---- everything together ---- */

  const lantern = night && art.lantern(true);
  return (ctx, t) => {
    show(ctx, ground, 0, 0, 1, t);
    drawPennant(ctx, t);
    for (const plant of plants) drawPlant(ctx, plant, t);
    if (night) {
      const [x, y] = [lamp.x - 3, lamp.y - lantern.height + 2];
      ctx.drawImage(lantern, x, y);
      if (brightness(t) < 0.5) box(ctx, x + 2, y + 5, 3, 3, wood[3]);
    }
    drawCrumbs(ctx, t);
    if (!snow) drawVisitor(ctx, t);
    if (who.child) drawChild(ctx, t);
    drawSomebody(ctx, who.kind, doing(t), t);
    if (before) show(ctx, before, 0, 0, 1, t);
    drawMole(ctx, t);
  };
}
