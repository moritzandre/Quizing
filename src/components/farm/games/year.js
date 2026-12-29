/* ====================================================================
   THE YEAR — the day on which a game is played, and its light
   --------------------------------------------------------------------
   Framework-free. Every round is another day of the farm's year (see
   seasons.js), and the game after it is played on that very day: among
   blossoms, in the mist, in the snow. In the dark theme that day is over: the
   moon has risen, and whoever stays outside needs a lantern.
   ==================================================================== */

import { dice } from "../../scene/journey.js";
import {
  box,
  clamp,
  makeCanvas,
  pack,
  paintPixels,
  pick,
  ramp,
  rgb,
  seeded,
  valueNoise,
} from "../../scene/pixelTools.js";
import { oneCloud } from "../../scene/sky.js";
import { SEASONS, seasonAt } from "../seasons.js";

/** One colour pulled towards another. */
export const mix = (hex, other, f) =>
  `#${rgb(hex)
    .map((v, i) => Math.round(v + (rgb(other)[i] - v) * f))
    .map((v) => v.toString(16).padStart(2, "0"))
    .join("")}`;

const PINK = ["#ffffff", "#ffe3ed", "#f9bcd2", "#dd8dae", "#a86183"];
const FRESH = ["#eaf5a2", "#bbe267", "#82c24a", "#4f963c", "#2f6a34"];
const GREEN = ["#d6ec7c", "#98d150", "#5fae40", "#388034", "#21582c"];
const YELLOW = ["#fff0a8", "#fbd05c", "#e8a338", "#b8752a", "#74471f"];
const ORANGE = ["#ffd38a", "#f8a44a", "#e07430", "#ad4b28", "#6f2f22"];
const RED = ["#f8a98a", "#e2694a", "#bf4334", "#8c2d2b", "#571d22"];
const RIME = ["#ffffff", "#f1f7fb", "#d2e3f0", "#a3bdd6", "#7793b5"];

/**
 * By the key of a season, each from light to dark: the sky from above to below, by day and in the evening; what that
 * evening pulls all colours towards (`dusk`), and the season those of the mud (`soil`, and how strongly); hills, grass,
 * and the trees, which take turns; and what comes out of the grass (see `sprout`).
 */
