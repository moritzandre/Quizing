/* ====================================================================
   SPACE RACES — in rockets, or on whales that swim between the stars
   ==================================================================== */

import { shade } from "../../pixelSprites.js";
import { FACE } from "../../recap/arcade/machine.js";
import { race } from "../../recap/arcade/race.js";
import { between, oneOf } from "../../scene/pixelTools.js";
import { WHALE } from "../art.js";
import { createPlanet, drawPlanet } from "../planets.js";
import { RACER } from "./art.js";
import { createStars, jet } from "./effects.js";

/** The rider's face, in its cockpit. */
function pilot(ctx, a, x, y, t) {
  ctx.fillStyle = "rgb(22 20 51 / 0.55)";
  ctx.beginPath();
  ctx.arc(x, y, FACE / 2 + 1, 0, 7);
  ctx.fill();
  a.face(ctx, x, y, t);
}

const rocket = ({ cast, fx }) => {
  const pictures = cast.map((a) => a.paint(RACER));
  return {
    w: RACER[0].length,
    h: RACER.length,
    above: 0,
    pace: 190,
    sway: 0.05,
    draw(ctx, a, x, y, { t, dt, moving }) {
      const tail = y + RACER.length / 2;
      const flicker = 0.8 + 0.2 * Math.sin(t * 47 + a.i) + between(-0.12, 0.12);
      jet(ctx, x + 1, tail, -1, 0, (4 + moving * 13) * flicker, 5);
      if (moving && Math.random() < dt * 34)
        fx.add({
          x: x - 6,
          y: tail + between(-2, 2),
          vx: between(-90, -40),
          vy: between(-7, 7),
          life: between(0.3, 0.7),
          size: 2,
          color: oneOf(["#ffd75e", "#ff9a3d", a.color]),
          alpha: 0.9,
        });
      ctx.drawImage(pictures[a.i], x, y);
      pilot(ctx, a, x + 16.5, y + 6.5, t);
    },
  };
};

const whale = ({ cast, fx }) => {
  const pictures = cast.map((a) => {
    const skin = { B: a.color, b: shade(a.color, -0.3), C: shade(a.color, 0.45), p: shade(a.color, -0.45) };
    return WHALE.map((rows) => a.paint(rows, skin));
  });
  const h = WHALE[0].length;
  return {
    w: WHALE[0][0].length,
    h,
    above: 5,
    pace: 80,
    sway: 0.07,
    draw(ctx, a, x, y, { t, dt, moving }) {
      if (Math.random() < dt * (3 + moving * 26))
        fx.add({
          x: x + between(-2, 6),
          y: y + h / 2 + between(-5, 5),
          vx: between(-34, -12),
          vy: between(-5, 5),
          life: between(0.6, 1.4),
          size: 2,
          color: oneOf(["#ffffff", "#bff4ff", shade(a.color, 0.4)]),
          twinkle: true,
        });
      const beat = Math.floor(t * 3.2 * (1 + moving) + a.i * 0.5);
      ctx.drawImage(pictures[a.i][beat % WHALE.length], x, y);
      pilot(ctx, a, x + 19, y + 2.5, t);
    },
  };
};

/** Past stars and a planet, to a chequered line with lamps running along its edge. */
const course = (stage) => {
  const { W, H, snap, cast, world } = stage;
  const lane = H / cast.length;
  const stars = createStars(stage);
  const planet = createPlanet(world.planet, Math.round(Math.min(W, H) * 0.22));
  let road = 0;
  return {
    behind(ctx, { t, dt, p, pace }) {
      road = (road + pace * dt) % 12;
      planet.turn(t * 0.03);
      drawPlanet(ctx, planet, snap(W * (0.78 - 0.34 * p)), snap(H * 0.42));
      stars(ctx, t, dt, -pace);
      ctx.fillStyle = "#cfd6ff";
      ctx.globalAlpha = 0.22;
      for (let i = 1; i < cast.length; i++)
        for (let x = -road; x < W; x += 12) ctx.fillRect(snap(x), Math.round(i * lane), 6, 1);
      ctx.globalAlpha = 1;
    },
    finish(ctx, x, t) {
      for (let y = 0, row = 0; y < H; y += 4, row++)
        for (let c = 0; c < 2; c++) {
          ctx.fillStyle = (row + c) % 2 ? "#161433" : "#ffffff";
          ctx.fillRect(x + c * 4, y, 4, 4);
        }
      for (let y = 1, i = 0; y < H; y += 6, i++) {
        ctx.fillStyle = (i + Math.floor(t * 9)) % 4 ? "#2a9fd0" : "#ffffff";
        ctx.fillRect(x - 3, y, 2, 3);
        ctx.fillRect(x + 9, y, 2, 3);
      }
    },
  };
};

export const rockets = race({ lane: 19, mount: rocket, course });
export const whales = race({ lane: 22, mount: whale, course });
