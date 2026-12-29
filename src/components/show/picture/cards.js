/* ====================================================================
   WHERE CARDS LIE
   --------------------------------------------------------------------
   In the pixels of the picture. Where the journey starts, the scenery below
   belongs to those who are waiting there, and in space the right side as
   well: a rocket is tall.
   ==================================================================== */

export const PLACE = {
  upright: { left: 40, top: 152, width: 1000, height: 1116 },
  wide: { left: 96, top: 128, width: 1728, height: 660 },
  beside: { left: 96, top: 128, width: 1244, height: 692 },
};

const GAP = 12;
/** Of a name, 16 letters say enough. */
const lettersOf = ({ person, chat }) => Math.min(16, (person ?? chat).name.length);
/** About how wide one of the crew is (px): two faces and a name. */
const widthOf = (one) => 100 + 19 * lettersOf(one);

/**
 * How those who come along stand below the first card. What is above them needs its room, so there are two rows at the
 * most (upright three), however many they are and whatever names they give themselves.
 * @template {{person: ?{name: string}, chat: ?{name: string}}} T
 * @param {T[]} crew see `partiesOf`
 * @param {{width: number, upright?: boolean}} place
 * @returns {{rows: T[][], large: boolean}} `large` = there is room for a larger size
 */
export function crewOf(crew, { width, upright = false }) {
  const all = crew.reduce((sum, one) => sum + widthOf(one) + GAP, 0);
  const many = Math.min(Math.max(1, Math.ceil(all / (width + GAP))), upright ? 3 : 2);
  const across = Math.ceil(crew.length / many);
  return {
    rows: Array.from({ length: many }, (_, i) => crew.slice(i * across, (i + 1) * across)),
    large: all * 1.25 <= width,
  };
}

/** During a break everybody has a little world, so large in its own pixels. A streamer's and their chat's stand closer. */
export const WORLD = { alone: 88, two: 72, high: 100 };
/** Below it: whose that is and the points, in one line or in two (px). */
export const LABEL = [64, 108];
export const APART = 20;

/**
 * How everybody stands there: with the largest worlds there is room for, and with names that can be read next to the
 * points.
 * @param {Array<{person: ?{name: string}, chat: ?{name: string}}>} tiles from `tilesOf`
 * @param {{width: number, height: number}} room
 * @param {boolean} scored somebody has points
 * @returns {{across: number, each: number, lines: number, zoom: number}} so many in a row, the width of each (px), the
 *   lines on their labels, and how many pixels one of a world's has
 */
export function gather(tiles, { width, height }, scored) {
  const both = tiles.some(({ person, chat }) => person && chat);
  const world = both ? 2 * WORLD.two : WORLD.alone;
  const longest = 20 * Math.max(1, ...tiles.map(lettersOf));
  const points = both ? 180 : 80;
  const fit = (rows, lines) => {
    const across = Math.ceil(tiles.length / rows) || 1;
    const each = Math.min(600, Math.floor((width + APART) / across) - APART);
    const high = (height + APART) / rows - APART - LABEL[lines - 1];
    const zoom = Math.max(1, Math.min(4, Math.floor(Math.min(each / world, high / WORLD.high))));
    const name = each - 30 - (scored && lines === 1 ? points : 0);
    return { across, each, lines, zoom, worth: zoom + Math.min(1, name / longest) };
  };
  return [1, 2, 3]
    .flatMap((rows) => [1, 2].map((lines) => fit(rows, lines)))
    .reduce((best, one) => (one.worth > best.worth ? one : best));
}
