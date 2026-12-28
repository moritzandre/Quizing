/* ====================================================================
   PUPPETS — how the picture of an animal is put together
   --------------------------------------------------------------------
   Framework-free, and without a canvas: a picture is rows of letters, one
   letter per pixel, a space is transparent. An animal is a handful of small
   drawings (body, head, legs, tail) that lie on top of each other, so a new
   pose is only a matter of where its parts are.

   A letter stands for a tone of a material, from lit to shaded; what colour
   that is, the coat says (see `paint`). The line around the figure isn't
   drawn by hand: it follows whatever shape the parts make together, in the
   dark tone of the material it runs along.
   ==================================================================== */

import { rgb } from "../scene/pixelTools.js";
import { INK } from "./palette.js";

/** The letters of each material, from light to dark. */
export const LETTERS = {
  coat: "1234", // fur, feathers, skin
  mark: "567", // patches, stripes, a wing
  pale: "890", // belly, breast, face
  skin: "Ppq", // snout, udder, paws, the inside of an ear
  comb: "Rr", // comb and wattles, a collar
  horn: "Yy", // horns, beaks
  hoof: "Ff", // hooves, claws
  gold: "Gg", // a bell
  tail: "Aab", // a rooster's feathers, a drake's head
  soil: "Mmn", // what a mole digs up, what a pig likes
  plant: "Vv", // what sticks out of a mouth
  // thin or small as they are, these have no line around them:
  legs: "Ll", // a bird's legs, a pig's tail
  dirt: "Dd", // crumbs that fly
  water: "Ww", // ripples
};
/** Faces: pupil, the light in it, iris, an eye that is shut, a nostril, an open mouth and its tongue. */
export const FACE = {
  K: INK.day,
  E: "#ffffff",
  I: "#ffd23f",
  k: "#4a2c1c",
  N: "#8c463f",
  T: "#8e2a26",
  t: "#f08a7c",
};

const FACES = Object.keys(FACE).join("");

const DARKER = {};
const DEEPEST = {};
for (const tones of Object.values(LETTERS))
  [...tones].forEach((c, i) => {
    DARKER[c] = tones[Math.min(i + 1, tones.length - 1)];
    DEEPEST[c] = tones[tones.length - 1];
  });

/* How a part is laid on the others: */
/** On the far side of the animal: a tone darker. */
export const FAR = 1;
/** In front of something of the same colour: what is behind gets a dark edge along it. */
export const LINE = 2;
/** Mirrored. */
export const FLIP = 4;

/** The options for `n` pictures in a row. */
export const pictures = (n, make) => Array.from({ length: n }, (_, i) => make(i));

const TALL = 44; // no picture is higher

/**
 * Lay drawings on top of each other.
 * @param {Array<[string[], number, number?, number?]>} layers Drawing, its left edge, how high above the
 *   ground its lowest row is (what is below 0 can't be seen), and how it is laid (FAR, LINE, FLIP).
 * @param {number} w Width of the picture.
 * @returns {string[][]} Rows of letters; the last row stands on the ground, the first one is free.
 */
export function compose(layers, w) {
  const sheet = Array.from({ length: TALL }, () => new Array(w).fill(" "));
  for (const layer of layers) {
    if (!layer) continue;
    const [rows, x, y = 0, how = 0] = layer;
    const put = [];
    rows.forEach((row, j) => {
      const at = TALL - 1 - y - (rows.length - 1 - j);
      for (let i = 0; i < row.length; i++) {
        const c = row[how & FLIP ? row.length - 1 - i : i];
        if (c === " " || at < 0 || at >= TALL || x + i < 0 || x + i >= w) continue;
        put.push([at, x + i, how & FAR ? DARKER[c] || c : c]);
      }
    });
    if (how & LINE) {
      const mine = new Set(put.map(([j, i]) => j * w + i));
      for (const [j, i] of put)
        for (const [nj, ni] of [[j - 1, i], [j + 1, i], [j, i - 1], [j, i + 1]]) {
          const behind = sheet[nj]?.[ni];
          if (behind && DEEPEST[behind] && !mine.has(nj * w + ni)) sheet[nj][ni] = DEEPEST[behind];
        } // prettier-ignore
    }
    for (const [j, i, c] of put) sheet[j][i] = c;
  }
  const top = sheet.findIndex((row) => row.some((c) => c !== " "));
  return sheet.slice(Math.max(0, top - 1));
}

const hex = (v) => `#${v.map((n) => Math.round(n).toString(16).padStart(2, "0")).join("")}`;
/** A tone between two others. */
const mix = (a, b, f) => hex(rgb(a).map((v, i) => v + (rgb(b)[i] - v) * f));

const MOONBEAM = "#cfe6f7";
const NIGHT = rgb("#16324a");

/**
 * A tone by night. The dark takes the colour from hills and meadows (`atNight` in palette.js); who stands
 * right in front of us keeps most of it, or nobody could tell a chick from a pebble.
 */
