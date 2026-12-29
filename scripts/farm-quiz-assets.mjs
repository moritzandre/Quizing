/* ====================================================================
   FARM QUIZ ASSETS — bakes the sounds and pictures of the farm's quiz
   --------------------------------------------------------------------
   `npm run farm:quiz` writes public/farm/*.wav (the songs of
   src/data/farmSongs.js as 8-bit tunes, and four animals that say
   something) and public/farm/*.png (the drawings of farm-drawings.mjs,
   for the morph round). Re-run it after changing any of them.
   Plain node, no dependencies; the output is the same on every run.
   (The edition's own emblems are baked by farm-assets.mjs.)
   ==================================================================== */

import { fileURLToPath } from "node:url";
import path from "node:path";
import { levelled, RATE, renderTune, seeded, silence, wav, writeAll } from "./bake.mjs";
import { developed, DRAWINGS } from "./farm-drawings.mjs";
import { FARM_SONGS } from "../src/data/farmSongs.js";

const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "public", "farm");

/* ---- the horse in front of the cart: clip on a strong beat, clop on the others ---- */

/** One hoof on cobbles: a short knock whose pitch falls. */
function hoof(buf, when, hz, vol) {
  const from = Math.round(when * RATE);
  for (let i = 0; i < RATE * 0.07 && from + i < buf.length; i++) {
    const t = i / RATE;
    const knock = Math.sin(2 * Math.PI * hz * (t + 0.004 * (1 - Math.exp(-t / 0.006)))) * Math.exp(-t / 0.013);
    buf[from + i] += knock * vol * Math.min(1, i / 3);
  }
}
const hooves = (buf, when, strong) => hoof(buf, when, strong ? 640 : 930, strong ? 0.24 : 0.13);

/* ---- voices ---- */

/** Where a curve of evenly spread points is at `p` (0 to 1). */
function along(points, p) {
  if (!Array.isArray(points)) return points;
  const x = Math.min(0.99999, Math.max(0, p)) * (points.length - 1);
  const i = Math.floor(x);
  const f = x - i;
  return points[i] + (points[i + 1] - points[i]) * f * f * (3 - 2 * f);
}

/**
 * One sound out of an animal's mouth: a tone whose pitch goes along `pitch`, built from its overtones; the mouth
 * makes those loud that lie near its `formants` ([Hz or a curve, how loud, how wide in octaves]). `rough` makes it
 * hoarse, `rattle` lets it shake so many times a second, `breath` is how much air goes with it.
 */
function say(buf, rnd, start, dur, vol, pitch, { formants, shape, rough = 0, rattle = 0, breath = 0 }) {
  const from = Math.round(start * RATE);
  const n = Math.round(dur * RATE);
  let phase = 0;
  let wobble = 0;
  let air = 0;
  for (let i = 0; i < n && from + i < buf.length; i++) {
    const p = i / n;
    const t = i / RATE;
    wobble += (rnd() * 2 - 1 - wobble) * 0.12;
    const hz = along(pitch, p) * (1 + wobble * rough);
    phase += hz / RATE;
    const heard = formants.map(([at, loud, wide]) => [along(at, p), along(loud, p), wide]);
    const mouth = (f) =>
      heard.reduce((sum, [at, loud, wide]) => sum + loud * Math.exp(-((Math.log2(f / at) / wide) ** 2)), 0.02);
    let v = 0;
    for (let k = 1; k * hz < RATE * 0.47; k++) v += (mouth(k * hz) * Math.sin(2 * Math.PI * k * phase)) / Math.sqrt(k);
    air += (rnd() * 2 - 1 - air) * 0.6;
    const shaking = rattle ? 0.62 + 0.38 * Math.sin(2 * Math.PI * rattle * t) : 1;
    const env = Math.min(1, t / 0.008) * Math.min(1, (dur - t) / 0.025) * along(shape, p) * shaking;
    buf[from + i] += (v + air * breath) * env * vol;
  }
}

/** `seconds` in which somebody says something. */
function voice(seconds, seed, speak) {
  const buf = silence(seconds);
  const rnd = seeded(seed);
  speak((...what) => say(buf, rnd, ...what));
  return levelled(buf);
}

