/* ====================================================================
   GIFT ART — everything about the presents that stands still
   --------------------------------------------------------------------
   Framework-free. Wrapping papers, the big present (box and lid apart, so
   that it can be opened), the little ones for the row below, and the snowy
   clouds they stand on. One paper per round, the same on every screen.
   ==================================================================== */

import { bayer } from "../pixelArt.js";
import { shade } from "../pixelSprites.js";
import { box, clamp, makeCanvas, stamp } from "../scene/pixelTools.js";
import { ORNAMENTS } from "./art.js";
import { BLUE, GOLD, GREEN, PINK, PURPLE, RED, STEEL, outlined, write } from "./giftThemes.js";

/* ---- wrapping paper ---- */

const PATTERNS = {
  dots: (x, y) => y % 5 < 2 && (x + (Math.floor(y / 5) % 2) * 4) % 8 < 2,
  stripes: (x) => x % 7 < 3,
  candy: (x, y) => (x + y) % 10 < 5,
  tartan: (x, y) => x % 10 < 2 || y % 9 < 2,
  zigzag: (x, y) => (y + Math.abs((x % 8) - 4)) % 7 < 2,
  flakes(x, y) {
    const dx = ((x + (Math.floor(y / 7) % 2) * 5) % 10) - 2;
    const dy = (y % 7) - 3;
    return Math.abs(dx) + Math.abs(dy) < 2 || (Math.abs(dx) === 2 && Math.abs(dy) === 2);
  },
  hearts(x, y) {
    const i = (x + (Math.floor(y / 7) % 2) * 5) % 10;
    return i < 5 && " X X XXXXX XXX   X  "[(y % 7) * 5 + i] === "X";
  },
};

// One for every round; after the last one they start again. Colours: light, middle, dark.
const PAPERS = [
  { paper: RED, print: "#ffd3cb", pattern: "dots", ribbon: GOLD },
  { paper: GREEN, print: "#56c883", pattern: "stripes", ribbon: RED },
  { paper: BLUE, print: "#e6f4ff", pattern: "flakes", ribbon: STEEL },
  { paper: ["#ffffff", "#f7f3ef", "#cbbfd0"], print: "#e8474c", pattern: "candy", ribbon: GREEN },
  { paper: PURPLE, print: "#ffd86b", pattern: "flakes", ribbon: GOLD },
  { paper: GOLD, print: "#ff9a3d", pattern: "tartan", ribbon: RED },
  { paper: ["#a4f3ea", "#17a59b", "#0b6661"], print: "#7ce6da", pattern: "zigzag", ribbon: PINK },
  { paper: PINK, print: "#fff0f7", pattern: "hearts", ribbon: BLUE },
];
/** The paper of the n-th round (1-based). */
const paperOf = (n) => PAPERS[(n - 1) % PAPERS.length];

/** One pixel of a wrapped surface with a ribbon of `band` pixels down its middle. */
function wrapped({ paper, print, pattern, ribbon }, x, y, width, band) {
  const across = (x - (width - band) / 2) / band; // 0 … 1 = on the ribbon
  if (across >= 0 && across < 1) return ribbon[across < 0.25 ? 0 : across < 0.7 ? 1 : 2];
  return PATTERNS[pattern](x, y) ? print : paper[1];
}

/* ---- the big present ---- */

export const BOX = { w: 40, h: 25 };
/** How much of the inside shows once it is open. */
export const DEEP = 4;
const LID = { w: 46, h: 9, top: 3 }; // `top` = how much of its upper side shows
const BAND = 8;

/** The label with the round's number. */
function label(ctx, n) {
  const digits = String(n).split("");
  const w = digits.length * 8 + 6;
  const x = Math.round(BOX.w / 2 - w / 2);
  box(ctx, x, 8, w, 13, "#8a1f2e");
  box(ctx, x + 1, 7, w - 2, 13, "#fff8e6");
  box(ctx, x, 8, w, 11, "#fff8e6");
  digits.forEach((d, i) => write(ctx, d, x + 4 + i * 8 - (d === "1" ? 0 : 1), 10, "#c62836"));
}

/** The open box of the n-th round. Its rows: dark line, inside (DEEP), front (BOX.h), dark line. */
export function paintBox(n) {
  const look = paperOf(n);
  const [light, middle, dark] = look.paper;
  const picture = makeCanvas(BOX.w, DEEP + BOX.h);
  const ctx = picture.getContext("2d");
  for (let y = 0; y < DEEP; y++) {
    const inset = DEEP - 1 - y;
    box(ctx, inset, y, BOX.w - inset * 2, 1, y ? dark : middle);
    if (y) box(ctx, inset + 2, y, BOX.w - inset * 2 - 4, 1, ["", "#7a3b12", "#d98a1f", "#ffd86b"][y]);
  }
  ctx.translate(0, DEEP);
  for (let y = 0; y < BOX.h; y++)
    for (let x = 0; x < BOX.w; x++) {
      const shadow = 0.55 - (x / BOX.w) * 0.75 + (y / BOX.h) * 0.35 + (y < 4 ? 0.35 : 0);
      const color = wrapped(look, x, y, BOX.w, BAND);
      box(ctx, x, y, 1, 1, shadow > bayer(x, y) ? shade(color, -0.24) : color);
    }
  box(ctx, 0, 0, BOX.w, 1, light);
  box(ctx, 0, BOX.h - 1, BOX.w, 1, dark);
  label(ctx, n);
  return outlined(picture);
}

