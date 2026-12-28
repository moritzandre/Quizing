/* ====================================================================
   FRAME ART — wall, timber and iron of the picture on the barn wall
   --------------------------------------------------------------------
   Framework-free. A piece of the barn's wall, a frame of thick old timber on
   two ropes, and what stands on its ledge: all of that keeps still and is
   painted once. The sign and the lanterns are pictures of their own, because
   they hang and swing.
   ==================================================================== */

import { bayer } from "../pixelArt.js";
import { clamp, seeded } from "../scene/pixelTools.js";
import {
  BEAM,
  DOWN,
  NOON,
  OUT,
  SILL,
  UP,
  at,
  develop,
  dot,
  ink,
  kept,
  lay,
  noise,
  outline,
  print,
  rect,
  shaded,
  sheet,
} from "./frameTools.js";
import { LAMP, SOIL, TIN, WATER, WOOD } from "./palette.js";

export const IRON = ["#aebcc2", "#7a8a94", "#4f5d67", "#333e47", "#1f272e"];
const [IRON_TOP, IRON_LIGHT, IRON_MIDDLE, IRON_DARK, IRON_LINE] = IRON.map(ink);

/* ---- timber ---- */

const TIMBER = [...WOOD, "#3a2012"].map(ink);

/**
 * A thick, weathered piece of timber, lit on its first edge.
 * @param {number} long
 * @param {number} thick
 * @param {number} seed
 * @returns {(a: number, c: number) => number} Its colour `a` pixels along and `c` pixels across.
 */
function timber(long, thick, seed) {
  const rnd = seeded(seed);
  const place = seed * 5.3; // where in the noise it is
  const many = Math.max(1, Math.round(long / 46));
  const knots = Array.from({ length: many }, (_, i) => ({
    a: ((i + 0.25 + rnd() * 0.5) * long) / many,
    c: 2 + rnd() * (thick - 5),
    r: 1.3 + rnd() * 0.9,
  }));
  const cracks = [0, 1].map((end) => ({ end, c: 2 + Math.floor(rnd() * (thick - 4)), long: 5 + rnd() * 8 }));
  return (a, c) => {
    if (c === 0) return TIMBER[noise(a * 0.16, place) > 0.74 ? 1 : 0];
    let bent = c;
    for (const k of knots) {
      const [da, dc] = [(a - k.a) / 1.7, c - k.c];
      const d = Math.hypot(da, dc);
      if (d < k.r * 0.55) return TIMBER[4];
      if (d < k.r + 0.35) return TIMBER[3];
      if (d < k.r + 1.1) return TIMBER[dc > 0 || da > 0 ? 1 : 2];
      // the grain goes around it
      bent -= Math.sign(dc) * 1.5 * Math.exp(-(da * da) / (k.r * 3)) * Math.max(0, 1 - Math.abs(dc) / 5);
    }
    for (const k of cracks) {
      const from = k.end ? long - 1 - a : a;
      if (c === k.c && from < k.long) return TIMBER[4];
      if (c === k.c + 1 && from < k.long - 2) return TIMBER[1];
    }
    const streak = noise(a * 0.05, bent * 1.35 + place) - 0.5;
    const fine = noise(a * 0.34 + 20, bent * 2.2 + place) - 0.5;
    const f = 0.12 + (c / (thick - 1)) * 0.5 + streak * 0.75 + fine * 0.2;
    return TIMBER[clamp(Math.floor(f * 5 + (bayer(a, c) - 0.5) * 0.5), 0, 4)];
  };
}

/* ---- the wall ---- */

const WALL = 17; // how far the boards reach to either side of the picture
const HORNS = 13; // … and the upper beam …
const LEDGE = 18; // … and the lower one

/** A barn's red, as deep as old paint gets, and the bare wood where it has come off. */
const PAINT = ["#dd7256", "#bd4c37", "#a63a2a", "#8f2f22", "#6f231a", "#4c1711"].map(ink);
const BARE = ["#a4856a", "#7f6350"].map(ink);

