/* ====================================================================
   TONES — making further colours out of the farm's own
   --------------------------------------------------------------------
   Framework-free. For pieces that change their colour on the way (a flower
   that turns red) or don't know it beforehand (a radish in the colour of
   whoever holds the phone).
   ==================================================================== */

import { clamp, rgb, smooth } from "../scene/pixelTools.js";

const hexOf = (channels) =>
  `#${channels.map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, "0")).join("")}`;

/**
 * One colour pulled towards another.
 * @param {string} hex
 * @param {string} other
 * @param {number} f How far, 0 … 1.
 * @returns {string}
 */
export function mix(hex, other, f) {
  const to = rgb(other);
  return hexOf(rgb(hex).map((v, i) => v + (to[i] - v) * f));
}

/** "#rrggbb" as [hue in degrees, saturation, lightness]. */
function hsl(hex) {
  const [r, g, b] = rgb(hex).map((v) => v / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (!d) return [0, 0, l];
  const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, d / (1 - Math.abs(2 * l - 1)), l];
}

function fromHsl(h, s, l) {
  const a = s * Math.min(l, 1 - l);
  const channel = (n) => {
    const k = (n + h / 30 + 12) % 12;
    return (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))) * 255;
  };
  return hexOf([channel(0), channel(8), channel(4)]);
}

/** A hue, turned by at most `by` degrees towards another one. */
const towards = (h, goal, by) => {
  const way = ((goal - h + 540) % 360) - 180;
  return (h + Math.sign(way) * Math.min(Math.abs(way), by) + 360) % 360;
};

/**
 * The tones of something shiny in that colour, from light to dark: towards the sun they get warmer, in the shade
 * cooler. The last one is for the line around it.
 * @param {string} hex
 * @returns {string[]} Six tones; the third is the colour itself.
 */
export function ladder(hex) {
  const [h, s, l] = hsl(hex);
  // greens and turquoises would turn into neon signs
  const calm = 1.05 - 0.28 * smooth(60, 120, h) * (1 - smooth(190, 215, h));
  const lit = (f, by) => fromHsl(towards(h, 55, by), Math.min(1, s * calm), l + (1 - l) * f);
  const dim = (f, by) => fromHsl(towards(h, 285, by), s * (0.75 + f * 0.25), l * f);
  return [lit(0.48, 12), lit(0.22, 6), hex, dim(0.8, 8), dim(0.6, 16), dim(0.34, 22)];
}
