/* ====================================================================
   HOW LARGE THE STANDINGS GET FOR VIEWERS
   --------------------------------------------------------------------
   One column as long as the names in it are large enough, and otherwise
   whatever makes them larger. All numbers are pixels on the screen. Pure.
   ==================================================================== */

const GAP = 10; // between two rows, …
const LOW = [56, 6]; // … or less: [where rows would be lower than this, so much]
const GUTTER = 28; // and between two columns
const TALLEST = 112;
const WIDEST = 1200;

/** By the height of a row: [at least so high, a name, a score]. (While a page finds its shape, there may be no room at all.) */
const TYPE = [
  [98, 52, 48],
  [84, 46, 48],
  [72, 42, 40],
  [60, 38, 40],
  [46, 32, 32],
  [38, 28, 24],
  [30, 24, 24],
  [-Infinity, 16, 16],
];
/** By the size of a medal: the number on it. */
const PLACE = [
  [46, 32],
  [32, 24],
  [0, 16],
];
const by = (table, px) => table.find(([least]) => px >= least);

/** Nobody has to look for a second column as long as the names in one are so large. */
const FINE = 42;
/** Eleven letters of a name have room in a line, … */
const LETTERS = 11;
const LINE = 5.6; // em
/** … and what a round has brought takes up so much beside its score. */
const NEWS = 300;

/** @param {number} cols how many columns */
function lay(n, cols, { w, h }, digits) {
  const rows = Math.max(1, Math.ceil(n / cols));
  const gap = (h + GAP) / rows - GAP < LOW[0] ? LOW[1] : GAP;
  const step = Math.min(TALLEST + gap, Math.floor((h + gap) / rows));
  const high = step - gap;
  const width = Math.min(WIDEST, Math.floor((w - (cols - 1) * GUTTER) / cols));
  const [, best, most] = by(TYPE, high);
  const medal = Math.max(24, Math.min(56, high - 12));
  const face = Math.round(high * 0.66);
  // what is left for the name: the last 100 are the edges of a row, and what is between the things in it
  const besides = (score) => width - medal - face - score * Math.max(2, digits) - 100;
  const nameBy = (score) => Math.min(best, Math.max(16, Math.floor(besides(score) / LINE)));
  // A score doesn't take the room of the name. (The pixel font only looks right in steps of 8.)
  const score = [48, 40, 32].find((px) => px <= most && nameBy(px) >= Math.min(best, px * 0.9)) ?? Math.min(24, most);
  const name = nameBy(score);
  return {
    high,
    width,
    name,
    score,
    medal,
    place: by(PLACE, medal)[1],
    face,
    letters: Math.floor((besides(score) / name / LINE) * LETTERS),
    roomy: besides(score) - NEWS > name * LINE,
    w: cols * width + (cols - 1) * GUTTER,
    h: rows * step - gap,
    at: (i) => ({ x: Math.floor(i / rows) * (width + GUTTER), y: (i % rows) * step }),
  };
}

/**
 * @param {number} n how many there are
 * @param {{w: number, h: number}} space for all of them
 * @param {number} digits so many has the longest score
 * @returns {{high: number, width: number, name: number, score: number, medal: number, place: number, face: number,
 *   letters: number, roomy: boolean, w: number, h: number, at: (i: number) => {x: number, y: number}}} a row: its height
 *   and width, the type of a name and of the score, the medal and the type on it, the avatar; `letters` = a name may have
 *   so many before it gets smaller; `roomy` = there is room beside the score for what a round has brought; `w` and `h` =
 *   all of them together; `at` = where the i-th one is
 */
export function rowsFor(n, space, digits) {
  const [one, two] = [1, 2].map((cols) => lay(n, cols, space, digits));
  return one.name >= FINE || one.name >= two.name ? one : two;
}
