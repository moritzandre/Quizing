/* ====================================================================
   CHRISTMAS ASSETS — bakes the sounds and pictures of the Christmas quiz
   --------------------------------------------------------------------
   `npm run xmas:assets` writes public/xmas/*.wav (the melodies of
   src/data/carols.js as 8-bit chip tunes) and public/xmas/*.png (the pixel
   drawings below, for the morph round). Re-run it after changing either.
   Plain node, no dependencies; the output is the same on every run.
   ==================================================================== */

import { mkdirSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { CAROLS, noteHz, parseBars } from "../src/data/carols.js";

const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "public", "xmas");
mkdirSync(OUT, { recursive: true });

/** Deterministic random numbers, so a re-run changes nothing. */
function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/* ---- sound ---- */

const RATE = 11025;

/** Band-limited pulse wave (so that high notes don't whistle at this low rate). */
function pulse(freq, duty) {
  const partials = [];
  for (let k = 1; k * freq < RATE * 0.47; k++) partials.push((2 / (k * Math.PI)) * Math.sin(k * Math.PI * duty));
  return (phase) => partials.reduce((sum, a, i) => sum + a * Math.cos(2 * Math.PI * (i + 1) * phase), 0);
}
const triangle = (phase) => 4 * Math.abs((phase % 1) - 0.5) - 1;

