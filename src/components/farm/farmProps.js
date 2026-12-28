/* ====================================================================
   FARM PROPS — what lies around in the valley for one season only
   --------------------------------------------------------------------
   Framework-free. Tools, baskets and lanterns are the same on every screen,
   they come from the edition's library (things.js). This file has what tells
   the little stories of the seasons (STORIES in farmYard.js): a pot of paint
   beside a half-finished fence, a deck chair, a hen made of snow, and
   everything the scarecrow has in its wardrobe. It is painted like the
   valley itself, with palette numbers (farmBrush.js).

   `portrait` shows either kind as it looks where it stands.
   ==================================================================== */

import { TAU, clamp, seeded } from "../scene/pixelTools.js";
import {
  M,
  around,
  ball,
  curve,
  dot,
  flat,
  inLight,
  lampLight,
  limb,
  line,
  outline,
  oval,
  poly,
  print,
  print2canvas,
  rect,
  sheet,
  snowOn,
  tone,
} from "./farmBrush.js";
import { LAMP } from "./palette.js";
import { thingPicture } from "./things.js";

/* ---- two ways to make something ---- */

/** Letters for things that are printed. */
const KEY = {
  1: M.wood,
  2: M.wood + 1,
  3: M.wood + 2,
  4: M.wood + 3,
  5: M.wood + 4,
  q: M.red,
  r: M.red + 1,
  R: M.red + 2,
  Q: M.red + 3,
  o: M.orange + 1,
  O: M.orange + 2,
  0: M.orange + 3,
  h: M.yellow,
  y: M.yellow + 1,
  Y: M.yellow + 2,
  z: M.yellow + 3,
  g: M.green + 1,
  G: M.green + 2,
  n: M.green + 3,
  e: M.teal + 1,
  E: M.teal + 2,
  f: M.teal + 3,
  b: M.blue + 1,
  B: M.blue + 2,
  d: M.blue + 3,
  p: M.pink + 1,
  P: M.pink + 2,
  j: M.pink + 3,
  c: M.cloth,
  C: M.cloth + 2,
  D: M.cloth + 3,
  t: M.tin,
  i: M.tin + 1,
  T: M.tin + 2,
  k: M.tin + 3,
  u: M.bark + 1,
  U: M.bark + 2,
  K: M.coal + 2,
  l: M.coal + 1,
  L: M.coal + 4,
  a: M.straw,
  m: M.straw + 1,
  M: M.straw + 2,
  W: M.straw + 3,
  A: M.plaster + 1,
  F: M.plaster + 2,
  H: M.plaster + 3,
  "%": M.lamp,
  "*": M.lamp + 1,
  "+": M.lamp + 3,
  _: M.glass + 1,
  "=": M.glass + 2,
  "^": M.snow,
  "~": M.snow + 2,
};

/** Printed from letters. */
const printed = (letters) => (night) => {
  const rows = typeof letters === "function" ? letters(night) : letters;
  const s = sheet(Math.max(...rows.map((r) => r.length)) + 2, rows.length + 2);
  print(s, rows, 1, 1, KEY);
  return outline(s);
};
/**
 * Drawn with the brush, w × h pixels big: `paint(s, X, Y, night)`, where X counts from the left and Y up from the
 * ground.
 */
const drawn = (w, h, paint) => (night) => {
  const s = sheet(w + 2, h + 2);
  paint(
    s,
    (n) => n + 1,
    (n) => h - n,
    night,
  );
  return outline(s);
};

/* ---- parts that several things have ---- */

const wheel = (s, x, y, r) => {
  oval(s, x, y, r, r, (px, py, dx, dy) =>
    Math.hypot(dx, dy) * (r + 0.35) > r - 1.1 ? M.tin + (dx + dy < -0.4 ? 1 : 3) : 0,
  );
  for (const [dx, dy] of around(8, r - 1.5, 0.3)) line(s, x, y, x + dx, y + dy, M.wood + (dx + dy < 0 ? 1 : 2));
  ball(s, x, y, r * 0.24, M.wood + 1, 0);
};

const pumpkin = (s, x, y, r, { m = M.orange, stem = true, face = false, night = false } = {}) => {
  const ry = r * 0.78;
  oval(s, x, y - ry, r, ry, (px, py, dx, dy) => {
    const rib = Math.abs(Math.sin((dx / Math.max(0.3, Math.sqrt(1.02 - dy * dy))) * 4.6));
    return flat(m, clamp(0.3 + dx * 0.32 + dy * 0.34 + (rib < 0.34 ? 0.24 : 0), 0, 1));
  });
  if (stem) {
    dot(s, x, y - ry * 2 - 1, M.green + 3);
    dot(s, x, y - ry * 2, M.green + 2);
    dot(s, x + 1, y - ry * 2 - 1, M.green + 2);
  }
  if (!face) return;
  const glow = night ? M.lamp + 1 : M.orange + 4;
  const cy = Math.round(y - ry * 1.1);
  for (const side of [-1, 1]) print(s, [" a ", "aaa"], Math.round(x + side * r * 0.42) - 1, cy - 2, { a: glow });
  const wide = Math.round(r * 0.6);
  for (let dx = -wide; dx <= wide; dx++) {
    const up = Math.round((Math.abs(dx) / wide) * 1.6);
    dot(s, x + dx, cy + 3 - up, glow);
    if (dx % 2 === 0) dot(s, x + dx, cy + 4 - up, night ? M.lamp + 3 : glow);
  }
};

