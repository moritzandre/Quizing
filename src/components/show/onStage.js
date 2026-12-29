/* ====================================================================
   WHAT THE STAGE OF A SHOW HAS TO SAY
   --------------------------------------------------------------------
   Decided here, drawn by SeatStage.jsx (for guests) and BigStage.jsx (for
   viewers): how a round is played when a chat takes part, what the votes
   come to, who had it.

   Pure. Texts come out as the names they have in i18n/show/stage.js.
   ==================================================================== */

import {
  BATCH_NATIVE_INPUT,
  FACE_DOWN,
  HOST_DEVICE,
  chatDevice,
  mediaSource,
  onlyHeard,
  openCards,
} from "../../lib/model.js";
import { chatPart } from "../../lib/stream/chatRound.js";

/** What `live` says about the question that is on. (It can be a moment behind `present`, or ahead of it.) */
export const nowOf = ({ present, live }) => (!live?.qKey || live.qKey === present?.qKey ? live : null);

/**
 * What the stage goes by. If the next question brings a large picture along, there is news of it before it is there itself:
 * until then, what was last said about the old one still holds.
 * @param {?object} last what it has gone by so far
 */
export const newsFor = (last, { present, live }) =>
  nowOf({ present, live }) ?? (last && last.qKey === present?.qKey ? last : live);

/** The hints or clues that are open, or what a jeopardy tile has to show. (The next one may be open already, but still on
    its way.) */
export const cardsOf = ({ roundType, q }, now) =>
  openCards(roundType, q, now?.review ? Infinity : (now?.hintsShown ?? 1)).filter((one) => one !== FACE_DOWN);

/** Is there something to see in a clip? (Only the sound of a file can be played backwards.) */
export const isFilm = ({ url, audioOnly, reverse }) =>
  !onlyHeard({ url, audioOnly }) && !(reverse && mediaSource(url)?.kind === "file");

/** Changes whenever there is more (or less) to see of a question: an answer, a hint, a guess, a bid. */
export function contentOf(present, now) {
  if (!now) return "";
  const { revealed, whoknows: bid, anythingle: any, toplist: top, reveal, review } = now;
  return JSON.stringify([
    revealed,
    review,
    cardsOf(present, now).length,
    bid && [bid.phase, bid.winnerId, bid.claimed, bid.picked.length, bid.showAll],
    any && [any.guesses.length, any.active?.name, !!any.quote, !!any.colors, any.solvedBy?.name],
    top && [top.found.length, top.active?.name],
    reveal?.results?.length,
  ]);
}

/** Those in the cast whose chats play: a chat with a row of its own, or a streamer who shares one with it (`together`). */
export const chatsOf = ({ show }) => show?.cast.filter((one) => (one.chat || one.together) && !one.off) ?? [];

/** Does any chat play in this show? */
export const chatsPlay = (room) => !!room.live?.show?.chats.length || chatsOf(room).length > 0;

/** Is this picture the host's? A guest who streams, too, has one of their own (then `mine` says whose it is). */
export const isHosts = ({ mine }) => !mine || mine === HOST_DEVICE;

/** The channel whose viewers read along here: the host's, or on the stream of a guest, theirs. */
export const channelHere = (room) =>
  room.show?.cast.find((one) => (isHosts(room) ? one.host : one.id === room.mine))?.channel ?? null;

/** Does the chat that reads along here play? It may also be one that only watches, while others play. */
export const isInvited = (room) => chatsOf(room).some(({ channel }) => channel && channel === channelHere(room));

/** Is there anybody who answers by themselves, and not only a chat? */
export const peoplePlay = ({ show }) => !!show?.cast.some((one) => !one.chat && !one.asks);

/**
 * Whose chat this is, if its name says so: "Mara" for "Mara's chat", and null for "The chat" (or for somebody who isn't one).
 * @param {{id: string, name: string}} chat one of `live.standings`
 * @returns {?string}
 */
export const streamerOf = ({ show }, chat) =>
  show?.cast.find((one) => !one.chat && one.name && chatDevice(one.channel) === chat.id && chat.name.includes(one.name))
    ?.name ?? null;

/** The standings, and whose each chat is (`streamer`). Next to its face, a sign and "Mara" say as much as "Mara's chat". */
export const standingsOf = (room) =>
  (room.live?.standings ?? []).map((one) => ({ ...one, streamer: streamerOf(room, one) }));

