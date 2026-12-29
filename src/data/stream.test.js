import { describe, expect, it } from "vitest";
import { NERD_QUIZ } from "./nerdQuiz.js";
import { NFL_QUIZ } from "./nflQuiz.js";
import { SAMPLE } from "./sampleQuiz.js";
import { STREAM_QUIZZES } from "./streamQuiz.js";
import { XMAS_QUIZZES } from "./xmasQuiz.js";
import { foldTyped, letterTiles, matchTyped, normalizeQuiz } from "../lib/model.js";
import { chatAsked, roundsForChat } from "../lib/stream/chatRound.js";
import { foreignMedia } from "../lib/stream/rights.js";
import { minutesOf } from "../lib/stream/rundown.js";
import { isRight, readVote } from "../lib/stream/votes.js";

const LANGS = ["de", "en"];
const LABELS = {
  de: { truefalse: ["Wahr", "Falsch"], higherlower: ["Höher", "Niedriger"] },
  en: { truefalse: ["True", "False"], higherlower: ["Higher", "Lower"] },
};

const questionsOf = (quiz) => quiz.rounds.flatMap((round) => round.questions.map((q) => ({ round, q })));
/** How long a chat has for every question of a round, and what each of them is worth. */
const measured = ({ rounds }) =>
  rounds.map(({ type, timer, questions }) => `${type}, ${timer} s: ${questions.map((q) => q.points).join(" ")}`);
/** The first word that is one: "1 day" begins with "day". */
const firstWord = (option) => foldTyped(option.split(/\s+/).find((word) => /\p{L}/u.test(word)));

describe.each(LANGS.flatMap((lang) => STREAM_QUIZZES[lang].map((quiz) => ({ lang, quiz }))))(
  "$quiz.title",
  ({ lang, quiz }) => {
    const all = questionsOf(quiz);

    it("survives normalizeQuiz with nothing lost or changed", () => {
      expect(normalizeQuiz(structuredClone(quiz))).toMatchObject(quiz);
      expect(quiz.rounds.map(({ questions }) => questions.length)).toEqual([5, 5, 5, 5, 5, 5, 5]);
    });

    it("is as long as the first one, as quick and worth as much", () => {
      const [first] = STREAM_QUIZZES[lang];
      expect(measured(quiz).sort()).toEqual(measured(first).sort());
      expect(minutesOf(quiz)).toBe(minutesOf(first));
      // something easy to begin with, and the finale is worth double
      expect(measured(quiz)[0]).toBe("choice, 25 s: 10 10 10 10 10");
      expect(measured(quiz).at(-1)).toBe("choice, 25 s: 20 20 20 20 20");
    });

    it("the chat plays every round, and nothing in it belongs to somebody else", () => {
      expect(roundsForChat(quiz)).toBe(quiz.rounds.length);
      expect(foreignMedia(quiz)).toEqual([]);
    });

    it("typing the right answer is enough, however one types it", () => {
      for (const { round, q } of all) {
        const options = q.options ?? LABELS[lang][round.type] ?? null;
        const asked = chatAsked(round, q, { options, lang });
        const said = (text) => readVote({ text }, asked);
        if (options)
          for (const way of [
            options[q.correct],
            options[q.correct].toLowerCase(),
            "abcd"[q.correct],
            `${q.correct + 1}`,
          ])
            expect(said(way), `${q.id}: ${way}`).toBe(q.correct);
        else if (round.type === "typeit")
          for (const way of [q.answer, q.answer.toLowerCase(), ...q.accept])
            expect(isRight(said(way), asked.answers), `${q.id}: ${way}`).toBe(true);
        else
          for (const way of [`${q.answer ?? q.target}`, `${q.answer ?? q.target} ${q.unit ?? "%"}`.trim()])
            expect(said(way), `${q.id}: ${way}`).toBe(q.answer ?? q.target);
      }
    });

    it("no option can be taken for another one", () => {
      for (const { round, q } of all.filter(({ q }) => q.options)) {
        const asked = chatAsked(round, q, { lang });
        expect(
          q.options.map((option) => readVote({ text: option }, asked)),
          q.id,
        ).toEqual([0, 1, 2, 3]);
        expect(new Set(q.options.map(firstWord)).size, q.id).toBe(4);
      }
    });

    it("scrambles words without losing a letter, and knows other spellings", () => {
      for (const { q } of all.filter(({ round }) => round.type === "typeit")) {
        expect(letterTiles(q.letters, q.answer).solved, q.id).toBe(true);
        expect(matchTyped(q.letters, q.answer, q.accept), q.id).toBe(false);
        // (each of them really is another one: there is only room for twelve)
        expect(new Set([q.answer, ...q.accept].map(foldTyped)).size, q.id).toBe(q.accept.length + 1);
      }
    });

    it("can be read out while the time is running, and there is something to say after every answer", () => {
      for (const { q } of all) {
        expect(q.q.length, q.id).toBeLessThanOrEqual(105);
        for (const text of q.options ?? [q.left, q.right].filter(Boolean))
          expect(text.length, `${q.id}: ${text}`).toBeLessThanOrEqual(20);
        expect(q.note, q.id).toMatch(/[.!]$/);
        expect(q.note.length, q.id).toBeLessThanOrEqual(135);
      }
    });
  },
);

it("both languages ask the same, only the word puzzles differ", () => {
  const shape = (quiz) =>
    quiz.rounds.map(({ id, type, timer, questions }) => ({
      ...{ id, type, timer },
      questions: questions.map(({ id, points, correct, target, band, answer, unit }) => ({
        ...{ id, points, correct, target, band, unit },
        answer: type === "number" ? answer : null,
      })),
    }));
  expect(STREAM_QUIZZES.en.map(shape)).toEqual(STREAM_QUIZZES.de.map(shape));
});

it.each(LANGS)(
  "the first one is for the first show, and a quiz keeps its name when the language changes (%s)",
  (lang) => {
    // (by these names the studio remembers which one is chosen, and what a channel has played: so they stay)
    expect(STREAM_QUIZZES[lang].map(({ id }) => id)).toEqual(["stream", "stream-games", "stream-everyday"]);
  },
);

it.each(LANGS)("no name and no question is there twice, not even in another built-in quiz (%s)", (lang) => {
  const quizzes = [SAMPLE, NERD_QUIZ, NFL_QUIZ, XMAS_QUIZZES[lang], ...STREAM_QUIZZES[lang]];
  const rounds = quizzes.flatMap((quiz) => quiz.rounds);
  const questions = rounds.flatMap((round) => round.questions ?? round.categories.flatMap((one) => one.questions));
  const names = [...quizzes, ...rounds, ...questions].map(({ id }) => id);
  expect(names.filter((name, i) => names.indexOf(name) !== i)).toEqual([]);
  const asked = STREAM_QUIZZES[lang].flatMap(questionsOf).map(({ q }) => q.q);
  expect(new Set(asked).size).toBe(asked.length);
});
