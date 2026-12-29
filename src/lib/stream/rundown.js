/* ====================================================================
   WHAT A QUIZ BECOMES ON A STREAM
   --------------------------------------------------------------------
   Before a show the streamer wants to know what will be played, how long it
   takes, and what the chat has to do in it. Some rounds are left out, and so
   are the clips they haven't said "I may show this" to: studio.js does that
   (`showQuiz`), this tells it.

   Pictures are another matter. Whoever runs the server that one comes from
   sees the internet address of the streamer and of every guest, and can put
   something else in its place at any time. So servers that the app doesn't
   know have to be allowed first: the quiz may be a present from a viewer.

   Pure and framework-free.
   ==================================================================== */

import { answersTogether, countQuestions, num } from "../model.js";
import { chatPart } from "./chatRound.js";
import { foreignMedia, withoutMedia } from "./rights.js";
import { showQuiz } from "./studio.js";

/* ---- how long it takes ---- */

/** Seconds for a question, where no timer says it. What isn't in here climbs a ladder: hint by hint, or slice by slice. */
const THINKING = { whoknows: 100, toplist: 150, anythingle: 180, jeopardy: 30, classic: 30, image: 30, video: 35 };
const LADDER = 50;
const TOGETHER = 30;
/** Around every question: reading it out, the last votes, the answer, and a word about it. */
const AROUND = 15;
/** Around every round: what comes, how it is played, and the standings after it. */
const PER_ROUND = 40;
/** The countdown and the flight, the podium and the thanks. */
const PER_SHOW = 100;

const secondsOf = (round) => {
  const timer = round.type === "whoknows" ? 0 : num(round.timer, 0); // (there it is for every single answer)
  const thinking = timer || (answersTogether(round) ? TOGETHER : (THINKING[round.type] ?? LADDER));
  return PER_ROUND + countQuestions({ rounds: [round] }) * (AROUND + thinking);
};

/** About how many minutes a quiz takes, in steps of five. A guess, because nobody knows how much is talked. */
export const minutesOf = (quiz) =>
  Math.max(5, Math.round((PER_SHOW + quiz.rounds.reduce((sum, round) => sum + secondsOf(round), 0)) / 300) * 5);

/* ---- what the streamer may show ---- */

/* Both are kept in one list (`rights` in the settings), what is new in front, since it only holds so many. A clip is its
   place in a quiz, together with a mark of what was in that quiz at the time: after it has been edited, another clip may
   lie in the same place. A server is just its name, and counts for every quiz. */

/** Where the quizzes that come with the app have their pictures from. */
const KNOWN = ["flagcdn.com", "a.espncdn.com", "ddragon.leagueoflegends.com"];

/** A short number for a long text. */
const short = (text) => {
  let n = 5381;
  for (let i = 0; i < text.length; i++) n = (Math.imul(n, 33) ^ text.charCodeAt(i)) >>> 0;
  return n.toString(36);
};
/** Which addresses are where in a quiz. (One that was uploaded is as long as a book: its beginning will do.) */
const markOf = (quiz) =>
  `=${short(JSON.stringify(quiz.rounds, (key, value) => (typeof value !== "string" ? value : key === "url" ? value.slice(0, 300) : undefined)))}/`;

const change = (rights, some, yes) => [...(yes ? some : []), ...rights.filter((one) => !some.includes(one))];

/**
 * The clips somebody has cleared in this very quiz.
 * @param {object} quiz
 * @param {string[]} rights as they are kept in the settings
 * @returns {string[]} keys of `foreignMedia`
 */
export function clearedIn(quiz, rights) {
  const mark = markOf(quiz);
  return rights.filter((one) => one.startsWith(mark)).map((one) => one.slice(mark.length));
}

/**
 * The same with some more clips, or some fewer.
 * @param {object} quiz
 * @param {string[]} rights
 * @param {string[]} keys of `foreignMedia`
 * @param {boolean} yes
 * @returns {string[]} for the settings
 */
export function clear(quiz, rights, keys, yes) {
  const mark = markOf(quiz);
  return change(
    rights,
    keys.map((key) => mark + key),
    yes,
  );
}

/** Pictures from this server may be shown, or not any more. */
export const allow = (rights, server, yes) => change(rights, [server], yes);

/* ---- what the streamer leaves out this time ---- */

/**
 * A round is left out, or back in. That goes for this very quiz, and until it has been played (ShowRoom.jsx).
 * @param {object} quiz
 * @param {Record<string, string[]>} skip as it is kept in the settings: ids of rounds, by the id of their quiz
 * @param {string} id of the round
 * @param {boolean} out
 * @returns {Record<string, string[]>} for the settings
 */
