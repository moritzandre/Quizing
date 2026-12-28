/* ====================================================================
   EMBLEM ART — the crops on the cards of the quizzes
   --------------------------------------------------------------------
   Framework-free. The same crops as in the fields (cropArt.js), but from
   close by: 43 pixels wide, with a belly, a sunny side and a few leaves, in
   a pot, a crate, a basket or whatever stood around. Each one is painted in
   layers, so that a crop can hop out of its pot, its leaves can sway, and a
   mouse can look out behind the rim (emblemLife.js moves them).
   ==================================================================== */

import { TAU, clamp } from "../scene/pixelTools.js";
import { dice } from "../scene/journey.js";
import { as, egg, leaf, sausage, solid, tub } from "./carve.js";
import { BARN, LEAF, STRAW, TIN, WATER, WOOD } from "./palette.js";
import { inks, lined, mix, pens, print, sheet, toCanvas } from "./stencil.js";

/** How wide and high an emblem is, with its outline; odd, so that there is a middle. */
export const SIZE = 43;
const PAPER = SIZE - 2;
const MID = PAPER / 2;
const paper = () => sheet(PAPER, PAPER);

/* ---- what things are made of, from light to dark ---- */

const GREEN = pens(LEAF, "#14381d");
const DEEP = pens(["#a9dc68", "#63ad4b", "#3b8543", "#245f38", "#16432c"], "#0c2a1f");
const LIME = pens(["#eefbc0", "#b5dc4e", "#7db32c", "#527f1f", "#355816"], "#1f370d");
const RED = pens(["#ffd9cf", "#ff6d73", "#e92c45", "#b51938", "#821131"], "#4b0b24");
const GOLD = pens(["#fff4a6", "#ffda3d", "#fbb118", "#da800e", "#a0540a"], "#5b2f08");
const SEEDS = pens(["#c08146", "#8c512b", "#5e331e", "#412110"], "#2f1609");
const PINK = pens(["#ffd6e4", "#ff83ae", "#e83c7d", "#b3215d", "#7c1747"], "#4a0d30");
const WHITE = pens(["#ffffff", "#fff3f6", "#f3d3df", "#d3a3bb", "#a9738f"], "#4a0d30");
const PUMPKIN = pens(["#ffe3a6", "#ffb347", "#f58722", "#cd5d15", "#973f0f"], "#592309");
const CARROT = pens(["#ffe0b4", "#ffa04a", "#f57720", "#cb5013", "#96380d"], "#561f09");
const TOMATO = pens(["#ffe0cc", "#ff7a55", "#ea4029", "#b92425", "#841725"], "#4d0e1d");
const GRAPE = pens(["#f3dfff", "#b684e4", "#824ac0", "#592e92", "#3b1d68"], "#241146");
const MELON = pens(["#e0f59a", "#a6d75c", "#57a340", "#2f7437", "#1b4d2c"], "#0f3020");
const FLESH = pens(["#ffb3a6", "#ff6f6c", "#ec4152", "#c22a45"], "#5b1026");
const VIOLET = pens(["#ecd9fb", "#9c65c4", "#6b3a98", "#48246f", "#311750"], "#1e0d35");
const CABBAGE = pens(["#dff6d2", "#a5dba8", "#65b087", "#3a7f6b", "#235852"], "#123836");
const HEART = pens(["#fbffdc", "#d3ef98", "#9fd67c", "#66b06b", "#3f875c"], "#1f4a3c");
const BEET = pens(["#ffb9d3", "#dd4d87", "#aa2463", "#7b154a", "#530e36"], "#340721");
const BLUE = pens(["#e8f0ff", "#93adf0", "#5876d3", "#3d52a7", "#29367c"], "#181f50");
const HAY = pens(STRAW, "#4a2b0a");
const WATERY = pens(WATER, "#1a4766");
const EARTH = pens(["#a87245", "#8a5a35", "#6d4427", "#4f2f1a", "#38200f"], "#28150a");
const CLAY = pens(["#ffc6a0", "#ec9463", "#c96a40", "#9a4a2b", "#6d301d"], "#3c190e");
const WILLOW = pens(["#fbe6b2", "#e2b76c", "#bd8b48", "#8b5f31", "#5b3b1b"], "#33200f");
const OAK = pens(WOOD, "#2f1a0f");
const TEAL = pens(["#cdeedd", "#86cbb2", "#549f8e", "#377670", "#245353"], "#12302f");
const REDWOOD = pens(["#ffb391", ...BARN], "#421211");
const STEEL = pens(["#ffffff", ...TIN], "#2c3c4a");
const SACK = pens(["#fbecc9", "#e3c897", "#c09f67", "#937444", "#684d2c"], "#3a2810");
const GLAZE = pens(["#e2f3ff", "#93c9ee", "#5596cf", "#356aa3", "#224570"], "#14284a");
const CREAM = pens(["#ffffff", "#fbf1d8", "#e8d5ac", "#c4a87a", "#93754c"], "#4d3820");

/* ---- surfaces ---- */

