import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { noteHz, parseBars } from "../data/carols.js";
import { EDITIONS } from "./edition.js";
import { DANCE, FARM_SEQUENCES, RIDE } from "./farmSounds.js";
import { LAUNCH } from "./launch.js";

const KINDS =
  "reveal correct wrong timeup buzz win fanfare select coin levelup zap shatter thud moo sparkle warp toy first launch".split(
    " ",
  );
/** What is only to be heard in one edition. */
const OWN = { xmas: ["rattle", "unwrap", "jingle"], farm: ["sow", "bloom"] };
/** So often a sound has to be played until all its versions have had their turn. */
const versions = (kind) => (Array.isArray(FARM_SEQUENCES[kind]?.[0]) ? FARM_SEQUENCES[kind].length : 1);

/** Web Audio, as far as lib/sound.js needs it. It writes down what is done to it, and what a browser would refuse. */
const made = { gains: [], sources: [], wrong: [] };
const fine = (n, what, least = 0) => (Number.isFinite(n) && n >= least) || made.wrong.push(`${what}: ${n}`);
const clock = { now: 0, step: 0 }; // it can go on whenever somebody looks at it

class Param {
  constructor(value, least = 0) {
    this.value = value;
    this.least = least;
    this.steps = [];
  }
  setValueAtTime(v, at) {
    fine(v, "value", this.least);
    fine(at, "time");
    this.steps.push([v, at]);
  }
  exponentialRampToValueAtTime(v, at) {
    if (!(v > 0)) made.wrong.push(`a ramp to ${v}`);
    this.linearRampToValueAtTime(v, at);
  }
  linearRampToValueAtTime(v, at) {
    fine(v, "value", this.least);
    if (!(at > (this.steps.at(-1)?.[1] ?? 0))) made.wrong.push(`a ramp that ends before it starts: ${at}`);
    this.steps.push([v, at]);
  }
  setTargetAtTime(v, at) {
    fine(v, "value", this.least);
    fine(at, "time");
    this.target = v;
  }
}

class Node {
  connect(next) {
    return next;
  }
}

class Source extends Node {
  frequency = new Param(440);
  detune = new Param(0, -Infinity);
  playbackRate = new Param(1);
  start(at) {
    fine(at, "start");
    this.from = at;
  }
  stop(at) {
    if (!(at > this.from)) made.wrong.push(`ends at ${at}, before ${this.from}`);
    this.to = at;
  }
}

class FakeAudio {
  get currentTime() {
    return (clock.now += clock.step);
  }
  sampleRate = 44100;
  state = "running";
  destination = new Node();
  source() {
    const source = new Source();
    made.sources.push(source);
    return source;
  }
  createOscillator = this.source;
  createBufferSource = this.source;
  createBiquadFilter = () =>
    Object.assign(new Node(), { frequency: new Param(350), Q: new Param(1), gain: new Param(0, -Infinity) });
  createStereoPanner = () => Object.assign(new Node(), { pan: new Param(0, -1) });
  createDelay = () => Object.assign(new Node(), { delayTime: new Param(0) });
  createBuffer = (_, length) => ({ sampleRate: 44100, getChannelData: () => new Float32Array(Math.min(length, 8)) });
  createGain() {
    const node = Object.assign(new Node(), { gain: new Param(1) });
    made.gains.push(node.gain);
    return node;
  }
}