const basket = (s, x, y, w, h) =>
  rect(s, x, y - h + 1, w, h, (px, py) => {
    const [i, j] = [px - x, py - y + h - 1];
    if (j > h * 0.6 && (i === 0 || i === w - 1)) return 0;
    if (j === 0) return M.wood + (i > w * 0.7 ? 2 : 1);
    return M.wood + ((i + j) % 2 ? 2 : 1) + (i > w * 0.65 ? 1 : 0);
  });
/** The handle of a basket that is 14 pixels wide. */
const handle = (s, X, Y) =>
  limb(
    s,
    curve(
      [
        [X(1), Y(5), 0.5],
        [X(3), Y(11), 0.5],
        [X(10), Y(11), 0.5],
        [X(12), Y(5), 0.5],
      ],
      6,
    ),
    () => M.wood + 2,
  );
/** A crate, w pixels wide and as high as two or three boards. */
const crate = (s, x, y, w, h) => {
  rect(s, x, y, w, h, (px, py) => ((py - y) % 3 === 2 ? M.wood + 4 : M.wood + (px > x + w * 0.7 ? 2 : 1)));
  rect(s, x, y, 2, h, M.wood);
  rect(s, x + w - 2, y, 2, h, M.wood + 3);
};
/** A round leaf. */
const leaf = (s, x, y, r, m = M.green, from = 0) => {
  if (r > 2.2) oval(s, x + 0.4, y + 0.5, r + 0.9, r * 0.72 + 0.9, m + 4);
  oval(s, x, y, r, r * 0.72, (px, py, dx, dy) =>
    Math.abs(dy - dx * 0.4) < 0.16 ? m + 1 : flat(m, clamp(0.3 + from + dx * 0.3 + dy * 0.34, 0, 1)),
  );
};

/** A cart on two wheels, without its load. */
const cart = (s, X, Y) => {
  rect(s, X(3), Y(14), 42, 6, (x, y) => ((y - Y(14)) % 3 === 2 ? M.wood + 4 : M.wood + (x < X(16) ? 1 : 2)));
  for (const x of [3, 13, 23, 33, 43]) rect(s, X(x), Y(17), 2, 10, (px) => M.wood + (px === X(x) ? 0 : 3));
  limb(
    s,
    [
      [X(45), Y(9), 1],
      [X(50), Y(4), 0.8],
    ],
    (x, y, side) => M.wood + (side < 0 ? 1 : 3),
  );
  for (const x of [11, 35]) wheel(s, X(x), Y(6), 6.4);
};

/* ---- the things ---- */