/** The barn's wall: old boards, none as long as its neighbour; where a hook is, they reach up to it. */
function paintWall(s, W, H, hooks) {
  const rnd = seeded(41);
  const steps = [2, 0, 3, 1, 4, 1, 3, 0, 2, 4, 1];
  for (let x = -WALL, n = 0; x < W + WALL; n++) {
    const rest = W + WALL - x;
    const w = rest < 13 ? rest : rest < 20 ? Math.round(rest / 2) : 8 + Math.floor(rnd() * 3);
    const top = hooks.some((h) => h >= x - 1 && h <= x + w) ? -UP + 3 : -BEAM - 5 - steps[n % steps.length];
    const bottom = H + SILL + 4 + (steps[(n * 3 + 1) % steps.length] >> 1);
    const face = n % 3 === 1 ? 3 : 2;
    const chip = 1 + Math.floor(rnd() * (w - 3)); // a splinter is missing at either end
    for (let i = 0; i < w; i++) {
      const first = top + (i === chip ? 1 : 0);
      const hidden = x + i > -BEAM && x + i < W + BEAM - 1; // where the frame and the picture are in front of it
      for (let y = first; y <= bottom - (i === w - 1 - chip ? 1 : 0); y++) {
        if (hidden && y === 2 - BEAM) y = H + SILL - 3;
        const edge = i === 0 ? face - 1 : i === w - 1 ? 5 : face;
        dot(s, x + i, y, PAINT[y > first ? edge : i === w - 1 ? 3 : 0]);
      }
    }
    // its grain
    for (let k = 0; k < 7; k++) {
      const [i, y, long] = [1 + Math.floor(rnd() * (w - 2)), top + 1 + rnd() * (bottom - top - 8), 5 + rnd() * 18];
      for (let j = Math.round(y); j < Math.min(bottom, y + long); j++)
        dot(s, x + i, j, PAINT[k % 3 ? face + 1 : face - 1]);
    }
    // here and there the paint has come off; its edge throws a shadow
    for (let k = 0; k < 2; k++) {
      const [cx, cy] = [x + 2 + rnd() * (w - 5), top + 8 + rnd() * (bottom - top - 20)];
      const [a, b] = [0.8 + rnd() * 1.1, 2.5 + rnd() * 4];
      for (let y = Math.floor(cy - b); y <= cy + b; y++)
        for (let i = 1; i < w - 1; i++) {
          const d = Math.hypot((x + i - cx) / a, (y - cy) / b);
          if (d < 1) dot(s, x + i, y, BARE[(x + i + (y >> 2)) % 3 ? 0 : 1]);
          else if (d < 1 + 0.9 / a && x + i < cx) dot(s, x + i, y, PAINT[4]);
        }
    }
    // nailed on
    for (const y of [-BEAM - 3, H + SILL + 1]) {
      dot(s, x + (w >> 1), y, IRON_LINE);
      dot(s, x + (w >> 1), y - 1, IRON_LIGHT);
    }
    x += w;
  }
}

/* ---- the frame ---- */

/** The four pieces of timber, and the dark lines along the picture. */
function paintTimber(s, W, H) {
  const upper = timber(W + HORNS * 2, BEAM - 1, 5);
  const lower = timber(W + LEDGE * 2, SILL - 1, 23);
  const posts = [timber(H + 4, BEAM - 1, 11), timber(H + 4, BEAM - 1, 37)];
  const rim = ink("#2f1a0f");
  for (let y = 0; y < H; y++) {
    for (let c = 0; c < BEAM - 1; c++) {
      // below the upper beam lies its shadow
      const shade = y < 2 || (y < 4 && bayer(c, y) > 0.5) ? 0.45 : 0;
      dot(s, -BEAM + c, y, shaded(posts[0](y, c), shade));
      dot(s, W + 1 + c, y, shaded(posts[1](y + 9, c), shade));
    }
    dot(s, -1, y, rim);
    dot(s, W, y, rim);
  }
  /** The corners are worn off, and where it was sawn off you see its rings. */
  const ends = (a, long, c, thick) => {
    const from = Math.min(a, long - 1 - a);
    if (from > 1) return null;
    if (from === 1) return c % 3 === 1 ? TIMBER[3] : TIMBER[1];
    return c === 0 || c === thick - 1 ? 0 : TIMBER[c % 3 === 2 ? 2 : 0];
  };
  const lying = (wood, sticksOut, y, thick) => {
    const long = W + sticksOut * 2;
    for (let a = 0; a < long; a++)
      for (let c = 0; c < thick; c++) dot(s, a - sticksOut, y + c, ends(a, long, c, thick) ?? wood(a, c));
  };
  lying(upper, HORNS, -BEAM, BEAM - 1);
  lying(lower, LEDGE, H + 1, SILL - 1);
  for (const y of [-1, H]) rect(s, -BEAM, y, W + BEAM * 2, 1, rim);
  // pegs where the timbers have been put together
  for (const [x, y] of [
    [-12, -6],
    [W + 10, -6],
    [-15, H + 4],
    [W + 13, H + 4],
  ]) {
    rect(s, x - 1, y - 1, 4, 4, TIMBER[4]);
    rect(s, x, y, 2, 2, TIMBER[1]);
    dot(s, x, y, TIMBER[0]);
  }
}