const dim = (dark) => clamp(dark, 0, 0.999);
/** Something with a skin that shines: one bright spot, and nothing else that is quite as bright. */
const glossy = (dark, u, v) => ((u + 0.4) ** 2 + (v + 0.46) ** 2 < 0.045 ? 0 : 0.21 + dark * 0.79);
/** How far around a pot something is, in so many pieces: near its sides they look narrower. */
const around = (u, pieces) => (Math.asin(clamp(u, -1, 1)) / Math.PI + 0.5) * pieces;

/** Willow twigs, over and under each other. */
const woven = (dark, u, row) => {
  const line = Math.floor(row / 3);
  const at = around(u, 8) + (line & 1) * 0.5;
  return dim(dark * 0.86 + [-0.1, 0.02, 0.26][row % 3] + (at % 1 < 0.2 ? 0.3 : at % 1 < 0.42 ? -0.1 : 0));
};
const twisted = (dark, u, row) => dim(dark * 0.86 + ((around(u, 11) + row * 0.34) % 1 < 0.36 ? 0.3 : -0.06));

/** Boards have a light upper edge, a dark lower one, and a grain. */
function board(s, x, y, w, h, pen = OAK, tone = 0) {
  solid(s, pen, [x, y, x + w, y + h], (px, py) => {
    const [i, j] = [Math.floor(px), Math.floor(py)];
    if (j === y) return dim(0.08 + tone);
    if (j === y + h - 1) return dim(0.68 + tone);
    const grain = dice(Math.floor((i + j * 3) / 6), j + x) > 0.66 ? 0.17 : 0;
    return dim(0.24 + ((i - x) / w) * 0.24 + grain + tone);
  });
}
const nail = (s, x, y) => print(s, ["ab"], x, y, inks("ab", [STEEL[0], STEEL[3]]));

/* ---- what they stand in: the front of it, from `top` down to the ground ---- */

/** What one sees of the inside, behind the crop. */
const hollow = (s, top, wide, pen = EARTH) => egg(s, pen, MID, top + 2, wide, 3, { skin: (_, u, v) => dim(0.5 + v * 0.3 + (dice(Math.round(u * 9), Math.round(v * 3)) - 0.5) * 0.5) }); // prettier-ignore

function pot(s, top, pen = CLAY, skin) {
  tub(s, pen, { x: MID, top: top + 3, bottom: PAPER, wide: (f) => 11 - f * 3, bow: 2 }, { skin });
  tub(s, pen, { x: MID, top, bottom: top + 6, wide: () => 12.8, bow: 2 }, { skin: (dark, u, row) => dim(dark + (row === 0 ? -0.2 : row > 2 ? 0.12 : 0)) }); // prettier-ignore
}

function basket(s, top, wide = 14.5) {
  tub(s, WILLOW, { x: MID, top: top + 2, bottom: PAPER, wide: (f) => wide - 1 - f * 2.4, bow: 2.2 }, { skin: woven, soft: 0 }); // prettier-ignore
  tub(s, WILLOW, { x: MID, top, bottom: top + 5, wide: () => wide, bow: 2 }, { skin: twisted, soft: 0 });
}
/** … and its handle, behind the crop. */
function handle(s, top, wide = 13) {
  const at = (a) => [MID + Math.cos(a) * wide, top + 1 + Math.sin(a) * (top - 1)];
  for (let i = 0; i < 12; i++) {
    const [a, b] = [Math.PI + (i / 12) * Math.PI, Math.PI + ((i + 1) / 12) * Math.PI];
    sausage(s, WILLOW, [...at(a), 1.5], [...at(b), 1.5], { seam: null, skin: (dark, f) => dim(dark + (f > 0.6 ? 0.24 : 0)) }); // prettier-ignore
  }
}

function crate(s, top, pen = OAK) {
  const h = PAPER - top;
  const slat = Math.floor((h - 1) / 2);
  board(s, 3, top, 35, slat, pen);
  board(s, 3, top + slat + 1, 35, h - slat - 1, pen, 0.06);
  for (const x of [5, 32]) {
    board(s, x, top - 1, 4, h + 1, pen, x > 9 ? 0.12 : -0.04);
    nail(s, x + 1, top + 2);
    nail(s, x + 1, top + slat + 3);
  }
}
/** The board at the back of it, behind the crop. */
const crateBack = (s, top, pen = OAK) => board(s, 4, top - 4, 33, 6, pen, 0.3);

/** Half a barrel, with hoops. */
function barrel(s, top) {
  const staves = (dark, u, row) => {
    if ([3, 4, 9, 10].includes(row)) return as(STEEL, dim(0.2 + dark * 0.8 + (row & 1 ? 0 : 0.16)));
    const stave = around(u, 9);
    return dim(dark * 0.8 + (row ? 0.1 : -0.1) + (stave % 1 < 0.16 ? 0.34 : (Math.floor(stave) % 3) * 0.06));
  };
  tub(s, OAK, { x: MID, top, bottom: PAPER, wide: (f) => 14.4 - f * 1.6, bow: 2.4 }, { skin: staves, soft: 0.3 });
}

