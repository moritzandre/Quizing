import { describe, expect, it } from "vitest";
import { ROUND_TYPES, makeRound } from "../lib/model.js";
import { readQuiz } from "../lib/readQuiz.js";
import { chatAsked, chatPart } from "../lib/stream/chatRound.js";
import { foreignMedia } from "../lib/stream/rights.js";
import { isRight, readVote } from "../lib/stream/votes.js";
import { showPrompt } from "./showPrompt.js";

const LABELS = {
  de: { truefalse: ["Wahr", "Falsch"], higherlower: ["Höher", "Niedriger"] },
  en: { truefalse: ["True", "False"], higherlower: ["Higher", "Lower"] },
};

describe.each(["de", "en"])("the prompt for a quiz with a chat (%s)", (lang) => {
  const prompt = showPrompt({ topic: " Retro-Spiele ", lang });
  const offered = ROUND_TYPES.filter((type) => prompt.includes(`\n- ${type}: `));

  it("only offers what a chat plays by typing its answers", () => {
    expect(offered).toEqual(["choice", "truefalse", "higherlower", "number", "typeit", "spectrum"]);
    for (const type of offered) expect(chatPart(makeRound(type)), type).toBe("votes");
    expect(prompt).toContain(["choice", "truefalse", "higherlower", "number", "spectrum", "typeit"].join(", "));
  });

  it("an answer in the form that it asks for is a quiz, and typing what is right is right", () => {
    const { quiz, missing } = readQuiz(prompt, lang); // (it finds the example in it, as it finds an answer in a chat)
    expect(missing).toEqual([]);
    expect(quiz.rounds.map(({ type }) => type).sort()).toEqual([...offered].sort());
    expect(foreignMedia(quiz)).toEqual([]);
    for (const round of quiz.rounds)
      for (const q of round.questions) {
        const options = q.options ?? LABELS[lang][round.type] ?? null;
        const asked = chatAsked(round, q, { options, lang });
        const vote = readVote({ text: options ? options[q.correct] : String(q.answer ?? q.target) }, asked);
        if (round.type === "typeit") expect(isRight(vote, asked.answers), q.q).toBe(true);
        else expect(vote, q.q).toBe(options ? q.correct : (q.answer ?? q.target));
        expect(q.note, q.q).toMatch(/\.$/);
        expect(round.timer, round.type).toBeGreaterThanOrEqual(20);
      }
  });

  it("is about what the streamer wants, and without a word from them the AI asks", () => {
    expect(prompt).toMatch(lang === "de" ? /\nThema: Retro-Spiele\n/ : /\nTopic: Retro-Spiele\n/);
    expect(showPrompt({ topic: "  ", lang })).not.toMatch(/Thema:|Topic:/);
    expect(showPrompt({ topic: "", lang })).toMatch(
      lang === "de" ? /Frag mich zuerst, worum/ : /First ask me what it should be about/,
    );
  });
});
