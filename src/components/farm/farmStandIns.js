/* ====================================================================
   FARM STAND-INS — crops and small things, until the library is there
   --------------------------------------------------------------------
   Framework-free. The valley only knows `crop(key, stage, when)` and
   `thing(name, when)`, `when` = {night, snow, frost}, which return canvases
   that stand on their bottom row, just like those of the edition's library
   (crops.js, things.js). So this file can go as soon as these have
   everything: change the import in farmPainter.js.

   One option more than the library needs: `colours` (from mixColours in
   farmBrush.js) puts a thing into the light of a season.
   ==================================================================== */

import { TAU, clamp, seeded, valueNoise } from "../scene/pixelTools.js";
import {
  M,
  around,
  at,
  ball,
  curve,
  darker,
  dot,
  flat,
  limb,
  line,
  mixColours,
  outline,
  oval,
  poly,
  print,
  print2canvas,
  rect,
  sheet,
  snowOn,
} from "./farmBrush.js";

/* ---- letters for things that are printed ---- */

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
  N: M.green + 4,
  e: M.teal + 1,
  E: M.teal + 2,
  f: M.teal + 3,
  b: M.blue + 1,
  B: M.blue + 2,
  d: M.blue + 3,
  v: M.violet + 1,
  V: M.violet + 2,
  w: M.violet + 3,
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
  s: M.stone + 1,
  S: M.stone + 2,
  Z: M.stone + 3,
  u: M.bark + 1,
  U: M.bark + 2,
  J: M.bark + 3,
  l: M.coal + 1,
  K: M.coal + 2,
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
  I: M.brick + 1,
  X: M.brick + 2,
  "?": M.soil + 1,
  "!": M.soil + 3,
};

/** A thing printed from letters, with a line around it. */
const grid = (letters) => (night) => {
  const rows = typeof letters === "function" ? letters(night) : letters;
  const s = sheet(Math.max(...rows.map((r) => r.length)) + 2, rows.length + 2);
  print(s, rows, 1, 1, KEY);
  return outline(s);
};
/**
 * A thing that is drawn, w × h pixels big: `paint(s, X, Y, night)`, where X counts from the left and Y up from the
 * ground.
 */
const drawn =
  (w, h, paint, { line: lined = true } = {}) =>
  (night) => {
    const s = sheet(w + 2, h + 2);
    paint(
      s,
      (n) => n + 1,
      (n) => h - n,
      night,
    );
    return lined ? outline(s) : s;
  };

/* ---- parts that several things have ---- */

const wheel = (s, x, y, r, { rim = M.wood, spokes = 8, tyre = M.coal, hub = M.wood + 1, thick = 1.6 } = {}) => {
  oval(s, x, y, r, r, (px, py, dx, dy) => {
    const d = Math.hypot(dx, dy) * (r + 0.35);
    if (d > r + 0.4 - thick) return tyre + (dx + dy < -0.4 ? 1 : 3);
    if (spokes) return 0;
    return rim + clamp(Math.round(1.2 + dx + dy), 0, 3);
  });
  if (spokes)
    for (const [dx, dy] of around(spokes, r - thick, 0.3)) line(s, x, y, x + dx, y + dy, rim + (dx + dy < 0 ? 1 : 2));
  ball(s, x, y, Math.max(1, r * 0.24), hub, 0);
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
  for (const side of [-1, 1]) {
    const ex = Math.round(x + side * r * 0.42);
    print(s, [" a ", "aaa"], ex - 1, cy - 2, { a: glow });
  }
  const wide = Math.round(r * 0.6);
  for (let dx = -wide; dx <= wide; dx++) {
    const up = Math.round((Math.abs(dx) / wide) * 1.6);
    dot(s, x + dx, cy + 3 - up, glow);
    if (dx % 2 === 0) dot(s, x + dx, cy + 4 - up, night ? M.lamp + 3 : glow);
  }
};

const basket = (s, x, y, w, h) => {
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const inset = j > h * 0.6 ? 1 : 0;
      if (i < inset || i >= w - inset) continue;
      dot(
        s,
        x + i,
        y - h + 1 + j,
        j === 0 ? M.wood + (i > w * 0.7 ? 2 : 1) : M.wood + ((i + j) % 2 ? 2 : 1) + (i > w * 0.65 ? 1 : 0),
      );
    }
};

const heap = (s, x, y, n, r, m, rnd, wide) => {
  for (let i = 0; i < n; i++) ball(s, Math.round(x + rnd() * wide), Math.round(y - rnd() * r), r, m, 0.02);
};

/** Someone's stalk with leaves left and right. */
const stalk = (s, x, y, high, m, lean = 0) =>
  limb(
    s,
    [
      [x, y, 0.8],
      [x + lean, y - high, 0.6],
    ],
    (px, py, side) => m + (side < 0 ? 2 : 3),
  );
/** A leaf that arches away from x/y to the side `dir`, `long` pixels, and hangs `drop` pixels at its end. */
const blade = (s, x, y, dir, long, rise, drop, m, r = 1.4) => {
  const path = curve(
    [
      [x, y],
      [x + dir * long * 0.4, y - rise],
      [x + dir * long, y - rise + drop],
    ],
    5,
  );
  const leaf = (more, paint) =>
    limb(
      s,
      path.map(([px, py], i) => [px, py, r * Math.sin(((i + 0.8) / (path.length + 0.6)) * Math.PI) + 0.3 + more]),
      paint,
    );
  // a dark rim keeps it apart from the leaves behind it
  if (r > 1.2) leaf(0.9, () => m + 4);
  leaf(
    0,
    (px, py, side, along) =>
      m + clamp((side < -0.1 ? 1 : 2) - (side < -0.5 && dir < 0 ? 1 : 0) + (along > long * 0.8 ? 1 : 0), 0, 3),
  );
};
/** A leaf like a strap: straight up and outwards, until its tip bends over. `angle` = away from upright. */
const strap = (s, x, y, angle, long, m, r) => {
  const [dx, dy] = [Math.sin(angle), Math.cos(angle)];
  const path = curve(
    [
      [x, y],
      [x + dx * long * 0.5, y - dy * long * 0.6],
      [x + dx * long * 0.86, y - dy * long * 0.92],
      [x + (dx + Math.sign(angle) * 0.34) * long, y - (dy * 0.92 - 0.16) * long],
    ],
    4,
  );
  const leaf = (more, paint) =>
    limb(
      s,
      path.map(([px, py], i) => [px, py, r * Math.min(1, (path.length - i) * 0.22) + more]),
      paint,
    );
  leaf(0.9, () => m + 4);
  leaf(0, (px, py, side) => m + (Math.abs(side) < 0.24 ? 0 : side < 0 ? 1 : 2) + (angle > 0.5 ? 1 : 0));
};
/** A round leaf seen from above. */
const pad = (s, x, y, r, m, from = 0) => {
  if (r > 2.2) oval(s, x + 0.4, y + 0.5, r + 0.9, r * 0.72 + 0.9, m + 4);
  oval(s, x, y, r, r * 0.72, (px, py, dx, dy) =>
    Math.abs(dy - dx * 0.4) < 0.16 ? m + 1 : flat(m, clamp(0.3 + from + dx * 0.3 + dy * 0.34, 0, 1)),
  );
};
/* ---- things ---- */

