/* ====================================================================
   BAND BITS — the small things around the band
   --------------------------------------------------------------------
   Framework-free. The sunflowers in front of the stage, the chicks and the
   owl in the audience, the banner, the lanterns, the weathercock, and what
   flies through the air: notes tied from straw, butterflies, a feather. All
   of them are painted once by day and once by night (`bandBits(time)`) and
   from then on only moved.
   ==================================================================== */

import { bayer } from "../pixelArt.js";
import { TAU, clamp, makeCanvas, pack, paintPixels, rasterise, rgb, stamp, withOutline } from "../scene/pixelTools.js"; // prettier-ignore
import { LAMP, LEAF, PARCHMENT, STRAW } from "./palette.js";
import { FLAT, LINE, createPuppet, dist, material, picture, tints } from "./bandPuppet.js";
import { PALE, PLANK, RED, STRAWY, TINWARE } from "./bandThings.js";

const PETALS = material(["#fff2a6", "#ffd94a", "#f7b52c", "#d98a1e", "#a86413"], "#7a4510");
const SEEDS = material(["#a8693a", "#7d4722", "#5a3017", "#43230f", "#351b0b"], "#2b150a");
const STEM = material([...LEAF.slice(0, 4), "#26602b"], "#1b4a26");
const CHICK = material(["#fff6bf", "#ffe46a", "#f6bd35", "#cf8c1f", "#a56a16"], "#8f5a16");
const BEAK = material(["#ffc07a", "#ff9d3c", "#d96f1e", "#a8500f", "#86400d"], "#7a3a0c");
const OWL = material(["#e6c08c", "#c4935a", "#976a3d", "#6e4828", "#54351d"], "#3b2413");
const GOLD = material(["#fff2ae", "#ffd65c", "#d99327", "#9a5f1a", "#7c4914"], "#4a2c10");
const EYES = material(["#ffffff", "#2b180e", "#ffc93a", "#e08a22", "#8a5a16"], "#3b2413");
const FLAME = material([...LAMP, "#e0701c"], "#8a3f14");
const PANE = material(["#eef8f6", "#c9e0e2", "#9dbdc6", "#7497a4", "#567785"], "#2c3b46");
const CLOTH = material([...PARCHMENT, "#b08a55"], "#8a5f34");
const SKY = material(["#a9d0f0", "#5f93cc", "#4777ae", "#365d8c", "#2a4a72"], "#22395c");
const FEATHER = material(["#e2f3ff", "#a9d0f5", "#6f9fdc", "#4873b4", "#31538c"], "#223a68");

const sheet = (w, h, x, y, paint) => {
  const p = createPuppet(w, h, x, y);
  paint(p);
  return p.cut();
};

/* ---- the sunflowers ---- */

/** A head that looks at us, `r` in size, turned by `turn`. */
const bloom = (r, turn) =>
  sheet(29, 29, 14, 14, (p) => {
    for (let layer = 0; layer < 2; layer++) {
      const n = 11;
      for (let i = 0; i < n; i++) {
        const a = ((i + layer * 0.5) / n) * TAU + turn;
        const far = layer ? r * 0.86 : r;
        p.limb(PETALS, Math.cos(a) * r * 0.42, Math.sin(a) * r * 0.42, r * 0.2, Math.cos(a) * far, Math.sin(a) * far, 0.5, layer ? 0 : 1); // prettier-ignore
      }
      p.line();
    }
    p.oval(SEEDS, 0, 0, r * 0.46, r * 0.46, 0, 0.6);
    p.line();
    p.oval(SEEDS, 0.4, 0.4, r * 0.26, r * 0.26, 0, 2);
    for (let v = -3; v <= 3; v++)
      for (let u = -3; u <= 3; u++) if ((u + v) & 1 && u * u + v * v < r) p.dot(SEEDS + 1, u, v);
    p.next();
  });

