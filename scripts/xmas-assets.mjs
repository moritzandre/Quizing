/* ====================================================================
   CHRISTMAS ASSETS — bakes the sounds and pictures of the Christmas quiz
   --------------------------------------------------------------------
   `npm run xmas:assets` writes public/xmas/*.wav (the melodies of
   src/data/carols.js as 8-bit chip tunes) and public/xmas/*.png (the pixel
   drawings below, for the morph round). Re-run it after changing either.
   Plain node, no dependencies; the output is the same on every run.
   ==================================================================== */

import { fileURLToPath } from "node:url";
import path from "node:path";
import { addTick, png, renderTune, seeded, wav, writeAll } from "./bake.mjs";
import { CAROLS } from "../src/data/carols.js";

const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "public", "xmas");

/** The sleigh bells on every beat of a carol. */
function sleighBells() {
  const rnd = seeded(1818);
  return (buf, when, strong) => addTick(buf, rnd, when, strong ? 0.26 : 0.13);
}

/* ---- pictures ---- */

const W = 48;
const H = 32;
const SCALE = 16;

const COLORS = {
  // icing, snow, glass, metal
  W: "#ffffff",
  w: "#dbe7f5",
  s: "#b3c7e2",
  g: "#8b9bb4",
  G: "#56657f",
  // gingerbread, wood, fur
  B: "#a9622c",
  b: "#7c421c",
  L: "#c98548",
  D: "#4a2612",
  // red, green, gold
  R: "#d62f2f",
  r: "#96191f",
  N: "#2f8f4e",
  n: "#1d6338",
  Y: "#ffd257",
  y: "#e89a1c",
  P: "#ef8fb4",
  K: "#1b1620",
  // backgrounds
  1: "#16294f",
  2: "#21407a",
  3: "#5b1f38",
  4: "#7a2b47",
  5: "#2a5b57",
  6: "#3a7a72",
  7: "#9fd0ee",
  8: "#c6e6f7",
};

/** A blank picture: `far` wall above, `near` floor from row `floor` on. */
function picture(far, near, floor) {
  const px = Array.from({ length: H }, (_, y) => Array(W).fill(y < floor ? far : near));
  const set = (x, y, c) => {
    if (c !== " " && px[y]?.[x] !== undefined) px[y][x] = c;
  };
  return {
    px,
    set,
    rect(x, y, w, h, c) {
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) set(x + i, y + j, c);
    },
    /** Paint a character grid; with `mirror` the drawing is the left half of a symmetric one. */
    stamp(rows, x, y, mirror = false) {
      rows.forEach((row, j) =>
        [...(mirror ? row + [...row].reverse().join("") : row)].forEach((c, i) => set(x + i, y + j, c)),
      );
    },
    /** Loose dots, e.g. snow or stars. */
    dots(count, c, seed, bottom = H) {
      const rnd = seeded(seed);
      for (let i = 0; i < count; i++) {
        const x = Math.floor(rnd() * W);
        const y = Math.floor(rnd() * bottom);
        set(x, y, c);
      }
    },
  };
}

function gingerbreadHouse() {
  const p = picture("3", "w", 28);
  p.dots(46, "4", 7, 28);
  p.dots(16, "W", 21, 26);
  const cane = [" RW ", "R  R", "W  W", "   R", "   W", "   R", "   W", "   R", "   W", "   R", "   W", "   R"];
  p.stamp(cane, 3, 17);
  p.stamp(
    cane.map((r) => [...r].reverse().join("")),
    41,
    17,
  );
  const half = [
    "              W",
    "             WW",
    "            WWb",
    "           WWbB",
    "          WWbBB",
    "         WWbBBB",
    "        WWbBBBB",
    "       WWbBBBWW",
    "      WWbBBBWYY",
    "     WWbBBBBWYY",
    "    WWbBBBBBBWW",
    "   WWbBBBRBBBBB",
    "  WWbBBBBBBBNBB",
    " WWWWWWWWWWWWWW",
    " W WbWWbWWbWWbW",
    "    BWBBWBBWBBW",
    "    BBBBBBBBBBB",
    "    BBWWWWWBBWW",
    "    BBWYWYWBWRR",
    "    BPWYWYWBWRR",
    "    BBWWWWWBWRR",
    "    BBWYWYWBWRR",
    "    BNWYWYWBWRY",
    "    BBWWWWWBWRR",
    "    BBBBBBBBWRR",
    "   WWWWWWWWWWWW",
  ];
  p.stamp(half, 9, 3, true);
  p.rect(0, 29, W, 1, "W");
  return p.px;
}