function byNight(color) {
  const tones = rgb(color);
  const grey = tones[0] * 0.3 + tones[1] * 0.59 + tones[2] * 0.11;
  return hex(tones.map((v, i) => Math.max(0, (grey + (v - grey) * 1.3) * 0.64) + NIGHT[i] * 0.3));
}

/**
 * Give the letters of a picture their colours, and put a line around it.
 * @param {string[][]} rows From `compose`.
 * @param {Record<string, string[]>} coat Per material its tones and, last, the colour of its outline.
 * @param {boolean} night
 * @returns {Array<Array<string|null>>} Rows of colours, null = transparent.
 */
export function paint(rows, coat, night) {
  const tone = { ...FACE, ...coat.face };
  const edge = {};
  const glow = {};
  for (const [material, letters] of Object.entries(LETTERS))
    [...letters].forEach((c, i) => {
      const tones = coat[material];
      if (!tones) return;
      tone[c] = tones[i];
      glow[c] = i ? 0 : 0.05;
      const line = tones[letters.length];
      if (line) edge[c] = { shade: line, lit: mix(line, tones[letters.length - 1], 0.45) };
    });
  const line = coat.coat[LETTERS.coat.length];
  for (const c of FACES) edge[c] = { shade: line, lit: line };

  const at = (j, i) => {
    const c = rows[j]?.[i];
    return c && c !== " " ? c : null;
  };
  return rows.map((row, j) =>
    row.map((c, i) => {
      if (c !== " ") {
        if (!night) return tone[c];
        // eyes shine in the dark
        if ("EI".includes(c)) return mix(tone[c], "#9fc4dd", 0.12);
        // the moon stands in the upper left
        const rim = FACES.includes(c) ? 0 : !at(j - 1, i) ? 0.28 : !at(j, i - 1) ? 0.14 : 0;
        return mix(byNight(tone[c]), MOONBEAM, rim + (glow[c] || 0));
      }
      const side = [at(j, i - 1), at(j - 1, i)].find((n) => n && edge[n]);
      const other = [at(j + 1, i), at(j, i + 1)].find((n) => n && edge[n]);
      if (!side && !other) return null;
      const colour = side ? edge[side].shade : edge[other].lit;
      return night ? byNight(colour) : colour;
    }),
  );
}

/** The same face with its eyes shut: of each eye only the lowest row stays, as lashes. Above it there is fur. */
export function shut(rows) {
  const eye = (c) => c === "K" || c === "E" || c === "I";
  return rows.map((row, j) =>
    [...row]
      .map((c, i) => {
        const open = eye(rows[j + 1]?.[i]);
        if (!open || !(eye(c) || c === "k")) return eye(c) ? "k" : c;
        return [...row.slice(0, i)].reverse().find((n) => !eye(n) && n !== "k");
      })
      .join(""),
  );
}

/* ---- legs ---- */

/**
 * Where a foot is while its owner walks, one picture per pixel of way: [forward, lifted]. On the ground
 * it goes back by a pixel from picture to picture, so it stays where it is while the body moves on.
 */
// prettier-ignore
export const STEP = {
  long: [[3, 0], [2, 0], [1, 0], [0, 0], [-1, 0], [-2, 0], [-3, 0], [-3, 1], [-2, 2], [0, 2], [2, 2], [3, 1]],
  middle: [[2, 0], [1, 0], [0, 0], [-1, 0], [-2, 0], [-1, 1], [1, 1], [2, 1]],
  short: [[1, 0], [0, 0], [-1, 0], [0, 1]],
};

/** A leg that is stretched forward or back: its foot is `dx` pixels away from where it hangs down. */
export function swing(rows, dx) {
  if (!dx) return rows;
  const wide = Math.abs(dx);
  return rows.map((row, j) => {
    const by = Math.round((dx * j) / (rows.length - 1)) + (dx < 0 ? wide : 0);
    return " ".repeat(by) + row + " ".repeat(wide - by);
  });
}

/** A drawing that slopes: its right end is `by` pixels higher than its left end (or lower, if `by` is negative). */
export function tilt(rows, by) {
  const last = rows[0].length - 1;
  const more = Math.abs(by);
  const up = (i) => Math.round((by * i) / last + (by < 0 ? more : 0));
  return Array.from({ length: rows.length + more }, (_, j) =>
    [...rows[0]].map((_, i) => rows[j - more + up(i)]?.[i] ?? " ").join(""),
  );
}

/**
 * The legs of a walking animal. The hind leg goes first, the front leg on the same side follows a
 * quarter of the way later, then the other side: so there are always at least two feet on the ground.
 * Whoever has only two legs puts them forward in turn.
 * @param {Array<[string[], number, number?]>} legs Near hind, near front, far hind, far front (or near and
 *   far): drawing, place, how it is laid.
 * @param {number} i Which picture.
 * @param {number[][]} steps One of STEP: it has as many pictures as pixels of way.
 */
export function walk(legs, i, steps) {
  const n = steps.length;
  return legs.map(([rows, x, how = 0], k) => {
    const [dx, up] = steps[(i + n - (k * n) / legs.length) % n];
    return [swing(rows, dx), x + Math.min(0, dx), up, how];
  });
}
