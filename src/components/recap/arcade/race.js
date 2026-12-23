/* ====================================================================
   A RACE — one lane per player, as far ahead as their score
   --------------------------------------------------------------------
   What they ride on and what they race through comes from the edition. The
   finish comes into sight on the way; whoever leads the quiz gets there last.
   ==================================================================== */

import { clamp, smooth } from "../../scene/pixelTools.js";

/**
 * @typedef {object} Mount What the players ride on.
 * @property {number} w
 * @property {number} h
 * @property {number} above How far the rider sticks out at the top.
 * @property {number} pace How fast the world rushes by, art pixels per second.
 * @property {number} sway How far it goes up and down, in lanes.
 * @property {(ctx: object, player: object, x: number, y: number, tick: object) => void} draw
 *   It and its rider, with its top left corner at x/y. `tick` is `{t, dt, moving}`.
 *
 * @typedef {object} Course What they race through.
 * @property {(ctx: object, tick: object) => void} behind `tick` is `{t, dt, p, pace, going}`.
 * @property {(ctx: object, x: number, t: number) => void} finish
 * @property {(ctx: object, tick: object) => void} [front]
 */

/**
 * @param {object} what
 * @param {number} what.lane How much room a mount needs, rider included.
 * @param {(stage: object) => Mount} what.mount
 * @param {(stage: object) => Course} what.course
 * @returns {object} A game for the arcade machine.
 */
export const race = ({ lane: least, mount: saddle, course: lay }) => ({
  layout: "lanes",
  needs: (n) => ({ w: 104, h: Math.max(76, n * least + 4) }),
  start(stage) {
    const { W, H, snap, fx, cast, sound } = stage;
    const mount = saddle(stage);
    const course = lay(stage);
    const lane = H / cast.length;
    const start = 13;
    const finish = W - 14;
    const room = finish - mount.w - start;
    let pace = 0;
    let won = false;

    return {
      draw(ctx, { t, dt, p }) {
        const going = p > 0 && p < 1;
        pace += ((going ? mount.pace : 14) - pace) * Math.min(1, dt * 3);
        const tick = { t, dt, p, pace, going };
        course.behind(ctx, tick);
        course.finish(ctx, snap(finish + (1 - smooth(0.25, 0.75, p)) * W * 0.8), t);

        cast.forEach((a, i) => {
          const x = start + a.share * room + (going ? Math.sin(t * 1.7 + i * 2.4) * 1.6 : 0);
          const y = (i + 0.5) * lane + Math.sin(t * 2.3 + i * 1.7) * lane * mount.sway;
          mount.draw(ctx, a, snap(x), snap(y + (mount.above - mount.h) / 2), { t, dt, moving: a.busy ? 1 : 0 });
        });
        course.front?.(ctx, tick);

        const [first] = cast;
        if (!won && going && first.busy && first.share > 0.985) {
          won = true;
          sound("coin");
          fx.burst(finish, lane / 2, clamp(lane * 3, 40, 80));
        }
      },
    };
  },
});
