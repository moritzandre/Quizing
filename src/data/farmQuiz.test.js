import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { FARM_QUIZZES } from "./farmQuiz.js";
import { FARM_SONGS } from "./farmSongs.js";
import {
  BINARY_TYPES,
  buildHostAux,
  buildPresentQ,
  clipEnd,
  clipValues,
  countQuestions,
  letterTiles,
  matchTyped,
  mediaSource,
  normalizeHostAux,
  normalizePresent,
  normalizeQuiz,
} from "../lib/model.js";
import { chatPart, rightAnswers } from "../lib/stream/chatRound.js";

const folder = new URL("../../public/", import.meta.url);
const read = (file) => readFileSync(new URL(file, folder));

/** Length of a PCM .wav in seconds, from its header. */
const wavSeconds = (buf) => buf.readUInt32LE(40) / buf.readUInt32LE(28);

const questionsOf = (round) => round.questions || round.categories.flatMap((c) => c.questions);
const filesOf = (quiz) =>
  quiz.rounds
    .flatMap(questionsOf)
    .flatMap((q) => [q, ...(q.clues || [])])
    .flatMap((it) => it.url || []);

describe.each(["de", "en"])("built-in farm quiz (%s)", (lang) => {
  const quiz = FARM_QUIZZES[lang];
  const roundOf = (type) => quiz.rounds.find((r) => r.type === type);

  it("survives normalizeQuiz with nothing lost or changed", () => {
    expect(normalizeQuiz(structuredClone(quiz))).toMatchObject(quiz);
    expect(quiz.rounds).toHaveLength(12);
    expect(countQuestions(quiz)).toBeGreaterThan(60);
  });

  it("brings a different kind of round every time, and none that is a matter of opinion", () => {
    const types = quiz.rounds.map((r) => r.type);
    expect(new Set(types).size).toBe(types.length);
    for (const type of ["crowdsays", "spectrum"]) expect(types).not.toContain(type);
  });

  it("lets phones and buzzers take turns", () => {
    const parts = quiz.rounds.slice(0, 10).map(chatPart);
    expect(parts).toEqual(parts.map((_, i) => (i % 2 ? "buzzer" : "votes")));
  });

  it("has unique ids everywhere", () => {
    const ids = quiz.rounds.flatMap((r) => [
      r.id,
      ...(r.categories || []).map((c) => c.id),
      ...questionsOf(r).map((q) => q.id),
    ]);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("has a valid answer to every question", () => {
    for (const round of quiz.rounds)
      for (const q of questionsOf(round)) {
        const where = `${round.type} ${q.id}`;
        if (round.type === "choice") {
          expect(new Set(q.options).size, where).toBe(4);
          expect(q.options[q.correct], where).toBeTruthy();
        } else if (BINARY_TYPES.includes(round.type)) expect([0, 1], where).toContain(q.correct);
        else if (round.type === "number") expect(Number.isFinite(q.answer), where).toBe(true);
        else if (round.type === "whoknows") expect(new Set(q.answers).size, where).toBe(q.answers.length);
        else if (round.type === "toplist") expect(new Set(q.entries.map((e) => e.name)).size, where).toBe(10);
        else if (round.type === "map") {
          expect(Math.abs(q.lat), where).toBeLessThanOrEqual(90);
          expect(Math.abs(q.lng), where).toBeLessThanOrEqual(180);
          expect(q.name, where).toBeTruthy();
        } else expect(q.answer || q.a, where).toBeTruthy();
      }
  });

  it("doesn't put the right answer in the same place all the time", () => {
    const places = roundOf("choice").questions.map((q) => q.correct);
    expect(new Set(places).size).toBe(4);
    const said = roundOf("truefalse").questions.map((q) => q.correct);
    expect(said.filter((c) => c === 0)).toHaveLength(3);
  });

  it("has something to tell after every question that can have a note", () => {
    for (const type of ["choice", "truefalse", "number"])
      for (const q of roundOf(type).questions) expect(q.note, q.id).toBeTruthy();
  });

  it("scrambles words without losing a letter", () => {
    for (const q of roundOf("typeit").questions) {
      expect(letterTiles(q.letters, q.answer).solved, q.id).toBe(true);
      expect(matchTyped(q.letters, q.answer), q.id).toBe(false);
    }
  });

  it("ends with an auction in five categories, the last of them the longest", () => {
    const finale = quiz.rounds.at(-1);
    expect(finale.type).toBe("whoknows");
    expect(finale.questions).toHaveLength(5);
    const sizes = finale.questions.map((q) => q.answers.length);
    expect(sizes).toEqual([...sizes].sort((a, b) => a - b));
  });

  it("the whole of a long list reaches the host remote, and only that", () => {
    const ri = quiz.rounds.findIndex((r) => r.type === "whoknows");
    quiz.rounds[ri].questions.forEach((q, qi) => {
      const game = { stage: "question", ri, qi, quiz, players: [] };
      expect(normalizeHostAux(buildHostAux(game)).whoknows.answers).toEqual(q.answers);
      expect(JSON.stringify(normalizePresent(buildPresentQ(game)))).not.toContain(q.answers[3]);
    });
  });

  it("ships every file it plays or shows", () => {
    for (const clue of roundOf("connect")
      .questions.flatMap((q) => q.clues)
      .filter((c) => c.url)) {
      expect(clue.type).toBe("audio");
      expect(wavSeconds(read(clue.url)), clue.url).toBeGreaterThanOrEqual(clue.end);
    }
    for (const q of roundOf("morph").questions) expect(read(q.url).subarray(1, 4).toString()).toBe("PNG");
    for (const q of roundOf("clip").questions) {
      expect(mediaSource(q.url).kind).toBe("file");
      expect(wavSeconds(read(q.url)), q.url).toBeGreaterThanOrEqual(q.end - 0.05);
      expect(clipEnd(q, 0)).toBeLessThan(1); // the first slice stays a teaser
      expect(clipEnd(q, 0)).toBeGreaterThan(0.45); // but it is more than a single note
      expect(clipValues(q)).toEqual([20, 15, 10, 5]);
    }
  });

  it("can be played by a chat that types", () => {
    for (const round of quiz.rounds.filter((r) => chatPart(r) === "buzzer"))
      for (const q of questionsOf(round)) {
        const shortest = Math.min(...rightAnswers(round.type, q).map((answer) => answer.length));
        expect(shortest, `${round.type} ${q.id}`).toBeLessThanOrEqual(35);
      }
  });
});

describe("files of the farm quiz", () => {
  it("nothing in public/farm/ is there for nothing", () => {
    const used = new Set(Object.values(FARM_QUIZZES).flatMap(filesOf));
    const shipped = readdirSync(new URL("farm/", folder)).map((name) => `farm/${name}`);
    expect([...used].sort()).toEqual(shipped.sort());
    for (const key of Object.keys(FARM_SONGS)) expect(used, key).toContain(`farm/${key}.wav`);
  });

  it("weighs no more than the Christmas quiz's do, give or take", () => {
    const bytes = readdirSync(new URL("farm/", folder)).reduce((sum, name) => sum + read(`farm/${name}`).length, 0);
    expect(bytes).toBeLessThan(1.6e6);
  });
});
