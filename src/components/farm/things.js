/* ====================================================================
   THINGS — what stands around on a farm
   --------------------------------------------------------------------
   Framework-free. Tools, baskets, fences, lanterns, the scarecrow, flowers
   and stones, each one as a small picture that everybody uses, so that it
   is the same farm on every screen. The drawings are in thingArt.js.

   A fence: put `rail` next to `rail`, 16 pixels apart; it has no line at its
   sides, so there is no seam. A `post` belongs in front of every joint, and a
   `gate` between two posts takes the place of rails. They all stand on the
   same ground.
   ==================================================================== */

import { frosted, lined, moonlit, remember, sketch, snowed, toCanvas } from "./stencil.js";
import { THING_ART } from "./thingArt.js";

/** Everything there is, by name. */
export const THINGS = Object.keys(THING_ART);

/** Without the line at both sides: a piece that goes on in the next one. */
const opened = ({ w, h, px }) => ({ w: w - 2, h, px: px.filter((_, i) => i % w && (i + 1) % w) });

/** A thing as a list of colours (see Picture in stencil.js). */
export function thingPicture(name, { night = false, snow = false, frost = false } = {}) {
  const { ink, lit, art, hangs, open } = THING_ART[name];
  let picture = lined(sketch({ ...ink, ...(night && lit) }, art), !hangs);
  if (open) picture = opened(picture);
  if (frost) picture = frosted(picture);
  if (snow) picture = snowed(picture, { endless: open });
  return night ? moonlit(picture, lit && Object.values(lit).map((pen) => pen.color)) : picture;
}

const once = remember();

/**
 * One of the things of the farm. It stands on the bottom row of its picture; what hangs (lanternHanging, bell and
 * bellLeft/bellRight, cornString, horseshoe, wheel) has a line all around and hangs from its top row.
 * @param {string} name One of THINGS.
 * @param {object} [when]
 * @param {boolean} [when.night] Everything in moonlight, but the lanterns are lit.
 * @param {boolean} [when.snow] Snow on top of it (two pixels higher; the foot stays where it is).
 * @param {boolean} [when.frost] White with hoarfrost where it looks up to the sky.
 * @returns {HTMLCanvasElement} Painted once and then kept, so only ever copy from it.
 */
export const thing = (name, { night = false, snow = false, frost = false } = {}) =>
  once(`${name}${night}${snow}${frost}`, () => toCanvas(thingPicture(name, { night, snow, frost })));

/**
 * A certain place on a thing, seen from the lower left corner of its picture: x to the right, y upwards and therefore
 * negative. That way it is right with snow on top as well. With the picture's foot at y0 and its left side at x0:
 *
 *   ctx.drawImage(thing("sign"), x0, y0 - thing("sign").height);
 *   const { x, y, w, h } = spot("sign", "face"); // write into x0 + x, y0 + y, w, h
 *
 * @param {string} name One of THINGS.
 * @param {string} which sign: "face" (room for three characters of 3 x 5 pixels); arrow: "right", "left" (its two
 *   boards); scarecrow, scarecrowLeft, scarecrowRight: "hat" (somebody's feet go here); rail, post: "top" (the same);
 *   can, canTilted: "rose" (where the water comes out); lantern, lanternHanging: "flame"; trough: "water";
 *   hive, birdhouse, kennel: "door".
 * @returns {{x: number, y: number, w: number, h: number}} Upper left corner and size.
 */
export function spot(name, which) {
  const { art, spots, open, hangs } = THING_ART[name];
  const [x, y, w = 1, h = 1] = spots[which];
  const tall = (art.length || art.size[1]) + (hangs ? 1 : 0); // what hangs has a line below it, too
  return { x: x + (open ? 0 : 1), y: y - tall, w, h };
}