const WIRE = { ...STEEL[0], color: STEEL[0].line };
function bucket(s, top) {
  const hoops = { 5: -0.3, 6: 0.16, 11: -0.3, 12: 0.16 };
  const tin = (dark, u, row) => dim(0.24 + dark * 0.76 + (hoops[row] ?? 0) - (Math.abs(u - 0.7) < 0.07 ? 0.3 : 0));
  tub(s, STEEL, { x: MID, top, bottom: PAPER, wide: (f) => 13 - f * 2.8, bow: 2.2 }, { skin: tin, soft: 0.3 });
  tub(s, STEEL, { x: MID, top, bottom: top + 4, wide: () => 13.8, bow: 2.2 }, { skin: (dark, _, row) => dim(dark * 0.8 + row * 0.24), soft: 0.3 }); // prettier-ignore
  // its handle has come to rest on the front, with a wooden grip
  const at = (a) => [MID - Math.cos(a) * 13.4, top + 3 + Math.sin(a) * 8.2, 0.75];
  for (let i = 0; i < 14; i++)
    sausage(s, STEEL, at((i / 14) * Math.PI), at(((i + 1) / 14) * Math.PI), { seam: null, skin: () => as([WIRE], 0) });
  sausage(s, OAK, [MID - 3, top + 11, 1.7], [MID + 3, top + 11, 1.7]);
  for (const x of [MID - 13.6, MID + 13.6]) egg(s, STEEL, x, top + 3, 1.7, 2.1);
}

function sack(s, top) {
  const cloth = (dark, u, row, rim) => {
    if (rim && !row && Math.sin(around(u, 4) * TAU) > 0.3) return null; // its edge is a little wavy
    const fold = Math.sin(around(u, 9) * TAU + row * 0.3) * 0.16 * clamp(1 - row / 9, 0.15, 1);
    return dim(dark * 0.92 + fold + ((Math.round(u * 13) + row) & 1 ? 0.04 : -0.03));
  };
  tub(s, SACK, { x: MID, top: top + 3, bottom: PAPER, wide: (f) => 10.8 + Math.sin(f * 2.5) * 4, bow: 1.8 }, { skin: cloth, soft: 0.3 }); // prettier-ignore
  tub(s, SACK, { x: MID, top, bottom: top + 6, wide: (f) => 11.6 + Math.sin(f * Math.PI) * 1.8, bow: 2.2 }, { skin: (dark, u, row) => cloth(dark * 0.86 + (row > 2 ? 0.14 : 0), u, row, true), soft: 0.3 }); // prettier-ignore
  // it has been mended
  const thread = { x: SACK[4], b: GLAZE[1], B: GLAZE[2], w: GLAZE[0] };
  print(s, [" x x x ", "xbBbBbx", " BwBwB ", "xbBbBbx", " BwBwB ", "xbBbBbx", " x x x "], 22, top + 8, thread);
}

function bowl(s, top) {
  const painted = (dark, u, row) => {
    const f = Math.abs((around(u, 9) % 1) - 0.5);
    const zigzag = (row === 4 && f < 0.2) || (row === 5 && f > 0.1 && f < 0.4) || (row === 6 && f > 0.3);
    return row === 2 || row === 8 || zigzag ? as(GLAZE, dim(0.3 + dark * 0.6)) : dark;
  };
  tub(s, CREAM, { x: MID, top: PAPER - 4, bottom: PAPER, wide: () => 6.4, bow: 1 });
  tub(s, CREAM, { x: MID, top, bottom: PAPER - 1.5, wide: (f) => 15.6 * Math.sqrt(1 - (f * 0.84) ** 2), bow: 2.4 }, { skin: painted, soft: 0.15 }); // prettier-ignore
}

/** A checked cloth over the rim of a basket. */
function cloth(s, top, wide) {
  const checks = (dark, u, row) => {
    const at = around(u, 6);
    if (row > 3 + (1 - Math.abs((at % 1) - 0.5) * 2) * 4.6) return null; // its corners hang down
    const red = (Math.floor(at * 3) & 1) + (Math.floor(row / 2) & 1);
    return red ? as(RED, dim((red > 1 ? 0.46 : 0.22) + dark * 0.3)) : dim(dark * 0.8);
  };
  tub(s, WHITE, { x: MID, top, bottom: top + 11, wide: () => wide, bow: 2 }, { skin: checks, soft: 0.2 });
}

/** A barrow with a wheel in front. */
function barrow(s, top) {
  sausage(s, OAK, [27, 36, 1.6], [31.5, 39.6, 1.3]);
  sausage(s, OAK, [24, 34.6, 1.5], [39, 29.4, 1.5]);
  solid(s, REDWOOD, [3, top, 38, 37], (x, y) => {
    const f = (y - top) / (36.5 - top);
    const [left, right] = [4 + f * 6, 37 - f * 8];
    if (f > 1 || x < left || x > right) return null;
    const row = Math.floor(y) - top;
    const lit = 0.2 + ((x - left) / (right - left)) * 0.42;
    return dim(row === 0 ? 0.05 : row === 1 ? lit : row % 4 === 1 ? lit + 0.34 : lit + (row % 4 === 2 ? -0.08 : 0.06));
  });
  const wheel = (dark, u, v) => {
    const r = Math.hypot(u, v);
    if (r > 0.66) return dim(dark * 0.8 + 0.1);
    if (r < 0.24) return as(STEEL, 0.1 + dark * 0.6);
    return Math.min(Math.abs(u), Math.abs(v)) < 0.13 ? 0.3 : as(EARTH, 0.94);
  };
  egg(s, OAK, 9.5, 35.4, 5.6, 5.6, { skin: wheel, soft: 0.2 });
}