const OWN = {
  /* in front of the house, and on its sills */
  paint: printed(["  KKKK  ", " K    K ", "iccccccT", "iiccccTk", "iCticcTk", "iitTcCTk", " itTTTk ", " iTTTkk "]),
  brush: printed(["     cc", "122iicc", "     CC"]),
  pie: printed(["    oo    ", "  oyoyoO  ", " oyoooyoO ", "oyooyoooOO", "tiiiiiiiTT", " iTTTTTkk "]),
  boots: printed(["qr  qr  ", "rR  rR  ", "rR  rR  ", "rR  rR  ", "rRr rRr ", "rRRRrRRR", "KKKKKKKK"]),
  clogs: printed([" 1   1  ", "112 112 ", "11221122", "33343334"]),
  sandals: printed([" 3  3 ", "343343", "222222"]),
  hat: printed(["   aam   ", "  ammmM  ", "  rrrRR  ", "aammmmmMM", " MMMMMWW "]),
  bench: printed([
    "11111111111111111111",
    "33333333333333333333",
    " 34              34 ",
    " 34              34 ",
    " 34              34 ",
  ]),
  nestbox: printed(["   r   ", "  qrR  ", " qrrRR ", "qrrrRRQ", " 11223 ", " 1LL23 ", " 1LL23 ", " 11223 ", " 14423 "]),
  mug: printed(["bbbB ", "bBBBB", "bBBdB", "bBBB ", " BBd "]),
  jars: printed(["1122 1122", "_rrR _ooO", "_rRR _oOO", "rrRQ ooO0", "rRRQ oOO0"]),
  jug: printed(["_yy= ", "_yyY=", "_yyY=", "_yYY ", " YYz "]),
  slices: printed(["r      r ", "rr    rr ", "rLrr rLrR", "GrrrrrrrG", " GGGGGGG "]),
  candle: printed((night) => [
    "  " + (night ? "*" : "y") + "  ",
    "  " + (night ? "+" : "Y") + "  ",
    "  c  ",
    "  C  ",
    "iiiTT",
  ]),
  skates: printed(["1   1   ", "33  33  ", "33  33  ", "3333333 ", "iiiiiii ", "i  ii  i"]),
  tulips: printed(["r  y  p ", "rR yY pP", "RR YY PP", " g  g  g", " gG gG g", "GgnGgnGg", " n  n  n"]),
  milk: printed([" bb ", " cc ", "_ccC", "_ccC", "_cCC"]),
  boletus: printed(["  122  ", " 122233", "1222334", "  AFH  ", "  AFH  "]),
  boat: printed(["    c    ", "   ccC   ", "  cccCC  ", "ccccCCCDD", " cccCCDD "]),
  packets: printed(["cccc yyyy", "crRc yoOy", "cgRc ygOy", "cccc yyyy", " 2    2  ", " 3    3  "]),
  // a bucket of water, left outside overnight, and a candle in the ice
  icelamp: printed((night) =>
    night
      ? ["  ^^^^^  ", " ^*****~ ", "^**%%**+~", "^*%%%%*+~", "^**%%**+~", "^+*%%*++~", "^++**+++~", " ^+++++~ "]
      : ["  ^^^^^  ", " ^~~~~~~ ", "^_^_y__=~", "^___Y_==~", "^_^_c__=~", "^___c_==~", "^__=C===~", " ^=====~ "],
  ),
  // lost by somebody, and put on a stake by somebody else
  mitten: printed([
    "    eeE   ",
    "   eeeEE  ",
    "   eeeEE  ",
    "   yYyYy  ",
    "eE eeeEE  ",
    "ee eeeEE  ",
    "eeeeeeEf  ",
    " eeeeEEf  ",
    "  eeeEf   ",
    "   YyYy   ",
    "   yYyY   ",
    "   YyYy   ",
    "    23    ",
    "    23    ",
    "    23    ",
    "    34    ",
    "    34    ",
  ]),
  shovel: printed([
    "   2   ",
    "   2   ",
    "   2   ",
    "   2   ",
    "   2   ",
    "   2   ",
    "   3   ",
    "   3   ",
    " bbBBd ",
    "bbbBBBd",
    "bbbBBBd",
    "bbBBBdd",
    " iiiTT ",
  ]),
  broom: printed([
    "  2  ",
    "  2  ",
    "  2  ",
    "  2  ",
    "  2  ",
    "  2  ",
    "  3  ",
    " RRQ ",
    " mMW ",
    "amMMW",
    "amMMW",
    "aMMWW",
  ]),
  // on the branch where the swing hangs in summer
  feeder: printed([
    "     5     ",
    "     5     ",
    "    ^^^    ",
    "  ^^^^^~~  ",
    " 1112233344",
    "  2     3  ",
    "  2 mMm 3  ",
    "  2mMmMM3  ",
    " 1112222333",
  ]),

  /* bigger ones */
  snowballs: drawn(17, 14, (s, X, Y) => {
    // each with a rim of its own, or the heap would melt into one
    for (const [x, y] of [
      [3, 2.5],
      [8, 2.5],
      [13, 2.5],
      [5.5, 6.5],
      [10.5, 6.5],
      [8, 10.5],
    ]) {
      oval(s, X(x), Y(y), 2.9, 2.9, M.snow + 4);
      ball(s, X(x), Y(y), 1.9, M.snow, -0.16);
    }
  }),
  molehill: drawn(15, 7, (s, X, Y) => {
    const rnd = seeded(14);
    for (let i = 0; i < 9; i++) dot(s, X(rnd() * 14), Y(rnd() * 1.4), M.soil + 1 + Math.floor(rnd() * 3));
    oval(s, X(7), Y(0), 5.6, 6.2, (x, y, a, b) =>
      b > 0.1 ? 0 : flat(M.soil, clamp(0.36 + a * 0.4 + b * 0.34 + (rnd() - 0.5) * 0.4, 0, 0.9)),
    );
  }),
  // when it freezes, the mole stays at home and heats
  molehome: drawn(21, 19, (s, X, Y, night) => {
    const rnd = seeded(14);
    rect(s, X(15), Y(15), 2, 10, (x) => M.tin + (x === X(15) ? 1 : 3));
    rect(s, X(14), Y(17), 4, 1, M.tin + 1);
    rect(s, X(15), Y(16), 2, 1, M.coal + 3);
    oval(s, X(10), Y(0), 9.4, 11, (x, y, a, b) =>
      b > 0.06 ? 0 : flat(M.soil, clamp(0.3 + a * 0.4 + b * 0.24 + (rnd() - 0.5) * 0.36, 0, 0.9)),
    );
    print(s, ["  11  ", " 1eE3 ", "1eeEE3", "1eeEE3", "1eeyE3", "1eeEE3", "1eeEE3"], X(4), Y(6), KEY);
    const [a, b] = night ? ["*", "+"] : ["_", "="];
    print(s, [" 11 ", `1${a}${a}3`, `1${a}${b}3`, " 33 "], X(12), Y(6), KEY);
  }),
  basketApples: drawn(14, 12, (s, X, Y) => {
    const rnd = seeded(3);
    handle(s, X, Y);
    for (let i = 0; i < 9; i++)
      ball(s, Math.round(X(3) + rnd() * 8), Math.round(Y(6) - rnd() * 1.7), 1.7, i % 4 ? M.red : M.yellow, 0.02);
    basket(s, X(0), Y(0), 14, 6);
  }),
  basketMushrooms: drawn(14, 12, (s, X, Y) => {
    handle(s, X, Y);
    for (const [x, y, m] of [
      [3, 6, M.wood],
      [9, 6, M.wood],
      [6, 7, M.orange],
      [11, 6, M.orange],
    ]) {
      rect(s, X(x) - 1, Y(y), 2, 3, M.plaster + 1);
      oval(s, X(x), Y(y), 2.4, 1.8, (px, py, dx, dy) => (dy > 0.3 ? 0 : m + (dx < 0 ? 0 : 1)));
    }
    basket(s, X(0), Y(0), 14, 5);
  }),
  basketCarrots: drawn(17, 11, (s, X, Y) => {
    for (const [x, y] of [
      [13, 9],
      [15, 7],
      [14, 5],
    ])
      leaf(s, X(x), Y(y), 2.2);
    for (const [x, y] of [
      [3, 8],
      [1, 6],
      [4, 5],
    ])
      limb(
        s,
        [
          [X(x), Y(y), 0.6],
          [X(x + 8), Y(y + 1), 1.8],
        ],
        (px, py, side) => M.orange + (side < -0.2 ? 1 : side < 0.5 ? 2 : 3),
      );
    basket(s, X(0), Y(0), 16, 5);
  }),
  basketCorn: drawn(17, 16, (s, X, Y) => {
    for (const [x, y] of [
      [3.4, 9],
      [12.6, 9],
      [8, 10.5],
    ]) {
      oval(s, X(x), Y(y), 2.6, 4.6, (px, py, a, b) =>
        a * a + b * b > 0.74 ? M.yellow + 4 : M.yellow + clamp(Math.round(0.6 + a + b * 0.5), 0, 2) + ((px + py) % 2),
      );
      for (const dir of [-1, 1]) leaf(s, X(x + dir * 2.4), Y(y - 3), 2);
    }
    basket(s, X(0), Y(0), 16, 6);
  }),
  crateGrapes: drawn(17, 11, (s, X, Y) => {
    const rnd = seeded(5);
    for (let i = 0; i < 30; i++) ball(s, X(2 + rnd() * 12), Y(5 + rnd() * 4), 1.2, i % 5 ? M.violet : M.green, 0.04);
    for (const x of [4, 11]) leaf(s, X(x), Y(9), 2);
    crate(s, X(0), Y(6), 17, 7);
  }),
  crateSeedlings: drawn(19, 13, (s, X, Y) => {
    for (const x of [3, 9.5, 16]) {
      rect(s, X(x), Y(8), 1, 4, M.green + 2);
      for (const [dx, y, r, from] of [
        [-1.6, 9, 1.7, 0],
        [1.6, 9, 1.7, 0.14],
        [0, 11, 1.4, 0],
      ])
        leaf(s, X(x + dx), Y(y), r, M.green, from);
    }
    crate(s, X(0), Y(5), 19, 6);
  }),
  rainbarrel: drawn(12, 15, (s, X, Y) => {
    for (let y = 0; y < 14; y++) {
      const half = 4.8 + Math.sin((y / 13) * Math.PI) * 1.2;
      for (let x = -6; x <= 6; x++) {
        if (Math.abs(x) > half) continue;
        const stave = M.plank + clamp(Math.round(1.8 + x * 0.3 + ((x + 12) % 3 === 0 ? 1 : 0)), 0, 4);
        dot(s, X(6) + x, Y(y), y === 3 || y === 10 ? M.tin + (x < -1 ? 2 : 3) : stave);
      }
    }
    oval(s, X(6), Y(13), 4.8, 1.6, (x, y, a, b) => (Math.hypot(a, b) > 0.8 ? M.plank : M.water + (a < 0 ? 1 : 2)));
  }),
  pumpkins: drawn(22, 13, (s, X, Y) => {
    pumpkin(s, X(6), Y(0), 5.5);
    pumpkin(s, X(17), Y(0), 4.4, { m: M.yellow });
    pumpkin(s, X(12), Y(-1) - 1, 3.4);
  }),
  jack: drawn(15, 14, (s, X, Y, night) => pumpkin(s, X(7), Y(0), 7, { face: true, night })),
  gourd: drawn(9, 9, (s, X, Y) => pumpkin(s, X(4), Y(0), 4)),
  leafheap: drawn(26, 12, (s, X, Y) => {
    const rnd = seeded(8);
    for (let i = 0; i < 150; i++) {
      const x = rnd() * 26;
      const high = Math.sin((x / 26) * Math.PI) ** 0.8 * 10;
      const m = [M.orange, M.red, M.yellow, M.orange, M.bark][Math.floor(rnd() * 5)];
      const y = rnd() * high;
      print(s, rnd() < 0.5 ? ["ab", "b "] : [" a", "ab"], X(x), Y(y), {
        a: m + (y > high * 0.6 ? 0 : 1),
        b: m + (y > high * 0.6 ? 1 : 2),
      });
    }
  }),
  deckchair: drawn(24, 19, (s, X, Y) => {
    const canvas = curve(
      [
        [X(3), Y(7)],
        [X(8), Y(5)],
        [X(13), Y(8)],
        [X(19), Y(17)],
      ],
      8,
    );
    for (const by of [0, 3])
      for (const [i, [x, y]] of canvas.entries()) {
        const m = Math.floor(i / 3) % 2 ? M.cloth : M.red + 1;
        for (let j = 0; j < 4; j++) dot(s, x + by + j * 0.8, y - by * 0.3 - j * 0.2, m + (by ? 1 : 0));
      }
    limb(
      s,
      [
        [X(1), Y(0), 0.8],
        [X(20), Y(18), 0.8],
      ],
      (x, y, side) => M.wood + (side < 0 ? 0 : 2),
    );
    limb(
      s,
      [
        [X(17), Y(0), 0.8],
        [X(4), Y(8), 0.8],
      ],
      (x, y, side) => M.wood + (side < 0 ? 1 : 3),
    );
  }),
  blanket: drawn(34, 9, (s, X, Y) => {
    poly(
      s,
      [
        [X(4), Y(8)],
        [X(34), Y(8)],
        [X(29), Y(0)],
        [X(0), Y(0)],
      ],
      (x, y) => {
        const a = Math.floor((x - X(4) + (y - Y(8)) * 0.6) / 4) % 2;
        const b = Math.floor((y - Y(8)) / 2) % 2;
        return a && b ? M.red + 2 : a || b ? M.red : M.cloth;
      },
    );
    print(s, ["r    r", "rrrrrr", "GrrrrG", " GGGG "], X(6), Y(6), KEY);
    print(s, [" oo oo", "ooOooO", "212121"], X(17), Y(7), KEY);
    print(s, ["_y", "_y", "_y"], X(26), Y(7), KEY);
  }),
  umbrella: drawn(24, 17, (s, X, Y) => {
    oval(s, X(11), Y(5), 11, 11, (x, y, a, b) => {
      if (b > 0.02) return 0;
      const rib = Math.floor((a / Math.max(0.24, Math.sqrt(1 - b * b)) + 1) * 2.5);
      return (rib % 2 ? M.yellow : M.blue) + clamp(Math.round(1.1 + a * 1.3 + b * 0.6), 0, 3);
    });
    for (let x = 0; x < 23; x++) if (x % 5 === 2) dot(s, X(x), Y(4), M.blue + 3);
    line(s, X(11), Y(17), X(11), Y(15), M.wood + 2);
    line(s, X(12), Y(5), X(16), Y(0), M.wood + 2);
    line(s, X(17), Y(0), X(19), Y(1), M.wood + 3);
  }),
  sledge: drawn(21, 9, (s, X, Y) => {
    line(s, X(2), Y(0), X(18), Y(0), M.tin + 1);
    line(s, X(18), Y(0), X(20), Y(3), M.tin + 1);
    for (const x of [4, 10, 15]) rect(s, X(x), Y(4), 2, 4, M.wood + 3);
    rect(s, X(1), Y(6), 18, 1, M.wood);
    rect(s, X(1), Y(5), 18, 1, M.wood + 2);
    line(s, X(19), Y(5), X(20), Y(3), M.wood + 2);
    rect(s, X(5), Y(8), 9, 2, (x) => M.red + (x < X(9) ? 1 : 2));
  }),
  snowhen: drawn(20, 20, (s, X, Y) => {
    ball(s, X(9), Y(6), 7.4, M.snow, 0.02, 6);
    ball(s, X(4), Y(11), 3.6, M.snow, -0.04);
    ball(s, X(13), Y(14), 4.4, M.snow, -0.04);
    print(s, [" rr r ", "rrRrrR", " RRRR "], X(10), Y(20), KEY);
    print(s, ["oO", "O "], X(18), Y(15), KEY);
    dot(s, X(14), Y(15), M.coal + 3);
    print(s, ["uU", " u", "Uu"], X(1), Y(16), KEY);
    line(s, X(7), Y(8), X(11), Y(6), M.snow + 3);
    line(s, X(11), Y(6), X(13), Y(9), M.snow + 3);
  }),
  kite: drawn(17, 25, (s, X, Y) => {
    poly(
      s,
      [
        [X(8), Y(24)],
        [X(15), Y(17)],
        [X(8), Y(6)],
        [X(1), Y(17)],
      ],
      (x, y) => (x < X(8) ? (y < Y(17) ? M.yellow + 1 : M.teal + 1) : y < Y(17) ? M.red + 1 : M.yellow + 2),
    );
    line(s, X(8), Y(23), X(8), Y(7), M.wood + 2);
    line(s, X(2), Y(17), X(14), Y(17), M.wood + 2);
    for (const [x, y] of [
      [7, 5],
      [8, 3],
      [10, 1],
    ])
      dot(s, X(x), Y(y), M.cloth + 2);
    print(s, ["r r", " r "], X(6), Y(4), KEY);
    print(s, ["b b", " b "], X(9), Y(1), KEY);
  }),
  // for the apples high up; the ladder of the library is one for the hayloft
  ladder: drawn(20, 52, (s, X, Y) => {
    for (let i = 0; i <= 9; i++) {
      const y = 4 + i * 5;
      const x = 4 + y * 0.17;
      line(s, X(x), Y(y), X(x + 8 - y * 0.05), Y(y), M.wood + (i % 2 ? 1 : 2));
    }
    for (const [x0, x1, m] of [
      [3, 12, 0],
      [12, 18, 1],
    ])
      limb(
        s,
        [
          [X(x0), Y(0), 0.8],
          [X(x1), Y(51), 0.7],
        ],
        (x, y, side) => M.wood + m + (side < 0 ? 0 : 2),
      );
  }),
  quilt: drawn(13, 13, (s, X, Y) => {
    const m = [M.red, M.yellow, M.blue, M.teal, M.pink];
    rect(s, X(0), Y(12), 13, 13, (x, y) => {
      const [i, j] = [Math.floor((x - X(0)) / 3.3), Math.floor((y - Y(12)) / 3.3)];
      return m[(i * 2 + j * 3) % 5] + (x > X(9) ? 2 : 1);
    });
  }),
  cartPumpkins: drawn(50, 34, (s, X, Y) => {
    for (const [x, y, r, m] of [
      [12, 15, 5, M.orange],
      [34, 15, 5, M.orange],
      [23, 15, 6, M.orange],
      [40, 14, 4, M.yellow],
      [7, 14, 3.4, M.yellow],
      [17, 20, 4.6, M.orange],
      [29, 20, 5, M.orange],
      [23, 25, 4, M.orange],
    ])
      pumpkin(s, X(x), Y(y), r, { m, stem: x % 3 > 0 });
    cart(s, X, Y);
  }),
  cartBarrels: drawn(50, 34, (s, X, Y) => {
    for (const [x, y] of [
      [12, 19],
      [24, 19],
      [36, 19],
      [18, 27],
      [30, 27],
    ])
      oval(s, X(x), Y(y), 5.6, 5.6, (px, py, a, b) => {
        if (Math.hypot(a, b) > 0.8) return M.tin + (a + b < 0 ? 2 : 3);
        return M.wood + ((px - X(x)) % 3 === 0 ? 3 : a + b < 0 ? 1 : 2);
      });
    cart(s, X, Y);
  }),
  glasshouse: drawn(50, 32, (s, X, Y, night) => {
    const rnd = seeded(14);
    // by night there is a lamp inside, and the farther from it, the darker the glass
    const lit = (x, y, shine) =>
      tone(
        M.lamp,
        clamp(0.2 + Math.hypot((x - X(29)) / 30, (y - Y(9)) / 20) * 0.7 - (shine ? 0.14 : 0), 0, 0.92),
        x,
        y,
      );
    const pane = (x, y, high) => {
      // what grows in there leans against the glass
      const plant = 7 + Math.sin(x * 0.9) * 2.4 + Math.sin(x * 0.37 + 1) * 3;
      if (high < plant) return M.green + 1 + (Math.sin(x * 1.7 + y * 2.3) > 0.2 ? 1 : 0) + (x > X(40) ? 1 : 0);
      if (night) return lit(x, y);
      return M.glass + ((x + y * 1.4) % 11 < 3 ? 0 : 1);
    };
    // the long side and its roof
    rect(s, X(16), Y(15), 33, 13, (x, y) => pane(x, y, Y(0) - y));
    poly(
      s,
      [
        [X(16), Y(15)],
        [X(8.5), Y(29)],
        [X(42), Y(29)],
        [X(49.5), Y(15)],
      ],
      (x, y) => (night ? lit(x, y, (x + y * 2) % 13 < 3) : M.glass + ((x + y * 2) % 13 < 4 ? 0 : 1)),
    );
    for (const x of [16, 24, 32, 40, 48]) {
      rect(s, X(x), Y(15), 1, 14, M.trim + (x > 30 ? 2 : 1));
      line(s, X(x), Y(15), X(x - 7.5), Y(29), M.trim + (x > 30 ? 1 : 0));
    }
    for (const y of [15, 8]) rect(s, X(16), Y(y), 34, 1, M.trim + 1);
    line(s, X(12), Y(22), X(46), Y(22), M.trim + 1);
    rect(s, X(8), Y(30), 35, 2, (x, y) => M.trim + (y === Y(30) ? 0 : 2));
    // the gable with the door
    const front = [
      [X(0), Y(0)],
      [X(0), Y(15)],
      [X(8), Y(30)],
      [X(16), Y(15)],
      [X(16), Y(0)],
    ];
    poly(s, front, (x, y) => pane(x, y, Y(0) - y));
    for (let i = 0; i < front.length - 1; i++) line(s, ...front[i], ...front[i + 1], M.trim);
    rect(s, X(0), Y(15), 17, 1, M.trim);
    rect(s, X(5), Y(14), 1, 14, M.trim);
    rect(s, X(11), Y(14), 1, 14, M.trim + 1);
    rect(s, X(5), Y(7), 6, 1, M.trim + 1);
    line(s, X(8), Y(29), X(8), Y(16), M.trim + 1);
    dot(s, X(10), Y(6), M.yellow + 1);
    rect(s, X(0), Y(2), 50, 3, (x, y) =>
      y === Y(0) || (x + (y % 2) * 2) % 5 === 0 ? M.brick + 3 : M.brick + (x < X(16) ? 0 : 1),
    );
    if (night) for (let i = 0; i < 4; i++) dot(s, X(20 + rnd() * 26), Y(5 + rnd() * 5), M.red + 1);
  }),

  scarecrow: scarecrow({ hat: "flower" }),
  scarecrowSunflower: scarecrow({ shirt: "holiday", glasses: true }),
  scarecrowHarvest: scarecrow({ shirt: "red", hat: "leaf" }),
  scarecrowSnow: scarecrow({ hat: "wool", scarf: M.orange }),
  scarecrowRain: scarecrow({ shirt: "oilskin", hat: "oilskin" }),
  scarecrowWheat: scarecrow({ shirt: "dungarees", kerchief: true }),
  scarecrowMist: scarecrow({ shirt: "coat", lamp: true }),
  scarecrowFrost: scarecrow({ shirt: "violet", hat: "muffs", scarf: M.red, mittens: true }),
};

