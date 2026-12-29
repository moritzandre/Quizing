/* ====================================================================
   FARM LOOKS — the light and the colours of the eight seasons
   --------------------------------------------------------------------
   Framework-free data for the valley (farmPainter.js), keyed like the
   calendar in seasons.js. What a season changes: the sky and what stands in
   it, the clouds, the haze over the hills, the colour of the light, and the
   tones of whatever grows. Materials are described in farmBrush.js: six
   tones each, from light to dark.
   ==================================================================== */

/**
 * @typedef {object} Look
 * @property {string[]} sky From the zenith down to the horizon.
 * @property {object} disc Sun or moon: where (parts of a wide screen), its radius (parts of the shorter side),
 *   `tones` from its bright to its darker side; the light around it: its colour (`halo`), how far it reaches (parts of
 *   the shorter side) and its `power`.
 * @property {object[]} [veils] High, thin clouds: colour, how much of it, how long and how flat, from where to where.
 * @property {object} [clouds] Those that drift: tones from the lit side to the foot, `dim` = how much of their light they
 *   lose, shapes [width, height in art pixels, kind (farmClouds.js), its seed, if it isn't to be left to chance what it
 *   looks like], `at` = [shape, its middle, its foot (parts of the screen), how fast it is compared with the others],
 *   `speed`.
 * @property {string} haze What the distance is veiled in.
 * @property {string[]} [mist] Banks of mist lie in the valley: their tones, from the lit edge down.
 * @property {string} [glint] The light on the water. @property {string} [birds] Birds against the sky.
 * @property {number} [fireflies] How many of them there are at night. @property {string[]} [smoke] Other tones for smoke.
 * @property {{alp: number, back: number, hills: number, floor?: number, near?: number}} air How much of it lies on
 *   each layer; `floor` = more of it down in the valley.
 * @property {object} [light] By day: its colour on what is lit (tint, bright), and in the shade (shade, dim).
 * @property {object} [dark] By night: the colour everything is dipped in, how much of it, how dim it gets.
 * @property {Record<string, string[]>} [paint] Materials with other tones than usual.
 * @property {Record<string, string[]>} [paintNight] What these look like by night, where they shouldn't just get darker.
 */

/** Fields, woods and roofs under snow. */
const SNOWY = {
  field1: ["#ffffff", "#f2f8fd", "#dfebf6", "#c8dbec", "#aec8df", "#8fafcd"],
  field2: ["#fbfdff", "#e9f2fa", "#d3e3f1", "#bbd2e6", "#a1bfd9", "#83a5c5"],
  field3: ["#ffffff", "#f7f4ee", "#e6e6e8", "#cdd6e2", "#b0c3d8", "#90abc6"],
  field4: ["#f4f7fa", "#dfe7ee", "#c6d3df", "#a9bccd", "#8ea5ba", "#718aa3"],
  field5: ["#f7fbfe", "#e2edf6", "#c9dbea", "#adc6dc", "#90aecb", "#7394b5"],
  forest: ["#e9f2f8", "#a9c4cb", "#6f979c", "#4d7a7e", "#386167", "#294a54"],
  forest2: ["#f1f4f8", "#cbd0da", "#a39fae", "#7f7a8d", "#625e73", "#474459"],
  roof: ["#ffffff", "#eef5fb", "#d3e3f1", "#a9744f", "#7a4a3a", "#54332c"],
};

