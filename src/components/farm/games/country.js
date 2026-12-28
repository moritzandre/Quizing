/* ====================================================================
   THE COUNTRY AROUND — sky, mountains and fields behind the minigames
   --------------------------------------------------------------------
   Framework-free. What the pond (pond.js) and the way up (heights.js) have
   in common: the sky of a day (days.js) with everything that stands in it,
   and what is far away. Nearly all of it is painted once and then only
   moved. Light comes from the left. Lengths are art pixels, times are
   seconds.
   ==================================================================== */

import { bayer } from "../../pixelArt.js";
import { dice } from "../../scene/journey.js";
import {
  TAU,
  ball,
  box,
  clamp,
  fractal,
  makeCanvas,
  paintPixels,
  pick,
  ramp,
  rasterise,
  rgb,
  seeded,
  stamp,
  valueNoise,
} from "../../scene/pixelTools.js";
import { oneCloud } from "../../scene/sky.js";
import { LAMP } from "../palette.js";
import { mix, moonlit, over } from "./days.js";

/* ---- the sky ---- */

/** The sun, or the moon with its craters, of which there isn't always everything to be seen. */
export function paintDisc(ctx, { x, y, r }, { disc, night, phase }) {
  if (!night) return ball(ctx, x, y, r, disc, -1);
  const picture = makeCanvas(r * 2 + 3, r * 2 + 3);
  const g = picture.getContext("2d");
  const mid = r + 1;
  ball(g, mid, mid, r, disc, -1);
  for (const [dx, dy, size] of [
    [-0.3, -0.25, 0.24],
    [0.32, 0.2, 0.3],
    [-0.25, 0.42, 0.16],
    [0.3, -0.42, 0.14],
  ])
    ball(
      g,
      Math.round(mid + dx * r),
      Math.round(mid + dy * r),
      Math.max(1, Math.round(r * size)),
      [disc[2], mix(disc[1], disc[2], 0.6)],
      1,
    );
  // the sun has set on the left: from there it is still lit
  for (let dy = -mid; dy <= mid; dy++) {
    const edge = Math.round(phase * Math.sqrt(Math.max(0, r * r + r * 0.7 - dy * dy)));
    g.clearRect(mid + edge + 1, mid + dy, r * 2, 1);
  }
  ctx.drawImage(picture, x - mid, y - mid);
}

/** The Milky Way across a sky, W × H: how bright it is at a place. */
export function milkAt(noise, W, H, x, y) {
  const across = (x / W) * 0.62 + (y / H) * 0.9 - 0.62 + (fractal(noise, x / 26, y / 26, 3) - 0.5) * 0.5;
  return Math.max(0, 1 - Math.abs(across) * 3.6) * fractal(noise, x / 9 + 30, y / 9, 3) * 0.44;
}

const BOW = ["#f4796a", "#f9ad5c", "#ffe37a", "#93d06c", "#6dbbe6", "#9a8fd8"].map(rgb);
/** A rainbow in a sky, W × h, down to the horizon: the colour it has at a place, if it has any there. */
export function rainbowIn(W, h) {
  const r = Math.max(W * 0.36, Math.min(W * 0.5, h * 0.9));
  const middle = Math.max(h * 1.04, h * 0.1 + r);
  const band = Math.max(1, r / 46);
  return (x, y) => BOW[Math.floor((r - Math.hypot(x - W * 0.56, y - middle)) / band)];
}

/** A comet with its tail, which points away from the sun. */
function paintComet(ctx, x, y, len) {
  for (let i = len; i >= 0; i -= 0.5) {
    const f = i / len;
    const wide = 0.5 + f * 2.5;
    for (let j = -wide; j <= wide; j++) {
      const [px, py] = [Math.round(x + i * 0.86), Math.round(y - i * 0.5 + j)];
      const core = Math.abs(j) < 1 && f < 0.6;
      if (bayer(px, py) > f * 0.9 - (core ? 0.4 : 0)) box(ctx, px, py, 1, 1, f < 0.25 ? "#ffffff" : "#bcd0fb");
    }
  }
  box(ctx, x - 2, y, 5, 1, "#ffffff");
  box(ctx, x, y - 2, 1, 5, "#ffffff");
  box(ctx, x - 1, y - 1, 3, 3, "#ffffff");
}

