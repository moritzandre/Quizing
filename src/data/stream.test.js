import { describe, expect, it } from "vitest";
import { STREAM_QUIZZES } from "./streamQuiz.js";
import { letterTiles, matchTyped, normalizeQuiz } from "../lib/model.js";
import { chatAsked, roundsForChat } from "../lib/stream/chatRound.js";
import { foreignMedia } from "../lib/stream/rights.js";
import { isRight, readVote } from "../lib/stream/votes.js";

const LABELS = {
  de: { truefalse: ["Wahr", "Falsch"], higherlower: ["Höher", "Niedriger"] },
  en: { truefalse: ["True", "False"], higherlower: ["Higher", "Lower"] },
};

describe.each(["de", "en"])("the quiz for the first show (%s)", (lang) => {
  const quiz = STREAM_QUIZZES[lang];
  const all = quiz.rounds.flatMap((round) => round.questions.map((q) => ({ round, q })));

  it("survives normalizeQuiz with nothing lost or changed", () => {
    expect(normalizeQuiz(structuredClone(quiz))).toMatchObject(quiz);
    expect(new Set(all.map(({ q }) => q.id)).size).toBe(all.length);
    expect(quiz.rounds.map(({ questions }) => questions.length)).toEqual([5, 5, 5, 5, 5, 5, 5]);
  });

  it("the chat plays every round, and nothing in it belongs to somebody else", () => {
    expect(roundsForChat(quiz)).toBe(quiz.rounds.length);
    expect(foreignMedia(quiz)).toEqual([]);
  });

  it("typing the right answer is enough", () => {
    for (const { round, q } of all) {
      const options = q.options ?? LABELS[lang][round.type] ?? null;
      const asked = chatAsked(round, q, { options, lang });
      const truth = options ? options[q.correct] : String(q.answer ?? q.target);
      const vote = readVote({ text: truth }, asked);
      if (options) expect(vote, q.id).toBe(q.correct);
      else if (round.type === "typeit") expect(isRight(vote, asked.answers), q.id).toBe(true);
      else expect(vote, q.id).toBe(q.answer ?? q.target);
    }
  });

  it("scrambles words without losing a letter", () => {
    for (const { q } of all.filter(({ round }) => round.type === "typeit")) {
      expect(letterTiles(q.letters, q.answer).solved, q.id).toBe(true);
      expect(matchTyped(q.letters, q.answer, q.accept), q.id).toBe(false);
    }
  });

  it("has something to talk about after every answer", () => {
    for (const { q } of all) expect(q.note, q.id).toMatch(/[.!]$/);
  });
});

it("both languages ask the same, only the word puzzles differ", () => {
  const shape = (quiz) =>
    quiz.rounds.map(({ type, timer, questions }) => ({
      type,
      timer,
      questions: questions.map(({ id, points, correct, target, answer }) => ({
        id,
        points,
        correct,
        target,
        answer: type === "number" ? answer : null,
      })),
    }));
  expect(shape(STREAM_QUIZZES.en)).toEqual(shape(STREAM_QUIZZES.de));
});
