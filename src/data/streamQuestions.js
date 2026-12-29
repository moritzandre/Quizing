/* ====================================================================
   HOW THE QUIZZES FOR SHOWS ARE WRITTEN DOWN
   --------------------------------------------------------------------
   streamQuiz.js and the files beside it are made of the same few kinds of
   questions, and every text stands there twice, in German and in English:
   quiz content is not translated by the i18n catalogs. `t(german, english)`
   picks one of the two while a quiz is built, and `bothLanguages` builds it
   once for each.

   Whoever changes a question looks at what a chat would type. A message only
   counts if the whole of it is an answer (lib/stream/votes.js): an option in
   its own words, its letter or its place, a number with or without a unit
   that everybody knows. So the options of a question begin with different
   words, and `spellings` holds what people in a hurry make of a name.
   ==================================================================== */

/** Four options; `correct` counts from 0. */
export const choice = (id, q, options, correct, note) => ({ id, q, options, correct, note });

/** True or false, more or less: 0 is the first of the two. */
export const statement = (id, q, correct, note) => ({ id, q, correct, note });

/** A number to guess. (Years go without a unit.) */
export const amount = (id, q, answer, note, unit = "") => ({ id, q, answer, unit, note });

/** Something between 0 and 100 %, and what the two ends mean. Up to `band` beside it, a guess is as good as right. */
export const percent = (id, q, [left, right], target, band, note) => ({ id, q, left, right, target, band, note });

/**
 * The letters of the answer in another order, and how else it may be written: twelve ways at the most. (Capitals,
 * accents, spaces and hyphens don't matter anyway, see `foldTyped` in lib/model.js.)
 */
export const puzzle = (id, q, letters, answer, spellings, note) => ({
  id,
  q,
  letters,
  answer,
  accept: spellings.split(", "),
  note,
});

/** What each question of a round is worth. */
export const worth = (points, questions) => questions.map((q) => ({ ...q, points }));

/**
 * A quiz in both languages. It is the same quiz in both, down to the ids: whoever has chosen it in the studio and
 * switches the language still has it.
 * @param {(t: <T>(german: T, english: T) => T) => object} build
 * @returns {{de: object, en: object}}
 */
export const bothLanguages = (build) => ({
  de: build((german) => german),
  en: build((german, english) => english),
});
