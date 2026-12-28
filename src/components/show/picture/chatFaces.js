/* ====================================================================
   THE CHAT'S FACE, AND WHAT IT CAN LOOK LIKE
   --------------------------------------------------------------------
   The same speech bubble as in the chat's avatar (CHAT_SPRITE), with the
   faces it makes when it is asked, when it was right, and when it wasn't.
   Framework-free data: rows of 11 pixels.
   ==================================================================== */

import { pixelUri } from "../../pixelArt.js";

const PAINT = { W: "#ffffff", w: "#d9d3ea", K: "#1c1917", R: "#ef4444", B: "#38bdf8" };

const TOP = " WWWWWWWWW ";
const FULL = "WWWWWWWWWWW";
const END = [" WWWWWWWWw ", "    WWw    ", "     W     "];

/** Rows 1 to 6 of the bubble: from above the eyes to below the mouth. */
// prettier-ignore
const FACES = {
  calm:  [FULL, "WWWKWWWKWWW", "WWWKWWWKWWW", FULL,          "WWWKWWWKWWW", "WWWWKKKWWWW"],
  shut:  [FULL, FULL,          "WWKKWWWKKWW", FULL,          "WWWKWWWKWWW", "WWWWKKKWWWW"],
  talk:  [FULL, "WWWKWWWKWWW", "WWWKWWWKWWW", FULL,          "WWWWKKKWWWW", "WWWWKRKWWWW"],
  happy: [FULL, "WWWKWWWKWWW", "WWKWKWKWKWW", FULL,          "WWWKKKKKWWW", "WWWWRRRWWWW"],
  sad:   [FULL, "WWWKWWWKWWW", "WWWKWWWKWWW", "WWWWWWWBWWW", "WWWWKKKWWWW", "WWWKWWWKWWW"],
  think: ["WWWWKWWWKWW", "WWWWKWWWKWW", FULL, FULL,          "WWWWWWWWWWW", "WWWKKKWWWWW"],
  dizzy: ["WWKWKWKWKWW", "WWWKWWWKWWW", "WWKWKWKWKWW", FULL, "WWWKWKWKWWW", "WWWWKWKWWWW"],
};

/**
 * A picture of the chat's face.
 * @param {keyof typeof FACES} look
 * @returns {string} 11 × 10 pixels
 */
export const chatFace = (look) => pixelUri([TOP, ...FACES[look], ...END], PAINT);

/** A little speech bubble: one of the many that a chat is made of. */
export const BUBBLE = pixelUri(
  [" WWWWWWW ", "WWWWWWWWW", "WWKWKWKWW", "WWWWWWWWw", " WWWWWWw ", "  WW     ", "  W      "],
  PAINT,
);

/** In space, where nobody wears a hat: an aerial. The lamp on it is a part of its own, because it blinks. */
export const AERIAL = pixelUri(["  m  ", "  m  ", " MMM "], { m: "#949cce", M: "#cdd4f4" });