/** One that hangs its head, the neck bent over it: `deep` 0 … 1, a bit to one `side`. */
const nodding = (r, deep, side) =>
  sheet(33, 37, 16, 14, (p) => {
    const flat = 0.86 - deep * 0.34; // the deeper it looks down, the less we see of its face
    const lean = side * (0.12 + deep * 0.22);
    p.limb(STEM, 0, 8, 1.6, side * 0.5, -1, 1.6);
    p.line();
    p.oval(STEM, side * 1.4, 0, r * 0.52, r * 0.42, lean);
    p.line();
    const x = side * (1.4 + deep * 1.2);
    const y = r * (0.16 + deep * 0.42);
    for (let layer = 0; layer < 2; layer++) {
      const n = 11;
      for (let i = 0; i < n; i++) {
        const a = ((i + layer * 0.5) / n) * TAU + lean;
        const down = Math.sin(a);
        const far = (layer ? r * 0.86 : r) * (down > 0 ? 1 + deep * 0.12 : 1);
        const v = (long) => y + down * long * flat + (down > 0 ? deep * long * 0.16 : 0);
        p.limb(PETALS, x + Math.cos(a) * r * 0.42, v(r * 0.42), r * 0.2, x + Math.cos(a) * far, v(far), 0.5, (layer ? 0 : 1) + (down < -0.3 ? 0.6 * deep : 0)); // prettier-ignore
      }
      p.line();
    }
    p.oval(SEEDS, x, y + deep, r * 0.46, r * 0.46 * flat, lean, 0.8);
    p.line();
    p.oval(SEEDS, x + 0.4, y + deep + 0.8, r * 0.26, r * 0.26 * flat, lean, 2);
    p.next();
  });
/** The stalk, with leaves on both sides; the flower takes along as much of it as it needs. */
const STALK = 84;
const stalk = () =>
  sheet(27, STALK, 13, 0, (p) => {
    for (let v = 13, side = 1; v < STALK - 4; v += 14, side = -side) {
      p.limb(STEM, side * 1, v + 4, 1, side * 6, v, 3);
      p.limb(STEM, side * 6, v, 3, side * 11, v + 2, 0.8);
      p.line();
      p.stroke(STEM + 3, side * 2, v + 3, side * 9, v + 1);
      p.next();
    }
    p.tube(STEM, -1, 0, 3, STALK);
    p.line();
  });

/* ---- the audience ---- */

/** A chick that looks to one `side`. Poses: 0 standing, 1 ducking, 2 jumping, 3 asleep, 4 singing along. */
const chick = (pose, side) =>
  sheet(21, 20, 10, 18, (p) => {
    const low = pose === 1 ? 2 : pose === 3 ? 3 : 0;
    if (pose !== 3)
      for (const u of [-2, 1])
        p.stroke(BEAK + 2, u, pose === 2 ? -4 : -3 + low, u + (pose === 2 ? -side : 0), pose === 2 ? 0 : -1);
    p.next();
    p.oval(CHICK, -side * 0.6, -6.5 + low, 5.8, pose === 3 ? 4.2 : 4.9);
    p.limb(CHICK, -side * 4, -7 + low, 2, -side * 6.6, -9 + low, 1);
    p.oval(CHICK, side * 1.6, -11.5 + low * 1.4, 4.3, 4.1);
    p.line();
    p.limb(BEAK, side * 5, -11.4 + low * 1.4, 1.3, side * 7.4, -11 + low * 1.4 - (pose === 4 ? 1 : 0), 0.7);
    if (pose === 4 || pose === 2) p.limb(BEAK, side * 5, -10 + low * 1.4, 0.9, side * 6.6, -8.8, 0.7, 1);
    p.line();
    if (pose === 3) p.dot(CHICK + LINE, side > 0 ? 1 : -4, -11 + low * 1.4, 3, 1);
    else {
      p.dot(EYES + 1, side > 0 ? 2 : -4, -13 + low * 1.4, 2, 2);
      p.dot(EYES, side > 0 ? 2 : -4, -13 + low * 1.4);
    }
    p.next();
    const up = pose === 2 ? -3 : 0;
    p.limb(CHICK, -side * 1, -7 + low, 2, -side * 4.4, -6.4 + low + up * 1.5, 1.5, 0.7);
    p.line();
  });

