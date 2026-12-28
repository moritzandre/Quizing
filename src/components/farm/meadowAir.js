/* ====================================================================
   MEADOW AIR — what flies about above the little meadow
   --------------------------------------------------------------------
   Framework-free; part of meadowEngine.js. Hearts, blossoms, crumbs of hay
   and earth, glints. Lengths are art pixels, times are seconds.
   ==================================================================== */

import { TAU, between, clamp, oneOf } from "../scene/pixelTools.js";
import { MEADOW_H, MEADOW_W, SHADE, bit, blossom } from "./meadowPainter.js";

/** How far the canvases reach beyond the meadow: for whoever hops, for the hearts, the light of the lantern, the shadow. */
export const AIR = { x: 10, top: 20, below: SHADE };

const MOST = 80; // at the same time
const CROWD = 24; // from here on nothing is added that is only there for joy

/** Everything in the air, and what can be thrown there. */
export function createAir() {
  let list = [];
  const add = (p) => {
    if (list.length < MOST)
      list.push({ age: 0, vx: 0, vy: 0, pull: 0, drag: 0, sway: 0, phase: Math.random() * TAU, ...p });
  };

  const air = {
    busy: () => list.length > 0,
    crowded: () => list.length > CROWD,

    /** From somebody on the hill. */
    heart({ x, sy, y, high }) {
      add({
        pic: bit(Math.random() < 0.4 ? "heart" : "love"),
        x: x + between(-3, 3),
        y: sy - y - high - 2,
        vx: between(-3, 3),
        vy: between(-24, -15),
        life: between(1.1, 1.7),
        sway: 5,
      });
    },

    /** A blossom of colour `i`; `more` = what is special about it. */
    petal(i, x, y, more) {
      add({
        pic: blossom(i),
        x,
        y,
        vx: between(-46, 46),
        vy: between(-88, -48),
        pull: 130,
        drag: 0.6,
        life: between(1, 1.6),
        sway: 6,
        ...more,
      });
    },
    petals(x, y, n) {
      for (let i = 0; i < n; i++) air.petal(Math.floor(Math.random() * 5), x, y);
    },

    /** So many single pixels in one of these colours. */
    crumbs(x, y, n, colors, power = 1) {
      for (let i = 0; i < n; i++)
        add({
          color: oneOf(colors),
          x: x + between(-4, 4),
          y,
          vx: between(-22, 22) * power,
          vy: between(-34, -10) * power,
          pull: 150,
          life: between(0.3, 0.55),
        });
    },

    /** Glints around something precious on the hill. */
    sparkle({ x, sy }, n = 1) {
      for (let i = 0; i < n; i++)
        add({
          pic: bit("star"),
          x: x + between(-6, 6),
          y: sy - 6 + between(-6, 4),
          vy: between(-8, -2),
          life: between(0.3, 0.8),
        });
    },

    step(dt) {
      if (!list.length) return;
      list = list.filter((p) => (p.age += dt) < p.life);
      for (const p of list) {
        if (p.age < 0) continue; // it isn't its turn yet
        const slow = Math.exp(-p.drag * dt);
        p.vx *= slow;
        p.vy = p.vy * slow + p.pull * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
    },

    /**
     * @param {CanvasRenderingContext2D} ctx
     * @param {(ctx, picture, x: number, y: number) => void} stand Paints a picture that stands at x/y.
     * @param {(ctx, color: string, x: number, y: number) => void} dot Paints a single pixel.
     */
    draw(ctx, stand, dot) {
      for (const p of list) {
        if (p.age < 0) continue;
        const x = p.x + Math.sin(p.age * 5 + p.phase) * p.sway * 0.5;
        // it fades at the end of its time, and before it gets to where the canvas ends
        const room = Math.min(x + AIR.x, MEADOW_W + AIR.x - x, p.y + AIR.top, MEADOW_H + AIR.below - p.y);
        ctx.globalAlpha = clamp((1 - p.age / p.life) * 3.5, 0, 1) * clamp((room - 3) / 5, 0, 1);
        if (p.pic) stand(ctx, p.pic, x, p.y + p.pic.height / 2);
        else dot(ctx, p.color, x, p.y);
      }
      ctx.globalAlpha = 1;
    },
  };
  return air;
}