/** A cloud as high as a mountain, which stands on the horizon; `tones` as the others have them. */
function paintTower(w, [lit, body, shade], seed) {
  const tones = [lit, mix(lit, body, 0.5), body, mix(body, shade, 0.5), shade];
  const rnd = seeded(seed);
  const canvas = makeCanvas(w, w * 0.58);
  const ctx = canvas.getContext("2d");
  // one on top of the other, from the highest to the one that stands on the ground
  for (const [size, x, y] of [
    [0.45, 0.2, 0],
    [0.72, 0.18, 0.03],
    [1, 0, 0.11],
  ])
    ctx.drawImage(oneCloud(Math.round(w * size), tones, rnd), Math.round(w * x), Math.round(w * y));
  return canvas;
}

/**
 * A sky down to the horizon in row `h`, brighter around the sun or the moon in it.
 * @param {number} W
 * @param {number} h
 * @param {{x: number, y: number, r: number}} sun
 * @param {object} mood See moodOf (days.js).
 * @returns {{canvas: HTMLCanvasElement, stars: object[], storm: ?object}} With stars for drawStars (sky.js), and a
 *   storm for drawStorm.
 */
export function paintSky(W, h, sun, mood) {
  const { night } = mood;
  const rnd = seeded(12);
  const noise = valueNoise(seeded(4), 64);
  const canvas = makeCanvas(W, h);
  const ctx = canvas.getContext("2d");
  const tones = ramp(mood.sky, 17);
  const bow = mood.bow && rainbowIn(W, h);
  paintPixels(ctx, W, h, (x, y) => {
    const far = Math.hypot((x - sun.x) / 1.7, y - sun.y) / (sun.r * 5);
    const halo = Math.max(0, 1 - far) ** 1.6 * (night ? 0.2 : 0.3);
    const thin = Math.max(0, fractal(noise, x / 58 + y / 26, y / 6, 3) - 0.47) * mood.veil * (night ? 0.7 : 1);
    const milk = mood.milky ? milkAt(noise, W, h, x, y) : 0;
    const tone = pick(tones, clamp((y / h) ** 1.2 * 0.96 + halo + thin + milk, 0, 1), x, y);
    const color = bow?.(x, y);
    return color ? over(tone, color, 0.46) : tone;
  });
  const stars = [];
  if (night)
    for (let i = 0; i < ((W * h) / 170) * mood.stars; i++) {
      const y = Math.floor(rnd() ** 1.4 * h * 0.72);
      const x = Math.floor(rnd() * W);
      if (Math.hypot(x - sun.x, y - sun.y) < sun.r + 4) continue;
      const color = rnd() < 0.3 ? "#ffe9c0" : "#ffffff";
      stars.push({ x, y, phase: rnd() * 6, speed: 0.5 + rnd() * 1.4, color, big: rnd() < 0.08 });
    }
  paintDisc(ctx, sun, mood);
  if (mood.comet) paintComet(ctx, Math.round(W * 0.55), sun.y, clamp(W * 0.15, 20, 44));

  let storm = null;
  for (const [i, [at, wide]] of (mood.towers || []).entries()) {
    const w = Math.round(clamp(wide * W, 30, h * 1.5));
    const far = mood.cloud.map((hex) => mix(hex, mood.sky[3], 0.22));
    const picture = paintTower(w, far, 31 + i * 5);
    const [x, y] = [Math.round(at * W - w / 2), Math.round(h * 0.97 - picture.height)];
    ctx.drawImage(picture, x, y);
    if (mood.storm) storm = { x, y, picture: paintTower(w, ["#fffaf4", "#ffdfe0", "#c99acb"], 31 + i * 5) };
  }
  return { canvas, stars, storm };
}

const LULL = 3.4; // seconds from one lightning to the next
/** Lightning, too far away to be heard: the cloud lights up from inside, two or three times in a row. */
export function drawStorm(ctx, { picture, x, y }, t) {
  const k = Math.floor(t / LULL);
  const f = t - k * LULL - dice(k, 3) * 1.6;
  const flash = f < 0 ? 0 : f < 0.09 ? 0.8 : f < 0.16 ? 0.15 : f < 0.24 ? 0.55 : f < 0.4 ? 0.1 : 1 - (f - 0.4) / 0.34;
  if (flash <= 0) return;
  ctx.globalAlpha = Math.min(1, flash);
  ctx.drawImage(picture, x, y);
  ctx.globalAlpha = 1;
}

const WISH = 3.7; // seconds from one falling star to the next
/** A falling star, now and then, in the upper part of a picture. */
export function drawMeteor(ctx, t, W, H) {
  const f = (t % WISH) / 0.7;
  if (f > 1) return;
  const k = Math.floor(t / WISH);
  const [x, y] = [W * (0.4 + dice(k, 2) * 0.6) - f * 50, H * dice(k, 5) * 0.3 + f * 20];
  ctx.fillStyle = "#ffffff";
  for (let i = 0; i < 12; i++) {
    ctx.globalAlpha = (1 - i / 12) * Math.sin(f * Math.PI);
    ctx.fillRect(Math.round(x + i * 1.5), Math.round(y - i * 0.6), 1, 1);
  }
  ctx.globalAlpha = 1;
}

