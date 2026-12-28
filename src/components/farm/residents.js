/* ====================================================================
   RESIDENTS — everybody who lives in the valley
   --------------------------------------------------------------------
   Framework-free. farmScene.js calls this file and nobody else: it keeps them
   all going, draws them in the right order, and lets them hear what happens
   in the game.

   residentPlaces.js   where somebody can be
   residentWorld.js    what they know about that: homes, ways, neighbours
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

import { DEPTH } from "./farmLife.js";
import { bit, mud } from "./residentArt.js";
import { drawBody, stepBody } from "./residentBody.js";
import { arrange, gather, welcome } from "./residentCast.js";
import { SHOWER, createCues } from "./residentCues.js";
import { firstVisit } from "./residentGuests.js";
import { createTeller } from "./residentStories.js";
import { createWorld } from "./residentWorld.js";
import { thing } from "./things.js";

/** The colours of the shade on the ground, as the painter has them. */
const SHADES = { white: "rgba(70,100,160,.35)", night: "rgba(8,20,34,.4)", day: "rgba(24,52,28,.36)" };
const shadeOf = ({ white, night }) => (white ? SHADES.white : night ? SHADES.night : SHADES.day);
/** So long the wind of a new season blows; before that nobody new comes out. */
const GUST = 1.6;
/** So long those from the season before are still there. */
const STAY = 4;

/** Which row somebody stands on, as far as it is about who hides whom. */
const rowOf = (me) => me.depth ?? me.y;

/** Everybody who lives in the valley. See the description of each function below. */
export function createResidents() {
  let now = null; // {w, teller, cues}: the valley as they know it
  let past = null; // the one before, for a few seconds
  const visit = firstVisit(); // when somebody from very far away comes by
  const line = []; // who is being drawn, from back to front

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
      if (me.depth != null) continue;
      const l = Math.max(Math.floor(me.x - 20), screen.left);
      const r = Math.min(Math.ceil(me.x + 20), screen.left + screen.picture.width);
      const t = Math.max(Math.floor(me.y - me.lift - 28), screen.top);
      const b = Math.min(Math.ceil(me.y + 3), screen.top + screen.picture.height);
      if (l >= r || t >= b) continue;
      ctx.drawImage(screen.picture, l - screen.left, t - screen.top, r - l, b - t, l + ox, t + oy, r - l, b - t);
    }
  };

  /** What has to be added to a place on a layer of the valley. */
  const shift = (v, { snap, cam }, depth = DEPTH.near) => [snap(cam.x * depth) - v.margin, snap(cam.y * depth)];
  const of = (v) => (past && past.w.v === v ? past : now);

  /** Everybody goes on with what they are doing. */
  const live = (w, dt) => {
    w.t += dt;
    w.stepLater();
    w.count();
    let over = false;
    for (const me of w.everybody) {
      const { x, y } = me;
      stepBody(me, dt);
      if (me.perch && !me.act?.to) me.y = me.perch.at(me.x);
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
     * There is another valley: another season, another time of the day, another size.
     * @param {object} valley From startValley() in farmPainter.js, finished.
     */
    settle(valley) {
      const { v } = now?.w || {};
      const goesOn = v && v !== valley && v.W === valley.W && v.H === valley.H && v.night === valley.night;
      past = goesOn ? now : null;
      const w = createWorld(valley);
      gather(w, visit);
      if (past) welcome(w, past.w, GUST);
      const teller = createTeller(w);
      now = { w, teller, cues: createCues(w, teller) };
    },

    /** A moment later. @param {number} dt Seconds. */
    step(dt) {
      if (!now) return;
      const { w, teller, cues } = now;
      live(w, dt);
      teller.step(dt);
      cues.step(dt);
      if (!past) return;
      live(past.w, dt);
      past.cues.step(dt);
      if (w.t > STAY) past = null;
    },

    /** How much more wind there is because of them, on top of whatever else blows. */
    wind: () => now?.cues.wind() || 0,

    /**
     * The herds on the hills, and whoever is behind the fence of the pasture.
     * @param {CanvasRenderingContext2D} ctx
     * @param {object} at Time and camera, see drawLand() in farmLife.js.
     * @param {object} [v] The valley, if there are two at the moment.
     */
    drawBack(ctx, at, v) {
      if (!now) return;
      const { w } = of(v);
      const { snap } = at;
      const [ox, oy] = shift(w.v, at);
      const { x0, x1 } = w.places.pasture;
      w.herds.draw(ctx, (depth) => shift(w.v, at, depth));
      w.saucer.drawLight(ctx, ox, oy, snap);
      lineUp(w, "back");
      ctx.save();
      ctx.beginPath();
      ctx.rect(x0 + ox, 0, x1 - x0, w.v.H);
      ctx.clip();
      for (const me of line) drawBody(ctx, me, ox, oy, snap, shadeOf(w.v));
      ctx.restore();
      w.saucer.draw(ctx, ox, oy, snap);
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
      const [ox, oy] = shift(w.v, at);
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
      const drawUpTo = (row) => {
        for (; i < line.length && rowOf(line[i]) <= row; i++) {
          const me = line[i];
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
      const [ox, oy] = shift(w.v, at);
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
