/* ====================================================================
   THE PLAYERS — as they sit about in the farm's minigames
   --------------------------------------------------------------------
   Framework-free. Dungarees in their colour, a cream-coloured shirt, rubber
   boots, and on top the face (and hat) the machine has given them. Lengths
   are art pixels, times are seconds.
   ==================================================================== */

import { wearsHat } from "../../pixelSprites.js";
import { withOutline } from "../../scene/pixelTools.js";
import { INK } from "../palette.js";
import { mix } from "./country.js";

const LINE = INK.day; // (at night as well: they sit in the light of a lantern)
const BOOTS = ["#d3553a", "#f2b53f", "#5f9f3c", "#3f8fb4", "#b06ab0"];

// prettier-ignore
const BODY = [
  "    TTTTT    ",
  "  WWTLTTTww  ",
  " WWWTTTTTWww ",
  " WWWTYTYTWww ",
  "  WWTTTTTww  ",
  "   TTTTTTt   ",
  "  TTTTTTTTt  ",
  "  TTTtttTTt  ",
];
// a leg that dangles, with a boot
// prettier-ignore
const LEG = [
  "TTt ",
  "TTt ",
  "TTt ",
  "LLl ",
  "SSs ",
  "SSs ",
  "SSSs",
  "SSss",
];

/**
 * Dress a player: `body`, two `legs` (the left one points to the left) and the colour of their `skin`; `hat` = how far
 * it stands above their head, if they have one.
 */
export function dress(a) {
  const boot = BOOTS[a.i % BOOTS.length];
  const leg = { S: boot, s: mix(boot, LINE, 0.35), l: mix(a.color, LINE, 0.3) };
  return Object.assign(a, {
    body: withOutline(a.paint(BODY, { W: "#fff6e4", w: "#dcc9a8", Y: "#ffd36b" }), LINE),
    legs: [LEG.map((row) => [...row].reverse().join("")), LEG].map((rows) => withOutline(a.paint(rows, leg), LINE)),
    skin: mix(a.color, "#ffffff", 0.42),
    hat: wearsHat("farm", a.emoji) ? 4 : 0,
  });
}

/** A line from one point to another, `w` thick. */
export function strand(g, x0, y0, x1, y1, w, color) {
  g.fillStyle = color;
  const len = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
  for (let i = 0; i <= len; i++)
    g.fillRect(Math.round(x0 + ((x1 - x0) * i) / len), Math.round(y0 + ((y1 - y0) * i) / len), w, w);
}

/** A player's arm from the shoulder to the hand. */
export function sleeve(g, a, x0, y0, x1, y1, night) {
  const [lit, shade] = night ? ["#e2d8c6", "#b5a893"] : ["#fff6e4", "#dcc9a8"];
  strand(g, x0 - 1, y0 - 1, x1 - 1, y1 - 1, 4, LINE);
  strand(g, x0, y0 + 1, x1, y1 + 1, 1, shade);
  strand(g, x0 + 1, y0 + 1, x1 + 1, y1 + 1, 1, shade);
  strand(g, x0, y0, x1, y1, 1, lit);
  strand(g, x0 + 1, y0, x1 + 1, y1, 1, lit);
  g.fillStyle = a.skin;
  g.fillRect(Math.round(x1), Math.round(y1), 2, 2);
}
