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

/**
 * Where a character's eyes are: the rows in which black (K) means eyes, and what is there while they are
 * closed. `parts` = the letters of eyes that aren't just black: the white around them, a cat's green.
 */
export const EYES = {
  __proto__: null,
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
  cow: { rows: [5, 6], lid: "W" },
  duck: { rows: [4, 5], lid: "Y" },
  pig: { rows: [4, 5], lid: "P" },
  frog: { rows: [1, 2], lid: "E", parts: "KW" },
  hen: { rows: [4, 5], lid: "W" },
  bee: { rows: [4, 5], lid: "Y" },
  sheep: { rows: [5, 6], lid: "N", parts: "KW" },
  pumpkin: { rows: [5, 6], lid: "O" },
  cat: { rows: [4, 5], lid: "k", parts: "KE" },
  carrot: { rows: [4, 5], lid: "O" },
  dog: { rows: [4, 5], lid: "f" },
  mole: { rows: [5, 6], lid: "N", parts: "KW" },
  sunflower: { rows: [3, 4], lid: "A" },
  scarecrow: { rows: [4, 5], lid: "d" },
  chat: { rows: [2, 3], lid: "W" },
};

/** Whether this letter in this row of a character is a part of its eyes. */
export const isEye = (key, y, letter) =>
  Boolean(EYES[key]?.rows.includes(y)) && (EYES[key].parts || "K").includes(letter);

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
  H: "#ffe08a", // straw, from the sun to the shade
  I: "#f7cb55",
  J: "#ecb445",
  h: "#c98727",
  z: "#85511a", // the underside of a brim
  Z: "#2b180e55", // the shadow it throws on a face
  Q: "#ffc9d3", // a pig's ears in the sun
  P: "#f9a8b8", // pig
  q: "#ee7f97",
  p: "#d9708a",
  x: "#a63a58", // nostrils, a mouth
  k: "#3a2f36", // black fur, which isn't quite black
  N: "#6a5563", // the fur of a mole
  X: "#86707e",
  F: "#f6cf94", // a dog's light coat
  f: "#e0a869",
  n: "#8a4f24", // its ears, felt, earth
  s: "#d3e0e8", // wool and feathers in the shade
  A: "#c27a35", // the heart of a sunflower
  j: "#ffb35c", // carrots and pumpkins (O) in the sun
  o: "#c8560c", // and in the shade
  l: "#c9ec86", // a frog's belly
  E: "#8fcf4d", // young leaves
  u: "#4f9a35",
  V: "#7b3f8c", // aubergine
  v: "#4f2560",
  d: "#e3bf7c", // sackcloth
  i: "#4a86c8", // dungarees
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