/* ---- parts that several of them have ---- */

const veined = { ribs: 6, vein: 0.34 };
/** Leaves that grow out of one spot: [[what it bends towards, its tip, how wide, how dark], …], see `leaf`. */
const fan = (s, pens, from, leaves, how) =>
  leaves.forEach(([over, to, wide, dark]) => leaf(s, pens, from, over, to, wide, { ...how, dark }));

/** A flower with five petals, for those that are still in bloom. */
const BLOSSOM = [" WW WW ", "WWWwWWW", " WWyWWw", " wWWWw ", "WWw WWw", " w   w "];
const BLOSSOMS = inks("Ww", pens(["#ffffff", "#e6cfdc"], "#7d5a72"), "y", [GOLD[2]]);

/** Pin something flat onto what is there: the line around it is a dark tone of whatever it lies on. */
function pin(s, rows, x, y, ink) {
  const own = new Set();
  rows.forEach((row, j) => [...row].forEach((letter, i) => ink[letter] && own.add((y + j) * s.w + x + i)));
  const seam = new Set([...own].flatMap((i) => [i - 1, i + 1, i - s.w, i + s.w]).filter((i) => !own.has(i)));
  for (const i of seam) if (s.px[i]?.line) s.px[i] = { ...s.px[i], color: mix(s.px[i].color, s.px[i].line, 0.75) };
  print(s, rows, x, y, ink);
}
const FRESH = { H: LIME[0], h: LIME[1], g: GREEN[2], d: GREEN[3], ...inks("s", [LIME[2]]) };
// prettier-ignore
const STARS = {
  tomato: ["     H     ", "     hs    ", " h   s   g ", "  hhgHggd  ", "   hHsgd   ", "  hg s gd  ", " h   s   d ", "     g     "],
  berry: ["     H     ", "  h  h  g  ", " hhg hs gd ", "h hhHsggd d", "  hgs sgd  ", "  g  s  d  "],
};
/** The green star on top of a tomato or a berry; x/y = where it is attached. */
const star = (s, kind, x, y) => pin(s, STARS[kind], Math.round(x) - 5, Math.round(y) - 3, FRESH);

/** An aubergine with its green cap, the points of which hang down, and a stalk. */
function aubergine(s, x, y, rx, ry, turn) {
  egg(s, VIOLET, x, y, rx, ry, { turn, shape: (v) => (v < 0.2 ? 1 - (0.2 - v) * 0.36 : 1), skin: glossy });
  const [up, right] = [Math.cos(turn), Math.sin(turn)];
  const [cx, cy] = [x + right * ry * 0.86, y - up * ry * 0.86];
  for (let i = 0; i < 5; i++) {
    const a = turn + TAU / 4 + ((i + 0.5) / 5 - 0.5) * TAU * 0.92;
    const [dx, dy] = [Math.cos(a) * 5.4, Math.sin(a) * 5.4];
    leaf(s, GREEN, [cx, cy], [cx + dx * 0.6, cy + dy * 0.2 - 0.6], [cx + dx, cy + dy * 0.62 + 0.6], 1.6, { vein: 0.12, dark: 0.34 }); // prettier-ignore
  }
  sausage(s, GREEN, [cx, cy, 1.7], [cx + right * 4, cy - up * 4, 1.4]);
}

function strawberry(s, x, y, rx, ry, turn) {
  const pips = (dark, u, v) => {
    const row = Math.floor((v * ry + 40) / 3);
    const at = (Math.asin(clamp(u, -1, 1)) * rx * 0.9 + (row & 1) * 2 + 40) % 4;
    const [inside, down] = [v > -0.6 && Math.abs(u) < 0.86 && at < 1.1, (v * ry + 40) % 3];
    if (inside && down < 1) return as(GOLD, 0.05 + dark * 0.6);
    return glossy(dark + (inside && down < 2 ? 0.14 : 0), u, v);
  };
  egg(s, RED, x, y, rx, ry, { turn, shape: (v) => (v > 0 ? 1 - v * v * 0.42 : 1 + v * 0.08), skin: pips });
  const [tx, ty] = [x + Math.sin(turn) * ry * 0.82, y - Math.cos(turn) * ry * 0.82];
  star(s, "berry", tx, ty);
}

function tomato(s, x, y, r) {
  egg(s, TOMATO, x, y, r, r * 0.9, { skin: glossy });
  star(s, "tomato", x + 0.5, y - r * 0.54);
}

function corncob(s, x, y, turn) {
  const [c, q] = [Math.cos(turn), Math.sin(turn)];
  const at = (right, up) => [x + right * c + up * q, y + right * q - up * c];
  leaf(s, DEEP, at(-1, -12), at(-9, -2), at(-7, 9), 3.4, { vein: 0.2 });
  leaf(s, DEEP, at(1, -12), at(9, -2), at(7, 9), 3.4, { vein: 0.2, dark: 0.56 });
  const kernels = (dark, u, v) => {
    const [i, j] = [(Math.asin(clamp(u, -1, 1)) * 3.1 + 9) % 1, (v * 6.2 + 9) % 1];
    return dim(dark * 0.8 + (i < 0.26 || j < 0.24 ? 0.24 : i < 0.6 && j < 0.6 ? -0.12 : 0));
  };
  egg(s, GOLD, x, y, 5.2, 13, { turn, shape: (v) => (v < 0 ? 1 - v * v * 0.34 : 1), skin: kernels });
  leaf(s, GREEN, at(-2, -13), at(-8, -8), at(-4, 3), 3.6, { vein: 0.26, dark: 0.38 });
  leaf(s, GREEN, at(2, -13), at(8, -8), at(4, 2), 3.6, { vein: 0.26, dark: 0.52 });
}

