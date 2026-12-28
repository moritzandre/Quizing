/* ====================================================================
   WHAT A CHAT DOES IN A ROUND
   --------------------------------------------------------------------
   The bridge between a quiz and a ballot: how a chat takes part in a kind
   of round, what it is asked, what would be right, and which letters or
   digits stand in front of the options.

   Pure and framework-free.
   ==================================================================== */

import { BINARY_TYPES, HOST_RUN_TYPES, answersTogether, batchAnswerText, str } from "../model.js";

/**
 * How a chat takes part in a round: it answers with everybody else ("votes"), it races for the buzzer ("buzzer"), it is
 * the crowd whose opinion is asked and scores nothing itself ("crowd"), or it watches ("out"), because that round is a
 * conversation at the table.
 */
export function chatPart(round) {
  if (!round || HOST_RUN_TYPES.includes(round.type)) return "out";
  if (round.type === "crowdsays") return "crowd";
  return answersTogether(round) ? "votes" : "buzzer";
}

/** In how many rounds of a quiz a chat has something to do. */
export const roundsForChat = (quiz) => quiz.rounds.filter((round) => chatPart(round) !== "out").length;

/** A short form that the author has put behind an answer: "Teamfight Tactics (TFT)". */
const SHORT = /\(([\p{Lu}\p{N}]{2,6})\)/u;
const EITHER = /\s+(?:\/|\||oder|or)\s+/i;
const DASH = /\s+[-–—]\s+/;

/**
 * Everything that is right for a question where words are typed. Authors write for a host who reads and nods: "Books (the
 * Christmas flood)", "Coke / Cola", "Queen – Bohemian Rhapsody". A viewer types a part of that.
 * @param {string} type the round's
 * @param {object} q
 * @returns {string[]} the first one is how the answer is called on the screens
 */
export function rightAnswers(type, q) {
  const written = str(type === "typeit" || type === "jeopardy" ? q?.answer : batchAnswerText(type, q)).trim();
  if (!written) return [];
  const plain = written.replace(/\s*\([^)]*\)/g, "").trim() || written;
  const parts = plain.split(EITHER);
  const song = type === "clip" || type === "video" ? parts.flatMap((part) => part.split(DASH)) : [];
  const own = Array.isArray(q.accept) ? q.accept : [];
  return [...new Set([plain, ...parts, ...song, written, SHORT.exec(written)?.[1], ...own].filter(Boolean))];
}

const PHASES = { map: "map", number: "number", spectrum: "slider", crowdsays: "choice" };

/**
 * A question the way `readVote` and `openBallot` want it.
 * @param {object} round
 * @param {object} q
 * @param {{options?: string[], lang?: string}} [more] `options` = as they stand on the screen (true/false has its words
 *   from the language of the page)
 * @returns {?object} null = a chat has nothing to do here
 */
export function chatAsked(round, q, { options = q?.options, lang = "en" } = {}) {
  const part = chatPart(round);
  if (part === "out" || !q) return null;
  const { type } = round;
  if (BINARY_TYPES.includes(type)) return { phase: "choice", type, options, correct: q.correct };
  const phase = PHASES[type] ?? (part === "votes" ? "text" : "buzz");
  if (phase === "choice") return { phase, type, options };
  if (phase === "text" || phase === "buzz") return { phase, type, answers: rightAnswers(type, q), lang };
  return { phase, type, unit: str(q.unit), lang };
}

/** What a guess is measured by, for the viewers' own points (ranking.js). */
export function chatTruth(round, q) {
  if (round.type === "map") return { lat: q.lat, lng: q.lng };
  return round.type === "spectrum" ? { answer: q.target, band: q.band } : { answer: q.answer };
}

const LETTERS = "ABCDEFGH";

/**
 * What stands in front of the options: letters at one question, digits at the next. Twitch swallows a message that is
 * the same as the one its author sent less than half a minute ago, so somebody who thinks "B" twice in a row would vote
 * only once. (Both always count, whatever is on the screen.) Options that begin with a digit, or are a letter themselves,
 * decide it.
 * @param {string[]} options
 * @param {number} qi the how-manieth question of its round it is
 */
export function optionSigns(options, qi) {
  const looksLike = (sign) => options.some((o) => sign.test(str(o).trim()));
  const digits = looksLike(/^[a-h]$/i) || (qi % 2 === 1 && !looksLike(/^\d/));
  return options.map((_, i) => (digits ? String(i + 1) : LETTERS[i]));
}
