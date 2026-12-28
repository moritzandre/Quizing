/* ====================================================================
   FLY ART — the light things that the wind carries over the farm
   --------------------------------------------------------------------
   Framework-free. Petals, leaves, straw and snow crystals, each one drawn
   from several sides so that it can turn over in the air, and the small
   things that jump about in front of the game: golden seeds, hearts,
   popcorn, a feather. The effects (farmFx.js) stamp them, the confetti
   (HarvestRain.jsx) shows them as pictures.
   ==================================================================== */

import { rasterise } from "../scene/pixelTools.js";

/* ---- the drawings ----
   Letters run from light to dark: a b c, `o` is the line around it, `v` the vein of a leaf. */

// A petal: from the front, half turned, from its edge.
// prettier-ignore
const PETAL = [
  [
    "  oo o ",
    " oaboao",
    "oaabbco",
    "oabbcco",
    " obcco ",
    "  ooo  ",
  ],
  [
    "       ",
    "  oooo ",
    " oabbco",
    "oabbco ",
    " oooo  ",
    "       ",
  ],
  [
    "       ",
    "     oo",
    "  oobco",
    " obcoo ",
    " oo    ",
    "       ",
  ],
];

// prettier-ignore
const LEAF = [
  [
    "     oooo ",
    "   ooaabo ",
    "  oaaavbo ",
    " oaaavbbo ",
    " oaavbbco ",
    " oavbbco  ",
    " ovbbco   ",
    "o oooo    ",
    "o         ",
  ],
  [
    "          ",
    "      ooo ",
    "   oooabo ",
    " ooaavbo  ",
    "oaavbbco  ",
    "ovbbcoo   ",
    "oooo      ",
    "o         ",
    "          ",
  ],
  [
    "          ",
    "       oo ",
    "     ooao ",
    "   ooabo  ",
    " ooabco   ",
    "oobcoo    ",
    "o oo      ",
    "          ",
    "          ",
  ],
];

// prettier-ignore
const MAPLE = [
  [
    "      o      ",
    "     oao     ",
    "  o  oao  o  ",
    " oaooaaaooao ",
    " oaaoaaboabo ",
    "ooaaaaabbbboo",
    "oaaaaavbbbbbo",
    " ooaaavbbboo ",
    "  oaaavbbbo  ",
    " oaaavovvbbo ",
    " oooo o oooo ",
    "      o      ",
    "      oo     ",
  ],
  [
    "      o      ",
    "     oao     ",
    "   o oao o   ",
    "  oaoaaaoao  ",
    "  oaaoaboao  ",
    "  ooaaabboo  ",
    " oaaaavbbbbo ",
    "  ooaavbboo  ",
    "   oaavbbo   ",
    "  oaavovbbo  ",
    "  ooo o ooo  ",
    "      o      ",
    "      oo     ",
  ],
  [
    "       o     ",
    "      oao    ",
    "      oao    ",
    "     oabo    ",
    "    oaabo    ",
    "     oavo    ",
    "    oaavo    ",
    "    oaavbo   ",
    "     oavo    ",
    "    oavbo    ",
    "     ooo     ",
    "      o      ",
    "     oo      ",
  ],
];

// prettier-ignore
const STRAW = [
  [
    " aabaaabab",
    "ooooooooo ",
  ],
  [
    "       ab",
    "      aao",
    "     abo ",
    "    aao  ",
    "   aao   ",
    "  abo    ",
    " aao     ",
    "aao      ",
    "bo       ",
  ],
  [
    "ao",
    "ao",
    "bo",
    "ao",
    "ao",
    "ao",
    "bo",
    "ao",
    "ao",
    "bo",
  ],
  [
    "ba       ",
    "oaa      ",
    " oba     ",
    "  oaa    ",
    "   oaa   ",
    "    oba  ",
    "     oaa ",
    "      oaa",
    "       ob",
  ],
];

// prettier-ignore
const FLAKE = [
  [
    "    b    ",
    "  b a b  ",
    " b  a  b ",
    "    a    ",
    "baaaaaaab",
    "    a    ",
    " b  a  b ",
    "  b a b  ",
    "    b    ",
  ],
  [
    "    b    ",
    "   bab   ",
    " a  a  a ",
    "  a a a  ",
    "   aaa   ",
    "  a a a  ",
    " a  a  a ",
    "   bab   ",
    "    b    ",
  ],
];

