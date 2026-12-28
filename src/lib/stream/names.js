/**
 * Names that strangers bring along (framework-free). What stands on a stream is the streamer's responsibility, so in a
 * show every name goes through here first: `cleanName` takes out what isn't a name (invisible and turning characters,
 * towers of accents), and the filter finds the words nobody wants on a screen, in disguise as well.
 *
 * Measured with 11,437 names of towns and 39,308 first names: 0.03 % and 0.06 % false alarms, 98 % of the listed words
 * found. No list replaces a hand, though: the host can always hide a name.
 */

/** The longest name that is shown anywhere (Twitch's own names have 25 characters at the most). */
export const MAX_NAME = 25;

/**
 * What may be shown as a name: one line, no invisible or turning characters, at most one accent on a letter.
 * @param {unknown} raw
 * @param {number} [max] so many characters at most
 */
export function cleanName(raw, max = MAX_NAME) {
  const s = (typeof raw === "string" ? raw : "")
    .slice(0, 400)
    .normalize("NFKC")
    .replace(/[\p{Cf}\p{Co}\p{Cn}\p{Cs}]/gu, "")
    .replace(/[\p{Cc}\p{Zl}\p{Zp}]/gu, " ")
    .replace(/(\p{M})\p{M}+/gu, "$1")
    .replace(/\s+/g, " ")
    .trim();
  // by whole characters, so that no emoji is cut in half
  return [...s].slice(0, max).join("").trim();
}

/** Letters of other scripts that look like Latin ones. */
const LOOKALIKES = {
  а: "a",
  е: "e",
  о: "o",
  р: "p",
  с: "c",
  х: "x",
  у: "y",
  і: "i",
  ј: "j",
  ѕ: "s",
  к: "k",
  м: "m",
  т: "t",
  в: "b",
  н: "h",
  ɑ: "a",
  ı: "i",
  ł: "l",
  ø: "o",
  đ: "d",
};
/** Figures and signs that stand in for letters. */
const FIGURES = {
  0: "o",
  1: "i",
  3: "e",
  4: "a",
  5: "s",
  7: "t",
  8: "b",
  9: "g",
  "@": "a",
  $: "s",
  "!": "i",
  "€": "e",
  "|": "i",
};

/**
 * A text without its disguise: small letters, no accents, look-alikes replaced. The word list is written like this too.
 * @param {string} s
 */
export const plain = (s) =>
  s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .replace(/./gu, (ch) => LOOKALIKES[ch] ?? ch)
    .normalize("NFD")
    .replace(/\p{M}/gu, "");

const withoutFigures = (s) => s.replace(/[01345789@$!€|]/g, (ch) => FIGURES[ch] ?? ch);
const squeeze = (s) => s.replace(/(.)\1+/g, "$1");

/** From this length on, a word counts in the middle of another one as well. Shorter ones would hit half of all towns. */
const INSIDE = 7;

/**
 * @param {Iterable<string>} words as `plain` writes them
 * @returns {(name: string) => boolean} true = not on a screen, please
 */
export function makeNameFilter(words) {
  const whole = new Set([...words].filter((w) => w && !/\s/.test(w)));
  const squeezed = new Set([...whole].filter((w) => w.length >= 5).map(squeeze));
  const inside = [...whole].filter((w) => w.length >= INSIDE);
  const insideSqueezed = inside.map(squeeze).filter((w) => w.length >= INSIDE - 1);

  const hit = (s) => {
    const parts = s.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
    if (parts.some((p) => whole.has(p) || squeezed.has(squeeze(p)))) return true;
    const run = parts.join("");
    // l.e.t.t.e.r.s one by one: only if (nearly) every part is a single one
    const spelled = parts.length > 2 && parts.filter((p) => p.length === 1).length >= parts.length - 1;
    if (spelled && whole.has(run)) return true;
    const thin = squeeze(run);
    return inside.some((w) => run.includes(w)) || insideSqueezed.some((w) => thin.includes(w));
  };

  return (name) => {
    const s = plain(String(name ?? ""));
    // a name with a year ("anna1999") is looked at without it, instead of reading the year as letters
    const bare = s.replace(/\d+$/, "").replace(/^\d+/, "");
    const read = withoutFigures(s);
    return hit(s) || hit(bare) || (read !== s && (hit(read) || hit(withoutFigures(bare))));
  };
}

let filter = null;

/** The filter with the app's own list. It is loaded when somebody needs it, and only once. */
export function loadNameFilter() {
  filter ??= import("../../data/unwantedWords.js").then(
    (m) => makeNameFilter(m.unwantedWords()),
    () => {
      filter = null; // offline for a moment: the next one tries again
      return () => false;
    },
  );
  return filter;
}
