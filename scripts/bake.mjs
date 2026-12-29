/* ====================================================================
   BAKE — how the editions' own quizzes get their sounds and pictures
   --------------------------------------------------------------------
   The engine behind xmas-assets.mjs and farm-quiz-assets.mjs: a small
   synthesizer that plays a table of notes as an 8-bit tune, and a writer
   for .wav and for .png files with a palette. What is played and drawn is
   up to those two scripts. Plain node, no dependencies, and the same input
   always gives the same bytes: all chance comes from `seeded`.
   ==================================================================== */

import { mkdirSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import path from "node:path";
import { noteHz, parseBars } from "../src/data/carols.js";

/** Deterministic random numbers, so a re-run changes nothing. */
export function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/* ---- sound ---- */

/** Samples per second, and bytes as well: 8 bit, mono. */
export const RATE = 11025;

/** `seconds` of silence to mix something into. */
export const silence = (seconds) => new Float64Array(Math.round(seconds * RATE));

/** Band-limited pulse wave (so that high notes don't whistle at this low rate). */
export function pulse(freq, duty) {
  const partials = [];
  for (let k = 1; k * freq < RATE * 0.47; k++) partials.push((2 / (k * Math.PI)) * Math.sin(k * Math.PI * duty));
  return (phase) => partials.reduce((sum, a, i) => sum + a * Math.cos(2 * Math.PI * (i + 1) * phase), 0);
}
export const triangle = (phase) => 4 * Math.abs((phase % 1) - 0.5) - 1;

/** Mix one note into the buffer: quick attack, fall to a held level, short release. */
export function addNote(buf, wave, freq, start, dur, vol, { hold = 0.55, fall = 0.12, vibrato = 0 } = {}) {
  const from = Math.round(start * RATE);
  const n = Math.round(dur * RATE);
  let phase = 0;
  for (let i = 0; i < n && from + i < buf.length; i++) {
    const t = i / RATE;
    const env = Math.min(1, t / 0.004) * (hold + (1 - hold) * Math.exp(-t / fall)) * Math.min(1, (dur - t) / 0.03);
    buf[from + i] += wave(phase) * env * vol;
    phase += (freq * (1 + (t > 0.22 ? vibrato * Math.sin(2 * Math.PI * 5.5 * t) : 0))) / RATE;
  }
}

/** A tick of high-passed noise that dies away at once: sleigh bells, or the scrape of a hoof. */
export function addTick(buf, rnd, start, vol) {
  const from = Math.round(start * RATE);
  let last = 0;
  for (let i = 0; i < RATE * 0.09 && from + i < buf.length; i++) {
    const v = rnd() * 2 - 1;
    buf[from + i] += (v - last) * 0.5 * vol * Math.exp(-i / (RATE * 0.022));
    last = v;
  }
}

/** Root, third and fifth of a chord name such as "C" or "Am", around the 3rd octave. */
function triad(name) {
  const minor = name.endsWith("m");
  const root = noteHz(`${minor ? name.slice(0, -1) : name}3`);
  return [1, 2 ** ((minor ? 3 : 4) / 12), 2 ** (7 / 12)].map((r) => root * r);
}

/** As loud as 8 bits allow, with a little room left. */
export function levelled(buf) {
  const peak = buf.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  return buf.map((v) => (v / peak) * 0.92);
}

/**
 * Play a song (see data/carols.js for the notation): pulse lead with an echo, plucked triad, triangle bass.
 * @param {{meter:number, beat:number, tune:string, chords:string}} song
 * @param {(buf:Float64Array, when:number, strong:boolean) => void} percussion what sounds on every beat
 */
export function renderTune({ meter, beat, tune, chords }, percussion) {
  const bars = parseBars(tune);
  const harmony = chords.split(/\s+/);
  const length = bars.flat().reduce((s, n) => s + n.beats, 0) * beat;
  const buf = silence(length + 0.4);
  let at = 0; // in beats
  bars.forEach((bar, bi) => {
    const beats = bar.reduce((s, n) => s + n.beats, 0);
    const parts = harmony[bi].split("/").map(triad);
    // A short first bar is a pickup: it has no accompaniment yet.
    const pickup = bi === 0 && beats < meter;
    for (let b = 0; b < beats && !pickup; b++) {
      const chord = parts[Math.min(parts.length - 1, Math.floor((b / meter) * parts.length))];
      const when = (at + b) * beat;
      const strong = meter === 4 ? b % 2 === 0 : b % 3 === 0;
      if (strong) {
        const root = b === 0 || parts.length > 1;
        addNote(buf, triangle, (root ? chord[0] : chord[2] / 2) / 2, when, beat * 1.5, 0.42, { hold: 0.7, fall: 0.3 });
      }
      for (const half of [0, 0.5]) {
        const f = chord[(b * 2 + half * 2) % 3];
        addNote(buf, pulse(f, 0.125), f, when + half * beat, beat * 0.45, 0.1, { hold: 0.1, fall: 0.07 });
      }
      percussion(buf, when, strong);
    }
    for (const { note, beats: len } of bar) {
      const freq = noteHz(note);
      if (freq) {
        const lead = pulse(freq, 0.25);
        addNote(buf, lead, freq, at * beat, len * beat * 0.93, 0.44, { vibrato: 0.006 });
        addNote(buf, lead, freq, (at + 0.75) * beat, len * beat * 0.8, 0.1);
      }
      at += len;
    }
  });
  return levelled(buf);
}

/** 8-bit mono WAV file. */
export function wav(samples) {
  const head = Buffer.alloc(44);
  head.write("RIFF", 0);
  head.writeUInt32LE(36 + samples.length, 4);
  head.write("WAVEfmt ", 8);
  head.writeUInt32LE(16, 16);
  head.writeUInt16LE(1, 20); // PCM
  head.writeUInt16LE(1, 22); // mono
  head.writeUInt32LE(RATE, 24);
  head.writeUInt32LE(RATE, 28);
  head.writeUInt16LE(1, 32);
  head.writeUInt16LE(8, 34);
  head.write("data", 36);
  head.writeUInt32LE(samples.length, 40);
  return Buffer.concat([head, Buffer.from(Uint8Array.from(samples, (v) => Math.round(127.5 + v * 127.5)))]);
}

/* ---- pictures ---- */

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => (buf.reduce((c, b) => crcTable[(c ^ b) & 255] ^ (c >>> 8), 0xffffffff) ^ 0xffffffff) >>> 0;

/**
 * PNG with a palette, every pixel of the drawing blown up to a square.
 * @param {number[][]} rows a palette number for each pixel
 * @param {string[]} colors the palette, as "#rrggbb"
 * @param {number} scale how big the squares are
 */
export function png(rows, colors, scale) {
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0);
    body.copy(out, 4);
    out.writeUInt32BE(crc32(body), body.length + 4);
    return out;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(rows[0].length * scale, 0);
  head.writeUInt32BE(rows.length * scale, 4);
  head.set([8, 3, 0, 0, 0], 8); // 8 bit, palette
  const lines = rows.flatMap((row) => {
    const line = Buffer.from([0, ...row.flatMap((c) => Array(scale).fill(c))]);
    return Array(scale).fill(line);
  });
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", head),
    chunk("PLTE", Buffer.from(colors.map((c) => c.slice(1)).join(""), "hex")),
    chunk("IDAT", deflateSync(Buffer.concat(lines), { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

/* ---- files ---- */

/** Write `files` ({name: bytes}) into a folder and say how big they are. */
export function writeAll(folder, files) {
  mkdirSync(folder, { recursive: true });
  for (const [name, data] of Object.entries(files)) {
    writeFileSync(path.join(folder, name), data);
    const seconds = name.endsWith(".wav") ? `, ${((data.length - 44) / RATE).toFixed(1)} s` : "";
    console.log(`${name.padEnd(24)} ${(data.length / 1024).toFixed(0)} kB${seconds}`);
  }
}