/** Moss on the timber's upper edge, where the rain stays longest. */
function paintMoss(s, W) {
  const green = ["#b9cf5e", "#83a43a", "#587a2b"].map(ink);
  const rnd = seeded(77);
  for (let x = 17; x < W - 14; x += 34 + rnd() * 30) {
    const long = 5 + rnd() * 6;
    for (let i = 0; i < long; i++) {
      const f = Math.sin(((i + 0.5) / long) * Math.PI);
      const down = Math.floor(f * 2.2 + rnd() * 1.3);
      for (let c = f > 0.6 ? -1 : 0; c < down; c++)
        dot(s, Math.round(x + i), -BEAM + c, green[clamp(c + (rnd() < 0.35 ? 1 : 0), 0, 2)]);
    }
  }
}

const SNOW = ["#ffffff", "#e4eff6", "#b3cadb"].map(ink);
/** In winter: snow on whatever there is above the picture, `deep` pixels of it at the least. */
function paintSnow(s, from, to, deep) {
  for (let x = from; x <= to; x++) {
    let y = -s.oy;
    while (y < 0 && !at(s, x, y)) y++;
    const edge = Math.min(1, (Math.min(x - from, to - x) + 1) / 3);
    const high = Math.round((deep + noise(x * 0.21, deep * 9) * 2 - 0.6) * edge);
    const down = noise(x * 0.4, 11) > 0.56 ? 2 : 1;
    for (let k = -high; k < down; k++) dot(s, x, y + k, SNOW[k === -high ? 0 : k < 0 ? 1 : 2]);
  }
}

/** An iron strap. */
function paintStrap(s, x, y, w, h) {
  const flat = w > h;
  rect(s, x, y, w, h, IRON_MIDDLE);
  rect(s, x, y, w, 1, IRON_LIGHT);
  rect(s, x, y, 1, h, IRON_LIGHT);
  if (flat) rect(s, x + 1, y + h - 1, w - 1, 1, IRON_DARK);
  else rect(s, x + w - 1, y + 1, 1, h - 1, IRON_DARK);
}
/** The iron angles that hold the corners together, with their shadow on the wood. */
function paintBrackets(s, W, H) {
  for (const right of [0, 1])
    for (const low of [0, 1]) {
      const piece = sheet(20, 20, 2, 2);
      paintStrap(piece, 0, low ? 11 : 0, 15, 4);
      paintStrap(piece, right ? 11 : 0, 0, 4, 15);
      for (const [i, j] of [
        [right ? 12 : 1, low ? 12 : 1],
        [right ? 1 : 12, low ? 12 : 1],
        [right ? 12 : 1, low ? 1 : 12],
      ]) {
        rect(piece, i, j, 2, 2, IRON_LINE);
        dot(piece, i, j, IRON_TOP);
      }
      outline(piece);
      const [px, py] = [right ? W - 8 : -7, low ? H - 8 : -7];
      for (let j = 0; j < 20; j++)
        for (let i = 0; i < 20; i++) {
          const under = at(s, px + i - 1, py + j - 1);
          if (piece.px[j * 20 + i] && under) dot(s, px + i - 1, py + j - 1, shaded(under, 0.4));
        }
      lay(s, piece, px, py);
    }
}