const LOOKS = {
  /* ---- 0: spring, everything is in bloom ---- */
  blossom: {
    paint: {
      alp: ["#ffffff", "#dcecf3", "#bcd9e8", "#a2c8de", "#8bb7d3", "#76a5c6"],
      leaf: ["#fffafa", "#ffe1ea", "#fdbdd0", "#f093b3", "#cb6a93", "#8a3f69"],
      bloom: ["#e6f59a", "#b7de63", "#86c04a", "#5a9a3e", "#3b7335", "#245026"],
      forest2: ["#fff1f5", "#ffd3e0", "#f7abc3", "#dc83a4", "#ad6088", "#75406a"],
    },
    day: {
      sky: ["#58b4e6", "#7fcaee", "#a8def1", "#cdeef0", "#eef7e2", "#fdf6d8"],
      disc: {
        x: 0.17,
        y: 0.2,
        r: 0.058,
        tones: ["#fffff4", "#fff7cf", "#ffe99a"],
        halo: "#fff7d6",
        reach: 0.3,
        power: 0.8,
      },
      veils: [{ color: "#ffffff", amount: 0.5, wide: 74, flat: 13, from: 0.02, to: 0.44, seed: 3 }],
      clouds: {
        tones: ["#ffffff", "#fffdf6", "#eff5fb", "#d3e2f3", "#b4cce8", "#98b7dc"],
        dim: 0.16,
        shapes: [
          [140, 62, "heap"],
          [60, 27, "heap"],
          [40, 17, "heap"],
          [160, 36, "low"],
        ],
        at: [
          [3, 0.6, 0.62, 0.3],
          [3, 0.27, 0.6, 0.3],
          [0, 0.8, 0.4, 0.8],
          [1, 0.37, 0.2, 1.4],
          [2, 0.55, 0.32, 1.2],
          [1, 0.03, 0.34, 1.3],
        ],
        speed: 1.5,
      },
      haze: "#d6eef0",
      glint: "#ffffff",
      air: { alp: 0.5, back: 0.4, hills: 0.16, floor: 0.16 },
      light: { tint: "#fff6da", bright: 0.35, shade: "#2c5a5c", dim: 0.12 },
    },
    night: {
      sky: ["#07222f", "#0a3340", "#0f4a55", "#1d6a6e", "#32807b", "#5f9c8b"],
      disc: {
        kind: "full",
        x: 0.17,
        y: 0.2,
        r: 0.058,
        tones: ["#fdfff2", "#e9f5dc", "#bfd9c0"],
        halo: "#a9e6d0",
        reach: 0.3,
        power: 0.62,
      },
      veils: [{ color: "#5fb0a6", amount: 0.3, wide: 90, flat: 12, from: 0.18, to: 0.62, seed: 5 }],
      clouds: {
        tones: ["#5f9691", "#437a7b", "#2f656c", "#215660", "#184a56"],
        dim: 0.16,
        shapes: [
          [124, 52, "heap"],
          [58, 23, "heap"],
          [150, 32, "low"],
        ],
        at: [
          [2, 0.58, 0.61, 0.3],
          [0, 0.84, 0.4, 0.8],
          [1, 0.42, 0.17, 1.2],
          [1, 0.02, 0.36, 1.1],
        ],
        speed: 1.1,
      },
      stars: 1,
      haze: "#1c5a60",
      glint: "#d9fff0",
      fireflies: 9,
      air: { alp: 0.55, back: 0.42, hills: 0.2, floor: 0.2 },
      dark: { tint: "#0f4454", blue: 0.42, dim: 0.44 },
      paintNight: { leaf: ["#a49bab", "#8b8094", "#73698c", "#58547f", "#404771", "#26375f"] },
    },
  },

  /* ---- 1: high summer ---- */
  sunflower: {
    paint: {
      alp: ["#e4f0f5", "#c3dbe8", "#a4c8dd", "#8ab5d1", "#74a2c4", "#6290b5"],
      grass: ["#bfe455", "#8ecb3d", "#5dab37", "#3b8a35", "#266a2f", "#163f1f"],
      leaf: ["#c4e65a", "#83c441", "#4b9c39", "#2d7433", "#1b512a", "#0f331c"],
      field3: ["#fff08c", "#ffd83d", "#f5b723", "#d8901f", "#a56b20", "#70491c"],
      field4: ["#e3cbf7", "#c4a0ea", "#a07ad2", "#7d5cb0", "#5f458a", "#473466"],
      forest: ["#8ecb4e", "#57a63f", "#378139", "#246532", "#184b29", "#0f3520"],
      forest2: ["#b5dc62", "#7dbd4a", "#4f9a3f", "#357a37", "#245d2f", "#174024"],
    },
    day: {
      sky: ["#156fd0", "#2f8fe0", "#58aeea", "#8fcdf2", "#c5e7f4", "#eaf6ea"],
      disc: {
        x: 0.17,
        y: 0.18,
        r: 0.062,
        tones: ["#ffffff", "#fffbe0", "#fff0a8"],
        halo: "#fffbe0",
        reach: 0.27,
        power: 0.95,
      },
      veils: [{ color: "#ffffff", amount: 0.26, wide: 110, flat: 9, from: 0, to: 0.26, seed: 8 }],
      clouds: {
        tones: ["#ffffff", "#fffdf2", "#f0f5fb", "#d2e0f0", "#abc4e2", "#86a5cf", "#6b8cba"],
        dim: 0.15,
        shapes: [
          [190, 134, "tower"],
          [110, 58, "tower"],
          [120, 74, "tower"],
          [48, 18, "heap"],
        ],
        at: [
          [1, 0.42, 0.6, 0.24],
          [0, 0.79, 0.64, 0.3],
          [2, 0.03, 0.6, 0.26],
          [3, 0.4, 0.21, 1.4],
          [3, 0.63, 0.15, 1.6],
        ],
        speed: 1,
      },
      haze: "#bfe0ec",
      glint: "#ffffff",
      air: { alp: 0.52, back: 0.36, hills: 0.12, floor: 0.12 },
      light: { tint: "#fff3c4", bright: 0.3, shade: "#12445c", dim: 0.14 },
    },
    night: {
      sky: ["#141946", "#181d54", "#20246a", "#2f3380", "#474c98", "#6a6ca8"],
      disc: {
        kind: "crescent",
        x: 0.17,
        y: 0.19,
        r: 0.05,
        tones: ["#fffdf0", "#fff3c9", "#e8d49a"],
        halo: "#aebcf2",
        reach: 0.24,
        power: 0.45,
      },
      milky: { a: "#8f8ae6", b: "#d3a4e0", core: "#ffe9d6" },
      stars: 2.2,
      haze: "#2b3476",
      glint: "#dbe2ff",
      fireflies: 38,
      air: { alp: 0.5, back: 0.4, hills: 0.18, floor: 0.14 },
      dark: { tint: "#14235c", blue: 0.42, dim: 0.4 },
      paintNight: { leaf: ["#466c5a", "#2d5956", "#204651", "#193549", "#14273e", "#0e1d38"] },
    },
  },

  /* ---- 2: harvest, golden light and coloured woods ---- */
  harvest: {
    paint: {
      alp: ["#fdeccb", "#ecd3b4", "#d4bbaa", "#bba5a4", "#a18fa0", "#897b98"],
      grass: ["#ecdf72", "#cbc650", "#a0a842", "#778a3a", "#556b32", "#33431f"],
      leaf: ["#ffdf74", "#fcae3c", "#ec7a2c", "#c94f28", "#943327", "#5a1f1e"],
      bloom: ["#ff9c86", "#ee5445", "#c93333", "#94222b", "#651722", "#3a0e18"],
      green: ["#e0e07a", "#b4c350", "#7fa040", "#567d35", "#385c2c", "#20391c"],
      field1: ["#f3e79a", "#dccb6a", "#bfae50", "#9c9145", "#7a763c", "#5b5a33"],
      field2: ["#fbdf8e", "#efc05a", "#d99d40", "#b87c36", "#93602f", "#6d4728"],
      field3: ["#fff0b0", "#fbd672", "#ecb44a", "#cd913a", "#a47032", "#78522a"],
      field4: ["#d9a27c", "#bb7c58", "#9a5f45", "#7b4937", "#5f382d", "#452823"],
      field5: ["#f9b07a", "#e98350", "#cf5f3b", "#a94632", "#80332b", "#5b2525"],
      forest: ["#ffcf62", "#f79a37", "#e06a2c", "#b84a2a", "#873428", "#5c2523"],
      forest2: ["#ffb074", "#ee6f4a", "#cc4636", "#9d3130", "#70252b", "#4b1b26"],
      water: ["#fff5d6", "#e3e2bd", "#93c0bd", "#5796ab", "#3b718f", "#264e6c"],
    },
    day: {
      sky: ["#6ba6c4", "#9dc1c2", "#d2d3b0", "#f3d893", "#fdc968", "#fbb056"],
      disc: {
        x: 0.17,
        y: 0.24,
        r: 0.07,
        tones: ["#fffff0", "#fff0b4", "#ffd76a"],
        halo: "#fff0b4",
        reach: 0.42,
        power: 1.05,
      },
      veils: [
        { color: "#ffe9c0", amount: 0.6, wide: 100, flat: 9, from: 0.08, to: 0.56, seed: 12 },
        { color: "#f7a86a", amount: 0.4, wide: 120, flat: 7, from: 0.36, to: 0.72, seed: 21 },
      ],
      clouds: {
        tones: ["#fffbe8", "#ffefc4", "#fbdaa2", "#e6b88c", "#c0938b", "#967a8c"],
        dim: 0.1,
        shapes: [
          [150, 36, "band"],
          [112, 25, "band"],
          [72, 15, "band"],
        ],
        at: [
          [1, 0.62, 0.47, 0.6],
          [0, 0.82, 0.31],
          [1, 0.06, 0.5, 0.8],
          [2, 0.41, 0.17, 1.2],
        ],
        speed: 1.6,
      },
      haze: "#fbdca0",
      glint: "#fffbe0",
      birds: "#6e4a52",
      air: { alp: 0.52, back: 0.34, hills: 0.16, floor: 0.18 },
      light: { tint: "#ffd98c", bright: 0.42, shade: "#4a2a4c", dim: 0.14 },
    },
    night: {
      sky: ["#27152d", "#351b37", "#4f2640", "#783c46", "#a8594b", "#d47f55"],
      disc: {
        kind: "full",
        x: 0.172,
        y: 0.235,
        r: 0.1,
        tones: ["#ffe9b4", "#ffcd78", "#f2994a"],
        halo: "#ff9a55",
        reach: 0.38,
        power: 0.7,
      },
      veils: [{ color: "#8a4048", amount: 0.55, wide: 110, flat: 7, from: 0.16, to: 0.66, seed: 14 }],
      clouds: {
        tones: ["#c36c55", "#98504c", "#6b3645", "#4d273d", "#371c32"],
        dim: 0.14,
        shapes: [
          [150, 27, "band"],
          [100, 17, "band"],
          [72, 12, "band"],
        ],
        at: [
          [2, 0.21, 0.31, 0.5],
          [0, 0.84, 0.36, 0.8],
          [1, 0.6, 0.18],
          [2, 0.5, 0.52, 0.7],
        ],
        speed: 1.2,
      },
      stars: 0.7,
      haze: "#5e3044",
      glint: "#ffd9a0",
      smoke: ["#d9a996", "#9c6a6c", "#6a4356"],
      air: { alp: 0.5, back: 0.4, hills: 0.2, floor: 0.16 },
      dark: { tint: "#33203f", blue: 0.36, dim: 0.48, moon: "#ffc48a" },
      paintNight: {
        leaf: ["#9e7742", "#995a30", "#84412e", "#652c2f", "#471f2e", "#2c1526"],
        grass: ["#7d6840", "#625935", "#4b4a35", "#3a3b34", "#2c2d30", "#221e2d"],
      },
    },
  },

  /* ---- 3: deep snow ---- */
  snow: {
    paint: {
      ...SNOWY,
      alp: ["#edf5fd", "#d5e4f3", "#a9c6e1", "#8aafd2", "#7aa0c6", "#6b93ba"],
      grass: ["#ffffff", "#f0f6fc", "#d9e8f5", "#bfd6ea", "#a0bdd8", "#7c9cbd"],
      path: ["#f4f9fd", "#dde9f4", "#c5d7e8", "#a8bfd7", "#84a0bf", "#5c7a9f"],
      leaf: ["#e9f2f8", "#c3d6e6", "#8fa9c0", "#667f98", "#4a5f78", "#2f4058"],
      green: ["#b9dba0", "#86bb7c", "#569061", "#386d4d", "#25503c", "#15342a"],
      water: ["#ffffff", "#e6f5fb", "#c6e4f1", "#a0cbe2", "#7badcd", "#5887ad"],
    },
    day: {
      sky: ["#86bbe0", "#a6cfe9", "#c5e0f0", "#dfecf1", "#f5f0e4", "#fdeccd"],
      disc: {
        x: 0.17,
        y: 0.2,
        r: 0.055,
        tones: ["#fffffa", "#fffae4", "#fff0c0"],
        halo: "#fff6dc",
        reach: 0.36,
        power: 0.9,
      },
      veils: [{ color: "#ffffff", amount: 0.6, wide: 120, flat: 16, from: 0.06, to: 0.6, seed: 31 }],
      clouds: {
        tones: ["#ffffff", "#fcfaf4", "#eef2f4", "#dae5ee", "#c2d3e4", "#adc3da"],
        dim: 0.06,
        shapes: [
          [170, 46, "low"],
          [120, 26, "band"],
          [80, 17, "band"],
        ],
        at: [
          [0, 0.8, 0.52, 0.5],
          [0, 0.24, 0.58, 0.4],
          [1, 0.72, 0.22],
          [2, 0.44, 0.13, 1.2],
        ],
        speed: 1,
      },
      haze: "#e6eff4",
      glint: "#ffffff",
      air: { alp: 0.28, back: 0.28, hills: 0.12, floor: 0.14 },
      light: { tint: "#fff4e0", bright: 0.3, shade: "#33507c", dim: 0.18 },
    },
    night: {
      sky: ["#0a1a3c", "#0c2149", "#122f60", "#1d4782", "#3269a4", "#5c92c4"],
      disc: {
        kind: "full",
        x: 0.17,
        y: 0.18,
        r: 0.052,
        tones: ["#ffffff", "#eef4ff", "#bccfec"],
        halo: "#a8c8ff",
        reach: 0.28,
        power: 0.55,
      },
      stars: 1.7,
      haze: "#24487c",
      glint: "#ffffff",
      air: { alp: 0.4, back: 0.34, hills: 0.14, floor: 0.16 },
      dark: { tint: "#17315f", blue: 0.46, dim: 0.66 },
      paintNight: {
        snow: ["#dfeaff", "#b4c9ef", "#86a4d9", "#5f80bb", "#416199", "#2a4476"],
        grass: ["#a9c2ec", "#86a5da", "#6687c2", "#4b6ca8", "#36548d", "#233c6c"],
        alp: ["#a9c4ee", "#7f9fd2", "#5c7fb8", "#456aa3", "#36588f", "#294777"],
        field1: ["#9db9e6", "#7c9ad0", "#6183bd", "#4b6da8", "#3b5b94", "#2c487c"],
        field2: ["#93afdf", "#7492c9", "#5a7ab4", "#46669f", "#37558b", "#294373"],
        field3: ["#a2b9e2", "#8199ca", "#6681b7", "#506ca3", "#3f5a8f", "#2f4777"],
        field5: ["#97b4e2", "#7795cb", "#5d7eb7", "#486aa2", "#39588e", "#2a4576"],
        water: ["#d8ecff", "#9cc3ee", "#6c9cd4", "#4a7ab6", "#345e98", "#234577"],
        path: ["#93a9d2", "#768fbf", "#5d76a8", "#485f90", "#374c78", "#26385c"],
        leaf: ["#b9ccee", "#8ba5d4", "#5f78a8", "#435a88", "#2e426b", "#1b2a4a"],
      },
    },
  },

  /* ---- 4: after the shower ---- */
  rain: {
    paint: {
      alp: ["#e4edee", "#c9d9de", "#adc4cd", "#95b0bd", "#7f9cac", "#6c899b"],
      grass: ["#cdf06c", "#93d94c", "#5cbb47", "#359746", "#23743e", "#134b2a"],
      leaf: ["#d6f07a", "#9add55", "#5fb748", "#39903f", "#246a37", "#144426"],
      path: ["#d9c3a0", "#b89a74", "#957653", "#74583c", "#543e2b", "#33251a"],
      field1: ["#d6f59a", "#a8e474", "#7bcf5c", "#55b04f", "#3b8e45", "#286d3a"],
      field3: ["#ffb0a4", "#fb6f66", "#e04a4d", "#b73744", "#8a2b3c", "#5f1f31"],
      field4: ["#fff2a4", "#ffde5e", "#f7bf37", "#d29a30", "#a0742c", "#6d5027"],
      field5: ["#ffd7e6", "#fcaac8", "#ec7ea8", "#c75f8c", "#974a72", "#683555"],
      forest: ["#b4e678", "#74c658", "#48a24c", "#2f7f44", "#205f38", "#13432a"],
      forest2: ["#d5ee86", "#a0d35e", "#6fb14c", "#4e8f42", "#366f38", "#244f2c"],
    },
    day: {
      sky: ["#6d8b9e", "#86a3b1", "#a5bfc6", "#c7d8d6", "#e4eadb", "#f7f3d9"],
      disc: {
        x: 0.17,
        y: 0.2,
        r: 0.055,
        tones: ["#ffffff", "#fdfbe8", "#f7f0c8"],
        halo: "#fffbe0",
        reach: 0.34,
        power: 1,
      },
      veils: [{ color: "#eef3f2", amount: 0.7, wide: 90, flat: 20, from: 0, to: 0.6, seed: 41 }],
      clouds: {
        tones: ["#ffffff", "#f1f5f1", "#d3dddf", "#b0bfc7", "#8fa3b0", "#768b9c"],
        dim: 0.12,
        shapes: [
          [150, 58, "heap"],
          [120, 32, "band"],
          [80, 20, "band"],
          [190, 46, "band"],
        ],
        at: [
          [3, 0.6, 0.17],
          [1, 0.66, 0.42, 0.8],
          [0, 0.03, 0.34],
          [2, 0.39, 0.2, 1.2],
          [1, 0.98, 0.27, 1.1],
        ],
        speed: 1.3,
      },
      rainbow: true,
      haze: "#cfe0dc",
      glint: "#ffffff",
      air: { alp: 0.6, back: 0.42, hills: 0.2, floor: 0.24 },
      light: { tint: "#fffbe0", bright: 0.25, shade: "#1f4a52", dim: 0.16 },
    },
    night: {
      sky: ["#151c30", "#1c2740", "#283854", "#3a4f6d", "#566f89", "#8299a8"],
      disc: {
        kind: "full",
        x: 0.17,
        y: 0.2,
        r: 0.058,
        tones: ["#ffffff", "#eef2f8", "#c2cede"],
        halo: "#c2d4ec",
        reach: 0.34,
        power: 0.74,
      },
      veils: [{ color: "#62789a", amount: 0.45, wide: 90, flat: 18, from: 0.02, to: 0.6, seed: 43 }],
      clouds: {
        tones: ["#8f9fb4", "#667892", "#465873", "#2f3f5a", "#222e45"],
        dim: 0.2,
        shapes: [
          [140, 54, "heap"],
          [120, 30, "band"],
          [80, 19, "band"],
          [180, 42, "band"],
        ],
        at: [
          [3, 0.62, 0.16],
          [0, 0.9, 0.4, 0.9],
          [2, 0.26, 0.27, 0.7],
          [1, 0.02, 0.15],
          [2, 0.55, 0.5, 0.6],
        ],
        speed: 1,
      },
      stars: 0.35,
      haze: "#2c3f58",
      glint: "#e6f2ff",
      fireflies: 5,
      air: { alp: 0.6, back: 0.44, hills: 0.24, floor: 0.26 },
      dark: { tint: "#1a2c48", blue: 0.42, dim: 0.42 },
      paintNight: { leaf: ["#5b776a", "#3e655e", "#2c5358", "#20404e", "#193244", "#14293e"] },
    },
  },

  /* ---- 5: late in the afternoon, the wheat is ripe ---- */
  wheat: {
    paint: {
      alp: ["#ffe2bd", "#efc4aa", "#d5a9a3", "#b892a0", "#9c7f9c", "#826f97"],
      grass: ["#e8e46c", "#c1cd4c", "#8fae3f", "#668f39", "#466f31", "#293f1f"],
      leaf: ["#dde566", "#a9c946", "#6f9f3b", "#477a34", "#2e582b", "#1b371d"],
      field1: ["#ffeea0", "#fbd565", "#eab541", "#c99235", "#9f712f", "#745329"],
      field2: ["#ffe28a", "#f3bf4e", "#db9b37", "#b67a30", "#8d5d2b", "#664525"],
      field3: ["#fff6c0", "#ffe384", "#f6c655", "#dba141", "#b07c36", "#805a2c"],
      field4: ["#e7e287", "#bccb58", "#8fac48", "#6a8c3e", "#4e6e35", "#37522b"],
      field5: ["#eeb48c", "#d28c65", "#b06c4e", "#8c533f", "#6b4034", "#4d2f2a"],
      forest: ["#e3d95c", "#a4b944", "#6d923a", "#4a7033", "#33522b", "#223a22"],
      forest2: ["#f2cf60", "#c5a944", "#93903c", "#697336", "#4a572e", "#323e25"],
      water: ["#fff3cf", "#ffd9a0", "#b9c7b4", "#6fa9b0", "#43809a", "#2c5a76"],
    },
    day: {
      sky: ["#2690ae", "#54b1ba", "#a0cdc0", "#f2cdab", "#ffb08c", "#f98f84"],
      disc: {
        x: 0.17,
        y: 0.27,
        r: 0.062,
        tones: ["#fffff2", "#fff0b0", "#ffd25e"],
        halo: "#ffe6a0",
        reach: 0.46,
        power: 1.1,
      },
      veils: [
        { color: "#ffd2b0", amount: 0.7, wide: 130, flat: 7, from: 0.2, to: 0.66, seed: 52 },
        { color: "#ff8f88", amount: 0.55, wide: 110, flat: 6, from: 0.4, to: 0.76, seed: 57 },
      ],
      clouds: {
        tones: ["#fff6da", "#ffdfae", "#fdbb90", "#dd9690", "#ad7f9c", "#81759f"],
        dim: 0.06,
        shapes: [
          [220, 34, "band", 80],
          [160, 19, "band"],
          [110, 17, "band"],
          [170, 50, "low"],
        ],
        at: [
          [3, 0.88, 0.6, 0.35],
          [1, 0.6, 0.45, 0.5],
          [0, 0.8, 0.3, 0.8],
          [2, 0.44, 0.17],
          [2, 0.02, 0.14],
        ],
        speed: 1.2,
      },
      haze: "#ffcf9a",
      glint: "#fff6d0",
      birds: "#5a3f5c",
      smoke: ["#fff1dc", "#f3cfb4", "#d3a19a"],
      air: { alp: 0.5, back: 0.34, hills: 0.16, floor: 0.2 },
      light: { tint: "#ffcf86", bright: 0.45, shade: "#4c2f5c", dim: 0.16 },
    },
    night: {
      sky: ["#1b1637", "#271d49", "#3c295c", "#5e3c6c", "#8d5874", "#c37f75"],
      disc: {
        kind: "gibbous",
        x: 0.17,
        y: 0.2,
        r: 0.058,
        tones: ["#fff8dc", "#ffe4a8", "#e9b673"],
        halo: "#ffb98a",
        reach: 0.32,
        power: 0.55,
      },
      veils: [{ color: "#8f5474", amount: 0.4, wide: 130, flat: 7, from: 0.3, to: 0.72, seed: 54 }],
      clouds: {
        // far away, so in the tones of its sky; when it lightens, the storm is lit up from inside
        tones: ["#8a5c7c", "#6f4c73", "#594167", "#48365e", "#392d54", "#2e254b"],
        dim: 0.12,
        shapes: [
          [205, 128, "tower", 70],
          [130, 34, "low"],
          [90, 15, "band"],
        ],
        at: [
          [0, 0.93, 0.64, 0.1],
          [1, 0.42, 0.6, 0.2],
          [1, 0.04, 0.67, 0.2], // (lower than its twin: on a phone they meet, and would look like a hedge)
          [2, 0.46, 0.18],
        ],
        speed: 0.8,
      },
      stars: 1.1,
      haze: "#523a66",
      glint: "#ffd9b8",
      fireflies: 22,
      smoke: ["#c9a6b0", "#8f6b86", "#5f4668"],
      air: { alp: 0.52, back: 0.42, hills: 0.2, floor: 0.18 },
      dark: { tint: "#2c2350", blue: 0.42, dim: 0.42 },
      paintNight: {
        leaf: ["#817950", "#6d6c40", "#505c3b", "#3a4c3d", "#2c3b40", "#221f3c"],
        straw: ["#897556", "#826642", "#725336", "#5b4035", "#442f37", "#2e2038"],
      },
    },
  },

  /* ---- 6: mist in the valley ---- */
  mist: {
    paint: {
      alp: ["#f2e8e2", "#e2d4d2", "#cfc0c4", "#bbacb6", "#a699a8", "#93889b"],
      grass: ["#d3d98e", "#aebf6c", "#869f59", "#647f4e", "#496143", "#2f402c"],
      leaf: ["#ffdc84", "#eeb04e", "#cf7f3c", "#a5553a", "#743b38", "#46242c"],
      bloom: ["#e6d680", "#b9b04f", "#8a8a40", "#636a38", "#454e2e", "#2b321f"],
      green: ["#d0dc92", "#a0bb67", "#719451", "#507444", "#365536", "#203523"],
      field1: ["#e3e4ac", "#c6cc88", "#a6b070", "#87935f", "#6b7852", "#525f45"],
      field2: ["#ecd9b0", "#d5b989", "#b9986c", "#997a59", "#7a614b", "#5d4b3e"],
      field3: ["#f7ead0", "#e6d0a6", "#cfb283", "#b09268", "#8f7556", "#6d5a47"],
      field4: ["#d8b9bd", "#ba939b", "#99727f", "#7a5867", "#5e4453", "#453341"],
      field5: ["#dcc9a8", "#bfa587", "#9e836b", "#7f6757", "#635046", "#493c37"],
      forest: ["#e8b468", "#c78449", "#a05f42", "#7a493f", "#5a393a", "#402b31"],
      forest2: ["#d9a0a0", "#b87379", "#92535f", "#6e404e", "#503140", "#382433"],
      water: ["#fbf3e8", "#e5dcd6", "#c0c0c2", "#93a2a9", "#6d828d", "#4c616e"],
    },
    day: {
      sky: ["#a99fb4", "#c2b0bb", "#dbc4c0", "#ecd8c8", "#f3e6d0", "#eceacf"],
      disc: {
        x: 0.17,
        y: 0.22,
        r: 0.064,
        tones: ["#fffdf4", "#fff2dc", "#ffe6c4"],
        halo: "#fff0d2",
        reach: 0.44,
        power: 1,
      },
      veils: [{ color: "#fff0e2", amount: 0.55, wide: 130, flat: 14, from: 0.1, to: 0.8, seed: 61 }],
      clouds: {
        tones: ["#fff8f0", "#f6e6dd", "#e6d0cd", "#d2bcc2", "#bfaab6"],
        dim: 0.06,
        shapes: [
          [150, 20, "band"],
          [110, 15, "band"],
          [180, 24, "band"],
        ],
        at: [
          [2, 0.78, 0.33],
          [0, 0.5, 0.17],
          [1, 0.36, 0.46, 0.7],
        ],
        speed: 0.7,
      },
      haze: "#eadfd0",
      mist: ["#fffdf6", "#fcf0e4", "#f3dfd7", "#e6cdcc", "#d6bcc3"],
      glint: "#ffffff",
      air: { alp: 0.62, back: 0.44, hills: 0.22, floor: 0.4, near: 0.05 },
      light: { tint: "#ffeedd", bright: 0.3, shade: "#56505e", dim: 0.2 },
    },
    night: {
      sky: ["#10202a", "#172b36", "#243f48", "#395a5d", "#4f6f72", "#748a82"],
      disc: {
        kind: "full",
        x: 0.17,
        y: 0.2,
        r: 0.058,
        tones: ["#fdfbe6", "#eae9cf", "#bcc8b0"],
        halo: "#b4d6c8",
        reach: 0.4,
        power: 0.7,
      },
      veils: [{ color: "#6f8d8c", amount: 0.45, wide: 120, flat: 14, from: 0.1, to: 0.8, seed: 63 }],
      clouds: {
        tones: ["#789290", "#5f7a7b", "#4a6469", "#3a5259", "#2c434b"],
        dim: 0.12,
        shapes: [
          [160, 20, "band"],
          [110, 14, "band"],
        ],
        at: [
          [0, 0.8, 0.34],
          [1, 0.52, 0.16],
          [1, 0.34, 0.47, 0.7],
        ],
        speed: 0.6,
      },
      stars: 0.3,
      haze: "#4c6c6e",
      mist: ["#a9c4ba", "#82a29e", "#658687", "#4f6f73", "#3f5c62"],
      glint: "#e6f2e2",
      fireflies: 4,
      air: { alp: 0.7, back: 0.55, hills: 0.32, floor: 0.56, near: 0.08 },
      dark: { tint: "#223f48", blue: 0.44, dim: 0.42 },
    },
  },

  /* ---- 7: hoarfrost ---- */
  frost: {
    paint: {
      alp: ["#fff6f4", "#f3e0ea", "#d8cae6", "#bab8de", "#a0a6d2", "#8993c4"],
      grass: ["#fbfdfb", "#e6f0ee", "#ccdde4", "#b0c2de", "#92a4d0", "#66779f"],
      snow: ["#ffffff", "#f6f4fd", "#dfe0f5", "#bfc6e8", "#9aa8d6", "#6c7cb2"],
      leaf: ["#ffffff", "#f3f3fc", "#d6daf1", "#b0badf", "#8896c4", "#5b6a9c"],
      path: ["#f3e8e4", "#dccfd0", "#beb1b9", "#9a90a0", "#776f85", "#524c64"],
      green: ["#d5ead9", "#a5cbb5", "#73a28e", "#4e7c71", "#365b58", "#223c40"],
      water: ["#ffffff", "#eaf2fc", "#cddcf4", "#a7bfe6", "#819ed2", "#5b78ae"],
      field1: ["#f8fbf6", "#deece4", "#c3d9d6", "#a6c1c8", "#89a7b7", "#6d8ba3"],
      field2: ["#f3f4f9", "#dcdfee", "#c2c9e2", "#a6b0d3", "#8a97c2", "#6f7cab"],
      field3: ["#fff8f0", "#f6e3dc", "#e2c9d0", "#c5afc6", "#a698b9", "#8780a6"],
      field4: ["#ecdedd", "#d3bfc6", "#b59fb0", "#94839c", "#756a88", "#595373"],
      field5: ["#eef4f8", "#d2e0ea", "#b3c7d9", "#94abc7", "#7890b4", "#5e769d"],
      forest: ["#f4f6fc", "#c3cfe4", "#91a6c8", "#6d85ae", "#516a95", "#3b5179"],
      forest2: ["#fdf0f2", "#dcc6d4", "#b39db7", "#8e7d9e", "#6d6286", "#514a6d"],
      roof: ["#ffffff", "#f3eef4", "#d8cfe2", "#b0785c", "#805047", "#58373a"],
      thatch: ["#fff6ea", "#f0dcc4", "#d3b79f", "#a98c84", "#7b6672", "#4b3f57"],
      slate: ["#f4f6fc", "#d2daea", "#aab6ce", "#8290ac", "#5d6b8a", "#3a4560"],
    },
    day: {
      sky: ["#7fa2dc", "#a5b2e6", "#cdbde6", "#efc3d9", "#ffd0cb", "#ffe3c6"],
      disc: {
        x: 0.17,
        y: 0.26,
        r: 0.066,
        tones: ["#fffef6", "#fff0dc", "#ffd9b4"],
        halo: "#ffe4c4",
        reach: 0.44,
        power: 1,
      },
      veils: [
        { color: "#ffd9e4", amount: 0.7, wide: 120, flat: 8, from: 0.08, to: 0.6, seed: 71 },
        { color: "#fff2e2", amount: 0.5, wide: 100, flat: 7, from: 0.36, to: 0.74, seed: 74 },
      ],
      clouds: {
        tones: ["#fffaf0", "#ffe6dc", "#fbc8cc", "#dfaac8", "#b397c8", "#9189c4"],
        dim: 0.06,
        shapes: [
          [190, 26, "band"],
          [120, 16, "band"],
          [90, 13, "band"],
        ],
        at: [
          [0, 0.82, 0.32, 0.8],
          [1, 0.42, 0.45, 0.6],
          [2, 0.5, 0.16],
          [2, 0.04, 0.12],
        ],
        speed: 1,
      },
      haze: "#f7dbe2",
      glint: "#ffffff",
      air: { alp: 0.46, back: 0.38, hills: 0.16, floor: 0.2 },
      light: { tint: "#ffe6dc", bright: 0.32, shade: "#4a4a86", dim: 0.18 },
    },
    night: {
      sky: ["#0f194b", "#122056", "#162b6c", "#21428e", "#3c66b2", "#7495ce"],
      disc: {
        kind: "crescent",
        x: 0.17,
        y: 0.19,
        r: 0.048,
        tones: ["#ffffff", "#eaf1ff", "#bccdf2"],
        halo: "#9cc6ff",
        reach: 0.24,
        power: 0.42,
      },
      veils: [{ color: "#3b4aa0", amount: 0.4, wide: 120, flat: 14, from: 0.1, to: 0.6, seed: 76 }],
      stars: 1.9,
      comet: true,
      haze: "#2a4a94",
      glint: "#ffffff",
      air: { alp: 0.42, back: 0.36, hills: 0.16, floor: 0.18 },
      dark: { tint: "#1a2f70", blue: 0.46, dim: 0.66 },
      paintNight: {
        snow: ["#e4ecff", "#b9c9f5", "#8ba3e2", "#637dc6", "#455ea4", "#2c4280"],
        grass: ["#a6bff0", "#829fdd", "#617fc4", "#4664a8", "#334e8c", "#21366a"],
        leaf: ["#eef4ff", "#bccdf6", "#8ea6e0", "#647fc2", "#465e9f", "#293c74"],
        alp: ["#b2c4f0", "#879dd6", "#657dbd", "#4d66a6", "#3d5490", "#2f4378"],
        water: ["#e2efff", "#a6c4f4", "#749ada", "#4f77bb", "#385b9b", "#254279"],
        path: ["#98a8da", "#7a8cc4", "#6073ac", "#4a5c92", "#384878", "#27345c"],
      },
    },
  },
};

/**
 * What a season looks like.
 * @param {string} key See seasons.js.
 * @param {boolean} night
 * @returns {Look}
 */
export const lookOf = (key, night) => ({ paint: LOOKS[key].paint, ...LOOKS[key][night ? "night" : "day"] });
