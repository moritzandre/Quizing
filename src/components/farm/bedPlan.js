/* ====================================================================
   BED PLAN — how the long bed of the quiz is laid out
   --------------------------------------------------------------------
   Framework-free and pure. A quiz has 2 to 20 rounds and more, and the bed
   has to fit under the title on a TV, on a laptop and on a phone. This works
   out how large its pixels are, how many plots stand next to each other and
   how wide they are. bedPainter.js paints it, bedEngine.js brings it to life.
   ==================================================================== */

import { clamp } from "../scene/pixelTools.js";
import { EDGE } from "./plotPlan.js";
import { seasonAt } from "./seasons.js";

/** What a row consists of, from top to bottom, in art pixels: a little air, the bed, the path, the cut earth below. */
const AIR = 4;
export const BED = 22;
export const PATH = 8;
export const EARTH = 4;
const ROW = AIR + BED + PATH + EARTH;
/** How much of the bed's height is the board in front, with the numbers on it. */
export const FRONT = 7;
/** So much sky is there above the beds, for what grows in them … */
const SKY = 12;
/** … and so much of it lies over the gap below the text on the page: a TV has no room to spare. */
export const OVER = 8;
/** So no plant may be taller than that. */
export const TALLEST = 24;

/** Width of a plot. In a roomy one there is a place for more than one plant. */
const CELL = { least: 15, roomy: 25, most: 32 };
/** The plot of this round gets that much, if the others leave it enough. */
const NOW = { least: 24, most: 34 };
/** How much grass there is at both ends of the bed; a phone has hardly any room for it. */
const ENDS = { least: 14, phone: 2, most: 27 };

/**
 * @typedef {object} Place Where the plot of a round is.
 * @property {number} x Its middle.
 * @property {number} foot The ground that its plant stands on.
 * @property {number} left Its left side.
 * @property {number} width
 * @property {boolean} roomy
 * @property {{x: number, y: number, w: number}} bed Upper left corner and width of the bed it belongs to.
 */

/**
 * @param {object} page
 * @param {number} page.w Width of the window in CSS pixels.
 * @param {number} page.h
 * @param {boolean} page.present On the TV.
 * @param {number} page.total How many rounds there are.
 * @param {number} page.current The one that begins (0-based).
 * @returns {{zoom: number, ends: number, places: Place[], W: number, H: number}} `zoom` = CSS pixels per art pixel; everything
 *   else is in art pixels: `ends` = the grass at both ends, `W` and `H` = size of the whole picture.
 */
export function planBed({ w, h, present, total, current }) {
  const phone = w < 640;
  const room = Math.min(w, present ? Math.max(1600, w * 0.8) : 768) - (phone ? 16 : 48);
  const grass = phone ? ENDS.phone : ENDS.least;
  const free = (zoom) => Math.floor(room / zoom) - (EDGE.side + grass) * 2;
  const fit = (zoom) => Math.max(1, Math.floor((free(zoom) - NOW.least) / CELL.least) + 1);
  // a long quiz gets smaller plots, and a second row only when they can't get any smaller (that is on a phone); on the
  // host's page there is a button as well, so the bed is lower there: the picture of the round needs the room
  let zoom = clamp(Math.round(h / (present ? 270 : 400)), 2, 8);
  while (zoom > 2 && total > fit(zoom)) zoom--;
  const rows = Math.ceil(total / fit(zoom));
  const perRow = Math.ceil(total / rows);

  const cell = clamp(Math.floor((free(zoom) - NOW.least) / Math.max(1, perRow - 1)), CELL.least, CELL.most);
  const now = clamp(free(zoom) - (perRow - 1) * cell, Math.max(NOW.least, cell), NOW.most);
  const inner = (perRow - 1) * cell + now;
  const ends = Math.min(ENDS.most, grass + Math.floor((free(zoom) - inner) / 2));
  const W = inner + (EDGE.side + ends) * 2;

  const places = [];
  for (let r = 0; r < rows; r++) {
    const widths = Array.from({ length: Math.min(perRow, total - r * perRow) }, (_, i) =>
      r * perRow + i === current ? now : cell,
    );
    const long = widths.reduce((sum, width) => sum + width, EDGE.side * 2);
    const bed = { x: Math.round((W - long) / 2), y: SKY + r * ROW + AIR, w: long };
    const foot = bed.y + BED - FRONT - EDGE.top - 2;
    let left = bed.x + EDGE.side;
    for (const width of widths) {
      places.push({ x: left + Math.floor(width / 2), foot, left, width, roomy: width >= CELL.roomy, bed });
      left += width;
    }
  }
  return { zoom, ends, places, W, H: SKY + rows * ROW };
}

/** What grows in a round (0-based): the same as in the beds of the valley on that day of the year. */
export const cropOfRound = (n) => seasonAt(n).crops[Math.floor(n / 8) % 2];
