import { describe, it, expect } from "vitest";
import { STRINGS, addStrings, translate } from "./strings.js";
import { RECAP_VARIANTS, ROUND_TYPES } from "../lib/model.js";

// What is only loaded on demand, one file per part. Each exports its texts and adds them to the others by itself, so
// they may only be loaded after the app's own keys are written down.
const own = new Set(Object.keys(STRINGS.en));
const PARTS = await Promise.all(
  Object.entries(import.meta.glob("./show/*.js")).map(async ([file, load]) => [file, Object.values(await load())[0]]),
);

// English ordinals need their own word ("8th"), German ones only the number ("8."); callers pass both.
const holes = (s) => (s.replace("{nth}", "{n}").match(/\{\w+\}/g) || []).sort();

describe("string catalogs", () => {
  it("say everything in both languages", () => {
    const [en, de] = [STRINGS.en, STRINGS.de].map((c) => Object.keys(c).sort());
    expect(de).toEqual(en);
  });

  it("use the same {placeholders} in both languages", () => {
    for (const key of Object.keys(STRINGS.en))
      expect(holes(STRINGS.de[key] || ""), key).toEqual(holes(STRINGS.en[key]));
  });

  it("keep apart what is loaded later: no key twice, nothing in one language only", () => {
    const seen = new Set(own);
    for (const [file, { en, de }] of PARTS) {
      expect(Object.keys(de).sort(), file).toEqual(Object.keys(en).sort());
      for (const key of Object.keys(en)) {
        expect(seen.has(key), `${key} in ${file}`).toBe(false);
        seen.add(key);
      }
    }
  });

  it("can be added to", () => {
    addStrings({ en: { "test.more": "{n} more" }, de: { "test.more": "{n} mehr" } });
    expect(translate("de", "test.more", { n: 2 })).toBe("2 mehr");
    for (const lang of ["en", "de"]) delete STRINGS[lang]["test.more"];
  });

  it("name every round type and every recap minigame", () => {
    for (const type of ROUND_TYPES)
      for (const part of ["label", "desc"]) expect(STRINGS.en).toHaveProperty([`round.${type}.${part}`]);
    for (const variant of Object.values(RECAP_VARIANTS).flat()) expect(STRINGS.en).toHaveProperty([`recap.${variant}`]);
  });

  it("fall back to English, then to the key", () => {
    expect(translate("fr", "common.done")).toBe(STRINGS.en["common.done"]);
    expect(translate("de", "no.such.key")).toBe("no.such.key");
    expect(translate("en", "play.round", { n: 3 })).toContain("3");
  });
});