/** A long flat cloud, the way they lie in the sky of an evening: the sun reaches it from below. */
export function paintCloud(w, [lit, body, shade], rnd) {
  const h = Math.max(5, Math.round(w * 0.2));
  const layers = Array.from({ length: 7 }, (_, i) => {
    const f = (i + rnd() * 0.7) / 7;
    const swell = Math.sin(f * Math.PI);
    return {
      x: w * (0.12 + f * 0.76),
      y: h * (0.78 - swell * 0.4 * rnd()),
      rx: w * (0.1 + swell * 0.12),
      ry: h * (0.16 + swell * 0.2),
    };
  });
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext("2d");
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const inside = layers.some((l) => ((x + 0.5 - l.x) / l.rx) ** 2 + ((y + 0.5 - l.y) / l.ry) ** 2 < 1);
      if (inside) box(ctx, x, y, 1, 1, pick([shade, body, lit], clamp((y / h) * 1.25 - (x / w) * 0.24, 0, 1), x, y));
    }
  return canvas;
}

// prettier-ignore
const SWALLOW = [
  ["K   K", " KKK ", "  K  "],
  ["     ", "KKKKK", "  K  "],
];

/** Swallows, each on a loop of its own. In winter they are away, and at night they sleep. */
export function createSwallows(mood) {
  const pictures = SWALLOW.map((rows) => rasterise(rows, { K: mix(mood.ink, mood.sky[1], 0.25) }));
  return {
    /** Between the rows 0 and h, moved by dy. */
    draw(ctx, t, W, h, dy, snap) {
      if (mood.night || mood.snow) return;
      for (let i = 0; i < 4; i++) {
        const a = t * (0.5 + i * 0.07) + i * 2.4;
        const x = W * (0.5 + 0.42 * Math.sin(a) * Math.cos(a * 0.31 + i));
        const y = h * (0.34 + 0.2 * Math.sin(a * 1.7 + i) + i * 0.05) + dy;
        ctx.drawImage(pictures[Math.sin(t * 9 + i * 2) > 0.2 ? 0 : 1], snap(x), snap(y));
      }
    },
  };
}

/* ---- the land ---- */

/** A line of hills: waves `[height, how many, where they begin]` on top of each other. */
const skyline = (W, base, waves) =>
  Array.from(
    { length: W },
    (_, x) => base - waves.reduce((sum, [a, f, p]) => sum + a * (0.5 + 0.5 * Math.sin((x / W) * f + p)), 0),
  );

/** Everything below a skyline: a crest, and below it `colorAt(x, y, depth)`. */
function raise(ctx, W, base, top, crest, colorAt) {
  for (let x = 0; x < W; x++) {
    const y0 = Math.round(top[x]);
    for (let y = y0; y < base; y++) box(ctx, x, y, 1, 1, y === y0 ? crest : colorAt(x, y, y - y0));
  }
}

/** A windmill far away on its hill. */
function mill(ctx, x, y, mood) {
  const w = (hex) => mix(mood.night ? moonlit(hex, 0.85) : hex, mood.sky[mood.night ? 2 : 4], 0.22);
  for (let j = 0; j < 12; j++) {
    const half = Math.round(1.5 + j * 0.17);
    for (let dx = -half; dx <= half; dx++)
      box(ctx, x + dx, y - 12 + j, 1, 1, w(dx < 0 ? "#fff3dc" : dx > 1 ? "#b59a84" : "#e2cdb2"));
  }
  box(ctx, x - 1, y - 14, 3, 1, w("#c9573a"));
  box(ctx, x - 2, y - 13, 5, 1, w("#8a3a2a"));
  box(ctx, x, y - 2, 1, 2, w("#6a4a34"));
  if (mood.night) box(ctx, x, y - 6, 1, 1, LAMP[2]);
}

/**
 * Two ranges of mountains, and in front of them a hill with fields on it and a windmill.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} W
 * @param {number} base The row they stand on.
 * @param {number} u How big everything is.
 * @param {object} mood See moodOf (days.js).
 * @returns {{x: number, y: number}} Where the sails of the windmill belong (turnSails).
 */
