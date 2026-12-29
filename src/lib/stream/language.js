/* ====================================================================
   WHICH LANGUAGE A QUIZ IS IN
   --------------------------------------------------------------------
   Nobody has ever been asked that, so it goes by the small words that every
   sentence is full of. If there are too few of them, or some of each, it says
   nothing: no mark in the list is better than a wrong one.

   Pure and framework-free.
   ==================================================================== */

/** Words that mean nothing, or are never used, in the other language ("was" is a word in both). */
const WORDS = {
  de: "der das ein eine einen einem und ist sind wie viele viel wer welche welcher welches nicht von für mit auf zu im dem wurde sich auch bei nach aus oder mehr weniger als",
  en: "the of and is are how many much what which who with for to on it that by from or more than does did has have this you",
};
/** So many different ones it takes, … */
const ENOUGH = 4;
/** … and so many times as many as of the other language: a German quiz about films has English titles in it. */
const CLEARLY = 2;

/** Everything in a quiz that is said in whole sentences. (An answer is often a name.) */
const textsIn = (thing) =>
  Object.entries(thing).flatMap(([key, value]) => {
    if (typeof value === "string") return ["q", "title", "note"].includes(key) ? [value] : [];
    return value && typeof value === "object" ? textsIn(value) : [];
  });

/**
 * @param {object} quiz
 * @returns {?("de"|"en")} null = hard to say
 */
export function languageOf(quiz) {
  const text = textsIn(quiz).join(" ").toLowerCase();
  const said = new Set(text.split(/\P{L}+/u));
  const count = (lang) => WORDS[lang].split(" ").filter((word) => said.has(word)).length;
  const [first, second] = ["de", "en"].map((lang) => ({ lang, n: count(lang) })).sort((a, b) => b.n - a.n);
  return first.n >= ENOUGH && first.n >= second.n * CLEARLY ? first.lang : null;
}
