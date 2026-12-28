/* ====================================================================
   RESIDENTS — everybody who lives in the valley
   --------------------------------------------------------------------
   Framework-free. farmScene.js calls this file and nobody else: it keeps them
   all going, draws them in the right order, and lets them hear what happens
   in the game.

   residentPlaces.js  where somebody can be
   residentWorld.js   what they know about that: homes, ways, neighbours
   residentCast.js    who is out in which season, and how they get there
   residentBody.js    carries out what somebody does
   residentHabits.js  what everybody does all day
   residentFliers.js  the same for whoever is at home in the air
   ==================================================================== */

import { DEPTH } from "./farmLife.js";
import { mud } from "./residentArt.js";
import { drawBody, stepBody } from "./residentBody.js";
import { gather, welcome } from "./residentCast.js";
import { createWorld } from "./residentWorld.js";

/** The colours of the shade on the ground, as the painter has them. */
const SHADES = { white: "rgba(70,100,160,.35)", night: "rgba(8,20,34,.4)", day: "rgba(24,52,28,.36)" };

/** Everybody who lives in the valley. See the description of each function below. */
export function createResidents() {
  let w = null; // the valley as they know it
  const here = []; // who is being drawn, from back to front

  /** Whoever is further away is drawn first. Hardly anything changes from one frame to the next. */
  const lineUp = (layer) => {
    here.length = 0;
    for (const me of w.everybody) {
      if (me.layer !== layer) continue;
      const at = me.depth ?? me.y;
      let j = here.length - 1;
      here.push(me);
      while (j >= 0 && (here[j].depth ?? here[j].y) > at) {
        here[j + 1] = here[j];
        j--;
      }
      here[j + 1] = me;
    }
  };

  /** Draw a thing again where it hides one of the first n, who stand behind it. */
  const cover = (ctx, screen, n, ox, oy) => {
    for (let i = 0; i < n; i++) {
      const me = here[i];
      if (me.depth != null) continue;
      const l = Math.max(Math.floor(me.x - 20), screen.left);
      const r = Math.min(Math.ceil(me.x + 20), screen.left + screen.picture.width);
      const t = Math.max(Math.floor(me.y - me.lift - 28), screen.top);
      const b = Math.min(Math.ceil(me.y + 3), screen.top + screen.picture.height);
      if (l >= r || t >= b) continue;
      ctx.drawImage(screen.picture, l - screen.left, t - screen.top, r - l, b - t, l + ox, t + oy, r - l, b - t);
    }
  };

  /** What has to be added to a place on the near layer. */
  const shift = ({ snap, cam }) => [snap(cam.x * DEPTH.near) - w.v.margin, snap(cam.y * DEPTH.near)];
  const shadeOf = ({ white, night }) => (white ? SHADES.white : night ? SHADES.night : SHADES.day);

  return {
    /**
     * There is another valley: another season, another time of the day, another size.
     * @param {object} valley From startValley() in farmPainter.js, finished.
     */
    settle(valley) {
      const { v } = w || {};
      const goesOn = v && v.W === valley.W && v.H === valley.H && v.night === valley.night;
      const before = goesOn ? w : null;
      w = createWorld(valley);
      gather(w);
      if (before) welcome(w, before, 1.4);
    },

    /** A moment later. @param {number} dt Seconds. */
    step(dt) {
      if (!w) return;
      w.t += dt;
      w.stepLater();
      w.count();
      for (const me of w.everybody) {
        const { x, y } = me;
        stepBody(me, dt);
        if (me.perch && !me.act?.to) me.y = me.perch.at(me.x);
        if (me.x !== x || me.y !== y) w.light(me);
      }
      if (w.mother && !w.mother.away) w.track(w.mother);
      w.stepMarks(dt);
    },

    /** Whoever is behind the fence of the pasture. @param {object} now See drawLand() in farmLife.js. */
    drawBack(ctx, now) {
      if (!w) return;
      const [ox, oy] = shift(now);
      const { x0, x1 } = w.places.pasture;
      lineUp("back");
      ctx.save();
      ctx.beginPath();
      ctx.rect(x0 + ox, 0, x1 - x0, w.v.H);
      ctx.clip();
      for (const me of here) drawBody(ctx, me, ox, oy, now.snap, shadeOf(w.v));
      ctx.restore();
    },

    /** Whoever is in the yard, on the path, on the pond or on a roof. */
    drawYard(ctx, now) {
      if (!w) return;
      const [ox, oy] = shift(now);
      const { screens } = w.places;
      if (w.mud) {
        const { x, y, wide } = w.mud;
        const picture = mud(wide, w.night);
        ctx.drawImage(picture, x - Math.floor(wide / 2) + ox, y - Math.floor(picture.height / 2) - 1 + oy);
      }
      lineUp("yard");
      let s = 0;
      for (let i = 0; i < here.length; i++) {
        const me = here[i];
        const at = me.depth ?? me.y;
        while (s < screens.length && screens[s].y <= at) cover(ctx, screens[s++], i, ox, oy);
        drawBody(ctx, me, ox, oy, now.snap, me.perch || me.wet ? null : shadeOf(w.v));
      }
      while (s < screens.length) cover(ctx, screens[s++], here.length, ox, oy);
    },

    /** Whoever flies, and what rises from the others. */
    drawAir(ctx, now) {
      if (!w) return;
      const [ox, oy] = shift(now);
      lineUp("air");
      for (const me of here) drawBody(ctx, me, ox, oy, now.snap);
      w.drawMarks(ctx, ox, oy, now.snap);
    },

    /** Something has happened in the game. */
    react() {},

    /** There will be only this one picture. @returns {() => void} undo */
    pose: () => () => {},

    /** For tests: who is where, and what they know. */
    world: () => w,
  };
}
