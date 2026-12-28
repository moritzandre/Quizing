/* ====================================================================
   WHAT A QUIZ BECOMES ON A STREAM
   --------------------------------------------------------------------
   Before a show the streamer wants to know what will be played, how long it
   takes, and what the chat has to do in it. Some rounds are left out, and so
   are the clips they haven't said "I may show this" to: studio.js does that
   (`showQuiz`), this tells it.

   What they may show is kept as the clips' places in the quiz. After it has
   been edited, another clip may lie in the same place; so a mark of what
   they have really looked at is kept along with it.

   Pure and framework-free.
   ==================================================================== */

import { answersTogether, countQuestions, num } from "../model.js";
import { chatPart } from "./chatRound.js";
import { foreignMedia } from "./rights.js";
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

/** A short number for a long text. */
const short = (text) => {
  let n = 5381;
  for (let i = 0; i < text.length; i++) n = (Math.imul(n, 33) ^ text.charCodeAt(i)) >>> 0;
  return n.toString(36);
};
/** Which addresses are where in a quiz. (One that was uploaded is as long as a book: its beginning will do.) */
const markOf = (quiz) =>
  `=${short(JSON.stringify(quiz.rounds, (key, value) => (typeof value !== "string" ? value : key === "url" ? value.slice(0, 300) : undefined)))}`;

/**
 * The clips somebody has cleared in this very quiz.
 * @param {object} quiz
 * @param {string[]} rights as they are kept in the settings
 */
export const clearedIn = (quiz, rights) =>
  rights.includes(markOf(quiz)) ? rights.filter((key) => !key.startsWith("=")) : [];

/**
 * The same with some more clips, or some fewer.
 * @param {object} quiz
 * @param {string[]} rights
 * @param {string[]} keys of `foreignMedia`
 * @param {boolean} yes
 * @returns {string[]} for the settings
 */
export function clear(quiz, rights, keys, yes) {
  const others = clearedIn(quiz, rights).filter((key) => !keys.includes(key));
  return [markOf(quiz), ...others, ...(yes ? keys : [])];
}

/* ---- what is played ---- */

/**
 * @param {object} quiz a valid one
 * @param {{way: string, seconds: number, rights: string[]}} settings of the studio
 * @returns {{quiz: object, minutes: number, many: number, forChat: number, pictures: number, rounds: {id: string, n:
 *   number, type: string, part: "votes"|"buzzer"|"crowd"|"out", gone: null|"table"|"clips", lost: number, clips:
 *   object[]}[]}}
 *   `quiz` = as it will be played, `many` = its rounds, `forChat` = in how many of them the chat has something to do.
 *   Of each round: `n` = the how-manieth it is in the quiz, `gone` = why it is left out ("table" = that is a
 *   conversation between people), `lost` = so many questions go with their clips, `clips` = the foreign ones in it as
 *   `foreignMedia` lists them, each with `yes` = the streamer may show it
 */
export function rundownOf(quiz, { way, seconds, rights }) {
  const cleared = clearedIn(quiz, rights);
  const played = showQuiz(quiz, { way, seconds, rights: cleared });
  const media = foreignMedia(quiz);
  const rounds = quiz.rounds.map((round, ri) => {
    const part = chatPart(round);
    const left = played.rounds.find(({ id }) => id === round.id);
    const questions = countQuestions({ rounds: [round] });
    return {
      id: round.id,
      n: ri + 1,
      type: round.type,
      part,
      gone: left ? null : way !== "guests" && part === "out" ? "table" : "clips",
      lost: left ? questions - countQuestions({ rounds: [left] }) : questions,
      clips: media
        .filter((one) => one.ri === ri && one.risky)
        .map((one) => ({ ...one, yes: cleared.includes(one.key) })),
    };
  });
  return {
    quiz: played,
    minutes: minutesOf(played),
    many: played.rounds.length,
    forChat: rounds.filter(({ gone, part }) => !gone && part !== "out").length,
    pictures: media.filter(({ kind }) => kind === "picture").length,
    rounds,
  };
}