/** The donkey draws its breath in for the first half, and that's what one hears; then it lets go. */
const donkey = () =>
  voice(2.15, 11, (says) => {
    const hee = {
      formants: [
        [1150, 1, 0.5],
        [2500, 0.8, 0.5],
      ],
      shape: [0.3, 0.8, 1, 0.9, 0.4],
      rough: 0.32,
      breath: 0.35,
    };
    const haw = {
      formants: [
        [620, 1, 0.55],
        [1180, 0.8, 0.5],
        [2400, 0.25, 0.6],
      ],
      shape: [0.7, 1, 1, 0.8, 0.4],
      rough: 0.16,
      rattle: 31,
    };
    says(0.02, 0.4, 1.15, [480, 640, 720, 700], hee);
    says(0.46, 0.5, 1, [215, 235, 210, 180, 160], { ...haw, breath: 0.12 });
    says(1.06, 0.36, 1.05, [500, 660, 730, 690], hee);
    says(1.46, 0.62, 1, [220, 238, 205, 172, 145], { ...haw, breath: 0.12 });
  });

/** Twice, and once more. */
const dog = () =>
  voice(1.3, 5, (says) => {
    const bark = {
      ...{
        formants: [
          [[420, 760, 640, 420], 1, 0.6],
          [[1000, 1500, 1300, 900], 0.75, 0.5],
          [2700, 0.2, 0.5],
        ],
      },
      ...{ shape: [0.8, 1, 0.75, 0.3, 0.1], rough: 0.2, breath: 0.22 },
    };
    says(0.02, 0.19, 1, [190, 330, 300, 210, 150], bark);
    says(0.33, 0.2, 1, [200, 345, 310, 215, 150], bark);
    says(0.86, 0.23, 0.95, [185, 350, 320, 220, 140], bark);
  });

/** From an i over an a to a u. */
const cat = () =>
  voice(1.15, 9, (says) =>
    says(0.03, 0.95, 1, [430, 560, 690, 720, 690, 620, 520, 430], {
      formants: [
        [[420, 640, 1000, 1080, 980, 720, 480], 1, 0.55],
        [[2600, 2400, 1750, 1550, 1350, 1050, 850], [0.9, 0.9, 0.7, 0.6, 0.5, 0.35, 0.2], 0.4],
        [3600, 0.18, 0.4],
      ],
      shape: [0.25, 0.7, 1, 1, 0.9, 0.7, 0.45, 0.15],
      rough: 0.02,
      breath: 0.03,
    }),
  );

/** Two short ones, one that is held for as long as he can, and one that falls. */
const rooster = () =>
  voice(1.4, 3, (says) => {
    const beak = {
      formants: [
        [850, 0.5, 0.6],
        [1500, 1, 0.55],
        [3000, 0.75, 0.5],
      ],
      rough: 0.05,
      breath: 0.05,
    };
    says(0.02, 0.13, 0.75, [400, 590, 610, 560], { ...beak, shape: [0.7, 1, 0.7] });
    says(0.17, 0.12, 0.8, [500, 680, 700, 630], { ...beak, shape: [0.8, 1, 0.7] });
    says(0.31, 0.44, 1, [580, 870, 930, 940, 935, 920, 900], { ...beak, shape: [0.6, 0.95, 1, 1, 0.95, 0.85] });
    says(0.76, 0.56, 0.95, [890, 850, 780, 690, 590, 490, 400], { ...beak, shape: [0.95, 1, 0.85, 0.6, 0.35, 0.12] });
  });

/* ---- write everything ---- */

writeAll(OUT, {
  ...Object.fromEntries(Object.entries(FARM_SONGS).map(([key, song]) => [`${key}.wav`, wav(renderTune(song, hooves))])),
  "donkey.wav": wav(donkey()),
  "dog.wav": wav(dog()),
  "cat.wav": wav(cat()),
  "rooster.wav": wav(rooster()),
  ...Object.fromEntries(Object.entries(DRAWINGS).map(([name, paint]) => [`${name}.png`, developed(paint())])),
});
