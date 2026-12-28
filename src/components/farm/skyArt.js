/* ====================================================================
   SKY ART — what comes flying to the farm in front of the game
   --------------------------------------------------------------------
   Framework-free. A small rain cloud that takes itself very seriously, the
   treasures of a crow, swallows, the pennants they carry, and balloons with
   passengers. farmFx.js and farmMishaps.js let them fly.
   ==================================================================== */

import { clamp, makeCanvas, rasterise } from "../scene/pixelTools.js";
import { animal } from "./animals.js";
import { as, dusk, egg, solid, tub } from "./carve.js";
import { inks, lined, pens, print, remember, sheet, toCanvas } from "./stencil.js";

const once = remember();
const ink = (letters, tones) => Object.fromEntries([...letters].map((letter, i) => [letter, tones[i]]));

/* ---- the rain cloud ---- */

const WET = pens(["#e6edf4", "#c3cfdc", "#9aaac0", "#7688a4", "#5a6b89"], "#2f3c58");
const DRY = pens(["#ffffff", "#f6faff", "#dfe9f5", "#bccde2", "#9db3d1"], "#5d74a0");
// what is behind comes first: three big puffs, two small ones at the ends, the long belly, and what hangs out of it
// prettier-ignore
const PUFFS = [
  [31, 14, 14, 13], [16, 20, 11, 10], [48, 19, 12, 11], [8, 27, 7.5, 6.5], [57, 27, 7.5, 6.5],
  [32, 27, 25, 11.5], [18, 33, 8, 5], [33, 35, 11, 5.5], [47, 33, 8, 5],
];
/** The cloud's face, by mood. */
// prettier-ignore
const FACES = {
  sulks: [
    "KKK           KKK",
    " KKKK       KKKK ",
    "    KK     KK    ",
    "  KKKK     KKKK  ",
    "  KWKK     KWKK  ",
    "  KKKK     KKKK  ",
    "   KK  KKK  KK   ",
    "pp   KK   KK   pp",
    "pp   K     K   pp",
  ],
  squeezes: [
    "                 ",
    "KK             KK",
    "  KKK       KKK  ",
    "     K     K     ",
    "  KKK       KKK  ",
    "KKt    KKK    tKK",
    "  tt KKmmmKK tt  ",
    "pp t KmmmmmK t pp",
    "pp    KKKKK    pp",
  ],
  smiles: [
    "                 ",
    "   KKK     KKK   ",
    "  KWWKK   KWWKK  ",
    "  KWKKK   KWKKK  ",
    "  KKKKK   KKKKK  ",
    "   KKK     KKK   ",
    "ppp  K     K  ppp",
    "ppp   KKKKK   ppp",
    "       KKK       ",
  ],
};
const face = (cheeks) => inks("KWpmt", pens(["#26324d", "#ffffff", cheeks, "#a8485c", "#7fd3e0"]));

/**
 * A small cloud with a face, 66 x 42.
 * @param {"sulks"|"squeezes"|"smiles"} mood While it smiles, it is white: there is no water left in it.
 */
export const cloud = (mood) =>
  once(`cloud ${mood}`, () => {
    const dry = mood === "smiles";
    const s = sheet(64, 40);
    for (const [x, y, rx, ry] of PUFFS) egg(s, dry ? DRY : WET, x, y, rx, ry, { seam: null });
    print(s, FACES[mood], 24, 20, face(dry ? "#ffb3c4" : "#d393a8"));
    return toCanvas(lined(s, false));
  });

/* ---- what a crow may drop ---- */

