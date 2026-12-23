import { describe, expect, it } from "vitest";
import { letterTiles, normalizeQuiz, ROUND_TYPES } from "../lib/model.js";
import { ROUND_TEMPLATES } from "./templates.js";

describe("starter rounds", () => {
  it("there is one for every format", () => {
    const types = new Set(ROUND_TEMPLATES.map((tpl) => tpl.type));
    expect(ROUND_TYPES.filter((type) => !types.has(type))).toEqual([]);
  });

  it("arrive in a quiz as they are written", () => {
    for (const { key, type, round } of ROUND_TEMPLATES) {
      const [made] = normalizeQuiz({ rounds: [round] }).rounds;
      expect(made, key).toMatchObject({ type, title: round.title });
      expect((made.questions || made.categories).length, key).toBe((round.questions || round.categories).length);
    }
  });

  it("have letters that spell the answer, but not at once", () => {
    const puzzles = ROUND_TEMPLATES.flatMap((tpl) => tpl.round.questions || []).filter((q) => q.letters);
    expect(puzzles.length).toBeGreaterThan(0);
    for (const { letters, answer } of puzzles) {
      expect(letterTiles(letters, answer).solved, letters).toBe(true);
      expect(letterTiles(letters).tiles.join("")).not.toBe(letterTiles(answer).tiles.join(""));
    }
  });
});
