/* ====================================================================
   PIXEL SPRITE DATA — 8-bit character grids + colour helpers
   --------------------------------------------------------------------
   Framework-free data for the avatar sprites (no JSX). Each character is
   a left-right-symmetric pixel grid, authored as its LEFT HALF (6 columns
   incl. the centre) and mirrored to a full 11-wide row at render time.
   Pixel chars: 'W' white, 'K' near-black, 'D' a dark shade of the tile
   colour, 'L' a light shade, ' ' transparent (the tile shows through).
   The characters of the other editions also use the fixed colours of PAINTS.
   The renderer (PixelSprite) lives in pixelAvatar.jsx.
   ==================================================================== */

// Each sprite = array of 6-char LEFT-half rows (col 5 is the centre column).
export const SPRITES = {
  ghost: ["   WWW", "  WWWW", " WWWWW", " WKKWW", " WKKWW", " WWWWW", " WWWWW", " WWWWW", " WWWWW", " W W W"],
  invader: ["  W   ", "   W  ", "  WWWW", " WW K ", "WWWWWW", "W WWWW", "W W   ", "   WW "],
  robot: ["     W", "   WWW", "  WWWW", " WKWWW", " WWWWW", "WWWWWW", "W WWWW", "W WWWW", "  D   "],
  alien: ["  WWWW", " WWWWW", "WWWWWW", "WKKWWW", "WWWWWW", " WWWWW", "  WWWW", "  W   "],
  slime: ["   WWW", "  WWWW", " WWWWW", " WKWWW", " WWWWW", "WWWWWW", "WWWWWW", "W WW W"],
  skull: ["  WWWW", " WWWWW", "WWWWWW", "WKKWWW", "WKKWWW", "WWWWWW", " WWWWW", " WKWKW"],
  ufo: ["   WWW", "  WLLL", "WWWWWW", "DKDKDK", " WWWWW", "  D  D"],
  heart: [" WWW  ", "WWWWWW", "WWWWWW", " WWWWW", "  WWWW", "   WWW", "    WW", "     W"],
  star: ["     W", "    WW", "WWWWWW", " WWWWW", "  WWWW", "  WWWW", " WW WW"],
  mushroom: ["  WWWW", " WWWWW", "WDWWWW", "WWWWWW", "   WWW", "   WKW", "   WWW"],
};

export const SPRITE_KEYS = Object.keys(SPRITES);

/** The rows in which black (K) means eyes, and what is there while they are closed. */
export const EYES = {
  ghost: { rows: [3, 4], lid: "W" },
  invader: { rows: [3], lid: "W" },
  robot: { rows: [3], lid: "W" },
  alien: { rows: [3], lid: "W" },
  slime: { rows: [3], lid: "W" },
  skull: { rows: [3, 4], lid: "W" },
  ufo: { rows: [3], lid: "L" }, // its portholes light up
  mushroom: { rows: [5], lid: "W" },
  santa: { rows: [5], lid: "S" },
  reindeer: { rows: [6], lid: "b" },
  snowman: { rows: [5], lid: "W" },
  elf: { rows: [6], lid: "S" },
  ginger: { rows: [3], lid: "b" },
};

/** Fixed colours for the Christmas artwork (avatars, hats, ornaments, scenery). */
export const FESTIVE = {
  W: "#ffffff", // snow
  w: "#cfe3f7", // snow in the shade
  K: "#1c1917", // near-black
  R: "#dc2626", // Santa red
  r: "#991b1b",
  G: "#16a34a", // fir green
  g: "#166534",
  Y: "#fbbf24", // gold
  y: "#b45309",
  B: "#7c4a21", // wood
  b: "#b9793f", // gingerbread, fur
  S: "#f6c9a0", // skin
  O: "#f97316", // carrot, flame
  C: "#7dd3fc", // ice
  M: "#94a3b8", // metal
  m: "#475569",
};

/** Fixed colours that only the farm's artwork needs (avatars, straw hats). */
export const RUSTIC = {
  H: "#ffe08a", // straw
  h: "#d9982c", // straw in the shade
  P: "#f9a8b8", // pig
  p: "#d9708a",
  E: "#8fcf4d", // young leaves
  V: "#7b3f8c", // aubergine
  v: "#4f2560",
};

/** Every fixed colour an avatar can be painted in. */
export const PAINTS = { ...FESTIVE, ...RUSTIC };

