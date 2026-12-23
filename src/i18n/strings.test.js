import { describe, it, expect } from "vitest";
import { STRINGS, translate } from "./strings.js";
import { RECAP_VARIANTS, ROUND_TYPES, XMAS_RECAP_VARIANTS } from "../lib/model.js";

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

  it("name every round type and every recap minigame", () => {
    for (const type of ROUND_TYPES)
      for (const part of ["label", "desc"]) expect(STRINGS.en).toHaveProperty([`round.${type}.${part}`]);
    for (const variant of [...RECAP_VARIANTS, ...XMAS_RECAP_VARIANTS])
      expect(STRINGS.en).toHaveProperty([`recap.${variant}`]);
  });

  it("fall back to English, then to the key", () => {
    expect(translate("fr", "common.done")).toBe(STRINGS.en["common.done"]);
    expect(translate("de", "no.such.key")).toBe("no.such.key");
    expect(translate("en", "play.round", { n: 3 })).toContain("3");
  });
});
