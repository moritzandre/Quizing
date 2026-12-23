import { describe, expect, it } from "vitest";
import { guessSpots, numberGlyphs, writeNumber } from "./guess.js";

const spell = (value, lang) =>
  numberGlyphs(value, lang)
    .map((glyph) => glyph.digit ?? glyph.sign ?? " ")
    .join("");

describe("writing numbers", () => {
  it("leaves years in one piece and parts long numbers", () => {
    expect(spell(1730)).toBe("1730");
    expect(spell(12345)).toBe("12 345");
    expect(spell(2500000, "de")).toBe("2 500 000");
    expect(writeNumber(1730, "de")).toBe("1730");
    expect(writeNumber(12345, "de")).toBe("12.345");
  });

  it("writes decimals the way the language does, and a real minus", () => {
    expect(spell(64.6, "de")).toBe("64,6");
    expect(spell(64.6, "en")).toBe("64.6");
    expect(spell(-3)).toBe("−3");
    expect(spell(0)).toBe("0");
    expect(writeNumber(64.6, "de")).toBe("64,6");
  });

  it("only digits get a tile, and nonsense none", () => {
    expect(numberGlyphs(-1.5)).toEqual([{ sign: "−" }, { digit: "1" }, { sign: "." }, { digit: "5" }]);
    expect(numberGlyphs(NaN)).toEqual([]);
    expect(numberGlyphs(null)).toEqual([]);
    expect(writeNumber(undefined)).toBe("");
  });
});

describe("guessSpots", () => {
  it("has the truth in the middle, what is too low on the left and what is too high on the right", () => {
    const [low, right, high] = guessSpots([90, 100, 130], 100);
    expect(low).toBeLessThan(50);
    expect(right).toBe(50);
    expect(high).toBeGreaterThan(50);
    expect(high - 50).toBeGreaterThan(50 - low);
  });

  it("keeps everybody on the track and in their order, and a wild guess doesn't squash the others", () => {
    const spots = guessSpots([40, 60, 62, 64.6, 120, 1e9], 64.6);
    expect(spots).toEqual([...spots].sort((a, b) => a - b));
    expect(spots[5]).toBeLessThan(98);
    expect(spots[4] - spots[3]).toBeGreaterThan(15);
    expect(spots[3] - spots[0]).toBeGreaterThan(15);
  });

  it("a single guess stands halfway between hot and cold", () => {
    expect(guessSpots([90], 100)).toEqual([26.5]);
    expect(guessSpots([100, 170], 100)).toEqual([50, 73.5]);
  });

  it("puts everybody in the middle if all are right, and copes with nobody", () => {
    expect(guessSpots([7, 7], 7)).toEqual([50, 50]);
    expect(guessSpots([], 7)).toEqual([]);
  });
});
