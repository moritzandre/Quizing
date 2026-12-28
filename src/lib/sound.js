/* ====================================================================
   SOUND EFFECTS (WebAudio, no asset files)
   --------------------------------------------------------------------
   Short synthesized cues for game moments, with a persisted mute.
   Framework-free; components call playSound(kind) and toggle via setMuted.
   Every other edition swaps in its own set via setSoundEdition: struck bells,
   sleigh bells and carol fanfares at Christmas, what is to be heard on a farm
   (farmSounds.js). Every call is also announced as a cue (lib/cues.js), so the
   scenery reacts even when the sound is muted.
   ==================================================================== */

import { emitCue } from "./cues.js";
import { carolNotes, noteHz } from "../data/carols.js";
import { FARM_SEQUENCES } from "./farmSounds.js";

const MUTE_KEY = "quiznight.muted";

const savedMute = () => {
  try {
    return localStorage.getItem(MUTE_KEY) === "1";
  } catch {
    return false;
  }
};
let muted = savedMute();

export const isMuted = () => muted;

/**
 * For the TV's page: whether there is a sound on it is decided on the host's page, and not by the switch of the
 * computer, whose browser the two may share.
 * @returns {() => void} The switch counts again.
 */
export function ignoreMute() {
  muted = false;
  return () => {
    muted = savedMute();
  };
}

export function setMuted(m) {
  muted = !!m;
  if (muted) hushSound();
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

/** How loud, and when: up within `swell` seconds, like that for `hold`, and gone after `dur`. */
function loudness(ac, t0, { gain, dur, swell, hold }) {
  const g = ac.createGain();
  g.gain.value = 0; // (a source can be one sample ahead of the next line, and noise is loud from the first one on)
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + swell);
  g.gain.setValueAtTime(gain, t0 + swell + hold);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  return g;
}

/** Schedule one tone; it can glide from `freq` to `to`. */
function tone(ac, out, { freq, to, start = 0, dur = 0.18, type = "sine", gain = 0.16, swell = 0.015, hold = 0 }) {
  const t0 = ac.currentTime + start;
  const osc = ac.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, t0 + dur);
  osc.connect(loudness(ac, t0, { gain, dur, swell, hold })).connect(out);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

/** A struck bell: the note plus two inharmonic partials that die away faster. */
function bell(ac, out, { freq, start = 0, dur = 0.5, gain = 0.12 }) {
  tone(ac, out, { freq, start, dur, gain });
  tone(ac, out, { freq: freq * 2.76, start, dur: dur * 0.4, gain: gain * 0.35 });
  tone(ac, out, { freq: freq * 5.4, start, dur: dur * 0.18, gain: gain * 0.18 });
}

