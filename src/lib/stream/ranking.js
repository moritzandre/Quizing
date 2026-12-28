/* ====================================================================
   WHAT A VIEWER EARNS
   --------------------------------------------------------------------
   Besides the points of the chat, every viewer collects points of their
   own. Right answers are paid like those of a player: in full, and up to
   half as much again for being quick, by the clock of the viewer's own
   screen. That bonus is what makes copying useless, although everybody can
   read what the others have typed: without it, those who wait and copy fill
   half of the top ten (a simulation with 500 viewers says so).

   Guesses are paid by place, but in shares of the room, since hundreds may
   play: the best tenth gets everything, the best quarter half, the better
   half a quarter. A perfect guess always gets everything, and of two equal
   ones the earlier is ahead.

   Pure and framework-free.
   ==================================================================== */

import { haversineKm, speedPoints, spectrumScore } from "../model.js";
import { cellAt, cellMiddle } from "./mapGrid.js";

/** [up to this part of the room, this share of the points] */
const PLACES = [
  [0.1, 1],
  [0.25, 0.5],
  [0.5, 0.25],
];

/** How far off a guess is, 0 = it can't be better. */
const distance = {
  number: ({ value }, { answer }) => Math.abs(value - answer),
  map: ({ value }, { lat, lng }) => {
    if (value === cellAt(lat, lng)) return 0;
    const spot = cellMiddle(value);
    return haversineKm(spot.lat, spot.lng, lat, lng);
  },
};

/**
 * @param {ReturnType<ReturnType<typeof import("./ballot.js").openBallot>["people"]>} people
 * @param {object} question
 * @param {string} question.phase see `readVote`
 * @param {(ms: number) => number} question.worth what the question was worth at this moment of the show (a ladder pays
 *   less the longer it takes)
 * @param {{answer?: number, lat?: number, lng?: number, band?: number}} question.truth for guesses
 * @param {number} question.seconds how long the chat had
 * @param {(chat: string) => number} question.delayOf how far a channel is behind
 * @returns {Array<{user: string, name: string, chat: string, points: number, right: boolean, at: number}>} the best and
 *   quickest first; `at` = how long they took on their own screen (ms)
 */
export function rateViewers(people, { phase, worth, truth = {}, seconds, delayOf }) {
  const guess = distance[phase];
  const rows = people.map(({ user, name, chat, votes }) => {
    const vote = votes.find((v) => v.right) ?? votes.at(-1);
    const at = Math.max(0, vote.at - delayOf(chat) * 1000);
    const off = guess?.(vote, truth);
    return { user, name, chat, at, off, value: vote.value, right: guess ? off === 0 : vote.right };
  });
  const paid = (row, share) => {
    const full = worth(row.at) * share;
    return full > 0 ? speedPoints(Math.max(1, Math.round(full)), row.at, seconds) : 0;
  };
  const out = ({ user, name, chat, right, at }, points) => ({ user, name, chat, right: !!right, at, points });
  if (guess)
    return rows
      .sort((a, b) => a.off - b.off || a.at - b.at)
      .map((row, i) => {
        const place = PLACES.find(([part]) => i < Math.ceil(rows.length * part));
        return out(row, paid(row, row.right ? 1 : (place?.[1] ?? 0)));
      });
  const share = (row) =>
    phase === "slider" ? spectrumScore(row.value, truth.answer, 100, truth.band) / 100 : row.right ? 1 : 0;
  return rows
    .map((row) => out(phase === "slider" ? { ...row, right: share(row) === 1 } : row, paid(row, share(row))))
    .sort((a, b) => b.points - a.points || a.at - b.at);
}
