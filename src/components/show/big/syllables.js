/* ====================================================================
   WHERE A LONG WORD MAY BE BROKEN
   --------------------------------------------------------------------
   German categories have names like "Naturwissenschaften", and six of them
   have to stand side by side. A browser knows how to break words, but only
   with a dictionary, and the one in a streaming program has none. What one
   learns at school is right nearly always: a syllable needs a vowel, and the
   last of the consonants before it belongs to it. Pure.
   ==================================================================== */

const VOWELS = "aeiouyäöüàáâèéêëìíîïòóôùúû";
/** The consonants between two vowels, with the vowel before them. */
const BETWEEN = new RegExp(`(?<vowel>[${VOWELS}])(?<rest>[^${VOWELS}]+)(?=[${VOWELS}])`, "gi");
const LEAST = 3; // letters on either side of a break
const LONG = 8; // shorter words stay in one piece

/** How many of these consonants belong to the vowel after them. */
function belongs(rest) {
  const [one] = rest.match(/(?:sch[lmnrw]?|c[hk]|[pst]h|.)$/i);
  // Weihnachts-bräuche, Er-klärung (but Sport-ler, and glaub-lich)
  const two = rest.length > 2 && /[bfgkp][lr]$/i.test(rest);
  return two ? Math.max(2, one.length) : one.length;
}

/**
 * @param {string} text
 * @returns {string} the same with soft hyphens in its long words: nothing to be seen, unless a line ends there
 */
export const withBreaks = (text) =>
  text.replace(new RegExp(`\\p{L}{${LONG},}`, "gu"), (word) => {
    const cuts = [...word.matchAll(BETWEEN)]
      .map((found) => found.index + 1 + found.groups.rest.length - belongs(found.groups.rest))
      .filter((at) => at >= LEAST && word.length - at >= LEAST);
    return [0, ...cuts].map((at, i) => word.slice(at, cuts[i])).join("\u00AD");
  });