/* ---- the scarecrow's wardrobe ---- */

const checked = (m) => (x, y, side) => m + side + (x % 4 === 0 ? 1 : 0) + (y % 4 === 0 ? 1 : 0);

/** A pixel of cloth at x/y; `side` 0 … 2 = how far it is in the shade. */
function shirtOf(name, x, y, side) {
  switch (name) {
    case "red":
      return checked(M.red)(x, y, side);
    case "violet":
      return checked(M.violet)(x, y, side);
    case "holiday": {
      const [i, j] = [(x + (Math.floor(y / 5) % 2) * 3) % 6, y % 5];
      if (i === 2 && j === 2) return M.yellow + 2;
      return (i === 2 && j > 0 && j < 4) || (j === 2 && i > 0 && i < 4) ? M.cloth + side : M.teal + 1 + side;
    }
    case "oilskin":
      return M.yellow + 1 + side;
    case "dungarees":
      if (y > 22 && x > 13 && x < 26) return M.blue + 2 + side;
      if ((x === 15 || x === 22) && y > 15) return M.blue + 2;
      return M.cloth + side + (y % 4 === 0 ? 1 : 0);
    case "coat":
      if (x > 26 && y < 19) return M.straw + 2;
      return (x * 7 + (y >> 2) * 5) % 23 < 2 ? M.wood + 1 : M.wood + 2 + side;
    default:
      return checked(M.blue + 1)(x, y, side);
  }
}

