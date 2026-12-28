/* ====================================================================
   THE POND — where everybody goes fishing (fishing.js)
   --------------------------------------------------------------------
   Framework-free. What stands still is painted once per size: sky and land
   (country.js), and the water with everything standing on its head in it. In
   winter the pond is frozen, and everybody has a hole in the ice. What moves
   is drawn on top of it: the water row by row, so that it ripples, glints on
   it, clouds, mist, the willow. Light comes from the left. Lengths are art
   pixels, times are seconds.
   ==================================================================== */

import { bayer } from "../../pixelArt.js";
import {
  TAU,
  ball,
  box,
  clamp,
  fractal,
  makeCanvas,
  pack,
  paintPixels,
  pick,
  ramp,
  rgb,
  seeded,
  valueNoise,
} from "../../scene/pixelTools.js";
import { drawStars } from "../../scene/sky.js";
import { LAMP, WOOD } from "../palette.js";
import {
  createSwallows,
  drawMeteor,
  drawStorm,
  paintCloud,
  paintHills,
  paintSheaves,
  paintSky,
  paintWood,
  rainbowIn,
  turnSails,
} from "./country.js";
import { mix, moonlit, over } from "./days.js";
import { createMist } from "./weather.js";

/** The boathouse on the far bank, with a lamp in its window. Its base line is at y. */
function boathouse(ctx, x, y, mood, lights) {
  const { night } = mood;
  const w = (hex) => (night ? moonlit(hex, 0.8) : mix(hex, mood.sky[4], 0.12));
  const [wall, seam, dark] = ["#c9573a", "#a84530", "#7c2f24"].map(w);
  const roof = [["#a67a52", "#6a4a34"], ["#f6eef6", "#bdb0cc"], ["#ffffff", "#c9dbea"]][mood.snow].map(w); // prettier-ignore
  const white = w("#fff3dc");
  for (let i = 0; i < 18; i++) box(ctx, x + i, y - 8, 1, 8, i > 13 ? dark : i % 3 === 2 ? seam : wall);
  for (let i = 0; i < 7; i++) {
    box(ctx, x + 8 - i, y - 14 + i, 2 + i * 2, 1, i % 3 === 2 ? seam : wall);
    box(ctx, x + 6 - i, y - 15 + i, 3, 1, roof[0]);
    box(ctx, x + 9 + i, y - 15 + i, 3, 1, roof[1]);
  }
  box(ctx, x + 2, y - 6, 6, 6, white); // the gate for the boats, half in the water
  box(ctx, x + 3, y - 5, 4, 5, mix(dark, "#000000", 0.45));
  box(ctx, x + 10, y - 6, 4, 4, white);
  box(ctx, x + 11, y - 5, 2, 2, night ? LAMP[1] : w("#7fb0c4"));
  box(ctx, x + 8, y - 11, 2, 2, night ? LAMP[2] : w("#7c4a34"));
  if (night) lights.push({ x: x + 11, y: y - 4, w: 2 }, { x: x + 8, y: y - 10, w: 2 });
}

/**
 * The willow on the right bank, as a picture of its own: it moves in the wind.
 * @returns {{canvas: HTMLCanvasElement, solid: number}} From the row `solid` on there are only branches that hang down.
 */