// Who lives and grows on the farm: animals, and vegetables with red cheeks. The order matters: players who
// don't choose get the first one on the first colour, the second on the second and so on (PLAYER_COLORS in
// ui.jsx), and like this everybody stands out from their tile, and from whoever comes next.
// prettier-ignore
export const FARM_SPRITES = {
  cow: [
    " H    ",
    " HhkkW",
    "  kkkW",
    "kkkkWW",
    "kPkWWW",
    "  WKWW",
    "  WKWW",
    "  sWWW",
    " QQQQQ",
    " PxPPP",
    "  qqqq",
  ],
  duck: [
    "    H ",
    "   HHH",
    "  HHHH",
    " YYYYY",
    " YKYYY",
    " YKYYY",
    " YYjjj",
    " YOOOO",
    " YYooo",
    "  JYYY",
    "   JJJ",
  ],
  pig: [
    "  q   ",
    " qqQQQ",
    " qqQQQ",
    "qqqPPP",
    "qqPKPP",
    "qPPKPP",
    " PPqqq",
    " Pqqxq",
    " Pqqxq",
    " qPqqq",
    "  qPPP",
  ],
  frog: [
    " EEE  ",
    "EWKWE ",
    "EWKWEl",
    "EEEEEl",
    "EEEEEE",
    "EuEEEE",
    "EEuuuu",
    " EEEEE",
    "  llll",
    "uEElll",
    "uuE   ",
  ],
  hen: [
    "   R R",
    "   RRR",
    "   WWW",
    "  WWWW",
    "  WKWW",
    "  WKWj",
    "  WWOO",
    " WWWRR",
    "WsWWWR",
    "WsWWWW",
    " Wssss",
  ],
  bee: [
    "  K   ",
    "   K  ",
    "   HHH",
    "  HYYY",
    " WYKYY",
    "WWYKYY",
    "CWYYYx",
    "CCkkkk",
    " CYYYY",
    "  kkkk",
    "    JJ",
  ],
  sheep: [
    "  WW W",
    " WWWWW",
    "WWWWWW",
    "WWsWWs",
    " sNNNN",
    "NNNWKN",
    "XNNWKN",
    " WWNNN",
    "WWWNNN",
    "WWWXPP",
    " ssWXX",
  ],
  pumpkin: [
    "    Eu",
    "   uEn",
    "  jjon",
    " jjOoj",
    "jjoOOj",
    "jOKOOO",
    "OOKOOO",
    "OPOBOO",
    "OOOOBB",
    " ooOOO",
    "  oooo",
  ],
  cat: [
    "  k   ",
    " kkk  ",
    " kPkkk",
    " kkkkk",
    "kEKEkk",
    "kEKEkk",
    "kkkkkP",
    "WkWWWk",
    " kWWkW",
    "  kWWW",
    "   kkk",
  ],
  carrot: [
    "  E  E",
    "  EE E",
    "   uEu",
    "  jjjj",
    "  jKOO",
    "  OKOO",
    "  POOB",
    "  oOOO",
    "   oOo",
    "   oOO",
    "    oO",
    "     o",
  ],
  dog: [
    "      ",
    "   FWW",
    "  FFWW",
    "nnFFWW",
    "nnfKWW",
    "nnfKWW",
    "nnWWWW",
    "nnWWKK",
    " nWWWK",
    "  sWPP",
    "   sPP",
  ],
  mole: [
    "   E E",
    "   uEu",
    "  fnnn",
    " fnBnn",
    "nnBnnB",
    " NWKNN",
    " NKKNN",
    " NNXPP",
    "QPNXPP",
    "PPNNxx",
    "  NNNN",
  ],
  sunflower: [
    "  H HH",
    " HYYYY",
    " YYAAA",
    "HYAKAA",
    " YAKAA",
    "YYPAAn",
    " YYAAA",
    " JYYYY",
    "  J JJ",
    "EE   u",
    "uEEE u",
    " uuEEu",
  ],
  scarecrow: [
    "    nn",
    "   RRR",
    "nnnnnn",
    " Hdddd",
    " JdKdd",
    " HdKdO",
    " JpdBd",
    "  dddB",
    "H  iRR",
    "JRRiii",
    "H  iiY",
    "   J H",
  ],
};

export const FARM_SPRITE_KEYS = Object.keys(FARM_SPRITES);

/** A chat that plays along in a show: a speech bubble with a face. Nobody can pick it. */
export const CHAT_SPRITE = {
  chat: [" WWWWW", "WWWWWW", "WWWKWW", "WWWKWW", "WWWWWW", "WWWKWW", "WWWWKK", " WWWWW", "    WW", "     W"],
};

/** Every character there is, by its key. (The key comes from a phone. Nothing is found under one like "constructor".) */
export const ALL_DRAWINGS = { __proto__: null, ...SPRITES, ...XMAS_SPRITES, ...FARM_SPRITES, ...CHAT_SPRITE };

/** Characters that have something on their head already (a hat, a comb, ears, leaves, a molehill): no hat for them. */
const BARE_HEADED = new Set([
  ...["santa", "reindeer", "snowman", "elf", "tree", "gift"],
  ...["frog", "hen", "bee", "sheep", "pumpkin", "cat", "carrot", "mole", "sunflower", "scarecrow"],
]);

// What every other avatar wears on its head in an edition: full rows (not mirrored).
export const HATS = {
  __proto__: null,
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
  // of straw: the brim dips a little, a blade sticks out of the green ribbon, and a shadow falls on the forehead
  farm: [
    "     HHIIJ   H ",
    "    HHIIIJh HJ ",
    "    EEEEEuuJh  ",
    "   HEEEEEuuh   ",
    " HHIIIIIIIJJJh ",
    "HIIIIIJJJJJhhhz",
    "JJhzzzzzzzzzhh ",
    " J  ZZZZZZZ  h ",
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