function hatOf(name) {
  switch (name) {
    case "flower":
      return ["     aam     ", "    ammmM    ", " pp ammmM    ", " pyprrRRR    ", " apmmmmmmMMM ", "MMMMMMMMMWWWW"];
    case "leaf":
      return ["     aam   o ", "    ammmM oO ", "    ammmMoO  ", "    RRRRRO   ", " aammmmmmMMM ", "MMMMMMMMMWWWW"];
    case "wool":
      return [
        "     ccC     ",
        "     cCC     ",
        "    eeeEE    ",
        "   eeeeEEf   ",
        "  ecEecEEcf  ",
        "  eeEeeEEff  ",
        " ccccccCCCCC ",
        " cCcCcCcCDCD ",
      ];
    case "oilskin":
      return [
        "             ",
        "    hyyyY    ",
        "   hyyyyYY   ",
        "   hyyyyYY   ",
        "  yyyyyyYYz  ",
        " hyyyyyyYYYz ",
        "hyyyyyyYYYYYz",
        "zzYYYYYYYzzzz",
      ];
    case "muffs":
      return [
        "             ",
        "    a m m    ",
        "    mamMm    ",
        "   eeeeeEE   ",
        "  ee     EE  ",
        "  e       E  ",
        " e         E ",
        "ppP       pPP",
        "pPP       PPj",
        "pPP       PPj",
        " Pj       Pj ",
      ];
    default:
      return ["     aam     ", "    ammmM    ", "    ammmM    ", "    rrrRR    ", " aammmmmmMMM ", "MMMMMMMMMWWWW"];
  }
}

