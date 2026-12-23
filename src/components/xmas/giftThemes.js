/* ====================================================================
   GIFT THEMES — what is in the present of each round type
   --------------------------------------------------------------------
   Framework-free. Every type has an emblem that jumps out of the present,
   and bits of the same kind that fly all over the place when the lid goes
   off. An emblem is painted on 32 × 32 art pixels (leave one free at the
   edges: everything gets a dark line around it).
   ==================================================================== */

import { bayer } from "../pixelArt.js";
import { SPRITES, mirrorRow, shade } from "../pixelSprites.js";
import { ball, box, clamp, makeCanvas, rasterise, stamp } from "../scene/pixelTools.js";

const EMBLEM = 32;
const LINE = "#2b1a36";

// light, middle, dark
export const RED = ["#ff9d92", "#e23b3b", "#a01f30"];
export const GREEN = ["#8df0ab", "#2fa35a", "#15693c"];
export const BLUE = ["#a3d8ff", "#3b82f6", "#1f4fb3"];
export const GOLD = ["#fff3b5", "#fbbf24", "#c87d0c"];
export const PURPLE = ["#dfc2ff", "#a05cf0", "#6426b8"];
export const PINK = ["#ffd3e8", "#f472b6", "#b83280"];
export const STEEL = ["#ffffff", "#b9c6d8", "#70829c"];
const ORANGE = ["#ffd0a1", "#f98a2b", "#b9540c"];
const NIGHT = ["#7385a8", "#3c4a68", "#232c44"];
const CREAM = ["#ffffff", "#fbf1dc", "#d6c096"];
const WOOD = ["#e0ac73", "#ab6c32", "#6b3e18"];
const PARTY = [RED, GOLD, GREEN, BLUE, PINK, PURPLE];

/* ---- brushes ---- */

/** A block with soft corners, lit from above. */
function block(ctx, x, y, w, h, [light, middle, dark]) {
  box(ctx, x + 1, y, w - 2, h, middle);
  box(ctx, x, y + 1, w, h - 2, middle);
  box(ctx, x + 1, y, w - 2, 1, light);
  box(ctx, x, y + h - 3, w, 2, dark);
  box(ctx, x + 1, y + h - 1, w - 2, 1, dark);
}

/** Fill wherever `inside(x, y)` is true (the middle of each pixel); `tone` names its colour. */
function fill(ctx, inside, tone) {
  for (let y = 0; y < EMBLEM; y++)
    for (let x = 0; x < EMBLEM; x++) if (inside(x + 0.5, y + 0.5)) box(ctx, x, y, 1, 1, tone(x, y));
}

const within = (px, py, x, y, w, h, r) => {
  const dx = Math.max(x + r - px, px - (x + w - r), 0);
  const dy = Math.max(y + r - py, py - (y + h - r), 0);
  return px > x && px < x + w && py > y && py < y + h && Math.hypot(dx, dy) <= r;
};

/** A thick line, `width` pixels tall. */
function line(ctx, x0, y0, x1, y1, width, color) {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  for (let i = 0; i <= n; i++) box(ctx, x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, width, width, color);
}

/** Put a dark line around everything in a picture; it gets one pixel wider on every side. */
export function outlined(picture, color = LINE) {
  const w = picture.width + 2;
  const h = picture.height + 2;
  const out = makeCanvas(w, h);
  const ctx = out.getContext("2d");
  for (const [dx, dy] of [
    [0, 1],
    [2, 1],
    [1, 0],
    [1, 2],
  ])
    ctx.drawImage(picture, dx, dy);
  ctx.globalCompositeOperation = "source-in";
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = "source-over";
  ctx.drawImage(picture, 1, 1);
  return out;
}

/* ---- letters and signs ---- */