const LEATHER = ["#e2a566", "#b9773d", "#8c5228", "#5f3419", "#321a0c"];
// prettier-ignore
const LOOT = {
  boot: [
    [
      "  ooooooo       ",
      " oaabcbcco      ",
      " ooooooooo      ",
      "  oabbbco       ",
      "  oabWbdo       ",
      "  oabbWco       ",
      "  oabWbco ooo   ",
      "  oabbWbcoabboo ",
      " oaabbbbbbbbbco ",
      " oabbboobbbbbbco",
      " obbbbbbbbbcccdo",
      " ossssssssssssso",
      " oSSSSSooSSSSSSo",
      "  ooooo  oooooo ",
    ],
    { ...ink("abcdo", LEATHER), s: "#d8b98a", S: "#7b6248", W: "#f6e4bd" },
  ],
  tin: [
    [
      "       oooo ",
      "      oabbco",
      "     oaaboo ",
      "  oooooooo  ",
      " oddddddddo ",
      " oaeeeeeefo ",
      " oarrrrrrRo ",
      " oarrWWrrRo ",
      " oarrWWrrRo ",
      " oarrrrrrRo ",
      " oaeeeeeefo ",
      "  oooooooo  ",
    ],
    { a: "#f0f6f4", b: "#b9ccd0", c: "#839da6", d: "#566d79", e: "#cfdcdf", f: "#839da6", r: "#e2573a", R: "#ac3a28", W: "#fff3dc", o: "#2a3a47" },
  ],
  fish: [
    [
      "  ooo            ",
      " oaaao o o o  oo ",
      "oaKaabooaoaoooao ",
      "oaaaabaaaaaaaao  ",
      "obaabbooaoaoooao ",
      " obbbo o o o  oo ",
      "  ooo            ",
    ],
    { a: "#fffaf0", b: "#d8c9ae", K: "#5a442e", o: "#5a442e" },
  ],
};
/** What it may be: its names. */
export const LOOT_NAMES = Object.keys(LOOT);
/** Something that nobody has been missing: an old boot, a tin can, the bones of a fish. */
export const loot = (name) => once(name, () => rasterise(...LOOT[name]));

/* ---- swallows ---- */

const BLUE = ink("abcowrRKy", ["#8fb0ea", "#4a74c2", "#2f4c90", "#131f45", "#fff8ea", "#e2703f", "#a63f26", "#0f1730", "#f0b63a"]); // prettier-ignore
// prettier-ignore
const SWALLOW = [
  [
    "    oo             ",
    "    oaoo           ",
    "     oaaoo         ",
    "      oaabboo      ",
    " oo    oabbbbo     ",
    "  oboo  oabbbbooo  ",
    "   obbooooabbbbbbo ",
    "    ocbbbbbbbbbKbyy",
    "  oobcccbbbbbbrrro ",
    " obboooowwwwwwRoo  ",
    "oooo    ooowwoo    ",
    "           oo      ",
  ],
  [
    "                   ",
    "                   ",
    "                   ",
    "                   ",
    " oo           ooo  ",
    "  oboo     ooobbbo ",
    "   obbooooaabbbKbyy",
    "  oocbbaaaabbbbrro ",
    " oboccccbbbbwwwRo  ",
    "oooooooccoowwwoo   ",
    "       ooo ooo     ",
    "                   ",
  ],
  [
    "                   ",
    "                   ",
    " oo           ooo  ",
    "  oboo     ooobbbo ",
    "   obbooooabbbbKbyy",
    "  oocbbbbabbbbbrro ",
    " obboooccbbcwwwRo  ",
    "oooo  oobbbcowwo   ",
    "     oobbbcooo     ",
    "    oabbcoo        ",
    "   oabcoo          ",
    "   oooo            ",
  ],
];
const BEAT = [0, 1, 2, 1];
/** A swallow, looking to the right; `i` = which picture of its wing beat. */
export const swallow = (i) => {
  const at = BEAT[i & 3];
  return once(`swallow ${at}`, () => rasterise(SWALLOW[at], BLUE));
};

const CLOTH = [
  ["#ff9d85", "#dd4f38", "#a52f28", "#5a1518"],
  ["#fff6d8", "#ffd34f", "#e0962a", "#7a4311"],
  ["#d6f29a", "#7dbb3c", "#4c8526", "#24460f"],
  ["#bfe6f5", "#5ba9d6", "#3672a8", "#16375c"],
  ["#ffffff", "#fbeccb", "#dcc08c", "#77582f"],
];
// prettier-ignore
const PENNANT = [
  "ooooooooo",
  "oaabbbbco",
  " oabbbco ",
  " oabbbco ",
  "  oabco  ",
  "  oabco  ",
  "   oco   ",
  "    o    ",
];
/** One of the pennants on the rope that the swallows carry. */
export const pennant = (i) => {
  const at = i % CLOTH.length;
  return once(`pennant ${at}`, () => rasterise(PENNANT, ink("abco", CLOTH[at])));
};

/* ---- balloons ---- */

