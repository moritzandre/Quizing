/* ====================================================================
   SOUND EFFECTS (WebAudio, no asset files)
   --------------------------------------------------------------------
   Short synthesized cues for game moments, with a persisted mute.
   Framework-free; components call playSound(kind) and toggle via setMuted.
   The Christmas Edition swaps in its own set (struck bells, sleigh bells,
   carol fanfares) via setSoundEdition. Every call is also announced as a
   cue (lib/cues.js), so the scenery reacts even when the sound is muted.
   ==================================================================== */

import { emitCue } from "./cues.js";
import { carolNotes, noteHz } from "../data/carols.js";

const MUTE_KEY = "quiznight.muted";

let muted = (() => {
  try {
    return localStorage.getItem(MUTE_KEY) === "1";
  } catch {
    return false;
  }
})();

export const isMuted = () => muted;

export function setMuted(m) {
  muted = !!m;
  try {
    localStorage.setItem(MUTE_KEY, muted ? "1" : "0");
  } catch {
    /* ignore */
  }
}

let ctx = null;
function audioCtx() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (ctx && ctx.state === "closed") ctx = null; // the browser closed it — rebuild on demand
  if (!ctx) ctx = new Ctx();
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  return ctx;
}

/** Schedule one tone; it can glide from `freq` to `to`. */
function tone(ac, { freq, to, start = 0, dur = 0.18, type = "sine", gain = 0.16 }) {
  const t0 = ac.currentTime + start;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  g.gain.value = 0; // (a source can be one sample ahead of the first scheduled value)
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

/** A struck bell: the note plus two inharmonic partials that die away faster. */
function bell(ac, { freq, start = 0, dur = 0.5, gain = 0.12 }) {
  tone(ac, { freq, start, dur, gain });
  tone(ac, { freq: freq * 2.76, start, dur: dur * 0.4, gain: gain * 0.35 });
  tone(ac, { freq: freq * 5.4, start, dur: dur * 0.18, gain: gain * 0.18 });
}

let noiseBuffer = null;
/** A burst of filtered noise; the filter can sweep from `freq` to `to`. */
function noise(ac, { start = 0, dur = 0.09, gain = 0.05, filter = "highpass", freq = 6500, to }) {
  if (!noiseBuffer || noiseBuffer.sampleRate !== ac.sampleRate) {
    noiseBuffer = ac.createBuffer(1, Math.ceil(ac.sampleRate * 0.6), ac.sampleRate);
    const d = noiseBuffer.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const t0 = ac.currentTime + start;
  const src = ac.createBufferSource();
  const f = ac.createBiquadFilter();
  const g = ac.createGain();
  g.gain.value = 0; // (as above, and noise is loud from its first sample on)
  src.buffer = noiseBuffer;
  f.type = filter;
  f.frequency.setValueAtTime(freq, t0);
  if (to) f.frequency.exponentialRampToValueAtTime(to, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(f).connect(g).connect(ac.destination);
  src.start(t0);
  src.stop(t0 + dur + 0.02);
}

/** How a step sounds; plain `tone` when a step names no voice. */
const VOICES = { tone, bell, noise };

const SEQUENCES = {
  reveal: [
    { freq: 523, dur: 0.14 },
    { freq: 784, start: 0.1, dur: 0.22 },
  ],
  correct: [
    { freq: 523, dur: 0.12 },
    { freq: 659, start: 0.1, dur: 0.12 },
    { freq: 784, start: 0.2, dur: 0.26 },
  ],
  wrong: [
    { freq: 196, dur: 0.18, type: "square", gain: 0.12 },
    { freq: 147, start: 0.12, dur: 0.3, type: "square", gain: 0.12 },
  ],
  timeup: [
    { freq: 880, dur: 0.12, type: "square", gain: 0.12 },
    { freq: 880, start: 0.16, dur: 0.12, type: "square", gain: 0.12 },
    { freq: 880, start: 0.32, dur: 0.2, type: "square", gain: 0.12 },
  ],
  buzz: [{ freq: 880, dur: 0.3, type: "square", gain: 0.18 }],
  win: [
    { freq: 523, dur: 0.12 },
    { freq: 659, start: 0.12, dur: 0.12 },
    { freq: 784, start: 0.24, dur: 0.12 },
    { freq: 1047, start: 0.36, dur: 0.34 },
  ],
  // A light upward flourish for the between-rounds recap (shorter than `win`).
  fanfare: [
    { freq: 587, dur: 0.1, type: "triangle", gain: 0.14 },
    { freq: 740, start: 0.09, dur: 0.1, type: "triangle", gain: 0.14 },
    { freq: 880, start: 0.18, dur: 0.22, type: "triangle", gain: 0.15 },
  ],
  // Short UI blip for tapping an option/pin on a phone (snappy, low-key).
  select: [{ freq: 660, dur: 0.07, type: "square", gain: 0.1 }],
  // Classic two-note "coin" for a points gain shown on a player's phone.
  coin: [
    { freq: 988, dur: 0.07, type: "square", gain: 0.13 },
    { freq: 1319, start: 0.07, dur: 0.22, type: "square", gain: 0.13 },
  ],
  // A little three-step climb when a player's rank improves.
  levelup: [
    { freq: 523, dur: 0.08, type: "square", gain: 0.12 },
    { freq: 784, start: 0.08, dur: 0.08, type: "square", gain: 0.12 },
    { freq: 1047, start: 0.16, dur: 0.2, type: "square", gain: 0.13 },
  ],
  // Recap minigame event blips — kept short + quiet since many fire in quick
  // succession as scores count up (throttled by the caller).
  zap: [
    { freq: 760, dur: 0.05, type: "square", gain: 0.07 },
    { freq: 380, start: 0.02, dur: 0.06, type: "square", gain: 0.06 },
  ],
  shatter: [
    { freq: 540, dur: 0.04, type: "square", gain: 0.06 },
    { freq: 230, start: 0.02, dur: 0.06, type: "square", gain: 0.06 },
  ],
  thud: [{ freq: 140, dur: 0.09, type: "square", gain: 0.09 }],
  // a cow on its way up into a flying saucer
  moo: [
    { freq: 116, to: 170, dur: 0.17, type: "sawtooth", gain: 0.06 },
    { freq: 170, to: 124, start: 0.14, dur: 0.32, type: "sawtooth", gain: 0.06 },
  ],
  // A bright sparkle when the round winner is crowned at the recap finale.
  sparkle: [
    { freq: 988, dur: 0.08, type: "triangle", gain: 0.13 },
    { freq: 1319, start: 0.08, dur: 0.08, type: "triangle", gain: 0.13 },
    { freq: 1568, start: 0.16, dur: 0.28, type: "triangle", gain: 0.14 },
  ],
  // The gate opens and the base jumps: engines, a rush of stars, arrival.
  warp: [
    { voice: "noise", dur: 0.95, gain: 0.07, filter: "bandpass", freq: 260, to: 5200 },
    { freq: 70, to: 420, dur: 0.85, type: "sawtooth", gain: 0.05 },
    { freq: 392, start: 0.85, dur: 0.16, type: "triangle", gain: 0.12 },
    { freq: 587, start: 0.97, dur: 0.16, type: "triangle", gain: 0.12 },
    { freq: 784, start: 1.09, dur: 0.5, type: "triangle", gain: 0.13 },
    { freq: 1175, start: 1.09, dur: 0.6, gain: 0.05 },
  ],
  // This phone won the buzzer race: touchdown, and up goes the flag.
  first: [
    { freq: 180, to: 720, dur: 0.16, type: "square", gain: 0.1 },
    { freq: 784, start: 0.16, dur: 0.09, type: "square", gain: 0.11 },
    { freq: 1047, start: 0.25, dur: 0.09, type: "square", gain: 0.11 },
    { freq: 1568, start: 0.34, dur: 0.3, type: "square", gain: 0.12 },
  ],
  // The waiting toy is played with: a jump where there is little gravity.
  toy: [{ freq: 260, to: 780, dur: 0.22, type: "triangle", gain: 0.12 }],
};

/* ---- Christmas Edition ---- */

/** Bells rung one after another, `step` seconds apart. */
const chime = (names, step, dur, gain = 0.11, start = 0) =>
  names.map((n, i) => ({ voice: "bell", freq: noteHz(n), start: start + i * step, dur, gain }));
/** `n` shakes of the sleigh bells, every second one lighter. */
const sleighBells = (n, step, gain = 0.04, start = 0) =>
  Array.from({ length: n }, (_, i) => ({ voice: "noise", start: start + i * step, gain: i % 2 ? gain * 0.55 : gain }));
/** A phrase of a carol on bells. */
const carol = (notes, gain = 0.12) =>
  notes.map((n) => ({ voice: "bell", freq: n.freq, start: n.start, dur: Math.max(0.4, n.dur * 1.5), gain }));

// Anything not listed here falls back to the classic sequence above.
const XMAS_SEQUENCES = {
  reveal: [...chime(["G5", "C6", "E6", "G6"], 0.07, 0.6, 0.09), ...sleighBells(3, 0.08, 0.04, 0.24)],
  correct: [...chime(["C6", "E6", "G6", "C7"], 0.08, 0.6, 0.1), ...sleighBells(6, 0.08)],
  // a snowball: thrown, then splat
  wrong: [
    { voice: "noise", dur: 0.14, gain: 0.03, filter: "bandpass", freq: 700, to: 2400 },
    { voice: "noise", start: 0.15, dur: 0.24, gain: 0.3, filter: "lowpass", freq: 1500, to: 160 },
    { freq: 150, start: 0.15, dur: 0.2, type: "triangle", gain: 0.14 },
  ],
  // the church bell strikes
  timeup: [0, 0.5, 1].map((start) => ({ voice: "bell", freq: noteHz("G4"), start, dur: 1.2, gain: 0.2 })),
  buzz: [...chime(["E6", "G6"], 0.08, 0.6, 0.17), ...sleighBells(5, 0.07, 0.06)],
  // "We wish you a merry Christmas" for the final scores …
  win: [...carol(carolNotes("wish", { bars: 9, beat: 0.26 }).slice(0, -1)), ...sleighBells(25, 0.26, 0.035)],
  // … "Jingle all the way" into every recap …
  fanfare: [...carol(carolNotes("jingle", { bars: 4, beat: 0.17 }), 0.1), ...sleighBells(16, 0.17, 0.035)],
  // … and a "fa la la la la" when a player climbs a place.
  levelup: carol(carolNotes("deck", { from: 2, bars: 2, beat: 0.2 }), 0.1),
  select: chime(["C6"], 0, 0.18, 0.09),
  coin: chime(["E6", "B6"], 0.07, 0.45, 0.12),
  sparkle: chime(["E6", "G6", "C7", "E7"], 0.06, 0.6, 0.09),
  // A present lands in the snow, and something in it wants out …
  rattle: [
    { freq: 130, to: 52, dur: 0.2, type: "triangle", gain: 0.2 },
    { voice: "noise", dur: 0.14, gain: 0.12, filter: "lowpass", freq: 1100, to: 200 },
    ...[0.14, 0.235, 0.33, 0.425, 0.52].flatMap((start, i) => [
      { freq: 200 + i * 24, start, dur: 0.05, type: "square", gain: 0.04 + i * 0.01 },
      { voice: "noise", start, dur: 0.08, gain: 0.07 + i * 0.025 },
    ]),
  ],
  // … until the lid pops off and the paper tears.
  unwrap: [
    { freq: 210, to: 980, dur: 0.1, type: "triangle", gain: 0.24 },
    { voice: "noise", start: 0.02, dur: 0.26, gain: 0.09, filter: "bandpass", freq: 1500, to: 5600 },
    ...chime(["C5", "E5", "G5", "C6", "E6"], 0.08, 0.8, 0.07, 0.1),
    ...sleighBells(5, 0.09, 0.035, 0.4),
  ],
  jingle: sleighBells(2, 0.05, 0.05),
  toy: sleighBells(3, 0.05, 0.05),
  first: [...chime(["C6", "G6", "C7", "E7"], 0.06, 0.7, 0.11), ...sleighBells(8, 0.07, 0.05, 0.1)],
};

let edition = "classic";
/** Pick the sound set: "xmas" or "classic" (driven by EditionProvider). */
export function setSoundEdition(next) {
  edition = next === "xmas" ? "xmas" : "classic";
}

/**
 * Play a named cue. Silent when muted or WebAudio is unavailable, but always
 * announced to the scenery. A round opens with "warp" (space), or with "rattle"
 * and "unwrap" (Christmas); "first" = this phone won the buzzer race; "toy" =
 * somebody plays with what's on the waiting screen.
 * @param {"reveal"|"correct"|"wrong"|"timeup"|"buzz"|"win"|"fanfare"|"select"|"coin"|"levelup"|"zap"|"shatter"|"thud"|"moo"|"sparkle"|"rattle"|"unwrap"|"jingle"|"warp"|"toy"|"first"} kind
 * @param {any} [detail] For the scenery only, see lib/cues.js.
 */
export function playSound(kind, detail) {
  emitCue(kind, detail);
  if (muted) return;
  const seq = (edition === "xmas" && XMAS_SEQUENCES[kind]) || SEQUENCES[kind];
  if (!seq) return;
  try {
    const ac = audioCtx();
    if (!ac) return;
    seq.forEach((s) => VOICES[s.voice || "tone"](ac, s));
  } catch {
    /* audio unavailable */
  }
}
