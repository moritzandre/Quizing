import { describe, expect, it } from "vitest";
import { seat, turnsOf } from "./plates.js";

/** Six who knew it, the best first; the second and the last one are chats. */
const VOICES = [0, 1, 2, 3, 4, 5].map((place) => ({ place, chat: place === 1 || place === 5 ? {} : null }));
const turns = turnsOf(VOICES);
const widths = { plates: VOICES.map(() => 200), names: VOICES.map(() => 100), more: 100 };
const inRoom = (wide, rows = 1) => seat(turns, widths, { wide, rows, gap: 10 });

describe("who was right", () => {
  it("has a name on the plate as long as there is room for all of them, if need be a little smaller", () => {
    expect(inRoom(6 * 300 + 50)).toEqual({ shown: 6, named: 6, size: 1 });
    expect(inRoom(3 * 300 + 20, 2)).toEqual({ shown: 6, named: 6, size: 1 });
    expect(inRoom(6 * 300 + 40)).toEqual({ shown: 6, named: 6, size: 0.9 });
  });

  it("is at least there with a face, before anybody has to go", () => {
    expect(inRoom(6 * 200 + 50 + 200)).toEqual({ shown: 6, named: 2, size: 1 });
    expect(inRoom(6 * 200 + 50)).toEqual({ shown: 6, named: 0, size: 1 });
  });

  it("is counted if there is no room at all, but never the best one, and chats only when nobody else is left", () => {
    expect(inRoom(6 * 200 + 49)).toMatchObject({ shown: 5 });
    expect(turns).toEqual([0, 1, 3, 4, 5, 2]);
    expect(inRoom(3 * 200 + 100 + 30).shown).toBe(3); // the best one and both chats
    expect(inRoom(10)).toMatchObject({ shown: 1, named: 0 });
  });
});
