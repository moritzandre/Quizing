import { describe, expect, it } from "vitest";
import { normalizeStudio } from "./studio.js";
import { fitting, wordsIn } from "./wordList.js";

const row = (n, word = "abcdefghi") => Array.from({ length: n }, () => word).join("\n");

describe("wordsIn", () => {
  it("reads one thing per line, or between commas", () => {
    expect(wordsIn("Eva Berg\n Musterstadt ,x;;\n\n")).toEqual(["Eva Berg", "Musterstadt", "x"]);
    expect(wordsIn(" \n")).toEqual([]);
  });
});

describe("fitting", () => {
  it("leaves alone what there is room for", () => {
    for (const text of ["", "Eva Berg\n", row(200)]) expect(fitting(text)).toEqual({ kept: text, from: null });
  });

  it("cuts between two words, never in the middle of one, and says from where on", () => {
    const { kept, from } = fitting(`${row(199)}\nEva Berg-Musterfrau, Ort`);
    expect(kept).toBe(row(199));
    expect(from).toBe("Eva Berg-Musterfrau");
    // (one that ends exactly where the room ends is still in)
    expect(fitting(`${row(200)}j;k`)).toEqual({ kept: `${row(200)}j`, from: "k" });
    expect(fitting(`${row(200)}j\n\n  `)).toEqual({ kept: `${row(200)}j`, from: null });
  });

  it("keeps nothing of a single word that is longer than all the room there is", () => {
    const long = "x".repeat(2001);
    expect(fitting(long)).toEqual({ kept: "", from: long });
  });

  it("keeps as much as the settings do", () => {
    for (const text of [row(300), row(200), `${row(200)}j`]) {
      const { kept } = fitting(text);
      expect(normalizeStudio({ words: kept }).words).toBe(kept);
    }
    expect(normalizeStudio({ words: `${row(200)}j` }).words).toHaveLength(2000);
  });
});