const THINGS = {
  /* in front of the house and on its sills */
  bucket: grid(["  KKKK  ", " K    K ", "iccccccT", "iiccccTk", "iCticcTk", "iitTcCTk", " itTTTk ", " iTTTkk "]),
  brush: grid(["     cc", "122iicc", "     CC"]),
  pie: grid(["    oo    ", "  oyoyoO  ", " oyoooyoO ", "oyooyoooOO", "tiiiiiiiTT", " iTTTTTkk "]),
  boots: grid(["qr  qr  ", "rR  rR  ", "rR  rR  ", "rR  rR  ", "rRr rRr ", "rRRRrRRR", "KKKKKKKK"]),
  clogs: grid([" 1   1  ", "112 112 ", "11221122", "33343334"]),
  sandals: grid([" 3  3 ", "343343", "222222"]),
  hat: grid(["   aam   ", "  ammmM  ", "  rrrRR  ", "aammmmmMM", " MMMMMWW "]),
  letterbox: grid([
    "             rrr",
    "  bbbbbbbbB  rrR",
    " b_bbbBbbbBB rR ",
    "bbbbbbBbbbBBBR  ",
    "bbccCbBbbbBBdR  ",
    "bLccCLBbbBBBdR  ",
    "bbbbbbBbbBBBd   ",
    "bbbbbBBbBBBdd   ",
    "BBBBBBdBBdddd   ",
    "      23        ",
    "      23        ",
    "      23        ",
    "      23        ",
    "      34        ",
    "      34        ",
  ]),
  bench: grid([
    "11111111111111111111",
    "33333333333333333333",
    " 34              34 ",
    " 34              34 ",
    " 34              34 ",
  ]),
  birdhouse: grid(["   r   ", "  qrR  ", " qrrRR ", "qrrrRRQ", " 11223 ", " 1LL23 ", " 1LL23 ", " 11223 ", " 14423 "]),
  mug: grid(["bbbB ", "bBBBB", "bBBdB", "bBBB ", " BBd "]),
  jars: grid(["1122 1122", "_rrR _ooO", "_rRR _oOO", "rrRQ ooO0", "rRRQ oOO0"]),
  jug: grid(["_yy= ", "_yyY=", "_yyY=", "_yYY ", " YYz "]),
  slices: grid(["r      r ", "rr    rr ", "rLrr rLrR", "GrrrrrrrG", " GGGGGGG "]),
  candle: grid((night) => [
    "  " + (night ? "*" : "y") + "  ",
    "  " + (night ? "+" : "Y") + "  ",
    "  c  ",
    "  C  ",
    "iiiTT",
  ]),
  skates: grid(["1   1   ", "33  33  ", "33  33  ", "3333333 ", "iiiiiii ", "i  ii  i"]),
  watercan: grid([
    "    iiii       ",
    "   i    i    tT",
    "  ttiiiiTT  tT ",
    " tiiiiiiTTktT  ",
    " tiiiiiiTTTT   ",
    " tiiiiiiTTk    ",
    " tiiiiiTTTk    ",
    " TTTTTTTTkk    ",
  ]),
  churn: grid([
    "  iiiT  ",
    "  TTTk  ",
    "   tT   ",
    "  tiTk  ",
    " tiiTTk ",
    " tiiTTk ",
    " TTTTTk ",
    " tiiTTk ",
    " tiiTTk ",
    " tiiTTk ",
    " TTTTkk ",
  ]),
  sack: grid(["  aHH   ", "   FH   ", "  AFFH  ", " AAFFFH ", "AAFFFFHH", "AFFFFFHH", "AFFFFHHH", " HHHHHH "]),
  lantern: grid((night) => {
    const [a, b] = night ? ["*", "+"] : ["y", "Y"];
    return [
      "  KKK  ",
      " K   K ",
      " lKKKK ",
      ` l${a}${a}${b}K `,
      ` l${a}${a}${b}K `,
      ` l${a}${b}${b}K `,
      " lKKKK ",
      "lKKKKKL",
    ];
  }),
  // a bucket of water, left outside overnight, and a candle in the ice
  icelamp: grid((night) =>
    night
      ? ["  ^^^^^  ", " ^*****~ ", "^**%%**+~", "^*%%%%*+~", "^**%%**+~", "^+*%%*++~", "^++**+++~", " ^+++++~ "]
      : ["  ^^^^^  ", " ^~~~~~~ ", "^_^_y__=~", "^___Y_==~", "^_^_c__=~", "^___c_==~", "^__=C===~", " ^=====~ "],
  ),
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
  // lost by somebody, and put on a stake by somebody else
  mitten: grid([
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
  boat: grid(["    c    ", "   ccC   ", "  cccCC  ", "ccccCCCDD", " cccCCDD "]),
  packets: grid(["cccc yyyy", "crRc yoOy", "cgRc ygOy", "cccc yyyy", " 2    2  ", " 3    3  "]),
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
  boletus: grid(["  122  ", " 122233", "1222334", "  AFH  ", "  AFH  "]),
  tulips: grid(["r  y  p ", "rR yY pP", "RR YY PP", " g  g  g", " gG gG g", "GgnGgnGg", " n  n  n"]),
  daisies: grid([" c    c  ", "cyc  cyc ", " c  c c  ", " g cycg  ", "gG  c Gn ", "GgnGg GnG"]),
  fork: grid([
    "  33 ",
    "  3  ",
    "  2  ",
    "  2  ",
    "  2  ",
    "  2  ",
    "  2  ",
    "  2  ",
    "  3  ",
    " iTk ",
    "i T k",
    "i T k",
    "i T k",
    "i T k",
  ]),
  shovel: grid([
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
  broom: grid([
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
  milk: grid([" bb ", " cc ", "_ccC", "_ccC", "_cCC"]),
  feeder: grid([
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

  /* bigger ones, drawn with the brush */
  basketApples: drawn(14, 12, (s, X, Y) => {
    const rnd = seeded(3);
    limb(
      s,
      curve(
        [
          [X(1), Y(5)],
          [X(3), Y(11)],
          [X(10), Y(11)],
          [X(12), Y(5)],
        ],
        6,
      ).map((p) => [...p, 0.5]),
      () => M.wood + 2,
    );
    heap(s, X(3), Y(6), 9, 1.7, M.red, rnd, 8);
    basket(s, X(0), Y(0), 14, 6);
  }),
  basketMushrooms: drawn(14, 12, (s, X, Y) => {
    limb(
      s,
      curve(
        [
          [X(1), Y(5)],
          [X(3), Y(11)],
          [X(10), Y(11)],
          [X(12), Y(5)],
        ],
        6,
      ).map((p) => [...p, 0.5]),
      () => M.wood + 2,
    );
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
      pad(s, X(x), Y(y), 2.2, M.green);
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
      for (const dir of [-1, 1]) blade(s, X(x), Y(y - 5), dir, 4, 4, 0, M.green, 1.5);
    }
    basket(s, X(0), Y(0), 16, 6);
  }),
  crateGrapes: drawn(17, 11, (s, X, Y) => {
    const rnd = seeded(5);
    for (let i = 0; i < 30; i++) ball(s, X(2 + rnd() * 12), Y(5 + rnd() * 4), 1.2, i % 5 ? M.violet : M.green, 0.04);
    for (const x of [4, 11]) pad(s, X(x), Y(9), 2, M.green);
    rect(s, X(0), Y(6), 17, 7, (x, y) => ((y - Y(6)) % 3 === 2 ? M.wood + 4 : M.wood + (x > X(12) ? 2 : 1)));
    rect(s, X(0), Y(6), 2, 7, M.wood);
    rect(s, X(15), Y(6), 2, 7, M.wood + 3);
  }),
  crateSeedlings: drawn(19, 13, (s, X, Y) => {
    for (const x of [3, 9.5, 16]) {
      stalk(s, X(x), Y(5), 3, M.green);
      pad(s, X(x - 1.6), Y(9), 1.7, M.green);
      pad(s, X(x + 1.6), Y(9), 1.7, M.green, 0.14);
      pad(s, X(x), Y(11), 1.4, M.green);
    }
    rect(s, X(0), Y(5), 19, 6, (x, y) => ((y - Y(5)) % 3 === 2 ? M.wood + 4 : M.wood + (x > X(13) ? 2 : 1)));
    rect(s, X(0), Y(5), 2, 6, M.wood);
    rect(s, X(17), Y(5), 2, 6, M.wood + 3);
  }),
  barrel: drawn(12, 15, (s, X, Y) => {
    for (let y = 0; y < 15; y++) {
      const half = 4.6 + Math.sin((y / 14) * Math.PI) * 1.4;
      for (let x = -6; x <= 6; x++)
        if (Math.abs(x) <= half)
          dot(
            s,
            X(6) + x,
            Y(y),
            y === 3 || y === 11
              ? M.tin + (x < -1 ? 2 : 3)
              : M.wood + clamp(Math.round(1.6 + x * 0.3 + ((x + 12) % 3 === 0 ? 1 : 0)), 0, 4),
          );
    }
    oval(s, X(6), Y(14), 4.4, 1.3, (x, y, a) => M.wood + (a < 0.2 ? 0 : 1));
  }),
  rainbarrel: drawn(12, 15, (s, X, Y) => {
    for (let y = 0; y < 14; y++) {
      const half = 4.8 + Math.sin((y / 13) * Math.PI) * 1.2;
      for (let x = -6; x <= 6; x++)
        if (Math.abs(x) <= half)
          dot(
            s,
            X(6) + x,
            Y(y),
            y === 3 || y === 10
              ? M.tin + (x < -1 ? 2 : 3)
              : M.plank + clamp(Math.round(1.8 + x * 0.3 + ((x + 12) % 3 === 0 ? 1 : 0)), 0, 4),
          );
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
  bale: drawn(20, 12, (s, X, Y) => {
    const n = valueNoise(seeded(4), 32);
    poly(
      s,
      [
        [X(0), Y(8)],
        [X(3), Y(11.5)],
        [X(20), Y(11.5)],
        [X(17), Y(8)],
      ],
      (x, y) => M.straw + (n(x / 2, y) > 0.5 ? 0 : 1),
    );
    rect(
      s,
      X(0),
      Y(8),
      17,
      9,
      (x, y) => M.straw + clamp(1 + (n(x / 1.6, y / 1.2) > 0.58 ? 1 : 0) + (y > Y(2) ? 1 : 0), 0, 4),
    );
    poly(
      s,
      [
        [X(17), Y(8)],
        [X(20), Y(11.5)],
        [X(20), Y(3)],
        [X(17), Y(-1)],
      ],
      (x, y) => M.straw + (n(x, y / 1.4) > 0.5 ? 2 : 3),
    );
    // brown twine: with red bands, a bale in the snow looks like a parcel
    for (const x of [4, 12]) {
      rect(s, X(x), Y(8), 1, 9, M.wood + 3);
      line(s, X(x), Y(8), X(x + 3), Y(11), M.wood + 2);
    }
  }),
  roundbale: drawn(20, 16, (s, X, Y) => {
    const n = valueNoise(seeded(6), 32);
    oval(s, X(11.5), Y(7.5), 7.6, 7.6, (x, y) => M.straw + 2 + (n(x / 2, y / 2) > 0.5 ? 1 : 0));
    rect(
      s,
      X(7),
      Y(15),
      5,
      16,
      (x, y) => M.straw + (y < Y(12) ? 0 : y < Y(4) ? 1 + (n(x / 3, y / 1.2) > 0.6 ? 1 : 0) : 2),
    );
    oval(s, X(7), Y(7.5), 7, 7.6, (x, y, a, b) => {
      const d = Math.hypot(a, b);
      const turn = (Math.atan2(b, a) / TAU + 1) % 1;
      return M.straw + ((d * 3.6 + turn) % 1 < 0.3 ? 3 : a + b < 0 ? 1 : 2) - (d > 0.88 && a + b < 0 ? 1 : 0);
    });
  }),
  stook: drawn(16, 21, (s, X, Y) => {
    const rnd = seeded(7);
    for (let i = 0; i < 26; i++) {
      const f = i / 25;
      const [x0, x1] = [X(1 + f * 14), X(4 + f * 8 + (rnd() - 0.5) * 2)];
      const top = 19 - Math.abs(f - 0.5) * 6 - rnd() * 2;
      const mid = X(8 + (f - 0.5) * 5);
      line(s, x0, Y(0), mid, Y(10), M.straw + 1 + Math.floor(f * 2.4) + (i % 3 ? 0 : 1));
      line(s, mid, Y(10), x1, Y(top), M.straw + (f < 0.5 ? 0 : 1) + (i % 3 ? 0 : 1));
      dot(s, x1, Y(top), M.straw);
      dot(s, x1 + (f < 0.5 ? -1 : 1), Y(top - 1), M.straw + 1);
    }
    rect(s, X(5), Y(11), 7, 2, (x) => M.red + (x < X(8) ? 1 : 2));
  }),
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
  rake: drawn(9, 26, (s, X, Y) => {
    limb(
      s,
      [
        [X(4), Y(25), 0.6],
        [X(4), Y(3), 0.6],
      ],
      (x, y, side) => M.wood + (side < 0 ? 1 : 2),
    );
    rect(s, X(0), Y(3), 9, 1, M.wood + 2);
    for (let i = 0; i < 9; i += 2) rect(s, X(i), Y(2), 1, 3, M.wood + 3);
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
    limb(
      s,
      [
        [X(12), Y(5), 0.5],
        [X(16), Y(0), 0.5],
      ],
      () => M.wood + 2,
    );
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
    limb(
      s,
      [
        [X(7), Y(8), 0.6],
        [X(11), Y(6), 0.6],
        [X(13), Y(9), 0.6],
      ],
      () => M.snow + 3,
    );
  }),
  igloo: drawn(30, 17, (s, X, Y, night) => {
    oval(s, X(16), Y(0), 13, 15, (x, y, a, b) => {
      if (b > 0.03) return 0;
      const row = Math.floor(-b * 4.6);
      const seam = -b * 4.6 - row < 0.2 || (Math.floor(x + row * 3) % 6 === 0 && b < 0);
      return M.snow + clamp(Math.round(0.4 + a * 1.4 + b * 0.5) + (seam ? 1 : 0), 0, 4);
    });
    oval(s, X(6), Y(0), 6, 9, (x, y, a, b) =>
      b > 0.03
        ? 0
        : Math.hypot(a, b) > 0.66
          ? M.snow + (a < 0 ? 0 : 1)
          : night
            ? M.lamp + (b < -0.3 ? 2 : 3)
            : M.snow + 5,
    );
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
  barrow: drawn(32, 17, (s, X, Y) => {
    limb(
      s,
      [
        [X(30), Y(11), 0.8],
        [X(18), Y(7), 0.9],
        [X(8), Y(4), 0.9],
      ],
      (x, y, side) => M.wood + (side < 0 ? 1 : 3),
    );
    limb(
      s,
      [
        [X(21), Y(7), 0.8],
        [X(23), Y(0), 0.7],
      ],
      () => M.wood + 3,
    );
    limb(
      s,
      [
        [X(18), Y(7), 0.8],
        [X(17), Y(0), 0.7],
      ],
      () => M.wood + 2,
    );
    poly(
      s,
      [
        [X(2), Y(15)],
        [X(25), Y(15)],
        [X(20), Y(6)],
        [X(8), Y(6)],
      ],
      (x, y) => M.teal + (y === Y(14) ? 0 : x < X(10) ? 1 : x < X(20) ? 2 : 3),
    );
    rect(s, X(1), Y(15), 25, 1, M.teal);
    wheel(s, X(5), Y(4), 4, { spokes: 5, thick: 1.4 });
  }),
  well: drawn(27, 36, (s, X, Y, night) => {
    for (const x of [4, 21]) rect(s, X(x), Y(26), 2, 20, (px) => M.wood + (px === X(x) ? 1 : 3));
    rect(s, X(4), Y(21), 19, 2, (x, y) => M.wood + (y === Y(21) ? 1 : 3));
    line(s, X(13), Y(20), X(13), Y(15), M.straw + 2);
    print(s, ["t TT", "iiTk", "iiTk"], X(11), Y(15), KEY);
    line(s, X(23), Y(21), X(25), Y(21), M.coal + 1);
    line(s, X(25), Y(21), X(25), Y(18), M.coal + 1);
    poly(
      s,
      [
        [X(0), Y(25)],
        [X(27), Y(25)],
        [X(22), Y(34)],
        [X(5), Y(34)],
      ],
      (x, y) => {
        const row = Math.floor((y - Y(34)) / 3);
        return (y - Y(34)) % 3 === 2 || (x + row * 2) % 4 === 0 ? M.barn + 3 : M.barn + 1 + (x > X(18) ? 1 : 0);
      },
    );
    rect(s, X(5), Y(35), 17, 1, M.barn);
    for (let y = 0; y < 11; y++)
      for (let x = 1; x < 26; x++) {
        const f = (x - 1) / 24;
        const row = Math.floor(y / 3);
        const joint = y % 3 === 2 || (x + row * 3) % 6 === 0;
        if (Math.abs(f - 0.5) > 0.5 - (y === 0 ? 0.08 : 0)) continue;
        dot(s, X(x), Y(y), M.stone + clamp(Math.round(0.6 + f * 1.8 + (joint ? 1 : 0)), 0, 4));
      }
    oval(s, X(13), Y(10.5), 12.4, 2.6, (x, y, a, b) =>
      Math.hypot(a, b) > 0.76 ? M.stone + (a < 0.3 ? 0 : 1) : M.hollow + 3,
    );
    // for whoever needs water after dark
    const [a, b] = night ? ["*", "+"] : ["y", "Y"];
    print(s, [" KK ", "KKKK", `K${a}${a}K`, `K${a}${b}K`, `K${b}${b}K`, "KKKK"], X(0), Y(24), KEY);
  }),
  hives: drawn(28, 18, (s, X, Y) => {
    rect(s, X(0), Y(4), 28, 2, (x, y) => M.wood + (y === Y(4) ? 1 : 3));
    for (const x of [3, 22]) rect(s, X(x), Y(2), 2, 3, M.wood + 3);
    for (const x of [7, 20]) {
      oval(s, X(x), Y(5), 5.6, 12, (px, py, a, b) =>
        b > 0.02 ? 0 : (py - Y(17)) % 3 === 2 ? M.straw + 3 : M.straw + clamp(Math.round(1 + a * 1.2), 0, 3),
      );
      rect(s, X(x) - 1, Y(7), 3, 2, M.hollow + 3);
    }
  }),
  glasshouse: drawn(50, 32, (s, X, Y, night) => {
    const rnd = seeded(14);
    const pane = (x, y, high) => {
      // what grows in there leans against the glass
      const plant = 7 + Math.sin(x * 0.9) * 2.4 + Math.sin(x * 0.37 + 1) * 3;
      if (high < plant) return M.green + 1 + (Math.sin(x * 1.7 + y * 2.3) > 0.2 ? 1 : 0) + (x > X(40) ? 1 : 0);
      if (night) return M.lamp + (high < plant + 4 ? 2 : (x + y) % 6 === 0 ? 1 : 2) + (x > X(42) ? 1 : 0);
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
      (x, y) =>
        night
          ? M.lamp + ((x + y * 2) % 13 < 3 ? 1 : 2) + (y > Y(20) ? 0 : 1)
          : M.glass + ((x + y * 2) % 13 < 4 ? 0 : 1),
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
    poly(s, front, (x, y) => pane(x + 60, y, Y(0) - y));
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
  tractor: drawn(46, 31, (s, X, Y, night) => {
    // the far wheel, then body, then what is on our side
    wheel(s, X(9), Y(5), 5, { spokes: 0, rim: M.trim, tyre: M.coal, thick: 2 });
    rect(s, X(16), Y(12), 20, 6, (x, y) => M.coal + (y < Y(9) ? 2 : 3));
    // hood, rounded at the front
    rect(s, X(5), Y(20), 20, 10, (x, y) => {
      if (x === X(5) && (y === Y(20) || y === Y(11))) return 0;
      return M.tractor + (y <= Y(19) ? 0 : y < Y(14) ? 1 : 2) + (x > X(21) ? 1 : 0);
    });
    rect(s, X(5), Y(19), 2, 8, (x, y) => (y % 2 ? M.tin + 2 : M.tin));
    for (const x of [11, 13, 15]) rect(s, X(x), Y(17), 1, 4, M.tractor + 3);
    rect(s, X(8), Y(12), 16, 1, M.trim + 1);
    rect(s, X(3), Y(18), 2, 3, night ? M.lamp + 2 : M.glass);
    // exhaust, steering wheel, seat
    rect(s, X(12), Y(29), 2, 9, (x) => M.coal + (x === X(12) ? 1 : 3));
    rect(s, X(12), Y(30), 3, 1, M.coal + 1);
    line(s, X(24), Y(20), X(27), Y(25), M.coal + 2);
    line(s, X(25), Y(26), X(29), Y(24), M.coal + 1);
    poly(
      s,
      [
        [X(33), Y(18)],
        [X(41), Y(18)],
        [X(43), Y(26)],
        [X(40), Y(26)],
        [X(39), Y(21)],
        [X(33), Y(21)],
      ],
      (x, y) => M.wood + (y < Y(22) ? 1 : 2) + (x > X(41) ? 1 : 0),
    );
    // the big wheel and its mudguard
    wheel(s, X(34), Y(10), 10.4, { spokes: 0, rim: M.trim, tyre: M.coal, hub: M.tractor, thick: 3.6 });
    for (const [dx, dy] of around(18, 10.2)) dot(s, X(34) + dx, Y(10) + dy, M.coal + 1);
    for (const [dx, dy] of around(5, 3.7, 0.4)) dot(s, X(34) + dx, Y(10) + dy, M.trim + 4);
    oval(s, X(34), Y(11), 12.6, 12.6, (x, y, a, b) =>
      b > -0.4 || Math.hypot(a, b) < 0.86 ? 0 : M.tractor + (a < -0.1 ? 0 : a < 0.4 ? 1 : 2),
    );
  }),
  cartPumpkins: drawn(50, 34, (s, X, Y) => {
    const rnd = seeded(12);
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
      pumpkin(s, X(x), Y(y), r, { m, stem: rnd() < 0.7 });
    cartBody(s, X, Y);
  }),
  cartHay: drawn(54, 40, (s, X, Y) => {
    const n = valueNoise(seeded(13), 32);
    oval(s, X(25), Y(16), 24, 20, (x, y, a, b) => {
      if (b > 0.2) return 0;
      const bump = (n(Math.atan2(b, a) * 4 + 9, 3) - 0.5) * 0.16;
      if (Math.hypot(a, b) > 0.94 + bump) return 0;
      return M.straw + clamp(Math.round(1.3 + a * 1.3 + b * 0.9 + (n(x / 2.4, y / 1.2) - 0.5) * 2.2), 0, 4);
    });
    for (let i = 0; i < 12; i++)
      line(s, X(4 + i * 3.6), Y(14 + (i % 3)), X(3 + i * 3.8), Y(10 + (i % 4)), M.straw + 1 + (i % 2));
    cartBody(s, X, Y);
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
        const d = Math.hypot(a, b);
        return d > 0.8
          ? M.tin + (a + b < 0 ? 2 : 3)
          : (px - X(x)) % 3 === 0
            ? M.wood + 3
            : M.wood + (a + b < 0 ? 1 : 2);
      });
    cartBody(s, X, Y);
  }),
  ladder: drawn(20, 52, (s, X, Y) => {
    for (let i = 0; i <= 9; i++) {
      const y = 4 + i * 5;
      const x = 4 + y * 0.17;
      line(s, X(x), Y(y), X(x + 8 - y * 0.05), Y(y), M.wood + (i % 2 ? 1 : 2));
    }
    limb(
      s,
      [
        [X(3), Y(0), 0.8],
        [X(12), Y(51), 0.7],
      ],
      (x, y, side) => M.wood + (side < 0 ? 0 : 2),
    );
    limb(
      s,
      [
        [X(12), Y(0), 0.8],
        [X(18), Y(51), 0.7],
      ],
      (x, y, side) => M.wood + (side < 0 ? 1 : 3),
    );
  }),
  quilt: drawn(13, 13, (s, X, Y) => {
    const m = [M.red, M.yellow, M.blue, M.teal, M.pink];
    rect(s, X(0), Y(12), 13, 13, (x, y) => {
      const [i, j] = [Math.floor((x - X(0)) / 3.3), Math.floor((y - Y(12)) / 3.3)];
      return m[(i * 2 + j * 3) % 5] + (x > X(9) ? 2 : 1);
    });
  }),
};

/** What the scarecrow has in its wardrobe: a pixel of cloth at x/y; `side` 0 … 2 = how far it is in the shade. */
const SHIRTS = {
  blue: (x, y, side) => M.blue + 1 + side + (x % 4 === 0 ? 1 : 0) + (y % 4 === 0 ? 1 : 0),
  red: (x, y, side) => M.red + side + (x % 4 === 0 ? 1 : 0) + (y % 4 === 0 ? 1 : 0),
  violet: (x, y, side) => M.violet + side + (x % 4 === 0 ? 1 : 0) + (y % 4 === 0 ? 1 : 0),
  holiday: (x, y, side) => {
    const [i, j] = [(x + (Math.floor(y / 5) % 2) * 3) % 6, y % 5];
    if (i === 2 && j === 2) return M.yellow + 2;
    return (i === 2 && j > 0 && j < 4) || (j === 2 && i > 0 && i < 4) ? M.cloth + side : M.teal + 1 + side;
  },
  oilskin: (x, y, side) => M.yellow + 1 + side,
  dungarees: (x, y, side) =>
    y > 22 && x > 13 && x < 26
      ? M.blue + 2 + side
      : (x === 15 || x === 22) && y > 15
        ? M.blue + 2
        : M.cloth + side + (y % 4 === 0 ? 1 : 0),
  coat: (x, y, side) =>
    x > 26 && y < 19 ? M.straw + 2 : (x * 7 + (y >> 2) * 5) % 23 < 2 ? M.wood + 1 : M.wood + 2 + side,
};
const HATS = {
  straw: ["     aam     ", "    ammmM    ", "    ammmM    ", "    rrrRR    ", " aammmmmmMMM ", "MMMMMMMMMWWWW"],
  flower: ["     aam     ", "    ammmM    ", " pp ammmM    ", " pyprrRRR    ", " apmmmmmmMMM ", "MMMMMMMMMWWWW"],
  leaf: ["     aam   o ", "    ammmM oO ", "    ammmMoO  ", "    RRRRRO   ", " aammmmmmMMM ", "MMMMMMMMMWWWW"],
  wool: [
    "     ccC     ",
    "     cCC     ",
    "    eeeEE    ",
    "   eeeeEEf   ",
    "  ecEecEEcf  ",
    "  eeEeeEEff  ",
    " ccccccCCCCC ",
    " cCcCcCcCDCD ",
  ],
  oilskin: [
    "             ",
    "    hyyyY    ",
    "   hyyyyYY   ",
    "   hyyyyYY   ",
    "  yyyyyyYYz  ",
    " hyyyyyyYYYz ",
    "hyyyyyyYYYYYz",
    "zzYYYYYYYzzzz",
  ],
  muffs: [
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
  ],
};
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
      (x, y) => SHIRTS[shirt](x, y, clamp((x > X(23) ? 1 : 0) + (y > Y(12) ? 1 : 0), 0, 2)),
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
    print(s, HATS[hat], X(12), Y(40), KEY);
    if (scarf) {
      const wool = (x, y) => scarf + 1 + ((x + (y >> 1)) % 4 === 0 ? 1 : 0) + (x > X(20) ? 1 : 0);
      rect(s, X(13), Y(28), 11, 3, wool);
      limb(
        s,
        curve(
          [
            [X(21), Y(27)],
            [X(26), Y(26)],
            [X(29), Y(28)],
            [X(34), Y(26)],
          ],
          5,
        ).map((p) => [...p, 1.4]),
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

/** The hay cart without its load. */
function cartBody(s, X, Y) {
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
  wheel(s, X(11), Y(6), 6.4, { rim: M.wood, tyre: M.tin, thick: 1.5 });
  wheel(s, X(35), Y(6), 6.4, { rim: M.wood, tyre: M.tin, thick: 1.5 });
}

/* ---- crops ---- */

/** A shoot, and a young plant: these look much the same for all of them. */
const young = (stage) =>
  drawn(13, 10, (s, X, Y) => {
    if (stage === 0) {
      blade(s, X(6), Y(0), -1, 3, 3, 1, M.green, 1.1);
      blade(s, X(6), Y(0), 1, 3, 3, 1, M.green, 1.1);
      return;
    }
    stalk(s, X(6), Y(0), 5, M.green);
    blade(s, X(6), Y(2), -1, 5, 3, 1.6, M.green, 1.4);
    blade(s, X(6), Y(2), 1, 5, 3.4, 1.6, M.green, 1.4);
    blade(s, X(6), Y(4), -1, 3, 4, 1, M.green, 1.2);
    blade(s, X(6), Y(4), 1, 3, 4, 1, M.green, 1.2);
  });

/** `paint(s, X, Y, ripe)`: half grown (ripe = 0), nearly there (1), ripe (2). [width, height, paint, how it is drawn] */
const CROPS = {
  radish: [
    17,
    19,
    (s, X, Y, ripe) => {
      for (const [tx, ty, r] of [
        [1.5, 11, 2.2],
        [14.5, 11, 2.2],
        [4.5, 15, 2.3],
        [11.5, 15.5, 2.3],
        [8, 12, 2.4],
      ]) {
        const path = (more) =>
          curve(
            [
              [X(8), Y(3)],
              [X(8 + (tx - 8) * 0.55), Y(3 + (ty - 3) * 0.62)],
              [X(tx), Y(ty)],
            ],
            5,
          ).map(([x, y], i) => [x, y, r * Math.sin(((i + 0.5) / 11.5) * Math.PI * 0.86 + 0.1) + more]);
        limb(s, path(0.8), () => M.green + 4);
        limb(s, path(0), (x, y, side) => M.green + (side < -0.2 ? 0 : side < 0.5 ? 1 : 2) + (tx > 9 ? 1 : 0));
        line(s, X(8), Y(4), X(8 + (tx - 8) * 0.7), Y(3 + (ty - 3) * 0.7), M.green + (tx > 9 ? 1 : 0));
      }
      if (ripe) {
        ball(s, X(8), Y(2), 2.6 + ripe * 0.7, M.pink, 0.24);
        dot(s, X(7), Y(3), M.pink);
        rect(s, X(5), Y(0), 7, 1, M.pink + 3);
      }
    },
  ],
  strawberry: [
    19,
    13,
    (s, X, Y, ripe) => {
      for (const [x, y, r] of [
        [5, 7, 3.4],
        [13, 7, 3.4],
        [9, 9, 3.6],
        [3, 4, 2.6],
        [16, 4, 2.6],
        [9, 5, 3],
      ])
        pad(s, X(x), Y(y), r, M.green, (x - 9) * 0.012);
      for (const [x, y] of [
        [9, 11],
        [14, 9],
      ])
        print(s, [" c ", "cyc", " c "], X(x) - 1, Y(y) - 1, KEY);
      if (ripe)
        for (const [x, y] of [
          [3, 2],
          [10, 3],
          [15, 2],
          [6, 4],
        ].slice(0, ripe * 2))
          print(s, ["rrR", "rRQ", " Q "], X(x) - 1, Y(y) - 1, KEY);
    },
  ],
  sunflower: [
    22,
    40,
    (s, X, Y, ripe) => {
      const high = 22 + ripe * 5;
      limb(
        s,
        curve(
          [
            [X(10), Y(0)],
            [X(11), Y(high * 0.5)],
            [X(10), Y(high)],
          ],
          6,
        ).map((p) => [...p, 1.1]),
        (x, y, side) => M.green + (side < 0 ? 1 : 3),
      );
      blade(s, X(11), Y(high * 0.3), -1, 8, 4, 4, M.green, 2.3);
      blade(s, X(11), Y(high * 0.42), 1, 8, 4, 4, M.green, 2.3);
      blade(s, X(11), Y(high * 0.6), -1, 6, 3, 3, M.green, 1.8);
      const [cx, cy, r] = [X(10), Y(high + 2), 4 + ripe * 1.8];
      for (const [i, [dx, dy]] of around(13, r).entries())
        limb(
          s,
          [
            [cx + dx * 0.4, cy + dy * 0.4, 1.4],
            [cx + dx * 1.12, cy + dy * 1.12, 0.9],
          ],
          () => M.yellow + clamp(Math.round(1.2 + ((dx + dy) / r) * 0.7 + (i % 2) * 0.6), 0, 3),
        );
      oval(
        s,
        cx,
        cy,
        r * 0.52,
        r * 0.5,
        (x, y, a, b) => ((x + y) % 2 ? M.bark + 2 : M.bark + 3) + (a + b < -0.5 ? -1 : 0),
      );
    },
  ],
  tomato: [
    19,
    25,
    (s, X, Y, ripe) => {
      limb(
        s,
        [
          [X(9), Y(0), 0.7],
          [X(9), Y(23), 0.6],
        ],
        (x, y, side) => M.wood + (side < 0 ? 0 : 2),
      );
      for (const [x, y, r] of [
        [5, 15, 3.6],
        [13, 14, 3.8],
        [9, 18, 3.8],
        [5, 8, 3.8],
        [13, 7, 3.6],
        [9, 11, 4],
      ])
        pad(s, X(x), Y(y), r, M.green, (x - 9) * 0.014 + (18 - y) * 0.01);
      const spots = [
        [5, 6],
        [12, 10],
        [8, 14],
        [14, 5],
        [4, 12],
      ];
      for (const [i, [x, y]] of spots.entries())
        ball(s, X(x), Y(y), ripe ? 1.9 : 1.2, ripe === 2 || (ripe && i % 2) ? M.red : M.green, 0.02);
    },
  ],
  pumpkin: [
    27,
    19,
    (s, X, Y, ripe) => {
      for (const [x, y, r] of [
        [4, 6, 3.8],
        [23, 5, 3.6],
        [8, 11, 3.6],
        [20, 11, 3.4],
      ])
        pad(s, X(x), Y(y), r, M.green, (x - 13) * 0.01);
      pumpkin(s, X(13), Y(0), 4.5 + ripe * 2.2, { m: ripe ? M.orange : M.green });
      pad(s, X(5), Y(2), 3.2, M.green, 0.06);
      line(s, X(18), Y(12), X(21), Y(9), M.green + 2);
    },
  ],
  corn: [
    25,
    40,
    (s, X, Y, ripe) => {
      const high = 23 + ripe * 4;
      limb(
        s,
        [
          [X(12), Y(0), 1.5],
          [X(12), Y(high), 0.8],
        ],
        (x, y, side) => (ripe && y > Y(9) ? M.straw : M.green) + (side < -0.1 ? 1 : 3),
      );
      // leaves rise before they hang over, and the lower ones are dry already
      for (const [y, dir, long, rise, drop] of [
        [2, -1, 10, 7, 8],
        [5, 1, 10, 7, 8],
        [10, -1, 11, 9, 8],
        [14, 1, 11, 9, 8],
        [19, -1, 9, 8, 5],
        [22, 1, 8, 7, 4],
      ])
        if (y < high) blade(s, X(12), Y(y), dir, long, rise, drop, ripe && y < 9 ? M.straw : M.green, 1.5);
      // the tassel: strands so close together that the line around them doesn't get in between
      print(s, ["  a   ", "  ma M", "a mM M", "ma mMM", " mamM ", "  mM  ", "  mM  "], X(9), Y(high + 7), KEY);
      if (ripe)
        for (const [x, y, dir] of [
          [16, 12, 1],
          [8, 17, -1],
        ].slice(0, ripe)) {
          blade(s, X(x - dir), Y(y - 1), dir, 5, 3, 1, M.green, 1.6);
          oval(s, X(x + dir * 0.6), Y(y + 3), 2.7, 4.9, (px, py, a, b) =>
            a * a + b * b > 0.72
              ? M.yellow + 4
              : M.yellow + clamp(Math.round(0.6 + a + b * 0.5), 0, 2) + ((px + py) % 2),
          );
          line(s, X(x + dir), Y(y + 8), X(x + dir * 2.4), Y(y + 10), M.red + 1);
        }
    },
  ],
  cabbage: [
    23,
    16,
    (s, X, Y, ripe) => {
      const leaf = (cx, cy, rx, ry, tone, lean) => {
        const edge = (a, b) => Math.hypot(a, b) + Math.sin(Math.atan2(b, a) * 8 + cx) * 0.06;
        oval(s, X(cx), Y(cy), rx + 1, ry + 1, (x, y, a, b) => (edge(a, b) > 1 ? 0 : M.green + 4));
        oval(s, X(cx), Y(cy), rx, ry, (x, y, a, b) => {
          const d = edge(a, b);
          if (d > 1) return 0;
          if (d > 0.8 && a + b < 0.7) return M.green + tone - 1;
          return M.green + clamp(tone + (a * 0.6 + b * 0.8 > 0.45 ? 1 : 0), 0, 4);
        });
        // a pale rib with a few veins
        const [bx, by] = [X(cx - lean * rx * 0.3), Y(cy - ry * 0.7)];
        const [tx, ty] = [X(cx + lean * rx * 0.5), Y(cy + ry * 0.66)];
        line(s, bx, by, tx, ty, M.green);
        for (const f of [0.35, 0.7])
          for (const dir of [-1, 1])
            line(
              s,
              bx + (tx - bx) * f,
              by + (ty - by) * f,
              bx + (tx - bx) * f + dir * rx * 0.44,
              by + (ty - by) * f - ry * 0.3,
              M.green + tone - 1,
            );
      };
      leaf(5, 6.5, 5, 5.4, 2, -1);
      leaf(17, 6.5, 5, 5.4, 3, 1);
      // the heart, its leaves folded over each other
      const r = 4.6 + ripe * 0.7;
      oval(s, X(11), Y(8), r + 1, r, M.green + 4);
      oval(s, X(11), Y(8), r, r - 1, (x, y, a, b) => {
        const fold =
          Math.abs(Math.hypot(a - 0.62, b + 0.3) - 0.86) < 0.09 || Math.abs(Math.hypot(a + 0.9, b - 0.3) - 1.02) < 0.08;
        const dark = a * 0.8 + b * 0.9;
        return fold ? M.green + 2 : dark < -0.86 ? M.cloth : dark < 0.36 ? M.green : M.green + 1;
      });
      leaf(7, 2.6, 5, 3.2, 1, -0.4);
      leaf(15.5, 2.4, 5, 3, 2, 0.4);
    },
  ],
  leek: [
    23,
    29,
    (s, X, Y, ripe) => {
      for (const [angle, long] of [
        [-1.12, 12],
        [1.12, 12],
        [-0.72, 16],
        [0.72, 16],
        [-0.24, 19],
        [0.3, 18],
      ])
        strap(s, X(11), Y(6 + ripe), angle, long + ripe, M.teal, 1.7);
      rect(s, X(9), Y(8 + ripe), 5, 9 + ripe, (x) => M.plaster + (x < X(11) ? 0 : x < X(13) ? 1 : 3));
      for (let i = 0; i < 4; i++) rect(s, X(9) + i, Y(8 + ripe) - 1, 1, 3 - Math.abs(i - 2), M.teal + (i < 2 ? 0 : 1));
    },
  ],
  carrot: [
    21,
    21,
    (s, X, Y, ripe) => {
      for (const [turn, long, r] of [
        [-1.05, 11, 2],
        [1.05, 11, 2],
        [-0.56, 14, 2.4],
        [0.6, 14, 2.4],
        [0.04, 16, 2.6],
      ]) {
        const [dx, dy] = [Math.sin(turn), -Math.cos(turn)];
        const plume = (more, paint) => {
          for (let q = 1; q <= long + more; q += 0.5) {
            const f = q / long;
            const [x, y] = [X(10) + dx * q * (0.8 + f * 0.24), Y(3) + dy * q * (1.04 - f * f * 0.16)];
            const half = r * Math.sin(clamp(0.2 + f * 0.8, 0, 1) * Math.PI) ** 0.7 + more;
            for (let o = -half; o <= half; o += 0.5) dot(s, x - dy * o, y + dx * o, paint(q, o));
          }
        };
        plume(0.9, () => M.green + 4);
        // leaflets in pairs, light between dark gaps
        plume(0, (q, o) =>
          Math.abs(o) < 0.5
            ? M.green
            : (q + Math.abs(o) * 0.8) % 3 < 1
              ? M.green + 3
              : M.green + (o * dy > 0 ? 1 : 2) - (turn < 0 ? 1 : 0),
        );
      }
      if (ripe) {
        oval(
          s,
          X(10),
          Y(2),
          2.6 + ripe * 0.6,
          2.6,
          (x, y, a, b) => M.orange + clamp(Math.round(1 + a + b * 0.4), 0, 3),
        );
        rect(s, X(8), Y(2), 3, 1, M.orange + 3);
        rect(s, X(7), Y(0), 7, 1, M.orange + 3);
      }
    },
  ],
  pea: [
    21,
    30,
    (s, X, Y, ripe) => {
      for (const [x0, x1] of [
        [2, 10],
        [18, 10],
        [10, 10],
      ])
        limb(
          s,
          [
            [X(x0), Y(0), 0.6],
            [X(x1), Y(28), 0.5],
          ],
          (x, y, side) => M.wood + (side < 0 ? 1 : 3),
        );
      const vine = curve(
        [
          [4, 2],
          [8, 6],
          [15, 9],
          [7, 14],
          [14, 18],
          [8, 22],
          [11, 26],
        ],
        6,
      );
      for (const [i, [x, y]] of vine.entries()) {
        dot(s, X(x), Y(y), M.green + 2);
        if (i % 2) pad(s, X(x + (i % 4 === 1 ? -2.4 : 2.4)), Y(y), 2.3, M.green, (x - 9) * 0.014);
      }
      for (const [x, y] of [
        [13, 13],
        [6, 19],
      ])
        print(s, [" c ", "ccC", " v "], X(x), Y(y), KEY);
      if (ripe)
        for (const [x, y] of [
          [4, 11],
          [15, 16],
          [7, 25],
          [16, 7],
        ].slice(0, ripe * 2))
          limb(
            s,
            [
              [X(x), Y(y), 1],
              [X(x + 1), Y(y - 4), 0.9],
            ],
            (px, py, side) => M.green + (side < 0 ? 0 : 1),
          );
    },
  ],
  wheat: [
    22,
    35,
    (s, X, Y, ripe) => {
      const m = ripe ? M.straw : M.green;
      const rnd = seeded(9);
      // a dense tuft of stalks, lower at its sides and without a line: so the plants grow together to a field
      for (let i = 0; i < 64; i++) {
        const [f, c] = [rnd(), rnd()];
        const high = 15 + rnd() * 6 + ripe - Math.abs(f - 0.5) * 9;
        line(s, X(2 + f * 17), Y(0), X(f * 21), Y(high), m + (c < 0.26 ? 1 : c < 0.72 ? 2 : 3));
      }
      // it is dark down there
      for (let x = 0; x < s.w; x++)
        for (let up = 0; up < 9; up++) {
          const c = at(s, x, Y(up));
          if (c) dot(s, x, Y(up), darker(c, up < 3 ? 2 : (x * 5 + up * 3) % 7 < 9 - up ? 1 : 0));
        }
      const ear = ([x, high, lean], tone) => {
        const [px, py] = [X(x + lean), Y(high + ripe * 1.6)];
        line(s, X(x), Y(2), px, py, m + 1 + tone);
        const spine = curve(
          [
            [px, py],
            [px + 0.6, py - 4],
            [px + 2.4, py - 7.4],
            [px + 5, py - 8],
          ],
          4,
        );
        limb(
          s,
          spine.map((p, i) => [...p, 2.1 - Math.abs(i - 5) * 0.1]),
          () => m + 4,
        );
        limb(
          s,
          spine.map((p, i) => [...p, 1.5 - Math.abs(i - 5) * 0.13]),
          (ex, ey, side, along) => m + tone + (side > 0.3 ? 1 : 0) + (Math.floor(along + side * 1.4) % 3 === 0 ? 1 : 0),
        );
        if (ripe) for (const j of [3, 6, 9]) line(s, ...spine[j], spine[j][0] + 3, spine[j][1] - 3, m + tone + 1);
      };
      for (const e of [
        [3, 19, -1],
        [9, 21, 0],
        [15, 19.5, 0],
      ])
        ear(e, 1);
      for (const e of [
        [1, 13, -1],
        [6.5, 15.5, -1],
        [12, 13.5, 0],
        [17.5, 15, 0],
      ])
        ear(e, 0);
    },
    { line: false },
  ],
  melon: [
    26,
    17,
    (s, X, Y, ripe) => {
      for (const [x, y, r] of [
        [3, 5, 3.2],
        [23, 4, 3.2],
        [6, 11, 3.2],
        [20, 11, 3.2],
      ])
        pad(s, X(x), Y(y), r, M.green, 0.22 + (x - 13) * 0.01);
      const r = 4 + ripe * 1.9;
      oval(s, X(13), Y(r * 0.82), r * 1.14 + 1, r * 0.92 + 1, M.green + 4);
      oval(s, X(13), Y(r * 0.82), r * 1.14, r * 0.92, (x, y, a, b) => {
        // dark stripes with ragged edges run from one end to the other
        const turn = a / Math.max(0.3, Math.sqrt(1.03 - b * b));
        const stripe = Math.cos(turn * 7.4 + Math.sin(y * 1.9) * 0.45) > 0.3;
        const dark = a + b * 0.9;
        if (stripe) return M.teal + (dark < -0.5 ? 2 : dark < 0.6 ? 3 : 4);
        return dark < -1.04 ? M.cloth : M.green + (dark < 0 ? 0 : dark < 0.8 ? 1 : 2);
      });
      print(s, [" y", "yY"], X(5), Y(8), KEY);
      line(s, X(17), Y(13), X(19), Y(14), M.green + 1);
      dot(s, X(20), Y(13), M.green + 1);
    },
  ],
  grape: [
    23,
    31,
    (s, X, Y, ripe) => {
      limb(
        s,
        [
          [X(4), Y(0), 0.7],
          [X(4), Y(28), 0.6],
        ],
        (x, y, side) => M.wood + (side < 0 ? 0 : 2),
      );
      limb(
        s,
        [
          [X(19), Y(0), 0.7],
          [X(19), Y(28), 0.6],
        ],
        (x, y, side) => M.wood + (side < 0 ? 1 : 3),
      );
      line(s, X(4), Y(22), X(19), Y(22), M.wood + 2);
      limb(
        s,
        curve(
          [
            [X(11), Y(0)],
            [X(10), Y(9)],
            [X(12), Y(17)],
            [X(11), Y(24)],
          ],
          5,
        ).map((p) => [...p, 1]),
        (x, y, side) => M.bark + (side < 0 ? 1 : 3),
      );
      for (const [x, y, r] of [
        [6, 24, 3.6],
        [12, 26, 3.8],
        [18, 23, 3.4],
        [3, 19, 2.8],
        [20, 18, 2.8],
        [11, 21, 3],
      ])
        pad(s, X(x), Y(y), r, M.green, (x - 11) * 0.012);
      for (const [x, y] of [
        [7, 17],
        [15, 16],
      ])
        for (const [dx, dy] of [
          [-2, 0],
          [0, 0],
          [2, 0],
          [-1, 2],
          [1, 2],
          [0, 4],
          [-1, -1],
          [1, -1],
        ])
          ball(s, X(x + dx), Y(y - dy * 1.2), 1.2, ripe ? M.violet : M.green, 0.06 + dx * 0.05);
    },
  ],
  mushroom: [
    21,
    16,
    (s, X, Y, ripe) => {
      const cap = (x, y, r, m, spots) => {
        rect(s, X(x) - 1, Y(y), 3, y + 1, (px) => M.plaster + (px === X(x) + 1 ? 3 : px === X(x) ? 1 : 0));
        oval(s, X(x), Y(y), r, r * 0.9, (px, py, a, b) =>
          b > 0.24 ? 0 : b > 0.06 ? M.plaster + 3 : m + clamp(Math.round(1.1 + a * 1.2 + b * 0.6), 0, 3),
        );
        if (spots)
          for (const [dx, dy] of [
            [-0.4, 0.4],
            [0.3, 0.6],
            [0.1, 0.24],
          ])
            dot(s, X(x) + dx * r, Y(y + dy * r), M.cloth);
      };
      if (ripe === 2) {
        cap(14, 7, 4.4, M.wood, false);
        cap(6, 9, 5, M.red, true);
        cap(17, 2, 2.4, M.red, true);
        cap(10, 2, 2.2, M.wood, false);
      } else {
        cap(15, 5 + ripe * 2, 3 + ripe * 0.6, M.red, true);
        cap(8, 3 + ripe * 1.4, 3.4 + ripe * 0.8, M.wood, false);
        cap(3, 2, 2.2, M.red, true);
        cap(13, 1.4, 1.8, M.wood, false);
      }
    },
  ],
  sprouts: [
    21,
    29,
    (s, X, Y, ripe) => {
      limb(
        s,
        [
          [X(10), Y(0), 1.6],
          [X(10), Y(20), 1.3],
        ],
        (x, y, side) => M.green + (side < 0 ? 1 : 3),
      );
      for (let row = 0; row < 5 + ripe; row++)
        for (const [i, dx] of [-3, 0, 3].entries())
          ball(s, X(10 + dx + (row % 2 ? 0.6 : -0.6)), Y(2 + row * 2.6), 1.5, M.green, i * 0.1 - 0.02);
      for (const [x, y, r] of [
        [4, 20, 3.5],
        [16, 20, 3.5],
        [6, 24, 3.4],
        [14, 24, 3.3],
        [10, 22, 3.8],
        [10, 26, 2.8],
      ])
        pad(s, X(x), Y(y), r, M.teal, (x - 10) * 0.018);
    },
  ],
  hellebore: [
    21,
    16,
    (s, X, Y, ripe) => {
      for (const [dir, long, rise, drop] of [
        [-1, 9, 4, 3],
        [1, 9, 4, 3],
        [-1, 7, 7, 3],
        [1, 7, 7, 3],
        [-1, 4, 8, 2],
        [1, 4, 8, 2],
      ])
        blade(s, X(10), Y(1), dir, long, rise, drop, M.fir, 1.9);
      for (const [x, y] of [
        [6, 10],
        [14, 10],
        [10, 13],
      ].slice(0, 1 + ripe)) {
        for (const [dx, dy] of around(5, 2.3, -Math.PI / 2))
          oval(s, X(x) + dx, Y(y) + dy, 1.4, 1.4, (px, py, a, b) => M.pink + (a + b > 0.6 ? 1 : 0));
        print(s, ["yg", "gy"], X(x), Y(y), KEY);
      }
    },
  ],
};
const ripen = (key, stage) => {
  const [w, h, paint, how] = CROPS[key];
  return drawn(w, h, (s, X, Y) => paint(s, X, Y, stage - 2), how);
};

/* ---- the way out ---- */

const neutral = {};
const neutralColours = (night) =>
  (neutral[night] ??= mixColours(
    { haze: "#ffffff", light: {}, dark: { tint: "#16324a", blue: 0.42, dim: 0.74 } },
    night,
  ));
const shelves = new WeakMap();
/** Everything is painted once for every set of colours. */
function kept(colours, name, make) {
  if (!shelves.has(colours)) shelves.set(colours, new Map());
  const shelf = shelves.get(colours);
  if (!shelf.has(name)) shelf.set(name, make());
  return shelf.get(name);
}

/**
 * A plant of the beds.
 * @param {string} key See `crops` in seasons.js.
 * @param {number} stage 0 (just sprouting) … 4 (ripe).
 * @param {{night?: boolean, snow?: boolean, frost?: boolean, colours?: object}} [when]
 * @returns {HTMLCanvasElement} the middle of its bottom row is where it leaves the soil
 */
export function crop(key, stage, { night = false, snow = false, frost = false, colours = neutralColours(night) } = {}) {
  const white = snow || frost;
  return kept(colours, `${key}${stage}${white}`, () => {
    const s = (stage < 2 ? young(stage) : ripen(key, stage))(night);
    return print2canvas(white ? snowOn(s, 2, { lined: true, where: (x, y) => y < s.h - 6 }) : s, colours);
  });
}

/**
 * A small thing.
 * @param {keyof typeof THINGS} name
 * @param {{night?: boolean, snow?: boolean, frost?: boolean, colours?: object}} [when]
 * @returns {HTMLCanvasElement} standing on its bottom row
 */
export function thing(name, { night = false, snow = false, frost = false, colours = neutralColours(night) } = {}) {
  const white = snow || frost;
  return kept(colours, `${name}${night}${white}`, () => {
    const s = THINGS[name](night);
    return print2canvas(
      white ? snowOn(s, s.w > 24 ? 3 : 2, { lined: true, where: (x, y) => y < s.h - 3 }) : s,
      colours,
    );
  });
}