/**
 * The scarecrow. Nobody is afraid of it, and it owns more clothes than one would think.
 * @param {object} wears `shirt`, `hat` (see above), `scarf` (its material), and `glasses`, `kerchief`, `mittens`, `lamp`
 */
function scarecrow({ shirt = "blue", hat = "straw", scarf, glasses, kerchief, mittens, lamp }) {
  return drawn(37, 42, (s, X, Y, night) => {
    limb(
      s,
      [
        [X(18), Y(0), 1],
        [X(18), Y(24), 1],
      ],
      (x, y, side) => M.wood + (side < 0 ? 2 : 3),
    );
    limb(
      s,
      [
        [X(3), Y(23), 0.9],
        [X(33), Y(24), 0.9],
      ],
      (x, y, side) => M.wood + (side < 0 ? 1 : 3),
    );
    for (const [x, dir] of [
      [5, -1],
      [31, 1],
    ])
      if (mittens) {
        ball(s, X(x + dir * 1.6), Y(22), 2.2, M.red, 0.1);
        rect(s, X(x) - (dir > 0 ? 0 : 1), Y(24), 2, 4, M.cloth + 1);
      } else
        // straw sticks out of the sleeves
        for (const j of [-2, -1, 0, 1, 2])
          line(s, X(x), Y(23 + j * 0.6), X(x + dir * 4), Y(22 + j * 1.3), M.straw + (j < 1 ? 1 : 2));
    const long = shirt === "oilskin" || shirt === "coat" ? 6 : 9;
    poly(
      s,
      [
        [X(5), Y(27)],
        [X(13), Y(27.5)],
        [X(24), Y(27.5)],
        [X(32), Y(27)],
        [X(32), Y(20)],
        [X(25), Y(19)],
        [X(25 + (9 - long) * 0.5), Y(long)],
        [X(12 - (9 - long) * 0.5), Y(long)],
        [X(12), Y(19)],
        [X(5), Y(20)],
      ],
      (x, y) => shirtOf(shirt, x, y, clamp((x > X(23) ? 1 : 0) + (y > Y(12) ? 1 : 0), 0, 2)),
    );
    if (long < 9) for (const y of [23, 18, 13]) dot(s, X(18), Y(y), shirt === "coat" ? M.yellow + 1 : M.coal + 2);
    for (let x = 12; x < 26; x += 2) dot(s, X(x), Y(long - 1), M.straw + 1 + (x % 4 ? 1 : 0));
    if (shirt !== "oilskin")
      print(s, shirt === "red" ? ["bbB", "bBB", "BBB"] : ["rrR", "rRR", "RRR"], X(20), Y(16), KEY);
    // the head, a sack with a friendly face
    ball(s, X(18), Y(31.5), 4.6, M.plaster, 0.12);
    if (glasses) print(s, ["LLLLLLLLL", " LlL LlL "], X(14), Y(33), KEY);
    else for (const x of [16, 20]) dot(s, X(x), Y(32), M.coal + 3);
    dot(s, X(18), Y(31), M.orange + 1);
    line(s, X(16), Y(29), X(20), Y(29), M.bark + 3);
    dot(s, X(15), Y(30), M.bark + 3);
    dot(s, X(21), Y(30), M.bark + 3);
    print(s, hatOf(hat), X(12), Y(40), KEY);
    if (scarf) {
      const wool = (x, y) => scarf + 1 + ((x + (y >> 1)) % 4 === 0 ? 1 : 0) + (x > X(20) ? 1 : 0);
      rect(s, X(13), Y(28), 11, 3, wool);
      limb(
        s,
        curve(
          [
            [X(21), Y(27), 1.4],
            [X(26), Y(26), 1.4],
            [X(29), Y(28), 1.4],
            [X(34), Y(26), 1.4],
          ],
          5,
        ),
        (x) => scarf + (Math.floor(x / 2) % 2 ? 1 : 3),
      );
    } else if (kerchief) print(s, ["qrrrrRRRR", " qrrRRRR ", "   rRR   "], X(14), Y(28), KEY);
    else print(s, ["m m m", " m m "], X(16), Y(27), KEY);
    // in the mist it holds a light for whoever is out there
    if (lamp) {
      const [a, b] = night ? ["*", "+"] : ["y", "Y"];
      print(s, ["  K  ", " KKK ", `K${a}${a}${b}K`, `K${a}${b}${b}K`, `K${a}${b}${b}K`, "KKKKK"], X(29), Y(21), KEY);
    }
  });
}

