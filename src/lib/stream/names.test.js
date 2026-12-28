import { describe, it, expect } from "vitest";
import { cleanName, plain, makeNameFilter, loadNameFilter, MAX_NAME } from "./names.js";

/** Half an emoji: what is left over when a text is cut between the two halves of a character. */
const broken = (s) => /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/.test(s);

describe("cleanName", () => {
  it("leaves ordinary names alone, whatever alphabet they are written in", () => {
    for (const name of ["Jürgen", "Zoë", "さくら", "Łukasz", "Ñandú", "Anna-Lena 2", "Дмитрий"])
      expect(cleanName(name)).toBe(name);
  });

  it("makes one line of it, without what can't be seen", () => {
    expect(cleanName("  line\nbreak  ")).toBe("line break");
    expect(cleanName("a\u200bb\u200bc")).toBe("abc");
    expect(cleanName("\u202Egnp.exe\u202C name")).toBe("gnp.exe name");
    expect(cleanName("ＦＵＬＬ")).toBe("FULL");
  });

  it("takes towers of accents down", () => {
    const tower = [..."Zalgo"].map((c) => c + "\u0336\u0321\u031b\u0348\u0355\u0330".repeat(4)).join("");
    expect([...cleanName(tower)].length).toBeLessThanOrEqual(10);
  });

  it("is never too long, and never cuts a character in half", () => {
    expect([...cleanName("x".repeat(60))].length).toBe(MAX_NAME);
    for (let n = 0; n < 30; n++) expect(broken(cleanName("x".repeat(n) + "🎉👩‍👩‍👧😀".repeat(8)))).toBe(false);
  });

  it("makes nothing of what isn't a text", () => {
    for (const raw of [null, undefined, 7, {}, [], ["a"], { toString: () => "x" }]) expect(cleanName(raw)).toBe("");
  });
});

describe("makeNameFilter", () => {
  // harmless stand-ins: a short word, one of medium length, a long one
  const bad = makeNameFilter(["kuh", "zwiebel", "dingsbums"].map(plain));

  it("finds the words, whatever they are dressed in", () => {
    for (const name of [
      "Zwiebel",
      "ZWIEBEL",
      "xX_Zwiebel_Xx",
      "Zw1ebel",
      "zwi€b€l",
      "z.w.i.e.b.e.l",
      "Z w i e b e l",
      "Zwiiiebel",
      "zwiebel1999",
      "Zwіеbеl", // Cyrillic letters in between
      "Zwïébel",
      "Oberzwiebelchen",
      "Kuh",
      "die-kuh",
    ])
      expect([name, bad(name)]).toEqual([name, true]);
  });

  it("doesn't find short words inside of others, nor letters in a year", () => {
    for (const name of ["Kuhn", "Cuxhaven", "Zwieback", "Ute 1980", "Dings", "Anna", "", "さくら", "42"])
      expect([name, bad(name)]).toEqual([name, false]);
  });
});

describe("the list that comes with the app", () => {
  it("is there, and leaves people and towns in peace", async () => {
    const { unwantedWords } = await import("../../data/unwantedWords.js");
    const words = unwantedWords();
    expect(words.length).toBeGreaterThan(700);
    // written the way the filter compares: otherwise a word would never be found
    expect(words.filter((w) => plain(w) !== w || w.length < 3 || /\s/.test(w))).toEqual([]);

    const bad = await loadNameFilter();
    for (const word of words.filter((w) => /^[a-z]{5,}$/.test(w)).slice(0, 200))
      expect(bad(`xX_${word}_Xx`)).toBe(true);
    for (const name of [
      "Dickendorf",
      "Wankendorf",
      "Fischerdorf",
      "Scunthorpe",
      "Essex",
      "Matsushita",
      "Annalena",
      "Constantin",
      "Mohammed",
      "Xaver",
      "TheLegend27",
      "PixelPaul",
      "NightOwl_1988",
      "Team Rocket",
      "Die Quizzards",
    ])
      expect([name, bad(name)]).toEqual([name, false]);
  });
});