let noiseBuffer = null;
/** Filtered noise, a short burst of it or a long roar; the filter can sweep from `freq` to `to`. */
function noise(ac, out, step) {
  const { start = 0, dur = 0.09, gain = 0.05, filter = "highpass", freq = 6500, to, swell = 0.008, hold = 0 } = step;
  if (!noiseBuffer || noiseBuffer.sampleRate !== ac.sampleRate) {
    noiseBuffer = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noiseBuffer.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const t0 = ac.currentTime + start;
  const src = ac.createBufferSource();
  const f = ac.createBiquadFilter();
  src.buffer = noiseBuffer;
  src.loop = true;
  f.type = filter;
  f.frequency.setValueAtTime(freq, t0);
  if (to) f.frequency.exponentialRampToValueAtTime(to, t0 + dur);
  src
    .connect(f)
    .connect(loudness(ac, t0, { gain, dur, swell, hold }))
    .connect(out);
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
  // The flight to the first round. When something happens is said by the timetable in space/rocketFlight.js.
  launch: [
    ...[0.1, 1.1, 2.1].map((start) => ({ freq: 440, start, dur: 0.24, type: "square", gain: 0.1 })),
    { freq: 880, start: 3.05, dur: 0.7, type: "square", gain: 0.1, hold: 0.3 },
    // meanwhile a saucer takes the cow, which has something to say about that
    ...Array.from({ length: 16 }, (_, i) => {
      const [freq, to] = i % 2 ? [860, 620] : [620, 860];
      return { freq, to, start: 0.5 + i * 0.12, dur: 0.14, gain: i < 5 ? 0.02 : 0.035, swell: 0.03, hold: 0.06 };
    }),
    { freq: 116, to: 170, start: 1.42, dur: 0.17, type: "sawtooth", gain: 0.06 },
    { freq: 170, to: 124, start: 1.56, dur: 0.34, type: "sawtooth", gain: 0.06 },
    // the engines; the clouds
    { voice: "noise", start: 2.15, dur: 3.2, gain: 0.6, filter: "lowpass", freq: 90, to: 700, swell: 1, hold: 1.3 },
    { freq: 40, to: 104, start: 2.15, dur: 3.2, type: "sawtooth", gain: 0.08, swell: 1, hold: 1.3 },
    { voice: "noise", start: 4.35, dur: 0.95, gain: 0.12, filter: "bandpass", freq: 500, to: 3200, swell: 0.45 },
    // the sun rises, the way it does since Richard Strauss; the boosters drop
    ...[
      [5, 0.55, 262, 131],
      [5.38, 0.55, 392, 196],
      [5.76, 0.6, 523, 262],
      [6.14, 0.16, 659, 523, 392, 131],
      [6.3, 0.95, 622, 523, 392, 131],
    ].flatMap(([start, dur, ...chord]) =>
      chord.map((freq) => ({ freq, start, dur, type: "sawtooth", gain: 0.045, swell: 0.03, hold: dur * 0.6 })),
    ),
    { freq: 170, to: 58, start: 5.5, dur: 0.18, type: "triangle", gain: 0.18 },
    // into the gate, faster than light, and out again
    { voice: "noise", start: 6.45, dur: 0.95, gain: 0.09, filter: "bandpass", freq: 260, to: 3400, swell: 0.85 },
    { freq: 60, to: 330, start: 6.45, dur: 0.95, type: "sawtooth", gain: 0.05, swell: 0.85 },
    { voice: "noise", start: 7.35, dur: 0.6, gain: 0.12, filter: "lowpass", freq: 5200, to: 300 },
    { freq: 1500, to: 170, start: 7.35, dur: 0.3, type: "square", gain: 0.05 },
    {
      voice: "noise",
      start: 7.4,
      dur: 1.35,
      gain: 0.13,
      filter: "bandpass",
      freq: 700,
      to: 5600,
      swell: 0.7,
      hold: 0.5,
    },
    ...Array.from({ length: 16 }, (_, i) => ({
      freq: [523, 784, 1047, 1568][i % 4] * 2 ** (Math.floor(i / 4) / 6),
      start: 7.42 + i * 0.08,
      dur: 0.1,
      type: "square",
      gain: 0.045 + i * 0.001,
    })),
    { voice: "noise", start: 8.7, dur: 0.9, gain: 0.12, filter: "lowpass", freq: 5200, to: 180 },
    ...[784, 1175, 1568].map((freq) => ({ freq, start: 8.7, dur: 1.3, type: "triangle", gain: 0.06 })),
    // down to the moon, touchdown, and the beep that ends a message to Houston
    { voice: "noise", start: 9.2, dur: 2.3, gain: 0.5, filter: "lowpass", freq: 520, to: 120, swell: 0.6, hold: 1.2 },
    { freq: 120, to: 44, start: 11.3, dur: 0.35, type: "triangle", gain: 0.26 },
    { freq: 2475, start: 11.58, dur: 0.27, gain: 0.03, hold: 0.22 },
  ],
};

/* ---- Christmas Edition ---- */

/** Bells rung one after another, `step` seconds apart. */
const chime = (names, step, dur, gain = 0.11, start = 0) =>
  names.map((n, i) => ({ voice: "bell", freq: noteHz(n), start: start + i * step, dur, gain }));
/** `n` shakes of the sleigh bells, every second one lighter. */
const sleighBells = (n, step, gain = 0.04, start = 0) =>
  Array.from({ length: n }, (_, i) => ({ voice: "noise", start: start + i * step, gain: i % 2 ? gain * 0.55 : gain }));
/** A phrase of a carol on bells. */
const carol = (notes, gain = 0.12, start = 0) =>
  notes.map((n) => ({ voice: "bell", freq: n.freq, start: start + n.start, dur: Math.max(0.4, n.dur * 1.5), gain }));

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
  // The flight to the first round (timetable: xmas/santasFlight.js). The reindeer stamp while it is counted
  // down, and then it is Jingle Bells all the way. The clouds rush by twice, and at the end a present whistles
  // up into the air, and down again.
  launch: [
    ...chime(["G5", "G5", "G5"], 1, 0.9, 0.17, 0.1),
    ...sleighBells(10, 0.3, 0.035, 0.2),
    ...chime(["C6", "E6", "G6", "C7"], 0.05, 1, 0.11, 3),
    { voice: "noise", start: 2.95, dur: 1.4, gain: 0.07, filter: "bandpass", freq: 300, to: 3000, swell: 0.7 },
    ...[4.42, 6.52].map((start) => ({
      ...{ voice: "noise", start, dur: 1, gain: 0.07, filter: "bandpass", freq: 500, to: 2600, swell: 0.48 },
    })),
    ...carol(carolNotes("jingle", { from: 8, bars: 8, beat: 0.255 }), 0.11, 3.3),
    ...sleighBells(32, 0.255, 0.04, 3.3),
    { freq: 520, to: 1600, start: 10.5, dur: 0.8, gain: 0.05, swell: 0.05, hold: 0.35 },
    { freq: 1700, to: 420, start: 11.45, dur: 0.75, gain: 0.05, swell: 0.1, hold: 0.4 },
  ],
};