/** A rope: twice around the upper beam, and up to a hook in the wall. */
function paintRope(s, x) {
  const [light, middle, dark, line] = ["#f6dfa0", "#cf9d4c", "#94632c", "#4a2a16"].map(ink);
  const hook = -UP + 5;
  const piece = sheet(15, UP, 7, UP);
  for (let y = hook + 1; y <= -BEAM; y++) {
    const f = (y - hook) / (-BEAM - hook);
    for (const side of [-1, 1]) {
      const i = Math.round(side * f * 2.6 - 0.5);
      dot(piece, i, y, (y + side) % 3 ? light : dark);
      dot(piece, i + 1, y, (y + side) % 3 ? middle : dark);
    }
  }
  for (const turn of [-4, 1])
    for (let c = 0; c < BEAM; c++) {
      const i = turn + (c > 5 ? 1 : 0);
      for (let k = 0; k < 3; k++)
        dot(piece, i + k, c - BEAM, (c + k) % 3 === 2 ? dark : k === 0 || c === 0 ? light : middle);
    }
  // its line keeps to the outside: between the strands there is only shadow
  outline(piece);
  for (let c = 1; c < BEAM; c++) dot(piece, c > 5 ? 0 : -1, c - BEAM, line);
  lay(s, piece, x, 0);
  rect(s, x - 2, hook - 2, 4, 4, IRON_LINE);
  rect(s, x - 1, hook - 1, 2, 2, IRON_MIDDLE);
  dot(s, x - 1, hook - 1, IRON_TOP);
}

// prettier-ignore
const POT = [
  "wwwwwwwww",
  " bbbbbbd ",
  " wBbbbbd ",
  " wBbbbbd ",
  " wBbbbdd ",
  "  Bbbbd  ",
  "  bbddd  ",
];
const ENAMEL = { w: WATER[0], B: WATER[1], b: WATER[2], d: WATER[3] };
// prettier-ignore
const CAN = [
  "    hhh   ",
  "l  h   h  ",
  "ll TTTTmh ",
  " lmTmmmDh ",
  "  lTmmdDh ",
  "   Tmmdhh ",
  "   mmmdD  ",
  "   mmddD  ",
];
/** On the ledge: the old enamel pot in which the plant grows, and what it is watered with; or a second pot. */
function paintLedge(s, W, H, pots) {
  const pot = sheet(13, 11, 2, 3);
  print(pot, POT, 0, 0, ENAMEL);
  rect(pot, 1, -1, 7, 1, ink(SOIL[2]));
  dot(pot, 2, -1, ink(SOIL[1]));
  dot(pot, 5, -1, ink(SOIL[1]));
  outline(pot);
  lay(s, pot, -LEDGE, H - 6);
  if (pots > 1) lay(s, pot, W + 9, H - 6);
  else {
    const can = sheet(14, 12, 2, 2);
    print(can, CAN, 0, 0, { h: TIN[2], T: TIN[0], l: TIN[1], m: TIN[1], d: TIN[2], D: TIN[3] });
    lay(s, outline(can), W + 9, H - 7);
  }
}

/** Where the ropes are: near the corners; a picture that is hardly wider than a cat hangs from a single one. */
export const ropesAt = (W) => (W > 60 ? [9, W - 9] : [Math.round(W / 2)]);

/**
 * Everything that stands still: wall, timber, iron, ropes and what is on the ledge.
 * @param {number} W Size of the picture.
 * @param {number} H
 * @param {{night: boolean, season: string, pots: number}} how `pots` = how many plants grow around it.
 * @returns {HTMLCanvasElement} Its 0/0 is the picture's upper left corner.
 */
