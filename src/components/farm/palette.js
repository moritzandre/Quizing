/* ====================================================================
   FARM PALETTE — what everything on the farm is made of
   --------------------------------------------------------------------
   Framework-free. The tones of a material run from light to dark. Light
   comes from the upper left, by day (sun) and by night (moon).
   ==================================================================== */

import { rgb } from "../scene/pixelTools.js";

export const WOOD = ["#e8bd7c", "#c98f50", "#a9713c", "#7f4d26", "#53301a"];
export const PARCHMENT = ["#fffaf0", "#fbf0d6", "#f1dcae", "#ddbd84"];
export const SOIL = ["#a87245", "#8a5a35", "#6d4427", "#4f2f1a"];
export const WET_SOIL = ["#77502f", "#5e3b22", "#472a17", "#331d10"];
export const LEAF = ["#cfe978", "#8fcf4d", "#55a23c", "#33762f", "#1e5128"];
export const STRAW = ["#ffe9a3", "#f7cb55", "#df9f2f", "#ab6d1e", "#6f4312"];
export const BARN = ["#ee8560", "#d3553a", "#ac3a28", "#7c261d"];
export const TRIM = "#fff3dc";
export const STONE = ["#d9d3c3", "#b4ad9c", "#8a8476", "#625d54"];
export const TIN = ["#f0f6f4", "#b9ccd0", "#839da6", "#566d79"];
export const WATER = ["#c9f3f2", "#7fd3e0", "#46a6c9", "#2b739f"];
/** What shines out of windows and lanterns. */
export const LAMP = ["#fff3c4", "#ffe9ad", "#ffcf6b", "#ff9d3c"];
/** The darkest tone there is, by day and by night. Nothing is pure black. */
export const INK = { day: "#2b180e", night: "#0b1a24" };

const MOONLIGHT = rgb("#16324a");

/**
 * What a tone looks like at night, away from the lanterns.
 * @param {string} hex
 * @param {number} [far] 0 = right in front of us, 1 = on the horizon.
 */
export function atNight(hex, far = 0) {
  const blue = 0.4 + far * 0.3;
  const mixed = rgb(hex).map((v, i) => Math.round(v * 0.72 * (1 - blue) + MOONLIGHT[i] * blue));
  return `#${mixed.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}