const LOOKS = {
  blossom: {
    sky: ["#5bb2ea", "#8fd0f3", "#c2e8f6", "#e8f5ec", "#fdf1dc"],
    eve: ["#0c2836", "#154a54", "#2f7672", "#8fae95", "#f6c4a2"],
    dusk: "#1b4454",
    hills: ["#c3e2a8", "#a4d08c", "#86bb74"],
    grass: ["#e2f38e", "#b2dd62", "#7fc24a", "#4f9a3e", "#2e6b34"],
    trees: [PINK, FRESH, PINK],
    grows: ["flower #ffffff", "flower #f9a9c6", "flower #ffffff", "flower #ffe14d"],
  },
  sunflower: {
    sky: ["#3f97e2", "#75bff0", "#aedff6", "#e2f3f0", "#fdf0cf"],
    eve: ["#0f1444", "#252c74", "#484fa2", "#a5769f", "#ffb06c"],
    dusk: "#2c2c6a",
    hills: ["#a9cfa0", "#8dbd86", "#74aa6d"],
    grass: ["#d2ea78", "#92d04e", "#59a83e", "#347a32", "#1f5429"],
    trees: [GREEN],
    grows: ["flower #fffaf0", "flower #ffd84d", "flower #fffaf0", "flower #f26d4f"],
  },
  harvest: {
    sky: ["#8dbdc6", "#b9d0b6", "#e8d99a", "#f9cd7a", "#ffb563"],
    eve: ["#241124", "#50202e", "#8c3c2a", "#d36e32", "#ffb250"],
    dusk: "#4c2232",
    soil: ["#a8602c", 0.14],
    hills: ["#e6c384", "#d09d62", "#b07c50"],
    grass: ["#efe08a", "#cdc058", "#9fa045", "#727a37", "#4b552c"],
    trees: [ORANGE, YELLOW, RED],
    grows: ["leaf #f8a44a", "leaf #e2694a", "shroom #c98a4a", "leaf #fbd05c"],
  },
  snow: {
    sky: ["#8fbcde", "#b2d3e9", "#d5e7f2", "#edf3f2", "#fcf4e4"],
    eve: ["#0a2344", "#1a4472", "#3a6da0", "#8fb0ce", "#e4e4ea"],
    dusk: "#22426f",
    soil: ["#93828a", 0.24],
    hills: ["#f3f8fb", "#dde9f2", "#c3d5e4"],
    grass: ["#ffffff", "#f0f6fb", "#d6e4f0", "#adc5dc", "#7f9cbd"],
    trees: [["#ffffff", "#eaf2f8", "#b4cad9", "#7f9db0", "#54707f"], RIME],
    grows: ["stalk #c9a06a", "stalk #b08a5c"],
  },
  rain: {
    sky: ["#8797a6", "#a6b5bf", "#c5d0d5", "#dfe5e2", "#f3efe0"],
    eve: ["#1a2531", "#31404f", "#536373", "#8b969f", "#d6cbba"],
    dusk: "#2b3a4c",
    soil: ["#3f3230", 0.24],
    hills: ["#a8cfa4", "#8abb8c", "#6fa678"],
    grass: ["#cdf088", "#92da5a", "#58b548", "#339040", "#1f6338"],
    trees: [FRESH, GREEN],
    grows: ["tulip #ef4f4a", "tulip #ffc93c", "flower #ffffff", "tulip #f07fb0"],
  },
  wheat: {
    sky: ["#4fa9bd", "#8ac6be", "#d3d8b2", "#fbd198", "#ffb884"],
    eve: ["#1a1138", "#442058", "#823f72", "#d06a72", "#ffb077"],
    dusk: "#472353",
    hills: ["#f5d983", "#dfb95e", "#c39746"],
    grass: ["#f3e888", "#cfd65a", "#9dba4a", "#6d9540", "#466c37"],
    trees: [["#eaee84", "#bcd454", "#82b144", "#558e3c", "#366637"]],
    grows: ["ear #ffe08a", "ear #f2bd4a", "flower #f2603f", "ear #e6a63a", "flower #7f97ee"],
  },
  mist: {
    sky: ["#aeb1ba", "#c6c2c4", "#dbcfc8", "#eedccc", "#f8e9d8"],
    eve: ["#122a2f", "#2c4b49", "#4f6f67", "#94a58e", "#e0d4b0"],
    dusk: "#2a4644",
    soil: ["#7b7168", 0.18],
    hills: ["#cfd0ba", "#b7bda4", "#a0aa92"],
    grass: ["#dde2a4", "#b5c382", "#8fa368", "#6a8254", "#4b6347"],
    trees: [YELLOW, ["#e0dc8a", "#b9b85a", "#8f9445", "#666f37", "#424a29"], ORANGE],
    grows: ["shroom #d9503a", "leaf #dea05e", "shroom #c98a4a", "shroom #e2694a"],
  },
  frost: {
    sky: ["#84a4dc", "#adb6e6", "#d6c3e4", "#f5c8d8", "#ffdccf"],
    eve: ["#0a1348", "#1d3184", "#435ab6", "#9a97d2", "#f4c2d6"],
    dusk: "#24347e",
    soil: ["#b0a0b0", 0.26],
    hills: ["#e2ecf0", "#c9dbe2", "#adc6d0"],
    grass: ["#fbfffc", "#e0f0ea", "#bbdad1", "#8fbab3", "#5f8d8b"],
    trees: [RIME, ["#ffffff", "#f3eef6", "#d6cfe2", "#a9a2c0", "#7b7898"]],
    grows: ["flower #ffffff", "stalk #d8cdb8", "flower #f3cfe2"],
  },
};

/**
 * The day on which the game after a round is played. All colours are as they look in its light, from light to dark
 * where there are several.
 * @param {number} round 1-based; if nobody knows it (0), it is summer.
 * @param {boolean} night In the evening instead.
 * @returns {object} The season (see seasons.js), and with it: `sky` from above to below, `sun` (or the moon), `cloud`,
 *   `hills`, `grass`, `trees` (several of them, which take turns), `water` (or ice), `lamp` (what a lantern looks like;
 *   null by day), `grows` (for `sprout`), `soil`. `dim(hex)` = what a colour becomes in this light, `far(hex)` = and in
 *   the distance. `snowy` = there is snow on everything, `cold` = one can see everybody's breath.
 */
