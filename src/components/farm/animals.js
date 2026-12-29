/* ====================================================================
   ANIMALS — everybody who lives on the farm
   --------------------------------------------------------------------
   Framework-free. `animal("hen", "peck", 1)` is a canvas with her on it: made
   when it is asked for the first time, and kept. All of them look to the
   right and stand with their feet on the bottom row, in the middle of the
   picture's width, whatever they are doing. So a picture is drawn at
   `x - width / 2`, `y - height`, and nobody jumps when the pose changes.
   (Only a cat that lies on an edge lets its tail hang down below it, by
   TAIL_BELOW pixels.)
   ==================================================================== */

import { box, makeCanvas } from "../scene/pixelTools.js";
import { AFAR } from "./afar.js";
import { HERD } from "./herd.js";
import { compose, paint } from "./puppet.js";
import { WILD } from "./wild.js";
import { TAIL_BELOW, YARD } from "./yard.js";

export { TAIL_BELOW };

const KINDS = { ...HERD, ...YARD, ...WILD, ...AFAR };

/** What everybody can do: `POSES[kind]` = {pose: number of pictures}. */
export const POSES = Object.fromEntries(
  Object.entries(KINDS).map(([kind, { poses }]) => [
    kind,
    Object.fromEntries(Object.entries(poses).map(([pose, pictures]) => [pose, pictures.length])),
  ]),
);

/**
 * How far somebody gets with one picture of a gait, in pixels: `PACE.cow.walk`. Whoever has gone `way` pixels
 * is shown as picture `way / PACE.cow.walk`, and no foot slides.
 */
export const PACE = Object.fromEntries(Object.entries(KINDS).map(([kind, { pace = {} }]) => [kind, pace]));

const picturesOf = (kind, pose) => KINDS[kind].poses[pose] || Object.values(KINDS[kind].poses)[0];
const turn = (i, n) => ((Math.floor(i) % n) + n) % n;

/**
 * A picture as rows of colours (null = transparent), without a canvas.
 * @param {string} kind
 * @param {string} [pose]
 * @param {number} [i]
 * @param {{night?: boolean, coat?: number}} [look]
 */
export function figure(kind, pose = "stand", i = 0, { night = false, coat = 0 } = {}) {
  const { w, coats, build } = KINDS[kind];
  const pictures = picturesOf(kind, pose);
  return paint(compose(build(pictures[turn(i, pictures.length)]), w), coats[turn(coat, coats.length)], night);
}

const shelf = {};

/**
 * An animal. The same picture is always the same canvas: don't draw on it.
 * @param {string} kind A key of POSES.
 * @param {string} [pose] One of its poses.
 * @param {number} [i] Which picture of the pose; counts on and on.
 * @param {{night?: boolean, coat?: number}} [look] By night, and in which coat (0 is the most typical one).
 * @returns {HTMLCanvasElement}
 */
export function animal(kind, pose = "stand", i = 0, { night = false, coat = 0 } = {}) {
  const poses = (shelf[kind] ??= {});
  const made = (poses[pose] ??= []);
  const at = (turn(i, picturesOf(kind, pose).length) * 16 + turn(coat, KINDS[kind].coats.length)) * 2 + (night ? 1 : 0);
  return (made[at] ??= draw(figure(kind, pose, i, { night, coat })));
}

function draw(rows) {
  const canvas = makeCanvas(rows[0].length, rows.length);
  const ctx = canvas.getContext("2d");
  rows.forEach((row, y) => row.forEach((color, x) => color && box(ctx, x, y, 1, 1, color)));
  return canvas;
}
