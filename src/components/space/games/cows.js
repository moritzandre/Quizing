/* ====================================================================
   COW CATCHERS — every point is a cow
   --------------------------------------------------------------------
   Everyone has a flying saucer and a herd below it, one cow per point of
   this round, and beams them up. The better the score, the higher the
   saucer. No cow is harmed; they rather enjoy it.
   ==================================================================== */

import { between, clamp, rasterise, smooth } from "../../scene/pixelTools.js";
import { glyphsForDelta } from "../../recap/recapShared.js";
import { COSMIC, COW } from "../art.js";
import { paintGround } from "../basePainter.js";
import { createPlanet, drawPlanet } from "../planets.js";
import { SAUCER } from "./art.js";
import { createStars } from "./effects.js";

const GROUND = 13;
const LAMPS = [3, 7, 11, 15, 19];
const LAMP_COLORS = ["#ffd75e", "#ff7ad9", "#6fe9ff", "#5dff9b"];

/** The beam from the hatch at x/y down to `foot`, with light running up in it. */
function drawBeam(ctx, x, y, foot, open, t) {
  if (open <= 0 || foot <= y) return;
  const reach = foot - y;
  for (let k = 0; k < reach; k++) {
    const half = (4 + (k / reach) * 7) * open;
    const band = (k + Math.floor(t * 40)) % 9 < 2;
    ctx.globalAlpha = (band ? 0.5 : 0.24) * open;
    ctx.fillStyle = "#8df1ff";
    ctx.fillRect(x - half, y + k, half * 2, 1);
  }
  ctx.globalAlpha = 1;
}

export const cows = {
  layout: "columns",
  needs: (n) => ({ w: Math.max(116, n * 29), h: 96 }),
  start({ W, H, snap, fx, cast, world, sound }) {
    const col = W / cast.length;
    const ground = paintGround(W, GROUND, world);
    const stars = createStars({ W, H, snap });
    const planet = createPlanet(world.planet, Math.round(Math.min(W, H) * 0.22));
    const cow = [COW, COW.map((row) => [...row].reverse().join(""))].map((rows) => rasterise(rows, COSMIC));
    const meadow = H - GROUND + 1;
    const lowest = meadow - 38;
    const highest = 16;
    for (const a of cast) {
      a.steps = glyphsForDelta(a.to - a.from, clamp(Math.floor(col / 6), 3, 9));
      a.ship = a.paint(SAUCER);
      a.x = 0;
      a.y = null;
      a.tilt = 0;
      // the saucer has to get to all of them without leaving its column
      const step = a.steps > 1 ? clamp((col - SAUCER[0].length - 2) / (a.steps - 1), 2, 12) : 0;
      a.herd = Array.from({ length: a.steps }, (_, k) => ({
        x: (k - (a.steps - 1) / 2) * step,
        y: k % 2 ? 3 : 0, // two rows of them
        looks: (k * 7 + a.i) % 3 ? 0 : 1,
      }));
    }
    const middle = (a) => (a.i + 0.5) * col;

    return {
      step(a, k) {
        if (k % 2 === 0) sound("moo");
        else sound("coin");
        for (let i = 0; i < 9; i++)
          fx.add({
            x: middle(a) + a.x + between(-4, 4),
            y: a.y + 7,
            vx: between(-26, 26),
            vy: between(-8, 24),
            life: between(0.3, 0.7),
            size: 2,
            color: i % 2 ? "#8df1ff" : "#ffffff",
            twinkle: true,
          });
      },
      draw(ctx, { t, dt }) {
        planet.turn(t * 0.03);
        drawPlanet(ctx, planet, snap(W * 0.5), snap(H * 0.3));
        stars(ctx, t, dt, -4);
        ctx.drawImage(ground, 0, H - GROUND);
        for (const a of cast) {
          const cx = middle(a);
          const taken = a.busy && a.done < a.steps ? a.herd[a.done] : null;
          const q = a.next;
          // the saucer glides over the next cow; its height is the score
          const goalX = taken ? taken.x : Math.sin(t * 0.9 + a.i * 2) * 2;
          const goalY = lowest + (highest - lowest) * a.share + Math.sin(t * 2 + a.i * 1.3) * 1.2;
          const before = a.x;
          a.x += (goalX - a.x) * Math.min(1, dt * 11);
          a.y = a.y == null ? goalY : a.y + (goalY - a.y) * Math.min(1, dt * 5);
          a.tilt += (clamp((a.x - before) / Math.max(dt, 0.001) / 160, -0.3, 0.3) - a.tilt) * Math.min(1, dt * 12);
          const x = snap(cx + a.x);
          const y = snap(a.y);

          const open = taken ? smooth(0.06, 0.24, q) * (1 - smooth(0.93, 1, q)) : 0;
          drawBeam(ctx, x, y + 6, meadow + 3, open, t);

          // the ones behind first
          for (const back of [0, 3])
            for (let k = a.done; k < a.steps; k++) {
              const c = a.herd[k];
              if (c.y !== back || c === taken) continue;
              const hop = Math.max(0, Math.sin(t * 5 + k * 2.1 + a.i) - 0.75) * 5;
              ctx.drawImage(cow[c.looks], snap(cx + c.x - 7), snap(meadow - 10 + c.y - hop));
            }
          if (taken) {
            const up = smooth(0.2, 0.96, q);
            const from = meadow - 5 + taken.y;
            const at = from + (y + 5 - from) * up;
            const size = 1 - up * 0.45;
            ctx.save();
            ctx.translate(snap(cx + taken.x + (a.x - taken.x) * up), snap(at));
            ctx.rotate(Math.sin(t * 9 + a.i) * 0.45 * smooth(0, 0.2, up));
            ctx.scale(size, size);
            ctx.drawImage(cow[taken.looks], -7, -5);
            ctx.restore();
          }

          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(a.tilt);
          ctx.fillStyle = "rgb(111 233 255 / 0.3)"; // the glass dome
          ctx.beginPath();
          ctx.arc(0, -4.5, 9, 0, 7);
          ctx.fill();
          a.face(ctx, 0, -4.5, t);
          ctx.drawImage(a.ship, -SAUCER[0].length / 2, 0);
          LAMPS.forEach((at, i) => {
            const on = (i + Math.floor(t * (taken ? 12 : 4))) % 4;
            ctx.fillStyle = LAMP_COLORS[on];
            ctx.fillRect(at - 11.5, 3, 2, 1);
          });
          ctx.restore();
        }
      },
    };
  },
};
