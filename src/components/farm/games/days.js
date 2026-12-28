/* ====================================================================
   THE LIGHT OF A DAY — what the minigames out of doors look like
   --------------------------------------------------------------------
   Framework-free colours for the pond (pond.js) and the way up (heights.js).
   A game is played on the day of its round (seasons.js): among blossoms,
   after a shower, in the mist, in the snow. By day the sun stands low, with
   its light lying on everything; in the dark theme the moon is up.
   ==================================================================== */

import { clamp, pack, rgb } from "../../scene/pixelTools.js";
import { INK } from "../palette.js";
import { SEASONS, seasonAt } from "../seasons.js";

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

/** A colour as paintPixels wants it, with some of another one (`[r, g, b]`) over it. */
export const over = (tone, [r, g, b], k) => {
  const part = (v, bits) => Math.round(((tone >>> bits) & 255) * (1 - k) + v * k);
  return pack(part(r, 0), part(g, 8), part(b, 16));
};

/** The sun and the moon as they mostly are. Everything a day says about them (or about its sky) goes before that. */
const SUN = { disc: ["#fffde8", "#fff0ae", "#ffd873", "#ffb450"], size: 1, at: 0.62 };
const MOON = { disc: ["#fffdf0", "#f6efd6", "#dcd4b8", "#b8b19c"], size: 1, at: 0.4, phase: 1, stars: 1 };

/**
 * The eight days, by the key of the season. All colours run from light to dark, those of a sky from its top down to the
 * horizon.
 * `day`, `night`: `sky`, `cloud` (three tones; the light reaches them from below), `deep` (the water, where nothing is
 *   mirrored in it); `disc` = the sun or the moon, `size`, `at` (1 = on the horizon), `phase` (1 = a full moon, 0 = half
 *   of it); `stars` = how many; `towers` = clouds that stand on the horizon, `[where, how wide]` (parts of the width).
 *   And what there is only once a year: a `bow`, the `milky` way, a `comet`, a `storm` far away.
 * `veil`: high and thin clouds, 0…1. `haze`: how much of the distance is lost in the light.
 * `hills` from far to near, `fields`, `wood` (the trees that are in colour), `trees` (the others), `willow`, `reed`,
 *   `bank` (grass). `crown`: what is on the apple tree. `bloom`: what grows in the yard, and its colours.
 * `snow`: 2 = everything lies under it, 1 = there is only rime. `ice`: the pond is frozen, by day and at night.
 */
