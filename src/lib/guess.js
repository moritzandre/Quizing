/* ====================================================================
   GUESSES — how a number and the guesses for it are laid out
   --------------------------------------------------------------------
   Pure and framework-free. Who gets what for a guess is in model.js.
   ==================================================================== */

/** From this on, a number is easier to read in groups of three digits (and years stay in one piece). */
const LONG = 10000;

const format = (value, lang) =>
  new Intl.NumberFormat(lang, { useGrouping: Math.abs(value) >= LONG, maximumFractionDigits: 6 });

/**
 * A number the way the language writes it.
 * @param {number} value
 * @param {string} [lang]
 */
export const writeNumber = (value, lang = "en") => (Number.isFinite(value) ? format(value, lang).format(value) : "");

/**
 * The same, piece by piece: digits, the signs between them, and gaps in a long one.
 * @param {number} value
 * @param {string} [lang]
 * @returns {Array<{digit: string} | {sign: string} | {gap: true}>}
 */
export function numberGlyphs(value, lang = "en") {
  if (!Number.isFinite(value)) return [];
  return format(value, lang)
    .formatToParts(value)
    .flatMap(({ type, value: text }) => {
      if (type === "group") return { gap: true };
      if (type === "integer" || type === "fraction") return [...text].map((digit) => ({ digit }));
      return { sign: type === "minusSign" ? "−" : text };
    });
}

/** From the middle of the track to where the wildest guess could stand. */
const REACH = 47;

/**
 * Where guesses stand on a track (0–100) that has the truth in its middle: too low on the left, too
 * high on the right. Whoever is as far off as is usual this time stands halfway to the end, so one
 * wild guess doesn't push all the others into a single spot.
 * @param {number[]} guesses
 * @param {number} truth
 * @returns {number[]}
 */
export function guessSpots(guesses, truth) {
  const off = guesses.map((guess) => guess - truth);
  const wrong = off
    .map(Math.abs)
    .filter((d) => d > 0)
    .sort((a, b) => a - b);
  const usual = wrong[Math.floor(wrong.length / 2)];
  return off.map((d) => (d ? 50 + (REACH * d) / (Math.abs(d) + usual) : 50));
}
