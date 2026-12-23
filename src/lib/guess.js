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
 * A number the way somebody types it: with the decimal sign of the language, but nothing between the digits.
 * @param {number} value
 * @param {string} [lang]
 */
export const plainNumber = (value, lang = "en") =>
  Number.isFinite(value)
    ? new Intl.NumberFormat(lang, { useGrouping: false, maximumFractionDigits: 6 }).format(value)
    : "";

/** Groups of three digits behind the first few: 4.000 or 1,250,000 (but not 0.125). */
const GROUPS = /^(-?[1-9]\d{0,2})((?:\.\d{3})+|(?:,\d{3})+)(?!\d)/;

/**
 * The number somebody has typed, whichever way they write it: "4.000", "4,000" and "4 000" are all four
 * thousand, "3,5" and "3.5" three and a half.
 * @param {string} text
 * @param {string} [lang]
 * @returns {number|null} null as long as it is none.
 */
export function readNumber(text, lang = "en") {
  const typed = String(text ?? "")
    .replace(/[\s'’]/g, "")
    .replace(/^[−–]/, "-")
    .replace(/^\+/, "");
  const plain = typed.replace(GROUPS, (all, head, groups, at, whole) => {
    // "3,142" could be both. Where the comma starts the decimals it does so here, too, unless nobody
    // would write them like that (4,000).
    const decimals =
      all === whole && groups.length === 4 && !groups.endsWith("0") && plainNumber(0.5, lang)[1] === groups[0];
    return decimals ? all : head + groups.replace(/\D/g, "");
  });
  const value = /^-?(\d+[.,]?\d*|[.,]\d+)$/.test(plain) ? +plain.replace(",", ".") : NaN;
  return Number.isFinite(value) ? value : null;
}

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