export function dayOf(round, night) {
  const season = round > 0 ? seasonAt(round - 1) : SEASONS[1];
  const { sky: noon, eve, dusk, hills, grass, trees, ...look } = LOOKS[season.key];
  const sky = night ? eve : noon;
  const cold = season.time === "winter";
  const dim = night ? (hex) => mix(hex, dusk, 0.3) : (hex) => hex;
  const shadow = night ? sky[1] : mix(sky[0], "#8f9fb4", 0.5);
  const mirror = [mix(sky[4], "#ffffff", 0.4), mix(sky[2], sky[3], 0.3), mix(sky[1], sky[2], 0.4), sky[0]];
  return {
    ...season,
    ...look,
    ...{ night, sky, dim, cold, snowy: season.key === "snow" },
    far: (hex) => mix(hex, sky[night ? 1 : 3], night ? 0.52 : 0.34),
    sun: night ? [mix("#fffdf0", sky[4], 0.15), mix("#f1ead0", sky[4], 0.45)] : ["#fffdf0", "#fff1b8"],
    cloud: [0, 0.14, 0.32, 0.52, 0.7].map((f) => mix(night ? sky[3] : "#ffffff", shadow, f)),
    hills: hills.map((hex) => (night ? mix(hex, sky[1], 0.7) : hex)),
    grass: grass.map((hex) => (night ? mix(hex, dusk, 0.42) : hex)),
    trees: trees.map((tones) => tones.map(dim)),
    water: cold
      ? ["#ffffff", "#e2f1f8", "#c0dcec", "#93bcd8"].map(dim)
      : ["#f4fbfd", "#a3d6ec", "#6cb0d6", "#44809f"].map((hex, i) => mix(dim(hex), mirror[i], night ? 0.7 : 0.3)),
    lamp: night ? ["#fff3c4", "#ffcf6b", "#ff9d3c"] : null,
  };
}

/** Where clouds are, and how wide: `[x, y, w]`, the first two as parts of the sky. */
const CLOUDS = [[0.34, 0.02, 34], [0.62, 0.16, 26], [0.86, 0, 40]]; // prettier-ignore

/** The sky, `h` high, with a few clouds; the sun (or the moon) stands in the upper left. */
export function paintSky(W, h, P, clouds = CLOUDS) {
  const canvas = makeCanvas(W, h);
  const ctx = canvas.getContext("2d");
  const sky = ramp(P.sky, 13);
  const disc = ramp(P.sun, 3);
  const sun = { x: Math.round(W * 0.16), y: Math.round(h * 0.34), r: Math.max(4, Math.round(h * 0.13)) };
  paintPixels(ctx, W, h, (x, y) => {
    const d = Math.hypot(x - sun.x, y - sun.y);
    if (d <= sun.r) return pick(disc, d / sun.r, x, y);
    return pick(sky, y / h + Math.max(0, 1 - (d - sun.r) / (h * 0.8)) ** 2 * 0.3, x, y);
  });
  const rnd = seeded(23);
  if (P.night) for (let k = 0; k < W / 8; k++) box(ctx, rnd() * W, rnd() * h * 0.6, 1, 1, P.sun[k % 2]);
  else if (P.air === "rain") paintRainbow(ctx, Math.round(W * 0.72), Math.round(h * 1.25), h * 1.12);
  for (const [f, y, w] of clouds)
    ctx.drawImage(oneCloud(w, P.cloud, rnd), Math.round(W * f - w / 2), Math.round(h * y));
  return canvas;
}

/** A rainbow around x/y, as wide as it is while it still rains here. */
function paintRainbow(ctx, x, y, r) {
  ctx.globalAlpha = 0.42;
  ["#f2705e", "#f8a44a", "#ffe14d", "#82c24a", "#5bb2ea", "#8f7fd6"].forEach((color, k) => {
    const q = r - k * 1.3;
    for (let d = -Math.floor(q); d <= q; d++) {
      const high = Math.sqrt(q * q - d * d);
      const inner = Math.sqrt(Math.max(0, (q - 1.3) ** 2 - d * d));
      box(ctx, x + d, y - high, 1, Math.max(1, high - inner), color);
    }
  });
  ctx.globalAlpha = 1;
}

