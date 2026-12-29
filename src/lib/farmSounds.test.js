import { describe, expect, it } from "vitest";
import { noteHz, parseBars } from "../data/carols.js";
import { DANCE, FARM_SEQUENCES, PRIZE, RIDE } from "./farmSounds.js";

/** All versions of a sound. */
const versionsOf = (kind) => (Array.isArray(FARM_SEQUENCES[kind][0]) ? FARM_SEQUENCES[kind] : [FARM_SEQUENCES[kind]]);
const KINDS = Object.keys(FARM_SEQUENCES);
const starts = (step) => step.start || 0;
const ends = (step) => starts(step) + (step.dur ?? 0.2);

/** What plays a note (anything else rattles, puffs or says something). */
const PLAYS = ["string", "guitar", "bass", "cowbell", "barnbell", "chime", "tin"];
const isFiddle = (step) => step.voice === "throat" && step.formants.length === 4;
const isMusic = (step) => PLAYS.includes(step.of) || ["flute", "horn"].includes(step.voice) || isFiddle(step);

describe("the dance", () => {
  const voices = Object.fromEntries(["tune", "second", "bass"].map((name) => [name, parseBars(DANCE[name])]));
  const chords = DANCE.chords.split(" ");
  const CHORDS = { G: ["G", "B", "D"], F: ["F", "A", "C"], C: ["C", "E", "G"], D: ["D", "F#", "A", "C"] };
  const nameOf = (note) => note.replace(/\d/, "");

  it("comes out even: four beats in a bar, in every voice, and a chord for every half of it", () => {
    for (const [name, bars] of Object.entries(voices)) {
      expect(bars, name).toHaveLength(8);
      for (const bar of bars) {
        expect(bar.reduce((sum, n) => sum + n.beats, 0)).toBe(4);
        for (const { note } of bar) expect(noteHz(note), note).toBeGreaterThan(0);
      }
    }
    expect(chords).toHaveLength(16);
  });

  it("has a second voice that keeps to the first one, and sounds well with it", () => {
    const [tune, second] = [voices.tune.flat(), voices.second.flat()];
    expect(second.map((n) => n.beats)).toEqual(tune.map((n) => n.beats));
    second.forEach(({ note }, i) => {
      const below = Math.round(12 * Math.log2(noteHz(tune[i].note) / noteHz(note)));
      expect([3, 4, 5, 7, 8, 9], `${note} under ${tune[i].note}`).toContain(below); // thirds, fourths, fifths, sixths
    });
  });

  it("has a bass that walks from chord to chord", () => {
    voices.bass.forEach((bar, i) => {
      let at = 0;
      for (const { note, beats } of bar) {
        const chord = chords[i * 2 + Math.floor(at / 2)];
        expect(CHORDS[chord], `bar ${i + 1}, beat ${at + 1}`).toContain(nameOf(note));
        at += beats;
      }
      expect(new Set(bar.map((n) => n.note)).size, `bar ${i + 1}`).toBeGreaterThan(1);
    });
  });

  it("comes home in the end", () => {
    const [tune, second, bass] = Object.values(voices).map((bars) => nameOf(bars.at(-1).at(-1).note));
    expect([tune, second, bass]).toEqual(["G", "B", "G"]);
  });
});

describe("the sounds of the farm", () => {
  it("go together, whatever comes at the same time: they are all in tune, and in the same key", () => {
    const KEY = ["G", "A", "B", "C", "D", "E", "F", "F#"];
    const NAMES = ["A", "A#", "B", "C", "C#", "D", "D#", "E", "F", "F#", "G", "G#"];
    for (const kind of KINDS)
      for (const step of versionsOf(kind).flat().filter(isMusic)) {
        // (a finger that slides or trembles is never far away from its note)
        const near = isFiddle(step) ? 0.3 : 0.01;
        const tones = isFiddle(step) ? step.pitch : [step.freq, step.to || step.freq];
        for (const hz of tones) {
          const n = 12 * Math.log2(hz / 440);
          expect(Math.abs(n - Math.round(n)), `${kind}: ${hz} Hz`).toBeLessThan(near);
          expect(KEY, `${kind}: ${hz} Hz`).toContain(NAMES[((Math.round(n) % 12) + 12) % 12]);
        }
      }
  });

  it("begin at once: they are an answer to something", () => {
    for (const kind of KINDS.filter((k) => k !== "launch"))
      for (const steps of versionsOf(kind)) expect(Math.min(...steps.map(starts)), kind).toBe(0);
  });

  it("aren't always the same where they are to be heard again and again", () => {
    for (const kind of "select coin correct wrong buzz fanfare toy zap shatter thud moo".split(" ")) {
      const versions = versionsOf(kind).map((steps) => JSON.stringify(steps));
      expect(versions.length, kind).toBeGreaterThan(1);
      expect(new Set(versions).size, kind).toBe(versions.length);
    }
  });

  it("are over when what is to be seen is over", () => {
    // the rooster shuts his beak (CROWS in farm/firstEngine.js), and the bud pops (farm/plantEngine.js)
    expect(Math.max(...FARM_SEQUENCES.first.map(ends))).toBeLessThanOrEqual(PRIZE.crows + 1.04);
    expect(Math.max(...FARM_SEQUENCES.sow.map(ends))).toBeLessThanOrEqual(1.3);
  });
});

describe("the ride to the first round", () => {
  const ride = FARM_SEQUENCES.launch;

  it("goes by its timetable", () => {
    const { brake, end, ...moments } = RIDE;
    const heard = ride.map(starts);
    for (const at of [brake[0], ...Object.values(moments).flat()])
      expect(Math.min(...heard.map((start) => Math.abs(start - at))), `at ${at} s`).toBeLessThan(0.01);
    expect(Math.max(...heard)).toBeLessThan(end);
  });

  it("is accompanied by music without a hole, until the first round begins", () => {
    let until = RIDE.go;
    for (const step of ride.filter(isMusic).sort((a, b) => a.start - b.start)) {
      if (step.start < RIDE.go) continue;
      expect(step.start, `silence after ${until} s`).toBeLessThan(until + 0.02);
      until = Math.max(until, ends(step));
    }
    expect(until).toBeGreaterThan(RIDE.end - 0.1);
  });
});