// prettier-ignore
const BLOSSOM = [
  [
    "  oo oo  ",
    " oaaoabo ",
    " oaaoabo ",
    "ooaeEeboo",
    "oaaEeEbbo",
    "oaboeobbo",
    " ooaboco ",
    "  oabbo  ",
    "   ooo   ",
  ],
  [
    "   ooo   ",
    "  oaabo  ",
    " ooaabco ",
    "oaaeEebbo",
    "oaaEeEbco",
    "oabeEobco",
    " ooaobboo",
    " oaboabo ",
    "  oo ooo ",
  ],
];

// prettier-ignore
const HEART = [
  [
    " ooo ooo ",
    "oaabobbco",
    "oaaabbbco",
    "oabbbbbco",
    " obbbbco ",
    "  obbco  ",
    "   oco   ",
    "    o    ",
  ],
];

// prettier-ignore
const SEED = [
  [
    "  ooo ",
    " oaabo",
    "oaabco",
    "oabco ",
    " ooo  ",
  ],
  [
    " oooo ",
    "oaaabo",
    "oabbco",
    " oooo ",
  ],
  [
    " ooo  ",
    "oaabo ",
    "oabbco",
    " obcco",
    "  ooo ",
  ],
  [
    " oo ",
    "oaao",
    "oabo",
    "oabo",
    "obco",
    " oo ",
  ],
];

// prettier-ignore
const POPCORN = [
  [
    "  oo oo ",
    " oaaoabo",
    "oaaaeabo",
    "oaeEeabo",
    " oaeabbo",
    " obabbo ",
    "  ooooo ",
  ],
  [
    " oo oo  ",
    "oaboaao ",
    "oaaeaabo",
    "oabeEebo",
    " obaebbo",
    "  oabbo ",
    "   ooo  ",
  ],
];

// prettier-ignore
const FEATHER = [
  [
    "      ooo",
    "   oooabo",
    " ooaabbo ",
    "oaabbco  ",
    " oooooo  ",
    "o        ",
  ],
  [
    "         ",
    "    oooo ",
    "  ooaabbo",
    "ooabbcoo ",
    " ooooo   ",
    "         ",
  ],
];

// What jumps out from under a finger: the smallest leaf there is.
// prettier-ignore
const TINY = [
  [
    "  oo",
    "oaao",
    "oabo",
    "ooo ",
  ],
  [
    "    ",
    " ooo",
    "oabo",
    "oo  ",
  ],
];

/* ---- their colours ---- */

/** The same seen from behind: the other way round, and in the shade. */
const SHADED = { a: "b", b: "c", c: "c" };
const behind = (rows) => rows.map((row) => [...row].reverse().map((letter) => SHADED[letter] || letter).join("")); // prettier-ignore

const ink = (letters, tones) => Object.fromEntries([...letters].map((letter, i) => [letter, tones[i]]));
const petal = (...tones) => ({ grids: [...PETAL, behind(PETAL[0])], palette: ink("abco", tones) });
const leaf = (grids, ...tones) => ({ grids: [...grids, behind(grids[1])], palette: ink("abcvo", tones) });

