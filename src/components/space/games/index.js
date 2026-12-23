/* ====================================================================
   THE SPACE CABINET — the arcade machine as it stands in space
   --------------------------------------------------------------------
   See the Cabinet in recap/arcade/machine.js. All of its games are played
   under the sky of the world the quiz has travelled to.
   ==================================================================== */

import { COSMIC } from "../art.js";
import { MARGIN, startSky } from "../basePainter.js";
import { worldAt } from "../planets.js";
import { cows } from "./cows.js";
import { invaders } from "./invaders.js";
import { rockets, whales } from "./races.js";
import { tower } from "./tower.js";

const underSky = (game) => ({
  ...game,
  start(stage) {
    const world = worldAt(Math.max(0, stage.round - 1));
    const sky = startSky(stage.W, stage.H, world, true);
    sky.work();
    const scene = game.start({ ...stage, world });
    return {
      ...scene,
      draw(ctx, tick) {
        ctx.drawImage(sky.canvas, -MARGIN, 0);
        scene.draw(ctx, tick);
      },
    };
  },
});

export const CABINET = {
  games: {
    invaders: underSky(invaders),
    race: underSky(rockets),
    stacker: underSky(tower),
    whales: underSky(whales),
    cows: underSky(cows),
  },
  palette: COSMIC,
  sparks: ["#ffd75e", "#6fe9ff", "#ff7ad9", "#5dff9b", "#ffffff"],
  frame: "bg-[#0b0820]",
  hud: "#6fe9ff",
  ink: "text-cyan-200",
};
