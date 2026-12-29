import { describe, it, expect } from "vitest";
import { cleanName, plain, makeNameFilter, ownWords, leadsAway, loadNameFilter, MAX_NAME } from "./names.js";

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

describe("ownWords", () => {
  const check = (isHidden, names, wanted) => {
    for (const name of names) expect([name, isHidden(name)]).toEqual([name, wanted]);
  };

  it("takes what stands in a line as a whole, wherever it is in a name", () => {
    const person = ownWords("Eva Berg");
    const said = ["Eva Berg", "eva_berg", "EvaBerg99", "evabergleaks", "wusstest_du_eva_berg", "theeva_bergfan"];
    check(person, [...said, "bergeva", "Berg.Eva", "3va_b3rg", "e.v.a.b.e.r.g", "EEvaaBerrg", "*va_berg"], true);
    check(person, ["Eva", "evas_fan", "Bergziege", "berg_auf", "Evan_Bergman", ""], false);
    const place = ownWords("Kiel");
    check(place, ["Kiel", "kielerin", "wohntinkiel", "kiel24", "ausKiel", "K1el", "k_i_e_l", "KIEEEL"], true);
    check(place, ["Yuki_Elena", "Keil", "Kiesel", "Kai_elf"], false);
  });

  it("knows an address, and doesn't hide everybody with the number of the house", () => {
    const street = ownWords("Mondstraße 7\n24999");
    check(street, ["mondstrasse7", "Mondstraße 7", "in der mondstr4sse 7", "kiel24999"], true);
    check(street, ["7", "spieler_7", "lucky 7", "mondstrasse_12", "2499"], false);
  });

  it("knows both ways to write an umlaut", () => {
    check(ownWords("Jürgen"), ["juergen", "jurgen", "xXJuergenXx", "Jürgen_2"], true);
    check(ownWords("Juergen"), ["Jürgen"], true);
  });

  it("is careful with very short ones, and takes nothing for something", () => {
    const short = ownWords("Bo; 7");
    check(short, ["bo", "der_bo", "Bo99", "b_o", "spieler_7", "7"], true);
    check(short, ["Boris", "Limbo", "Robo_Tim", "17"], false);
    for (const text of ["", " ,;\n; ", "--- !?", null, undefined])
      check(ownWords(text), ["anna", "", "---", "7"], false);
  });

  it("can be told to look at whole words only", () => {
    const answer = ownWords("Ulm\nBielefeld", { inside: 7 });
    check(answer, ["Ulm", "in Ulm", "Ul m", "Uuulm", "Bielefeld", "die Bielefelder"], true);
    check(answer, ["Ulme", "Stulm", "Bulma"], false);
  });

  it("is quick, even if somebody pastes a whole page", () => {
    const many = Array.from({ length: 400 }, (_, i) => `wort${i}`).join("\n");
    const isHidden = ownWords(many);
    const at = performance.now();
    for (let i = 0; i < 100; i++) isHidden(`viewer_number_${i}`);
    isHidden("i".repeat(500));
    expect(performance.now() - at).toBeLessThan(5000); // (a quarter of a second, but often there are other tests)
    expect(isHidden("mein_wort399")).toBe(true);
  });

  it("isn't held up by somebody who types nothing but stars", () => {
    const isHidden = ownWords("Eileen\nLouis");
    const at = performance.now();
    const row = "*".repeat(160);
    for (const said of [row, `${row} ${row} ${row}`, `L${row}s`, `E${row}n ${row}`]) isHidden(said);
    expect(performance.now() - at).toBeLessThan(1500);
    check(isHidden, ["E****n", "E*l**n", "L***s"], true);
  });
});

describe("a name that leads somewhere", () => {
  it("is an address, or calls for somebody", () => {
    const yes = ["twitch.tv/spam_4u", "discord.gg/aBcDeF", "http://x", "@everyone", "komm.auf.meinen.kanal"];
    expect(yes.filter((name) => !leadsAway(name))).toEqual([]);
    expect(["Dr. Mia", "J.R.", "Tom_99", "Zoë", "St. Pauli", "3.14", "A.", ""].filter(leadsAway)).toEqual([]);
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
