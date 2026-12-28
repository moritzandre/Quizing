import { describe, expect, it } from "vitest";
import { SAMPLE } from "../../data/sampleQuiz.js";
import { XMAS_QUIZZES } from "../../data/xmasQuiz.js";
import { deepClone, normalizeQuiz } from "../model.js";
import { clear, clearedIn, minutesOf, rundownOf } from "./rundown.js";

const YT = "https://www.youtube.com/watch?v=abcdefghijk";
const SP = "https://open.spotify.com/track/abc123";
const together = (n, timer = 25) => ({
  type: "choice",
  timer,
  questions: Array.from({ length: n }, () => ({ q: "?", options: ["a", "b"], correct: 0 })),
});
const quiz = normalizeQuiz({
  id: "q",
  title: "T",
  rounds: [
    together(3),
    { type: "clip", questions: [{ url: YT }, { url: SP }] },
    { type: "toplist", questions: [{ q: "?", answers: ["a", "b"] }] },
    { type: "hints", questions: [{ answer: "x", hints: ["text", { type: "audio", url: "https://a.example/b.mp3" }] }] },
    { type: "image", questions: [{ url: "https://pics.example/a.jpg" }] },
  ],
});
const about = (more) => rundownOf(quiz, { way: "chat", seconds: 30, rights: [], ...more });

describe("what a quiz becomes on a stream", () => {
  it("says which rounds are left out, and why", () => {
    const alone = about();
    expect(alone.rounds.map(({ type, gone, lost }) => [type, gone, lost])).toEqual([
      ["choice", null, 0],
      ["clip", "clips", 2],
      ["toplist", "table", 1],
      ["hints", null, 0], // (the hint that can only be heard is gone, and there is something left to go by)
      ["image", null, 0],
    ]);
    expect([alone.many, alone.forChat, alone.quiz.rounds.length, alone.pictures]).toEqual([3, 3, 3, 1]);
    // with people at the table the list is played, and the chat watches
    const table = about({ way: "guests" });
    expect(table.rounds[2]).toMatchObject({ part: "out", gone: null });
    expect([table.many, table.forChat]).toEqual([4, 3]);
  });

  it("lists every clip on its own, and brings back what somebody may show", () => {
    const [, clips, , hints] = about().rounds;
    expect(clips.clips.map(({ kind, yes }) => [kind, yes])).toEqual([
      ["youtube", false],
      ["spotify", false],
    ]);
    expect(hints.clips.map(({ kind }) => kind)).toEqual(["sound"]);
    const rights = clear(quiz, [], [clips.clips[0].key], true);
    const [, some] = about({ rights }).rounds;
    expect([some.gone, some.lost, some.clips.map(({ yes }) => yes)]).toEqual([null, 1, [true, false]]);
    expect(clearedIn(quiz, clear(quiz, rights, [clips.clips[0].key], false))).toEqual([]);
  });

  it("forgets what somebody may show as soon as other clips could lie in the same places", () => {
    const rights = clear(quiz, [], ["1//0/url"], true);
    const renamed = { ...deepClone(quiz), title: "Another name" };
    renamed.rounds[0].questions[0].q = "Another question?";
    expect(clearedIn(renamed, rights)).toEqual(["1//0/url"]);
    const edited = deepClone(quiz);
    edited.rounds[1].questions.reverse();
    expect(clearedIn(edited, rights)).toEqual([]);
    expect(clearedIn(SAMPLE, rights)).toEqual([]);
    // and what is switched on next is only what is switched on next
    expect(clearedIn(edited, clear(edited, rights, ["1//1/url"], true))).toEqual(["1//1/url"]);
  });

  it("guesses how long an evening gets", () => {
    const six = normalizeQuiz({ id: "s", title: "S", rounds: Array.from({ length: 6 }, () => together(5)) });
    expect(minutesOf(six)).toBe(25);
    expect(minutesOf({ rounds: [] })).toBe(5);
    expect(minutesOf(XMAS_QUIZZES.de)).toBeGreaterThanOrEqual(45);
    expect(minutesOf(XMAS_QUIZZES.de)).toBeLessThanOrEqual(90);
  });
});
