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

  it("makes nothing of a name in which there is nothing to be seen", () => {
    const blank = [
      "\u3164",
      "\uFFA0",
      "\u115F",
      "\u2800\u2800",
      "\u034F",
      "\u17B4",
      "\u180B",
      "\uFE0F",
      "\u0301",
      "---",
    ];
    expect(blank.map((raw) => cleanName(raw)).join("")).toBe("");
    expect(cleanName("a\u034Fb\u3164")).toBe("ab");
    for (const name of ["42", "🎉", "🇩🇪", "X"]) expect(cleanName(name)).toBe(name);
  });

  it("leaves out signs that nobody wants on a stream, and those that are as wide as a line", () => {
    expect(cleanName("\u5350 Max \u534D\u0FD5")).toBe("Max");
    expect(cleanName("\uFDFD\u{12031}")).toBe("");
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
      "Zԝiebel", // (a rare one)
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

  it("finds the worst ones wherever they stand", () => {
    const worst = makeNameFilter([], { anywhere: ["kiwwi"], harmless: ["mikiwwick"] });
    const found = [
      "KIWWI",
      "thekiwwi",
      "xXkiwwiXx",
      "kiwwi99",
      "bigkiwwikiller",
      "kiiwwwwii",
      "k1ww1",
      "klwwl",
      "k*wwi",
    ];
    const inPieces = ["ki_wwi", "xX_k_iw_wi_Xx", "k.i.w.w.i", "ki_wwis"];
    const otherLetters = ["κiwwi", "🅺🅸🆆🆆🅸", "🇰🇮🇼🇼🇮", "ᴋɪᴡᴡɪ"];
    for (const name of [...found, ...inPieces, ...otherLetters]) expect([name, worst(name)]).toEqual([name, true]);
    // (one w is too few, a word of its own is none of these, nor are two that only stand side by side)
    for (const name of ["Kiwi", "Mikiwwick", "Heikiw_Wilma", "kaki_wwinter", "k_w_w"])
      expect([name, worst(name)]).toEqual([name, false]);
  });

  it("knows figures that mean something, and years that don't", () => {
    for (const name of ["Max1488", "14/88", "88_14", "HH88", "hh 88"]) expect([name, bad(name)]).toEqual([name, true]);
    for (const name of ["Anna88", "1888", "Max_1988", "21488", "Ohh88"])
      expect([name, bad(name)]).toEqual([name, false]);
  });
});

describe("the list that comes with the app", () => {
  it("is there, and leaves people and towns in peace", async () => {
    const { HARMLESS, unwantedWords, wordsAnywhere } = await import("../../data/unwantedWords.js");
    const words = unwantedWords();
    expect(words.length).toBeGreaterThan(700);
    // written the way the filter compares: otherwise a word would never be found
    const odd = (w) => plain(w) !== w || w.length < 3 || /\s/.test(w);
    expect([...words, ...wordsAnywhere(), ...HARMLESS].filter(odd)).toEqual([]);

    const bad = await loadNameFilter();
    for (const word of words.filter((w) => /^[a-z]{5,}$/.test(w)).slice(0, 200))
      expect(bad(`xX_${word}_Xx`)).toBe(true);
    for (const word of wordsAnywhere()) {
      const half = Math.ceil(word.length / 2);
      for (const name of [`my${word}`, `${word}99`, `Big${word}Fan`, `${word.slice(0, half)}_${word.slice(half)}`])
        expect([word, bad(name)]).toEqual([word, true]);
    }
    for (const name of [
      ...HARMLESS,
      "Krauschwitz",
      "Bayerisch Eisenstein",
      "Schwarzenegger",
      "Kikeriki",
      "das_pasta_monster",
      "Geschäftsführer",
      "Kummer",
      "Willy_Wonka",
      "Knochenjochen",
      "Pfiffikus",
      "Hancock",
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