/** Mix one note into the buffer: quick attack, fall to a held level, short release. */
function addNote(buf, wave, freq, start, dur, vol, { hold = 0.55, fall = 0.12, vibrato = 0 } = {}) {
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

/** A tick of sleigh bells: high-passed noise that dies away at once. */
function addBell(buf, rnd, start, vol) {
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

/** Render a carol: pulse lead with an echo, plucked triad, triangle bass, sleigh bells. */
function renderCarol({ meter, beat, tune, chords }) {
  const bars = parseBars(tune);
  const harmony = chords.split(/\s+/);
  const length = bars.flat().reduce((s, n) => s + n.beats, 0) * beat;
  const buf = new Float64Array(Math.round((length + 0.4) * RATE));
  const rnd = seeded(1818);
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
      addBell(buf, rnd, when, strong ? 0.26 : 0.13);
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
  const peak = buf.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  return buf.map((v) => (v / peak) * 0.92);
}

/** 8-bit mono WAV file. */
function wav(samples) {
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

const W = 48;
const H = 32;
const SCALE = 16;

const COLORS = {
  // icing, snow, glass, metal
  W: "#ffffff",
  w: "#dbe7f5",
  s: "#b3c7e2",
  g: "#8b9bb4",
  G: "#56657f",
  // gingerbread, wood, fur
  B: "#a9622c",
  b: "#7c421c",
  L: "#c98548",
  D: "#4a2612",
  // red, green, gold
  R: "#d62f2f",
  r: "#96191f",
  N: "#2f8f4e",
  n: "#1d6338",
  Y: "#ffd257",
  y: "#e89a1c",
  P: "#ef8fb4",
  K: "#1b1620",
  // backgrounds
  1: "#16294f",
  2: "#21407a",
  3: "#5b1f38",
  4: "#7a2b47",
  5: "#2a5b57",
  6: "#3a7a72",
  7: "#9fd0ee",
  8: "#c6e6f7",
};

/** A blank picture: `far` wall above, `near` floor from row `floor` on. */
function picture(far, near, floor) {
  const px = Array.from({ length: H }, (_, y) => Array(W).fill(y < floor ? far : near));
  const set = (x, y, c) => {
    if (c !== " " && px[y]?.[x] !== undefined) px[y][x] = c;
  };
  return {
    px,
    set,
    rect(x, y, w, h, c) {
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) set(x + i, y + j, c);
    },
    /** Paint a character grid; with `mirror` the drawing is the left half of a symmetric one. */
    stamp(rows, x, y, mirror = false) {
      rows.forEach((row, j) =>
        [...(mirror ? row + [...row].reverse().join("") : row)].forEach((c, i) => set(x + i, y + j, c)),
      );
    },
    /** Loose dots, e.g. snow or stars. */
    dots(count, c, seed, bottom = H) {
      const rnd = seeded(seed);
      for (let i = 0; i < count; i++) {
        const x = Math.floor(rnd() * W);
        const y = Math.floor(rnd() * bottom);
        set(x, y, c);
      }
    },
  };
}

function gingerbreadHouse() {
  const p = picture("3", "w", 28);
  p.dots(46, "4", 7, 28);
  p.dots(16, "W", 21, 26);
  const cane = [" RW ", "R  R", "W  W", "   R", "   W", "   R", "   W", "   R", "   W", "   R", "   W", "   R"];
  p.stamp(cane, 3, 17);
  p.stamp(
    cane.map((r) => [...r].reverse().join("")),
    41,
    17,
  );
  const half = [
    "              W",
    "             WW",
    "            WWb",
    "           WWbB",
    "          WWbBB",
    "         WWbBBB",
    "        WWbBBBB",
    "       WWbBBBWW",
    "      WWbBBBWYY",
    "     WWbBBBBWYY",
    "    WWbBBBBBBWW",
    "   WWbBBBRBBBBB",
    "  WWbBBBBBBBNBB",
    " WWWWWWWWWWWWWW",
    " W WbWWbWWbWWbW",
    "    BWBBWBBWBBW",
    "    BBBBBBBBBBB",
    "    BBWWWWWBBWW",
    "    BBWYWYWBWRR",
    "    BPWYWYWBWRR",
    "    BBWWWWWBWRR",
    "    BBWYWYWBWRR",
    "    BNWYWYWBWRY",
    "    BBWWWWWBWRR",
    "    BBBBBBBBWRR",
    "   WWWWWWWWWWWW",
  ];
  p.stamp(half, 9, 3, true);
  p.rect(0, 29, W, 1, "W");
  return p.px;
}

function snowGlobe() {
  const p = picture("5", "b", 26);
  for (let x = 0; x < W; x += 6) p.rect(x, 0, 3, 26, "6"); // striped wallpaper
  p.rect(0, 26, W, 1, "L");
  const R = 12.4;
  const cx = 23.5;
  const cy = 13;
  const inside = (x, y, r) => Math.hypot(x - cx, y - cy) < r;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (!inside(x, y, R)) continue;
      const edge = !inside(x, y, R - 1.3);
      p.set(x, y, edge ? "8" : y > 18 + Math.sin(x / 3) ? "W" : y > 12 ? "2" : "1");
    }
  const fir = ["   Y", "   n", "  nN", "  NN", " nNW", " NNN", "nNNN", "NWNN", "   b"];
  p.stamp(
    fir.map((r) => r + [...r.slice(0, 3)].reverse().join("")),
    20,
    11,
  );
  p.stamp([" W ", "WWW", "BBB", "BYB", "BBB"], 15, 15);
  for (const [x, y] of [
    [16, 7],
    [20, 5],
    [27, 6],
    [31, 9],
    [18, 11],
    [29, 13],
    [24, 8],
    [32, 14],
    [14, 12],
  ])
    p.set(x, y, "W");
  p.stamp(["  88", " 8  ", "8   ", "8   "], 15, 5); // glint on the glass
  p.stamp(["   rRRRRRRR", "  rRRRRRRRR", "  yYYYYYYYY", " rRRRRRRRRR", " rRRRRRRRRR"], 13, 24, true);
  return p.px;
}

function adventWreath() {
  const p = picture("1", "b", 27);
  p.rect(0, 27, W, 1, "L");
  p.rect(0, 28, W, 4, "B");
  const candles = [9, 18, 27, 36];
  // warm glow behind the flames
  for (let y = 0; y < 27; y++)
    for (let x = 0; x < W; x++) {
      const d = Math.min(...candles.map((c) => Math.hypot(x - c - 1, (y - 5) * 1.1)));
      if (d < 5 + ((x + y) % 2)) p.set(x, y, "2");
    }
  for (const x of candles) {
    p.stamp([" y ", " Y ", "yWy", " K "], x, 3);
    p.rect(x, 7, 3, 13, "R");
    p.rect(x + 2, 7, 1, 13, "r");
    p.stamp(["P"], x, 8);
    p.stamp(["P"], x, 9);
    p.rect(x - 1, 19, 5, 1, "Y");
  }
  // the fir wreath, seen from the side
  const rnd = seeded(24);
  for (let y = 20; y < 28; y++)
    for (let x = 2; x < W - 2; x++) {
      const bulge = Math.abs((x - 23.5) / 22) ** 5 + ((y - 23.4) / 4.4) ** 2;
      if (bulge < 1 + (rnd() - 0.5) * 0.25) p.set(x, y, rnd() < 0.55 ? "N" : "n");
    }
  for (const [x, y] of [
    [6, 23],
    [14, 25],
    [16, 22],
    [31, 22],
    [33, 25],
    [41, 23],
  ])
    p.stamp(["RR", "Rr"], x, y);
  p.stamp(["RR  RR", "RRRRRR", "RRYYRR", " RYYR ", "RR  RR", "r    r"], 21, 21);
  return p.px;
}

function iceSkate() {
  const p = picture("7", "8", 25);
  p.dots(30, "8", 3, 25);
  p.stamp(["W   W   W", "  WWWWW  "], 34, 28);
  p.stamp(["WWWWWWWW"], 3, 30);
  p.stamp(
    [
      "  LLLLLLLLL                ",
      " LLLLLLLLLLL               ",
      "  LLLLLLLLL                ",
      "  WWWWWWWRW                ",
      "  WWWWWWRWw                ",
      "  WWWWWWWRw                ",
      "  WWWWWWRWw                ",
      "  WWWWWWWRw                ",
      "  WWWWWWWRWw               ",
      "  WWWWWWWWRWw              ",
      "  WWWWWWWWWRWWw            ",
      "  WWWWWWWWWWRWWWWw         ",
      "  WWWWWWWWWWWWWWWWWWw      ",
      "  WWWWWWWWWWWWWWWWWWWw     ",
      "  wWWWWWWWWWWWWWWWWWWw     ",
      "  swwwwwwwwwwwwwwwwwws     ",
      "  DDDDDDDDDDDDDDDDDDDD     ",
      "  DDDD   GG      GG      G ",
      "  DDDD   GG      GG      GG",
      "GGGGGGGGGGGGGGGGGGGGGGGGGG ",
      " gggggggggggggggggggggggg  ",
    ],
    11,
    5,
  );
  return p.px;
}

function fireplace() {
  const p = picture("5", "b", 28);
  for (let x = 2; x < W; x += 6) p.rect(x, 0, 1, 28, "6"); // striped wallpaper
  p.rect(0, 28, W, 1, "L");
  // the chimney breast, brick by brick
  p.rect(7, 8, 34, 20, "L");
  for (let y = 8, row = 0; y < 28; y += 3, row++) {
    p.rect(7, y + 2, 34, 1, "B");
    for (let x = 9 + (row % 2) * 3; x < 41; x += 6) p.rect(x, y, 1, 2, "B");
  }
  // the hearth: a round arch, logs and a good fire
  p.stamp(
    [
      "   gggggggg",
      "  ggKKKKKKK",
      " ggKKKKKKKK",
      " gKKKKKKKKK",
      " gKKKKKKKKK",
      " gKKKKKKKKK",
      " gKKKKKKKKK",
      " gKKKKKKKKK",
      " gKKKKKKKKK",
      " gKKKKKKKKK",
      " gKKKKKKKKK",
    ],
    13,
    17,
    true,
  );
  p.stamp(
    [
      "      R       ",
      "  R  RyR   R  ",
      " RyR RyyR RyR ",
      " RyyRyYyR RyyR",
      "RyYyRyYYyRyYyR",
      "RyYYyYWYyyYYyR",
      "RyYWYYWWYYWYyR",
      " DLDDLDDDLDDL ",
      "LDDDLDDDDDLDDD",
    ],
    17,
    19,
  );
  // a mantelpiece with fir green, berries and lights
  p.rect(3, 6, 42, 1, "W");
  p.rect(3, 7, 42, 1, "s");
  const rnd = seeded(12);
  for (let x = 4; x < W - 4; x++) {
    const high = 2 + Math.round(1.2 * Math.abs(Math.sin(x * 0.42)));
    for (let y = 6 - high; y < 6; y++) p.set(x, y, rnd() < 0.55 ? "N" : "n");
  }
  for (const x of [7, 15, 23, 31, 39]) p.stamp(["RR", "Rr"], x, 4);
  for (const x of [11, 19, 27, 35]) p.set(x + 1, 4, "Y");
  // and the stockings
  const sock = (x, c, dark) =>
    p.stamp(
      ["WWWWW", "WWWWW", "ccccd", "ccccd", "ccccd", "ccccdd", "cccccccd", " ccccccd", "  ddddd"].map((row) =>
        row.replaceAll("c", c).replaceAll("d", dark),
      ),
      x,
      8,
    );
  sock(8, "R", "r");
  sock(21, "N", "n");
  sock(33, "R", "r");
  return p.px;
}

function rockingHorse() {
  const p = picture("4", "b", 27);
  for (let y = 0; y < 27; y += 6) for (let x = (y / 6) % 2 ? 3 : 0; x < W; x += 6) p.set(x + 2, y + 2, "P");
  p.rect(0, 27, W, 1, "L");
  p.stamp(
    [
      "                    LL     ",
      "                  yLLLL    ",
      "                 yyLLLLL   ",
      "                yyLLKLLLL  ",
      "                yyLLLLLLLL ",
      "               yyLLLLRRLKL ",
      "               yyLLLL LLL  ",
      "              yyLLLLL      ",
      "  yy      RRR yyLLLL       ",
      " yyyy    RRRRRyLLLLL       ",
      " yy LLLLLRRRRRLLLLLL       ",
      " yy LLLLLRRRRRLLLLLL       ",
      " y LLLLLLLRRRLLLLLLLL      ",
      "   LLLLLLLLYLLLLLLLLL      ",
      "   LLLLLLLLYLLLLLLLLL      ",
      "   BLLLLLLLYLLLLLLLB       ",
      "   BLLB          BLLB      ",
      "   BLL            LLB      ",
      "   LL              LL      ",
      "   LL              LL      ",
      "R  DD              DD   R  ",
      "RR DD              DD  RR  ",
      " RRRRRR          RRRRRRR   ",
      "   rRRRRRRRRRRRRRRRRRr     ",
      "     rrrrrrrrrrrrrrr       ",
    ],
    10,
    4,
  );
  return p.px;
}

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => (buf.reduce((c, b) => crcTable[(c ^ b) & 255] ^ (c >>> 8), 0xffffffff) ^ 0xffffffff) >>> 0;

/** Palette PNG of a picture, every pixel blown up to a square. */
function png(px) {
  const keys = Object.keys(COLORS);
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0);
    body.copy(out, 4);
    out.writeUInt32BE(crc32(body), body.length + 4);
    return out;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(W * SCALE, 0);
  head.writeUInt32BE(H * SCALE, 4);
  head.set([8, 3, 0, 0, 0], 8); // 8 bit, palette
  const rows = px.flatMap((row) => {
    const line = Buffer.from([0, ...row.flatMap((c) => Array(SCALE).fill(keys.indexOf(c)))]);
    return Array(SCALE).fill(line);
  });
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", head),
    chunk("PLTE", Buffer.from(keys.map((k) => COLORS[k].slice(1)).join(""), "hex")),
    chunk("IDAT", deflateSync(Buffer.concat(rows), { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

/* ---- write everything ---- */

const files = {
  ...Object.fromEntries(Object.entries(CAROLS).map(([key, carol]) => [`${key}.wav`, wav(renderCarol(carol))])),
  "gingerbread-house.png": png(gingerbreadHouse()),
  "snow-globe.png": png(snowGlobe()),
  "advent-wreath.png": png(adventWreath()),
  "ice-skate.png": png(iceSkate()),
  "rocking-horse.png": png(rockingHorse()),
  "fireplace.png": png(fireplace()),
};
for (const [name, data] of Object.entries(files)) {
  writeFileSync(path.join(OUT, name), data);
  const seconds = name.endsWith(".wav") ? `, ${((data.length - 44) / RATE).toFixed(1)} s` : "";
  console.log(`${name.padEnd(24)} ${(data.length / 1024).toFixed(0)} kB${seconds}`);
}