/** What a chat does in a round that isn't about what stands in front of the options: `show.stage.chat.<…>`. */
const CHAT_DOES = {
  truefalse: "truefalse",
  higherlower: "higherlower",
  number: "number",
  spectrum: "slider",
  map: "map",
  typeit: "text",
  crowdsays: "crowd",
};

/**
 * How a round is played, for its intro.
 * @param {{roundType: string, roundReveal: string}} present
 * @param {boolean} chats does any chat play?
 * @returns {string[]} one or two sentences
 */
export function howTo({ roundType, roundReveal }, chats) {
  const native = BATCH_NATIVE_INPUT.includes(roundType);
  // (a round for the buzzer where the answers only come at the end: nobody races any more, everybody writes)
  const written = roundReveal === "end" && !native;
  const part = chatPart({ type: roundType, reveal: roundReveal });
  const does = part === "buzzer" ? "buzz" : written ? "text" : (CHAT_DOES[roundType] ?? "choice");
  return [
    `show.stage.how.${written ? "batch" : roundType}`,
    ...(chats && part !== "out" ? [`show.stage.chat.${does}`] : []),
  ];
}

/** Whole percentages that come to 100 together; null if there is nothing to divide. */
export function percentages(counts) {
  const all = counts.reduce((sum, n) => sum + n, 0);
  if (!all) return null;
  const exact = counts.map((n) => (n / all) * 100);
  const whole = exact.map(Math.floor);
  let left = 100 - whole.reduce((sum, n) => sum + n, 0);
  // what is missing goes to those who have lost the most by rounding
  for (const i of exact.map((_, k) => k).sort((a, b) => exact[b] - whole[b] - (exact[a] - whole[a]))) {
    if (left-- <= 0) break;
    whole[i] += 1;
  }
  return whole;
}

/**
 * What all viewers together have voted for, in percent per option. Which chat chose what is to be seen by the faces, so
 * the bars belong to everybody.
 * @param {?{chats: Array<{counts: ?number[]}>}} show `live.show`
 * @param {number} options how many there are
 * @returns {?number[]} null as long as nobody may know, or if nobody has voted
 */
export function votesFor(show, options) {
  const counts = (show?.chats ?? []).map((chat) => chat.counts).filter(Boolean);
  if (!counts.length) return null;
  return percentages(Array.from({ length: options }, (_, i) => counts.reduce((sum, one) => sum + (one[i] ?? 0), 0)));
}

/**
 * The ends of a scale, for those who can only type where on it something is: with the numbers they stand for, unless the
 * author has written numbers there.
 * @param {string} left
 * @param {string} right
 * @returns {[string, string]}
 */
export const numbered = (left, right) =>
  /\d/.test(left + right) ? [left, right] : [`0 · ${left}`.trim(), `${right} · 100`.trim()];

/**
 * Who said what, now that the answer is out: people and chats, the best first. (A chat that shares a row of the scores with
 * its streamer has none of its own, but it has said something as well. Nor has one of which most have typed something
 * wrong: what that was is nobody's business, but some of them may have known it.)
 * @param {?object} now `live`, as far as it is about this question
 * @returns {Array<{id: string, name: string, color: string, emoji: string, said: number|string, pts: number, off: ?number,
 *   place: number, chat: ?object}>} `place` = how many were better, `chat` = its entry in `live.show.chats`
 */
export function voicesOf(now) {
  if (!now?.revealed) return [];
  const rows = now.reveal?.results ?? [];
  const chats = now.show?.chats ?? [];
  const known = rows.flatMap((row) => {
    const who = now.standings.find((one) => one.id === row.id);
    if (!who) return [];
    const place = rows.filter((other) => other.pts > row.pts).length;
    const { name, color, emoji } = who;
    const { said, pts, off } = row;
    return [
      { id: row.id, name, color, emoji, said, pts, off, place, chat: chats.find((one) => one.id === row.id) ?? null },
    ];
  });
  const others = chats
    .filter((chat) => (chat.value !== null || chat.share > 0) && !known.some((one) => one.id === chat.id))
    .map((chat) => {
      const { id, name, color, value } = chat;
      return { id, name, color, emoji: "chat", said: value ?? "", pts: 0, off: null, place: rows.length, chat };
    });
  return [...known, ...others];
}
