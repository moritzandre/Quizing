import { expect, test } from "vitest";
import { withBreaks } from "./syllables.js";

const seen = (text) => withBreaks(text).replaceAll("\u00AD", "-");

test("a long word breaks where one would break it by hand", () => {
  for (const word of [
    "Natur-wis-sen-schaf-ten",
    "Per-sön-lich-kei-ten",
    "Weih-nachts-markt-ge-schich-ten",
    "Weih-nachts-bräu-che",
    "Weih-nachts-plätz-chen",
    "Rede-wen-dun-gen",
    "Geschwin-dig-kei-ten",
    "Stadt-rund-fahrt",
    "Erklä-run-gen",
    "Künst-ler-na-men",
    "Bequem-lich-keit",
    "Under-ground",
  ])
    expect(seen(word.replaceAll("-", ""))).toBe(word);
});

test("short words and everything between words stay as they are", () => {
  for (const text of ["Sport", "Film ab!", "Wer hat's gesagt?", "1999 – 2024", "", "Rhythms", "日本の映画と音楽の歴史"])
    expect(withBreaks(text)).toBe(text);
  expect(seen("Berühmte Persönlichkeiten & Co.")).toBe("Berühmte Per-sön-lich-kei-ten & Co.");
});