/* ---- the light falls on it ---- */

const FLAMES = [...LAMP, "#ffffff"];
/** Where a lantern of the library shines: these colours are only there when it is lit. */
const flamesOf = (name, weather) =>
  thingPicture(name, { ...weather, night: true }).px.map((color) => (FLAMES.includes(color) ? color : ""));

/**
 * Something as it looks where it stands: in the light of the season, and at night in that of the lamps near it.
 * @param {object} scene From farmPainter.js: `night`, `weather`, `colours` and `lamps`.
 * @param {string} name One of the things of this file, or one of THINGS in things.js.
 * @param {number} x Its middle.
 * @param {number} y The row it stands on, or the one it hangs from.
 * @param {boolean} [hangs]
 * @returns {{picture: HTMLCanvasElement, left: number, top: number, turns?: HTMLCanvasElement[]}} `turns` = the pictures
 *   of something that the wind turns
 */
export function portrait(scene, name, x, y, hangs = false) {
  if (name === "pinwheel") return pinwheel(scene, x, y);
  const { night, weather, colours, lamps } = scene;
  const own = OWN[name]?.(night);
  if (own && (weather.snow || weather.frost))
    snowOn(own, own.w > 24 ? 3 : 2, { lined: true, where: (_, j) => j < own.h - 3 });
  const piece = own || thingPicture(name, weather);
  const { w, h } = piece;
  // what is painted here has a line below its feet, too
  const [left, top] = [Math.round(x - w / 2), hangs ? y : y - h + (own ? 2 : 1)];
  const glow = night ? lampLight(w, h, lamps, left, top) : undefined;
  if (own) return { left, top, picture: print2canvas(own, colours, { glow }) };
  const flames = night && name.startsWith("lantern") ? flamesOf(name, weather) : undefined;
  return { left, top, picture: inLight(piece, colours, glow, flames) };
}