export function paintHills(ctx, W, base, u, mood) {
  const { night, lit, sky } = mood;
  const [far, middle, near] = mood.hills;
  const mist = sky[night ? 2 : 4];
  const paler = night ? mix(far, sky[2], 0.4) : mix(far, sky[3], 0.45);
  const back = skyline(W, base - u * 0.1, [
    [u * 0.11, 6, 1.9],
    [u * 0.05, 15, 0.4],
    [u * 0.018, 47, 1],
  ]);
  const backTones = [paler, mix(paler, mist, 0.3)];
  raise(ctx, W, base, back, mix(paler, lit, 0.4), (x, y, d) => pick(backTones, d / (u * 0.16), x, y));
  const peaks = skyline(W, base - u * 0.06, [
    [u * 0.09, 7, 0.4],
    [u * 0.04, 19, 2],
    [u * 0.016, 53, 1],
  ]);
  const peakTones = [far, mix(far, mist, 0.4)];
  raise(ctx, W, base, peaks, mix(far, lit, 0.42), (x, y, d) => pick(peakTones, d / (u * 0.14), x, y));
  const hill = skyline(W, base - u * 0.035, [
    [u * 0.075, 5, 3.6],
    [u * 0.02, 13, 0.5],
  ]);
  const furrows = mood.fields.map((hex) => mix(hex, near, 0.35));
  raise(ctx, W, base, hill, mix(middle, lit, 0.45), (x, y, d) => {
    const strip = Math.floor((x + d * 1.6 + Math.sin(d * 0.5) * 3) / (u * 0.13));
    const lane = Math.floor((d + Math.sin(x * 0.05) * 2) / (u * 0.045));
    const plot = (strip * 7 + lane * 3) % 6;
    if (plot > 3) return pick([middle, near], 0.3 + d / (u * 0.2), x, y);
    return ((x + d * 2) % 3 === 0 ? furrows : mood.fields)[plot];
  });
  const x = Math.round(W * 0.43);
  mill(ctx, x, Math.round(hill[x]) + 1, mood);
  return { x, y: Math.round(hill[x]) - 12 };
}

/** The sails of the windmill, which turn. */
export function turnSails(ctx, hub, t, mood) {
  const color = mood.night ? mix(moonlit("#fff3dc"), mood.sky[2], 0.2) : "#fff8e8";
  for (let k = 0; k < 4; k++) {
    const a = t * 0.8 + (k * TAU) / 4;
    for (let r = 1; r < 8; r++) {
      box(ctx, hub.x + Math.cos(a) * r, hub.y + Math.sin(a) * r, 1, 1, color);
      if (r > 2 && r % 2) box(ctx, hub.x + Math.cos(a + 0.26) * r, hub.y + Math.sin(a + 0.26) * r, 1, 1, color);
    }
  }
}

/**
 * A wood along a line: round trees, close together at the sides and few in the middle.
 * @param {number} u How big everything is.
 */
export function paintWood(ctx, W, base, u, mood, rnd) {
  const trunk = mix(mood.trees[3], mood.ink, 0.5);
  for (let x = -2; x < W + 4; x += 2 + rnd() * 3) {
    const edge = Math.abs((x / W) * 2 - 1);
    if (rnd() > 0.26 + edge * 0.9) continue;
    const r = Math.max(2, Math.round(u * (0.018 + rnd() * 0.028 + edge * 0.016)));
    box(ctx, x, base - r, 1, r + 1, trunk);
    ball(ctx, Math.round(x), Math.round(base - r * 1.5), r, rnd() < 0.42 ? mood.wood : mood.trees, -1);
  }
}

// prettier-ignore
const SHEAVES = [
  // near and far away
  [
    " Y Y Y ",
    "YLYLYLY",
    " YLYYY ",
    "  LYy  ",
    "  OOo  ",
    " YLYyY ",
    " YLYyy ",
    "YLYYyyy",
  ],
  [
    "YLY",
    " O ",
    "LYy",
    "LYy",
  ],
];

/** When the wheat has been cut, there are sheaves of it in a row from x0 to x1, standing on row `base`. */
export function paintSheaves(ctx, x0, x1, base, mood, far = false) {
  const rows = SHEAVES[far ? 1 : 0];
  const tint = (hex) => (mood.night ? moonlit(hex, 0.8) : mix(hex, mood.sky[4], 0.12));
  const tones = { L: tint("#ffeaa0"), Y: tint("#f0bd4a"), y: tint("#bf7f2c"), O: tint("#a8622a"), o: tint("#7a441f") };
  for (let x = x0, k = 0; x < x1; x += rows[0].length * 1.7, k++)
    stamp(ctx, rows, Math.round(x), Math.round(base - rows.length + (k % 2)), tones);
}