/** The green of a carrot: a stalk with little leaves on both sides, and air between them. */
function frond(s, from, over, to, dark) {
  const feathered = (d, f, side) => (Math.abs(side) > 0.34 && (f * 6 + 9.4 - Math.abs(side) * 0.5) % 1 < 0.42 ? null : dim(d)); // prettier-ignore
  leaf(s, GREEN, from, over, to, 3.1, { belly: 0.62, vein: 0.1, dark, skin: feathered });
}
function fronds(s, x, y) {
  for (const [dx, up, dark] of [[-6.4, 8, 0.4], [6.4, 8, 0.6], [-3, 12.5, 0.36], [3.4, 12.5, 0.5]]) // prettier-ignore
    frond(s, [x, y + 1], [x + dx * 0.3, y - up * 0.8], [x + dx, y - up], dark);
}
function carrot(s, x, y, rx, turn) {
  const ringed = (dark, u, v) => {
    if (v > 0.6) return null; // (the rest is too long for what it stands in)
    const at = v * 15 + 30;
    const ring = at % 4 < 1 && dice(Math.floor(at), Math.round(x)) > Math.abs(u + 0.2);
    return dim(glossy(dark + (ring ? 0.2 : 0), u, v + 0.22));
  };
  egg(s, CARROT, x, y + 13, rx, 15, { turn, shape: (v) => 1.06 - (v + 1) * 0.3, skin: ringed });
}

const berry = (s, x, y, r, pen) => egg(s, pen, x, y, r, r, { skin: glossy });

function pepper(s, x, y, r, pen, turn = 0) {
  for (const [dx, wide, up] of [[-0.55, 0.52, 0.86], [0.55, 0.52, 0.86], [0, 0.62, 1]]) // prettier-ignore
    egg(s, pen, x + dx * r, y + (1 - up) * r * 0.3, r * wide, r * 1.12 * up, {
      turn: turn + dx * 0.2,
      shape: (v) => 1 - Math.max(0, v) * 0.18,
      skin: glossy,
      seam: pen[3].color,
    });
  leaf(s, GREEN, [x - r * 0.6, y - r * 0.95], [x, y - r * 1.25], [x + r * 0.6, y - r * 0.92], r * 0.26, { vein: 0 });
  sausage(s, GREEN, [x, y - r, 1.4], [x + 1.5, y - r * 1.45, 1.1]);
}

/* ---- the emblems ---- */

/** A pot, or a crate, doesn't move. */
const still = (drawing) => ({ drawing, sways: false, hops: false });
/** Leaves in the wind: the lower a pixel, the less it moves. */
const sways = (drawing) => ({ drawing, sways: true, hops: false });
/** The crop itself hops when the pointer comes … */
const hops = (drawing) => ({ drawing, sways: false, hops: true });
/** … and the leaves that grow on it do both. */
const grows = (drawing) => ({ drawing, sways: true, hops: true });

/**
 * What is on them. Each one returns its layers from the back to the front, the material of what falls off when the crop
 * drops back into its pot, and who comes to have a look (see `emblemOf`).
 */