/** A pinwheel on its stick, in all its positions: after half a turn it looks the same again. */
function pinwheel({ night, colours, lamps }, x, y) {
  const [w, h] = [17, 41];
  const [left, top] = [Math.round(x - w / 2), y - h + 2];
  const glow = night ? lampLight(w, h, lamps, left, top) : undefined;
  const turns = Array.from({ length: 16 }, (_, i) => {
    const s = sheet(w, h);
    const [mx, my, r] = [8, 8, 7];
    rect(s, mx, my, 1, 32, M.wood + 1);
    rect(s, mx + 1, my, 1, 32, M.wood + 3);
    for (let wing = 0; wing < 4; wing++) {
      const a = (i / 16) * Math.PI + (wing / 4) * TAU;
      const tip = (turn, far) => [mx + 0.5 + Math.cos(a + turn) * far, my + 0.5 + Math.sin(a + turn) * far];
      const m = (wing % 2 ? M.cloth : M.red) + (Math.cos(a) + Math.sin(a) < 0.2 ? 1 : 2);
      poly(s, [[mx + 0.5, my + 0.5], tip(0, r), tip(0.9, r * 0.8)], m);
      line(s, mx, my, ...tip(0.9, r * 0.6), m + 1);
    }
    print(s, ["yy", "yY"], mx, my, KEY);
    return print2canvas(outline(s), colours, { glow });
  });
  return { left, top, picture: turns[0], turns };
}
