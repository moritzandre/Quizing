/* ====================================================================
   WHAT PEOPLE WILL TELL EACH OTHER ABOUT
   --------------------------------------------------------------------
   Now and then a chat does something that deserves three seconds of the
   whole picture. Here it is found out whether it just has, from the scores
   before and after an answer and from what the chats have said to it.

   At most one thing at a time, the rarest one: when a chat overtakes its
   streamer and leads with that, nobody needs to hear both. That a chat has
   the buzzer isn't found here: the game says so at once, long before there
   are any points for it.

   Pure and framework-free.
   ==================================================================== */

import { isChat, leadersOf, rankStandings } from "../model.js";

/** It takes so many viewers … */
const ENOUGH = 5;
/** … of whom at most this share was right, to say that they were wrong all together. */
const HARDLY_ANY = 0.1;

/** Who is ahead of everybody else, if anybody is. */
const leaderOf = (players) => {
  const leaders = leadersOf(rankStandings(players));
  return leaders.length === 1 ? leaders[0].id : null;
};

/**
 * @param {object} news
 * @param {Array<{id: string, score: number, chat?: string}>} news.before everybody who plays, before the answer was out
 * @param {Array<{id: string, score: number, chat?: string}>} news.after … and now
 * @param {Record<string, {voters: object, right: object}>} [news.ready] what the chats have said, see chats.js
 * @param {?string} [news.revealedKey] the key of the question that has been answered
 * @param {boolean} [news.ended] the game is over
 * @returns {?{kind: "wins"|"overtakes"|"lead"|"allWrong", chat: string}} `chat` = `chat:<login>`
 */
export function momentAfter({ before, after, ready = {}, revealedKey = null, ended = false }) {
  const tell = (kind, chat) => (chat ? { kind, chat } : null);
  const ranked = rankStandings(after);
  if (ended) return tell("wins", leadersOf(ranked).find(isChat)?.id);

  const chats = ranked.filter(isChat); // the best one first
  const people = after.filter((player) => !isChat(player));
  const scores = new Map(before.map(({ id, score }) => [id, score]));
  const wasBehind = (chat, one) => scores.get(chat.id) < scores.get(one.id);
  const overtakes = chats.find((chat) => people.some((one) => wasBehind(chat, one) && chat.score > one.score));

  const leader = leaderOf(after);
  const leads = leader !== leaderOf(before) && chats.find(({ id }) => id === leader);

  const { voters = {}, right = {} } = ready[revealedKey] ?? {};
  const [wrong] = Object.keys(voters)
    .filter((id) => voters[id] >= ENOUGH && right[id] <= HARDLY_ANY)
    .sort((a, b) => voters[b] - voters[a]);

  return tell("overtakes", overtakes?.id) ?? tell("lead", leads?.id) ?? tell("allWrong", wrong);
}
