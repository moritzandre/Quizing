/* ====================================================================
   FARM MISHAPS — what happens on a farm when an answer was wrong
   --------------------------------------------------------------------
   Framework-free; farmFx.js calls them. Nobody is laughed at here: it is
   the crow who loses its treasure, the cloud that has to have a good cry,
   and the scarecrow who doesn't know it either. They take turns, and they
   stay at the sides, so that the question can still be read. The crow is
   always with them, because its caw is what one hears.
   ==================================================================== */

import { TAU, between, box, clamp, oneOf, smooth, withOutline } from "../scene/pixelTools.js";
import { animal } from "./animals.js";
import { sides } from "./flyArt.js";
import { carry, crumb, heavy, light } from "./loose.js";
import { SOIL, WATER } from "./palette.js";
import { LOOT_NAMES, cloud, loot } from "./skyArt.js";
import { remember } from "./stencil.js";
import { strawman } from "./strawman.js";

const many = (n, make) => Array.from({ length: n }, (_, i) => make(i));
const half = (v) => Math.round(v * 2) / 2;
/** Shoots over a little at the end, 0 … 1. */
const spring = (f) => 1 + 2.2 * (clamp(f, 0, 1) - 1) ** 3 + 1.2 * (clamp(f, 0, 1) - 1) ** 2;

/** Where the sky begins: on a phone below the card with the player's own name and score, which has to stay readable. */
function skyline(fx) {
  const own = fx.W < 240 && fx.find("[data-entity]");
  return own ? own.y + own.h / 2 + 15 : 0;
}

/** A picture with its feet at x/y; `left` = it looks to the other side. */
function stand(ctx, picture, x, y, left = false) {
  if (!left) return ctx.drawImage(picture, half(x - picture.width / 2), half(y - picture.height));
  ctx.save();
  ctx.translate(half(x), half(y));
  ctx.scale(-1, 1);
  ctx.drawImage(picture, -picture.width / 2, -picture.height);
  ctx.restore();
}

/* ---- the crow ---- */

const once = remember();
const MOONLIT = "#8798d0";
/** At night a black bird needs the moon behind it, or nobody would see it. */
function crow(pose, i = 0) {
  if (!document.documentElement.classList.contains("dark")) return animal("crow", pose, i);
  return once(`${pose} ${i}`, () => withOutline(animal("crow", pose, i), MOONLIT));
}
const WINGS = [0, 1, 2, 1];
/** `t` = how far it is with its wing beat, in seconds. */
const crowFlies = (ctx, t, x, y, left) => stand(ctx, crow("fly", WINGS[Math.floor(t * 13) % 4]), x, y, left);

const feathers = (x, y, n) =>
  many(n, () => light(sides("feather"), x, y, Math.random() * TAU, between(30, 80), { fall: 26, swing: 34, beat: 3, life: between(1.5, 2.2) })); // prettier-ignore

/* ---- the crow has something heavy with it ---- */

const LOSES = { arrives: 0.5, slips: 0.62, turns: 0.95, gone: 1.9 }; // seconds

function losing(fx, pace) {
  const { W, H } = fx;
  const side = oneOf([-1, 1]);
  const rim = W / 2 + side * (W / 2 + 16);
  const there = W / 2 + side * W * (W < 240 ? 0.31 : 0.4);
  const top = skyline(fx);
  const [high, low] = [top + (H - top) * 0.1, top + (H - top) * 0.27];
  const treasure = loot(oneOf(LOOT_NAMES));
  const things = [];
  let t = 0;
  let has = true;
  const dust = (o, hard) => {
    for (let i = 0; i < hard / 32; i++)
      fx.spark(o.x + between(-5, 5), H - 5, -Math.PI * between(0.04, 0.96), between(0.12, 0.42) * hard, SOIL.slice(0, 3), { look: crumb, g: 260, life: between(0.3, 0.65) }); // prettier-ignore
  };
  fx.add((ctx, dt) => {
    dt *= pace();
    t += dt;
    // it comes in from the side and is pulled down more and more; without the thing it shoots up
    const f = spring(t / LOSES.arrives);
    const freed = Math.max(0, t - LOSES.slips);
    const away = Math.max(0, t - LOSES.turns);
    const x = rim + (there - rim) * f + side * (30 * away + 260 * away * away);
    const y = high + (low - high) * smooth(0, LOSES.slips, t) - 34 * (1 - Math.exp(-7 * freed)) - 30 * away + Math.sin(t * 17) * 1.5; // prettier-ignore
    if (has && freed) {
      has = false;
      things.push(heavy(treasure, x, y + 7, side * -18, 20, { g: 760, spin: side * -4, floor: H - 8, life: 2.2, lands: dust })); // prettier-ignore
      things.push(...feathers(x, y - 6, 2));
    }
    if (has) ctx.drawImage(treasure, half(x - treasure.width / 2 - side * 2 + Math.sin(t * 11) * 1.5), half(y - 2));
    if (t < LOSES.gone) crowFlies(ctx, has ? t * 1.5 : t, x, y, side > 0 === !away);
    return carry(ctx, dt, H, things) || t < LOSES.gone;
  });
}

