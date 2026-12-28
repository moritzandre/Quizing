/* ====================================================================
   RIDE PROPS — the farm's shared pictures, for painting with
   --------------------------------------------------------------------
   Framework-free. Things, plants and animals of the library (things.js,
   crops.js, animals.js) as sheets for rideBrush.js. They are taken as lists
   of colours: a canvas would have to be read back first, and that can wait
   for the graphics card for a long time.

   Always the way they look by day: what stands on a sheet is turned into
   night together with everything else on it.
   ==================================================================== */

import { figure } from "./animals.js";
import { cropPicture, fruitPicture } from "./crops.js";
import { createSheet, ink } from "./rideBrush.js";
import { thingPicture } from "./things.js";

const shelf = new Map();
const once = (key, make) => {
  if (!shelf.has(key)) shelf.set(key, make());
  return shelf.get(key);
};

function sheetOf({ w, h, px }) {
  const s = createSheet(w, h);
  px.forEach((color, i) => color && (s.px[i] = ink(color)));
  return s;
}

const kind = ({ snow = false, frost = false } = {}) => `${snow}${frost}`;

/** One of THINGS. @param {{snow?: boolean, frost?: boolean}} [look] */
export const prop = (name, look) => once(`thing ${name} ${kind(look)}`, () => sheetOf(thingPicture(name, look)));

/** One of CROPS, `stage` = 0 … 4. */
export const plant = (key, stage, look) =>
  once(`crop ${key} ${stage} ${kind(look)}`, () => sheetOf(cropPicture(key, stage, look)));

/** One of FRUITS. */
export const harvest = (key) => once(`fruit ${key}`, () => sheetOf(fruitPicture(key)));

/** An animal; its feet are on the bottom row. */
export const beast = (name, pose = "stand", i = 0, coat = 0) =>
  once(`animal ${name} ${pose} ${i} ${coat}`, () => {
    const rows = figure(name, pose, i, { coat });
    return sheetOf({ w: rows[0].length, h: rows.length, px: rows.flat() });
  });
