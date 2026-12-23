import { describe, expect, it } from "vitest";
import { BANDS, RATE, listen, pretend } from "./spectrum.js";

/** Seconds of sound; `at(t)` is the sample at second t. */
const record = (seconds, at) => Float32Array.from({ length: seconds * RATE }, (_, i) => at(i / RATE));
const tone =
  (hz, loud = 0.5) =>
  (t) =>
    Math.sin(2 * Math.PI * hz * t) * loud;
const loudest = (levels) => levels.indexOf(Math.max(...levels));

describe("listen", () => {
  it("hears deep notes in the first bands and high ones in the last", () => {
    const places = [110, 440, 1000, 3000].map((hz) => loudest([...listen(record(1, tone(hz)), RATE)(0.5).levels]));
    expect(places[0]).toBeLessThan(2);
    expect(places).toEqual([...places].sort((a, b) => a - b));
    expect(new Set(places).size).toBe(4);
    expect(places[3]).toBe(BANDS - 1);
  });

  it("hears nothing in silence, before the start and after the end", () => {
    const ears = listen(record(1, tone(440)), RATE);
    for (const t of [-3, 5]) expect([...ears(t).levels]).toEqual(Array(BANDS).fill(0));
    const silence = listen(new Float32Array(RATE), RATE)(0.5);
    expect([...silence.levels]).toEqual(Array(BANDS).fill(0));
    expect(silence.hit).toBe(0);
  });

  it("notices when a new note begins, and only then", () => {
    const ears = listen(
      record(3, (t) => (t < 1 ? 0 : t < 2 ? tone(330)(t) : tone(880)(t))),
      RATE,
    );
    const hits = [0.5, 1.01, 1.5, 2.01, 2.5].map((t) => ears(t).hit);
    expect(hits[1]).toBeGreaterThan(0.12);
    expect(hits[3]).toBeGreaterThan(0.12);
    for (const i of [0, 2, 4]) expect(hits[i]).toBeLessThan(0.06);
  });

  it("dances to a quiet recording as well as to a loud one", () => {
    const [loud, quiet] = [0.8, 0.02].map((v) => [...listen(record(1, tone(440, v)), RATE)(0.5).levels]);
    quiet.forEach((level, b) => expect(level).toBeCloseTo(loud[b], 1));
    expect(Math.max(...loud)).toBeGreaterThan(0.7);
  });
});

describe("pretend", () => {
  it("makes up a tune: always between 0 and 1, never still, with new notes", () => {
    const moments = Array.from({ length: 400 }, (_, i) => pretend(i / 60));
    for (const { levels, hit } of moments)
      for (const v of [...levels, hit]) {
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThanOrEqual(1);
      }
    expect(moments.filter((m) => m.hit > 0).length).toBeGreaterThan(20);
    expect(new Set(moments.map((m) => loudest([...m.levels]))).size).toBeGreaterThan(4);
  });
});
