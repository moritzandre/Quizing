/* ====================================================================
   PLOT SHELF — finished pictures of plots, and who gets the next one
   --------------------------------------------------------------------
   Framework-free. A board has up to forty plots, and between two questions
   it is put away and brought out again. So whatever has been painted stays
   on a shelf. The first time, painting them all at once would hold up the
   page for a moment that everybody notices: they take turns instead, as many
   of them per frame as leave it time for everything else.
   ==================================================================== */

/** So many plots are kept: some boards' worth. While a window is being resized there is no end of new ones. */
const ROOM = 240;
/** How many milliseconds of a frame may be spent with painting (more of them don't help, everything just stutters). */
const BUDGET = 6;

const shelf = new Map();

/**
 * Something from the shelf, or something new that is put there.
 * @template T
 * @param {string} key
 * @param {() => T} make
 * @returns {T}
 */
export function fromShelf(key, make) {
  if (!shelf.has(key)) {
    if (shelf.size >= ROOM) shelf.clear();
    shelf.set(key, make());
  }
  return shelf.get(key);
}

/** Whether something is there already. */
export const onShelf = (key) => shelf.has(key);

const uris = new WeakMap();
/** A canvas as a data URI. This takes about as long as painting it, so every picture is asked only once. */
export function uriOf(picture) {
  if (!uris.has(picture)) uris.set(picture, picture.toDataURL());
  return uris.get(picture);
}

const waiting = new Map();
let frame = 0;

function work() {
  const until = performance.now() + BUDGET;
  try {
    while (waiting.size && performance.now() < until) {
      const [job] = [...waiting].reduce((a, b) => (b[1] < a[1] ? b : a));
      waiting.delete(job);
      job();
    }
  } finally {
    frame = waiting.size ? requestAnimationFrame(work) : 0;
  }
}

/**
 * Do something as soon as it is its turn.
 * @param {() => void} job
 * @param {number} turn Lower numbers go first, equal ones in the order in which they came.
 * @returns {() => void} Never mind.
 */
export function inTurn(job, turn) {
  waiting.set(job, turn);
  frame ||= requestAnimationFrame(work);
  return () => waiting.delete(job);
}