// One row per line, so the drawings stay drawings:
// prettier-ignore
const SIGNS = {
  0: ["  XXX  ", " X  XX ", "XX   XX", "XX   XX", "XX   XX", " XX  X ", "  XXX  "],
  1: ["  XX  ", " XXX  ", "  XX  ", "  XX  ", "  XX  ", "  XX  ", "XXXXXX"],
  2: [" XXXXX ", "XX   XX", "    XXX", "  XXXX ", " XXXX  ", "XXX    ", "XXXXXXX"],
  3: [" XXXXXX", "    XX ", "   XX  ", "  XXXX ", "     XX", "XX   XX", " XXXXX "],
  4: ["   XXX ", "  XXXX ", " XX XX ", "XX  XX ", "XXXXXXX", "    XX ", "    XX "],
  5: ["XXXXXX ", "XX     ", "XXXXXX ", "     XX", "     XX", "XX   XX", " XXXXX "],
  6: ["  XXXX ", " XX    ", "XX     ", "XXXXXX ", "XX   XX", "XX   XX", " XXXXX "],
  7: ["XXXXXXX", "XX   XX", "    XX ", "   XX  ", "  XX   ", "  XX   ", "  XX   "],
  8: [" XXXXX ", "XX   XX", "XX   XX", " XXXXX ", "XX   XX", "XX   XX", " XXXXX "],
  9: [" XXXXX ", "XX   XX", "XX   XX", " XXXXXX", "     XX", "    XX ", " XXXX  "],
  A: ["  XXX  ", " XX XX ", "XX   XX", "XX   XX", "XXXXXXX", "XX   XX", "XX   XX"],
  B: ["XXXXXX ", "XX   XX", "XX   XX", "XXXXXX ", "XX   XX", "XX   XX", "XXXXXX "],
  C: ["  XXXX ", " XX  XX", "XX     ", "XX     ", "XX     ", " XX  XX", "  XXXX "],
  D: ["XXXXX  ", "XX  XX ", "XX   XX", "XX   XX", "XX   XX", "XX  XX ", "XXXXX  "],
  E: ["XXXXXX", "XX    ", "XX    ", "XXXXX ", "XX    ", "XX    ", "XXXXXX"],
  Q: [" XXXXX ", "XX   XX", "XX   XX", "XX   XX", "XX XXXX", "XX  XX ", " XXXX X"],
  R: ["XXXXXX ", "XX   XX", "XX   XX", "XX  XXX", "XXXXX  ", "XX XXX ", "XX  XXX"],
  T: ["XXXXXX", "  XX  ", "  XX  ", "  XX  ", "  XX  ", "  XX  ", "  XX  "],
  W: ["XX   XX", "XX   XX", "XX X XX", "XXXXXXX", "XXXXXXX", "XXX XXX", "XX   XX"],
  "?": [" XXXXX ", "XX   XX", "    XXX", "  XXXX ", "  XX   ", "       ", "  XX   "],
  "!": ["XXX", "XXX", "XXX", "XX ", "XX ", "   ", "XX "],
  yes: ["      XX", "     XXX", "XX  XXX ", "XXXXXX  ", " XXXX   ", "  XX    "],
  no: ["XX   XX", "XXX XXX", " XXXXX ", "  XXX  ", " XXXXX ", "XXX XXX", "XX   XX"],
  up: ["   X   ", "  XXX  ", " XXXXX ", "XXXXXXX", "  XXX  ", "  XXX  ", "  XXX  "],
  down: ["  XXX  ", "  XXX  ", "  XXX  ", "XXXXXXX", " XXXXX ", "  XXX  ", "   X   "],
  heart: [" XX XX ", "XXXXXXX", "XXXXXXX", " XXXXX ", "  XXX  ", "   X   "],
  star: ["   X   ", "   X   ", "XXXXXXX", " XXXXX ", "  XXX  ", " XX XX ", " X   X "],
  note: ["  XXXX", "  X  X", "  X  X", "  X   ", "XXX   ", "XXX   ", " X    "],
  notes: ["  XXXXXX", "  X    X", "  XXXXXX", "  X    X", "  X    X", "XXX  XXX", "XXX  XXX"],
  play: ["XX    ", "XXXX  ", "XXXXXX", "XXXX  ", "XX    "],
};