/** Somebody lives in the loft. Looks: −1 … 1, 2 = asleep, 3 = wide awake. */
const owl = (look) =>
  sheet(19, 15, 9, 14, (p) => {
    const asleep = look === 2;
    p.oval(OWL, 0, -3, 7.4, 7);
    p.oval(OWL, 0, -7, 7, 5.4);
    p.limb(OWL, -4.5, -10, 1.8, -6, -12.4, 0.8);
    p.limb(OWL, 4.5, -10, 1.8, 6, -12.4, 0.8);
    p.line();
    for (const u of [-3.4, 3.4]) p.oval(PALE, u, -7, 3.5, 3.5);
    p.next();
    for (const side of [-1, 1]) {
      const u = side < 0 ? -5 : 2;
      if (asleep) p.dot(OWL + LINE, u, -7, 3, 1);
      else {
        p.dot(EYES + 2, u, -9, 3, 4);
        p.dot(EYES + 1, u + 1 + (Math.abs(look) === 1 ? look : 0), -8, look === 3 ? 1 : 2, 2);
      }
    }
    p.dot(EYES + 3, -1, -6, 2, 2);
    for (const [u, v] of [[-3, -2], [0, -1], [3, -2]]) p.dot(OWL + 3, u, v, 1, 1); // prettier-ignore
    p.next();
  });

// One row per line, so the drawing stays a drawing:
// prettier-ignore
const COCK = [
  ".............R.R..",
  "..HH.........RRRR.",
  ".HGGG........HGG..",
  "HGg.GG......HGKGy.",
  "Hg.HGGG.....HGGGyy",
  "g.HGg.GG...HGGGR..",
  "..Hg.HGGHHHGGGGR..",
  "..g.HGGGGGGGGGG...",
  "....GGGGGGGGGGg...",
  ".....gGGGGGGGg....",
  "......ggGGGgg.....",
  "........g.g.......",
];
/** … and the moment in which he looks straight at us, or away. */
const COCK_FRONT = ["..R..", ".RRR.", ".HGG.", ".KGK.", "..y..", ".GRg.", "HGGGg", "HGGgg", ".GGg.", "..g.."];
const slimCock = () =>
  sheet(11, 19, 5, 15, (p) => {
    p.stamp(COCK_FRONT, -2, -12, { H: GOLD, G: GOLD + 1, g: GOLD + 2, R: RED + 1, K: EYES + 1, y: BEAK + 1 });
    p.dot(GOLD + 1, -1, -2, 3, 4);
    p.line();
  });
/** The weathercock on his arrow, held in its middle; he is drawn narrower when he turns away. */
const weathercock = () =>
  sheet(31, 19, 15, 15, (p) => {
    p.stamp(COCK, -8, -14, { H: GOLD, G: GOLD + 1, g: GOLD + 2, R: RED + 1, K: EYES + 1, y: BEAK + 1 });
    p.dot(GOLD + 2, -12, -1, 23, 1);
    p.dot(GOLD + 1, 9, -3, 2, 5);
    p.dot(GOLD + 1, 11, -2, 1, 3);
    p.dot(GOLD, 12, -1);
    for (const u of [-13, -10]) {
      p.dot(GOLD + 1, u, -3, 2, 2);
      p.dot(GOLD + 2, u, 0, 2, 2);
    }
    p.line();
  });

/* ---- the lanterns ---- */

