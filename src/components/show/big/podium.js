/* ====================================================================
   HOW LARGE THE PODIUM GETS FOR VIEWERS
   --------------------------------------------------------------------
   Who has a step on it, and how many pixels of the screen a pixel of its art
   gets. Whoever has no step stands in a list beside the podium or below it
   (rows.js). Pure.
   ==================================================================== */

/* In pixels of art: the winner's trophy, whose foot is behind the step, and the heads of everybody else. */
export const TROPHY = { w: 84, h: 102, foot: 22 };
export const HEAD = { size: 30, hat: 12, feet: 4 };

/* And these are pixels on the screen. */
export const NAME = 76; // the edge they stand on, with the name on it
const LAMPS = 24; // what the steps stand on
const GAP = 12; // between two steps
const EDGES = 20; // what sticks out to the left and the right of them
const WIDEST = 264;
const LIST = 540; // everybody else needs so much beside the podium, …
const ROW = 50; // … or so much for each row below it
const ASIDE = 48; // and so much is between the list and the podium
const BELOW = 16;

/** The steps for gold, silver and bronze: where there is room, and where a larger trophy is worth more than a high step. */
const HEIGHTS = [
  [104, 84, 68],
  [78, 66, 56],
];
/** Beside a small trophy there is room for a head that can still be made out. */
const LEAST_HEAD = 1.6;

/**
 * How large a pixel of a trophy may be, the largest first. It is a painting, so that is a whole number of the screen's
 * pixels, or some would be wider than others. Only where that would make it a good deal smaller, its edges are soft instead.
 */
function zoomsFor(fine) {
  const whole = [];
  for (let n = Math.floor(4 * fine + 0.01); n >= fine; n--) whole.push(n / fine);
  const soft = [3, 2, 1].filter((zoom) => !whole.some((it) => it <= zoom && it >= 0.8 * zoom));
  return [...whole, ...soft].sort((a, b) => b - a).map((zoom) => ({ zoom, soft: soft.includes(zoom) }));
}

/** How many stand on the podium: everybody up to third place, if there is room for all of a place. */
function countSteps(ranked, most) {
  let n = 0;
  for (const place of [0, 1, 2]) {
    const sharing = ranked.filter((one) => one.place === place).length;
    if (n + sharing > most) break;
    n += sharing;
  }
  return n;
}

/**
 * @param {Array<{place: number}>} ranked everybody, the best first (rankStandings in lib/model.js)
 * @param {number} winners so many of them have a trophy; nobody has one in a draw
 * @param {{w: number, h: number}} space for all of it
 * @param {number} [fine] so many pixels of the screen are in one of these (a guest sees all of it smaller than viewers do)
 * @returns {{count: number, zoom: number, soft: boolean, head: number, heights: number[], width: number,
 *   beside: boolean, left: {w: number, h: number}}} so many have a step (nobody, if too many share the first place); a
 *   pixel of a trophy, whether its edges have to be soft, and a pixel of a head; how high the steps are, by place; how
 *   wide; the list is beside the podium, not below it; the room that is left for the list
 */
export function podiumFor(ranked, winners, space, fine = 1) {
  const sizes = zoomsFor(fine).flatMap((size) => HEIGHTS.map((heights) => ({ ...size, heights })));
  const wide = space.w > 1100;
  // beside a list there is room for three, if they are to be seen at all
  const count = countSteps(ranked, space.w > 1600 ? 5 : wide && ranked.length > 4 ? 3 : 4);
  const rest = ranked.length - count;
  if (!count) return { ...sizes.at(-1), head: 1, count, width: 0, beside: false, left: space };

  const beside = rest > 0 && wide;
  const room = {
    w: space.w - (beside ? LIST + ASIDE : 0),
    h: space.h - (rest && !beside ? Math.ceil(rest / 2) * ROW + BELOW : 0),
  };
  const width = Math.min(WIDEST, Math.floor((room.w - EDGES - (count - 1) * GAP) / count));
  const high = winners ? TROPHY.h - TROPHY.foot : HEAD.hat + HEAD.size + HEAD.feet;
  // Two trophies side by side need more room than one with a head to the left and the right.
  const broad = !winners ? HEAD.size : winners > 1 ? TROPHY.w : (TROPHY.w + HEAD.size) / 2;
  const tall = ({ zoom, heights }) => high * zoom + NAME + heights[0] + LAMPS;
  const size = sizes.find((it) => tall(it) <= room.h && broad * it.zoom <= width + GAP) ?? sizes.at(-1);
  return {
    ...size,
    head: Math.max(size.zoom, winners ? LEAST_HEAD : 1),
    count,
    width,
    beside,
    left: beside
      ? { w: space.w - (count * width + (count - 1) * GAP + EDGES) - ASIDE, h: space.h }
      : { w: space.w, h: space.h - tall(size) - BELOW },
  };
}

/**
 * The type of a score on a step.
 * @param {number} score
 * @param {number} width of the step
 * @param {number} high the step
 * @returns {{type: number, numbered: boolean}} numbered = there is room for the place beside it. (Whoever is second stands
 *   on silver anyway, so the score is worth more.)
 */
export function scoreOnStep(score, width, high) {
  const digits = String(score).length;
  // (the pixel font only looks right in steps of 8, and a digit is as wide as it is high)
  const fits = (besides) => [48, 40, 32].find((px) => digits * px + besides <= width && px + 20 <= high);
  const beside = fits(96);
  return { type: beside ?? fits(40) ?? 24, numbered: !!beside };
}