function paintWillow(w, h, mood) {
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext("2d");
  const rnd = seeded(23);
  const bark = ["#b98f62", "#8a6340", "#5f432c", "#412c1e"].map((hex) => (mood.night ? moonlit(hex) : hex));
  const bare = mood.snow > 0;
  const mid = Math.round(w * 0.56);
  const crown = h * 0.34;
  for (let y = Math.round(crown * 0.6); y < h; y++) {
    const f = (y - crown * 0.6) / (h - crown * 0.6);
    const half = 1.6 + f * f * 2.4 + (f > 0.94 ? 1 : 0);
    const lean = Math.sin(f * 3) * 2.2;
    for (let dx = -Math.round(half); dx <= Math.round(half); dx++)
      box(ctx, mid + lean + dx, y, 1, 1, pick(bark, clamp(0.36 + (dx / half) * 0.42, 0, 1), dx + 5, y));
  }
  const strands = Math.round(w * (mood.crown === "thin" ? 0.8 : 1.15)); // (late in autumn many leaves have gone)
  const strand = (x, y0, len, shade) => {
    let at = x;
    for (let j = 0; j < len; j++) {
      at += Math.sin(j * 0.16 + x) * 0.09;
      if (bare && rnd() < 0.18) continue;
      const tone = mood.willow[clamp(shade + (rnd() < 0.34 ? 1 : 0) - (rnd() < 0.16 ? 1 : 0), 0, 3)];
      box(ctx, at, y0 + j, 1, 1, tone);
      if (!bare && j % 3 === 0 && j < len * 0.92) box(ctx, at + (j % 2 ? 1 : -1), y0 + j + 1, 1, 1, tone);
    }
  };
  const arch = (f) => Math.sqrt(Math.max(0, 1 - ((f - 0.5) / 0.52) ** 2));
  // behind the trunk, the crown, in front of the trunk
  for (let i = 0; i < strands; i++) {
    const f = rnd();
    strand(2 + f * (w - 4), crown * (1.05 - arch(f) * 0.72), h * (0.3 + rnd() * 0.48) * (0.6 + arch(f) * 0.4), 2);
  }
  if (!bare)
    for (const [f, y, r, tones] of [
      [0.2, 0.98, 0.3, 1],
      [0.82, 0.98, 0.3, 1],
      [0.36, 0.62, 0.38, 1],
      [0.68, 0.64, 0.36, 1],
      [0.52, 0.5, 0.42, 0],
      [0.3, 0.86, 0.3, 0],
      [0.62, 0.84, 0.32, 0],
    ])
      ball(ctx, Math.round(w * f), Math.round(crown * y), Math.round(crown * r), mood.willow.slice(tones), -1);
  for (let i = 0; i < strands * 1.3; i++) {
    const f = rnd();
    const lit = f < 0.3 ? 0 : f < 0.62 ? 1 : 2;
    strand(2 + f * (w - 4), crown * (1.02 - arch(f) * 0.62), h * (0.22 + rnd() * 0.46) * (0.55 + arch(f) * 0.45), lit);
  }
  return { canvas, solid: Math.round(crown) };
}

/**
 * Reeds and bulrushes for a corner of the picture, right in front of us.
 * @param {number} side −1 = the left corner, 1 = the right one
 */
export function paintReeds(w, h, mood, side, seed) {
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext("2d");
  const rnd = seeded(seed);
  const cob = ["#b9793f", "#85522a", "#55321b"].map((hex) => (mood.night ? moonlit(hex) : hex));
  const n = Math.round(w * 1.1);
  for (let i = 0; i < n; i++) {
    const f = rnd();
    const x0 = side < 0 ? f * w * 0.7 : w - f * w * 0.7;
    const tall = h * (0.4 + 0.55 * rnd()) * (1 - f * 0.55);
    const lean = (rnd() * 0.5 + 0.08) * -side * (0.3 + f);
    const tone = mood.reed[i % 5 ? (rnd() < 0.5 ? 1 : 2) : 0];
    const at = (j) => x0 + lean * (j / tall) ** 2 * tall * 0.5;
    for (let j = 0; j < tall; j++) {
      const broad = j < tall * 0.55;
      box(ctx, at(j), h - 1 - j, broad ? 2 : 1, 1, broad && j % 4 > 1 ? mood.reed[2] : tone);
    }
    if (i % 4 === 1 && tall > h * 0.45) {
      const x = Math.round(at(tall));
      const y = Math.round(h - tall);
      box(ctx, x - 1, y - 1, 1, 4, cob[0]);
      box(ctx, x, y - 2, 1, 6, cob[1]);
      box(ctx, x + 1, y - 1, 1, 4, cob[2]);
      box(ctx, x, y - 4, 1, 2, tone);
      if (mood.snow) box(ctx, x - 1, y - 3, 3, 1, mood.reed[0]);
    }
  }
  return canvas;
}

/**
 * A hole in the ice: snow around it, the edge of the ice at the far side, dark water.
 * @param {number} rough 0 = sawn, 1 = broken.
 */
function paintHole(w, h, mood, rough = 0) {
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext("2d");
  const [lit, , body, , shade] = mood.ice;
  const water = mix(mood.deep, "#000000", mood.night ? 0.1 : 0.25);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const dx = (x + 0.5) / (w / 2) - 1;
      const dy = (y + 0.5) / (h / 2) - 1;
      const a = Math.atan2(dy, dx);
      const teeth = 0.16 + 0.12 * Math.sin(a * 7) + 0.1 * Math.sin(a * 11 + 2) + 0.06 * Math.sin(a * 17 + 1);
      const r = Math.hypot(dx, dy) * (1 + rough * teeth);
      if (r > 1) continue;
      const wall = r < 0.78 && dy < 0 && Math.hypot(dx, dy + 5 / h) * (1 + rough * 0.16) > 0.78;
      const snow = dy > 0.3 ? body : mood.night ? lit : "#ffffff";
      box(ctx, x, y, 1, 1, r > 0.78 ? snow : wall ? shade : water);
    }
  return canvas;
}

