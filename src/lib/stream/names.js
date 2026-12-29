/**
 * Names that strangers bring along (framework-free). What stands on a stream is the streamer's responsibility, so in a
 * show every name goes through here first: `cleanName` takes out what isn't a name (invisible and turning characters,
 * towers of accents), and the filter finds the words nobody wants on a screen, in disguise as well.
 *
 * Measured with 11,444 names of towns and 37,674 first names: nothing and 0.02 % refused by mistake. No list replaces a
 * hand, though: the host can always hide a name.
 */

/** The longest name that is shown anywhere (Twitch's own names have 25 characters at the most). */
export const MAX_NAME = 25;

/** Whatever has no shape of its own, or is only there to turn others round. */
const UNSEEN = /[\p{Cf}\p{Co}\p{Cn}\p{Cs}\p{Default_Ignorable_Code_Point}\u2800]/gu;
/** Signs that don't belong into a name: swastikas, and some that are as wide as a whole line. */
const UNFIT = /[\u5350\u534D\u0FD5-\u0FD8\uFDFD\u{12000}-\u{1254F}]/gu;
/** A name has at least one letter, figure or emoji. */
const SOMETHING = /[\p{L}\p{N}\p{Extended_Pictographic}\p{Regional_Indicator}]/u;

/**
 * What may be shown as a name: one line, no invisible or turning characters, at most one accent on a letter.
 * @param {unknown} raw
 * @param {number} [max] so many characters at most
 * @returns {string} "" = there is nothing to be seen in it
 */
export function cleanName(raw, max = MAX_NAME) {
  const s = (typeof raw === "string" ? raw : "")
    .slice(0, 400)
    .normalize("NFKC")
    .replace(UNSEEN, "")
    .replace(UNFIT, "")
    .replace(/[\p{Cc}\p{Zl}\p{Zp}]/gu, " ")
    .replace(/(\p{M})\p{M}+/gu, "$1")
    .replace(/\s+/g, " ")
    .trim();
  // by whole characters, so that no emoji is cut in half
  const name = [...s].slice(0, max).join("").trim();
  return SOMETHING.test(name) ? name : "";
}

/** Letters that look like Latin ones, each before the one it looks like: Cyrillic, Greek, small capitals, odd ones. */
const LOOKALIKES = new Map(
  [
    "аaеeоoрpсcхxуyіiјjѕsкkмmтtвbнhгrєeһhԁdԛqԝw",
    "αaβbγyεeηnιiκkνvοoρpςcτtυuχxωwϝfϲc",
    "ᴀaʙbᴄcᴅdᴇeꜰfɢgʜhɪiᴊjᴋkʟlᴍmɴnᴏoᴘpʀrꜱsᴛtᴜuᴠvᴡwʏyᴢz",
    "ɑaıiłløođdƒfʄfɡg",
  ].flatMap((pairs) => pairs.match(/../gu).map((pair) => [...pair])),
);
/** Where the alphabets begin that stand in circles, in boxes, and in the flags of countries. */
const DRESSED_UP = [0x1f150, 0x1f170, 0x1f1e6];
const letterOf = (ch) => {
  const code = ch.codePointAt(0);
  const a = DRESSED_UP.find((first) => code >= first && code < first + 26);
  return a ? String.fromCharCode(97 + code - a) : (LOOKALIKES.get(ch) ?? ch);
};

