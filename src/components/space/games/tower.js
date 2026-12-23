/* ====================================================================
   TOWERS — everyone builds a station, as high as their score
   --------------------------------------------------------------------
   What was there before the round stands already; this round's modules are
   dropped on top by a flying crane, with the player at the controls. Points
   that were lost are blown off again.
   ==================================================================== */

import { shade } from "../../pixelSprites.js";
import { dust, shatter } from "../../recap/arcade/machine.js";
import { box, clamp, makeCanvas } from "../../scene/pixelTools.js";
import { paintGround } from "../basePainter.js";
import { createPlanet, drawPlanet } from "../planets.js";
import { CRANE } from "./art.js";
import { createStars, jet } from "./effects.js";

const BLOCK = { w: 21, h: 7 };
const GROUND = 9;
const HOLD = 6; // from the top of the tower to the module in the claws

/** A living module; every second one is a laboratory with cooler light. */
function paintModule({ color }, lab) {
  const canvas = makeCanvas(BLOCK.w, BLOCK.h);
  const ctx = canvas.getContext("2d");
  const { w, h } = BLOCK;
  box(ctx, 0, 0, w, h, "#cdd4f4");
  box(ctx, 0, 0, w, 1, "#ffffff");
  box(ctx, 0, 1, w, 1, color);
  box(ctx, 0, 5, w, 1, shade(color, -0.3));
  box(ctx, 0, 6, w, 1, "#565e92");
  for (let i = 0; i < 4; i++) {
    const lit = (i + (lab ? 1 : 0)) % 3 !== 2;
    box(ctx, 2 + i * 5, 2, 3, 3, "#2b2a5c");
    if (lit) box(ctx, 2 + i * 5, 2, 3, 2, lab ? "#8df1ff" : "#ffd87a");
  }
  box(ctx, 0, 1, 1, 5, "#ffffff");
  box(ctx, w - 1, 1, 1, 5, "#949cce");
  return canvas;
}

export const tower = {
  layout: "columns",
  needs: (n) => ({ w: Math.max(110, n * 26), h: 100 }),
  start({ W, H, snap, fx, cast, max, world, sound }) {
    const col = W / cast.length;
    const base = H - GROUND + 2;
    const most = Math.max(3, Math.floor((base - 34) / BLOCK.h));
    const ground = paintGround(W, GROUND, world);
    const stars = createStars({ W, H, snap });
    const planet = createPlanet(world.planet, Math.round(Math.min(W, H) * 0.24));
    const high = (score) => (score > 0 ? Math.max(1, Math.round((score / max) * most)) : 0);
    for (const a of cast) {
      const after = high(a.to);
      a.grow = Math.sign(a.to - a.from);
      // a round with points is always worth at least one module
      a.before = a.grow
        ? Math.max(0, a.grow > 0 ? Math.min(high(a.from), after - 1) : Math.max(high(a.from), after + 1))
        : after;
      a.steps = Math.abs(after - a.before);
      a.crane = a.paint(CRANE);
      a.modules = [paintModule(a, false), paintModule(a, true)];
      a.y = null; // where the crane is
      a.hit = 0; // seconds since the last module landed
    }
    const middle = (a) => (a.i + 0.5) * col;
    let quake = 0;

    return {
      step(a) {
        const top = base - (a.before + a.grow * (a.done + 1)) * BLOCK.h;
        const x = middle(a);
        if (a.grow < 0) {
          shatter(fx, x, top - BLOCK.h / 2, a.color, 18);
          sound("shatter");
          return;
        }
        a.hit = 0.16;
        quake = 0.18;
        sound("thud");
        dust(fx, x, top + BLOCK.h, BLOCK.w / 2, "#d9d2f5");
      },
      draw(ctx, { t, dt }) {
        quake = Math.max(0, quake - dt);
        planet.turn(t * 0.03);
        drawPlanet(ctx, planet, snap(W * 0.22), snap(H * 0.32));
        stars(ctx, t, dt, 5);
        ctx.save();
        ctx.translate(0, quake ? snap(Math.sin(t * 90) * quake * 6) : 0);
        ctx.drawImage(ground, 0, H - GROUND);
        for (const a of cast) {
          a.hit = Math.max(0, a.hit - dt);
          const x = middle(a);
          const height = a.before + a.grow * a.done;
          // tall towers sway a little
          const lean = (k) => snap(Math.sin(t * 1.4 + a.i) * (k / most) ** 2 * 1.8);
          for (let k = 0; k < height; k++) {
            const squash = k === height - 1 && a.hit ? 1 : 0;
            ctx.drawImage(
              a.modules[k % 2],
              x - BLOCK.w / 2 + lean(k) - squash,
              base - (k + 1) * BLOCK.h + squash * 2,
              BLOCK.w + squash * 2,
              BLOCK.h - squash * 2,
            );
          }

          const top = base - height * BLOCK.h;
          const building = a.grow > 0 && a.done < a.steps;
          const rest = top - CRANE.length + 1; // it lands on the tower when all is done
          const work = top - HOLD - BLOCK.h - CRANE.length + 2;
          const goal = building ? work + Math.sin(t * 3 + a.i) : rest;
          a.y = a.y == null ? goal : a.y + (goal - a.y) * Math.min(1, dt * 9);
          const y = snap(a.y);
          const cx = x + lean(height);
          if (building) {
            const next = a.modules[height % 2];
            const held = y + CRANE.length - 1;
            const fall = clamp((a.next - 0.45) / 0.55, 0, 1) ** 2;
            ctx.globalAlpha = clamp(a.next / 0.18 + (a.busy ? 0 : 1), 0, 1);
            ctx.drawImage(next, snap(cx - BLOCK.w / 2), snap(held + (top - BLOCK.h - held) * fall));
            ctx.globalAlpha = 1;
          }
          if (a.y < rest - 1.5) {
            const flicker = 3.5 + 1.5 * Math.sin(t * 41 + a.i);
            jet(ctx, cx - 8.5, y + 4, 0, 1, flicker, 3);
            jet(ctx, cx + 8.5, y + 4, 0, 1, flicker, 3);
          }
          const joy = a.finished && a.steps && a.grow > 0 ? Math.abs(Math.sin(t * 7 + a.i)) * 3.5 : 0;
          a.face(ctx, snap(cx), snap(y - 6 - joy), t);
          ctx.drawImage(a.crane, snap(cx - CRANE[0].length / 2), y);
        }
        ctx.restore();
      },
    };
  },
};
