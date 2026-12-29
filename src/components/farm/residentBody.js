/* ====================================================================
   RESIDENT BODY — somebody who lives here, and what they are doing
   --------------------------------------------------------------------
   Framework-free. What an animal does is told like a story, by a generator
   that hands out one act after the other: "peck for two seconds", "go over
   there", "sit". This file carries the acts out and knows nothing of
   reasons; those are in residentHabits.js, residentStories.js and
   residentCues.js.

   Something may come in between: a buzzer, a gust of wind. That is an
   `aside`. It plays on top of whatever somebody was doing, which goes on
   afterwards from where it was. And whoever is in the air comes down again
   by falling, whatever happens in the meantime: so nobody ever jumps from
   one picture to a completely different one.
   ==================================================================== */

import { clamp } from "../scene/pixelTools.js";
import { PACE, POSES, animal } from "./animals.js";
import { bit } from "./residentArt.js";
import { STEEP } from "./residentPlaces.js";

/** How much room feet need to both sides, and how tall somebody is. */
export const SIZE = {
  hen: [5, 14],
  rooster: [5, 17],
  chick: [3, 7],
  duck: [5, 13],
  dog: [8, 14],
  cat: [7, 14],
  pig: [8, 15],
  cow: [12, 20],
  sheep: [9, 16],
  sheepInFleece: [9, 16],
  cowAfar: [8, 14],
  sheepAfar: [6, 13],
  sheepInWool: [6, 13],
  crow: [5, 10],
  owl: [5, 14],
  mole: [7, 9],
  sparrow: [3, 6],
  mouse: [4, 7],
  worm: [4, 7],
  frog: [5, 8],
  bat: [6, 6],
  bee: [3, 5],
  butterfly: [3, 7],
};

/** How fast somebody gets on, in pixels per second. */
export const SPEED = {
  hen: { walk: 11, run: 46 },
  rooster: { walk: 10 },
  chick: { hop: 17 },
  duck: { waddle: 9, swim: 6 },
  dog: { walk: 21, run: 74 },
  cat: { walk: 15 },
  pig: { walk: 9 },
  cow: { walk: 8 },
  sheep: { walk: 9 },
  sheepInFleece: { walk: 8 },
  cowAfar: { walk: 6 },
  sheepAfar: { walk: 7 },
  sheepInWool: { walk: 6 },
  mouse: { run: 40 },
};
/** Gaits without a stride of their own: so many pictures per second. */
const BEAT = { swim: 1.6, hop: 7 };

const GRAVITY = 260; // art pixels per second²

/* ---- acts ---- */

/**
 * Do something for a while.
 * @param {string} pose One of POSES.
 * @param {number} secs
 * @param {number} [rate] Pictures per second.
 * @param {object} [more] `first`: the picture it begins with; `hold`: it ends with the last picture and doesn't start
 *   again; `hop`: jump again and again, that fast; `air`: the pose while jumping; `dir`: turn that way first;
 *   `each(me, t, dt)`: what else changes meanwhile (`me` is whoever does it: after a change of season that may be
 *   somebody else than the one it was made for); `until()`: it is over as soon as that is true.
 */
export const be = (pose, secs, rate = 0, more) => ({ pose, secs, rate, ...more });

/**
 * Go somewhere.
 * @param {Array<[number, number]>} way Places one after the other.
 * @param {string} gait One of POSES that moves on.
 * @param {number} [pace] Compared with the usual speed.
 */
export const go = (way, gait, pace = 1) => ({ way, gait, pace, leg: 0 });

/**
 * Fly to a place in an arc.
 * @param {number} x
 * @param {number} y
 * @param {number} secs
 * @param {number} [arc] How high above the straight line.
 * @param {object} [more] `pose` and `rate` of the wings; `glide`: from which part of the way on they are held still;
 *   `even`: at the same speed from beginning to end; `flutter`: up and down on the way, by so many pixels.
 */
export const fly = (x, y, secs, arc = 12, more) => ({ to: [x, y], secs, arc, pose: "fly", rate: 9, ...more });
/** How long somebody is in the air until that place, at so many pixels per second. */
export const flight = (me, x, y, speed, least = 0.6, most = 5) =>
  clamp(Math.hypot(x - me.x, y - me.y) / speed, least, most);

/* ---- somebody ---- */

/**
 * @param {string} kind A key of POSES.
 * @param {object} who
 * @param {number} who.x
 * @param {number} who.y Where the feet are.
 * @param {number} [who.dir] 1 = looks to the right, −1 = to the left.
 * @param {number} [who.coat]
 * @param {boolean} [who.night]
 * @param {(me: object) => Generator} [who.habit] What they do all day; it is asked again whenever a story is over.
 * @param {string} [who.layer] Where they are drawn: "back", "yard" or "air", see residents.js.
 * @param {number} [who.depth] Who is drawn first, if that isn't up to y.
 * @param {object} [who.perch] What they sit on, one of the perches in residentPlaces.js; `seat` is where they sat last.
 * @param {object} [who.places] Where they may be, see createPlaces() there.
 * @param {{x: number, y: number}} [who.turf] The patch of meadow they stay on.
 * @param {number[]} [who.frame] One can only see what is in there: [x, y, width, height], for somebody in a doorway.
 */