describe("sounds", () => {
  let sound;
  beforeAll(async () => {
    globalThis.window = { AudioContext: FakeAudio };
    sound = await import("./sound.js");
    await sound.fetchSounds("farm");
  });
  afterAll(() => {
    delete globalThis.window;
  });
  beforeEach(() => {
    made.gains = [];
    made.sources = [];
    made.wrong = [];
  });

  it("can all be played, in every edition", () => {
    for (const edition of EDITIONS) {
      sound.setSoundEdition(edition);
      for (const kind of [...KINDS, ...(OWN[edition] || [])]) {
        const before = made.sources.length;
        sound.playSound(kind);
        expect(made.wrong, `${edition}: ${kind}`).toEqual([]);
        expect(made.sources.length, `${edition}: ${kind}`).toBeGreaterThan(before);
      }
    }
  });

  it("of the farm are complete: every step can be heard, in every version", () => {
    sound.setSoundEdition("farm");
    for (const [kind, steps] of Object.entries(FARM_SEQUENCES)) {
      made.sources = [];
      for (let i = 0; i < versions(kind); i++) sound.playSound(kind);
      expect(made.wrong, kind).toEqual([]);
      // (a step that goes wrong is skipped in silence, together with all that come after it)
      expect(made.sources.length, kind).toBeGreaterThanOrEqual(steps.flat().length);
    }
  });

  it("of the farm have to be fetched: until they are there, the usual ones are heard", async () => {
    vi.resetModules();
    const fresh = await import("./sound.js");
    const heard = () => {
      made.sources = [];
      fresh.playSound("coin");
      return JSON.stringify(made.sources.map(({ from, to, frequency }) => [from, to, frequency.steps]));
    };
    const usual = heard();
    fresh.setSoundEdition("farm");
    expect(heard()).toBe(usual);
    await fresh.fetchSounds("farm"); // (it is on already: they are heard from now on)
    expect(heard()).not.toBe(usual);
    expect(made.wrong).toEqual([]);
  });

  it("take turns if there are several versions", () => {
    sound.setSoundEdition("farm");
    const heard = Array.from({ length: versions("wrong") * 2 }, () => {
      made.sources = [];
      sound.playSound("wrong");
      return JSON.stringify(made.sources.map((s) => [s.from, s.frequency.steps]));
    });
    const [once, again] = [heard.slice(0, versions("wrong")), heard.slice(versions("wrong"))];
    expect(new Set(once).size).toBe(versions("wrong"));
    expect(again).toEqual(once);
  });

  it("start together, however long it takes to write them down", () => {
    sound.setSoundEdition("farm");
    clock.step = 0.01;
    sound.playSound("fanfare");
    clock.step = 0;
    const first = Math.min(...made.sources.map((s) => s.from));
    expect(made.sources.filter((s) => s.from === first).length).toBeGreaterThan(2); // strings, bass and brass
  });

  it("start in silence: whatever begins a moment too early would be heard as a click", () => {
    for (const edition of EDITIONS) {
      sound.setSoundEdition(edition);
      for (const kind of KINDS.filter((k) => k !== "launch"))
        for (let i = 0; i < versions(kind); i++) sound.playSound(kind);
    }
    expect(made.gains.length).toBeGreaterThan(100);
    for (const gain of made.gains) expect(gain.value).toBe(0);
  });

  it("are as loud as somebody would like to have this page, also those that are still on", () => {
    sound.setSoundEdition("classic");
    const asEver = sound.setLoudness(0.4);
    sound.playSound("launch");
    sound.playSound("coin");
    const dials = made.gains.filter((gain) => gain.value === 0.4);
    expect(dials).toHaveLength(1); // (one for all of them)
    sound.setLoudness(7);
    expect(dials[0].target).toBe(1);
    sound.setLoudness(0);
    expect(dials[0].target).toBe(0);
    asEver();
    expect(dials[0].target).toBe(1);
    expect(made.wrong).toEqual([]);
  });

  it("of the flight to the first round are over when it is", () => {
    clock.now = 0;
    for (const edition of EDITIONS) {
      made.sources = [];
      sound.setSoundEdition(edition);
      sound.playSound("launch");
      const ends = Math.max(...made.sources.map((s) => s.to));
      expect(ends).toBeGreaterThan(LAUNCH - 1);
      expect(ends).toBeLessThan(LAUNCH + 0.5);
    }
  });

  it("of the ride to the farm go by its timetable", () => {
    const { brake, end, ...moments } = RIDE;
    const heard = FARM_SEQUENCES.launch.map((step) => step.start);
    for (const at of [brake[0], ...Object.values(moments).flat()])
      expect(Math.min(...heard.map((start) => Math.abs(start - at))), `at ${at} s`).toBeLessThan(0.01);
    expect(Math.max(...heard)).toBeLessThan(end);
  });

  it("play a dance on the farm that comes out even: four beats in a bar, and a chord for every half of it", () => {
    const bars = parseBars(DANCE.tune);
    for (const bar of bars) {
      expect(bar.reduce((sum, n) => sum + n.beats, 0)).toBe(4);
      for (const { note } of bar) expect(noteHz(note), note).toBeGreaterThan(0);
    }
    expect(DANCE.chords.split(" ")).toHaveLength(bars.length * 2);
  });

  it("stay away while they are off", () => {
    sound.setMuted(true);
    sound.playSound("win");
    sound.setMuted(false);
    expect(made.sources).toEqual([]);
  });

  it("are heard on the TV all the same: it only does what the host says", () => {
    const saved = {};
    globalThis.localStorage = { getItem: (k) => saved[k] ?? null, setItem: (k, v) => (saved[k] = v) };
    sound.setMuted(true);
    const leave = sound.ignoreMute();
    sound.playSound("win");
    expect(made.sources.length).toBeGreaterThan(0);
    leave();
    expect(sound.isMuted()).toBe(true); // the computer's switch is still where it was
    sound.setMuted(false);
    delete globalThis.localStorage;
  });
});
