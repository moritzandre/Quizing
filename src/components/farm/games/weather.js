/* ====================================================================
   THE WEATHER — what is in the air on a day of the farm's year
   --------------------------------------------------------------------
   Framework-free: petals, pollen, leaves, snow, chaff, the last drops of a
   shower, the glitter of rime, banks of mist, and glow-worms on a warm
   night. Where everything is follows from the time alone. Lengths are art
   pixels, times are seconds.
   ==================================================================== */

import { bayer } from "../../pixelArt.js";
import { dice } from "../../scene/journey.js";
import {
  TAU,
  box,
  clamp,
  makeCanvas,
  pack,
  paintPixels,
  rgb,
  seeded,
  smooth,
  valueNoise,
} from "../../scene/pixelTools.js";
import { mix } from "./days.js";

/** What the wind carries along: how many, how fast to the right and down, in which colours. `turns` = it tumbles. */
const DRIFTING = {
  petals: { n: 12, wind: 7, fall: 6, turns: true, colors: ["#ffd6e2", "#ffb3c9"] },
  pollen: { n: 12, wind: 6, fall: 2, colors: ["#fffbe6", "#fff3c0"] },
  leaves: { n: 12, wind: 7, fall: 6, turns: true, colors: ["#f7a63c", "#d9602f"] },
  snow: { n: 18, wind: 4, fall: 9, colors: ["#ffffff", "#dfeaf6"] },
  chaff: { n: 16, wind: 15, fall: 2, turns: true, colors: ["#ffefb0", "#f7cb55"] },
  mist: { n: 3, wind: 4, fall: 5, turns: true, colors: ["#d39a5c", "#a8684a"] }, // (the last leaves)
};

/** A drop has come down on something hard: what is left of it hops up once more. */
export function hop(ctx, x, y, f) {
  if (f > 0.5) return;
  const high = Math.sin(f * TAU) * 2.4;
  for (const side of [-1, 1]) box(ctx, x + side * (1 + f * 4), y - high, 1, 1, "rgb(255 255 255 / 0.7)");
}

/**
 * What is in the air.
 * @param {object} mood See moodOf (days.js).
 * @param {object} place
 * @param {number} place.W
 * @param {number} place.H
 * @param {number} place.from The land (or the water) lies between this row …
 * @param {number} place.to … and that one.
 * @param {[number, number]} [place.wet] Drops come down between these rows, if not everywhere.
 * @param {(ctx: object, x: number, y: number, f: number) => void} [place.lands] What a drop does then, f = 0…1.
 * @returns {(ctx: object, t: number, dy?: number) => void} Draw it; `dy` = how far the land has sunk.
 */