/** What comes out of the grass, around its foot: `[x, y, w, h, tone]`; tone 0 is its own colour, 1 its green. */
const SPROUTS = {
  flower: [[-1, -2, 3, 1, 0], [0, -3, 1, 3, 0], [0, -2, 1, 1, "#e59a1f"]],
  tulip: [[0, -3, 1, 4, 1], [-1, -1, 1, 1, 1], [-1, -6, 1, 3, 0], [1, -6, 1, 3, 0], [0, -5, 1, 2, 0]],
  ear: [
    ...[[0, -3, 1, 4, "#9a7230"], [0, -9, 1, 6, 0], [-1, -8, 1, 4, 0], [1, -7, 1, 4, 0], [1, -6, 1, 1, "#b9862c"]],
    ...[[4, -2, 1, 3, "#9a7230"], [4, -7, 1, 5, 0], [3, -6, 1, 3, 0], [5, -5, 1, 3, 0], [5, -4, 1, 1, "#b9862c"]],
  ],
  shroom: [[0, -2, 1, 3, "#fff0d8"], [-2, -3, 5, 1, 0], [-1, -4, 3, 1, 0], [-1, -4, 1, 1, "#fff6ea"]],
  leaf: [[0, -1, 3, 1, 0], [1, -2, 2, 1, 0], [-1, 0, 1, 1, "#8a4a24"]],
  stalk: [[0, -5, 1, 6, 0], [-1, -6, 1, 1, 0], [2, -3, 1, 4, "#a07c58"], [3, -4, 1, 1, "#a07c58"], [-2, -2, 1, 3, 0]],
}; // prettier-ignore

/**
 * Something that comes out of the grass, or lies in it, with its foot at x/y.
 * @param {object} P The day (see dayOf).
 * @param {number} k Which of the things that grow on that day.
 */
export function sprout(ctx, x, y, P, k) {
  const [kind, color] = P.grows[k % P.grows.length].split(" ");
  for (const [dx, dy, w, h, tone] of SPROUTS[kind])
    box(ctx, x + dx, y + dy, w, h, P.dim(tone === 0 ? color : tone === 1 ? "#4a8f38" : tone));
}

/**
 * In winter there is snow on everything in a picture that looks up (`deep` pixels of it, and a little shade below), or
 * at least rime. On all other days it stays as it is.
 */
export function snowOn(picture, P, deep = 1) {
  if (!P.cold) return picture;
  const { width: w, height: h } = picture;
  /** Everything that has nothing on top of it, down to so many rows, in one colour. */
  const cap = (rows, color) => {
    const canvas = makeCanvas(w, h);
    const ctx = canvas.getContext("2d");
    box(ctx, 0, 0, w, h, color);
    ctx.globalCompositeOperation = "destination-in";
    ctx.drawImage(picture, 0, 0);
    ctx.globalCompositeOperation = "destination-out";
    ctx.drawImage(picture, 0, rows);
    return canvas;
  };
  const [thin, thick] = P.snowy ? [deep, deep + 1] : [0, 1];
  const snow = P.night ? "#dbe6f4" : "#ffffff"; // (it shines in the moonlight)
  const [shade, white, more] = [cap(thick, P.dim("#bcd3e8")), thin && cap(thin, snow), cap(thick, snow)];
  const ctx = picture.getContext("2d");
  ctx.drawImage(shade, 0, 0);
  if (thin) ctx.drawImage(white, 0, 0);
  for (let x = 1; x < w; x += 5) ctx.drawImage(more, x, 0, 2, h, x, 0, 2, h); // (it isn't as even as that)
  return picture;
}

/**
 * How things drift through the air: how many (on 100 × 100 pixels), how fast they fall and are blown to the right, how
 * far they sway, and what they look like. `turns` = they tumble, `blinks` = they catch the light now and then, `lies` =
 * they can be seen on the ground as well.
 */
