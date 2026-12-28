/* ====================================================================
   THE FARM CABINET — the arcade machine as it stands in the barn
   --------------------------------------------------------------------
   See the Cabinet in recap/arcade/machine.js.
   ==================================================================== */

import { CABINET as XMAS } from "../../xmas/games/index.js";
import { PAINTS } from "../../pixelSprites.js";
import { beanstalk } from "./beanstalk.js";
import { fishing } from "./fishing.js";

// (placeholders, until the farm's own games are here)
const { sleigh, snowman } = XMAS.games;

export const CABINET = {
  games: {
    fishing,
    beanstalk,
    pigrace: sleigh,
    mine: snowman,
  },
  palette: PAINTS,
  sparks: ["#ffd36b", "#8fcf4d", "#ee8560", "#7fd3e0", "#fffaf0"],
  hats: "farm",
  frame: "bg-[#1c120a] border-[#a9713c]",
  hud: "#ffd36b",
  ink: "text-amber-200",
};