/** How high the planks of the jetty are, seen from above, and the beam in front of them. */
export const PLANKS = 5;
export const BEAM = 3;

/**
 * The jetty: planks, the beam in front, and the piles it stands on. Its planks begin in row 0.
 * @param {number} W
 * @param {number} drop From the edge of the planks down to the water.
 * @param {number[]} piles Where it stands.
 */
export function paintJetty(W, drop, piles, mood) {
  const canvas = makeCanvas(W, PLANKS + drop + 3);
  const ctx = canvas.getContext("2d");
  const rnd = seeded(41);
  const wood = WOOD.map((hex) => (mood.night ? moonlit(hex, 0.7) : hex));
  const rope = ["#e8d9b0", "#a98a5a"].map((hex) => (mood.night ? moonlit(hex) : hex));
  const weed = mood.night ? "#1d4a34" : "#3f7f45";
  // it is dark below; farther out the shade lies on the water only in stripes, because that moves
  const under = PLANKS + BEAM;
  for (let y = under; y < PLANKS + drop + 3; y++) {
    const f = (y - under) / (drop + 3 - BEAM);
    for (let x = 0; x < W; ) {
      const w = f < 0.5 ? W : 3 + Math.floor(rnd() * 9);
      if (f < 0.5 || rnd() > (f - 0.4) * 1.5) box(ctx, x, y, w, 1, `rgb(8 20 30 / ${f < 0.24 ? 0.62 : 0.4})`);
      x += w;
    }
  }
  for (const pile of piles) {
    const x = Math.round(pile) - 2;
    for (let y = PLANKS + 2; y < PLANKS + drop + 2; y++)
      for (let dx = 0; dx < 4; dx++)
        box(ctx, x + dx, y, 1, 1, y > PLANKS + drop - 2 ? mix(wood[dx ? 4 : 3], weed, 0.5) : wood[dx + 1]);
    box(ctx, x - 1, PLANKS + 4, 6, 1, rope[0]);
    box(ctx, x - 1, PLANKS + 5, 6, 1, rope[1]);
  }
  for (let x = 0; x < W; ) {
    const w = 5 + Math.floor(rnd() * 3);
    const tone = rnd() < 0.3 ? 2 : 1;
    for (let y = 0; y < PLANKS; y++) box(ctx, x, y, w, 1, wood[y ? tone : 0]);
    if (rnd() < 0.7) box(ctx, x + 1 + rnd() * (w - 3), 1 + rnd() * 3, 1 + rnd() * 2, 1, wood[tone + 1]); // grain
    // after a shower the sky is mirrored on some of them
    if (mood.air === "rain" && x % 3) box(ctx, x + 1, 1 + (x % 2), w - 2, 1, mix(wood[tone], mood.sky[3], 0.55));
    box(ctx, x, 0, 1, PLANKS, wood[3]);
    box(ctx, x + w - 2, PLANKS - 1, 1, 1, wood[4]); // a nail
    x += w;
  }
  box(ctx, 0, PLANKS, W, 1, wood[0]);
  box(ctx, 0, PLANKS + 1, W, 1, wood[2]);
  box(ctx, 0, PLANKS + 2, W, 1, wood[4]);
  if (mood.snow) {
    const snow = ["#ffffff", "#dbe8f2"].map((hex) => (mood.night ? moonlit(hex, 0.55) : hex));
    for (let x = 0; x < W; x++) {
      const deep = (mood.snow > 1 ? 2 : 0.1) + Math.sin(x * 0.31) + Math.sin(x * 0.13 + 2);
      for (let y = 0; y < PLANKS; y++) if (y < 1 + deep) box(ctx, x, y, 1, 1, snow[y > deep - 0.4 ? 1 : 0]);
      if (Math.sin(x * 0.7) + Math.sin(x * 0.23 + 1) > 0.9) box(ctx, x, PLANKS, 1, 1, snow[1]);
    }
  }
  return canvas;
}

