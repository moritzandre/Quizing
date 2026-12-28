/* ====================================================================
   RIDE GROUND — the road through the year, and the meadows beside it
   --------------------------------------------------------------------
   Framework-free. Says for every pixel which season it is there, and paints
   the ground: earth with two ruts and grass between them, meadows with
   flowers, fallen leaves, snow. The seasons lie side by side, and the border
   between two of them is ragged: patches of one lie in the other.
   ==================================================================== */

import { clamp, seeded, valueNoise } from "../scene/pixelTools.js";
import { blend, chance, dot, glowing, ink, inks, oval, peek, tone } from "./rideBrush.js";
import { LOOK_NAMES, PAINTS } from "./rideLooks.js";
import { SNOW } from "./rideTrees.js";

/** How far the meadow reaches up behind the road, above the row the wheels stand on. */
const MEADOW = 19;
/** Where the road ends, seen from the row the wheels stand on. */
const EDGE = [-8, 7];

const [WET, WET_LIGHT] = inks(["#8fb7c9", "#d6ecf2"]);
const PEBBLE = inks(["#efe6d4", "#a4937f"]);

/**
 * Which season it is where.
 * @param {object} road From `layRoad`.
 * @returns {{index: (x: number, y: number) => number, look: (x: number, y: number) => object, name: (x: number, y: number) => string,
 *   part: (season: string, x: number) => number}}
 *   `index` counts from the station (0) to winter (4), `look` are its colours (`PAINTS`). `part` = how much of the way
 *   into a season somebody is at x: 0 before the border, 1 behind it.
 */
export function layYear(road) {
  const noise = valueNoise(seeded(7), 64);
  const zone = road.upright ? 36 : 50; // half as wide as the border
  const borders = LOOK_NAMES.slice(1).map((name) => road.at[name]);
  const ragged = (x, y) =>
    noise(x / 13, y / 6.5) * 0.6 + noise(x / 4.3 + 20, y / 2.7 + 7) * 0.27 + chance(x, y, 11) * 0.13;
  const index = (x, y) => {
    let i = 0;
    for (const border of borders) {
      if (x < border - zone) break;
      if (x > border + zone || (x - border) / (zone * 2) + 0.5 > ragged(x, y)) i++;
    }
    return i;
  };
  return {
    index,
    look: (x, y) => PAINTS[LOOK_NAMES[index(x, y)]],
    name: (x, y) => LOOK_NAMES[index(x, y)],
    part: (season, x) => clamp((x - road.at[season]) / (zone * 2) + 0.5, 0, 1),
  };
}

/**
 * Paint the ground onto the sheet of the road, some columns at a time.
 * @param {object} s
 * @param {object} road
 * @param {object} year From `layYear`.
 */
export function* paintGround(s, road, year) {
  const noise = valueNoise(seeded(23), 64);
  const { base, height, at } = road;
  const bottom = s.y0 + s.h;

  const meadow = (x, y, d, { meadow: tones }, snowy) => {
    const near = Math.max(0, d) / 40;
    if (snowy) {
      const f =
        0.16 + (noise(x / 38, y / 11) - 0.5) * 0.85 + (d < 0 ? 0.06 : near * 0.2) + (chance(x, y) > 0.985 ? -0.4 : 0);
      return tone(tones, f, x, y, 0.75);
    }
    const blade = chance(x, y >> 1, 3);
    const f =
      0.4 +
      (noise(x / 25, y / 8) - 0.5) * 0.72 +
      (noise(x / 6, y / 3 + 30) - 0.5) * 0.3 +
      (blade > 0.9 ? -0.2 : blade < 0.1 ? 0.18 : 0) +
      near * 0.25;
    return tone(tones, clamp(f, 0.04, 0.96), x, y, 0.4);
  };

  const track = (x, y, d, { road: tones, meadow: grass }, snowy) => {
    const ruts = Math.max(Math.exp(-(((d + 3.4) / 1.4) ** 2)), Math.exp(-(((d - 2.6) / 1.6) ** 2)));
    const middle = Math.abs(d + 0.6) < 1.2;
    if (!snowy && middle && noise(x / 9, 3) + chance(x, y, 2) * 0.35 > 0.62)
      return grass[chance(x, y, 9) > 0.5 ? 1 : 2];
    if (!snowy && chance(x >> 1, y, 5) > 0.988) return PEBBLE[x & 1];
    const f = 0.3 + ruts * 0.34 + (noise(x / 10, y / 2.6) - 0.5) * 0.42 + (d < EDGE[0] + 2 ? 0.14 : 0);
    return tone(tones, clamp(f, 0, 0.99), x, y, 0.5);
  };

  for (let x = s.x0; x < s.x0 + s.w; x++) {
    if ((x - s.x0) % 24 === 23) yield;
    if (x > at.lip) break; // behind the edge there is nothing (see rideWinter.js)
    const line = base - Math.round(height(x));
    // towards the last edge the ground behind the road gets narrower: a hilltop, not a wall
    const back = Math.sqrt(Math.min(1, (at.lip - x) / 26));
    const top = Math.round(line - (MEADOW + noise(x / 21, 1) * 3 + chance(x, 1) * 2.4) * back);
    const upper = EDGE[0] + (noise(x / 8, 5) - 0.5) * 3;
    const lower = EDGE[1] + (noise(x / 9, 8) - 0.5) * 3;
    for (let y = Math.max(s.y0, top); y < bottom; y++) {
      const d = y - line;
      const which = year.index(x, y);
      const look = PAINTS[LOOK_NAMES[which]];
      const snowy = which === 4;
      // grass hangs over the edges of the road, blade by blade
      const over = snowy ? 0 : chance(x, 7) * 2.2;
      const stands = snowy ? 0 : chance(x, 8) ** 2 * 4.5;
      const i = (y - s.y0) * s.w + x - s.x0;
      if (d > upper + over && d < lower - stands) s.px[i] = track(x, y, d, look, snowy);
      else if (d >= lower - stands && d < lower) s.px[i] = look.meadow[d - lower + stands < 1.2 ? 0 : 1];
      else if (snowy && d >= lower && d < lower + 2) s.px[i] = SNOW[0];
      else if (snowy && d <= upper && d > upper - 2) s.px[i] = SNOW[2];
      else s.px[i] = y === top && !snowy ? look.meadow[1] : meadow(x, y, d, look, snowy);
    }
  }
}

