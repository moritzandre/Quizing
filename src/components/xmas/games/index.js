/* ====================================================================
   THE CHRISTMAS CABINET — the arcade machine as it stands in the snow
   --------------------------------------------------------------------
   See the Cabinet in recap/arcade/machine.js.
   ==================================================================== */

import { FESTIVE } from "../../pixelSprites.js";
import { sleighs } from "./sleighs.js";
import { snowmen } from "./snowmen.js";
import { trees } from "./trees.js";

export const CABINET = {
  games: { sleigh: sleighs, tree: trees, snowman: snowmen },
  palette: FESTIVE,
  sparks: ["#ff5d5d", "#ffd34d", "#4fe08a", "#6cc8ff", "#ff9be0", "#ffffff"],
  hats: "xmas",
  frame: "bg-[#0a1530] border-amber-300/50",
  hud: "#ffd34d",
  ink: "text-amber-200",
};
