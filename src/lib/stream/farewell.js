/* ====================================================================
   WHAT IS LEFT OF A SHOW
   --------------------------------------------------------------------
   When it is ended, everything about its viewers is deleted. Before that the
   host can copy how it went, to post it somewhere. Who was best in the chat
   is only in there if the host asks for it: somebody may have won something.

   Pure and framework-free.
   ==================================================================== */

import { rankStandings } from "../model.js";

/** So many of the best viewers: enough for every prize. */
const BEST = 10;
/** Somebody may call themselves "@everyone". With something behind the @ that nobody sees, this calls for nobody. */
const calm = (name) => name.replaceAll("@", "@\u2060");

/**
 * @param {?{quiz: {title: string}, players: {name: string, score: number}[]}} game the show's last one, or none
 * @param {{name: string, points: number, place: number, hidden: boolean}[]} viewers the best first; [] = nobody asked
 * @param {{best: string}} words what stands above the viewers
 * @returns {string} "" = there is nothing to tell: nobody has got a point yet
 */
export function resultText(game, viewers, { best }) {
  const standings = rankStandings(game?.players);
  const table = standings.some(({ score }) => score)
    ? standings.map(({ place, name, score }) => `${place + 1}. ${calm(name)}: ${score}`)
    : [];
  const top = viewers
    .filter(({ hidden, points }) => !hidden && points > 0)
    .slice(0, BEST)
    .map(({ place, name, points }) => `${place}. ${calm(name)}: ${points}`);
  return [table.length ? [game.quiz.title, ...table] : [], top.length ? [best, ...top] : []]
    .filter((part) => part.length)
    .map((part) => part.filter(Boolean).join("\n"))
    .join("\n\n");
}