/* ---- the cloud has a good cry ---- */

const CRY = { arrives: 0.45, cries: 0.6, dry: 1.95, shaken: 2.35, gone: 3.1 }; // seconds

function crying(fx, pace) {
  const { W, H } = fx;
  const side = oneOf([-1, 1]);
  const x0 = W / 2 + side * W * (W < 240 ? 0.24 : 0.385);
  const y0 = Math.max(skyline(fx) + 38, H * 0.2);
  const drops = [];
  let t = 0;
  let due = 0;
  const drop = (x, y, vx, vy) => drops.push({ x, y, vx, vy, tone: oneOf([0, 1, 1, 2]) });
  fx.add((ctx, dt) => {
    dt *= pace();
    t += dt;
    const shakes = t > CRY.dry && t < CRY.shaken;
    const glad = t >= CRY.shaken;
    const f = spring(t / CRY.arrives);
    const x = x0 + side * (1 - f) * W * 0.34 + (shakes ? Math.sin(t * 62) * 3 : Math.sin(t * 2.2) * 1.5);
    const y = y0 + Math.sin(t * 3.4) * 1.5 - smooth(CRY.shaken + 0.1, CRY.gone, t) ** 1.6 * (y0 + 50);

    // it pours, and at the end it shakes off the rest like a dog
    due += dt * (t > CRY.cries && t < CRY.dry ? 230 : shakes ? 150 : 0);
    for (; due > 1; due--)
      if (shakes) drop(x + between(-26, 26), y + between(-24, 4), between(-150, 150), between(-100, 20));
      else drop(x + between(-25, 25), y + 6, side * -9, between(140, 200));
    let n = 0;
    for (const d of drops) {
      d.vy += 300 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      if (d.y > H - 2) {
        // it bursts on the ground
        if (d.tone) fx.spark(d.x, H - 3, -Math.PI * between(0.15, 0.85), between(25, 60), WATER.slice(0, 2), { star: false, g: 260, life: between(0.12, 0.28) }); // prettier-ignore
        continue;
      }
      drops[n++] = d;
      box(ctx, d.x, d.y, 1, clamp(d.vy / 45, 1, 6), WATER[d.tone]);
    }
    drops.length = n;

    // the crow is caught by it and turns back, dripping
    if (t < 1.7) {
      const out = smooth(0.62, 0.8, t);
      const cx = x0 + side * (1 - smooth(0, 0.7, t)) * W * 0.26 + side * W * 0.34 * smooth(0.8, 1.6, t);
      const cy = y0 + 44 + Math.sin(t * 7) * 3 + out * 5 - smooth(0.9, 1.6, t) * 18;
      crowFlies(ctx, t * 1.2, cx, cy, side > 0 === out < 0.5);
    }
    const picture = cloud(glad ? "smiles" : t > CRY.cries ? "squeezes" : "sulks");
    const pop = glad ? 1 + 0.14 * Math.exp(-9 * (t - CRY.shaken)) * Math.cos(22 * (t - CRY.shaken)) : 1;
    const [w, h] = [picture.width * pop, picture.height * (2 - pop)];
    ctx.drawImage(picture, half(x - w / 2), half(y - h / 2 - 8), w, h);
    return t < CRY.gone || n > 0;
  });
}

/* ---- the scarecrow doesn't know it either ---- */

const SHRUG = { up: 0.3, shrugs: 0.6, still: 1.65, sinks: 2, gone: 2.35 }; // seconds
const NOD = 0.27; // how long he keeps his head on one side