/** By day there is only a small flame behind the glass, … */
const lantern = (flame) =>
  sheet(19, 28, 9, 2, (p) => {
    p.stroke(TINWARE + 3, -4, 6, 0, 0);
    p.stroke(TINWARE + 3, 3, 6, 0, 0);
    p.line();
    p.tube(PANE, -5, 9, 10, 11, 0.4);
    p.line();
    const high = [3.4, 4.6, 4][flame];
    p.oval(FLAME, 0, 19 - high, 2.1, high, 0, 0.8);
    p.line();
    p.oval(FLAME, 0, 17.6, 1, 2, 0, FLAT);
    p.next();
    p.dot(PANE, -4, 10, 1, 5);
    p.dot(TINWARE + 3, -5, 9, 1, 11);
    p.dot(TINWARE + 4, 4, 9, 1, 11);
    p.limb(TINWARE, -3.6, 7.6, 1.8, 3.6, 7.6, 1.8);
    p.dot(TINWARE + 1, -1, 5, 2, 1);
    p.limb(TINWARE, -5, 21.6, 1.5, 5, 21.6, 1.5, 1);
    p.line();
  });
/** … and at night the glass itself shines, brighter than anything a lantern falls on. */
// prettier-ignore
const SHINING = [
  ["dccccccd", "ccbbbbcc", "cbbaabbc", "cbaffabc", "cbaffabc", "cbafwfbc", "cbfwwfbc", "cbfwwfbc", "cbafffbc", "ccbaabcc", "dccbbccd"],
  ["dccbbccd", "ccbaabcc", "cbbfabbc", "cbaffabc", "cbfffabc", "cbfwwfbc", "bafwwfab", "cbfwwfbc", "cbafffbc", "ccbaabcc", "dccbbccd"],
  ["dccccccd", "ccbbabcc", "cbbafbbc", "cbaffabc", "cbafffbc", "cbfwwfbc", "bafwwfab", "cbfwwfbc", "cbafffbc", "ccbaabcc", "dccbbccd"],
];
const SHINE = { w: "#ffffff", f: LAMP[0], a: "#ffdf8c", b: LAMP[2], c: LAMP[3], d: "#dd6b1d" };
function shining(flame) {
  const canvas = picture(lantern(flame), tints("dusk"));
  stamp(canvas.getContext("2d"), SHINING[flame], 5, 11, SHINE);
  return canvas;
}

/** Light around a lantern, in fat dithered steps. */
const GLOW = 52;
function paintGlow() {
  const glow = makeCanvas(GLOW * 2, GLOW * 2);
  const c = rgb(LAMP[2]);
  paintPixels(glow.getContext("2d"), GLOW * 2, GLOW * 2, (x, y) => {
    const near = 1 - dist(x + 0.5 - GLOW, y + 0.5 - GLOW) / GLOW;
    const step = Math.floor(clamp(near, 0, 1) ** 1.6 * 7 + bayer(x, y) * 0.95);
    return step < 1 ? 0 : pack(...c, step * 23);
  });
  return glow;
}

/* ---- the banner ---- */

