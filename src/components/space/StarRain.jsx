/* ====================================================================
   STAR RAIN — the space edition's confetti
   --------------------------------------------------------------------
   Stars in every colour, planets, rockets and whoever else was around.
   ==================================================================== */

import { pixelUri } from "../pixelArt.js";
import Rain, { falling } from "../scene/Rain.jsx";
import { COSMIC, EMBLEMS, EMBLEM_KEYS } from "./art.js";
import { WORLDS, planetPicture } from "./planets.js";

const SPARK = ["  A  ", "  A  ", "AAWAA", "  A  ", "  A  "];
const SPARKS = [COSMIC.Y, COSMIC.C, COSMIC.F, COSMIC.P, COSMIC.G].map((A) => pixelUri(SPARK, { A, W: "#ffffff" }));

function look({ i, scale }) {
  if (i % 2) return falling(SPARKS[(i >> 1) % SPARKS.length], 5, 5, scale * 2.8);
  const k = i / 2;
  if (k % 3 === 0) {
    const { uri, size } = planetPicture(WORLDS[(k / 3) % WORLDS.length].planet, 9);
    return falling(uri, size, size, scale * 1.3);
  }
  const art = EMBLEMS[EMBLEM_KEYS[k % EMBLEM_KEYS.length]];
  return falling(pixelUri(art, COSMIC), art[0].length, art.length, scale * 2.2);
}

/** @param {{count?: number}} props Number of pieces. */
export default function StarRain({ count }) {
  return <Rain count={count} look={look} />;
}
