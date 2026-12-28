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

/** How much of a bed's height is the board in front, with the numbers on it. */
export const FRONT = 7;

/**
 * @typedef {object} Build How high everything is, from top to bottom, in art pixels.
 * @property {number} sky What is above the first bed, for what grows in it …
 * @property {number} over … and so much of that lies over the gap below the text on the page: there is no room to spare.
 * @property {number} tallest So the plant of this round can't be taller than that …
 * @property {number} others … and what is in the other plots no taller than this.
 * @property {number} bed Height of a bed.
 * @property {number} foot Where in the bed the plants stand.
 * @property {number} depth How far behind that there is still soil for more.
 * @property {number} path The ground in front of a bed.
 * @property {number} road Where somebody walks on it.
 * @property {number} earth The cut below everything.
 */
/** @type {Build} */
const SINGLE = { sky: 16, over: 8, tallest: 24, others: 21, bed: 22, foot: 11, depth: 4, path: 8, road: 5, earth: 4 };
/**
 * Several rows share a piece of turf and stand close behind each other: what is in the front one is just low enough for
 * the numbers behind it to be read.
 * @type {Build}
 */
const CLOSE = { sky: 13, over: 10, tallest: 19, others: 15, bed: 17, foot: 7, depth: 1, path: 7, road: 4, earth: 3 };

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
 * @property {{x: number, y: number, w: number, h: number}} bed The one it belongs to.
 */

/**
 * @param {object} page
 * @param {number} page.w Width of the window in CSS pixels.
 * @param {number} page.h
 * @param {boolean} page.present On the TV.
 * @param {number} page.total How many rounds there are.
 * @param {number} page.current The one that begins (0-based).
 * @returns {{zoom: number, rows: number, build: Build, ends: number, places: Place[], W: number, H: number}} `zoom` = CSS
 *   pixels per art pixel; everything else is in art pixels: `ends` = the grass at both ends, `W` and `H` = size of the whole
 *   picture.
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

  const share = (free(zoom) - NOW.least) / Math.max(1, perRow - 1);
  const cell = clamp(Math.floor(Math.min(share, free(zoom) / perRow)), CELL.least, CELL.most);
  const now = clamp(free(zoom) - (perRow - 1) * cell, Math.max(NOW.least, cell), NOW.most);
  const inner = (perRow - 1) * cell + now;
  const ends = Math.min(ENDS.most, grass + Math.floor((free(zoom) - inner) / 2));
  const W = inner + (EDGE.side + ends) * 2;

  const build = rows > 1 ? CLOSE : SINGLE;
  const pitch = build.bed + build.path;
  const places = [];
  for (let r = 0; r < rows; r++) {
    const widths = Array.from({ length: Math.min(perRow, total - r * perRow) }, (_, i) =>
      r * perRow + i === current ? now : cell,
    );
    const long = widths.reduce((sum, width) => sum + width, EDGE.side * 2);
    const bed = { x: Math.round((W - long) / 2), y: build.sky + r * pitch, w: long, h: build.bed };
    const foot = bed.y + build.foot;
    let left = bed.x + EDGE.side;
    for (const width of widths) {
      places.push({ x: left + Math.floor(width / 2), foot, left, width, roomy: width >= CELL.roomy, bed });
      left += width;
    }
  }
  return { zoom, rows, build, ends, places, W, H: build.sky + rows * pitch + build.earth };
}

/** What grows in a round (0-based): the same as in the beds of the valley on that day of the year. */
export const cropOfRound = (n) => seasonAt(n).crops[Math.floor(n / 8) % 2];
