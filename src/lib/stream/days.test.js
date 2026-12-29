import { describe, expect, it } from "vitest";
import { isDay, shortDay, today, wholeDay } from "./days.js";

describe("days", () => {
  it("are those of the calendar on the wall, however late it gets", () => {
    expect(today(new Date(2026, 11, 29, 0, 5))).toBe("2026-12-29");
    expect(today(new Date(2026, 11, 29, 23, 55))).toBe("2026-12-29");
    expect(today(new Date(2027, 0, 1))).toBe("2027-01-01");
  });

  it("are written the way people write them", () => {
    const now = new Date(2027, 0, 3, 20);
    expect([shortDay("2026-12-05", "de", now), shortDay("2026-12-05", "en", now)]).toEqual(["5.12.", "5 Dec"]);
    expect([wholeDay("2026-12-29", "de"), wholeDay("2026-12-29", "en")]).toEqual(["29.12.2026", "29 December 2026"]);
  });

  it("have their year with them when they are long ago", () => {
    const now = new Date(2027, 11, 3, 20);
    expect([shortDay("2026-12-05", "de", now), shortDay("2026-12-05", "en", now)]).toEqual(["5.12.2026", "5 Dec 2026"]);
    expect(shortDay("2027-09-30", "de", now)).toBe("30.9.");
  });

  it("have to be there", () => {
    expect(["2026-12-22", "2028-02-29"].filter(isDay)).toHaveLength(2);
    const nonsense = ["2026-02-30", "2026-13-01", "2026-1-1", "22.12.2026", "", null, undefined, 20261222, {}, []];
    expect(nonsense.filter(isDay)).toEqual([]);
  });
});