const BITS = {
  // petals
  apple: petal("#fff7f6", "#ffd3df", "#f49db9", "#cf6188"),
  rose: petal("#ffd0dc", "#fb8fb0", "#e0567f", "#a53360"),
  sun: petal("#fff2a0", "#ffd437", "#f5a71a", "#b96c0c"),
  poppy: petal("#ffab90", "#f4553d", "#cc2d2b", "#8d1b26"),
  corn: petal("#d3deff", "#8099ea", "#4d62c4", "#34409a"),
  frost: petal("#ffffff", "#eee3f1", "#cfb8d8", "#9a80ae"),
  // leaves
  fresh: leaf(LEAF, "#cfe978", "#8fcf4d", "#55a23c", "#e6f7a6", "#2c5f22"),
  green: leaf(LEAF, "#8fcf4d", "#55a23c", "#33762f", "#b9e570", "#1a441f"),
  yellow: leaf(LEAF, "#ffe58a", "#f7c040", "#d98e24", "#fff4c0", "#7d4311"),
  orange: leaf(MAPLE, "#ffbf5e", "#f58a2c", "#cf5c1b", "#ffe08a", "#6e2b0c"),
  red: leaf(MAPLE, "#ff8f5c", "#dd4a30", "#a92c27", "#ffb46b", "#551318"),
  gold: leaf(MAPLE, "#ffe886", "#f3b936", "#cc7f1f", "#fff3bd", "#6f3a0d"),
  brown: leaf(LEAF, "#d9a56a", "#ab7240", "#7f4d28", "#eec892", "#3f220f"),
  // what else the wind takes along
  straw: { grids: STRAW, palette: ink("abo", ["#ffe48a", "#f0b63a", "#a5661a"]) },
  flake: { grids: FLAKE, palette: ink("ab", ["#ffffff", "#a9cdf0"]) },
  blossom: { grids: BLOSSOM, palette: ink("abcoeE", ["#ffffff", "#ffdbe5", "#f3a9c0", "#c25f85", "#ffcf3f", "#e0891f"]) }, // prettier-ignore
  popcorn: { grids: POPCORN, palette: ink("aboeE", ["#fffdf3", "#f3dfae", "#a8702c", "#ffe07a", "#f2b03a"]) },
  heart: { grids: HEART, palette: ink("abco", ["#ffb3bd", "#f04a66", "#bb2343", "#6b1230"]) },
  seed: { grids: SEED, palette: ink("abco", ["#fff6c2", "#ffcf3f", "#e59a26", "#8a4f12"]) },
  feather: { grids: FEATHER, palette: ink("abco", ["#8f9bc4", "#565f8f", "#363c66", "#1b1d3b"]) },
  tinyGreen: { grids: TINY, palette: ink("abo", ["#cfe978", "#6bb544", "#2c5f22"]) },
  tinyGold: { grids: TINY, palette: ink("abo", ["#ffe58a", "#f0a92f", "#8a4a12"]) },
  tinyRed: { grids: TINY, palette: ink("abo", ["#ffb07a", "#e2573a", "#7c2320"]) },
  tinyPink: { grids: TINY, palette: ink("abo", ["#fff0f3", "#f9a9c0", "#c25f85"]) },
  tinyWhite: { grids: TINY, palette: ink("abo", ["#ffffff", "#cfe2f6", "#7ea6cf"]) },
};

/** Every light thing there is, by name. */
export const LIGHT = Object.keys(BITS);

const shelf = {};
/**
 * A light thing, seen from all its sides.
 * @param {string} name One of LIGHT.
 * @returns {HTMLCanvasElement[]} Painted once and then kept, so only ever copy from them.
 */
export const sides = (name) => (shelf[name] ??= BITS[name].grids.map((rows) => rasterise(rows, BITS[name].palette)));

/**
 * What the wind has to offer, by season (html[data-season]): petals, leaves, what blooms where a seed has landed (things.js),
 * vegetables that are ripe (crops.js), and the leaf that jumps out from under a finger.
 */
const AIR = {
  spring: {
    petals: ["apple", "apple", "rose"],
    leaves: ["fresh", "green"],
    blooms: ["daisy", "tulip", "dandelion"],
    crops: ["radish", "strawberry", "carrot", "pea"],
    tiny: "tinyPink",
  },
  summer: {
    petals: ["sun", "sun", "poppy"],
    leaves: ["green", "fresh", "yellow"],
    blooms: ["poppy", "cornflower", "daisy"],
    crops: ["tomato", "melon", "cherry", "corn"],
    tiny: "tinyGreen",
  },
  autumn: {
    petals: ["yellow", "gold", "orange"],
    leaves: ["orange", "red", "gold", "yellow"],
    blooms: ["dandelion", "poppy", "daisy"],
    crops: ["pumpkin", "corn", "apple", "mushroom"],
    tiny: "tinyRed",
  },
  winter: {
    petals: ["frost", "flake", "frost"],
    leaves: ["brown", "flake"],
    blooms: ["snowdrop"],
    crops: ["cabbage", "leek", "sprouts", "beetroot"],
    tiny: "tinyWhite",
  },
};
/** What lies under the trees all year round, until a gust of wind finds it. */
export const FALLEN = ["orange", "red", "gold", "yellow", "orange", "brown"];
/** What is in the air right now. */
export const inTheAir = () => AIR[document.documentElement.dataset.season] || AIR.spring;
