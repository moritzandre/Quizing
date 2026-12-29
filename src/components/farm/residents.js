/* ====================================================================
   RESIDENTS — everybody who lives in the valley
   --------------------------------------------------------------------
   Framework-free. farmScene.js calls this file and nobody else: it keeps them
   all going, draws them in the right order, and lets them hear what happens
   in the game.

   residentPlaces.js   where somebody can be
   residentHomes.js    where everybody belongs
   residentWorld.js    what they know about all that: ways, neighbours, flowers
   residentCast.js     who is out in which season, and how they get there
   residentBody.js     carries out what somebody does
   residentHabits.js   what everybody does all day
   residentFliers.js   the same for whoever is at home in the air
   residentStories.js  what they get up to with each other
   residentGuests.js   the mole, the crow, somebody from far away
   residentCues.js     how they take what happens in the game
   residentArt.js      the small things in their lives

   While the season changes there may be two valleys to be seen at once. So
   those who lived in the old one stay for a moment, and whoever draws can say
   which valley it is about; without that it is the newest one.
   ==================================================================== */

import { makeCanvas } from "../scene/pixelTools.js";
import { DEPTH, RISE, nearAt } from "./farmLife.js";
import { bit, mud } from "./residentArt.js";
import { drawBody, stepBody } from "./residentBody.js";
import { arrange, gather, makeMoreWay, makeWay, welcome } from "./residentCast.js";
import { SHOWER, createCues } from "./residentCues.js";
import { firstVisit } from "./residentGuests.js";
import { findHomes } from "./residentHomes.js";
import { createPlaces, isWall, survey } from "./residentPlaces.js";
import { createTeller } from "./residentStories.js";
import { createWorld } from "./residentWorld.js";
import { thing } from "./things.js";

/** The colours of the shade on the ground, as the painter has them. */
const SHADES = { white: "rgba(70,100,160,.35)", night: "rgba(8,20,34,.4)", day: "rgba(24,52,28,.36)" };
const shadeOf = ({ white, night }) => (white ? SHADES.white : night ? SHADES.night : SHADES.day);
/** It has to blow that hard to tumble a hen, compared with a breeze (farmWind.js), and that happens once per gust. */
const STRONG = 1.2;
const ONCE_IN = 4;
/** So long it takes until the gust has gone through the valley (farmGust.js); before that nobody new comes out. */
const GUST = 2.3;
/** So long those from the season before are still there. */
const STAY = 3.5;

/** Which row somebody stands on, as far as it is about who hides whom. */
const rowOf = (me) => me.depth ?? me.y;

/** How far somebody who grazes behind the houses comes up, and how far their feet are below that. */
const [HEAD, FEET] = [24, 3];
/** Walls, eaves and the trunk, cut out of the picture of the valley: they hide whoever grazes behind them. */
function frontOf(v) {
  const { w, near, pasture } = v;
  const top = Math.round(pasture.y) - HEAD * 2;
  const canvas = makeCanvas(w, HEAD * 2 + FEET);
  const ctx = canvas.getContext("2d");
  const { width, height } = canvas;
  const cut = ctx.createImageData(width, height);
  for (let i = 0; i < width * height; i++)
    if (isWall(v, i % width, top + Math.floor(i / width))) cut.data[i * 4 + 3] = 255;
  ctx.putImageData(cut, 0, 0);
  ctx.globalCompositeOperation = "source-in";
  ctx.drawImage(near.picture, 0, near.y - top);
  return { canvas, top };
}

/**
 * Everybody who lives in the valley. See the description of each function below.
 * @param {{length: number}} [wagon] The hay wagon: how long it is with everybody who is on it right now.
 * @param {() => {low: number}} [look] `low`: how many rows at the lower edge of the picture are behind something else.
 */
