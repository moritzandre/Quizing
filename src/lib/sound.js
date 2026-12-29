/* ====================================================================
   SOUND EFFECTS (WebAudio, no asset files)
   --------------------------------------------------------------------
   Short synthesized cues for game moments, with a persisted mute.
   Framework-free; components call playSound(kind) and toggle via setMuted.
   Every other edition swaps in its own set via setSoundEdition: struck bells,
   sleigh bells and carol fanfares at Christmas, what is to be heard on a farm
   (farmSounds.js, which only the farm has to load: fetchSounds). Every call is
   also announced as a cue (lib/cues.js), so the scenery reacts even when the
   sound is muted.
   ==================================================================== */

import { emitCue } from "./cues.js";
import { carolNotes, noteHz } from "../data/carols.js";

const MUTE_KEY = "quiznight.muted";

const savedMute = () => {
  try {
    return localStorage.getItem(MUTE_KEY) === "1";
  } catch {
    return false;
  }
};
let muted = savedMute();
let elsewhere = false;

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

/**
 * For the host's page, while the sounds of a show come out of its picture in OBS: whoever sits here hears them there,
 * and not twice. The scenery goes on hearing about them.
 * @returns {() => void} This page makes its own sounds again.
 */
export function soundElsewhere() {
  elsewhere = true;
  hushSound();
  return () => {
    elsewhere = false;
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

let level = 1;
let dial = null; // {ac, node}: what every sound goes through, once somebody has turned it

/** Where a sound goes. */
function speaker(ac) {
  if (level === 1 && !dial) return ac.destination;
  if (dial?.ac !== ac) {
    dial = { ac, node: ac.createGain() };
    dial.node.gain.value = level;
    dial.node.connect(ac.destination);
  }
  return dial.node;
}

/**
 * How loud all sounds of this page are, from 0 to 1. (A guest of a show has a slider for that.)
 * @returns {() => void} They are as loud as ever again.
 */
export function setLoudness(to) {
  level = Math.max(0, Math.min(1, to));
  dial?.node.gain.setTargetAtTime(level, dial.ac.currentTime, 0.02);
  return () => void setLoudness(1);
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

/** Lead a parameter from point to point, evenly spread over `dur`. A single value simply stays. */
function lead(param, points, { at, dur }) {
  const [first, ...rest] = [].concat(points);
  param.setValueAtTime(first, at);
  rest.forEach((v, i) => param.exponentialRampToValueAtTime(v, at + (dur * (i + 1)) / rest.length));
}

/**
 * How loud, and when: up within `swell` seconds, like that for `hold`, and gone after `dur`. With a `shape`, it goes
 * up and down instead, from one share of `gain` to the next, evenly spread over the time that is left.
 */
function loudness(ac, { at, gain, dur, swell, hold = 0, shape }) {
  const g = ac.createGain();
  const levels = (shape || [1]).map((share) => share * gain);
  g.gain.value = 0; // (a source can be one sample ahead of the next line, and noise is loud from the first one on)
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(levels[0], at + swell);
  lead(g.gain, [...levels, 0.0001], { at: at + swell + hold, dur: dur - swell - hold });
  return g;
}

/** Schedule one tone; it can glide from `freq` to `to`. */
function tone(ac, out, { freq, to, at, dur = 0.18, type = "sine", gain = 0.16, swell = 0.015, hold, shape }) {
  const osc = ac.createOscillator();
  osc.type = type;
  lead(osc.frequency, to ? [freq, to] : freq, { at, dur });
  osc.connect(loudness(ac, { at, gain, dur, swell, hold, shape })).connect(out);
  osc.start(at);
  osc.stop(at + dur + 0.02);
  return osc;
}

/** A struck bell: the note plus two inharmonic partials that die away faster. */
function bell(ac, out, { freq, at, dur = 0.5, gain = 0.12 }) {
  tone(ac, out, { freq, at, dur, gain });
  tone(ac, out, { freq: freq * 2.76, at, dur: dur * 0.4, gain: gain * 0.35 });
  tone(ac, out, { freq: freq * 5.4, at, dur: dur * 0.18, gain: gain * 0.18 });
}

let noiseBuffer = null;
/** Two seconds of noise that go on forever. */
function hiss(ac, { at, dur }) {
  if (!noiseBuffer || noiseBuffer.sampleRate !== ac.sampleRate) {
    noiseBuffer = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noiseBuffer.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const src = ac.createBufferSource();
  src.buffer = noiseBuffer;
  src.loop = true;
  src.start(at);
  src.stop(at + dur + 0.02);
  return src;
}

/** Filtered noise, a short burst of it or a long roar; the filter can sweep from `freq` to `to`, or along a list. */
function noise(ac, out, step) {
  const { at, dur = 0.09, gain = 0.05, filter = "highpass", freq = 6500, to, q, swell = 0.008, hold, shape } = step;
  const f = ac.createBiquadFilter();
  f.type = filter;
  if (q) f.Q.value = q;
  lead(f.frequency, to ? [freq, to] : freq, { at, dur });
  hiss(ac, { at, dur }).connect(f).connect(loudness(ac, { at, gain, dur, swell, hold, shape })).connect(out);
}

let rings = {}; // how things ring when they are struck: RINGS in farmSounds.js
const ringing = {}; // what a thing sounds like, as soon as it has been heard once
/**
 * The sound of something that has been struck or plucked: the knock itself, all its partials (RINGS in
 * farmSounds.js) at once, and then one after the other falls silent. This is worked out once; a smaller thing is the
 * same, played faster.
 */
function ringOf(ac, thing) {
  const rate = ac.sampleRate;
  if (ringing[thing]?.sampleRate === rate) return ringing[thing];
  const { hz, partials, knock } = rings[thing];
  const GONE = 7; // times as long as it takes to fall to a third: 60 dB
  const longest = Math.max(...partials.map(([, , ring]) => ring));
  const buffer = ac.createBuffer(1, Math.ceil(longest * GONE * rate), rate);
  const d = buffer.getChannelData(0);
  for (const [ratio, loud, ring] of partials) {
    // a sine that dies away: every sample follows from the two before it
    const turn = (2 * Math.PI * hz * ratio) / rate;
    const fade = Math.exp(-1 / (ring * rate));
    const a = 2 * fade * Math.cos(turn);
    const b = fade * fade;
    const end = Math.min(d.length, Math.ceil(ring * GONE * rate));
    let before = 0;
    let now = loud * fade * Math.sin(turn);
    for (let i = 1; i < end; i++) {
      d[i] += now;
      const next = a * now - b * before;
      before = now;
      now = next;
    }
  }
  let peak = 0;
  for (let i = 0; i < d.length; i++) peak = Math.max(peak, Math.abs(d[i]));
  for (let i = 0; i < d.length; i++) d[i] /= peak;
  if (knock) {
    const [loud, ring, top] = knock;
    const share = 1 - Math.exp((-2 * Math.PI * top) / rate);
    const level = loud / Math.sqrt(share / (2 - share)); // (what is filtered out doesn't make it any softer)
    const end = Math.min(d.length, Math.ceil(ring * GONE * rate));
    for (let i = 0, v = 0; i < end; i++) {
      v += share * (Math.random() * 2 - 1 - v);
      d[i] += v * level * Math.exp(-i / (ring * rate));
    }
  }
  return (ringing[thing] = buffer);
}

/** Something is struck or plucked (`of` what: see RINGS) and damped after `dur`. A string can be bent `to` a note. */
function struck(ac, out, { of: thing, freq, to, at, dur = 0.4, gain = 0.12 }) {
  const { hz } = rings[thing];
  const src = ac.createBufferSource();
  src.buffer = ringOf(ac, thing);
  src.playbackRate.value = freq / hz;
  if (to) lead(src.playbackRate, [freq / hz, to / hz], { at, dur });
  src.connect(loudness(ac, { at, gain, dur, swell: 0.001, hold: dur * 0.6 })).connect(out);
  src.start(at);
  src.stop(at + dur + 0.02);
}

/** Let the pitch of a source tremble, `hz` times a second and by so many cents. */
function tremble(ac, osc, { hz, cents, at, dur }) {
  const shake = ac.createOscillator();
  const depth = ac.createGain();
  depth.gain.value = 0;
  depth.gain.setValueAtTime(cents, at);
  shake.frequency.setValueAtTime(hz, at);
  shake.connect(depth).connect(osc.detune);
  shake.start(at);
  shake.stop(at + dur + 0.02);
}

/** A wooden flute: every note begins with a breath, and a long one trembles once it is there. */
function flute(ac, out, { freq, to, at, dur = 0.3, gain = 0.1, shape }) {
  const hold = shape ? 0 : Math.max(0, dur - 0.1);
  const osc = tone(ac, out, { freq, to, at, dur, type: "triangle", gain, swell: 0.03, hold, shape });
  if (dur > 0.35) tremble(ac, osc, { hz: 5.2, cents: 14, at: at + 0.18, dur: dur - 0.18 });
  noise(ac, out, { at, dur: 0.08, gain: gain * 0.4, filter: "bandpass", freq: freq * 2, q: 2 });
}

/** Brass: two players who are never quite together, and the notes open up like a door. */
function horn(ac, out, { freq, at, dur = 0.3, gain = 0.06, bright = 5 }) {
  const f = ac.createBiquadFilter();
  f.type = "lowpass";
  f.frequency.setValueAtTime(freq * 1.2, at);
  f.frequency.exponentialRampToValueAtTime(freq * bright, at + 0.06);
  f.frequency.exponentialRampToValueAtTime(freq * bright * 0.6, at + dur);
  f.connect(loudness(ac, { at, gain, dur, swell: 0.035, hold: Math.max(0, dur - 0.11) })).connect(out);
  for (const cents of [-3, 4]) {
    const osc = ac.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(freq, at);
    osc.detune.setValueAtTime(cents, at);
    osc.connect(f);
    osc.start(at);
    osc.stop(at + dur + 0.02);
  }
}

/**
 * An animal's voice. Its cords buzz along the points of `pitch`, some of them hoarsely, some of them trembling
 * (`shake`: how many times a second, by how many cents). The mouth in front of them opens and shuts: its `formants`
 * ([hz, how much louder in dB, how narrow], hz can be points as well) make a moo or a cluck of it, and what lies
 * outside of its `band` stays inside. An old engine sounds the same way, only that its cords are very slow.
 */
function throat(ac, out, step) {
  const { at, dur, pitch, formants = [], band, hoarse, shake, gain = 0.1, swell = 0.02, hold, shape } = step;
  const osc = ac.createOscillator();
  osc.type = "sawtooth";
  lead(osc.frequency, pitch, { at, dur });
  if (shake) tremble(ac, osc, { hz: shake[0], cents: shake[1], at, dur });
  if (hoarse) {
    const f = ac.createBiquadFilter();
    const depth = ac.createGain();
    f.type = "lowpass";
    f.frequency.setValueAtTime(260, at);
    depth.gain.value = 0;
    depth.gain.setValueAtTime(hoarse, at);
    hiss(ac, { at, dur }).connect(f).connect(depth).connect(osc.detune);
  }
  const shapes = [...formants.map((f) => ["peaking", ...f]), ["highpass", band[0]], ["lowpass", band[1]]];
  const mouth = shapes.reduce((source, [type, hz, db = 0, q = 0.7]) => {
    const f = ac.createBiquadFilter();
    f.type = type;
    lead(f.frequency, hz, { at, dur });
    f.Q.value = q;
    f.gain.value = db;
    return source.connect(f);
  }, osc);
  mouth.connect(loudness(ac, { at, gain, dur, swell, hold, shape })).connect(out);
  osc.start(at);
  osc.stop(at + dur + 0.02);
}

/** How a step sounds; plain `tone` when a step names no voice. */
const VOICES = { tone, bell, noise, struck, flute, horn, throat };

/** Where it comes from: -1 is on the left, 1 on the right, and [-1, 1] passes by. */
function placed(ac, out, { pan, at, dur = 0.2 }) {
  if (pan == null) return out;
  const [from, to = from] = [].concat(pan);
  const side = ac.createStereoPanner();
  side.pan.setValueAtTime(from, at);
  side.pan.linearRampToValueAtTime(to, at + dur);
  side.connect(out);
  return side;
}

/** The other side of the valley: high tones get lost on the way here, and a moment later the hills answer. */
function valley(ac, out, at) {
  const haze = ac.createBiquadFilter();
  haze.type = "lowpass";
  haze.frequency.setValueAtTime(2400, at);
  const way = ac.createDelay();
  way.delayTime.setValueAtTime(0.19, at);
  const hills = ac.createGain();
  hills.gain.value = 0;
  hills.gain.setValueAtTime(0.28, at);
  haze.connect(out);
  haze.connect(way).connect(hills).connect(out);
  return haze;
}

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

const SETS = { classic: SEQUENCES, xmas: XMAS_SEQUENCES };
let on = "classic";
let set = SEQUENCES;
/** Pick the sound set of an edition (driven by EditionProvider). */
export function setSoundEdition(edition) {
  on = edition;
  set = SETS[edition] || SEQUENCES;
}

/** Load the sounds of an edition, if not everybody has them anyway. Until they are there, the usual ones are heard. */
export async function fetchSounds(edition) {
  if (edition !== "farm" || SETS.farm) return;
  try {
    const { FARM_SEQUENCES, RINGS } = await import("./farmSounds.js");
    rings = RINGS;
    SETS.farm = FARM_SEQUENCES;
    setSoundEdition(on);
  } catch (problem) {
    console.error(problem);
  }
}

const turns = {};
/** The steps of a sound. Some have several versions, which take turns: a crow doesn't always say the same. */
function stepsOf(kind) {
  const found = set[kind] || SEQUENCES[kind];
  if (!Array.isArray(found?.[0])) return found;
  turns[kind] = ((turns[kind] ?? -1) + 1) % found.length;
  return found[turns[kind]];
}

/** A piece of more steps than this is a long one … */
const LONG = 150;
/** … and is written down page by page. So long (s) is one of them: for that time the computer may be busy elsewhere. */
const PAGE = 1;
/**
 * Write down the steps of a sound. In a long piece everybody would have to wait for their turn, and a note that waits
 * costs a computer as much as one that is to be heard: hundreds of them are too much for a phone. So there are only
 * this page of it and the next one.
 * @param {object[]} steps
 * @param {(step: object) => void} write
 * @param {(from: number, to: number, act: () => void) => void} later Do something when that part of the piece is over.
 */
function writeDown(steps, write, later) {
  if (steps.length <= LONG) return steps.forEach(write);
  const rest = [...steps].sort((a, b) => (a.start || 0) - (b.start || 0));
  const turn = (at) => {
    while (rest.length && (rest[0].start || 0) < at + 2 * PAGE) write(rest.shift());
    if (rest.length) later(at, at + PAGE, () => turn(at + PAGE));
  };
  turn(0);
}

/** By the clock of the sounds, which never slows down: a note that nobody can hear is over, so it is time to `act`. */
function after(ac, out, from, to, act) {
  const osc = ac.createOscillator();
  const silence = ac.createGain();
  silence.gain.value = 0;
  osc.connect(silence).connect(out);
  osc.onended = act;
  osc.start(from);
  osc.stop(to);
}

let flight = null; // what goes on for longer goes through here: the last launch, or a long piece of music

/** Break off the flight to the first round (or a long piece of music), or let it end: nothing else goes on for longer. */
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
 * "launch" = the countdown and the flight to the first round; "cockcrow" = the end
 * of a minigame (farm).
 * @param {"reveal"|"correct"|"wrong"|"timeup"|"buzz"|"win"|"fanfare"|"select"|"coin"|"levelup"|"zap"|"shatter"|"thud"|"moo"|"cockcrow"|"sparkle"|"rattle"|"unwrap"|"jingle"|"sow"|"bloom"|"warp"|"toy"|"first"|"launch"} kind
 * @param {any} [detail] For the scenery only, see lib/cues.js.
 */
export function playSound(kind, detail) {
  emitCue(kind, detail);
  if (muted || elsewhere) return;
  const seq = stepsOf(kind);
  if (!seq) return;
  try {
    const ac = audioCtx();
    if (!ac) return;
    let out = speaker(ac);
    if (kind === "launch" || seq.length > LONG) {
      hushSound();
      flight = ac.createGain();
      flight.connect(out);
      out = flight;
    }
    // (this clock goes on while we are still writing things down, and an ensemble has to start together)
    const now = ac.currentTime;
    let faraway = null;
    const write = (s) => {
      const step = { ...s, at: now + (s.start || 0) };
      const there = s.far ? (faraway ??= valley(ac, out, now)) : out;
      VOICES[s.voice || "tone"](ac, placed(ac, there, step), step);
    };
    // (once somebody has broken it off, no page turns any more)
    writeDown(seq, write, (from, to, turn) => after(ac, out, now + from, now + to, () => flight === out && turn()));
  } catch {
    /* audio unavailable */
  }
}