function snowGlobe() {
  const p = picture("5", "b", 26);
  for (let x = 0; x < W; x += 6) p.rect(x, 0, 3, 26, "6"); // striped wallpaper
  p.rect(0, 26, W, 1, "L");
  const R = 12.4;
  const cx = 23.5;
  const cy = 13;
  const inside = (x, y, r) => Math.hypot(x - cx, y - cy) < r;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (!inside(x, y, R)) continue;
      const edge = !inside(x, y, R - 1.3);
      p.set(x, y, edge ? "8" : y > 18 + Math.sin(x / 3) ? "W" : y > 12 ? "2" : "1");
    }
  const fir = ["   Y", "   n", "  nN", "  NN", " nNW", " NNN", "nNNN", "NWNN", "   b"];
  p.stamp(
    fir.map((r) => r + [...r.slice(0, 3)].reverse().join("")),
    20,
    11,
  );
  p.stamp([" W ", "WWW", "BBB", "BYB", "BBB"], 15, 15);
  for (const [x, y] of [
    [16, 7],
    [20, 5],
    [27, 6],
    [31, 9],
    [18, 11],
    [29, 13],
    [24, 8],
    [32, 14],
    [14, 12],
  ])
    p.set(x, y, "W");
  p.stamp(["  88", " 8  ", "8   ", "8   "], 15, 5); // glint on the glass
  p.stamp(["   rRRRRRRR", "  rRRRRRRRR", "  yYYYYYYYY", " rRRRRRRRRR", " rRRRRRRRRR"], 13, 24, true);
  return p.px;
}

function adventWreath() {
  const p = picture("1", "b", 27);
  p.rect(0, 27, W, 1, "L");
  p.rect(0, 28, W, 4, "B");
  const candles = [9, 18, 27, 36];
  // warm glow behind the flames
  for (let y = 0; y < 27; y++)
    for (let x = 0; x < W; x++) {
      const d = Math.min(...candles.map((c) => Math.hypot(x - c - 1, (y - 5) * 1.1)));
      if (d < 5 + ((x + y) % 2)) p.set(x, y, "2");
    }
  for (const x of candles) {
    p.stamp([" y ", " Y ", "yWy", " K "], x, 3);
    p.rect(x, 7, 3, 13, "R");
    p.rect(x + 2, 7, 1, 13, "r");
    p.stamp(["P"], x, 8);
    p.stamp(["P"], x, 9);
    p.rect(x - 1, 19, 5, 1, "Y");
  }
  // the fir wreath, seen from the side
  const rnd = seeded(24);
  for (let y = 20; y < 28; y++)
    for (let x = 2; x < W - 2; x++) {
      const bulge = Math.abs((x - 23.5) / 22) ** 5 + ((y - 23.4) / 4.4) ** 2;
      if (bulge < 1 + (rnd() - 0.5) * 0.25) p.set(x, y, rnd() < 0.55 ? "N" : "n");
    }
  for (const [x, y] of [
    [6, 23],
    [14, 25],
    [16, 22],
    [31, 22],
    [33, 25],
    [41, 23],
  ])
    p.stamp(["RR", "Rr"], x, y);
  p.stamp(["RR  RR", "RRRRRR", "RRYYRR", " RYYR ", "RR  RR", "r    r"], 21, 21);
  return p.px;
}

function iceSkate() {
  const p = picture("7", "8", 25);
  p.dots(30, "8", 3, 25);
  p.stamp(["W   W   W", "  WWWWW  "], 34, 28);
  p.stamp(["WWWWWWWW"], 3, 30);
  p.stamp(
    [
      "  LLLLLLLLL                ",
      " LLLLLLLLLLL               ",
      "  LLLLLLLLL                ",
      "  WWWWWWWRW                ",
      "  WWWWWWRWw                ",
      "  WWWWWWWRw                ",
      "  WWWWWWRWw                ",
      "  WWWWWWWRw                ",
      "  WWWWWWWRWw               ",
      "  WWWWWWWWRWw              ",
      "  WWWWWWWWWRWWw            ",
      "  WWWWWWWWWWRWWWWw         ",
      "  WWWWWWWWWWWWWWWWWWw      ",
      "  WWWWWWWWWWWWWWWWWWWw     ",
      "  wWWWWWWWWWWWWWWWWWWw     ",
      "  swwwwwwwwwwwwwwwwwws     ",
      "  DDDDDDDDDDDDDDDDDDDD     ",
      "  DDDD   GG      GG      G ",
      "  DDDD   GG      GG      GG",
      "GGGGGGGGGGGGGGGGGGGGGGGGGG ",
      " gggggggggggggggggggggggg  ",
    ],
    11,
    5,
  );
  return p.px;
}

