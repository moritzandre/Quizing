/* ====================================================================
   BEETLE ART — the ladybird of the title, and the firefly of the night
   --------------------------------------------------------------------
   Framework-free. Both have the same build, so there is one set of
   drawings for them; the firefly has another coat, and a lamp at its back.
   They look to the right. The ones on their feet stand on the bottom row.
   ==================================================================== */

import { rasterise } from "../scene/pixelTools.js";

/* o outline, a R r shell from light to dark, k its spots, K the body below it, g its end (the lamp), H head,
   e eye, l legs, W w wings */
// prettier-ignore
const DRAWINGS = {
  walk: [
    [
      "   oooo   ",
      "  oaaRRo  ",
      " oaRkRRko ",
      " oRRRRRRHH",
      "gokRRkRrHe",
      "ggorrrroHH",
      "  l  l l  ",
    ],
    [
      "   oooo   ",
      "  oaaRRo  ",
      " oaRkRRko ",
      " oRRRRRRHH",
      "gokRRkRrHe",
      "ggorrrroHH",
      "   l l  l ",
    ],
  ],
  // uphill …
  climb: [
    [
      "    ooo   ",
      "  ooaRRoHH",
      " oaaRkRRHe",
      " oaRRRRRHH",
      "oRkRRRkol ",
      "oRRRkRro  ",
      "gorRrro   ",
      "ggooool   ",
      "   l      ",
    ],
    [
      "    ooo   ",
      "  ooaRRoHH",
      " oaaRkRRHe",
      " oaRRRRRHH",
      "oRkRRRko l",
      "oRRRkRro  ",
      "gorRrrol  ",
      "ggoooo    ",
      "  l       ",
    ],
  ],
  // … and downhill
  dive: [
    [
      "   ooo    ",
      "ooaaRRoo  ",
      "gaRkRRRRo ",
      "gRRRRkRRro",
      "gokRRRRkHH",
      "  orrRRrHe",
      "  loorroHH",
      "       l  ",
    ],
    [
      "   ooo    ",
      "ooaaRRoo  ",
      "gaRkRRRRo ",
      "gRRRRkRRro",
      "gokRRRRkHH",
      "l orrRRrHe",
      "   oorroHH",
      "     l   l",
    ],
  ],
  // the shell opens
  open: [
    [
      "   oo oo  ",
      "  oaRoRRo ",
      " oaRkWRko ",
      " oRRWWWRHH",
      "gorWWWWWHe",
      "ggoKKKKoHH",
      "  l  l l  ",
    ],
  ],
  fly: [
    [
      "  WW   ooo ",
      " WwwW oaRo ",
      " WwwwWaRkRo",
      "  WwwwRRRo ",
      "   WwoRkrHH",
      "ggKKKKrrHHe",
      " ggKKKKKHH ",
      "    l l    ",
    ],
    [
      "       ooo ",
      "      oaRo ",
      "     oaRkRo",
      "     oRRRo ",
      "  WWWoRkrHH",
      "gWwwwWrrHHe",
      "WwwwWKKKHH ",
      " WWW  l l  ",
    ],
  ],
};

const LADYBIRD = { o: "#5a1218", a: "#ff9a7c", R: "#e8402f", r: "#b9282a", k: "#33161a", K: "#33161a", g: null, H: "#33161a", e: "#fff8e8", l: "#33161a", W: "#f4fbff", w: "#bfdbe6" }; // prettier-ignore
const FIREFLY = { o: "#1d1418", a: "#b98a5e", R: "#7d5340", r: "#593630", k: "#7d5340", K: "#3b2424", H: "#d2664a", e: "#fff3c4", l: "#1d1418", W: "#c4dbe4", w: "#7fa0b4" }; // prettier-ignore
const LAMPS = ["#6f7034", "#d3cc48", "#fff59a"]; // out, on its way, lit
/** Where a firefly's lamp is, seen from the middle of its feet: x to the front, y downwards. */
export const LAMP_AT = { walk: [-5, -2], climb: [-5, -2], dive: [-5, -6], open: [-5, -2], fly: [-5, -3] };

const made = new Map();
/**
 * @param {"walk"|"climb"|"dive"|"open"|"fly"} pose
 * @param {number} [i] Which of its two pictures ("open" has only one).
 * @param {number} [lamp] Without it it is a ladybird; a firefly whose lamp is out (0), on its way (1) or lit (2).
 * @returns {HTMLCanvasElement} Painted once and then kept, so only ever copy from it.
 */
export function beetle(pose, i = 0, lamp = -1) {
  const key = pose + i + lamp;
  if (!made.has(key)) made.set(key, rasterise(DRAWINGS[pose][i], lamp < 0 ? LADYBIRD : { ...FIREFLY, g: LAMPS[lamp] }));
  return made.get(key);
}