// What is painted on it needs no words.
const PAINTED = {
  sun: [
    "..Y.Y.Y..",
    "Y.YYYYY.Y",
    ".YYOOOYY.",
    "YYOOOOOYY",
    ".YOOOOOY.",
    "YYOOOOOYY",
    ".YYOOOYY.",
    "Y.YYYYY.Y",
    "..Y.Y.Y..",
  ],
  note: ["...RR..", "...RRR.", "...R.R.", "...R...", "...R...", ".RRR...", "RRRR...", ".RR...."],
  pair: ["..BBBBB", "..BBBBB", "..B...B", "..B...B", "..B...B", "BBB.BBB", "BBB.BBB"],
  hoof: [".KK.KK.", "KKK.KKK", "KKK.KKK", "KKK.KKK", ".KK.KK."],
  leaf: [".GG.GG.", "GGGGGGG", ".GGGGG.", "..GGG..", ".GGGGG.", "GGG.GGG", "...g..."],
  heart: [".RR.RR.", "RRRRRRR", "RRRRRRR", ".RRRRR.", "..RRR..", "...R..."],
};
export const BANNER = { w: 148, h: 15 };
/** @param {boolean} solved Its other side is for when somebody knows the song. */
const banner = (solved) =>
  sheet(BANNER.w, BANNER.h, 0, 0, (p) => {
    const [cloth, hem, seam] = solved ? [SKY, GOLD + 1, GOLD + 1] : [CLOTH, RED + 1, SKY + 1];
    for (let x = 0; x < BANNER.w; x++) {
      // folds, and tongues along the lower edge
      const tongue = BANNER.h - 1 - Math.round(Math.abs(((x + 0.5) % 12) - 6) / 2.4);
      for (let y = 0; y < tongue; y++) p.dot(cloth + (x % 24 > 17 && bayer(x, y) < 0.4 ? 2 : 1), x, y);
      p.dot(cloth, x, 0);
      p.dot(hem, x, 2);
      p.dot(seam, x, tongue - 2);
      p.dot(cloth + 3, x, tongue - 1);
      p.dot(cloth + LINE, x, tongue);
    }
    const key = solved
      ? { Y: GOLD + 1, O: GOLD, R: RED, B: PALE }
      : { Y: GOLD + 2, O: GOLD + 1, R: RED + 1, B: SKY + 2, K: PLANK + 3, G: STEM + 2, g: STEM + 3 };
    const row = solved ? ["heart", "sun", "pair", "heart", "sun", "heart", "pair", "sun", "heart"] : ["hoof", "note", "leaf", "pair", "sun", "note", "leaf", "pair", "hoof"]; // prettier-ignore
    row.forEach((name, i) => {
      const art = PAINTED[name];
      p.stamp(art, 9 + i * 16.2 - art[0].length / 2, 7 - art.length / 2, key);
    });
  });

/* ---- what flies ---- */

/** Notes tied from straw with a bit of red twine. */
const strawNote = (kind) =>
  sheet(21, 21, 10, 14, (p) => {
    const up = kind === 1 ? -10 : -11;
    if (kind === 1) {
      p.limb(STRAWY, -2.4, 0, 1, -2.4, up, 1);
      p.limb(STRAWY, 6.6, -1.6, 1, 6.6, up - 1.4, 1);
      p.limb(STRAWY, -2.4, up, 1.7, 6.6, up - 1.4, 1.7);
      p.oval(STRAWY, -5, 0.4, 3.4, 2.6, -0.4);
      p.oval(STRAWY, 4, -1, 3.4, 2.6, -0.4);
    } else {
      p.limb(STRAWY, 1, 0, 1, 1, up, 1);
      p.limb(STRAWY, 1, up, 1.3, 5.6, up + 4, 1.5);
      p.limb(STRAWY, 5.6, up + 4, 1.5, 4.6, up + 7.5, 0.7);
      if (kind === 2) p.limb(STRAWY, 1, up + 4, 1.2, 5, up + 7.6, 1);
      p.oval(STRAWY, -2, 0.4, 4, 3, -0.4);
    }
    p.line();
    for (const u of kind === 1 ? [-6, 3] : [-3]) p.stroke(RED + 1, u, 3 - (u > 0 ? 1 : 0), u + 2, -2 - (u > 0 ? 1 : 0));
    p.next();
  });

// prettier-ignore
const WINGS = [
  [
    "....k.....k....",
    ".OOO.k...k.OOO.",
    "OOWOO.k.k.OOWOO",
    "OWWOOOkkkOOOWWO",
    "OOWOOOOkOOOOWOO",
    ".OOOOOOkOOOOOO.",
    "..oOOOOkOOOOo..",
    ".oOOWOOkOOWOOo.",
    ".oOWWOokoOWWOo.",
    "..oOOo.k.oOOo..",
    "...oo.....oo...",
  ],
  [
    ".....k...k.....",
    "...OO.k.k.OO...",
    "..OOWO.k.OWOO..",
    "..OWWOOkOOWWO..",
    "..OOWOOkOOWOO..",
    "...OOOOkOOOO...",
    "...oOOOkOOOo...",
    "...oOWOkOWOo...",
    "...oOOokoOOo...",
    "....oo.k.oo....",
    "...............",
  ],
  [
    "......k.k......",
    ".....OO.k......",
    "....OOOOk......",
    "....OWOOk......",
    "....OWWOk......",
    "....OOWOk......",
    "....oOOOk......",
    "....oOWOk......",
    ".....oOOk......",
    "......oo.......",
    "...............",
  ],
];
const FLUTTER = [["#ff9d3c", "#d3553a", "#fff3dc"], ["#7fb8f2", "#4a78b4", "#ffffff"], ["#ffe46a", "#e8a32f", "#ffffff"], ["#f9a8c4", "#d0608a", "#ffffff"]]; // prettier-ignore
const butterfly = ([O, o, W], rows) => withOutline(rasterise(rows, { O, o, W, k: "#5a3320" }), "#5a3320");