function fireplace() {
  const p = picture("5", "b", 28);
  for (let x = 2; x < W; x += 6) p.rect(x, 0, 1, 28, "6"); // striped wallpaper
  p.rect(0, 28, W, 1, "L");
  // the chimney breast, brick by brick
  p.rect(7, 8, 34, 20, "L");
  for (let y = 8, row = 0; y < 28; y += 3, row++) {
    p.rect(7, y + 2, 34, 1, "B");
    for (let x = 9 + (row % 2) * 3; x < 41; x += 6) p.rect(x, y, 1, 2, "B");
  }
  // the hearth: a round arch, logs and a good fire
  p.stamp(
    [
      "   gggggggg",
      "  ggKKKKKKK",
      " ggKKKKKKKK",
      " gKKKKKKKKK",
      " gKKKKKKKKK",
      " gKKKKKKKKK",
      " gKKKKKKKKK",
      " gKKKKKKKKK",
      " gKKKKKKKKK",
      " gKKKKKKKKK",
      " gKKKKKKKKK",
    ],
    13,
    17,
    true,
  );
  p.stamp(
    [
      "      R       ",
      "  R  RyR   R  ",
      " RyR RyyR RyR ",
      " RyyRyYyR RyyR",
      "RyYyRyYYyRyYyR",
      "RyYYyYWYyyYYyR",
      "RyYWYYWWYYWYyR",
      " DLDDLDDDLDDL ",
      "LDDDLDDDDDLDDD",
    ],
    17,
    19,
  );
  // a mantelpiece with fir green, berries and lights
  p.rect(3, 6, 42, 1, "W");
  p.rect(3, 7, 42, 1, "s");
  const rnd = seeded(12);
  for (let x = 4; x < W - 4; x++) {
    const high = 2 + Math.round(1.2 * Math.abs(Math.sin(x * 0.42)));
    for (let y = 6 - high; y < 6; y++) p.set(x, y, rnd() < 0.55 ? "N" : "n");
  }
  for (const x of [7, 15, 23, 31, 39]) p.stamp(["RR", "Rr"], x, 4);
  for (const x of [11, 19, 27, 35]) p.set(x + 1, 4, "Y");
  // and the stockings
  const sock = (x, c, dark) =>
    p.stamp(
      ["WWWWW", "WWWWW", "ccccd", "ccccd", "ccccd", "ccccdd", "cccccccd", " ccccccd", "  ddddd"].map((row) =>
        row.replaceAll("c", c).replaceAll("d", dark),
      ),
      x,
      8,
    );
  sock(8, "R", "r");
  sock(21, "N", "n");
  sock(33, "R", "r");
  return p.px;
}

function rockingHorse() {
  const p = picture("4", "b", 27);
  for (let y = 0; y < 27; y += 6) for (let x = (y / 6) % 2 ? 3 : 0; x < W; x += 6) p.set(x + 2, y + 2, "P");
  p.rect(0, 27, W, 1, "L");
  p.stamp(
    [
      "                    LL     ",
      "                  yLLLL    ",
      "                 yyLLLLL   ",
      "                yyLLKLLLL  ",
      "                yyLLLLLLLL ",
      "               yyLLLLRRLKL ",
      "               yyLLLL LLL  ",
      "              yyLLLLL      ",
      "  yy      RRR yyLLLL       ",
      " yyyy    RRRRRyLLLLL       ",
      " yy LLLLLRRRRRLLLLLL       ",
      " yy LLLLLRRRRRLLLLLL       ",
      " y LLLLLLLRRRLLLLLLLL      ",
      "   LLLLLLLLYLLLLLLLLL      ",
      "   LLLLLLLLYLLLLLLLLL      ",
      "   BLLLLLLLYLLLLLLLB       ",
      "   BLLB          BLLB      ",
      "   BLL            LLB      ",
      "   LL              LL      ",
      "   LL              LL      ",
      "R  DD              DD   R  ",
      "RR DD              DD  RR  ",
      " RRRRRR          RRRRRRR   ",
      "   rRRRRRRRRRRRRRRRRRr     ",
      "     rrrrrrrrrrrrrrr       ",
    ],
    10,
    4,
  );
  return p.px;
}

/** What the letters of a picture stand for, as a file. */
function drawn(px) {
  const keys = Object.keys(COLORS);
  return png(
    px.map((row) => row.map((c) => keys.indexOf(c))),
    Object.values(COLORS),
    SCALE,
  );
}

/* ---- write everything ---- */

writeAll(OUT, {
  ...Object.fromEntries(
    Object.entries(CAROLS).map(([key, carol]) => [`${key}.wav`, wav(renderTune(carol, sleighBells()))]),
  ),
  "gingerbread-house.png": drawn(gingerbreadHouse()),
  "snow-globe.png": drawn(snowGlobe()),
  "advent-wreath.png": drawn(adventWreath()),
  "ice-skate.png": drawn(iceSkate()),
  "rocking-horse.png": drawn(rockingHorse()),
  "fireplace.png": drawn(fireplace()),
});