/**
 * The water, with the land above it standing on its head in it.
 * @param {number} pad How much wider it is than the land on both sides, because its rows move.
 */
function paintWater(land, W, depth, pad, mood, noise) {
  const canvas = makeCanvas(W + pad * 2, depth);
  const shore = land.height - 1;
  const mirror = land.getContext("2d").getImageData(0, 0, W, shore + 1).data;
  const shades = ramp(mood.water, 21);
  const bow = mood.bow && rainbowIn(W, shore + 2);
  paintPixels(canvas.getContext("2d"), W + pad * 2, depth, (px, d) => {
    const x = clamp(px - pad, 0, W - 1);
    const f = d / depth;
    // lens-shaped patches, flat like everything that lies on water, and higher the nearer they are
    const patch = fractal(noise, px / 17 + 3, Math.log(1 + f * 5) * 9 + 30, 2) - 0.5;
    const tone = pick(shades, clamp(f ** 0.72 * 0.94 + patch * 0.3 * (0.4 + f), 0, 1), px, d);
    const row = Math.min(shore, Math.round(shore - d * 1.06 - patch * 2));
    if (row < 1) return tone;
    // the land melts away towards us, first in stripes
    const i = (row * W + clamp(x + Math.round(patch * (2 + d * 0.4)), 0, W - 1)) * 4;
    const holds = 1.16 - d / (shore * 0.66) + ((d * 5) % 4) * 0.09 - patch * 0.8;
    const k = (0.74 - (d / shore) * 0.5) * (Math.floor(clamp(holds, 0, 1) * 6 + bayer(px, d)) / 6);
    if (mirror[i + 3] > 200 && k > 0) return over(tone, mirror.subarray(i, i + 3), k);
    const color = bow?.(x, row);
    return color ? over(tone, color, 0.34 * (1 - d / shore)) : tone;
  });
  return canvas;
}

/** Ice over that water: what is mirrored in it gets pale, the wind has left snow on it, there are cracks. */
function freeze(canvas, mood, noise, rnd) {
  const { width: W, height: depth } = canvas;
  const ctx = canvas.getContext("2d");
  const under = ctx.getImageData(0, 0, W, depth).data;
  const tones = ramp(mood.ice, 17);
  const white = mood.night ? mood.ice[0] : "#ffffff";
  const [snow, soft, low] = [white, mood.ice[1], mood.ice[4]].map((hex) => pack(...rgb(hex)));
  paintPixels(ctx, W, depth, (x, y) => {
    const f = y / depth;
    const level = Math.log(1 + f * 5);
    const drift = fractal(noise, x / 21 + 9, level * 13 + 5, 3);
    if (drift > 0.63) return drift > 0.655 && drift < 0.72 ? soft : snow;
    if (drift > 0.615) return low;
    const patch = fractal(noise, x / 13, level * 9 + 40, 2) - 0.5;
    const tone = pick(tones, clamp(f * 0.86 + patch * 0.36, 0, 1), x, y);
    const k = 0.42 * Math.max(0, 1 - y / (depth * 0.5));
    if (!k) return tone;
    const i = (Math.floor(y / 3) * 3 * W + x) * 4; // (blurred: whole patches instead of a mirror)
    return over(tone, under.subarray(i, i + 3), k);
  });
  // cracks run far to the side and only a little towards us
  const dark = mix(mood.ice[4], mood.deep, 0.35);
  const crack = (x, y, dir, len) => {
    for (let i = 0; i < len; i++) {
      x += dir;
      y += (rnd() - 0.42) * 0.9;
      if (y < 2 || y > depth - 1) return;
      box(ctx, x, y, 1, 1, dark);
      box(ctx, x, y - 1, 1, 1, white);
      if (rnd() < 0.035) crack(x, y, -dir, len * 0.4);
    }
  };
  for (let i = 0; i < 6; i++)
    crack(rnd() * W, depth * (0.12 + 0.86 * rnd()), rnd() < 0.5 ? 1 : -1, 14 + rnd() * W * 0.24);
}

/**
 * The whole pond, ready to be drawn.
 * @param {object} size
 * @param {number} size.W
 * @param {number} size.H
 * @param {number} size.shore The row in which the water begins.
 * @param {(v: number) => number} size.snap
 * @param {object} mood See moodOf (days.js).
 */