/** In winter it's a blue tit that has been sitting there; this one flies to the right. */
// prettier-ignore
const TIT = [
  [
    "......WW.......",
    ".....WWW.......",
    ".....WWWb.BB...",
    "..b..bWWbBBBB..",
    "bbbbbbbbbwKwwyy",
    ".bbbbbbYYYwY...",
    "....ccccYYY....",
    "......cccc.....",
    "...............",
  ],
  [
    "...............",
    "...............",
    "..........BB...",
    "..b..bbbbBBBB..",
    "bbbWWWWWbwKwwyy",
    ".WWWWWWbYYwY...",
    "....ccccYYY....",
    "......cccc.....",
    "...............",
  ],
  [
    "...............",
    "...............",
    "..........BB...",
    "..b..bbbbBBBB..",
    "bbbbbWWWbwKwwyy",
    ".bbbWWWbYYwY...",
    "....WWWcYYY....",
    "....WWccc......",
    "....W..........",
  ],
];
const TIT_KEY = { B: "#5a9fe8", b: "#3d72b8", W: "#9ccbfa", w: "#ffffff", Y: "#ffd94a", c: "#fff0a8", K: "#1b2a44", y: "#46506a" }; // prettier-ignore
const tit = (side) =>
  TIT.map((rows) => {
    const seen = side > 0 ? rows : rows.map((row) => [...row].reverse().join(""));
    return withOutline(rasterise(seen, TIT_KEY), "#223d66");
  });
/** … and snow lies on the flowers. */
const SNOWCAP = ["...wwwwww...", ".wwwwwwwwww.", "wwwwwwwwwwww", "wbwwbbwwwbwb", ".b..b..b..b."];

/** A bubble at somebody's nose, `r` in size: a dark line around it, a bright edge, and light that falls through. */
function bubble(r) {
  const c = makeCanvas(r * 2 + 5, r * 2 + 5);
  const mid = r + 2;
  paintPixels(c.getContext("2d"), c.width, c.height, (x, y) => {
    const d = dist(x - mid, y - mid);
    if (d > r + 1.4) return 0;
    if (d > r + 0.4) return pack(44, 78, 110, 190);
    if (d > r - 0.6) return pack(232, 249, 255, 255);
    if (r > 2 && dist(x - mid + r * 0.4, y - mid + r * 0.4) < Math.max(0.9, r * 0.28)) return pack(255, 255, 255, 255);
    return x - mid + y - mid > r * 0.5 ? pack(214, 240, 255, 170) : pack(142, 198, 234, 128);
  });
  return c;
}

/** A dandelion seed, for the light that falls in. */
const FLUFF = ["w.w.w", "wwwww", ".wWw.", "..s..", "..s..", "..k.."];