const SETS = { classic: SEQUENCES, xmas: XMAS_SEQUENCES, farm: FARM_SEQUENCES };
let set = SEQUENCES;
/** Pick the sound set of an edition (driven by EditionProvider). */
export function setSoundEdition(edition) {
  set = SETS[edition] || SEQUENCES;
}

let flight = null; // the sound of the last launch goes through here

/** Break off the flight to the first round, or let it end (it is the only sound that goes on for longer). */
export function hushSound() {
  flight?.gain.setTargetAtTime(0, ctx.currentTime, 0.12);
  flight = null;
}

/**
 * Hear about it as soon as this page may make a sound. (Browsers want somebody to press something on it first,
 * unless it was opened by a page where that has happened.)
 * @param {() => void} act
 * @returns {() => void} Stops it.
 */
export function onAudible(act) {
  try {
    const ac = audioCtx();
    if (!ac) return () => {};
    const look = () => ac.state === "running" && act();
    look();
    ac.addEventListener("statechange", look);
    return () => ac.removeEventListener("statechange", look);
  } catch {
    return () => {}; // audio unavailable
  }
}

/**
 * Play a named cue. Silent when muted or WebAudio is unavailable, but always
 * announced to the scenery. A round opens with "warp" (space), with "rattle"
 * and "unwrap" (Christmas), or with "sow" and "bloom" (farm); "first" = this phone
 * won the buzzer race; "toy" = somebody plays with what's on the waiting screen;
 * "launch" = the countdown and the flight to the first round.
 * @param {"reveal"|"correct"|"wrong"|"timeup"|"buzz"|"win"|"fanfare"|"select"|"coin"|"levelup"|"zap"|"shatter"|"thud"|"moo"|"sparkle"|"rattle"|"unwrap"|"jingle"|"sow"|"bloom"|"warp"|"toy"|"first"|"launch"} kind
 * @param {any} [detail] For the scenery only, see lib/cues.js.
 */
export function playSound(kind, detail) {
  emitCue(kind, detail);
  if (muted) return;
  const seq = set[kind] || SEQUENCES[kind];
  if (!seq) return;
  try {
    const ac = audioCtx();
    if (!ac) return;
    let out = ac.destination;
    if (kind === "launch") {
      hushSound();
      out = flight = ac.createGain();
      flight.connect(ac.destination);
    }
    seq.forEach((s) => VOICES[s.voice || "tone"](ac, out, s));
  } catch {
    /* audio unavailable */
  }
}
