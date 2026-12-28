/* ====================================================================
   THE FARM CABINET — the arcade machine as it stands in the barn
   --------------------------------------------------------------------
   See the Cabinet in recap/arcade/machine.js.
   ==================================================================== */

import { CABINET as XMAS } from "../../xmas/games/index.js";
import { PAINTS } from "../../pixelSprites.js";
import Crate from "./Crate.jsx";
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
  Case: Crate,
  ink: "text-[#7c261d]", // on parchment
  voice: "text-[#2c5526]",
};