function shrugging(fx, pace) {
  const { W, H } = fx;
  // (on a wide screen the scarecrow of the valley stands on the left, and nobody needs two of them side by side)
  const side = W < 240 ? oneOf([-1, 1]) : 1;
  const x = W / 2 + side * W * (W < 240 ? 0.3 : 0.395);
  const things = many(
    12,
    () =>
    light(sides("straw"), x + between(-20, 20), H - 4, -Math.PI * between(0.15, 0.85), between(110, 240), { fall: 60, beat: 9, life: between(0.9, 1.5) }), // prettier-ignore
  );
  let t = 0;
  fx.add((ctx, dt) => {
    dt *= pace();
    t += dt;
    const nod = Math.floor((t - SHRUG.shrugs) / NOD);
    const shrugs = t > SHRUG.shrugs && t < SHRUG.still;
    const { picture, hat } = strawman(shrugs ? (nod % 2 ? "left" : "right") : t < SHRUG.shrugs ? "hangs" : "winks");
    const up = spring(t / SHRUG.up) - smooth(SHRUG.sinks, SHRUG.gone, t) ** 2;
    // with every shrug he goes up a little
    const hop = shrugs ? 3 * Math.sin(clamp((((t - SHRUG.shrugs) / NOD) % 1) * 1.8, 0, 1) * Math.PI) : 0;
    const [left, top] = [half(x - picture.width / 2), half(H - 58 * up - hop)];
    const flies = carry(ctx, dt, H, things);
    ctx.drawImage(picture, left, top);

    // the crow sits on his hat: it is he who has to hold still
    const [cx, cy] = [left + hat.x, top + hat.y];
    if (t > SHRUG.still + 0.1) {
      const away = t - SHRUG.still - 0.1;
      crowFlies(ctx, t, cx + side * 220 * away * away, cy - 95 * away, side < 0);
    } else if (shrugs) crowFlies(ctx, t, x, H - 62 - Math.abs(Math.sin((t - SHRUG.shrugs) * 11)) * 5, side > 0);
    else stand(ctx, crow(t < SHRUG.shrugs && Math.floor(t * 9) % 3 ? "caw" : "stand"), cx, cy, side > 0);
    return flies || t < SHRUG.gone;
  });
}

const MISHAPS = [crying, losing, shrugging];
let turn = Math.floor(Math.random() * MISHAPS.length);

/**
 * The next one of them.
 * @param {import("../scene/fxStage.js").Fx} fx
 * @param {() => number} pace How fast time passes: more than 1 when something else wants the stage.
 */
export function mishap(fx, pace) {
  fx.wake();
  MISHAPS[turn++ % MISHAPS.length](fx, pace);
}

/* ---- points that are taken away again ---- */

const PECKS = [0.72, 0.98, 1.24]; // seconds
const robbed = new Set(); // where a crow is right now: one for each score is enough

/**
 * A crow comes down on somebody's score, picks a few seeds out of it and is off again.
 * @param {import("../scene/fxStage.js").Fx} fx
 * @param {string} selector Where the score is.
 */
export function robbery(fx, selector) {
  const first = fx.find(selector);
  if (!first || robbed.has(selector)) return;
  robbed.add(selector);
  const side = first.x < fx.W / 2 ? -1 : 1; // it comes from the nearer edge
  const seeds = [];
  let t = 0;
  let done = 0;
  let at = first;
  fx.add((ctx, dt) => {
    t += dt;
    at = fx.find(selector) || at; // (the scores change places)
    const seat = { x: at.x + side * Math.min(at.w * 0.3, 22), y: Math.max(at.y - at.h / 2 + 1, 13) }; // (never above the screen)
    if (t < 0.55) {
      const far = 1 - smooth(0, 0.55, t);
      crowFlies(ctx, t, seat.x + side * far * 90, seat.y - Math.sin((far * Math.PI) / 2) * 52, side > 0);
    } else if (t < 1.5) {
      const now = PECKS.findIndex((p) => t > p && t < p + 0.13);
      if (now >= done) {
        done = now + 1;
        seeds.push(...many(3, (i) => heavy(sides("seed")[i], seat.x - side * 9, seat.y - 1, between(-40, 40), -between(60, 110), { life: 0.9 }))); // prettier-ignore
      }
      stand(ctx, crow(now >= 0 ? "peck" : t < 0.65 ? "hop" : "stand"), seat.x, seat.y, side > 0);
    } else if (t < 2.6) {
      const away = t - 1.5;
      const [x, y] = [seat.x + side * (30 * away + 190 * away * away), seat.y - 70 * away];
      crowFlies(ctx, t, x, y, side < 0);
      ctx.drawImage(sides("seed")[1], half(x + side * 10), half(y - 7)); // the last one in its beak
    }
    if (carry(ctx, dt, fx.H, seeds) || t < 2.6) return true;
    robbed.delete(selector);
    return false;
  });
}
