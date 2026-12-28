/* ====================================================================
   FARM WIND — how hard it blows, and where
   --------------------------------------------------------------------
   Framework-free. A light breeze comes and goes all day long, everywhere at
   once. When the season changes, a gust crosses the valley from left to right
   (farmGust.js): then it blows harder in one place than in another. Whatever
   bends, turns or drifts in this valley asks here.

   Pieces that hang in front of the valley without belonging to it, such as
   the bunting, ask `gustAcross`.
   ==================================================================== */

import { clamp } from "../scene/pixelTools.js";

/** The breeze: it comes and goes, around 0 … 1. */
export const breeze = (t) => 0.42 + 0.3 * Math.sin(t * 0.31) + 0.18 * Math.sin(t * 0.83 + 1);

/** How hard the front of a gust blows. */
const PEAK = 1.5;

/**
 * What a gust adds to the breeze. Everything leans before it, a bit more with every moment; once it has passed, things
 * swing back, and a few times to and fro.
 * @param {number} since For how many seconds its front has been past a place; negative = it is still on its way.
 */
export const gustAt = (since) =>
  since < 0 ? PEAK * Math.exp(since * 2.6) : PEAK * Math.exp(since * -2.3) * Math.cos(since * 5.6);

/**
 * What the gust adds at a place right now, 0 when there is none.
 * @param {object} now See drawLand() in farmLife.js.
 * @param {number} x On the screen.
 */
export const gustOf = (now, x) => (now.gust ? now.gust(x) : 0);

/** How hard it blows at a place right now. */
export const windAt = (now, x) => breeze(now.t) + gustOf(now, x);

/**
 * Is there anything to be seen of something that is so `wide`? While a gust crosses the valley, the old season is only in
 * front of it and the new one only behind it, so there is no need to draw the rest.
 * @param {object} now @param {number} left On the screen. @param {number} wide
 */
export const isSeen = ({ seen }, left, wide) => !seen || (left < seen[1] && left + wide > seen[0]);

/**
 * Which picture of a plant is to be seen: the breeze goes through them in a wave from the left.
 * @param {HTMLCanvasElement[]} sway Its pictures, bent farther and farther to the right. The last one is for a gust.
 * @param {number} phase Where in the wave it stands.
 * @param {object} now
 * @param {number} x On the screen.
 * @param {number} [much] How far the breeze moves it, 0 … 1.
 */
export function swayed(sway, phase, now, x, much = 1) {
  const last = sway.length - 1;
  if (!last) return sway[0];
  const { t } = now;
  const gust = gustOf(now, x);
  if (gust > 0.75) return sway[last];
  const calm = Math.sin(t * 1.5 - phase) * 0.75 + Math.sin(t * 0.7 - phase * 0.6) * 0.45 + (breeze(t) - 0.42) * 1.6;
  return sway[clamp(Math.round(((calm * much + gust * 1.6) * 0.5 + 0.5) * (last - 1)), 0, last - 1)];
}

/* ---- for everybody else ---- */

let blowing = null;

/** The valley says how hard its gust blows. @param {?(part: number) => number} gust See `gustAcross`; null = it is over. */
export const setGust = (gust) => (blowing = gust);

/** How hard the gust blows somewhere across the screen. @param {number} part 0 = its left edge … 1 = its right one. */
export const gustAcross = (part) => (blowing ? blowing(part) : 0);