const AIR = {
  petals: { n: 6, fall: 9, wind: 9, sway: 6, turns: true, lies: true, shapes: [[2, 1], [1, 2]], colors: ["#ffe3ec", "#ffffff", "#f6b6cd"] },
  pollen: { n: 4, fall: -3, wind: 4, sway: 7, shapes: [[1, 1]], colors: ["#fff6c4", "#ffffff"] },
  leaves: { n: 5, fall: 15, wind: 14, sway: 9, turns: true, lies: true, shapes: [[3, 2], [2, 2], [3, 1], [1, 2]], colors: ["#f5a04a", "#dc7030", "#fbd05c", "#bf4334"] },
  snow: { n: 22, fall: 15, wind: -4, sway: 4, shapes: [[1, 1], [2, 2], [1, 1]], colors: ["#ffffff"] },
  rain: { n: 16, fall: 190, wind: -38, sway: 0, shapes: [[1, 5], [1, 3]], colors: ["#eef8fc", "#c3e0ee"] },
  chaff: { n: 7, fall: 3, wind: 20, sway: 6, turns: true, lies: true, shapes: [[2, 1], [1, 1]], colors: ["#fff0b8", "#f7cb55"] },
  mist: { n: 0 },
  glitter: { n: 9, fall: 6, wind: 3, sway: 3, blinks: true, shapes: [[1, 1]], colors: ["#ffffff", "#e4f6ff"] },
}; // prettier-ignore

/** What has come down already: `n` pieces of it, between the rows `from` and `to`. */
export function strew(ctx, w, from, to, n, P, rnd) {
  const { lies, shapes, colors } = AIR[P.air];
  for (let k = 0; lies && k < n; k++)
    box(
      ctx,
      rnd() * (w - 3),
      from + rnd() * (to - from),
      ...shapes[k % shapes.length],
      P.dim(colors[k % colors.length]),
    );
}

const wrap = (v, long) => ((v % long) + long) % long;

/**
 * What is in the air on a day. Nobody keeps book on it: where every flake is follows from the time.
 * @param {object} P The day (see dayOf).
 * @param {{W: number, H: number, snap: (v: number) => number}} place
 * @returns {(ctx: object, t: number, shift?: number) => void} Draw it; `shift` = how far the camera has come.
 */
export function createAir(P, { W, H, snap }) {
  const { n, fall, wind, sway, turns, blinks, shapes, colors } = AIR[P.air];
  const tones = colors?.map(P.dim);
  const count = clamp(Math.round((n * W * H) / 10000), 0, 60);
  const [wide, high] = [W + 16, H + 14];
  const banks = P.air === "mist" ? [paintMist(256, 22, P, 3), paintMist(256, 34, P, 8)] : [];
  return (ctx, t, shift = 0) => {
    banks.forEach((bank, k) => {
      const y = Math.round(k ? H * 0.52 : H * 0.12);
      for (let x = -wrap(shift * (0.4 + k * 0.4) - t * (5 - k * 9), 256); x < W; x += 256)
        ctx.drawImage(bank, snap(x), y);
    });
    for (let k = 0; k < count; k++) {
      if (blinks && Math.sin(t * 2.6 + k * 2.3) < 0.55) continue;
      const near = 0.6 + dice(k, 3) * 0.6;
      const swing = Math.sin(t * (0.8 + dice(k, 4)) + k) * sway;
      const x = wrap(dice(k, 1) * wide + (wind * t - shift * 0.6) * near + swing, wide) - 8;
      const y = wrap(dice(k, 2) * high + fall * near * t, high) - 7;
      const [w, h] = shapes[(k + (turns ? Math.floor(t * 3.5 + k * 0.7) : 0)) % shapes.length];
      ctx.fillStyle = tones[k % tones.length];
      ctx.fillRect(snap(x), snap(y), w, h);
    }
  };
}

/** A bank of mist, `w` wide, that goes on at its other side. */
function paintMist(w, h, P, seed) {
  const canvas = makeCanvas(w, h);
  const noise = valueNoise(seeded(seed), 8);
  const [r, g, b] = rgb(P.dim("#fbf3ee"));
  const veil = [0, 34, 62, 88].map((a) => (a ? pack(r, g, b, a) : 0)); // (nobody may get lost in it)
  paintPixels(canvas.getContext("2d"), w, h, (x, y) => {
    const edge = Math.sin(((y + 0.5) / h) * Math.PI);
    const v = edge * (0.35 + noise((x / w) * 8, y / 9) * 0.9) + (noise((x / w) * 64, y / 3) - 0.5) * 0.25;
    return veil[clamp(Math.floor(v * 3.6 + ((x + y) % 2) * 0.4), 0, 3)];
  });
  return canvas;
}