const SILK = [
  // its strips in turn, and the band around its waist
  [
    pens(["#ff9a78", "#f2573d", "#d63a30", "#a32a2c", "#701a26"], "#451017"),
    pens(["#fffdf3", "#fdefd0", "#edd19c", "#cba266", "#9c743f"], "#5a3517"),
    pens(["#fff2a8", "#ffd34f", "#efab2c", "#bd7519", "#80480f"], "#4f2a08"),
  ],
  [
    pens(["#dcf59a", "#96cf4c", "#5aa538", "#38782e", "#205024"], "#143317"),
    pens(["#fff6c8", "#ffdc62", "#f3b233", "#c27c1d", "#855012"], "#4f2f08"),
    pens(["#ffffff", "#ffe3e6", "#f7a5b4", "#d0627c", "#933a58"], "#521c33"),
  ],
];
const PATCH = pens(["#ffc06b", "#f08a3f", "#cf5f22", "#97400f"], "#5a2408"); // where it had a hole
const WICKER = pens(["#f3d596", "#d8a95d", "#ae7c3b", "#7f552a", "#54361b"], "#33200f");
const ROPE = "#6b4522";
const SIZE = { w: 48, h: 76, basket: 59 };
const R = 22;
const [CX, CY] = [23, 23];
const NECK = 51; // where the silk ends

/** How wide the silk is at a height: round on top, and narrower and narrower towards the basket. */
const halfWidth = (y) => {
  if (y < CY) return Math.sqrt(Math.max(0, R * R - (CY - y) ** 2));
  return 5 + (R - 5) * Math.cos((((y - CY) / (NECK - CY)) * Math.PI) / 2) ** 0.8;
};

/**
 * A balloon on its way up, with two chicks or a cat in the basket.
 * @param {number} i Which one: 0 or 1.
 */
export const balloon = (i) =>
  once(`balloon ${i}`, () => {
    const [one, two, band] = SILK[i % SILK.length];
    const silk = sheet(46, NECK);
    solid(silk, one, [0, 0, 46, NECK], (x, y) => {
      const u = (x - CX) / halfWidth(y);
      if (Math.abs(u) > 1) return null;
      const turn = Math.asin(u); // how far around it this spot is
      const strip = (turn / Math.PI + 0.5) * 7;
      const seam = Math.abs(strip - Math.floor(strip) - 0.5) * 2; // every strip is a little cushion of its own
      const v = clamp((y - CY) / R, -1, 1) * 0.86;
      const dark = clamp(dusk(u * Math.sqrt(1 - v * v), v) * 0.94 + (seam > 0.8 ? 0.13 : seam * 0.05), 0, 0.999);
      if (Math.abs(x - 34) < 4 && Math.abs(y - 15) < 4) {
        const stitch = Math.max(Math.abs(x - 34), Math.abs(y - 15)) > 3 && Math.floor(x + y) & 1;
        return as(PATCH, stitch ? 0.9 : dark * 0.75);
      }
      if (Math.abs(y - CY - 5 + Math.cos(turn * 7 + Math.PI) * 1.2) < 3.4) return as(band, dark);
      return as(Math.floor(strip) & 1 ? two : one, dark);
    });
    const basket = sheet(18, 14);
    tub(
      basket,
      WICKER,
      { x: 9, top: -1, bottom: 13, wide: (f) => 9 - f * 1.4, bow: 1.5 },
      {
        skin: (dark, u, f) => (f < 0.2 ? dark * 0.6 : clamp(dark + ((Math.floor(u * 5 + 5) + Math.floor(f * 6)) & 1 ? 0.18 : -0.06), 0, 0.999)), // prettier-ignore
      },
    );

    const picture = makeCanvas(SIZE.w, SIZE.h);
    const ctx = picture.getContext("2d");
    // the ropes first, then whoever came along, then the basket in front of them
    ctx.fillStyle = ROPE;
    for (let y = NECK; y < SIZE.basket + 2; y++) {
      const f = (y - NECK) / (SIZE.basket + 1 - NECK);
      for (const [from, to] of [[-5, -9], [-1.6, -3], [1.6, 3], [5, 9]]) ctx.fillRect(Math.round(CX + 0.5 + from + (to - from) * f), y, 1, 1); // prettier-ignore
    }
    ctx.drawImage(toCanvas(lined(silk, false)), 0, 0);
    if (i % 2) ctx.drawImage(animal("cat", "sit"), CX + 1 - Math.round(animal("cat", "sit").width / 2), SIZE.basket - 9);
    else for (const [dx, up] of [[-9, 5], [-1, 6]]) ctx.drawImage(animal("chick"), CX + dx, SIZE.basket - up); // prettier-ignore
    ctx.drawImage(toCanvas(lined(basket, false)), CX - 9, SIZE.basket - 1);
    return picture;
  });
