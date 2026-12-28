/* ====================================================================
   ROUND RECAP — what the points of a round have changed
   --------------------------------------------------------------------
   Between two rounds a pixel minigame plays everybody's way from their
   score before the round to the one after it, and then come the standings
   (recap/RecapShow.jsx). The host draws the `variant` and passes it on to the
   TV (live.recapVariant), so both show the same one. Pure props; with
   reduced motion there are only the standings.
   ==================================================================== */

import { lazy } from "react";
import { RECAP_VARIANTS } from "../lib/model.js";
import { prefersReducedMotion } from "./ui.jsx";
import RecapBoard from "./recap/RecapBoard.jsx";
import RecapShow from "./recap/RecapShow.jsx";

/** The arcade machine with an edition's games, loaded on demand. Should that fail, the standings have to do. */
const arcade = (load) =>
  lazy(() =>
    Promise.all([import("./recap/ArcadeRecap.jsx"), load()])
      .then(([{ default: Arcade }, { CABINET }]) => ({
        default: (props) => <Arcade cabinet={CABINET} {...props} />,
      }))
      .catch(() => ({ default: RecapBoard })),
  );
const ARCADES = {
  classic: arcade(() => import("./space/games/index.js")),
  xmas: arcade(() => import("./xmas/games/index.js")),
  farm: arcade(() => import("./farm/games/index.js")),
};
/** Whose game it is. (The host's: a TV may still be on its way into the edition the host wears.) */
const ownerOf = (variant) => Object.keys(ARCADES).find((edition) => RECAP_VARIANTS[edition].includes(variant));

/**
 * @param {object} props
 * @param {Array<{id:string,name:string,color?:string,emoji?:string,from:number,to:number}>} props.entities
 * @param {boolean} [props.present] Larger sizing for the TV.
 * @param {string} [props.variant] One of RECAP_VARIANTS (model.js).
 * @param {number} [props.round] 1-based round number for the title card (0 = unknown).
 * @param {number} [props.total] Total rounds (0 = unknown).
 */
export default function RoundRecap({ entities = [], present = false, variant = "invaders", round = 0, total = 0 }) {
  if (!entities.length) return null;
  if (prefersReducedMotion()) return <RecapBoard entities={entities} present={present} />;
  return (
    <RecapShow
      Game={ARCADES[ownerOf(variant)] || ARCADES.classic}
      variant={variant}
      entities={entities}
      present={present}
      round={round}
      total={total}
    />
  );
}
