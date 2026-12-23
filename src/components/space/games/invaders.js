/* ====================================================================
   INVASION — every point is an invader
   --------------------------------------------------------------------
   The points of a round march in as a fleet, and every player shoots down
   their own.
   ==================================================================== */

import { shade } from "../../pixelSprites.js";
import { shatter } from "../../recap/arcade/machine.js";
import { glyphsForDelta } from "../../recap/recapShared.js";
import { clamp, rasterise, smooth } from "../../scene/pixelTools.js";
import { COSMIC } from "../art.js";
import { paintGround } from "../basePainter.js";
import { createPlanet, drawPlanet } from "../planets.js";
import { FLEET, FLEET_COLORS, TANK } from "./art.js";
import { createStars } from "./effects.js";

const CELL = 13; // an invader and the gap to the next one
const ROW = 10;
const GROUND = 9;
const MARCH = [-2, -1, 0, 1, 2, 1, 0, -1];

export const invaders = {
  layout: "columns",
  needs: (n) => ({ w: Math.max(110, n * 26), h: 92 }),
  start({ W, H, snap, fx, cast, world, sound }) {
    const col = W / cast.length;
    const ground = paintGround(W, GROUND, world);
    const stars = createStars({ W, H, snap });
    const planet = createPlanet(world.planet, Math.round(Math.min(W, H) * 0.2));
    const hull = H - GROUND - TANK.length + 2;
    const muzzle = hull - 15;
    const per = clamp(Math.floor((col - 4) / CELL), 1, 4);
    const most = Math.max(1, Math.floor((muzzle - 14) / ROW));
    const kinds = FLEET_COLORS.map((color, i) =>
      FLEET[i % FLEET.length].map((rows) => rasterise(rows, { ...COSMIC, A: color, a: shade(color, 0.6) })),
    );
    for (const a of cast) {
      a.steps = glyphsForDelta(a.to - a.from, Math.min(15, per * most));
      a.tank = a.paint(TANK);
      a.gun = 0; // how far the tank is from the middle of its column
      const used = Math.ceil(a.steps / per);
      a.top = Math.max(3, (muzzle - 12 - used * ROW) / 2) + (used - 1) * ROW; // the row in front
    }
    /** Where the k-th invader of a fleet stands (counted from the row in front). */
    const spot = (a, k) => {
      const row = Math.floor(k / per);
      const inRow = Math.min(per, a.steps - row * per);
      return { row, x: ((k % per) - (inRow - 1) / 2) * CELL, y: a.top - row * ROW };
    };
    const middle = (a) => (a.i + 0.5) * col;
    const march = (t) => MARCH[Math.floor(t * 2.4) % MARCH.length] * clamp((col - per * CELL) / 6, 0.4, 1.6);

    let now = 0;
    return {
      step(a, k) {
        const { row, x, y } = spot(a, k);
        shatter(fx, middle(a) + x + march(now), y + 4, FLEET_COLORS[row % FLEET_COLORS.length], 13);
        sound("zap");
      },
      draw(ctx, { t, dt }) {
        now = t;
        planet.turn(t * 0.03);
        drawPlanet(ctx, planet, snap(W * 0.8), snap(H * 0.34));
        stars(ctx, t, dt, 0, 9);
        ctx.drawImage(ground, 0, H - GROUND);

        const stride = Math.floor(t * 2.4) % 2;
        for (const a of cast) {
          const cx = middle(a);
          const drop = (1 - smooth(0, 1, t / 1.1 - a.i * 0.05)) * -H;
          for (let k = a.done; k < a.steps; k++) {
            const { row, x, y } = spot(a, k);
            const picture = kinds[row % kinds.length][(stride + row) % 2];
            ctx.drawImage(picture, snap(cx + x + march(t) - picture.width / 2), snap(y + drop));
          }

          const target = a.busy && a.done < a.steps ? spot(a, a.done) : null;
          a.gun += ((target ? target.x + march(t) : 0) - a.gun) * Math.min(1, dt * 16);
          const joy = a.finished && a.steps ? Math.abs(Math.sin(t * 7 + a.i)) * 4 : 0;
          const x = snap(cx + a.gun);
          const y = snap(hull - joy);
          if (target && a.next > 0.3) {
            const q = (a.next - 0.3) / 0.7;
            const at = muzzle + (target.y + 6 - muzzle) * q;
            ctx.fillStyle = "#6fe9ff";
            ctx.fillRect(x - 1, snap(at), 3, 6);
            ctx.fillStyle = "#ffffff";
            ctx.fillRect(x, snap(at) + 1, 1, 5);
            if (q < 0.16) ctx.fillRect(x - 3, muzzle - 1, 7, 3); // the flash of the shot
          }
          ctx.fillStyle = "#949cce";
          ctx.fillRect(x - 1, y - 14, 3, 5);
          a.face(ctx, x + 0.5, y - 4.5, t);
          ctx.drawImage(a.tank, x - 10, y);
        }
      },
    };
  },
};