export const EMBLEMS = {
  strawberry() {
    const [back, front, crop] = [paper(), paper(), paper()];
    // prettier-ignore
    fan(back, DEEP, [MID, 24], [
      [[17, 4], [13, 0], 5, 0.4], [[26, 5], [31, 0], 5, 0.5], [[10, 12], [2, 7], 5.4, 0.42],
      [[32, 13], [39, 8], 5.4, 0.62], [[21, 12], [22, 3], 5.6, 0.44],
    ], { ...veined, belly: 0.64 });
    print(back, BLOSSOM, 27, 7, BLOSSOMS);
    pot(front, 25, GLAZE);
    strawberry(crop, 9.2, 24, 6.2, 7.2, 0.2);
    strawberry(crop, 32.2, 23.5, 6.2, 7.4, -0.22);
    strawberry(crop, 20.8, 23.4, 7.8, 9.2, 0.04);
    return { layers: [sways(back), still(front), hops(crop)], spills: GREEN, guest: ["bee", 32, 14, -1] };
  },

  sunflower() {
    const [back, head, front] = [paper(), paper(), paper()];
    sausage(back, GREEN, [MID, 14, 1.5], [MID, 36, 1.7]);
    leaf(back, GREEN, [MID, 32], [10, 31], [3, 22], 4.6, { ...veined, dark: 0.4 });
    leaf(back, GREEN, [MID, 31], [31, 30], [38, 22], 4.6, { ...veined, dark: 0.54 });
    const [x, y] = [MID, 14.4];
    // two rings of petals, the farther one in the shade
    for (let i = 0; i < 24; i++) {
      const [far, wide, turn, dark] = i < 12 ? [14.6, 2.6, 0.26, 0.7] : [13.8, 3.1, 0, 0.34];
      const a = turn + (i / 12) * TAU;
      const at = (r) => [x + Math.cos(a) * r, y + Math.sin(a) * r];
      leaf(head, GOLD, at(5), at(9.5), at(far), wide, { vein: 0, belly: 0.5, dark, seam: GOLD[4].color, soft: 0.2 });
    }
    const seeds = (dark, u, v) => {
      const seed = (Math.round(u * 7) + Math.round(v * 6.8)) & 1;
      return u * u + v * v < 0.16 ? as(LIME, 0.5 + seed * 0.24 + dark * 0.2) : dim(dark * 0.8 + (seed ? 0.22 : -0.06));
    };
    egg(head, SEEDS, x, y, 7, 6.8, { skin: seeds });
    hollow(back, 30, 9);
    pot(front, 30);
    return { layers: [sways(back), hops(head), still(front)], spills: EARTH, guest: ["butterfly", 24, 17, -1, 1] };
  },

  radish() {
    const [back, crop, leaves, front] = [paper(), paper(), paper(), paper()];
    crateBack(back, 29, TEAL);
    for (const x of [8, 33]) egg(back, EARTH, x, 29.5, 6, 3.2);
    // prettier-ignore
    fan(leaves, GREEN, [MID, 15.5], [
      [[12, 10], [5, 9], 4.6, 0.4], [[29, 10], [36, 9], 4.6, 0.58],
      [[17, 5], [13.5, 0.5], 4.8, 0.44], [[24, 5], [27.5, 0.5], 4.8, 0.52],
    ], { ...veined, belly: 0.64 });
    egg(crop, PINK, MID, 23.5, 11.6, 10.6, {
      shape: (v) => (v > 0.3 ? 1 - (v - 0.3) * 0.3 : 1),
      skin: (dark, u, v) => (v > 0.44 + Math.sin(u * 5) * 0.06 ? as(WHITE, dark * 0.9) : glossy(dark, u, v)),
    });
    crate(front, 30, TEAL);
    return {
      layers: [still(back), grows(leaves), hops(crop), still(front)],
      spills: EARTH,
      guest: ["snail", 32, 31, -1],
    };
  },

  pumpkin() {
    const [back, crop, leaves, front] = [paper(), paper(), paper(), paper()];
    egg(back, HAY, MID, 26, 14, 3, { skin: () => 0.7 });
    leaf(leaves, GREEN, [21, 9], [14, 1], [5, 5], 5, { ...veined, teeth: 5, dark: 0.42 });
    const seam = PUMPKIN[4].color;
    // its ribs, the outer ones first
    for (const [dx, rx, ry, dark] of [
      [-11, 5.4, 8, -0.04],
      [11, 5.4, 8, 0.14],
      [-6.8, 5.8, 9.4, -0.06],
      [6.8, 5.8, 9.4, 0.06],
      [0, 6, 10.2, -0.04],
    ]) {
      egg(crop, PUMPKIN, MID + dx, 18, rx, ry, { seam, skin: (d, u, v) => dim(glossy(d * 0.9, u, v) + dark) });
    }
    const stalk = (dark, _, side) => dim(dark + (Math.abs(side) < 0.25 ? 0.2 : 0));
    sausage(crop, DEEP, [MID, 9, 2.8], [MID + 3.6, 2.6, 1.9], { skin: stalk });
    for (let i = 0; i < 17; i++) {
      const [x, a] = [5 + i * 1.9, -Math.PI * (0.12 + 0.76 * dice(i, 3))];
      sausage(front, HAY, [x, 27, 0.9], [x + Math.cos(a) * 4.6, 27 + Math.sin(a) * 4, 0.6]);
    }
    barrow(front, 27);
    return {
      layers: [still(back), grows(leaves), hops(crop), still(front)],
      spills: HAY,
      guest: ["mouse", 32, 29, -1],
    };
  },

  grapes() {
    const [back, front, crop, top] = [paper(), paper(), paper(), paper()];
    handle(back, 24);
    hollow(back, 23, 13, WILLOW);
    basket(front, 23, 16);
    const rows = [[14, [11, 17.5, 24, 30.5]], [18.4, [8, 14.3, 20.6, 27, 33.3]], [23, [11.2, 17.5, 24, 30.3]], [27.6, [14.3, 20.7, 27.1]], [32, [17.6, 24]], [36.4, [20.8]]]; // prettier-ignore
    for (const [y, xs] of rows) for (const x of xs) berry(crop, x, y + (dice(x, y) - 0.5) * 0.8, 4.2, GRAPE);
    // prettier-ignore
    fan(top, GREEN, [21, 13], [
      [[12, 8], [6, 10], 4.6, 0.4], [[27, 4], [34, 8], 4.6, 0.56], [[20, 3], [19, 1], 4.4, 0.46],
    ], { ...veined, teeth: 4 });
    sausage(top, OAK, [21, 12, 1.2], [23, 5, 1]);
    return {
      layers: [still(back), still(front), hops(crop), grows(top)],
      spills: GREEN,
      guest: ["ladybird", 24, 24, -1],
    };
  },

  corn() {
    const [back, crop, front] = [paper(), paper(), paper()];
    hollow(back, 25, 11);
    corncob(crop, 11, 18.5, -0.42);
    corncob(crop, 30, 18.5, 0.42);
    corncob(crop, MID, 15.5, 0);
    sack(front, 24);
    return { layers: [still(back), grows(crop), still(front)], spills: GOLD, guest: ["worm", 30, 28, -1] };
  },

  tomato() {
    const [back, crop, front] = [paper(), paper(), paper()];
    hollow(back, 25, 12, STEEL);
    tomato(crop, 20, 9.6, 7.8);
    tomato(crop, 10.6, 17.4, 8.6);
    tomato(crop, 31, 17, 8.6);
    tomato(crop, MID, 21.6, 9.2);
    bucket(front, 25);
    return { layers: [still(back), hops(crop), still(front)], spills: WATERY, guest: ["frog", 30, 30, -1] };
  },

  carrot() {
    const [back, greens, crop, front] = [paper(), paper(), paper(), paper()];
    hollow(back, 27, 13);
    for (const x of [9.2, 31.8, MID]) fronds(greens, x, x === MID ? 13.4 : 12.6);
    carrot(crop, 9.4, 13.6, 5.6, -0.16);
    carrot(crop, 31.6, 13.6, 5.6, 0.16);
    carrot(crop, MID, 14.4, 6.4, 0);
    barrel(front, 27);
    return {
      layers: [still(back), grows(greens), hops(crop), still(front)],
      spills: EARTH,
      guest: ["mole", 17, 30, 1],
    };
  },

  melon() {
    const [back, crop, front, slice] = [paper(), paper(), paper(), paper()];
    hollow(back, 29, 15, WILLOW);
    const stripes = (dark, u, v) => {
      const turn = Math.asin(clamp(u / Math.sqrt(1 - v * v || 0.01), -1, 1)) * 2.3 + 9;
      const f = Math.abs((turn % 1) - 0.5) * 2;
      const ragged = f + Math.sin(v * 19 + Math.floor(turn) * 2) * 0.16;
      return glossy(dim(dark * 0.8 + (ragged > 0.52 ? 0.34 : 0)), u, v);
    };
    egg(crop, MELON, 17.5, 18, 15.4, 13.6, { skin: stripes });
    leaf(crop, GREEN, [16, 6], [21, 0], [29, 3], 3.6, { ...veined, teeth: 4 });
    sausage(crop, DEEP, [17, 5.5, 1.5], [14.5, 1.5, 1.1]);
    basket(front, 29, 17);
    // a slice of it leans against the basket
    const cut = (dark, u, v) => {
      if (v < 0.02) return null;
      const r = Math.hypot(u, v);
      if (r > 0.88) return as(MELON, 0.5 + dark * 0.4);
      if (r > 0.76) return as(HEART, 0.06 + u * 0.14);
      const pip = Math.abs(r - 0.5) < 0.09 && (Math.atan2(v, u) * 3.2 + 9) % 1 < 0.34;
      return pip ? as(SEEDS, 0.9) : as(FLESH, dim(0.34 + u * 0.3 - (v < 0.14 ? 0.3 : 0)));
    };
    egg(slice, MELON, 29.5, 24, 11, 13, { turn: -0.2, skin: cut });
    return {
      layers: [still(back), hops(crop), still(front), still(slice)],
      spills: SEEDS,
      guest: ["butterfly", 32, 30, -1, 2],
    };
  },

  aubergine() {
    const [back, crop, front] = [paper(), paper(), paper()];
    handle(back, 26, 14);
    hollow(back, 25, 13, WILLOW);
    aubergine(crop, 12, 18, 6.8, 13.4, 0.5);
    aubergine(crop, 30, 18, 6.6, 13, -0.42);
    aubergine(crop, 21, 17, 7.6, 14.4, 0.06);
    basket(front, 25, 15.5);
    return { layers: [still(back), hops(crop), still(front)], spills: GREEN, guest: ["chick", 30, 28, -1] };
  },

  cabbage() {
    const [back, crop, front] = [paper(), paper(), paper()];
    crateBack(back, 29);
    // big round leaves with a thick rib, and light at their ruffled edges
    const ribbed = (dark, u, v) => {
      const rib = Math.abs(u) < 0.1 || (v < 0.6 && (v * 2.6 + Math.abs(u) * 1.3 + 9) % 1 < 0.2);
      return dim(0.3 + dark * 0.66 - (rib ? 0.22 : 0) - (u * u + v * v > 0.76 ? 0.26 : 0));
    };
    const wrap = (x, y, rx, ry, turn) => egg(crop, CABBAGE, x, y, rx, ry, { turn, skin: ribbed, shape: (v) => 1 + Math.sin(v * 13) * 0.06 }); // prettier-ignore
    wrap(5.6, 20, 6, 11, -0.42);
    wrap(35.4, 20, 6, 11, 0.42);
    wrap(12.4, 12.6, 8.4, 12, -0.3);
    wrap(28.6, 12.6, 8.4, 12, 0.3);
    const crumpled = (dark, u, v) => dim(dark * 0.86 + (Math.abs(Math.sin(Math.atan2(v - 1.3, u) * 6)) < 0.2 ? -0.18 : 0.05)); // prettier-ignore
    egg(crop, HEART, MID, 18.4, 11.4, 12, { skin: crumpled });
    wrap(8.4, 28, 8, 10, -0.6);
    wrap(32.6, 28, 8, 10, 0.6);
    crate(front, 30);
    return { layers: [still(back), hops(crop), still(front)], spills: CABBAGE, guest: ["ladybird", 20, 17, 1] };
  },

  beetroot() {
    const [back, crop, leaves, front] = [paper(), paper(), paper(), paper()];
    hollow(back, 28, 12);
    const redVeined = (dark, along, across) => {
      const vein = Math.abs(across) < 0.2 || (along * 7 + Math.abs(across)) % 1 < 0.2;
      return vein ? as(BEET, dim(dark - 0.1)) : dim(dark);
    };
    // prettier-ignore
    fan(leaves, DEEP, [15, 16], [
      [[7, 11], [2.5, 7], 4.4, 0.4], [[25, 9], [32, 4], 4.6, 0.56],
      [[12, 5], [9, 0.5], 4.6, 0.42], [[18, 5], [21, 0.5], 4.6, 0.5],
    ], { belly: 0.66, vein: 0, skin: redVeined });
    egg(crop, BEET, 14.6, 22, 10.6, 9.8, { skin: glossy });
    // the other half: one ring inside the other
    const ringed = (dark, u, v) => {
      const r = Math.hypot(u, v * 1.04);
      return r > 0.86 ? dim(0.5 + dark * 0.5) : [0.14, 0.5, 0.26, 0.56, 0.28][Math.floor(r / 0.18)] + dark * 0.1;
    };
    egg(crop, BEET, 29, 25, 9.8, 9.4, { skin: ringed, soft: 0.2 });
    pot(front, 28, CLAY, (dark, u, row) => (row === 5 && Math.floor(around(u, 12)) & 1 ? as(CREAM, dark) : dark));
    return {
      layers: [still(back), grows(leaves), hops(crop), still(front)],
      spills: EARTH,
      guest: ["mouse", 17, 32, -1],
    };
  },

  pepper() {
    const [back, crop, front] = [paper(), paper(), paper()];
    hollow(back, 26, 14, CREAM);
    pepper(crop, 11, 17, 8.4, TOMATO, -0.16);
    pepper(crop, 30, 17, 8.4, GOLD, 0.16);
    pepper(crop, MID, 22, 8.8, LIME);
    bowl(front, 26);
    return { layers: [still(back), hops(crop), still(front)], spills: LIME, guest: ["butterfly", 22, 26, 1, 3] };
  },

  blueberry() {
    const [back, leaves, crop, front] = [paper(), paper(), paper(), paper()];
    hollow(back, 25, 13);
    // prettier-ignore
    fan(leaves, GREEN, [MID, 14], [[[12, 2], [5, 4], 4.8, 0.42], [[29, 1], [36, 5], 4.8, 0.56]], veined);
    const heap = [[14, 12], [20.5, 9.5], [27, 12], [9.5, 18], [17, 16], [24, 16], [31.5, 18], [6.5, 24], [13, 22.5], [20.5, 22], [28, 22.5], [34.5, 24]]; // prettier-ignore
    const crown = inks("oO", [BLUE[3], BLUE[4]]);
    for (const [x, y] of heap) {
      berry(crop, x, y, 4.3, BLUE);
      if (dice(x, y) > 0.35) print(crop, ["o o", " O ", "o o"], Math.round(x - 1), Math.round(y - 0.5), crown);
    }
    basket(front, 25, 15.5);
    cloth(front, 25, 15.8);
    return { layers: [still(back), grows(leaves), hops(crop), still(front)], spills: BLUE, guest: ["bee", 22, 19, 1] };
  },
};

