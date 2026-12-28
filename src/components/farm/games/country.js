/* ====================================================================
   THE COUNTRY AROUND — sky, mountains and fields behind the minigames
   --------------------------------------------------------------------
   Framework-free. What the pond (pond.js) and the way up (heights.js) have
   in common: the colours of an evening in every season, by day (the sun is
   about to set) and at night (the moon is up), and what is far away.
   Everything is painted once and then only moved. Light comes from the left.
   Lengths are art pixels, times are seconds.
   ==================================================================== */

import {
  TAU,
  ball,
  box,
  clamp,
  makeCanvas,
  paintPixels,
  pick,
  ramp,
  rasterise,
  rgb,
  seeded,
} from "../../scene/pixelTools.js";
import { INK, LAMP } from "../palette.js";

const hexOf = (v) =>
  `#${v
    .map((c) =>
      Math.round(clamp(c, 0, 255))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;

/** One colour, pulled towards another. */
export const mix = (a, b, f) => {
  const other = rgb(b);
  return hexOf(rgb(a).map((v, i) => v + (other[i] - v) * f));
};

/** A colour in moonlight: darker and bluer, but still itself. */
export const moonlit = (hex, f = 1) =>
  hexOf(rgb(hex).map((v, i) => v * (1 - f * [0.5, 0.4, 0.2][i]) + f * [4, 10, 20][i]));

/** What the hour and the season make of the sky: from the top down to the horizon, clouds, deep water. */
const HOURS = {
  day: {
    spring: {
      sky: ["#4aa3d2", "#84cbdc", "#d3e8d6", "#ffe0bd", "#ffc09c"],
      cloud: ["#fff6ee", "#ffcdbe", "#c3b6cf"],
      deep: "#1d5f7e",
    },
    summer: {
      sky: ["#2f8fc6", "#5fbfd6", "#bfe3c6", "#ffe3a0", "#ffb25e"],
      cloud: ["#fff6d8", "#ffc98c", "#b7b3c4"],
      deep: "#17607e",
    },
    autumn: {
      sky: ["#5580b8", "#8f9dc4", "#dfb2a8", "#ffbb74", "#ff8b47"],
      cloud: ["#ffe6b8", "#ff9f6e", "#a98bb0"],
      deep: "#24506f",
    },
    winter: {
      sky: ["#6ca9da", "#a2cdea", "#dbe6ee", "#ffe4d6", "#ffbcae"],
      cloud: ["#ffffff", "#ffd3cb", "#b9c3dc"],
      deep: "#2c6788",
    },
  },
  night: {
    spring: {
      sky: ["#07152c", "#0d2747", "#1a4567", "#3f6b88", "#9d9aa4"],
      cloud: ["#6e8fae", "#3f6386", "#23456a"],
      deep: "#061527",
    },
    summer: {
      sky: ["#090f2b", "#161f50", "#31337a", "#6b4a86", "#d67b7c"],
      cloud: ["#a07aa8", "#5f4a88", "#362f6c"],
      deep: "#080f2a",
    },
    autumn: {
      sky: ["#110c2a", "#271945", "#512b56", "#9c4851", "#f08c4c"],
      cloud: ["#c06a62", "#7d3f5c", "#472750"],
      deep: "#0f0c28",
    },
    winter: {
      sky: ["#06122d", "#0f2a5a", "#265484", "#5a8db2", "#c2d4e2"],
      cloud: ["#a5c4de", "#5f8bb2", "#325f8e"],
      deep: "#071631",
    },
  },
};

/** The land, by season: hills from far to near, fields, woods, a willow, reeds, grass. Light → dark. */
const LAND = {
  spring: {
    hills: ["#9fcfd0", "#a8d27a", "#7fb84f"],
    fields: ["#f2e06a", "#c9e38a", "#8cc45a", "#b98a5a"],
    wood: ["#ffe3ec", "#f5b3c8", "#8fc85c", "#4c8f45"],
    trees: ["#d3ee90", "#9ccf60", "#5fa348", "#3a7a3c"],
    willow: ["#e4f59a", "#b7de63", "#7fb845", "#4a8436"],
    reed: ["#cfe978", "#7fb84a", "#477a34"],
    bank: ["#b6e070", "#7cba45", "#4f8a34"],
  },
  summer: {
    hills: ["#86bfc9", "#8cc265", "#5f9f42"],
    fields: ["#f0cf5a", "#a5cf62", "#6cab48", "#c9a7e0"],
    wood: ["#cfe978", "#8cc44c", "#559a3a", "#2f6d35"],
    trees: ["#a9d65a", "#6bad45", "#428337", "#2a5f33"],
    willow: ["#cdea7c", "#8cc44c", "#4f9438", "#2d6630"],
    reed: ["#b9d95c", "#5f9f3c", "#356b2f"],
    bank: ["#a8d85c", "#67a83c", "#3f7a30"],
  },
  autumn: {
    hills: ["#a9a4c4", "#d9a85c", "#b9803f"],
    fields: ["#e8b84c", "#c98f50", "#a87245", "#d9c06a"],
    wood: ["#ffd873", "#f7a63c", "#d9702c", "#94402a"],
    trees: ["#f79a4c", "#d9602f", "#a83c2a", "#6e2a28"],
    willow: ["#ffe98a", "#f3c040", "#cf8a2a", "#8f5722"],
    reed: ["#f0cf76", "#c08a3c", "#7f5428"],
    bank: ["#d9c45a", "#a8944a", "#6f6a38"],
  },
  winter: {
    hills: ["#b3cbe4", "#e8f0f6", "#cfe0ee"],
    fields: ["#ffffff", "#e3edf5", "#cbdcea", "#d8c9c0"],
    wood: ["#ffffff", "#e0ebf4", "#a9bccb", "#72838f"],
    trees: ["#ffffff", "#c3d6d8", "#5f8a7c", "#2f5f5c"],
    willow: ["#ffffff", "#d2c3b0", "#a58b74", "#75604f"],
    reed: ["#ffffff", "#cba66a", "#8a6a40"],
    bank: ["#ffffff", "#e2edf6", "#b4cbde"],
  },
};

const ICE = {
  day: ["#fbf6f4", "#e2edf5", "#c3dbeb", "#a6c9e0", "#8ab4d2"],
  night: ["#9dbbd8", "#7398c0", "#5079a8", "#375f90", "#274b7a"],
};

/**
 * What it looks like out there.
 * @param {"spring"|"summer"|"autumn"|"winter"} time
 * @param {boolean} night
 */
export function moodOf(time, night) {
  const hour = night ? "night" : "day";
  const { sky, cloud, deep } = HOURS[hour][time];
  const land = LAND[time];
  const glow = sky[4];
  // by day everything swims in the light of the horizon, the more the farther away it is; at night it sinks into the blue
  const haze = mix(glow, sky[1], 0.5);
  const tone = (far) => (hex) =>
    night ? mix(moonlit(hex), sky[2], 0.04 + far * 0.5) : mix(mix(hex, glow, 0.1), haze, far * 0.44);
  return {
    time,
    night,
    sky,
    cloud,
    hills: land.hills.map((hex, i) => tone([1, 0.6, 0.3][i])(hex)),
    fields: land.fields.map(tone(0.55)),
    wood: land.wood.map(tone(0.22)),
    trees: land.trees.map(tone(0.22)),
    bank: land.bank.map(tone(0.08)),
    willow: land.willow.map(tone(0)),
    reed: land.reed.map((hex) => (night ? moonlit(hex) : hex)),
    // water mirrors the sky, and lets you look into it the nearer it is to you
    water: [
      mix(glow, deep, 0.2),
      mix(sky[3], deep, 0.36),
      mix(sky[2], deep, 0.52),
      mix(sky[1], deep, 0.62),
      mix(sky[1], deep, 0.86),
    ],
    ice: time === "winter" && ICE[hour],
    deep,
    light: night ? "#f2f6ff" : "#fff6d2",
    lit: night ? mix("#cfe0f4", sky[2], 0.3) : mix("#fffaf0", glow, 0.22),
    disc: night ? ["#fffdf0", "#f6efd6", "#dcd4b8", "#b8b19c"] : ["#fffde8", "#fff0ae", "#ffd873", "#ffb450"],
    ink: night ? INK.night : INK.day,
  };
}

/** The sun, or the moon with its craters. */
export function paintDisc(ctx, { x, y, r }, mood) {
  ball(ctx, x, y, r, mood.disc, -1);
  if (!mood.night) return;
  for (const [dx, dy, size] of [
    [-0.3, -0.25, 0.24],
    [0.32, 0.2, 0.3],
    [-0.25, 0.42, 0.16],
    [0.3, -0.42, 0.14],
  ])
    ball(
      ctx,
      Math.round(x + dx * r),
      Math.round(y + dy * r),
      Math.max(1, Math.round(r * size)),
      ["#d3cbae", "#e2dabf"],
      1,
    );
}

/**
 * A sky down to the horizon in row `h`, brighter around the sun or the moon in it, and stars for drawStars (sky.js).
 * @param {number} W
 * @param {number} h
 * @param {{x: number, y: number, r: number}} sun
 * @param {object} mood See moodOf.
 */
export function paintSky(W, h, sun, mood) {
  const { night } = mood;
  const rnd = seeded(12);
  const canvas = makeCanvas(W, h);
  const ctx = canvas.getContext("2d");
  const tones = ramp(mood.sky, 17);
  paintPixels(ctx, W, h, (x, y) => {
    const far = Math.hypot((x - sun.x) / 1.7, y - sun.y) / (sun.r * 5);
    const halo = Math.max(0, 1 - far) ** 1.6 * (night ? 0.2 : 0.3);
    return pick(tones, clamp((y / h) ** 1.2 * 0.96 + halo, 0, 1), x, y);
  });
  const stars = [];
  if (night)
    for (let i = 0; i < (W * h) / 170; i++) {
      const y = Math.floor(rnd() ** 1.4 * h * 0.72);
      const x = Math.floor(rnd() * W);
      if (Math.hypot(x - sun.x, y - sun.y) < sun.r + 4) continue;
      const color = rnd() < 0.3 ? "#ffe9c0" : "#ffffff";
      stars.push({ x, y, phase: rnd() * 6, speed: 0.5 + rnd() * 1.4, color, big: rnd() < 0.08 });
    }
  paintDisc(ctx, sun, mood);
  return { canvas, stars };
}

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
 * @param {object} mood See moodOf.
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
      if (mood.night || mood.time === "winter") return;
      for (let i = 0; i < 4; i++) {
        const a = t * (0.5 + i * 0.07) + i * 2.4;
        const x = W * (0.5 + 0.42 * Math.sin(a) * Math.cos(a * 0.31 + i));
        const y = h * (0.34 + 0.2 * Math.sin(a * 1.7 + i) + i * 0.05) + dy;
        ctx.drawImage(pictures[Math.sin(t * 9 + i * 2) > 0.2 ? 0 : 1], snap(x), snap(y));
      }
    },
  };
}