export function createBody(kind, { x, y, dir = 1, coat = 0, night = false, habit = null, depth = null, ...more }) {
  const [half, high] = SIZE[kind];
  return {
    kind,
    x,
    y,
    dir,
    half,
    high,
    depth,
    layer: "yard",
    looks: { night, coat },
    lit: { night: false, coat },
    glow: 0, // how much lamplight there is where they are
    pose: Object.keys(POSES[kind])[0],
    i: 0,
    lift: 0, // how high above the ground …
    up: 0, // … and how fast they are rising
    alpha: 1,
    spin: 0, // quarter turns, for somebody who is rolling
    gone: 0, // pixels walked, so that no foot slides
    prop: null, // what they hold: {name, i, dx, dy}, see residentArt.js
    act: null,
    t: 0,
    script: null,
    habit,
    story: false, // are they in one at the moment?
    bound: null, // where that will take them, if others have to know it before they set out
    away: false, // not there yet, or not any more
    over: false, // they won't be needed again
    aside: null,
    soon: null, // the next aside, until its time has come
    held: false, // somebody has got hold of them: nothing can come in between
    blown: -9, // when a gust has got to them the last time
    ...more,
  };
}

/** Take part in something; when that is over, the habit begins again. `bound`: where to, see createBody(). */
export function cast(me, script, story = true, bound = null) {
  me.script = script;
  me.act = null;
  me.story = story;
  me.bound = bound;
}

/**
 * Something comes in between.
 * @param {object} me
 * @param {number} delay Seconds until then; what is going on goes on until then.
 * @param {...object} acts One after the other.
 */
export function interrupt(me, delay, ...acts) {
  if (!me.away && !me.held) me.soon = { acts, n: 0, t: -delay, late: 0 };
}

/** Is somebody on their way at the moment? */
export const isMoving = (me) => !!(me.act && (me.act.way || me.act.to) && !me.aside);

/** Is somebody free for a story? */
export const isFree = (me) => !!me && !me.story && !me.aside && !me.soon && !me.away;

const LYING = ["lie", "cud", "doze", "sleep"];
/** Has somebody lain down? Then they stay there if only little happens. */
export const isLying = (me) => LYING.includes(me.pose);

function nextAct(me) {
  for (let tries = 0; tries < 6; tries++) {
    if (!me.script) {
      me.story = false;
      me.bound = null;
      me.script = me.habit?.(me) ?? null;
      if (!me.script) return false;
    }
    const { value, done } = me.script.next();
    if (done) {
      me.script = null;
      continue;
    }
    if (!value) continue;
    me.act = value;
    me.t = 0;
    if (value.dir) me.dir = value.dir;
    if (value.to) value.from = [me.x, me.y];
    return true;
  }
  return false;
}

const isUp = (me) => me.lift > 0 || me.up > 0;

/** Which picture of a pose is due after so many seconds. */
function pictureOf(me, { pose, rate = 0, first = 0, hold }, t) {
  me.pose = pose;
  const i = first + Math.floor(t * rate);
  me.i = hold ? Math.min(i, (POSES[me.kind][pose] || 1) - 1) : i;
}

function walkOn(me, act, dt) {
  const { gait, pace } = act;
  let left = SPEED[me.kind][gait] * pace * dt;
  while (left > 0 && act.leg < act.way.length) {
    const [x, y] = act.way[act.leg];
    const [dx, dy] = [x - me.x, y - me.y];
    const far = Math.hypot(dx, dy * STEEP);
    if (Math.abs(dx) > 0.6) me.dir = Math.sign(dx);
    if (far <= left) {
      [me.x, me.y] = [x, y];
      act.leg++;
      me.gone += far;
      left -= far;
      continue;
    }
    me.x += (dx * left) / far;
    me.y += (dy * left) / far;
    me.gone += left;
    left = 0;
  }
  me.pose = gait;
  const stride = PACE[me.kind][gait];
  me.i = Math.floor(stride ? me.gone / stride : me.t * BEAT[gait]);
  return act.leg >= act.way.length;
}

function flyOn(me, act) {
  const f = clamp(me.t / act.secs, 0, 1);
  const e = act.even ? f : f * f * (3 - 2 * f);
  const [x0, y0] = act.from;
  const [x1, y1] = act.to;
  if (Math.abs(x1 - x0) > 2) me.dir = Math.sign(x1 - x0);
  me.x = x0 + (x1 - x0) * e;
  me.y = y0 + (y1 - y0) * e - act.arc * 4 * f * (1 - f);
  if (act.flutter) me.y += Math.sin(me.t * 8) * act.flutter * Math.min(1, (1 - f) * 4, f * 4);
  if (act.glide && f > act.glide) {
    me.pose = act.pose;
    me.i = 1;
  } else pictureOf(me, act, me.t);
  return f >= 1;
}