export function paintStill(W, H, { night, season, pots }) {
  const blank = () => sheet(W + OUT * 2, H + UP + DOWN, OUT, UP);
  const snowed = season === "winter";
  const all = blank();
  paintWall(all, W, H, ropesAt(W));
  if (snowed) paintSnow(all, -WALL, W + WALL - 1, 0.9);
  outline(all);
  const wood = blank();
  paintTimber(wood, W, H);
  if (snowed) {
    paintSnow(wood, -HORNS, W + HORNS - 1, 1.4);
  } else paintMoss(wood, W);
  outline(wood);
  // the frame's shadow on the wall
  for (let y = -UP; y < H + DOWN; y++)
    for (let x = -OUT; x < W + OUT; x++) {
      const under = at(all, x, y);
      if (!under) continue;
      const dark = at(wood, x - 2, y - 2) ? 0.5 : at(wood, x - 3, y - 4) && bayer(x + OUT, y + UP) > 0.4 ? 0.36 : 0;
      if (dark) dot(all, x, y, shaded(under, dark));
    }
  lay(all, wood);
  paintBrackets(all, W, H);
  for (const x of ropesAt(W)) paintRope(all, x);
  paintLedge(all, W, H, pots);
  rect(all, 0, 0, W, H, 0); // nothing of all this may lie on the picture …
  const canvas = develop(all, { night, W });
  const ctx = canvas.getContext("2d");
  for (const [i, alpha] of [0.44, 0.24, 0.1].entries()) {
    // … except for its shadow: the picture lies a little deeper than the frame
    ctx.fillStyle = `rgb(24 12 6 / ${alpha})`;
    ctx.fillRect(OUT, UP + i, W, 1);
    ctx.fillRect(OUT + i, UP + i + 1, 1, H - i - 1);
  }
  return canvas;
}

/* ---- what hangs from it ---- */

const picture = kept();
const CHAIN = 5;
const BOARD = 13; // how high it is, without its chains
// prettier-ignore
const LINKS = [
  " kak ",
  "ka ck",
  " kck ",
  " kbk ",
  " kbk ",
  " a c ",
  " bwc ",
  "  c  ",
];

/**
 * A wooden sign on two short chains; its 0/0 is the middle of the board.
 * @param {number} wide
 * @param {{night: boolean, glow: number}} light
 */
export const paintSign = (wide, light) =>
  picture(`sign ${wide}`, light, () => {
    const [left, top] = [-(wide >> 1), -(BOARD >> 1)];
    const s = sheet(wide + 2, CHAIN + BOARD + 2, 1 - left, 1 + CHAIN - top);
    const tones = ["#c08a50", "#855631", "#704628", "#5c381f", "#452814"].map(ink);
    for (let y = 0; y < BOARD; y++)
      for (let x = 0; x < wide; x++) {
        if ((x === 0 || x === wide - 1) && (y === 0 || y === BOARD - 1)) continue;
        const grain = noise(x * 0.07, y * 0.9);
        const tone = y === 0 ? 0 : y === BOARD - 1 ? 4 : x === 0 || grain > 0.66 ? 1 : grain < 0.3 ? 3 : 2;
        dot(s, left + x, top + y, tones[tone]);
      }
    outline(s);
    // from an eye in the timber to one in the board
    const key = { a: IRON[0], b: IRON[1], c: IRON[2], k: IRON[4], w: "#452814" };
    for (const x of [1, wide - 6]) print(s, LINKS, left + x, top - CHAIN, key);
    return s;
  });

// prettier-ignore
const LANTERN = [
  "   n   ",
  "  n n  ",
  "  nnn  ",
  " NNNnd ",
  " gGgGd ",
  " GfFGd ",
  " GFFgd ",
  " GfFgd ",
  " gGgGd ",
  "NNNNnnd",
];
/**
 * One of the lanterns; its 0/0 is the flame. It always looks as by day: at night it has light enough of its own.
 * @param {boolean} night Then it burns.
 * @param {number} flame One of its three flames.
 */
export const paintLantern = (night, flame) =>
  picture(`lantern ${night} ${flame}`, NOON, () => {
    const s = sheet(9, 12, 4, 7);
    const glass = night
      ? { g: LAMP[3], G: LAMP[2], f: LAMP[1], F: "#ffffff" }
      : { g: "#8fb7bd", G: "#c4dfdf", f: "#e9f5f1", F: "#ffffff" };
    const rows = LANTERN.map((row, j) => (night && j === 4 + flame ? row.replace("f", "F") : row));
    print(s, rows, -3, -6, { N: IRON[1], n: IRON[2], d: IRON[3], ...glass });
    return outline(s);
  });
