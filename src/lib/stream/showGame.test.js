import { describe, expect, it } from "vitest";
import {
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
  scoreAnswers,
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
    expect(show.show).toEqual({ id: "s1", way: "guests", hostPlays: true, off: [] });
    expect(game(HINTS, { show: { id: "s1", off: ["mira", 7] } }).show).toMatchObject({ way: "chat", off: ["mira"] });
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
    expect(anyTurnOrder([CHAT, { ...TOM, score: 5 }])).toEqual(["tom"]);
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
    // everybody still sees how many there are
    expect(openCards("hints", { hints: sent({}, { careful: true }) }, Infinity)).toHaveLength(3);
    // and when the answers are gone through at the end, all of them lie open
    const batch = { ...HINTS, reveal: "end" };
    const all = buildPresentQ(game(batch, { reviewing: true }), { careful: true }).q.hints;
    expect(all.filter((h) => h === "…")).toEqual([]);
  });

  it("says what stands in front of the options, and that the votes are being counted", () => {
    const round = { type: "choice", questions: [{ q: "?", options: ["a", "b"], correct: 0 }] };
    const signs = ["1", "2"];
    expect(normalizePresent(travel(buildPresentQ(game(round), { signs }))).q.signs).toEqual(signs);
    expect(buildPresentQ(game(round)).q).not.toHaveProperty("signs");
    const live = (opts) => normalizeLive(travel(buildLive(game(round), opts)));
    expect(live({}).closing).toBe(false);
    expect(live({ closing: true }).closing).toBe(true);
    expect(live({}).standings.map((s) => !!s.chat)).toEqual([true, false]);
    // a second tap on "reveal" is another one, now that it means something else
    expect(momentOf(live({ closing: true }))).not.toBe(momentOf(live({})));
    // the show's own part has been made and checked elsewhere (payload.js)
    expect(buildLive(game(round), { show: { voters: 3 } }).show).toEqual({ voters: 3 });
    expect(live({ show: { voters: 3 } })).not.toHaveProperty("show");
  });
});
