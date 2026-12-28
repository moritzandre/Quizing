/* ====================================================================
   RIDE LOOKS — what a year in the country is made of
   --------------------------------------------------------------------
   Framework-free data. The colours of every season the hay ride goes
   through, as they are on a bright day, and what its night does to them.
   Tones run from light to dark, skies from the top down to the horizon.
   `early` is the station: the snow has only just melted there.
   ==================================================================== */

import { inks, nightOf } from "./rideBrush.js";

/** In the order in which they lie along the road. */
const LOOKS = {
  early: {
    meadow: ["#e6ebaa", "#c8d67e", "#a3c260", "#7da04f", "#5b7e44", "#425f39"],
    road: ["#e2c7a0", "#c5a178", "#a27d58", "#7c5c43", "#5a4233"],
    flowers: [
      ["#c9a2f5", "#ffd34a", 1],
      ["#ffffff", "#ffd34a", 0.8],
      ["#ffe26a", "#e59a2c", 0.6],
    ],
    night: { moon: ["#071c25", "#1f5a62", "#bfeade"], own: 0.5, dim: 0.74 },
  },
  spring: {
    meadow: ["#e4f692", "#bae667", "#8acc51", "#5ea846", "#3f8640", "#2c673a"],
    road: ["#f2d9aa", "#d9b47e", "#b88c5e", "#906948", "#684a35"],
    flowers: [
      ["#ffffff", "#ffd84a", 1],
      ["#fff06a", "#f3b52c", 0.9],
      ["#ffc2dc", "#ff8fb8", 0.6],
    ],
    night: { moon: ["#071e26", "#1f5d61", "#c4efe2"], own: 0.5, dim: 0.76 },
  },
  summer: {
    meadow: ["#d6ed72", "#9ed44f", "#6bb640", "#449339", "#2c733a", "#205735"],
    road: ["#fae4b4", "#e4bf84", "#c49863", "#9b714b", "#6f5039"],
    flowers: [
      ["#ff5d43", "#8c2320", 1],
      ["#ffffff", "#ffcf3a", 0.7],
      ["#6f8dff", "#3a4db8", 0.7],
    ],
    night: { moon: ["#0a1033", "#26427f", "#bccdff"], own: 0.48, dim: 0.8 },
  },
  autumn: {
    meadow: ["#f1df88", "#d7c75c", "#aeab4b", "#848c43", "#626f3d", "#485236"],
    road: ["#efcf9a", "#d1a56f", "#ac7e54", "#835d40", "#5e4231"],
    flowers: [
      ["#e79ad0", "#9c4f92", 0.4],
      ["#ffb046", "#d86a2c", 1],
    ],
    night: { moon: ["#190e1f", "#5b3344", "#ffc586"], own: 0.54, dim: 0.82 },
  },
  winter: {
    meadow: ["#ffffff", "#f5f9fd", "#e4eef7", "#cbdcec", "#abc3dc", "#89a6c7"],
    road: ["#f6f3f0", "#e3dedb", "#c7c0c2", "#a39da8", "#7f7b8f"],
    flowers: [],
    night: { moon: ["#071631", "#2a5687", "#dcedff"], own: 0.36, dim: 0.82 },
  },
};

export const LOOK_NAMES = Object.keys(LOOKS);

/** The same looks with ImageData integers, and with `dark(c, lit)` = the night's version of a colour. */
export const PAINTS = Object.fromEntries(
  Object.entries(LOOKS).map(([name, look]) => [
    name,
    {
      meadow: inks(look.meadow),
      road: inks(look.road),
      flowers: look.flowers.map(([petal, eye, many]) => ({ petal: inks([petal])[0], eye: inks([eye])[0], many })),
      dark: nightOf(look.night),
    },
  ]),
);

/* ---- everything behind the road ---- */

/**
 * The sun and the moon as they stand in the sky over the farm (farmLooks.js, `blossom`): where (shares of the screen),
 * how big (shares of its shorter side), and their tones. Here they stand in the same place all year, and at the end the
 * giant one of the jump shrinks until it looks like that one.
 */
export const DISC = {
  x: 0.17,
  y: 0.2,
  day: { r: 0.058, tones: ["#fffff4", "#fff7cf", "#ffe99a"] },
  night: { r: 0.058, tones: ["#fdfff2", "#e9f5dc", "#bfd9c0"] },
};

