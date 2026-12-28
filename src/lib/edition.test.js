import { describe, it, expect, vi } from "vitest";
import { EDITIONS, EDITION_CLASS, normalizeEdition, seasonGreeting } from "./edition.js";
import { emitCue, onCue } from "./cues.js";
import { STRINGS } from "../i18n/strings.js";

const day = (month, date) => new Date(2026, month - 1, date, 12);

describe("edition", () => {
  it("is the standard version unless a valid choice says otherwise", () => {
    for (const edition of EDITIONS) expect(normalizeEdition(edition)).toBe(edition);
    for (const junk of [undefined, null, 7, {}, "XMAS", "auto", "<script>"])
      expect(normalizeEdition(junk)).toBe("classic");
  });

  it("has a name and a class of its own for every version", () => {
    for (const edition of EDITIONS)
      for (const lang of ["en", "de"]) expect(STRINGS[lang]).toHaveProperty([`edition.${edition}`]);
    expect(new Set(EDITIONS.map((edition) => EDITION_CLASS[edition])).size).toBe(EDITIONS.length);
  });

  it("greets on the right days, with words for all of them", () => {
    expect(seasonGreeting(day(12, 1))).toEqual({ key: "xmas.daysLeft", vars: { n: 23 } });
    expect(seasonGreeting(day(12, 23)).key).toBe("xmas.dayLeft");
    expect(seasonGreeting(day(12, 24)).key).toBe("xmas.eve");
    expect(seasonGreeting(day(12, 26)).key).toBe("xmas.merry");
    expect(seasonGreeting(day(12, 28))).toBeNull();
    expect(seasonGreeting(day(12, 31)).key).toBe("xmas.newYearsEve");
    expect(seasonGreeting(day(1, 1)).key).toBe("xmas.newYear");
    expect(seasonGreeting(day(6, 24))).toBeNull();
    for (let d = 1; d <= 31; d++) {
      const greeting = seasonGreeting(day(12, d));
      if (greeting) for (const lang of ["en", "de"]) expect(STRINGS[lang]).toHaveProperty([greeting.key]);
    }
  });
});

describe("cues", () => {
  it("reach every listener until it unsubscribes, and survive a broken one", () => {
    const heard = vi.fn();
    const stops = [
      onCue(() => {
        throw new Error("broken decoration");
      }),
      onCue(heard),
    ];
    emitCue("buzz", { color: "#fff" });
    expect(heard).toHaveBeenCalledWith("buzz", { color: "#fff" });
    stops.forEach((stop) => stop());
    emitCue("buzz");
    expect(heard).toHaveBeenCalledTimes(1);
  });
});
