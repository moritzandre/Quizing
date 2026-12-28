import { describe, expect, it } from "vitest";
import { trim } from "./once.js";

describe("trim", () => {
  it("leaves a list alone as long as it isn't too long", () => {
    const list = new Set([1, 2, 3, 4]);
    trim(list, 4);
    expect([...list]).toEqual([1, 2, 3, 4]);
  });

  it("forgets the oldest quarter of one that is, of a set or of a map", () => {
    const numbers = Array.from({ length: 9 }, (_, i) => i);
    const set = new Set(numbers);
    trim(set, 8);
    expect([...set]).toEqual([2, 3, 4, 5, 6, 7, 8]);
    const map = new Map(numbers.map((n) => [n, `m${n}`]));
    trim(map, 8);
    expect([...map.keys()]).toEqual([2, 3, 4, 5, 6, 7, 8]);
  });

  it("keeps up with a big chat for hours", () => {
    const list = new Set();
    const from = performance.now();
    for (let i = 0; i < 400_000; i++) {
      list.add(i);
      trim(list);
    }
    expect(performance.now() - from).toBeLessThan(2000); // (it takes a tenth of a second; forgetting one at a time, more than three)
    expect(list.has(399_999)).toBe(true);
    expect(list.size).toBeGreaterThanOrEqual(15_000);
  });
});
