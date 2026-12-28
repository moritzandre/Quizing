import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { loadJSON, saveJSON } from "../storage.js";
import { KEPT, clearLeftovers, forgetGuests } from "./leftover.js";

/** A storage of a browser. */
const storage = () => {
  const map = new Map();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key),
  };
};
const NOW = 1_800_000_000_000;
const show = (at) => ({ v: 1, at, seed: "seed", counts: { guest: 2 }, seats: [{ id: "a", name: "Mia" }] });
const leave = (at) => {
  localStorage.setItem("quiznight.show", JSON.stringify(show(at)));
  sessionStorage.setItem("quiznight.viewers", '{"people":[]}');
  sessionStorage.setItem("quiznight.cover", '{"card":"break"}');
};

beforeEach(() => {
  vi.stubGlobal("localStorage", storage());
  vi.stubGlobal("sessionStorage", storage());
});
afterEach(() => vi.unstubAllGlobals());

describe("what is left of a show that nobody has ended", () => {
  it("is still there after a few hours", () => {
    leave(NOW - KEPT + 1);
    expect(clearLeftovers(NOW)).toBe(false);
    expect(JSON.parse(localStorage.getItem("quiznight.show"))).toEqual(show(NOW - KEPT + 1));
    expect(sessionStorage.getItem("quiznight.viewers")).not.toBeNull();
  });

  it("is still there when the computer's clock was put back in between", () => {
    leave(NOW + 90_000);
    expect(clearLeftovers(NOW)).toBe(false);
    expect(JSON.parse(localStorage.getItem("quiznight.show"))).toEqual(show(NOW + 90_000));
  });

  it("is gone after half a day, all but the keys of its links", () => {
    for (const at of [NOW - KEPT, NOW + KEPT, undefined]) {
      leave(at);
      expect(clearLeftovers(NOW)).toBe(true);
      expect(JSON.parse(localStorage.getItem("quiznight.show"))).toEqual({
        ...JSON.parse(JSON.stringify(show(at))),
        seats: [],
        refused: [],
      });
      expect(sessionStorage.getItem("quiznight.viewers")).toBeNull();
      expect(sessionStorage.getItem("quiznight.cover")).toBeNull();
    }
  });

  it("is also how far the guests' chats were behind: only the host's own is the same next time", async () => {
    saveJSON("studio", { channel: "mira", name: "Mira", delays: { tom: 9, mira: 12, eva: 3 } });
    await forgetGuests();
    expect(await loadJSON("studio")).toEqual({ channel: "mira", name: "Mira", delays: { mira: 12 } });
    for (const settings of [null, {}, { delays: 7 }, { channel: "mira", delays: { mira: 1 } }]) {
      saveJSON("studio", settings);
      await forgetGuests();
      expect(await loadJSON("studio", null)).toEqual(settings);
    }
  });

  it("is nothing where there never was one", () => {
    expect(clearLeftovers(NOW)).toBe(false);
    expect(localStorage.getItem("quiznight.show")).toBeNull();
  });
});
