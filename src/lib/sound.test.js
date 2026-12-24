import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { EDITIONS } from "./edition.js";
import { LAUNCH } from "./launch.js";

const KINDS =
  "reveal correct wrong timeup buzz win fanfare select coin levelup zap shatter thud moo sparkle rattle unwrap jingle warp toy first launch".split(
    " ",
  );

/** Web Audio, as far as lib/sound.js needs it. It writes down what is done to it, and what a browser would refuse. */
const made = { gains: [], sources: [], wrong: [] };
const fine = (n, what) => (Number.isFinite(n) && n >= 0) || made.wrong.push(`${what}: ${n}`);

class Param {
  constructor(value) {
    this.value = value;
    this.steps = [];
  }
  setValueAtTime(v, at) {
    fine(v, "value");
    fine(at, "time");
    this.steps.push([v, at]);
  }
  exponentialRampToValueAtTime(v, at) {
    if (!(v > 0)) made.wrong.push(`a ramp to ${v}`);
    if (!(at > (this.steps.at(-1)?.[1] ?? 0))) made.wrong.push(`a ramp that ends before it starts: ${at}`);
    this.steps.push([v, at]);
  }
  setTargetAtTime() {}
}

class Node {
  connect(next) {
    return next;
  }
}

class Source extends Node {
  frequency = new Param(440);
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
  currentTime = 0;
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
  createBiquadFilter = () => Object.assign(new Node(), { frequency: new Param(350) });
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
      for (const kind of KINDS) {
        const before = made.sources.length;
        sound.playSound(kind);
        expect(made.wrong, `${edition}: ${kind}`).toEqual([]);
        // (what only belongs to Christmas has no sound in space)
        if (edition === "xmas" || !["rattle", "unwrap", "jingle"].includes(kind))
          expect(made.sources.length, `${edition}: ${kind}`).toBeGreaterThan(before);
      }
    }
  });

  it("start in silence: whatever begins a moment too early would be heard as a click", () => {
    for (const edition of EDITIONS) {
      sound.setSoundEdition(edition);
      for (const kind of KINDS.filter((k) => k !== "launch")) sound.playSound(kind);
    }
    expect(made.gains.length).toBeGreaterThan(100);
    for (const gain of made.gains) expect(gain.value).toBe(0);
  });

  it("of the flight to the first round are over when it is", () => {
    for (const edition of EDITIONS) {
      made.sources = [];
      sound.setSoundEdition(edition);
      sound.playSound("launch");
      const ends = Math.max(...made.sources.map((s) => s.to));
      expect(ends).toBeGreaterThan(LAUNCH - 1);
      expect(ends).toBeLessThan(LAUNCH + 0.5);
    }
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
