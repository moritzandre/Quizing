import { afterEach, describe, expect, it, vi } from "vitest";
import { makeCanvas } from "./pixelTools.js";

afterEach(() => vi.unstubAllGlobals());

describe("an empty picture", () => {
  /** Makes one and says what it is like: its size, and how the browser was told to keep it. */
  const made = (w, h) => {
    const wishes = [];
    vi.stubGlobal("document", { createElement: () => ({ getContext: (...how) => void wishes.push(how) }) });
    const { width, height } = makeCanvas(w, h);
    return { width, height, wishes };
  };

  it("has whole pixels, and at least one of them", () => {
    expect(made(12.4, 2.6)).toMatchObject({ width: 12, height: 3 });
    expect(made(0, 7)).toMatchObject({ width: 1, height: 7 });
  });

  it("stays in the computer's own memory if it is a little one", () => {
    const inMemory = [["2d", { willReadFrequently: true }]];
    expect(made(40, 48).wishes).toEqual(inMemory);
    expect(made(300, 50).wishes).toEqual(inMemory);
  });

  it("is left to the browser if it is as big as a scenery, and to whoever paints on it", () => {
    expect(made(480, 270).wishes).toEqual([]);
  });
});