/** What the hen blows into the air with every breath she takes in her sleep, tilted to one `side` or lying flat (0). */
const feather = (side) =>
  sheet(25, 17, 12, 8, (p) => {
    const bent = (u) => 2.4 - u * u * 0.05 + (side * u) / 3; // curved like a little boat
    p.limb(FEATHER, -9, bent(-9), 0.9, -4, bent(-4), 2.7);
    p.limb(FEATHER, -4, bent(-4), 2.7, 2, bent(2), 3);
    p.limb(FEATHER, 2, bent(2), 3, 6, bent(6), 1.4);
    p.line();
    for (const u of [-6, -2, 2]) p.stroke(FEATHER + 3, u, bent(u) - 2, u - 1, bent(u) + 2);
    for (let u = -7; u < 6; u++) p.dot(FEATHER, u, bent(u));
    p.dot(FEATHER + 5, 6, bent(6), 2, 1);
    p.dot(FEATHER + 5, 8, bent(8), 2, 1);
    p.next();
  });

/* ---- */

/**
 * An album: every picture in it is painted when somebody looks at it for the first time. Nobody is asleep when a song
 * begins, and it isn't winter all year.
 * @param {Record<string, () => any>} painters
 */
function album(painters) {
  const pictures = {};
  for (const [name, paint] of Object.entries(painters)) {
    let done;
    Object.defineProperty(pictures, name, { get: () => (done ??= paint()) });
  }
  return pictures;
}

let grown = null;
/** All sunflowers there are; the smallest ones are for narrow stages. */
const plants = () =>
  (grown ??= {
    stalk: stalk(),
    heads: [7.4, 9, 10.4].map((r) =>
      album({
        open: () => [0, 1, 2, 3].map((k) => bloom(r, (k / 4) * (TAU / 11))),
        shut: () => [-1, 1].map((side) => [0, 0.5, 1].map((deep) => nodding(r, deep, side))),
      }),
    ),
  });

/** All of it, as canvases. */
function paintBits(time) {
  const night = time === "night";
  const show = (cut, light = time) => picture(cut, tints(light));
  // the lanterns hang behind what is in front of the stage, and farther out only the moon shines
  const front = night ? "dusk" : time;
  const outside = night ? "moon" : time;
  const nearAndFar = (paint, near = front) => (night ? [paint(near), paint(outside)] : Array(2).fill(paint(time)));
  return album({
    plants: () =>
      nearAndFar((light) => ({
        stalk: show(plants().stalk, light),
        heads: plants().heads.map((head) =>
          album({
            open: () => head.open.map((cut) => show(cut, light)),
            shut: () => head.shut.map((side) => side.map((cut) => show(cut, light))),
          }),
        ),
      })),
    chicks: () => {
      const cuts = [-1, 1].map((side) => [0, 1, 2, 3, 4].map((pose) => chick(pose, side)));
      return nearAndFar((light) => cuts.map((side) => side.map((cut) => show(cut, light))), time);
    },
    owl: () => [-1, 0, 1, 2, 3].map((look) => show(owl(look))),
    cock: () => show(weathercock(), outside),
    slimCock: () => show(slimCock(), outside),
    lantern: () => [0, 1, 2].map((flame) => (night ? shining(flame) : show(lantern(flame)))),
    glow: () => (night ? paintGlow() : null),
    banner: () => [false, true].map((solved) => show(banner(solved), front)),
    notes: () => [0, 1, 2].map((kind) => show(strawNote(kind))),
    butterflies: () => FLUTTER.map((tones) => WINGS.map((rows) => butterfly(tones, rows))),
    tits: () => [-1, 1].map(tit),
    snowcap: () => rasterise(SNOWCAP, night ? { w: "#a9bfd6", b: "#7690b2" } : { w: "#ffffff", b: "#cfe0f2" }),
    bubbles: () => [2, 3, 4, 5, 6, 7].map(bubble),
    feathers: () => [-1, 0, 1].map((side) => show(feather(side))),
    fluff: () => rasterise(FLUFF, { w: "rgb(255 255 255 / 0.6)", W: "#ffffff", s: night ? "#d9b98a" : "#f3e3c4", k: "#5a3a20" }), // prettier-ignore
    straw: () => STRAW.slice(0, 4),
  });
}
const albums = {};
export const bandBits = (time) => (albums[time] ??= paintBits(time));