export function createPond({ W, H, shore, snap }, mood) {
  const PAD = 4;
  const u = Math.min(W, H);
  const depth = H - shore;
  const rnd = seeded(12);
  const noise = valueNoise(seeded(8), 64);
  const { night, ice } = mood;
  const lights = [];

  const r = Math.round((night ? clamp(u * 0.07, 7, 14) : clamp(u * 0.085, 9, 18)) * mood.size);
  const high = shore * mood.at - (night ? 0 : clamp(60 - shore, 0, 9));
  const sun = { x: Math.round(W * 0.2), y: Math.round(Math.max(high, r + 2)), r };
  const { canvas: sky, stars, storm } = paintSky(W, shore + 2, sun, mood);
  const clouds = [
    [0.5, 0.18, 0.26, 0.5],
    [0.82, 0.42, 0.2, 0.8],
    [0.3, 0.36, 0.16, 0.65],
    [0.05, 0.1, 0.22, 0.4],
    [0.62, 0.56, 0.15, 1],
  ]
    .filter(([x]) => x < 0.4 || !(mood.towers || mood.comet)) // (nothing hides what is special about a sky)
    .map(([x, y, w, v]) => ({
      x: x * W,
      y: Math.round(y * shore),
      v,
      picture: paintCloud(Math.round(clamp(w * W, 22, 84)), mood.cloud, rnd),
    }));

  // the land is a picture of its own, because it stands on its head in the water
  const land = makeCanvas(W, shore + 1);
  const lc = land.getContext("2d");
  const hub = paintHills(lc, W, shore, u, mood);
  paintWood(lc, W, shore - 1, u, mood, rnd);
  boathouse(lc, Math.round(W * 0.6), shore, mood, lights);
  if (mood.air === "chaff") paintSheaves(lc, W * 0.24, W * 0.57, shore, mood);
  const flowers = (mood.bloom || []).slice(1).map((hex) => (night ? moonlit(hex, 0.8) : mix(hex, mood.sky[4], 0.16)));
  for (let x = 0; x < W; x++) {
    const h = 1.6 + Math.sin(x * 0.21) * 0.7 + Math.sin(x * 0.057 + 1) * 0.9;
    for (let j = 0; j < h; j++) box(lc, x, shore - j, 1, 1, mood.bank[j < 1 ? 2 : j < h - 1 ? 1 : 0]);
    if (rnd() < 0.3 && Math.sin(x * 0.09 + 2) > -0.2)
      box(lc, x, shore - 2 - rnd() * 3, 1, 4, mood.reed[rnd() < 0.5 ? 1 : 2]);
    if (flowers.length && rnd() < 0.09) box(lc, x, shore - 2 - rnd() * 2, 1 + (x % 2), 1, flowers[x % flowers.length]);
  }
  const water = paintWater(land, W, depth, PAD, mood, noise);
  if (ice) freeze(water, mood, noise, rnd);

  // what glitters on it
  const glints = Array.from({ length: Math.round((W * depth) / 95) }, () => {
    const d = 2 + rnd() ** 1.2 * (depth - 4);
    return {
      x: rnd() * W,
      y: Math.round(shore + d),
      w: ice ? 1 : 2 + (d / depth) * 5 * (0.5 + rnd()),
      phase: rnd() * TAU,
      speed: 0.5 + rnd() * 0.9,
      soft: rnd() < 0.6,
    };
  });
  const sheen = mix(mood.water[1], mood.light, night ? 0.3 : 0.5);

  // the willow stands on the right bank, and its branches touch the water
  const wide = Math.round(clamp(u * 0.5, 40, Math.min(110, W * 0.4)));
  const tall = Math.round(Math.min(shore + u * 0.04, u * 0.72));
  const willow = {
    ...paintWillow(wide, tall, mood),
    x: Math.round(W - wide * 0.62),
    y: Math.round(shore + u * 0.04 - tall),
  };
  const swallows = createSwallows(mood);
  const mist = createMist(mood, W, u, snap);

  /** Light on the water, from y0 to y1 below whatever shines at x: short stripes that never lie quite still. */
  const path = (ctx, x, y0, y1, half, color, t, alpha) => {
    ctx.fillStyle = color;
    const len = Math.max(1, y1 - y0);
    for (let y = Math.round(y0), k = 0; y < y1; y++, k++) {
      const f = (y - y0) / len;
      const beat = Math.sin(y * 1.9 + t * 2.1) + Math.sin(y * 0.7 - t * 1.3);
      if (beat < -0.5) continue;
      const w = half * (0.6 + f * 1.7) * (0.55 + 0.3 * beat);
      ctx.globalAlpha = alpha * (1 - f) ** 0.8;
      const at = x + Math.sin(y * 0.9 + t * 1.7) * (0.6 + f * 2.4);
      ctx.fillRect(Math.round(at - w), y, Math.max(1, Math.round(w * 2)), 1);
      if (k % 3 === 0 && w > 1.5) ctx.fillRect(Math.round(at + w + 2 + beat), y, 2, 1);
    }
    ctx.globalAlpha = 1;
  };

  return {
    path,
    /** Holes in the ice, if there is any: to fish in, and where something big has come through. */
    holes: ice && { sawn: paintHole(25, 11, mood), broken: paintHole(54, 21, mood, 1) },
    /** Sky, land and water, and everything that moves there. */
    draw(ctx, t) {
      ctx.drawImage(sky, 0, 0);
      if (storm) drawStorm(ctx, storm, t);
      drawStars(ctx, stars, t);
      if (mood.comet) drawMeteor(ctx, t, W, shore * 1.4);
      for (const { picture, x, y, v } of clouds) {
        const span = W + picture.width * 2;
        ctx.drawImage(picture, snap(((x + picture.width + t * v) % span) - picture.width), y);
      }
      swallows.draw(ctx, t, W, shore, 0, snap);
      ctx.drawImage(land, 0, 0);
      turnSails(ctx, hub, t, mood);
      mist?.(ctx, t, shore - u * 0.2, 0);
      if (ice) ctx.drawImage(water, -PAD, shore);
      else
        for (let d = 0; d < depth; d++) {
          // every row sways on its own
          const f = d / depth;
          const sway = Math.sin(t * 1.1 + d * 0.83) * (0.35 + f * 0.9) + Math.sin(t * 0.63 - d * 0.31) * f * 1.2;
          ctx.drawImage(water, 0, d, W + PAD * 2, 1, snap(sway) - PAD, shore + d, W + PAD * 2, 1);
        }
      ctx.fillStyle = sheen;
      for (const g of glints) {
        const a = Math.sin(t * g.speed + g.phase);
        if (a < 0) continue;
        const w = Math.max(1, Math.round(g.w * a));
        ctx.globalAlpha = g.soft ? 0.4 : 0.8;
        ctx.fillRect(Math.round(g.x - w / 2 + (ice ? 0 : Math.sin(t * 0.3 + g.phase) * 2)), g.y, w, 1);
      }
      const still = ice ? 1 : t;
      path(ctx, sun.x, shore + 1, H, sun.r * 0.62, mood.light, still, night ? 0.75 : 0.85);
      for (const l of lights)
        path(ctx, l.x + 0.5, shore * 2 - l.y, shore * 2 - l.y + u * 0.12, l.w * 0.6, LAMP[1], still, 0.8);
      mist?.(ctx, t, shore - u * 0.08, 1);
    },
    /** The willow, in the wind. */
    tree(ctx, t) {
      const { canvas, solid, x, y } = willow;
      ctx.drawImage(canvas, 0, 0, canvas.width, solid, x, y, canvas.width, solid);
      for (let j = solid; j < canvas.height; j += 2) {
        const f = (j - solid) / (canvas.height - solid);
        const sway = snap((Math.sin(t * 0.9 - f * 2.2) * 1.6 + Math.sin(t * 0.37) * 1.2) * f * f);
        ctx.drawImage(canvas, 0, j, canvas.width, 2, x + sway, y + j, canvas.width, 2);
      }
    },
  };
}

const rings = [];
/** Rings on the water: pictures of ellipses, for every whole radius. */
export function ringOf(r) {
  const k = clamp(Math.round(r), 1, 60);
  if (rings[k]) return rings[k];
  const high = Math.max(1, Math.round(k * 0.36));
  const canvas = makeCanvas(k * 2 + 1, high * 2 + 1);
  const ctx = canvas.getContext("2d");
  const n = Math.ceil(k * 7);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    // the far side of a ring is lit, the near one is in the shade
    ctx.fillStyle = Math.sin(a) < 0.25 ? "#ffffff" : "rgb(255 255 255 / 0.55)";
    ctx.fillRect(Math.round(k + Math.cos(a) * k), Math.round(high + Math.sin(a) * high), 1, 1);
  }
  return (rings[k] = canvas);
}
