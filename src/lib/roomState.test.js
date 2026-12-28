import { describe, expect, it } from "vitest";
import { DEPARTURE } from "./launch.js";
import { answerTo, atBuzzer, isDevice, normalizeState, placeOf } from "./roomState.js";

describe("normalizeState", () => {
  it("reads what the host says", () => {
    const state = normalizeState({
      phase: "choice",
      qKey: "1-2",
      asked: "abc",
      opened: "def",
      opens: 1_800_000_000_400,
      quick: true,
      options: ["Yes", "No"],
      here: ["a", "b"],
      round: 1,
      scores: [{ id: "p1", name: "Mia", score: 30, color: null, emoji: "robot", deviceIds: ["a"] }],
      screens: [{ id: "tv1", role: "tv", full: true, can: true, sound: false }],
      tvWish: { id: "w", on: true },
      edition: "xmas",
    });
    expect(state).toMatchObject({
      phase: "choice",
      qKey: "1-2",
      opened: "def",
      opens: 1_800_000_000_400,
      quick: true,
      options: ["Yes", "No"],
      here: ["a", "b"],
      round: 1,
      edition: "xmas",
      known: ["tv1"],
      screens: [{ role: "tv", full: true, can: true, sound: false }],
      tvWish: { id: "w", on: true },
    });
    expect(state.scores[0].deviceIds).toEqual(["a"]);
  });

  it("knows the place before the first round", () => {
    expect(normalizeState({ round: DEPARTURE }).round).toBe(DEPARTURE);
    expect(normalizeState({ round: DEPARTURE - 1 }).round).toBe(0);
  });

  it("is nothing without a message", () => {
    for (const raw of [null, undefined, "", 0]) expect(normalizeState(raw)).toBe(null);
  });

  it("makes something of anything", () => {
    const junk = [
      ...[7, "x", [], {}, { opened: 7, opens: "soon" }],
      { here: 5, scores: "x", teams: [null, {}], screens: [null, 3], tvWish: [], out: {} },
    ];
    const nothing = { phase: "idle", qKey: null, opened: "", opens: null, edition: null, tvWish: null, out: [] };
    for (const raw of junk) {
      expect(normalizeState(raw)).toMatchObject(nothing);
      expect(atBuzzer(normalizeState(raw))).toEqual({ buzzer: null, out: [] });
    }
  });
});

it("translates phones into players and teams at the buzzer", () => {
  const scores = [
    { id: "p1", name: "Mia", score: 0, deviceIds: ["a", "b"] },
    { id: "p2", name: "Tom", score: 0, deviceIds: ["c"] },
  ];
  expect(atBuzzer(normalizeState({ lockedBy: "b", out: ["c"], scores }))).toMatchObject({
    buzzer: { id: "p1" },
    out: ["p2"],
  });
  expect(atBuzzer(null)).toEqual({ buzzer: null, out: [] });
});

describe("answers", () => {
  it("counts only what can be an answer to the question", () => {
    const choice = { phase: "choice", options: ["a", "b", "c"] };
    expect(answerTo(choice, 2)).toBe(2);
    for (const no of [3, -1, 1.5, "1", NaN, null, undefined, {}]) expect(answerTo(choice, no)).toBe(null);
    expect(answerTo({ phase: "slider" }, 140)).toBe(100);
    expect(answerTo({ phase: "number" }, -4000.5)).toBe(-4000.5);
    expect(answerTo({ phase: "number" }, 1e80)).toBe(1e80);
    for (const no of [Infinity, NaN, "12"]) expect(answerTo({ phase: "number" }, no)).toBe(null);
    expect(answerTo({ phase: "text" }, "x".repeat(500))).toHaveLength(200);
    expect(answerTo({ phase: "text" }, 12)).toBe(null);
  });

  it("counts only places on this planet", () => {
    expect(placeOf({ lat: 52.5, lng: 13.4, more: 1 })).toEqual({ lat: 52.5, lng: 13.4 });
    expect(placeOf({ lat: 10, lng: 190 })).toEqual({ lat: 10, lng: 190 }); // (once around the world)
    for (const no of [null, {}, { lat: "1", lng: 2 }, { lat: 91, lng: 0 }, { lat: 0, lng: 1e9 }])
      expect(placeOf(no)).toBe(null);
  });
});

it("never believes that somebody from outside is the host or a chat", () => {
  expect(isDevice("k3j2h1g")).toBe(true);
  for (const no of ["host", "chat:mia", "", null, 7, {}, "x".repeat(65)]) expect(isDevice(no)).toBe(false);
});