export function createResidents(wagon, look = () => ({ low: 0 })) {
  let now = null; // {w, teller, cues}: the valley as they know it
  let past = null; // the one before, for a few seconds
  let inSight = true; // see `step`
  const visit = firstVisit(); // when somebody from very far away comes by
  const line = []; // who is being drawn, from back to front
  const known = new WeakMap(); // for every valley what there is to know about it: {places, front}
  const about = (v) => {
    if (!known.has(v)) known.set(v, {});
    return known.get(v);
  };

  /** Whoever is further away is drawn first. Hardly anything changes from one frame to the next. */
  const lineUp = (w, layer) => {
    line.length = 0;
    for (const me of w.everybody) {
      if (me.layer !== layer) continue;
      let j = line.length - 1;
      line.push(me);
      while (j >= 0 && rowOf(line[j]) > rowOf(me)) {
        line[j + 1] = line[j];
        j--;
      }
      line[j + 1] = me;
    }
  };

  /** Draw a thing again where it hides one of those who stand behind it: `line[first]` up to `line[end - 1]`. */
  const cover = (ctx, screen, first, end, ox, oy) => {
    if (!screen.picture) return; // that one is drawn by somebody else
    for (let i = first; i < end; i++) {
      const me = line[i];
      if (me.depth != null || me.away || me.alpha <= 0) continue;
      const l = Math.max(Math.floor(me.x - 20), screen.left);
      const r = Math.min(Math.ceil(me.x + 20), screen.left + screen.picture.width);
      const t = Math.max(Math.floor(me.y - me.lift - 28), screen.top);
      const b = Math.min(Math.ceil(me.y + 3), screen.top + screen.picture.height);
      if (l >= r || t >= b) continue;
      ctx.drawImage(screen.picture, l - screen.left, t - screen.top, r - l, b - t, l + ox, t + oy, r - l, b - t);
    }
  };

  const of = (v) => (past && past.w.v === v ? past : now);

  /** Whoever the gust gets to right now. */
  const feel = ({ w, cues }, blows) => {
    for (const me of w.everybody) {
      if (me.away || me.alpha < 1 || w.t < me.blown + ONCE_IN || me.x < w.left || me.x > w.right) continue;
      if (blows(me.x - w.v.margin) < STRONG) continue;
      me.blown = w.t;
      cues.blow(me);
    }
  };
  /** Everybody goes on with what they are doing. */
  const live = (life, dt, at) => {
    const { w, cues } = life;
    if (at?.gust) feel(life, at.gust);
    cues.step(dt);
    w.t += dt;
    w.stepLater();
    w.count();
    let over = false;
    for (const me of w.everybody) {
      const { x, y } = me;
      stepBody(me, dt);
      if (me.perch && !me.act?.to) me.y = me.perch.at(me.x);
      // (whatever comes in between on the way out of the pond, or back: whoever is in the water swims)
      if (me.swims && !me.act?.to) me.wet = w.places.swims(me.x, me.y, 2);
      if (me.x !== x || me.y !== y) w.light(me);
      over ||= me.over;
    }
    if (over) w.everybody = w.everybody.filter((me) => !me.over);
    if (w.mother && !w.mother.away) w.track(w.mother);
    w.herds.step(dt);
    w.saucer.step(dt);
    w.stepMarks(dt);
  };

  return {
    /**
     * This is the valley now: another season, another time of the day, another size, or the hay wagon has come or gone.
     * @param {object} valley From startValley() in farmPainter.js, finished and sown; `parked`: the wagon is in the yard.
     * @param {boolean} [goesOn] One sees how it happens: a gust brings the valley (they are blown about by `gust`, see
     *   step), or the wagon has just stopped. Otherwise everybody is simply where they belong.
     */
    settle(valley, goesOn = false) {
      const { v, parked } = now?.w || {};
      if (v === valley && parked === !!valley.parked) return;
      if (v === valley && goesOn) {
        makeWay(now.w);
        now.cues.meet();
        return;
      }
      past = goesOn && now ? now : null;
      const own = about(valley);
      own.places ||= createPlaces(valley, wagon);
      const w = createWorld(valley, own.places);
      w.look = look;
      gather(w, visit);
      if (past) welcome(w, past.w, GUST);
      const teller = createTeller(w);
      now = { w, teller, cues: createCues(w, teller) };
    },

    /**
     * A moment later.
     * @param {number} dt Seconds.
     * @param {{gust: ?(x: number) => number}} [at] How hard it blows at a place on the screen, see Now in farmLife.js.
     * @param {boolean} [isSeen] Is the valley in the picture? On the way to the first round it isn't for a long time, and
     *   then nobody has to be there. When it comes into sight, they hear the tractor.
     */
    step(dt, at, isSeen = true) {
      const comes = isSeen && !inSight;
      inSight = isSeen;
      if (!now || !isSeen) return;
      if (comes && now.w.v.awaited) now.cues.hail();
      if (now.w.parked && !now.w.places.isUpToDate()) makeMoreWay(now.w);
      live(now, dt, at);
      now.teller.step(dt);
      if (past) live(past, dt, at);
      if (now.w.t > STAY) past = null;
    },

    /**
     * Have a look around in a valley in which they are going to live. That takes a few milliseconds, so it is better done
     * while nobody waits for it; otherwise `settle` does it.
     * @param {object} valley Finished, but it needn't be sown yet.
     * @yields after every millisecond or so
     */
    *explore(valley) {
      const own = about(valley);
      own.places ||= yield* survey(valley, wagon);
      yield;
      // (in a quiz the wagon is there, or everybody waits for it)
      for (const when of ["parked", "awaited"]) {
        own.places.lookAgain(false, when === "parked");
        own.places.homes[when] ||= yield* findHomes(valley, own.places, when);
      }
      if (valley.wide) own.front ||= frontOf(valley);
    },

    /** How much more wind there is because of them, on top of whatever else blows. */
    wind: () => now?.cues.wind() || 0,

    /**
     * The herds on the hills, and whoever is behind the fence of the pasture.
     * @param {CanvasRenderingContext2D} ctx
     * @param {object} at Time and camera, see drawLand() in farmLife.js.
     * @param {object} [v] The valley, if there are two at the moment.
     * @param {number} [rise] How much lower than usual the land lies while it comes up. The hills have less of a way.
     */
    drawBack(ctx, at, v, rise = 0) {
      if (!now) return;
      const { w } = of(v);
      const { snap, cam } = at;
      const [ox, oy] = nearAt(w.v, at);
      w.herds.draw(ctx, (on) => [
        snap(cam.x * DEPTH[on]) - w.v.margin,
        snap(cam.y * DEPTH[on] + rise * RISE[on]) - snap(rise),
      ]);
      const isHere = w.saucer.guest()?.layer === "back";
      if (isHere) w.saucer.drawLight(ctx, ox, oy, snap);
      lineUp(w, "back");
      if (line.length) {
        for (const me of line) drawBody(ctx, me, ox, oy, snap, shadeOf(w.v));
        // and whatever is in front of them
        const { canvas, top } = (about(w.v).front ||= frontOf(w.v));
        for (const { x } of line) {
          const l = Math.max(0, Math.floor(x) - 20);
          const wide = Math.min(canvas.width, l + 40) - l;
          if (wide > 0) ctx.drawImage(canvas, l, 0, wide, canvas.height, l + ox, top + oy, wide, canvas.height);
        }
        for (const screen of w.places.screens) cover(ctx, screen, 0, line.length, ox, oy);
      }
      if (isHere) w.saucer.draw(ctx, ox, oy, snap);
    },

    /**
     * Whoever is in the yard, on the path, on the pond or on a roof.
     * @param {CanvasRenderingContext2D} ctx
     * @param {object} at
     * @param {object} [v]
     * @param {number} [from] Only those whose feet are further down than this row …
     * @param {number} [to] … and not further down than this one: something else may be drawn in between.
     */
    drawYard(ctx, at, v, from = -Infinity, to = Infinity) {
      if (!now) return;
      const { w, cues } = of(v);
      const [ox, oy] = nearAt(w.v, at);
      const { screens } = w.places;
      const isIn = (row) => row > from && row <= to;
      if (from === -Infinity) {
        const bell = thing(cues.bell(), { night: w.night });
        ctx.drawImage(bell, w.v.barn.bell[0] - (bell.width >> 1) + ox, w.v.barn.bell[1] + oy);
      }
      if (w.mud && isIn(w.mud.y)) {
        const { x, y, wide } = w.mud;
        const picture = mud(wide, w.night);
        ctx.drawImage(picture, x - Math.floor(wide / 2) + ox, y - Math.floor(picture.height / 2) - 1 + oy);
      }
      lineUp(w, "yard");
      const first = line.findIndex((me) => rowOf(me) > from);
      if (first < 0) return;
      let i = first;
      const lifted = w.saucer.guest();
      const drawUpTo = (row) => {
        for (; i < line.length && rowOf(line[i]) <= row; i++) {
          const me = line[i];
          if (me === lifted) w.saucer.drawLight(ctx, ox, oy, at.snap);
          drawBody(ctx, me, ox, oy, at.snap, me.perch || me.wet || me.kind === "mole" ? null : shadeOf(w.v));
        }
      };
      // everybody who is behind a thing, and then that thing once more, where they are
      for (const screen of screens) {
        if (!isIn(screen.y)) continue;
        drawUpTo(screen.y - 0.01);
        cover(ctx, screen, first, i, ox, oy);
      }
      drawUpTo(to);
    },

    /** Whoever flies, and what rises from the others. */
    drawAir(ctx, at, v) {
      if (!now) return;
      const { w, cues } = of(v);
      const { snap } = at;
      const [ox, oy] = nearAt(w.v, at);
      if (w.saucer.guest()?.layer === "yard") w.saucer.draw(ctx, ox, oy, snap);
      lineUp(w, "air");
      for (const me of line) drawBody(ctx, me, ox, oy, snap);
      const cloud = cues.cloud();
      if (cloud) {
        const picture = bit("cloud", 0, w.night);
        const { t, x, y } = cloud;
        ctx.globalAlpha = Math.min(1, t * 3, (SHOWER - t) * 2.5);
        const drift = snap(x + Math.sin(t * 2) * 1.5);
        ctx.drawImage(picture, drift - (picture.width >> 1) + ox, snap(y - picture.height + 3) + oy);
        ctx.globalAlpha = 1;
      }
      w.drawMarks(ctx, ox, oy, snap);
    },

    /** Something has happened in the game. @param {string} kind See lib/cues.js. @param {any} [detail] */
    react(kind, detail) {
      now?.cues.react(kind, detail);
    },

    /** There will be only this one picture: everybody in a good place. @returns {() => void} undo */
    pose: () => (now ? arrange(now.w) : () => {}),

    /** For tests: who is where, and whoever tells their stories. */
    world: () => now?.w,
    teller: () => now?.teller,
  };
}