/** A flower in the grass: a few pixels, bigger ones closer to us. */
function flower(s, x, y, { petal, eye }, size, stalk) {
  if (size < 1) return dot(s, x, y, petal);
  dot(s, x, y + 2, stalk);
  dot(s, x - 1, y, petal);
  dot(s, x + 1, y, petal);
  dot(s, x, y - 1, petal);
  dot(s, x, y + 1, petal);
  dot(s, x, y, eye);
}

/** Flowers, clover and single blades all over the meadows; leaves where the wood is. */
export function* paintFlowers(s, road, year) {
  const { base, height, at } = road;
  const noise = valueNoise(seeded(41), 64);
  const LITTER = inks(["#ffd552", "#f2913a", "#d6473b", "#a8512c"]);
  let n = 0;
  for (let x = s.x0 + 2; x < Math.min(s.x0 + s.w, at.lip) - 2; x += 1) {
    if (++n % 90 === 0) yield;
    const line = base - Math.round(height(x));
    for (const [from, to, many, size] of [
      [-MEADOW + 2, EDGE[0] - 2, 0.05, 0],
      [-MEADOW + 5, EDGE[0] - 3, 0.03, 1],
      [EDGE[1] + 3, s.y0 + s.h - line - 2, 0.045, 1],
    ]) {
      const y = Math.round(line + from + chance(x, from, 3) * (to - from));
      const { flowers, meadow } = year.look(x, y);
      if (!flowers.length || to <= from) continue;
      // they stand together in groups
      const kind = flowers[Math.floor(noise(x / 34, 4) * 0.999 * flowers.length)];
      if (chance(x, y, 6) < many * kind.many * (0.3 + noise(x / 17, y / 9) * 2.2) * ((to - from) / 9))
        flower(s, x, y, kind, size, meadow[4]);
    }
    // the wood has let its leaves fall, on the road as well
    const y = Math.round(line - MEADOW + 1 + chance(x, 21) * (s.y0 + s.h - line + MEADOW));
    if (year.name(x, y) === "autumn" && chance(x, 22) < 0.62) {
      const c = LITTER[Math.floor(chance(x, 23) * LITTER.length)];
      dot(s, x, y, c);
      if (chance(x, 24) < 0.6) dot(s, x + 1, y, c);
      if (chance(x, 25) < 0.3) dot(s, x, y + 1, blend(c, ink("#5e3226"), 0.4));
    }
  }
}

/** The last snow of the winter: a few heaps that melt into each other, with an edge below and a wet rim. */
export function snowPatch(s, x, y, rx, ry, seed = 1) {
  const rnd = seeded(seed * 13);
  const n = Math.max(2, Math.round(rx / 6));
  const heaps = Array.from({ length: n }, (_, i) => {
    const f = (i + 0.5) / n;
    const big = 0.55 + Math.sin(f * Math.PI) * 0.45;
    return [
      x + (f * 2 - 1) * rx * 0.8,
      y + (rnd() - 0.4) * ry * 0.5,
      rx * (0.3 + rnd() * 0.16),
      ry * big * (0.8 + rnd() * 0.35),
    ];
  });
  const [left, wide] = [Math.floor(x - rx - 3), Math.ceil(rx * 2 + 7)];
  for (let px = left; px < left + wide; px++) {
    let [top, bottom] = [Infinity, -Infinity];
    for (const [hx, hy, w, h] of heaps) {
      const d = (px - hx) / w;
      if (Math.abs(d) >= 1) continue;
      const half = Math.sqrt(1 - d * d);
      top = Math.min(top, hy - h * half);
      bottom = Math.max(bottom, hy + h * half * 0.62);
    }
    if (bottom - top < 1) continue;
    [top, bottom] = [Math.round(top), Math.round(bottom + chance(px >> 1, seed) * 0.9)];
    // it lies on the grass like a thick blanket: bright on top, blue where it curves down
    for (let py = top; py <= bottom; py++) {
      if (!peek(s, px, py)) continue;
      const f = (py - top) / Math.max(1, bottom - top);
      dot(s, px, py, py === bottom ? SNOW[3] : tone(SNOW, 0.02 + f * 0.34 + ((px - x) / rx) * 0.1, px, py, 0.6));
    }
    const below = peek(s, px, bottom + 1);
    if (below) dot(s, px, bottom + 1, blend(below, ink("#4c5b33"), 0.5));
  }
}

const MIRRORED = glowing(["#ffe2a0", "#e39a48"]);

/** What the snow has left on the road; the sky looks out of it, and so do the lanterns, at the places in `lights`. */
export function puddle(s, x, y, rx, lights = []) {
  oval(s, x, y, rx, Math.max(1.6, rx * 0.17), (px, py, dx, dy) => {
    if (dy < -0.45) return ink("#6d5442");
    const lamp = Math.min(...lights.map((at) => Math.abs(px - at)));
    if (lamp < 2 && (lamp === 0 || (py & 1) === 0)) return MIRRORED[lamp];
    return (dy > 0.3 && dx > -0.5 && dx < 0.2) || chance(px >> 2, py, 3) > 0.8 ? WET_LIGHT : WET;
  });
}
