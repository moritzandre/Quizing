import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { FARM_SONGS } from "./farmSongs.js";
import { noteHz, parseBars } from "./carols.js";

/** Length of a PCM .wav in seconds, from its header. */
const seconds = (buf) => buf.readUInt32LE(40) / buf.readUInt32LE(28);

const beatsOf = (bar) => bar.reduce((sum, n) => sum + n.beats, 0);

describe("country songs", () => {
  it.each(Object.keys(FARM_SONGS))("%s: full bars, real notes, chords that can be played, one per bar", (key) => {
    const { tune, meter, chords } = FARM_SONGS[key];
    const bars = parseBars(tune);
    const beats = bars.map(beatsOf);
    for (const n of beats.slice(1, -1)) expect(n).toBeCloseTo(meter);
    expect(Math.max(beats[0], beats.at(-1))).toBeLessThanOrEqual(meter);
    for (const { note } of bars.flat()) expect(note === "-" || noteHz(note) > 0, note).toBe(true);
    expect(chords.split(" ")).toHaveLength(bars.length);
    for (const chord of chords.split(/[ /]/)) expect(noteHz(`${chord.replace(/m$/, "")}3`), chord).toBeGreaterThan(0);
  });

  it.each(Object.keys(FARM_SONGS))("%s has been baked as it stands here (npm run farm:quiz)", (key) => {
    const { tune, beat } = FARM_SONGS[key];
    const file = readFileSync(new URL(`../../public/farm/${key}.wav`, import.meta.url));
    expect(seconds(file)).toBeCloseTo(beatsOf(parseBars(tune).flat()) * beat + 0.4, 2); // the last note dies away
  });
});