// prettier-ignore
const BIG_ASK = [
  "   XXXXX   ",
  "  XXXXXXX  ",
  " XXX   XXX ",
  " XXX   XXX ",
  "       XXX ",
  "      XXX  ",
  "    XXXX   ",
  "    XXX    ",
  "    XXX    ",
  "           ",
  "    XXX    ",
  "    XXX    ",
];

/** Write a sign (a key of SIGNS or rows of its own), with its shadow one pixel below. */
export function write(ctx, sign, x, y, color, shadow) {
  const rows = Array.isArray(sign) ? sign : SIGNS[sign];
  if (shadow) stamp(ctx, rows, x, y + 1, { X: shadow });
  stamp(ctx, rows, x, y, { X: color });
}

/* ---- the emblems ---- */

/** Ring of a chain. */
const chainLink = (ctx, x, y, w, h, [light, middle, dark], only = () => true) =>
  fill(
    ctx,
    (px, py) => within(px, py, x, y, w, h, 6) && !within(px, py, x + 4, y + 4, w - 8, h - 8, 2.5) && only(px, py),
    (px, py) => (py === y || py === y + h - 4 ? light : py >= y + h - 2 || py === y + 3 ? dark : middle),
  );

/** What the framed picture shows: a mountain in the evening sun. */
function landscape(x, y) {
  const slope = 6 + Math.abs(x - 10) * 0.95;
  if (y > slope) return y < slope + 3 ? "#ffffff" : y > 17 ? "#2f7a57" : "#6a5aa8";
  if (Math.hypot(x - 18, y - 5) < 3.4) return "#fff3b5";
  if (y > 17) return "#2f7a57";
  return ["#4a3a9c", "#8f46a5", "#dd5f86", "#ff9a62"][clamp(Math.floor(y / 4.5), 0, 3)];
}