export function leaveOut(quiz, skip, id, out) {
  const { [quiz.id]: before = [], ...others } = skip;
  // (a round may have been deleted since)
  const now = quiz.rounds.map((round) => round.id).filter((one) => (one === id ? out : before.includes(one)));
  return now.length ? { ...others, [quiz.id]: now } : others;
}

/* ---- what is played ---- */

/** The same quiz for a real show: without what the made-up chat of a rehearsal was asked. */
export const forReal = (quiz) => ({ ...quiz, rounds: quiz.rounds.filter(({ madeUp }) => !madeUp) });

/**
 * @param {object} quiz a valid one
 * @param {{way: string, seconds: number, rights: string[], skip?: Record<string, string[]>, extra?: object[]}} settings
 *   of the studio. What a chat was asked (`extra`) comes after the quiz, and only with guests: they haven't seen the
 *   answers, all others have
 * @returns {{quiz: object, minutes: number, many: number, forChat: number, lost: {clips: number, pictures: number},
 *   pictures: number, servers: {from: string, n: number, yes: boolean}[], rounds: {id: string, n: number, type: string,
 *   part: "votes"|"buzzer"|"crowd"|"out", gone: null|"table"|"media"|"skip", clips: object[]}[]}}
 *   `quiz` = as it will be played, `many` = its rounds, `forChat` = in how many of them the chat has something to do,
 *   `lost` = how many questions are left out because of their clips, or because of their pictures, `pictures` = so many
 *   from elsewhere are shown, `servers` = the unknown ones, with `n` pictures each, and `yes` if they are allowed.
 *   Of each round: `n` = the how-manieth it is in the quiz, `gone` = why it is left out ("table" = that is a
 *   conversation between people, "skip" = the streamer doesn't want it this time), `clips` = the foreign ones in it as
 *   `foreignMedia` lists them, each with `yes` = the streamer may show it. Nobody has to decide anything about the clips
 *   and pictures of a round that is skipped
 */
export function rundownOf(quiz, { way, seconds, rights, skip = {}, extra = [] }) {
  const cleared = clearedIn(quiz, rights);
  const isKnown = (server) => KNOWN.includes(server);
  const media = foreignMedia(quiz).map((one) => {
    const { key, kind, from, risky } = one;
    return {
      ...one,
      yes: risky ? cleared.includes(key) : kind !== "picture" || isKnown(from) || rights.includes(from),
    };
  });
  const without = (some) =>
    withoutMedia(
      quiz,
      some.map(({ key }) => key),
    );
  const lostTo = (some) => countQuestions(quiz) - countQuestions(without(some));
  const left = without(media.filter(({ yes }) => !yes));
  // (whatever is still in there may be shown)
  const own = showQuiz(left, { way, seconds, rights: foreignMedia(left).map(({ key }) => key) });
  // One round always stays: all but one for the table may have been left out, and now there are no guests.
  const wanted = own.rounds.filter(({ id }) => !skip[quiz.id]?.includes(id));
  const skipped = wanted.length ? own.rounds.filter((round) => !wanted.includes(round)).map(({ id }) => id) : [];
  const asked = way === "guests" ? extra : [];
  const played = { ...own, rounds: [...own.rounds.filter(({ id }) => !skipped.includes(id)), ...asked] };

  const matters = media.filter(({ ri }) => !skipped.includes(quiz.rounds[ri].id));
  const off = matters.filter(({ yes }) => !yes);
  const rounds = [...quiz.rounds, ...asked].map((round, ri) => {
    const part = chatPart(round);
    const isIn = played.rounds.some(({ id }) => id === round.id);
    const why = way !== "guests" && part === "out" ? "table" : "media";
    return {
      id: round.id,
      n: ri + 1,
      type: round.type,
      part,
      gone: isIn ? null : skipped.includes(round.id) ? "skip" : why,
      clips: matters.filter((one) => one.ri === ri && one.risky),
    };
  });
  const pictures = matters.filter(({ kind }) => kind === "picture");
  const unknown = pictures.filter(({ from }) => !isKnown(from));
  return {
    quiz: played,
    minutes: minutesOf(played),
    many: played.rounds.length,
    forChat: rounds.filter(({ gone, part }) => !gone && part !== "out").length,
    lost: { clips: lostTo(off.filter(({ risky }) => risky)), pictures: lostTo(off.filter(({ risky }) => !risky)) },
    pictures: pictures.filter(({ yes }) => yes).length,
    servers: [...new Set(unknown.map(({ from }) => from))].map((from) => ({
      from,
      n: unknown.filter((one) => one.from === from).length,
      yes: rights.includes(from),
    })),
    rounds,
  };
}