// l, m, d = the ribbon in the light, as it is, in the shade
// prettier-ignore
export const BOW = [
  "    mmmm           mmmm    ",
  "  mmllllmm       mmllllmm  ",
  " mllmmmmmmm     mmmmmmmllm ",
  " mlmddddmmmm   mmmmddddmlm ",
  " mlmdddddmmmmmmmmmdddddmlm ",
  " mmmddddddmmlllmmddddddmmm ",
  "  mmmdddddmllmmmmdddddmmm  ",
  "   mmmmmmmmlmmmdmmmmmmmm   ",
  "     ddddddmmmmdddddddd    ",
  "       mmmmmddddmmmmm      ",
  "      mmmdd     ddmmm      ",
];

function paintLid(n) {
  const look = paperOf(n);
  const [l, m, d] = look.ribbon;
  const rise = BOW.length - 1 + LID.top;
  const picture = makeCanvas(LID.w, rise + LID.h);
  const ctx = picture.getContext("2d");
  for (let y = 0; y < LID.top; y++) {
    const inset = LID.top - y;
    box(ctx, inset, rise - LID.top + y, LID.w - inset * 2, 1, look.paper[0]);
    box(ctx, (LID.w - BAND) / 2, rise - LID.top + y, BAND, 1, l);
  }
  for (let y = 0; y < LID.h; y++)
    for (let x = 0; x < LID.w; x++) {
      const shadow = 0.45 - (x / LID.w) * 0.7 + (y > LID.h - 3 ? 0.6 : 0);
      const color = wrapped(look, x, y + 2, LID.w, BAND);
      box(ctx, x, rise + y, 1, 1, shadow > bayer(x, y) ? shade(color, -0.24) : color);
    }
  box(ctx, 0, rise, LID.w, 1, look.paper[0]);
  stamp(ctx, BOW, Math.round((LID.w - BOW[0].length) / 2), 0, { l, m, d });
  return outlined(picture);
}

const lids = new Map();
/** The lid of the n-th round's present, with its bow. */
export function lidOf(n) {
  const look = paperOf(n);
  if (!lids.has(look)) lids.set(look, paintLid(n));
  return lids.get(look);
}

/* ---- the little ones ---- */

/** Size of a little present, with its dark line. */
export const LITTLE = { w: 17, h: 18 };

// prettier-ignore
const LITTLE_BOW = [
  "   mm     mm   ",
  "  mldm   mdlm  ",
  "  mmddmmmddmm  ",
  "    mmmlmmm    ",
];
// prettier-ignore
const DIGITS = [
  ["XXX", "X X", "X X", "X X", "XXX"],
  [" X ", "XX ", " X ", " X ", "XXX"],
  ["XXX", "  X", "XXX", "X  ", "XXX"],
  ["XXX", "  X", " XX", "  X", "XXX"],
  ["X X", "X X", "XXX", "  X", "  X"],
  ["XXX", "X  ", "XXX", "  X", "XXX"],
  ["XXX", "X  ", "XXX", "X X", "XXX"],
  ["XXX", "  X", "  X", " X ", " X "],
  ["XXX", "X X", "XXX", "X X", "XXX"],
  ["XXX", "X X", "XXX", "  X", "XXX"],
];
/** What looks out of the ones that have been opened: known by its upper half. */
const PEEKING = ["star", "cane", "candle", "flake", "bell", "stocking", "mitten"];

const little = {};
/**
 * The n-th round's present as a little picture.
 * @param {number} n 1-based.
 * @param {boolean} open Without its lid, and with something looking out.
 * @returns {string} a data URI
 */
