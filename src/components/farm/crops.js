/* ====================================================================
   CROPS — everything that grows on the farm, and what is harvested of it
   --------------------------------------------------------------------
   Framework-free. Every plant is drawn in five stages, from the first two
   leaves to ripe, and once more as what lies in the basket afterwards. The
   beds of the valley, the plots of the board, the way through the quiz and
   the confetti all use these pictures, so that a radish is the same radish
   everywhere. The drawings themselves are in cropArt.js.
   ==================================================================== */

import { ART } from "./cropArt.js";
import { frosted, lined, moonlit, remember, sketch, snowed, toCanvas } from "./stencil.js";

function weathered(picture, { night = false, snow = false, frost = false } = {}) {
  if (frost) picture = frosted(picture);
  if (snow) picture = snowed(picture, { deep: 2 });
  return night ? moonlit(picture) : picture;
}

/** Everything that grows, by key. */
export const CROPS = Object.keys(ART).filter((key) => ART[key].stages);
/** Everything that can be harvested, by key. */
export const FRUITS = Object.keys(ART);

/** A plant as a list of colours (see Picture in stencil.js). */
export const cropPicture = (key, stage, options) =>
  weathered(lined(sketch(ART[key].ink, ART[key].stages[stage])), options);

/** What is harvested of it as a list of colours. */
export const fruitPicture = (key, options) => weathered(lined(sketch(ART[key].ink, ART[key].fruit), false), options);

const once = remember();

/**
 * A plant. It stands on the bottom row of its picture; the middle of that row is where it comes out of the soil.
 * @param {string} key One of CROPS.
 * @param {number} stage 0 just sprouting, 1 a seedling, 2 half grown, 3 almost there, 4 ripe.
 * @param {object} [when]
 * @param {boolean} [when.night]
 * @param {boolean} [when.snow] With a cap of snow (two pixels higher; the foot stays where it is).
 * @param {boolean} [when.frost] White with hoarfrost where it looks up to the sky.
 * @returns {HTMLCanvasElement} Painted once and then kept, so only ever copy from it.
 */
export const crop = (key, stage, { night = false, snow = false, frost = false } = {}) =>
  once(`${key}${stage}${night}${snow}${frost}`, () => toCanvas(cropPicture(key, stage, { night, snow, frost })));

/**
 * What is harvested of it, about 14 x 14 pixels: an icon, a piece of confetti, the prize in a basket.
 * @param {string} key One of FRUITS.
 * @param {object} [when]
 * @param {boolean} [when.night]
 * @returns {HTMLCanvasElement} Painted once and then kept, so only ever copy from it.
 */
export const fruit = (key, { night = false } = {}) =>
  once(`${key}${night}`, () => toCanvas(fruitPicture(key, { night })));