const DAYS = {
  blossom: {
    day: {
      sky: ["#4aa3d2", "#84cbdc", "#d3e8d6", "#ffe0bd", "#ffc09c"],
      cloud: ["#fff6ee", "#ffcdbe", "#c3b6cf"],
      deep: "#1d5f7e",
    },
    night: {
      sky: ["#08202e", "#0d3646", "#1d5662", "#588a88", "#dcb69a"],
      cloud: ["#9cc4bd", "#4f8488", "#24505c"],
      deep: "#071c28",
    },
    veil: 0.5,
    hills: ["#9fcfd0", "#a8d27a", "#7fb84f"],
    fields: ["#f2e06a", "#c9e38a", "#8cc45a", "#b98a5a"],
    wood: ["#ffe3ec", "#f5b3c8", "#8fc85c", "#4c8f45"],
    trees: ["#d3ee90", "#9ccf60", "#5fa348", "#3a7a3c"],
    willow: ["#e4f59a", "#b7de63", "#7fb845", "#4a8436"],
    reed: ["#cfe978", "#7fb84a", "#477a34"],
    bank: ["#b6e070", "#7cba45", "#4f8a34"],
    crown: "blossom",
    bloom: ["flower", "#fffaf0", "#ffd34a", "#ff9fc0"],
  },
  sunflower: {
    day: {
      sky: ["#2a86d2", "#4fabe2", "#93d2ec", "#d8efe4", "#fff0c4"],
      cloud: ["#ffffff", "#e3eff5", "#a3c3dc"],
      deep: "#17608a",
      at: 0.42,
      towers: [
        [0.55, 0.34],
        [0.84, 0.24],
      ],
    },
    night: {
      sky: ["#090f2b", "#161f50", "#31337a", "#6b4a86", "#d67b7c"],
      cloud: ["#a07aa8", "#5f4a88", "#362f6c"],
      deep: "#080f2a",
      phase: -0.45,
      stars: 1.6,
      milky: true,
    },
    veil: 0.25,
    hills: ["#86bfc9", "#8cc265", "#5f9f42"],
    fields: ["#f0cf5a", "#a5cf62", "#6cab48", "#c9a7e0"],
    wood: ["#cfe978", "#8cc44c", "#559a3a", "#2f6d35"],
    trees: ["#a9d65a", "#6bad45", "#428337", "#2a5f33"],
    willow: ["#cdea7c", "#8cc44c", "#4f9438", "#2d6630"],
    reed: ["#b9d95c", "#5f9f3c", "#356b2f"],
    bank: ["#a8d85c", "#67a83c", "#3f7a30"],
    crown: "#e8733f",
    bloom: ["flower", "#e8482f", "#fffaf0", "#7f8df0"],
  },
  harvest: {
    day: {
      sky: ["#5580b8", "#8f9dc4", "#dfb2a8", "#ffbb74", "#ff8b47"],
      cloud: ["#ffe6b8", "#ff9f6e", "#a98bb0"],
      deep: "#24506f",
    },
    night: {
      sky: ["#1a0e22", "#381a2f", "#662c38", "#a85238", "#f6a04e"],
      cloud: ["#d98a62", "#8e4a48", "#4e2538"],
      deep: "#150c1e",
      disc: ["#fff3c8", "#ffd98c", "#f2ac55", "#cf7f3e"],
      size: 1.5,
    },
    veil: 0.6,
    hills: ["#a9a4c4", "#d9a85c", "#b9803f"],
    fields: ["#e8b84c", "#c98f50", "#a87245", "#d9c06a"],
    wood: ["#ffd873", "#f7a63c", "#d9702c", "#94402a"],
    trees: ["#f79a4c", "#d9602f", "#a83c2a", "#6e2a28"],
    willow: ["#ffe98a", "#f3c040", "#cf8a2a", "#8f5722"],
    reed: ["#f0cf76", "#c08a3c", "#7f5428"],
    bank: ["#d9c45a", "#a8944a", "#6f6a38"],
    crown: "#e8482f",
    bloom: ["flower", "#f7a63c", "#c9563a"],
  },
  snow: {
    day: {
      sky: ["#6ca9da", "#a2cdea", "#dbe6ee", "#ffe4d6", "#ffbcae"],
      cloud: ["#ffffff", "#ffd3cb", "#b9c3dc"],
      deep: "#2c6788",
    },
    night: {
      sky: ["#06122d", "#0f2a5a", "#265484", "#5a8db2", "#c2d4e2"],
      cloud: ["#a5c4de", "#5f8bb2", "#325f8e"],
      deep: "#071631",
    },
    veil: 0.35,
    hills: ["#b3cbe4", "#e8f0f6", "#cfe0ee"],
    fields: ["#ffffff", "#e3edf5", "#cbdcea", "#d8c9c0"],
    wood: ["#ffffff", "#e0ebf4", "#a9bccb", "#72838f"],
    trees: ["#ffffff", "#c3d6d8", "#5f8a7c", "#2f5f5c"],
    willow: ["#ffffff", "#d2c3b0", "#a58b74", "#75604f"],
    reed: ["#ffffff", "#cba66a", "#8a6a40"],
    bank: ["#ffffff", "#e2edf6", "#b4cbde"],
    snow: 2,
    ice: [
      ["#fbf6f4", "#e2edf5", "#c3dbeb", "#a6c9e0", "#8ab4d2"],
      ["#9dbbd8", "#7398c0", "#5079a8", "#375f90", "#274b7a"],
    ],
  },
  rain: {
    day: {
      sky: ["#7e95aa", "#a5b9c4", "#cad8da", "#eee9d6", "#ffdfb2"],
      cloud: ["#ffffff", "#cbd8e0", "#8598ab"],
      deep: "#2b5a6b",
      disc: ["#ffffff", "#fdfbe8", "#f9efc4", "#f3d9a4"],
      at: 0.48,
      towers: [
        [0.4, 0.3],
        [0.9, 0.36],
      ],
      bow: true,
    },
    night: {
      sky: ["#0e1727", "#1c2b41", "#33475e", "#63788b", "#c0b9a8"],
      cloud: ["#e2ecf6", "#7189a4", "#33465f"],
      deep: "#0a1524",
      stars: 0.35,
      towers: [
        [0.46, 0.34],
        [0.88, 0.36],
      ],
    },
    veil: 0.9,
    hills: ["#a9cdd0", "#93cf7c", "#62ab4c"],
    fields: ["#f0e06a", "#a8da72", "#67b653", "#8f6647"],
    wood: ["#e9f8a8", "#b2e06a", "#66b44c", "#3a8240"],
    trees: ["#c4ee8a", "#7fcc5c", "#3f9e4b", "#25703c"],
    willow: ["#dcf58e", "#a2dc5e", "#5fb045", "#357a37"],
    reed: ["#c4ee72", "#62b04a", "#377a36"],
    bank: ["#a6e46c", "#5cb848", "#36863a"],
    crown: "leaves",
    bloom: ["tulip", "#ef4f4a", "#ffc93c", "#f07fb0", "#fffaf0"],
  },
  wheat: {
    day: {
      sky: ["#2b93b0", "#62b8be", "#b5d2bf", "#ffd0a2", "#ff9f82"],
      cloud: ["#fff4da", "#ffb994", "#c08a9c"],
      deep: "#1c5872",
      size: 1.3,
      towers: [[0.66, 0.36]],
    },
    night: {
      sky: ["#17102f", "#2c1b4b", "#533062", "#935279", "#eb9c8e"],
      cloud: ["#e0a29a", "#8f5a7c", "#4a3563"],
      deep: "#120c26",
      disc: ["#fff8dc", "#ffe4a8", "#e9b673", "#b98a5c"],
      phase: 0.5,
      towers: [[0.62, 0.4]],
      storm: true,
    },
    veil: 0.8,
    hills: ["#cfb0b4", "#e6c865", "#cf9f45"],
    fields: ["#ffdf7a", "#f3c24e", "#dba43c", "#a8bd55"],
    wood: ["#e3e27a", "#b4c850", "#7d9f3c", "#4f7434"],
    trees: ["#c9d35c", "#93b045", "#5f8838", "#3c6230"],
    willow: ["#e6e77c", "#b6cc50", "#7d9f3c", "#4d7232"],
    reed: ["#f0dd7a", "#b9a044", "#74702e"],
    bank: ["#dcd864", "#a5b146", "#6b8436"],
    crown: "#f7cb55",
    bloom: ["flower", "#f2603f", "#7f97ee", "#ffe9a3"],
  },
  mist: {
    day: {
      sky: ["#a79db3", "#c4b4bd", "#dfcac4", "#f2dec8", "#fbe8c6"],
      cloud: ["#fff8ee", "#eed9d4", "#c8b3be"],
      deep: "#5b7480",
      disc: ["#fffdf4", "#fff2dc", "#ffe6c4", "#ffd2a8"],
      at: 0.5,
    },
    night: {
      sky: ["#0d1c26", "#18303a", "#2c4b50", "#54726f", "#a9b295"],
      cloud: ["#a9beb6", "#6c8988", "#3a565c"],
      deep: "#0c1d26",
      disc: ["#fdfbe6", "#eae9cf", "#c6cfb8", "#9fab98"],
      stars: 0.3,
    },
    veil: 0.8,
    haze: 0.74,
    hills: ["#c9bfca", "#c8bf9c", "#a0a077"],
    fields: ["#e2cd94", "#c3bd84", "#a09a68", "#a98a74"],
    wood: ["#f0c987", "#d39a5c", "#a8684a", "#754444"],
    trees: ["#dcd28a", "#ada85c", "#7c7f48", "#54593a"],
    willow: ["#f0dd9a", "#cdb667", "#9c8a49", "#6d6239"],
    reed: ["#e8d6a0", "#ab9460", "#71603f"],
    bank: ["#ccd08c", "#979f62", "#656f48"],
    crown: "thin",
    bloom: ["shroom", "#d9503a", "#c98a4a", "#e2694a"],
  },
  frost: {
    day: {
      sky: ["#7c9fdc", "#aab3e6", "#d6c0e4", "#f8c6d6", "#ffd9c2"],
      cloud: ["#fff6f2", "#ffd0da", "#b8a9d8"],
      deep: "#4a66a0",
      disc: ["#fffef6", "#fff0dc", "#ffd9b4", "#ffbd9a"],
    },
    night: {
      sky: ["#0a1242", "#15266c", "#2a4c9e", "#7683ca", "#eabbd0"],
      cloud: ["#b4c6f4", "#6c87cc", "#35509a"],
      deep: "#0a1444",
      disc: ["#ffffff", "#eaf1ff", "#c4d3f4", "#93a8da"],
      phase: -0.45,
      stars: 2,
      comet: true,
    },
    veil: 0.8,
    hills: ["#c3c4e6", "#eef0fa", "#d6dcf0"],
    fields: ["#ffffff", "#ecebf8", "#d3d7ee", "#e6cfd6"],
    wood: ["#ffffff", "#e6e6f6", "#b4bade", "#7f86b4"],
    trees: ["#ffffff", "#d3dcf0", "#8fa0cc", "#5a6a9c"],
    willow: ["#ffffff", "#dfdcf2", "#b0aed4", "#7c7aa8"],
    reed: ["#ffffff", "#d8c3b4", "#95817f"],
    bank: ["#ffffff", "#e8eaf8", "#bec6e6"],
    snow: 1,
    ice: [
      ["#fdf4f8", "#e6e6f7", "#c4cdee", "#a2b4e2", "#8098d2"],
      ["#a6bdf0", "#7b97dc", "#5674c2", "#3c58a6", "#2a418a"],
    ],
  },
};

/**
 * What it looks like out there after a round.
 * @param {number} round 1-based; if nobody knows it (0), it is summer.
 * @param {boolean} night
 */
export function moodOf(round, night) {
  const season = round > 0 ? seasonAt(round - 1) : SEASONS[1];
  const { day, night: late, haze = 0.44, ice, snow = 0, ...land } = DAYS[season.key];
  const hour = night ? { ...MOON, ...late } : { ...SUN, ...day };
  const { sky, deep } = hour;
  const glow = sky[4];
  // by day everything swims in the light of the horizon, the more the farther away it is; at night it sinks into the blue
  const veil = mix(glow, sky[1], 0.5);
  const tone = (far) => (hex) =>
    night ? mix(moonlit(hex), sky[2], 0.04 + far * (haze + 0.06)) : mix(mix(hex, glow, 0.1), veil, far * haze);
  return {
    ...season,
    ...land,
    ...hour,
    night,
    snow,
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
    ice: ice?.[night ? 1 : 0],
    light: night ? "#f2f6ff" : "#fff6d2",
    lit: night ? mix("#cfe0f4", sky[2], 0.3) : mix("#fffaf0", glow, 0.22),
    ink: night ? INK.night : INK.day,
  };
}