export function createAir(mood, { W, H, from, to, wet = [from, to], lands = hop }) {
  const { air, night } = mood;
  const warm = night && (air === "pollen" || air === "chaff");
  const { n = 18, wind, fall, turns, colors } = DRIFTING[air] || {};
  const things = Array.from({ length: n }, (_, i) => ({
    x: dice(i, 1),
    y: dice(i, 2),
    v: 0.6 + dice(i, 3),
    phase: dice(i, 4) * TAU,
  }));

  if (air === "rain") {
    const color = night ? "rgb(196 220 240 / 0.55)" : "rgb(255 255 255 / 0.8)";
    return (ctx, t, dy = 0) => {
      for (let i = 0; i < n; i++) {
        const beat = t / (1.4 + things[i].v) + things[i].phase;
        const k = Math.floor(beat);
        const f = (beat - k) * 4; // it falls in the first quarter; then there is a pause
        const x = dice(i + 3, k) * W;
        const y = wet[0] + dice(i + 7, k) * (wet[1] - wet[0]) + dy;
        if (f < 1) box(ctx, x - (1 - f) * H * 0.14, y - (1 - f) * H * 1.1 - 5, 1, 5, color);
        else if (f < 2.6) lands(ctx, x, y, (f - 1) / 1.6);
      }
    };
  }

  if (warm)
    return (ctx, t, dy = 0) => {
      for (const s of things) {
        const glow = Math.sin(t * 1.4 * s.v + s.phase);
        if (glow < 0) continue;
        const x = s.x * W + Math.sin(t * 0.5 * s.v + s.phase) * 14;
        const y = from + (s.y * 0.95 - 0.2) * (to - from) + Math.cos(t * 0.7 + s.phase) * 6 + dy;
        ctx.globalAlpha = glow;
        box(ctx, x - 1, y, 3, 1, "rgb(255 207 107 / 0.4)");
        box(ctx, x, y - 1, 1, 3, "rgb(255 207 107 / 0.4)");
        box(ctx, x, y, 1, 1, "#fff3c4");
      }
      ctx.globalAlpha = 1;
    };

  if (air === "glitter")
    return (ctx, t, dy = 0) => {
      // the rime on trees and meadows, whenever it catches the light
      for (const s of things) {
        const spark = Math.sin(t * 1.9 * s.v + s.phase * 5);
        if (spark < 0.7) continue;
        const [x, y] = [s.x * W, from + (s.y * 0.75 - 0.4) * (to - from) + dy];
        box(ctx, x, y, 1, 1, "#ffffff");
        if (spark < 0.9) continue;
        ctx.globalAlpha = 0.75;
        box(ctx, x - 1, y, 3, 1, "#ffffff");
        box(ctx, x, y - 1, 1, 3, "#ffffff");
        ctx.globalAlpha = 1;
      }
    };

  return (ctx, t, dy = 0) => {
    for (const [i, s] of things.entries()) {
      const x = (s.x * W + t * wind * s.v + Math.sin(t * 1.3 + s.phase) * 5 + W) % (W + 6);
      const y = (s.y * H + t * fall * s.v + dy) % (H + 6);
      const flat = !turns || Math.sin(t * 3 * s.v + s.phase) > 0;
      box(ctx, x - 3, y - 3, flat && i % 3 ? 2 : 1, flat ? 1 : 2, colors[i % colors.length]);
    }
  };
}

const LONG = 260; // after so many pixels a bank of mist begins again

/** One bank: its back is uneven, its foot melts away. */
function paintBank(h, tones, seed) {
  const noise = valueNoise(seeded(seed), 8);
  const canvas = makeCanvas(LONG, h);
  const steps = [0, 86, 146, 204].map((a, i) => a && pack(...rgb(tones[3 - i]), a));
  paintPixels(canvas.getContext("2d"), LONG, h, (x, y) => {
    const u = (x / LONG) * 8;
    const back = h * (0.05 + 0.55 * noise(u, 1.5) + 0.12 * noise(u * 4, 4.5));
    const d = (y - back) / (h - back);
    if (d < 0) return 0;
    const v = smooth(0, 0.16, d) * (1 - d) ** 0.7 * (0.75 + 0.5 * noise(u * 2, y / 6 + 3));
    return steps[clamp(Math.floor(v * 3 + bayer(x, y) * 0.8), 0, 3)];
  });
  return canvas;
}

/**
 * Mist that lies in the valley, or nothing on a clear day.
 * @returns {?(ctx: object, t: number, y: number, k: number) => void} Draw a bank from row y down: the far one (0) or
 *   the near one (1), which move against each other.
 */
export function createMist(mood, W, u, snap) {
  if (mood.air !== "mist") return null;
  const [lit, body] = mood.night ? ["#b4cdc2", "#6f918f"] : ["#fffdf6", "#f6e3d8"];
  const tones = [lit, mix(lit, body, 0.5), body];
  const banks = [paintBank(Math.round(u * 0.22), tones, 3), paintBank(Math.round(u * 0.24), tones, 8)];
  return (ctx, t, y, k) => {
    const x = (t * (k ? -4.5 : 2.5)) % LONG;
    for (let at = x > 0 ? x - LONG : x; at < W; at += LONG) ctx.drawImage(banks[k], snap(at), snap(y));
  };
}
