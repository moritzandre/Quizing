import { describe, expect, it } from "vitest";
import { FARM_QUIZZES } from "../../data/farmQuiz.js";
import { NERD_QUIZ } from "../../data/nerdQuiz.js";
import { NFL_QUIZ } from "../../data/nflQuiz.js";
import { SAMPLE } from "../../data/sampleQuiz.js";
import { XMAS_QUIZZES } from "../../data/xmasQuiz.js";
import { deepClone, normalizeQuiz } from "../model.js";
import { allow, clear, clearedIn, forReal, leaveOut, minutesOf, rundownOf } from "./rundown.js";
import { normalizeStudio } from "./studio.js";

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
    { type: "image", questions: [{ url: "https://pics.example/a.jpg" }, { url: "https://flagcdn.com/w640/de.png" }] },
  ],
});
const about = (more) => rundownOf(quiz, { way: "chat", seconds: 30, rights: [], ...more });

describe("what a quiz becomes on a stream", () => {
  it("says which rounds are left out, and why", () => {
    const alone = about();
    expect(alone.rounds.map(({ type, gone }) => [type, gone])).toEqual([
      ["choice", null],
      ["clip", "media"],
      ["toplist", "table"],
      ["hints", null], // (the hint that can only be heard is gone, and there is something left to go by)
      ["image", null],
    ]);
    expect([alone.many, alone.forChat, alone.quiz.rounds.length]).toEqual([3, 3, 3]);
    expect(alone.lost).toEqual({ clips: 2, pictures: 1 });
    // with people at the table the list is played, and the chat watches
    const table = about({ way: "guests" });
    expect(table.rounds[2]).toMatchObject({ part: "out", gone: null });
    expect([table.many, table.forChat]).toEqual([4, 3]);
  });

  it("leaves out what the streamer doesn't want this time, and counts without it", () => {
    const [choice, clip, list, hints, image] = quiz.rounds.map(({ id }) => id);
    const without = (...rounds) => about({ skip: { q: rounds } });
    const less = without(choice);
    expect(less.rounds.map(({ gone }) => gone)).toEqual(["skip", "media", "table", null, null]);
    expect(less.quiz.rounds.map(({ id }) => id)).toEqual([hints, image]);
    expect([less.many, less.forChat, less.minutes]).toEqual([2, 2, minutesOf(less.quiz)]);
    // nobody has to decide about the pictures of a round that isn't played, or hears that one is missing
    const { servers, pictures, lost } = without(image);
    expect({ servers, pictures, lost }).toEqual({ servers: [], pictures: 0, lost: { clips: 2, pictures: 0 } });
    const rights = clear(quiz, [], ["1//0/url"], true);
    const songs = about({ rights, skip: { q: [clip] } });
    expect([songs.rounds[1].gone, songs.rounds[1].clips, songs.lost.clips]).toEqual(["skip", [], 0]);
    // one always stays, also if it can't be played any more because there are no guests now
    const all = [choice, clip, list, hints, image];
    expect(without(...all)).toEqual(about());
    const table = { way: "guests", skip: { q: [choice, hints, image] } };
    expect(about(table).quiz.rounds.map(({ id }) => id)).toEqual([list]);
    expect(about({ ...table, way: "chat" })).toEqual(about());
    // and it is about this quiz only
    expect(about({ skip: { another: all } })).toEqual(about());
  });

  it("knows which rounds of which quiz are left out", () => {
    const [choice, clip] = quiz.rounds.map(({ id }) => id);
    const one = leaveOut(quiz, { other: ["x"] }, clip, true);
    expect(one).toEqual({ other: ["x"], q: [clip] });
    expect(leaveOut(quiz, one, choice, true)).toEqual({ other: ["x"], q: [choice, clip] });
    expect(leaveOut(quiz, one, clip, false)).toEqual({ other: ["x"] });
    expect(leaveOut(quiz, { q: [clip, "deleted"] }, choice, true)).toEqual({ q: [choice, clip] });
    expect(leaveOut(quiz, { q: [clip, "deleted"] }, clip, false)).toEqual({});
  });

  it("puts what the chat was asked behind the quiz, if there are guests who haven't seen the answers", () => {
    const entries = [{ name: "Apple" }, { name: "Pear" }];
    const { extra } = normalizeStudio({ extra: [{ type: "toplist", questions: [{ q: "A fruit?", entries }] }] });
    const rights = clear(quiz, [], ["1//0/url"], true);
    const before = about({ way: "guests", rights });
    const after = about({ way: "guests", rights, extra });
    expect(after.quiz).toEqual({ ...before.quiz, rounds: [...before.quiz.rounds, extra[0]] });
    expect(after.rounds).toEqual([
      ...before.rounds, // (and what somebody may show is still cleared)
      { id: extra[0].id, n: 6, type: "toplist", part: "out", gone: null, clips: [] },
    ]);
    expect([after.many, after.forChat, after.lost]).toEqual([before.many + 1, before.forChat, before.lost]);
    expect(minutesOf(after.quiz)).toBeGreaterThanOrEqual(before.minutes);
    expect(quiz.rounds).toHaveLength(5);
    for (const way of ["chat", "host"]) expect(about({ way, extra })).toEqual(about({ way }));
    // whoever starts for real in the middle of a rehearsal leaves behind what was made up
    const tried = about({ way: "guests", extra: [{ ...extra[0], madeUp: true }] });
    expect(forReal(tried.quiz)).toEqual(about({ way: "guests" }).quiz);
    expect(forReal(after.quiz)).toEqual(after.quiz);
  });

  it("lists every clip on its own, and brings back what somebody may show", () => {
    const [, clips, , hints] = about().rounds;
    expect(clips.clips.map(({ kind, yes }) => [kind, yes])).toEqual([
      ["youtube", false],
      ["spotify", false],
    ]);
    expect(hints.clips.map(({ kind }) => kind)).toEqual(["sound"]);
    const rights = clear(quiz, [], [clips.clips[0].key], true);
    const some = about({ rights });
    expect([some.rounds[1].gone, some.lost.clips, some.rounds[1].clips.map(({ yes }) => yes)]).toEqual([
      null,
      1,
      [true, false],
    ]);
    // (what is cleared has another place in the quiz that is played: the picture before it is gone)
    expect(some.quiz.rounds[1].questions.map(({ url }) => url)).toEqual([YT]);
    expect(clear(quiz, rights, [clips.clips[0].key], false)).toEqual([]);
  });

  it("asks before it shows a picture from a server that the app doesn't know", () => {
    const careful = about();
    expect(careful.servers).toEqual([{ from: "pics.example", n: 1, yes: false }]);
    expect(careful.pictures).toBe(1); // (the flag)
    expect(JSON.stringify(careful.quiz)).not.toContain("pics.example");
    const rights = allow([], "pics.example", true);
    const allowed = about({ rights });
    expect([allowed.servers[0].yes, allowed.pictures, allowed.lost.pictures]).toEqual([true, 2, 0]);
    expect(JSON.stringify(allowed.quiz)).toContain("https://pics.example/a.jpg");
    // it counts for every quiz, but only for this very server
    const other = normalizeQuiz({ ...deepClone(quiz), id: "r", rounds: quiz.rounds.slice(4) });
    other.rounds[0].questions.push({ ...other.rounds[0].questions[0], url: "https://evil.pics.example/a.jpg" });
    expect(rundownOf(other, { way: "chat", seconds: 0, rights }).servers).toEqual([
      { from: "pics.example", n: 1, yes: true },
      { from: "evil.pics.example", n: 1, yes: false },
    ]);
    expect(allow(rights, "pics.example", false)).toEqual([]);
  });

  it("knows where the quizzes that come with the app have their pictures from", () => {
    for (const one of [SAMPLE, NERD_QUIZ, NFL_QUIZ, ...[XMAS_QUIZZES, FARM_QUIZZES].flatMap(Object.values)]) {
      const { servers, lost } = rundownOf(normalizeQuiz(deepClone(one)), { way: "guests", seconds: 30, rights: [] });
      expect([one.title, servers, lost.pictures]).toEqual([one.title, [], 0]);
    }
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

  it("keeps apart what may be shown in which quiz, also in the browser", () => {
    const other = normalizeQuiz({ id: "o", title: "O", rounds: [{ type: "video", questions: [{ url: YT }] }] });
    const both = clear(other, clear(quiz, ["pics.example"], ["1//0/url", "1//1/url"], true), ["0//0/url"], true);
    const { rights } = normalizeStudio(JSON.parse(JSON.stringify({ rights: both })));
    expect(clearedIn(quiz, rights)).toEqual(["1//0/url", "1//1/url"]);
    expect(clearedIn(other, rights)).toEqual(["0//0/url"]);
    expect(about({ rights }).servers[0].yes).toBe(true);
    // (what came last is in front: if the list gets too long, the oldest is forgotten)
    expect(clearedIn(other, rights.slice(0, 1))).toEqual(["0//0/url"]);
  });

  it("guesses how long an evening gets", () => {
    const six = normalizeQuiz({ id: "s", title: "S", rounds: Array.from({ length: 6 }, () => together(5)) });
    expect(minutesOf(six)).toBe(25);
    expect(minutesOf({ rounds: [] })).toBe(5);
    for (const evening of [XMAS_QUIZZES.de, FARM_QUIZZES.de]) {
      expect(minutesOf(evening), evening.title).toBeGreaterThanOrEqual(45);
      expect(minutesOf(evening), evening.title).toBeLessThanOrEqual(90);
    }
  });
});
