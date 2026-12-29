/* ====================================================================
   WORDS THAT ARE NEVER TO BE SEEN, the way somebody types them
   --------------------------------------------------------------------
   The settings of a show only have room for so many letters of them. If
   more than that is pasted in, it is cut between two words, and the studio
   says where. Half a name would hide the wrong people, and whoever isn't
   told believes that all of it counts.

   Pure and framework-free.
   ==================================================================== */

/** So many letters are kept, see `words` in `normalizeStudio`. */
const MOST = 2000;

/** One thing per line, or between commas, as `ownWords` (names.js) reads them. */
export const wordsIn = (text) =>
  text
    .split(/[\n,;]/)
    .map((word) => word.trim())
    .filter(Boolean);

/**
 * What there is room for.
 * @param {string} text
 * @returns {{kept: string, from: ?string}} `from` = the first word that there is no room for
 */
export function fitting(text) {
  if (text.length <= MOST) return { kept: text, from: null };
  const end = Math.max(0, ...["\n", ",", ";"].map((between) => text.lastIndexOf(between, MOST)));
  return { kept: text.slice(0, end), from: wordsIn(text.slice(end))[0] ?? null };
}
