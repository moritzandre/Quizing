/* ====================================================================
   LOOSE — how small things fly off, and come down again
   --------------------------------------------------------------------
   Framework-free. A petal is held up by the air: it swings from side to
   side and turns over while it sinks. A pumpkin isn't. Whoever throws
   something (farmFx.js, farmMishaps.js) makes a list of such things and
   hands it over to `toss`, which looks after them until they are gone.
   ==================================================================== */

import { TAU, between } from "../scene/pixelTools.js";

const TURNS = [0, 1, 2, 3, 2, 1]; // a leaf turns over, and back again
const BLINKS = 0.4; // the last seconds of something that doesn't fall out of the picture
const half = (v) => Math.round(v * 2) / 2;

/**
 * Something light: petals, leaves, straw, flakes.
 * @param {HTMLCanvasElement[]} sides It, seen from all sides (sides() in flyArt.js).
 * @param {number} x
 * @param {number} y
 * @param {number} angle Where it flies to at first …
 * @param {number} speed … and how fast, in art pixels per second.
 * @param {object} [more] `fall` = how fast it sinks later on, `swing` = how far it swings, `beat` = how fast it turns
 *   over, `drag` = how soon the air stops it, `age` below 0 = it leaves later, `life` in seconds.
 */
export const light = (sides, x, y, angle, speed, more) => ({
  sides,
  x,
  y,
  vx: Math.cos(angle) * speed,
  vy: Math.sin(angle) * speed,
  fall: between(18, 34),
  swing: between(12, 26),
  beat: between(4, 7),
  drag: 2.4,
  phase: Math.random() * TAU,
  age: 0,
  life: between(1.6, 2.6),
  ...more,
});

/**
 * Something with a weight: it goes up in an arc and comes down head over heels.
 * @param {HTMLCanvasElement} picture
 * @param {number} x
 * @param {number} y
 * @param {number} vx
 * @param {number} vy
 * @param {object} [more] `g` = how heavy, `spin` = turns, `floor` = where it bounces, `lands(it, how hard)` = what
 *   happens every time it does.
 */
export const heavy = (picture, x, y, vx, vy, more) => ({
  picture,
  x,
  y,
  vx,
  vy,
  g: 330,
  turn: 0,
  spin: between(3, 7) * Math.sign(vx || 1),
  age: 0,
  life: 4,
  ...more,
});

/** A crumb of soil, as the `look` of a spark (scene/fxStage.js): the usual ones glint, and soil doesn't. */
export function crumb(ctx, { x, y, color, age, life }) {
  const size = age > life * 0.7 ? 1 : 2;
  ctx.fillStyle = color;
  ctx.fillRect(half(x), half(y), size, size);
}

/** @returns {boolean} whether it still flies */
function fly(o, dt, H, wind) {
  o.age += dt;
  if (o.age < 0) return true;
  if (o.sides) {
    const damp = Math.exp(-o.drag * dt);
    o.vx = wind + (o.vx - wind) * damp;
    o.vy = o.fall + (o.vy - o.fall) * damp;
    o.phase += (o.beat + Math.abs(o.vx + o.vy) * 0.07) * dt; // the faster, the wilder
    const way = Math.cos(o.phase);
    o.x += (o.vx + way * o.swing) * dt;
    o.y += (o.vy - way * way * o.swing * 0.5) * dt;
  } else {
    o.vy += o.g * dt;
    o.x += o.vx * dt;
    o.y += o.vy * dt;
    o.turn += o.spin * dt;
    if (o.floor && o.y > o.floor && o.vy > 0) {
      if (o.vy > 60) o.lands?.(o, o.vy);
      o.y = o.floor;
      o.vy *= -0.42;
      o.vx *= 0.6;
      o.spin *= 0.4;
      if (o.vy > -24) o.vy = o.vx = o.spin = 0;
    }
  }
  return o.age < o.life && o.y < H + 14;
}

function draw(ctx, o) {
  const left = o.life - o.age;
  if (o.age < 0 || (left < BLINKS && Math.floor(left * 18) % 2)) return;
  if (o.sides) {
    const picture = o.sides[TURNS[Math.floor(o.phase) % 6] % o.sides.length];
    ctx.drawImage(picture, half(o.x - picture.width / 2), half(o.y - picture.height / 2));
    return;
  }
  const { picture } = o;
  ctx.save();
  ctx.translate(half(o.x), half(o.y));
  ctx.rotate(Math.round(o.turn / (TAU / 16)) * (TAU / 16)); // in steps, or its pixels would swim
  ctx.drawImage(picture, -picture.width / 2, -picture.height / 2);
  ctx.restore();
}

/**
 * Lets things fly on for a moment and draws them; whatever is gone leaves the list. For an effect that lets go of
 * something while it is running: it keeps the list itself.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} dt
 * @param {number} H How high the picture is.
 * @param {object[]} things What `light` and `heavy` return.
 * @param {number} [air] How fast the air moves to the right.
 * @returns {boolean} whether any are left
 */
export function carry(ctx, dt, H, things, air = 0) {
  let n = 0;
  for (const o of things)
    if (fly(o, dt, H, air)) {
      draw(ctx, o);
      things[n++] = o;
    }
  things.length = n;
  return n > 0;
}

/**
 * Lets things fly until the last one is gone.
 * @param {import("../scene/fxStage.js").Fx} fx
 * @param {object[]} things
 * @param {(age: number) => number} [wind] How fast the air moves, by the seconds since then.
 */
export function toss(fx, things, wind = () => 0) {
  let age = 0;
  fx.add((ctx, dt) => carry(ctx, dt, fx.H, things, wind((age += dt))));
}