/** In this order they stand in the list of the quizzes: neighbours never have the same colour. */
export const EMBLEM_KEYS = ["strawberry", "sunflower", "radish", "pumpkin", "grapes", "corn", "tomato", "cabbage", "carrot", "blueberry", "pepper", "aubergine", "melon", "beetroot"]; // prettier-ignore

const made = new Map();
/**
 * The emblem of a quiz, painted when it is asked for the first time.
 * @param {number} n Any number: which quiz in the list it is (0-based).
 * @returns {{layers: Array<{hops: boolean, sways: boolean, picture: HTMLCanvasElement, foot: number}>, spills: string[],
 *   guest: [string, number, number, number, number?]}} The layers from the back to the front, `foot` = the lowest row of
 *   what is on one. `spills` = colours of what falls off. `guest` = who comes to have a look (GUESTS in emblemLife.js),
 *   where it sits in the end (its feet), whether it looks to the left (-1) or to the right (1), and in which coat.
 */
export function emblemOf(n) {
  const key = EMBLEM_KEYS[((n % EMBLEM_KEYS.length) + EMBLEM_KEYS.length) % EMBLEM_KEYS.length];
  if (!made.has(key)) {
    const { layers, spills, guest } = EMBLEMS[key]();
    made.set(key, {
      layers: layers.map(({ drawing, ...does }) => ({
        ...does,
        foot: Math.ceil((drawing.px.findLastIndex(Boolean) + 1) / PAPER) + 1,
        picture: toCanvas(lined(drawing, false)),
      })),
      spills: spills.map(({ color }) => color),
      guest,
    });
  }
  return made.get(key);
}
