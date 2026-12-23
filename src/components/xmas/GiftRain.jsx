/* ====================================================================
   GIFT RAIN — the Christmas Edition's confetti
   --------------------------------------------------------------------
   Every other piece is a snowflake, the rest are gifts, bells and the like.
   ==================================================================== */

import { pixelUri } from "../pixelArt.js";
import Rain, { falling } from "../scene/Rain.jsx";
import { ORNAMENTS, ORNAMENT_KEYS } from "./art.js";

function look({ i, scale }) {
  const art = ORNAMENTS[i % 2 ? "flake" : ORNAMENT_KEYS[(i / 2) % ORNAMENT_KEYS.length]];
  return falling(pixelUri(art), art[0].length, art.length, scale * (i % 2 ? 1.7 : 2.4));
}

/** @param {{count?: number}} props Number of pieces. */
export default function GiftRain({ count }) {
  return <Rain count={count} look={look} />;
}
