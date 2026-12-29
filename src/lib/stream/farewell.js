/* ====================================================================
   WHAT IS LEFT OF A SHOW
   --------------------------------------------------------------------
   When it is ended, everything about its viewers is deleted. Before that the
   host can copy how it went, to post it somewhere. Who was best in the chat
   is only in there if the host asks for it (somebody may have won something),
   or if there is hardly anything else to tell: "1. Chat: 30" is nothing that
   anybody would post.

   Pure and framework-free.
   ==================================================================== */

import { nextNonEmpty, rankStandings } from "../model.js";
import { today } from "./days.js";

/** So many of the best viewers: enough for every prize. */
const BEST = 10;
/** Somebody may call themselves "@everyone". With something behind the @ that nobody sees, this calls for nobody. */
const calm = (name) => name.replaceAll("@", "@\u2060");

/** From its second round on the chat knows a quiz, and so it does when a game is over. */
export const isPlayed = ({ quiz, stage, ri }) => stage === "end" || ri > nextNonEmpty(quiz, 0);

/**
 * On which day a show was. An evening may go on past midnight, and somebody may only copy its result the morning after:
 * what counts is the day that was written down in its second round.
 * @param {?object} game the show's last one, or none
 * @param {Record<string, string>} played by the ids of the quizzes, see `normalizeStudio`
 */
export const dayOf = (game, played) => (game && isPlayed(game) && played[game.quiz.id]) || today();

/**
 * @param {?{quiz: {title: string}, players: {name: string, score: number}[]}} game the show's last one, or none
 * @param {{name: string, points: number, place: number, hidden: boolean}[]} viewers the best first; [] = nobody asked
 * @param {{head?: string, best: string}} words the first line, and what stands above the viewers
 * @returns {string} "" = there is nothing to tell: nobody has got a point yet
 */
export function resultText(game, viewers, { head, best }) {
  const standings = rankStandings(game?.players);
  const table = standings.some(({ score }) => score)
    ? [game.quiz.title, ...standings.map(({ place, name, score }) => `${place + 1}. ${calm(name)}: ${score}`)]
    : [];
  const top = viewers
    .filter(({ hidden, points }) => !hidden && points > 0)
    .slice(0, BEST)
    .map(({ place, name, points }) => `${place}. ${calm(name)}: ${points}`);
  const [first, ...others] = [table, top.length ? [best, ...top] : []].filter((lines) => lines.length);
  if (!first) return "";
  return [[head, ...first], ...others].map((lines) => lines.filter(Boolean).join("\n")).join("\n\n");
}

/**
 * The same as it is offered, to be taken as it is.
 * @returns {{plain: string, named: string, usual: string}} without any viewer; with the best of them (the same text again
 *   if there is nobody to name); and the one of the two that somebody gets who doesn't say anything
 */
export function resultOf(game, viewers, words) {
  const plain = resultText(game, [], words);
  const named = resultText(game, viewers, words);
  return { plain, named, usual: plain && game.players.length > 1 ? plain : named };
}