/**
 * What is far away in every season. `disc` = the sun or the moon: `r` as a share of the screen's shorter side, as well
 * as `reach` = how far the light around it goes, if it doesn't fill half of the sky.
 * `night.far` and `night.middle` = what the night does to the hills and to the middle ground. `jump` is the sky behind
 * the hilltop, with nothing on the ground.
 */
export const BACKDROPS = {
  spring: {
    haze: "#d3edf2",
    rock: ["#c3d9e8", "#a3c1da", "#86a9ca", "#6b91b7"],
    snow: ["#ffffff", "#edf5fa", "#c9dded", "#a9c6de"],
    snowline: 0.5,
    woods: [
      ["#d6ef88", "#a2d565", "#6fb256", "#478a4b"],
      ["#fff0f5", "#fbc6d8", "#e397b8", "#ac719c"],
      ["#b9e07c", "#83c060", "#579c55", "#3a7549"],
      ["#8fbf9c", "#5f997f", "#3f7569", "#2a5653"],
    ],
    fields: ["tulips", "grass", "fresh", "rape", "grass", "plough"],
    day: {
      sky: ["#4cafeb", "#72c3f1", "#9dd8f5", "#c7ebf6", "#e7f7ee", "#fbf8df"],
      disc: { ...DISC.day, glow: "#fffae2", power: 0.85, reach: 0.34 },
      clouds: ["#ffffff", "#fdfdfb", "#e8f3f9", "#cbe2f0", "#abcde4"],
    },
    night: {
      sky: ["#03131d", "#072735", "#0e3c49", "#1a565e", "#317477", "#59988d"],
      disc: { ...DISC.night, glow: "#a9e6d0", power: 0.68, reach: 0.25 },
      // no brighter than this: the quiz's title stands before them, in white
      clouds: ["#5f9691", "#437a7b", "#2f656c", "#215660", "#184a56"],
      stars: 1.1,
      far: { moon: ["#10303a", "#21555e", "#669f9f"], own: 0.15, dim: 0.72 },
      middle: { moon: ["#0a252d", "#1d5a60", "#a4d8ce"], own: 0.38, dim: 0.74 },
    },
  },
  summer: {
    haze: "#bfe2f0",
    rock: ["#a9c9df", "#88adce", "#6c94bd", "#557ca9"],
    snow: ["#ffffff", "#e4f0f8", "#bed6ea", "#9dbfdd"],
    snowline: 0.2,
    woods: [
      ["#c9ea70", "#8ecb52", "#56a146", "#33773e"],
      ["#aad95e", "#69b147", "#418c42", "#276a3e"],
      ["#8fc06f", "#5b9a5a", "#397450", "#255545"],
    ],
    fields: ["wheat", "sunflowers", "grass", "wheat", "poppies", "lavender"],
    day: {
      sky: ["#1c7cd4", "#3897e5", "#60b3f0", "#90cef5", "#c0e6f7", "#e4f5ee"],
      disc: { r: 0.06, tones: ["#ffffff", "#fffce0", "#fff0a4"], glow: "#fffbe0", power: 0.85 },
      clouds: ["#ffffff", "#fffdf8", "#ecf3fb", "#cfdff3", "#adc7e8", "#8aaeda"],
    },
    night: {
      sky: ["#050724", "#0a103a", "#141e5c", "#22367a", "#385398", "#5c7ab6"],
      disc: { r: 0.046, tones: ["#fffef2", "#f4f0d8", "#dad4b6"], glow: "#8fa4ea", power: 0.26, thin: true },
      clouds: ["#8c9edb", "#5f72b9", "#415399", "#2b3d7c", "#1d2c62", "#16224f"],
      stars: 1.9,
      milky: true,
      far: { moon: ["#141f52", "#2b447f", "#7089cb"], own: 0.13, dim: 0.84 },
      middle: { moon: ["#0d173e", "#263f7c", "#98aee8"], own: 0.36, dim: 0.8 },
    },
  },
  autumn: {
    haze: "#f6d8a6",
    rock: ["#e2bd9d", "#c79a88", "#a87c7c", "#876270"],
    snow: ["#fff6e4", "#f6dfc6", "#dcb8a6", "#b99395"],
    snowline: 0.34,
    woods: [
      ["#ffe27a", "#f9b545", "#dd8133", "#a3562f"],
      ["#ffb765", "#ee7a3a", "#c04b31", "#833331"],
      ["#f58a5c", "#d14a38", "#9a2f35", "#672534"],
      ["#e6da68", "#b7ab44", "#82803a", "#575e33"],
    ],
    fields: ["stubble", "vines", "plough", "stubble", "vines", "grass"],
    day: {
      sky: ["#4f9cc6", "#86bdcb", "#cfdcc0", "#f8dea0", "#ffc878", "#ffad62"],
      disc: { r: 0.066, tones: ["#fffef2", "#fff2bc", "#ffdc80"], glow: "#fff2bc", power: 0.9 },
      clouds: ["#fff7dc", "#ffe4ae", "#ffc988", "#ef9f74", "#c97f7c", "#9f6c82"],
    },
    night: {
      sky: ["#100a1f", "#221332", "#411f42", "#6d3345", "#a65143", "#dd864a"],
      disc: {
        r: 0.125,
        tones: ["#ffecb4", "#ffcb6a", "#f89e40", "#dd7632"],
        glow: "#ff9d4a",
        power: 0.6,
      },
      clouds: ["#ffb76c", "#cb7c52", "#8d4d4d", "#5c3348", "#39233b", "#2a1a31"],
      stars: 0.7,
      far: { moon: ["#381c35", "#6f3f4a", "#c98566"], own: 0.17, dim: 0.84 },
      middle: { moon: ["#221229", "#5f3445", "#e6a474"], own: 0.42, dim: 0.82 },
    },
  },
  winter: {
    haze: "#d5e3ef",
    rock: ["#d3e2ee", "#b3cade", "#94b1cd", "#7797ba"],
    snow: ["#ffffff", "#f1f7fc", "#d2e2f0", "#aac4de"],
    snowline: 1,
    woods: [
      ["#ffffff", "#bdd3de", "#6f97a4", "#3c6a78"],
      ["#f5fafd", "#a9c5d2", "#5b8896", "#30596a"],
      ["#fbf9f8", "#c8bfc6", "#8d7f8b", "#5f5364"],
    ],
    fields: ["snow", "snow", "furrows", "snow", "snow", "furrows"],
    day: {
      sky: ["#82b4dc", "#a5cae5", "#c9deeb", "#e6ece9", "#f9f0de", "#ffeace"],
      disc: { r: 0.052, tones: ["#ffffff", "#fffaea", "#ffefcc"], glow: "#fffaec", power: 0.7 },
      clouds: ["#ffffff", "#fcfaf4", "#eef2f3", "#dae5ed", "#c1d3e3"],
    },
    night: {
      sky: ["#030a1c", "#071736", "#0f2d53", "#1c4974", "#386e9a", "#689bbb"],
      disc: { r: 0.06, tones: ["#ffffff", "#f0f5f8", "#d0dde6"], glow: "#94c2ea", power: 0.42 },
      clouds: ["#82a8cb", "#547ea8", "#365e89", "#22446d", "#173155"],
      stars: 1.9,
      far: { moon: ["#102c50", "#2b5a8a", "#8bb4da"], own: 0.16, dim: 0.86 },
      middle: { moon: ["#0c2342", "#2a5583", "#b6d2ec"], own: 0.3, dim: 0.82 },
    },
  },
  jump: {
    day: {
      sky: ["#2d74b4", "#58a1c9", "#9ccdc6", "#f3e0a4", "#ffc873", "#ffa65c", "#f98556"],
      glow: "#fff0b0",
      clouds: ["#fffbe6", "#ffe9b8", "#ffcf90", "#f9ab7c", "#d98a84", "#ab7391"],
    },
    night: {
      sky: ["#030719", "#071233", "#0f2350", "#1d3d74", "#345f96", "#5d8cb6", "#8fb6cc"],
      glow: "#a9cdf0",
      clouds: ["#dcebf8", "#a5c4de", "#6d94b9", "#456c95", "#2b4c74", "#1b3458"],
      stars: 1.6,
    },
  },
};