/** Go on with an act. @returns {boolean} whether it is over */
function carryOut(me, act, t, dt) {
  act.each?.(me, t, dt);
  if (act.way) return walkOn(me, act, dt);
  if (act.to) return flyOn(me, act);
  if (act.hop && !isUp(me) && t < act.secs - 0.15) me.up = act.hop;
  if (act.air && isUp(me)) pictureOf(me, { pose: act.air, rate: act.rate }, t);
  else pictureOf(me, act, t);
  return t >= act.secs || !!act.until?.();
}

/** What has come in between. @returns {boolean} whether there is something */
function playAside(me, dt) {
  const { soon } = me;
  if (soon && (soon.t += dt) >= 0) {
    // nobody stops in mid-air: whoever flies gets there first, unless that takes too long (and whoever has just
    // landed sits down first)
    if ((me.act?.to || !me.act) && !me.aside) {
      soon.late += dt;
      if (soon.late > 1.2) me.soon = null;
    } else {
      me.aside = { ...soon, t: 0 };
      me.soon = null;
      me.spin = 0;
    }
  }
  const { aside } = me;
  if (!aside) return false;
  const act = aside.acts[aside.n];
  if (act.dir) me.dir = act.dir;
  aside.t += dt;
  const last = aside.n === aside.acts.length - 1;
  if (!carryOut(me, act, aside.t, dt) || (last && isUp(me))) return true;
  aside.n++;
  aside.t = 0;
  me.spin = 0;
  if (last) me.aside = null;
  return true;
}

/**
 * A moment later.
 * @param {object} me
 * @param {number} dt Seconds.
 */
export function stepBody(me, dt) {
  if (isUp(me)) {
    me.up -= GRAVITY * dt;
    me.lift += me.up * dt;
    if (me.lift <= 0) me.lift = me.up = 0;
  }
  if (playAside(me, dt)) return;
  if (!me.act && !nextAct(me)) return;
  me.t += dt;
  if (carryOut(me, me.act, me.t, dt)) me.act = null;
}

/* ---- how that looks ---- */

/** The shade under somebody: the sun stands in the upper left. */
function drawShade(ctx, x, y, half) {
  ctx.fillRect(x - half + 2, y - 1, half * 2 + 1, 1);
  ctx.fillRect(x - half + 1, y, half * 2 + 4, 1);
  ctx.fillRect(x - half + 3, y + 1, half * 2, 1);
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} me
 * @param {number} ox What has to be added to places on the near layer …
 * @param {number} oy
 * @param {(n: number) => number} snap
 * @param {string} [shade] The colour of the shade on the ground; without one there is none.
 */
export function drawBody(ctx, me, ox, oy, snap, shade) {
  if (me.alpha <= 0) return;
  const picture = animal(me.kind, me.pose, me.i, me.looks);
  const { width: w, height: h } = picture;
  const [x, y] = [snap(me.x) + ox, snap(me.y - me.lift) + oy + 1];
  if (me.frame) {
    const [l, t, wide, high] = me.frame;
    ctx.save();
    ctx.beginPath();
    ctx.rect(l + ox, t + oy, wide, high);
    ctx.clip();
  }
  ctx.globalAlpha = me.alpha;
  if (shade) {
    ctx.fillStyle = shade;
    drawShade(ctx, x, snap(me.y) + oy, Math.max(2, Math.round(me.half * (1 - me.lift * 0.02))));
  }
  const turned = me.dir < 0 || me.spin;
  if (turned) {
    ctx.save();
    ctx.translate(x, y - (me.spin ? h / 2 : 0));
    if (me.dir < 0) ctx.scale(-1, 1);
    if (me.spin) ctx.rotate((me.spin * Math.PI) / 2);
  }
  const [left, top] = turned ? [-w / 2, me.spin ? -h / 2 : -h] : [x - w / 2, y - h];
  ctx.drawImage(picture, left, top);
  if (me.glow > 0.12 && me.looks.night) {
    ctx.globalAlpha = me.alpha * me.glow;
    ctx.drawImage(animal(me.kind, me.pose, me.i, me.lit), left, top);
    ctx.globalAlpha = me.alpha;
  }
  if (me.prop) {
    const { name, i = 0, dx, dy } = me.prop;
    const thing = bit(name, i, me.looks.night);
    ctx.drawImage(thing, left + w / 2 + dx - Math.floor(thing.width / 2), top + h + dy - thing.height);
  }
  if (turned) ctx.restore();
  if (me.frame) ctx.restore();
  ctx.globalAlpha = 1;
}