const EMBLEMS = {
  // somebody asks something
  classic(ctx) {
    block(ctx, 1, 2, 30, 23, RED);
    for (let i = 0; i < 6; i++) box(ctx, 7, 24 + i, 7 - i, 1, RED[2]);
    write(ctx, BIG_ASK, 11, 6, "#ffffff", RED[2]);
  },

  // the board, with one field opened
  jeopardy(ctx) {
    block(ctx, 1, 2, 30, 28, NIGHT);
    for (let row = 0; row < 4; row++)
      for (let col = 0; col < 3; col++) {
        const [light, middle, dark] = row === 0 ? PINK : row === 2 && col === 1 ? GOLD : BLUE;
        const x = 3 + col * 9;
        const y = 4 + row * 6;
        box(ctx, x, y, 8, 5, middle);
        box(ctx, x, y, 8, 1, light);
        box(ctx, x, y + 4, 8, 1, dark);
        if (row === 0) box(ctx, x + 2, y + 2, 4, 1, "#ffffff");
        else if (middle === GOLD[1]) box(ctx, x + 3, y + 1, 2, 3, "#ffffff");
        else for (let i = 0; i <= row - 1; i++) box(ctx, x + 1 + i * 2, y + 2, 1, 1, GOLD[0]);
      }
  },

  // it dawns on you
  hints(ctx) {
    ball(ctx, 16, 12, 10, ["#ffffff", "#fff3b5", "#ffdc5e", "#fbbf24", "#e39a14"]);
    box(ctx, 12, 21, 9, 3, "#e39a14");
    line(ctx, 13, 12, 15, 15, 1, "#c2570c");
    line(ctx, 15, 15, 17, 12, 1, "#c2570c");
    line(ctx, 17, 12, 19, 15, 1, "#c2570c");
    box(ctx, 14, 16, 1, 6, "#c2570c");
    box(ctx, 18, 16, 1, 6, "#c2570c");
    for (let i = 0; i < 3; i++) {
      box(ctx, 12, 24 + i * 2, 9, 1, STEEL[i ? 1 : 0]);
      box(ctx, 12, 25 + i * 2, 9, 1, STEEL[2]);
    }
    box(ctx, 14, 30, 5, 1, NIGHT[1]);
    box(ctx, 9, 7, 2, 4, "#ffffff");
    for (const [x, y, w, h] of [
      [1, 11, 3, 2],
      [29, 11, 2, 2],
      [4, 2, 2, 2],
      [27, 2, 2, 2],
    ])
      box(ctx, x, y, w, h, GOLD[1]);
  },

  // two links of a chain
  connect(ctx) {
    chainLink(ctx, 1, 3, 19, 16, GOLD);
    chainLink(ctx, 12, 13, 19, 16, BLUE);
    chainLink(ctx, 1, 3, 19, 16, GOLD, (x, y) => x > 14 && y < 16);
  },

  // and … action!
  video(ctx) {
    block(ctx, 2, 14, 28, 16, NIGHT);
    // the lower and the upper stick, striped; the upper one is up
    for (let x = 0; x < 28; x++) {
      const color = x % 10 < 5 ? NIGHT[2] : "#ffffff";
      box(ctx, 2 + x, 12, 1, 4, color);
      box(ctx, 2 + x, 9 - Math.floor(x / 4), 1, 4, color);
    }
    box(ctx, 3, 10, 2, 3, GOLD[1]);
    write(ctx, "play", 14, 19, RED[1], RED[2]);
    box(ctx, 5, 19, 5, 1, NIGHT[0]);
    box(ctx, 5, 22, 4, 1, NIGHT[0]);
    box(ctx, 23, 19, 4, 1, NIGHT[0]);
    box(ctx, 24, 22, 3, 1, NIGHT[0]);
  },

  // a cassette
  clip(ctx) {
    block(ctx, 1, 5, 30, 22, NIGHT);
    block(ctx, 4, 7, 24, 14, CREAM);
    box(ctx, 4, 9, 24, 1, RED[1]);
    box(ctx, 4, 10, 24, 1, GOLD[1]);
    box(ctx, 4, 11, 24, 1, BLUE[1]);
    block(ctx, 7, 12, 18, 7, NIGHT);
    for (const cx of [11, 20]) {
      ball(ctx, cx, 15, 2, ["#ffffff", "#ffffff", STEEL[1]]);
      box(ctx, cx, 15, 1, 1, LINE);
    }
    box(ctx, 14, 14, 4, 3, "#a9692f");
    for (let i = 0; i < 4; i++) box(ctx, 9 - Math.floor(i / 2), 23 + i, 14 + Math.floor(i / 2) * 2, 1, NIGHT[0]);
    box(ctx, 11, 24, 2, 2, LINE);
    box(ctx, 19, 24, 2, 2, LINE);
  },

  // say cheese
  image(ctx) {
    block(ctx, 10, 3, 12, 6, STEEL);
    block(ctx, 4, 5, 5, 4, RED);
    block(ctx, 1, 8, 30, 21, STEEL);
    box(ctx, 1, 12, 30, 11, NIGHT[1]);
    box(ctx, 1, 12, 30, 1, NIGHT[2]);
    box(ctx, 23, 9, 6, 3, GOLD[0]);
    ball(ctx, 16, 18, 8, [STEEL[0], STEEL[1], STEEL[2]]);
    ball(ctx, 16, 18, 6, [NIGHT[1], NIGHT[2], LINE]);
    ball(ctx, 16, 18, 4, ["#a3d8ff", "#3b82f6", "#1f4fb3", "#1b2f6b"]);
    box(ctx, 13, 15, 2, 2, "#ffffff");
  },

  // a picture that gets sharper from left to right
  morph(ctx) {
    block(ctx, 1, 1, 30, 30, GOLD);
    box(ctx, 4, 4, 24, 23, GOLD[2]);
    for (let y = 0; y < 22; y++)
      for (let x = 0; x < 22; x++) {
        const coarse = x < 6 ? 6 : x < 14 ? 4 : 1;
        const at = (v) => (Math.floor(v / coarse) + 0.5) * coarse;
        box(ctx, 5 + x, 5 + y, 1, 1, landscape(at(x), at(y)));
      }
  },

  // two pictures in one
  fusion(ctx) {
    ball(ctx, 11, 16, 9, ["#ffd0c9", "#ff9d92", "#f0584f", "#c92c3a", "#8f1b2b"]);
    ball(ctx, 21, 16, 9, ["#e0f3ff", "#a3d8ff", "#5aa7ff", "#2f6fe0", "#1b429b"]);
    fill(
      ctx,
      (x, y) => Math.hypot(x - 11.5, y - 16.5) < 9.6 && Math.hypot(x - 21.5, y - 16.5) < 9.6,
      (x, y) => (bayer(x, y) < 0.5 ? "#a05cf0" : "#7b35d6"),
    );
    write(ctx, "star", 13, 13, "#ffffff", PURPLE[2]);
  },

  // round the world
  map(ctx) {
    ball(ctx, 15, 19, 11, ["#c9f1ff", "#7cc9ff", "#3f97f0", "#2468cc", "#1b4796"]);
    const land = [
      "    XXXXXXX       ",
      "  XXXXXXXXXX   XX ",
      " XXXXXXXXXX   XXXX",
      "XXXXXXXXX    XXXXX",
      "XXXXXXX       XXXX",
      "  XXXX    XX   XXX",
      "   XXXX  XXXX    X",
      "    XXXXXXXXX     ",
      "     XXXXXXXX     ",
      "     XXXXXXX      ",
      "      XXXXX       ",
      "      XXXX        ",
      "       XX         ",
    ];
    stamp(ctx, land, 6, 12, { X: GREEN[2] });
    stamp(ctx, land, 6, 11, { X: "#45b56b" });
    // the pin
    for (let i = 0; i < 6; i++) box(ctx, 20 - (5 - i) * 0.4, 9 + i, Math.max(1, 5 - i), 1, RED[2]);
    ball(ctx, 21, 6, 4, RED);
    box(ctx, 20, 5, 3, 3, "#ffffff");
  },

  // building blocks
  choice(ctx) {
    for (const [i, tones] of [RED, BLUE, GOLD, GREEN].entries()) {
      const x = 1 + (i % 2) * 15;
      const y = 1 + Math.floor(i / 2) * 15;
      block(ctx, x, y, 14, 14, tones);
      write(ctx, "ABCD"[i], x + 4, y + 3, "#ffffff", tones[2]);
    }
  },

  // right on the left, wrong on the right
  truefalse(ctx) {
    block(ctx, 12, 12, 19, 19, RED);
    write(ctx, "no", 18, 18, "#ffffff", RED[2]);
    box(ctx, 2, 2, 18, 18, LINE);
    block(ctx, 1, 1, 18, 18, GREEN);
    write(ctx, "yes", 6, 6, "#ffffff", GREEN[2]);
  },

  // up or down
  higherlower(ctx) {
    const arrow = (x, y, up, [light, middle, dark]) => {
      for (let i = 0; i < 24; i++) {
        const tip = up ? i : 23 - i;
        const half = tip < 8 ? tip : 3.5;
        const w = Math.max(2, Math.round(half * 2));
        box(ctx, x + 7 - w / 2, y + i, w, 1, middle);
        box(ctx, x + 7 - w / 2, y + i, 1, 1, light);
        box(ctx, x + 6 + w / 2, y + i, 1, 1, dark);
      }
      box(ctx, x, y + (up ? 7 : 15), 14, 1, up ? dark : light);
    };
    arrow(1, 1, true, GREEN);
    arrow(17, 7, false, RED);
  },

  // one, two, three
  number(ctx) {
    for (const [i, [x, y, tones]] of [
      [9, 2, GOLD],
      [1, 16, RED],
      [17, 16, BLUE],
    ].entries()) {
      block(ctx, x, y, 14, 14, tones);
      write(ctx, i + 1, x + 4, y + 3, "#ffffff", tones[2]);
    }
  },

  // going, going, gone
  whoknows(ctx) {
    const hammer = makeCanvas(EMBLEM, EMBLEM);
    const h = hammer.getContext("2d");
    box(h, 14, 12, 4, 18, WOOD[1]);
    box(h, 14, 12, 1, 18, WOOD[0]);
    box(h, 17, 12, 1, 18, WOOD[2]);
    box(h, 6, 3, 20, 10, WOOD[1]);
    box(h, 6, 3, 20, 2, WOOD[0]);
    box(h, 6, 11, 20, 2, WOOD[2]);
    for (const x of [8, 21]) {
      box(h, x, 3, 3, 10, GOLD[1]);
      box(h, x, 3, 3, 2, GOLD[0]);
      box(h, x, 11, 3, 2, GOLD[2]);
    }
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.translate(13, 12);
    ctx.rotate(-0.62);
    ctx.drawImage(hammer, -16, -8);
    ctx.restore();
    block(ctx, 1, 25, 17, 6, WOOD);
    box(ctx, 3, 24, 13, 1, WOOD[0]);
  },

  // who is this?
  anythingle(ctx) {
    block(ctx, 4, 1, 24, 30, PURPLE);
    box(ctx, 7, 4, 18, 17, "#f0e2ff");
    fill(
      ctx,
      (x, y) =>
        Math.hypot(x - 16, y - 11) < 5 || (y < 21 && y > 15.5 && Math.hypot((x - 16) / 1.35, y - 21.5) < 6 && y < 21),
      () => "#4a2a7d",
    );
    write(ctx, "?", 13, 8, "#ffffff");
    for (const [i, color] of ["#2fa35a", "#fbbf24", "#b9c6d8", "#2fa35a"].entries())
      box(ctx, 7 + i * 5, 23, 3, 3, color);
  },

  // everybody has an opinion
  crowdsays(ctx) {
    block(ctx, 13, 14, 18, 13, BLUE);
    for (let i = 0; i < 4; i++) box(ctx, 23 + i, 27 + i, 4 - i, 1, BLUE[2]);
    for (let i = 0; i < 3; i++) box(ctx, 17 + i * 4, 19, 2, 2, "#ffffff");
    box(ctx, 13, 14, 10, 4, LINE); // where one bubble lies on the other
    block(ctx, 1, 1, 21, 16, PINK);
    for (let i = 0; i < 5; i++) box(ctx, 5, 17 + i, 5 - i, 1, PINK[2]);
    write(ctx, "heart", 8, 5, "#ffffff", PINK[2]);
  },

  // a typewriter
  typeit(ctx) {
    block(ctx, 8, 1, 16, 14, CREAM);
    for (const [y, w] of [
      [4, 10],
      [6, 7],
      [8, 9],
    ])
      box(ctx, 11, y, w, 1, NIGHT[0]);
    block(ctx, 1, 11, 30, 5, NIGHT);
    box(ctx, 1, 12, 2, 2, GOLD[1]);
    box(ctx, 29, 12, 2, 2, GOLD[1]);
    block(ctx, 3, 15, 26, 9, RED);
    block(ctx, 1, 20, 30, 11, RED);
    box(ctx, 4, 21, 24, 7, RED[2]);
    for (let row = 0; row < 3; row++)
      for (let i = 0; i < 7 - row; i++) box(ctx, 5 + row + i * 3 + (row ? row : 0), 22 + row * 2, 2, 1, "#ffffff");
    box(ctx, 12, 17, 8, 1, GOLD[0]);
  },

  // from one end to the other
  spectrum(ctx) {
    const rainbow = [PURPLE[1], BLUE[1], GREEN[1], GOLD[1], ORANGE[1], RED[1]];
    fill(
      ctx,
      (x, y) => y < 23 && Math.hypot(x - 16, y - 22) < 15,
      (x, y) => {
        const d = Math.hypot(x + 0.5 - 16, y + 0.5 - 22);
        if (d < 7) return CREAM[1];
        const at = 1 - Math.atan2(22 - y, x + 0.5 - 16) / Math.PI; // 0 = left, 1 = right
        const color = rainbow[clamp(Math.floor(at * 6), 0, 5)];
        return d > 13.6 ? shade(color, 0.35) : d < 8 ? shade(color, -0.35) : color;
      },
    );
    block(ctx, 1, 23, 30, 6, NIGHT);
    line(ctx, 15, 21, 22, 11, 2, LINE);
    ball(ctx, 16, 22, 3, STEEL);
  },

  // the winners' podium
  toplist(ctx) {
    const bronze = ["#f3b98a", "#c97b43", "#8a4a20"];
    for (const [x, y, tones, place] of [
      [1, 17, STEEL, 2],
      [21, 20, bronze, 3],
      [11, 11, GOLD, 1],
    ]) {
      box(ctx, x, y, 10, 31 - y, tones[1]);
      box(ctx, x, y, 10, 2, tones[0]);
      box(ctx, x + 9, y + 2, 1, 29 - y, tones[2]);
      write(ctx, place, x + (place === 1 ? 2 : 1), y + 3, "#ffffff", tones[2]);
    }
    write(ctx, "star", 13, 2, GOLD[1], GOLD[2]);
  },
};

