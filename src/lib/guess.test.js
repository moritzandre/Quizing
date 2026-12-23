import { describe, expect, it } from "vitest";
import { guessSpots, numberGlyphs, plainNumber, readNumber, writeNumber } from "./guess.js";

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

describe("reading numbers", () => {
  it("four thousand is four thousand, whatever stands between its digits", () => {
    for (const lang of ["de", "en"]) {
      for (const text of ["4000", "4.000", "4,000", "4 000", "4'000", "4’000", " 4000 ", "+4000"])
        expect(readNumber(text, lang), `${text} (${lang})`).toBe(4000);
      expect(readNumber("1.234.567", lang)).toBe(1234567);
      expect(readNumber("1,234,567", lang)).toBe(1234567);
    }
  });

  it("knows decimals, with a comma or a point", () => {
    for (const lang of ["de", "en"]) {
      expect([",5", "3,5", "3.5", "0,125", "0.125", "64.60"].map((text) => readNumber(text, lang))).toEqual([
        0.5, 3.5, 3.5, 0.125, 0.125, 64.6,
      ]);
      expect(readNumber("1.234,5", lang)).toBe(1234.5);
      expect(readNumber("1,234.5", lang)).toBe(1234.5);
      expect(readNumber("3,", lang)).toBe(3); // somebody is still typing
    }
  });

  it("where it could be both, the language decides", () => {
    expect([readNumber("3,142", "de"), readNumber("3.142", "de")]).toEqual([3.142, 3142]);
    expect([readNumber("3,142", "en"), readNumber("3.142", "en")]).toEqual([3142, 3.142]);
  });

  it("goes below zero, with any kind of minus", () => {
    expect(["-5", "−5", "– 5", "-1.500", "-0,5"].map((text) => readNumber(text, "de"))).toEqual([
      -5, -5, -5, -1500, -0.5,
    ]);
  });

  it("anything else is no number", () => {
    for (const text of ["", " ", "-", ".", "abc", "12a", "1.2.3", "1,2,3", "--5", "5-", "1e5", null, undefined])
      expect(readNumber(text), String(text)).toBe(null);
  });

  it("reads what plainNumber has written", () => {
    expect([plainNumber(4000, "de"), plainNumber(64.6, "de"), plainNumber(-3.5)]).toEqual(["4000", "64,6", "-3.5"]);
    expect([plainNumber(null), plainNumber(undefined), plainNumber(NaN)]).toEqual(["", "", ""]);
    for (const lang of ["de", "en"])
      for (const value of [0, 5, -5, 3.142, 12.345, 0.125, 1730, 4000, 12345.678, -1000.5, 1e9])
        expect(readNumber(plainNumber(value, lang), lang), `${value} (${lang})`).toBe(value);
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
