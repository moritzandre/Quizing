import { describe, expect, it } from "vitest";
import {
  FACE_DOWN,
  anyTurnOrder,
  buildLive,
  buildPresentQ,
  isChat,
  isReserved,
  momentOf,
  normalizeGame,
  normalizeLive,
  normalizePresent,
  normalizeQuiz,
  openCards,
  questionKey,
  scoreAnswers,
  takesTurns,
} from "../model.js";

/* What lib/model.js knows of a show: a chat among the players, and what is said about it. */

const travel = (x) => JSON.parse(JSON.stringify(x));
const CHAT = { id: "chat:mira", name: "Miras Chat", chat: "mira", emoji: "chat", deviceIds: ["chat:mira"] };
const TOM = { id: "tom", name: "Tom", deviceIds: ["tom"] };
const game = (round, more = {}) =>
  normalizeGame({
    id: "g",
    quiz: { id: "q", title: "Night", rounds: [round] },
    players: [CHAT, TOM],
    stage: "question",
    show: { id: "s1", way: "guests", hostPlays: true },
    ...more,
  });
const HINTS = {
  type: "hints",
  questions: [{ hints: ["one", { type: "image", url: "/2.png" }, "", "three"], answer: "x" }],
};

describe("a game for an audience", () => {
  it("is still one after a reload", () => {
    const show = game(HINTS);
    expect(normalizeGame(travel(show))).toEqual(show);
    const settled = { way: "guests", hostPlays: true, myChat: true, guestChats: "own", channel: "" };
    expect(show.show).toEqual({ id: "s1", off: [], ...settled });
    expect(game(HINTS, { show: { id: "s1", off: ["mira", 7] } }).show).toMatchObject({ way: "chat", off: ["mira"] });
    const other = {
      id: "s1",
      off: [],
      ...settled,
      myChat: false,
      guestChats: "team",
      channel: "mira",
      rehearsal: true,
    };
    expect(game(HINTS, { show: other }).show).toEqual(other);
    const rubbish = { ...other, myChat: 1, guestChats: "some", channel: "a b", rehearsal: "no" };
    expect(game(HINTS, { show: rubbish }).show).toEqual(show.show);
    expect(show.players[0]).toMatchObject({ chat: "mira", deviceIds: ["chat:mira"] });
    expect(game(HINTS, { show: undefined })).not.toHaveProperty("show");
    expect(game(HINTS, { show: { way: "x" } })).not.toHaveProperty("show");
    expect(game(HINTS, { players: [{ ...CHAT, chat: "a b" }] }).players[0]).not.toHaveProperty("chat");
  });

  it("knows a chat from a person", () => {
    expect(isChat(CHAT)).toBe(true);
    expect(isChat(TOM)).toBe(false);
    expect(isChat({ ...TOM, chat: "tom" })).toBe(false); // a streamer whose chat plays along: somebody sits there
    expect(["host", "chat:mira", "chat:", "k3v0", undefined].map(isReserved)).toEqual([true, true, true, false, false]);
  });

  it("asks only guests, one after the other, where answers are given out loud", () => {
    const host = { id: "host", name: "Mira", deviceIds: ["host"] }; // (who judges them, and sees what is right)
    expect([CHAT, TOM, host].map(takesTurns)).toEqual([false, true, false]);
    expect(anyTurnOrder([CHAT, host, { ...TOM, score: 5 }])).toEqual(["tom"]);
  });

  it("remembers what the chats have said until a pub-quiz round is gone through", () => {
    const batch = {
      0: { answers: { tom: 1, "chat:mira": 0 }, shares: { "chat:mira": 0.4, x: 7, y: "a" }, crowd: [3, -1, "x"] },
      1: { answers: { tom: 0 }, shares: {}, crowd: null },
    };
    const kept = game(HINTS, { batch });
    expect(kept.batch).toEqual({
      0: { answers: { tom: 1, "chat:mira": 0 }, pins: {}, shares: { "chat:mira": 0.4 }, crowd: [3, 0, 0] },
      1: { answers: { tom: 0 }, pins: {} },
    });
    expect(normalizeGame(travel(kept)).batch).toEqual(kept.batch);
  });

  it("calls a question the same everywhere", () => {
    const board = { type: "jeopardy", categories: [{ name: "A", questions: [{ q: "1" }, { q: "2" }] }] };
    for (const [round, more, key] of [
      [HINTS, {}, "0-0"],
      [board, { tile: { ci: 0, qi: 1 } }, "0-0-0-1"],
      [board, { stage: "board" }, "0-0"],
    ]) {
      const now = game(round, more);
      expect(questionKey(now)).toBe(key);
      expect(buildPresentQ(now).qKey).toBe(key);
      expect(buildLive(now, {}).qKey).toBe(key);
    }
  });

  it("pays a chat for the part of it that was right", () => {
    const [round] = normalizeQuiz({
      title: "",
      rounds: [{ type: "choice", questions: [{ q: "?", options: ["a", "b"], correct: 1, points: 10 }] }],
    }).rounds;
    const pay = (given) => scoreAnswers(round, round.questions[0], { ids: ["chat:mira", "tom"], ...given });
    // no bonus for being quick: nobody measures how long a chat took
    expect(pay({ answers: { "chat:mira": 1, tom: 1 }, took: { tom: 0 } })).toEqual({ "chat:mira": 10, tom: 15 });
    expect(pay({ answers: { "chat:mira": 1 }, shares: { "chat:mira": 0.57 } })).toEqual({ "chat:mira": 6 });
    expect(pay({ answers: { "chat:mira": 0 }, shares: { "chat:mira": 0.4 } })).toEqual({ "chat:mira": 4 });
    expect(pay({ answers: { "chat:mira": 0 }, shares: { "chat:mira": 0 } })).toEqual({});
  });

  it("asks an audience for its opinion", () => {
    const round = { type: "crowdsays" };
    const q = { options: ["a", "b"], mode: "majority", points: 10 };
    const given = { ids: ["tom", "eva"], answers: { tom: 1, eva: 0 } };
    expect(scoreAnswers(round, q, { ...given, crowd: [40, 90] })).toEqual({ tom: 10 });
    expect(scoreAnswers(round, { ...q, mode: "minority" }, { ...given, crowd: [40, 90] })).toEqual({ eva: 10 });
  });

  it("doesn't tell the guests' pages which hints are still to come", () => {
    const sent = (more, how) => normalizePresent(travel(buildPresentQ(game(HINTS, more), how))).q.hints;
    const [one, two] = sent({}, {});
    expect(sent({}, { careful: true })).toEqual([one, "…", "…"]);
    expect(sent({ hintsShown: 2 }, { careful: true })).toEqual([one, two, "…"]);
    // (somebody has written one that says just that: it can be seen, and nobody waits for what it really is)
    const dots = game({ ...HINTS, questions: [{ hints: ["…", "red"], answer: "x" }] });
    const [open, closed] = normalizePresent(travel(buildPresentQ(dots, { careful: true }))).q.hints;
    expect([open.startsWith("…"), open === FACE_DOWN, closed === FACE_DOWN]).toEqual([true, false, true]);
    // everybody still sees how many there are
    expect(openCards("hints", { hints: sent({}, { careful: true }) }, Infinity)).toHaveLength(3);
    // and when the answers are gone through at the end, all of them lie open
    const batch = { ...HINTS, reveal: "end" };
    const all = buildPresentQ(game(batch, { reviewing: true }), { careful: true }).q.hints;
    expect(all.filter((h) => h === "…")).toEqual([]);
  });

  it("says about how much there will be to read behind an answer, and nothing of what it says", () => {
    const note = "Sea stars have nerves in every arm, but no brain.";
    const asked = (type, more, how = { careful: true }) => {
      const q = { q: "?", options: ["a", "b"], correct: 0, answer: type === "number" ? 5 : "a", target: 50, ...more };
      return normalizePresent(travel(buildPresentQ(game({ type, questions: [q] }), how)));
    };
    for (const type of ["choice", "truefalse", "higherlower", "number", "typeit", "spectrum"]) {
      const sent = asked(type, { note });
      expect(sent.q.noted, type).toBe(2);
      expect(JSON.stringify(sent), type).not.toContain("nerves");
      expect(asked(type).q, type).not.toHaveProperty("noted");
    }
    // whether it is 41 letters or 80 is nobody's business, and a novel gets no more room than a few lines
    expect([1, 40, 41, 80, 900].map((n) => asked("choice", { note: "x".repeat(n) }).q.noted)).toEqual([1, 1, 2, 2, 4]);
    // only a picture for viewers has to know it: in a living room everything stays as it is
    expect(asked("choice", { note }, {}).q).not.toHaveProperty("noted");
    expect(asked("classic", { note }).q).not.toHaveProperty("noted");
  });

  it("tells nobody what kind of round comes first, nor the place of a street in its address", () => {
    const list = { type: "toplist", questions: [{ q: "?", entries: [{ name: "a" }, { name: "b" }] }] };
    const rounds = [list, { type: "anythingle", questions: [{ q: "?", target: { name: "x" } }] }];
    const kinds = (one) => [one.toplist, one.anythingle].map(Boolean);
    for (const round of rounds) expect(kinds(buildLive(game(round, { stage: "start" })))).toEqual([false, false]);
    expect(kinds(buildLive(game(list)))).toEqual([true, false]);
    const street = "https://www.mapillary.com/app/?lat=48.85&lng=2.29&pKey=123&focus=photo";
    const sent = buildPresentQ(game({ type: "map", questions: [{ q: "?", lat: 48.85, lng: 2.29, street }] })).q.street;
    expect(sent).toContain("123");
    expect(sent).not.toMatch(/48|2\.29/);
  });

  it("says what stands in front of the options, and that the votes are being counted", () => {
    const round = { type: "choice", questions: [{ q: "?", options: ["a", "b"], correct: 0 }] };
    const signs = ["1", "2"];
    expect(normalizePresent(travel(buildPresentQ(game(round), { signs }))).q.signs).toEqual(signs);
    expect(buildPresentQ(game(round)).q).not.toHaveProperty("signs");
    const live = (opts) => normalizeLive(travel(buildLive(game(round), opts)));
    expect(live({}).closing).toBe(false);
    expect(live({ closing: true }).closing).toBe(true);
    expect(live({}).concluding).toBe(false);
    expect(live({ concluding: true }).concluding).toBe(true);
    expect(live({}).standings.map((s) => !!s.chat)).toEqual([true, false]);
    // who presses "reveal" when the time is up, means the same as a moment before. Once somebody has asked for the
    // answer, it is another press: the chats have to stop
    expect(momentOf(live({ closing: true }))).toBe(momentOf(live({})));
    expect(momentOf(live({ closing: true, concluding: true }))).not.toBe(momentOf(live({ closing: true })));
    // the show's own part has been made and checked elsewhere (payload.js)
    expect(buildLive(game(round), { show: { voters: 3 } }).show).toEqual({ voters: 3 });
    expect(live({ show: { voters: 3 } })).not.toHaveProperty("show");
  });
});