/* ---- the bits ---- */

const sign = (name, [light, middle, dark]) => {
  const rows = SIGNS[name];
  const picture = makeCanvas(rows[0].length, rows.length);
  const ctx = picture.getContext("2d");
  stamp(ctx, rows, 0, 0, { X: middle });
  stamp(ctx, rows.slice(0, 2), 0, 0, { X: light });
  stamp(ctx, rows.slice(-1), 0, rows.length - 1, { X: dark });
  return picture;
};
const signs = (names, colors = PARTY) => names.map((name, i) => sign(name, colors[i % colors.length]));

const paint = (w, h, draw) => {
  const picture = makeCanvas(w, h);
  draw(picture.getContext("2d"));
  return picture;
};
const dot = (r, tones) => paint(r * 2 + 1, r * 2 + 1, (ctx) => ball(ctx, r, r, r, tones));

/** An avatar in this colour. */
const figure = (name, color) =>
  rasterise(SPRITES[name].map(mirrorRow), { W: color, L: shade(color, 0.45), D: shade(color, -0.4), K: "#1c1917" });

const BITS = {
  classic: () => signs(["?", "!", "?", "?", "!", "?"]),
  jeopardy: () => [dot(3, GOLD), sign("star", GOLD), sign("star", BLUE), dot(3, GOLD), sign("star", PINK)],
  hints: () => [
    ...[GOLD, ORANGE].map((tones) =>
      paint(7, 9, (ctx) => {
        ball(ctx, 3, 3, 3, tones);
        box(ctx, 2, 6, 3, 1, STEEL[1]);
        box(ctx, 2, 8, 3, 1, STEEL[2]);
        box(ctx, 2, 7, 3, 1, STEEL[2]);
      }),
    ),
    ...signs(["?", "!"], [RED, BLUE]),
  ],
  connect: () =>
    [GOLD, BLUE, RED, GREEN].map((tones) =>
      paint(11, 8, (ctx) => {
        block(ctx, 0, 0, 11, 8, tones);
        ctx.clearRect(3, 3, 5, 2);
      }),
    ),
  video: () => [
    paint(12, 9, (ctx) => {
      block(ctx, 0, 0, 12, 9, RED);
      write(ctx, "play", 4, 2, "#ffffff");
    }),
    paint(12, 10, (ctx) => {
      box(ctx, 0, 0, 12, 10, NIGHT[2]);
      box(ctx, 0, 2, 12, 6, "#a3d8ff");
      for (let i = 0; i < 4; i++) for (const y of [0.5, 8.5]) box(ctx, 1 + i * 3, y, 1, 1, "#ffffff");
      box(ctx, 0, 6, 12, 2, GREEN[1]);
    }),
  ],
  clip: () => signs(["note", "notes", "note", "notes", "note", "notes"]),
  image: () =>
    [
      [BLUE[0], GREEN[1]],
      [ORANGE[1], PURPLE[2]],
      [PINK[1], BLUE[2]],
    ].map(([sky, ground]) =>
      paint(9, 10, (ctx) => {
        box(ctx, 0, 0, 9, 10, "#ffffff");
        box(ctx, 1, 1, 7, 6, sky);
        box(ctx, 1, 5, 7, 2, ground);
        box(ctx, 5, 2, 2, 2, GOLD[0]);
      }),
    ),
  morph: () => PARTY.map((tones) => paint(5, 5, (ctx) => box(ctx, 0, 0, 5, 5, tones[1]))),
  fusion: () => [dot(3, RED), dot(3, BLUE), sign("star", PURPLE), dot(2, PURPLE)],
  map: () =>
    [RED, BLUE, GREEN, GOLD].map((tones) =>
      paint(7, 10, (ctx) => {
        for (let i = 0; i < 4; i++) box(ctx, i, 6 + i, 7 - i * 2, 1, tones[2]);
        ball(ctx, 3, 3, 3, tones);
        box(ctx, 2, 2, 3, 3, "#ffffff");
      }),
    ),
  choice: () => signs(["A", "B", "C", "D"], [RED, BLUE, GOLD, GREEN]),
  truefalse: () => signs(["yes", "no"], [GREEN, RED]),
  higherlower: () => signs(["up", "down"], [GREEN, RED]),
  number: () => signs(["1", "2", "3", "4", "5", "7", "8", "9", "0"]),
  whoknows: () => [
    ...["7", "3", "9", "5"].map((n, i) =>
      paint(11, 15, (ctx) => {
        box(ctx, 4, 10, 3, 5, WOOD[1]);
        block(ctx, 0, 0, 11, 11, CREAM);
        write(ctx, n, 2, 2, PARTY[i][1]);
      }),
    ),
  ],
  anythingle: () => [
    figure("ghost", "#ffffff"),
    figure("invader", "#4ade80"),
    figure("robot", "#a9c1e0"),
    figure("mushroom", "#ff6b6b"),
    figure("alien", "#a78bfa"),
    figure("ufo", "#7dd3fc"),
  ],
  crowdsays: () => [
    ...signs(["heart", "heart", "heart"], [PINK, RED, PURPLE]),
    paint(10, 9, (ctx) => {
      block(ctx, 0, 0, 10, 7, BLUE);
      box(ctx, 2, 7, 2, 1, BLUE[2]);
      box(ctx, 2, 8, 1, 1, BLUE[2]);
      for (let i = 0; i < 3; i++) box(ctx, 2 + i * 2, 2, 1, 1, "#ffffff");
    }),
  ],
  typeit: () =>
    ["Q", "W", "E", "R", "T", "A"].map((letter) =>
      paint(11, 12, (ctx) => {
        block(ctx, 0, 0, 11, 12, CREAM);
        write(ctx, letter, SIGNS[letter][0].length < 7 ? 3 : 2, 1, NIGHT[2]);
      }),
    ),
  spectrum: () => [PURPLE, BLUE, GREEN, GOLD, ORANGE, RED].map((tones, i) => dot(i % 2 ? 3 : 2, tones)),
  toplist: () =>
    [GOLD, STEEL, ["#f3b98a", "#c97b43", "#8a4a20"]].map((tones, i) =>
      paint(9, 13, (ctx) => {
        box(ctx, 2, 0, 2, 5, RED[1]);
        box(ctx, 5, 0, 2, 5, BLUE[1]);
        ball(ctx, 4, 8, 4, tones);
        for (let k = 0; k <= i; k++) box(ctx, 4 - i + k * 2, 7, 1, 3, tones[2]);
      }),
    ),
};

/** The round types that have a present of their own, with an emblem and with bits. */
export const THEME_KEYS = Object.keys(EMBLEMS).filter((type) => BITS[type]);

const unpacked = {}; // type → its pictures

/**
 * What is in the present of this round type.
 * @param {string} type A ROUND_TYPES key.
 * @returns {{emblem: HTMLCanvasElement, bits: HTMLCanvasElement[]}}
 */
export function themeOf(type) {
  const key = EMBLEMS[type] ? type : "classic";
  unpacked[key] ??= {
    emblem: outlined(paint(EMBLEM, EMBLEM, EMBLEMS[key])),
    bits: BITS[key]().map((bit) => outlined(bit)),
  };
  return unpacked[key];
}