export function littleGift(n, open) {
  const key = `${n}${open}`;
  if (little[key]) return little[key];
  const look = paperOf(n);
  const [light, , dark] = look.paper;
  const [l, m, d] = look.ribbon;
  const picture = makeCanvas(LITTLE.w - 2, LITTLE.h - 2);
  const ctx = picture.getContext("2d");
  const w = picture.width;
  if (open) {
    box(ctx, 2, 6, w - 4, 1, dark);
    box(ctx, 1, 7, w - 2, 1, "#7a3b12");
    const toy = ORNAMENTS[PEEKING[(n - 1) % PEEKING.length]];
    stamp(ctx, toy, Math.round((w - toy[0].length) / 2), Math.max(0, 10 - toy.length));
  }
  for (let y = 0; y < 8; y++)
    for (let x = 0; x < w - 2; x++) box(ctx, x + 1, y + 8, 1, 1, wrapped(look, x, y, w - 2, 3));
  box(ctx, 1, 8, w - 2, 1, open ? light : dark);
  box(ctx, 1, 15, w - 2, 1, dark);
  if (!open) {
    for (let y = 0; y < 4; y++) for (let x = 0; x < w; x++) box(ctx, x, y + 4, 1, 1, wrapped(look, x, y, w, 3));
    box(ctx, 0, 4, w, 1, light);
    box(ctx, 0, 7, w, 1, dark);
    stamp(ctx, LITTLE_BOW, 0, 0, { l, m, d });
    const digits = String(n).split("");
    const tag = digits.length * 4 + 1;
    const x = Math.round((w - tag) / 2);
    box(ctx, x - 1, 9, tag + 2, 7, dark);
    box(ctx, x, 9, tag, 7, "#fff8e6");
    digits.forEach((digit, i) => stamp(ctx, DIGITS[digit], x + 1 + i * 4, 10, { X: "#a01f30" }));
  }
  return (little[key] = outlined(picture).toDataURL());
}

/* ---- what a picture is hidden behind ---- */

// prettier-ignore
const TINY_BOW = ["mm mm", "ldmdm", " mdm "];

/** A present seen from above, in the n-th paper, `w` × `h` pixels. */
export function parcelFromAbove(n, w, h) {
  const look = paperOf(n);
  const [light, , dark] = look.paper;
  const [l, m, d] = look.ribbon;
  const picture = makeCanvas(w, h);
  const ctx = picture.getContext("2d");
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      box(ctx, x, y, 1, 1, PATTERNS[look.pattern](x + n * 2, y + n * 3) ? look.print : look.paper[1]);
  const cx = Math.round(w / 2) - 1;
  const cy = Math.round(h / 2) - 1;
  box(ctx, 0, cy, w, 2, m);
  box(ctx, 0, cy + 1, w, 1, d);
  box(ctx, cx, 0, 2, h, m);
  box(ctx, cx, 0, 1, h, l);
  // it has an edge that catches the light, and one in the shade
  box(ctx, 0, 0, w, 1, light);
  box(ctx, 0, 0, 1, h, light);
  box(ctx, 0, h - 1, w, 1, dark);
  box(ctx, w - 1, 0, 1, h, dark);
  stamp(ctx, TINY_BOW, cx - 1, cy - 1, { l, m, d });
  return picture;
}

/** A strip of the n-th wrapping paper with torn edges. */
export function paperStrip(n, w, h) {
  const look = paperOf(n);
  const picture = makeCanvas(w, h);
  const ctx = picture.getContext("2d");
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const torn = y === h - 1 || (y === h - 2 && (x * 7 + n * 5 + Math.floor(x / 3) * 4) % 11 < 4);
      const color = PATTERNS[look.pattern](x + n * 3, y + n) ? look.print : look.paper[1];
      box(ctx, x, y, 1, 1, torn ? "#fffaf0" : y ? color : look.paper[0]);
    }
  return picture;
}
/** The colours of the n-th paper, for its scraps. */
export const scrapsOf = (n) => [paperOf(n).paper[1], paperOf(n).print, "#fffaf0"];

/* ---- clouds ---- */

const CLOUD = {
  day: ["#ffffff", "#f3f9ff", "#cfe3f6", "#a5c6e6"],
  night: ["#e6efff", "#b4c8ec", "#839dcf", "#586fa6"],
};

/**
 * A cloud with snow on it.
 * @param {number} w Size of the picture.
 * @param {number} h
 * @param {number[][]} puffs What it is made of: x, y and radius of each.
 * @param {"day"|"night"} time
 */
export function paintCloud(w, h, puffs, time) {
  const picture = makeCanvas(w, h);
  const ctx = picture.getContext("2d");
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let height = 0; // 1 = at the top of its puff
      for (const [px, py, r] of puffs) {
        const dx = x + 0.5 - px;
        const dy = y + 0.5 - py;
        if (dx * dx + dy * dy < r * r) height = Math.max(height, 1 - (dy + Math.sqrt(r * r - dx * dx)) / (r * 2.2));
      }
      if (height) box(ctx, x, y, 1, 1, CLOUD[time][clamp(Math.floor((1 - height) * 4.2 - 0.6 + bayer(x, y)), 0, 3)]);
    }
  return picture;
}

/** Height of a ledge. */
export const LEDGE = 13;
const ledges = {};
/** A long flat cloud for a row of little presents, `w` pixels wide: `{day, night}` as data URIs. */
export function ledge(w) {
  if (ledges[w]) return ledges[w];
  const puffs = [[5, 6, 4]];
  for (let x = 10; x < w - 8; x += 7) puffs.push([x, 6 - (Math.round(x / 7) % 3) * 0.6, 5 + (Math.round(x / 7) % 2)]);
  puffs.push([w - 5, 6, 4]);
  const [day, night] = ["day", "night"].map((time) => paintCloud(w, LEDGE, puffs, time).toDataURL());
  return (ledges[w] = { day, night });
}
