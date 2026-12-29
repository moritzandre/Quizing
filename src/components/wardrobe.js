/* ====================================================================
   WARDROBE — what an edition wears besides the app's own style sheet
   --------------------------------------------------------------------
   The farm is made of wood: its frames are little pictures in a style sheet
   of its own, and nearly everything that is to be heard there is made for
   it. Nobody else should have to carry that, so it is fetched when the farm
   is put on. And an edition is only put on once its clothes are there (see
   EditionProvider.jsx): nobody gets to see it half dressed. Unless they
   don't come: then it goes on without them, for no page may have to wait.
   ==================================================================== */

import farm from "../farm.css?url";
import { fetchSounds } from "../lib/sound.js";

const SHEETS = { farm };

/** So long (ms) a page waits for them at the most. */
export const PATIENCE = 4000;
/** So long (ms) until a sheet that couldn't be loaded is asked for again; every time twice as long. */
const ONCE_MORE = 5000;

/** The style sheet that everybody has (while the app is being developed, it is a <style>). */
const OWN = 'link[rel="stylesheet"], style[data-vite-dev-id$="/src/index.css"]';

/**
 * Behind that one, but before whatever single pages bring along: big.css or picture.css have something to say about
 * editions as well, and of two rules of the same weight the later one counts.
 */
const hang = (href, onceMore = ONCE_MORE) =>
  new Promise((done) => {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.onload = done;
    link.onerror = () => {
      link.remove();
      setTimeout(hang, onceMore, href, onceMore * 2);
      done();
    };
    link.href = href;
    const own = document.querySelector(OWN);
    if (own) own.after(link);
    else document.head.append(link);
  });

const ready = new Set();
const onTheWay = {};

/** Whether an edition can be put on right now. */
export const isReady = (edition) => !SHEETS[edition] || ready.has(edition);

/**
 * Fetch what an edition wears.
 * @param {"classic"|"xmas"|"farm"} edition
 * @returns {Promise<void>} It is `isReady` then, whatever has become of it.
 */
export function fetchClothes(edition) {
  if (isReady(edition)) return Promise.resolve();
  return (onTheWay[edition] ??= Promise.race([
    Promise.all([hang(SHEETS[edition]), fetchSounds(edition)]),
    new Promise((done) => setTimeout(done, PATIENCE)),
  ]).then(() => void ready.add(edition)));
}