// Christmas characters. They are a separate list so the default avatars that are
// dealt out by index in the classic edition don't shift.
// One row per line, so the drawings stay drawings:
// prettier-ignore
export const XMAS_SPRITES = {
  santa: [
    "    RR",
    "   RRR",
    "  RRRR",
    " WWWWW",
    " WSSSS",
    " WSKSS",
    " WSSSO",
    " WWWWW",
    " WWWWr",
    "  WWWW",
    "   WWW",
  ],
  reindeer: [
    " B B  ",
    " BB   ",
    "  BB  ",
    "   bbb",
    " bbbbb",
    "  bbbb",
    "  bKbb",
    "  bbbb",
    "  bbRR",
    "  bbRR",
    "   bbb",
  ],
  snowman: [
    "   KKK",
    "   KKK",
    "  RRRR",
    " KKKKK",
    "  WWWW",
    "  WKWW",
    "  WWWO",
    "  GGGG",
    " WWWWK",
    " WWWWW",
    "  WWWK",
  ],
  elf: [
    "     Y",
    "    GG",
    "   GGG",
    "  GGGG",
    " RRRRR",
    "S SSSS",
    "SSSKSS",
    "  SSSS",
    "  SSSr",
    "  GGGG",
    " GGGGY",
  ],
  ginger: [
    "   bbb",
    "  bbbb",
    "  bbbb",
    "  bKbb",
    "  bbWW",
    "Wbbbbb",
    "WbbbbR",
    "   bbb",
    "   bbG",
    "  bbbb",
    "  WW  ",
  ],
  tree: [
    "     Y",
    "    YY",
    "     G",
    "    GG",
    "   GGR",
    "    GG",
    "   GGG",
    "  GYGG",
    "   GGG",
    "  GGGR",
    " GRGGG",
    "     B",
  ],
  penguin: [
    "   KKK",
    "  KKKK",
    "  KKKK",
    "  KWKK",
    "  KWOO",
    " KKWWO",
    " KWWWW",
    "KKWWWW",
    "K WWWW",
    "  KWWW",
    "  OO  ",
  ],
  gift: [
    "  YY  ",
    "  Y YY",
    "   YYY",
    "RRRRRY",
    "RRRRRY",
    " rrrrY",
    " RRRRY",
    " YYYYY",
    " RRRRY",
    " RRRRY",
  ],
};

export const XMAS_SPRITE_KEYS = Object.keys(XMAS_SPRITES);

// Who lives and grows on the farm.
// prettier-ignore
export const FARM_SPRITES = {};

export const FARM_SPRITE_KEYS = Object.keys(FARM_SPRITES);

/** Every character there is, by its key. */
export const ALL_DRAWINGS = { ...SPRITES, ...XMAS_SPRITES, ...FARM_SPRITES };

/** Characters that already wear something on their head: no hat for them. */
const BARE_HEADED = new Set(["santa", "reindeer", "snowman", "elf", "tree", "gift"]);

// What every other avatar wears on its head in an edition: full rows (not mirrored).
export const HATS = {
  // brim on the left, the tip flopping over to a pompom on the right
  xmas: [
    "    RRRR     ",
    "   RRRRRRR   ",
    "  RRRRRRRRR  ",
    "  RRRRRRrRRR ",
    " RRRRRRr rRRR",
    " RRRRRRr  WWW",
    "WWWWWWWWW WWW",
    "WWWWWWWWW wWw",
    " wwwwwww     ",
  ],
  // of straw, with a red ribbon
  farm: [
    "     HHHHH     ",
    "    HHHHHHh    ",
    "    HHHHHhh    ",
    "    RRRRRrr    ",
    " HHHHHHHHHHHhh ",
    "HHHHHHHHHHHHhhh",
    " hhhhhhhhhhhhh ",
  ],
};

/** Whether this character wears the hat of that edition (which may have none). */
export const wearsHat = (edition, sprite) => edition in HATS && !BARE_HEADED.has(sprite);

/** Lighten (amt>0, toward white) or darken (amt<0, toward black) a #rrggbb colour. */
export function shade(hex, amt) {
  const h = String(hex || "").replace("#", "");
  const full =
    h.length === 3
      ? h
          .split("")
          .map((c) => c + c)
          .join("")
      : h;
  const n = parseInt(full, 16);
  if (Number.isNaN(n)) return hex;
  let r = (n >> 16) & 255,
    g = (n >> 8) & 255,
    b = n & 255;
  if (amt < 0) {
    const f = 1 + amt;
    r *= f;
    g *= f;
    b *= f;
  } else {
    r += (255 - r) * amt;
    g += (255 - g) * amt;
    b += (255 - b) * amt;
  }
  const to = (v) =>
    Math.max(0, Math.min(255, Math.round(v)))
      .toString(16)
      .padStart(2, "0");
  return "#" + to(r) + to(g) + to(b);
}

/** Expand a 6-char left-half row into the full 11-char symmetric row. */
export const mirrorRow = (row) => row + [...row.slice(0, 5)].reverse().join("");