/** Figures and signs that stand in for letters. */
const FIGURES = {
  0: "o",
  1: "i",
  3: "e",
  4: "a",
  5: "s",
  6: "g",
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
 * A text without its disguise: small letters, no accents, look-alikes replaced. The word lists are written like this too.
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
    .replace(/./gu, letterOf)
    .normalize("NFD")
    .replace(/\p{M}/gu, "");

const withoutFigures = (s) => s.replace(/[013456789@$!€|]/g, (ch) => FIGURES[ch] ?? ch);
const squeeze = (s) => s.replace(/(.)\1+/g, "$1");

/** From this length on, a word counts in the middle of a name as well. Shorter ones would hit half of all towns. */
const INSIDE = 7;

/** Figures that say something to those who mean it. */
const NUMBERS = /(?:^|\D)(?:14\D?88|88\D?14)(?:\D|$)|(?:^|[^a-z])hh[^a-z\d]?88(?:\D|$)/;

const VOWELS = "aeiou";
const alike = (s) => s.replace(/l/g, "i");

/**
 * Does a word begin at this place of a text? Its letters may be repeated, and a vowel may be a *.
 * @param {[string, number][]} runs the word: each letter, and how often it stands there in a row
 * @returns {?[number, number]} the places where it may end: [the first, the last]
 */
function reach(runs, s, from) {
  let least = from;
  let at = from;
  for (const [ch, times] of runs) {
    least = at + times;
    while (s[at] === ch || (s[at] === "*" && VOWELS.includes(ch))) at++;
    if (at < least) return null;
  }
  return [least, at];
}

/**
 * For words that count wherever they stand: in the middle of a name, in pieces, with letters that are repeated, with an l
 * for an i or a * for a vowel. Two parts of a name that only happen to have one between them are left alone.
 * (One big regular expression would do as well, but a browser needs up to a second to get it ready.)
 */
function findAnywhere(words, harmless) {
  const byLetter = new Map([["*", []]]); // the words by what they begin with
  for (const word of words) {
    const runs = [...alike(word).matchAll(/(.)\1*/gu)].map(([run, ch]) => [ch, run.length / ch.length]);
    const [[first]] = runs;
    if (!byLetter.has(first)) byLetter.set(first, []);
    for (const ch of VOWELS.includes(first) ? [first, "*"] : [first]) byLetter.get(ch).push(runs);
  }
  const someAt = (s, at, isFine) =>
    (byLetter.get(s[at]) ?? []).some((runs) => {
      const ends = reach(runs, s, at);
      return !!ends && isFine(ends);
    });

  return (s) => {
    const parts = harmless
      .reduce((left, word) => left.replaceAll(word, "."), s)
      .split(/[^\p{L}\p{N}*]+/u)
      .filter(Boolean)
      .map(alike);
    for (const part of parts) for (let at = 0; at < part.length; at++) if (someAt(part, at, () => true)) return true;

    // in pieces: from the beginning of a part to the end of another one, a plural at the most behind it
    const whole = parts.join("");
    const edges = new Set([0]);
    let length = 0;
    for (const part of parts) edges.add((length += part.length));
    const isEnd = ([least, most]) => {
      for (let end = least; end <= most; end++)
        if (edges.has(end) || (whole[end] === "s" && edges.has(end + 1))) return true;
      return false;
    };
    return parts.length > 1 && [...edges].some((at) => someAt(whole, at, isEnd));
  };
}

/**
 * @param {Iterable<string>} words as `plain` writes them
 * @param {{anywhere?: string[], harmless?: string[]}} [more] `anywhere` = words that count in the middle of others as well,
 *   however short they are; `harmless` = words of their own that look as if they were one of these
 * @returns {(name: string) => boolean} true = not on a screen, please
 */
export function makeNameFilter(words, { anywhere = [], harmless = [] } = {}) {
  const whole = new Set([...words].filter((w) => w && !/\s/.test(w)));
  const squeezed = new Set([...whole].filter((w) => w.length >= 5).map(squeeze));
  const long = [...whole].filter((w) => w.length >= INSIDE && /^[\p{L}\p{N}]+$/u.test(w));
  const isAnywhere = findAnywhere([...anywhere, ...long], harmless);
  const fine = new Set(harmless);

  const hit = (s) => {
    const parts = s.split(/[^\p{L}\p{N}]+/u).filter((part) => part && !fine.has(part));
    if (parts.some((p) => whole.has(p) || squeezed.has(squeeze(p)))) return true;
    // l.e.t.t.e.r.s one by one: only if (nearly) every part is a single one
    const spelled = parts.length > 2 && parts.filter((p) => p.length === 1).length >= parts.length - 1;
    return (spelled && whole.has(parts.join(""))) || isAnywhere(s);
  };

  return (name) => {
    const s = plain(String(name ?? ""));
    // a name with a year ("anna1999") is looked at without it, instead of reading the year as letters
    const bare = s.replace(/\d+$/, "").replace(/^\d+/, "");
    const read = withoutFigures(s);
    return NUMBERS.test(s) || hit(s) || hit(bare) || (read !== s && (hit(read) || hit(withoutFigures(bare))));
  };
}

/** Letters, figures, the * for a vowel, and a space for all the rest. (Expressions that have to know all the letters of
 * the world themselves take a browser a hundred times as long to get ready.) */
const spaced = (s) => s.replace(/[^\p{L}\p{N}*]+/gu, " ");
/** Next to a letter is no other letter, and next to a figure no other figure: here something begins, or ends. */
const kindOf = (ch) => (/\d/.test(ch) ? "[0-9]" : "[^0-9 *]");
const some = (ch, times) => `${VOWELS.includes(ch) ? `[${ch}*]` : ch}{${times},}`;
const STARS = "*".repeat(6);

/** One of the host's own words, or several that belong together, as an expression (see `ownWords`). */
function expressionOf(parts, inside) {
  const all = [...parts.join("")];
  const together = parts.map((part) => part.replace(/(.)\1*/gu, (run, ch) => some(ch, [...run].length))).join(" ?");
  const inPieces = all.map((ch) => some(ch, 1)).join(" ?");
  const alone = (what) => `(?<!${kindOf(all[0])})(?:${what})(?!${kindOf(all.at(-1))})`;
  return new RegExp(all.length < inside ? alone(inPieces) : `${together}|${alone(inPieces)}`, "u");
}

/**
 * What the host never wants to read on a screen: their real name, their town. One thing per line (or between commas), and
 * what stands in a line belongs together: "Eva Berg" hides "TheEvaBergFan", "berg.eva" and "3va_b3rg", but neither "Eva"
 * nor "Bergziege". Better one too many than one too few: the host can show a name after all, but can't take it back.
 * @param {unknown} text as it was typed
 * @param {{inside?: number}} [how] from how many letters on it also counts in the middle of other words
 * @returns {(said: string) => boolean} true = not on a screen, please
 */
export function ownWords(text, { inside = 3 } = {}) {
  // (a * may be any vowel. In a long row of them, a browser would try every way of sharing them out, for seconds)
  const read = (s) => [plain(s), withoutFigures(plain(s))].map((look) => spaced(alike(look)).replace(/\*{7,}/g, STARS));
  const known = new Map();
  for (const line of String(text ?? "").split(/[\n,;]+/)) {
    // (an umlaut is written as two letters, or without its dots)
    for (const look of [line, line.normalize("NFD").replace(/\p{M}/gu, "")].flatMap(read)) {
      const parts = look.split(/[ *]+/).filter(Boolean);
      const orders = parts.length === 2 ? [parts, [...parts].reverse()] : [parts];
      if (parts.length) for (const order of orders) known.set(order.join(" "), order);
    }
  }
  const expressions = [...known.values()].map((parts) => expressionOf(parts, inside));
  return (said) => {
    const looks = expressions.length ? read(String(said ?? "")) : [];
    return expressions.some((one) => looks.some((look) => one.test(look)));
  };
}

/** Does a name lead somewhere else, or call for somebody? Those are "discord.gg/aBc" and "@everyone", but not "Dr. Mia". */
export const leadsAway = (name) => /@|:\/\/|[\p{L}\d-]\.\p{L}{2,}/u.test(name);

/** So long (ms) until the list is asked for again, if it couldn't be loaded. */
const AGAIN = 10_000;
const load = () =>
  import("../../data/unwantedWords.js").then(
    ({ HARMLESS, unwantedWords, wordsAnywhere }) =>
      makeNameFilter(unwantedWords(), { anywhere: wordsAnywhere(), harmless: HARMLESS }),
    () => new Promise((resolve) => setTimeout(() => resolve(load()), AGAIN)),
  );
let filter = null;

/**
 * The filter with the app's own lists. They are loaded when somebody needs them, and only once. Until they are there,
 * nobody can say which names are fine: better show none.
 * @returns {Promise<(name: string) => boolean>} see `makeNameFilter`
 */
export const loadNameFilter = () => (filter ??= load());
