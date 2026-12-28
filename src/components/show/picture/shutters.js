/* ====================================================================
   WHAT CLOSES IN FRONT OF A CAMERA
   --------------------------------------------------------------------
   An airlock, the shutters of a window in the snow, the doors of a barn:
   one half of them, painted for the size of the camera. The other half is
   the same one, mirrored. One art pixel is 4 on the screen.

   Framework-free.
   ==================================================================== */

import { pixelRects, svgUri } from "../../pixelArt.js";

/** Screen pixels per art pixel. */
export const ART = 4;

const rect = (x, y, w, h, color) =>
  w > 0 && h > 0 ? `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${color}"/>` : "";

/** An airlock: heavy plates with bolts, and a strip of hazard tape where the halves meet. */
function airlock(w, h) {
  let out = rect(0, 0, w, h, "#2a2150") + rect(0, 0, w, 1, "#6b5cb0") + rect(0, h - 1, w, 1, "#120e2c");
  const plates = h > 40 ? 3 : 2;
  const tall = Math.floor((h - 2) / plates);
  for (let i = 0; i < plates; i++) {
    const y = 1 + i * tall;
    out +=
      rect(2, y + 2, w - 10, tall - 3, "#1c1440") +
      rect(3, y + 3, w - 12, tall - 5, "#372c69") +
      rect(3, y + 3, w - 12, 1, "#5b4d9a") +
      rect(3, y + tall - 3, w - 12, 1, "#231a49");
    for (const x of [4, w - 11]) for (const at of [y + 4, y + tall - 5]) out += rect(x, at, 1, 1, "#a99ce0");
  }
  out += rect(w - 6, 0, 1, h, "#120e2c") + rect(w - 5, 0, 5, h, "#ffc94d");
  // the tape's stripes climb outwards, so that both halves together make arrows
  for (let y = 0; y < h + 5; y++) if (y % 6 < 3) for (let x = 0; x < 5; x++) out += stripe(w - 5 + x, y - x, h);
  return out + rect(w - 1, 0, 1, h, "#120e2c");
}
const stripe = (x, y, h) => (y >= 0 && y < h ? rect(x, y, 1, 1, "#1c1440") : "");

const HEART = [" RR RR ", "RRRRRRR", "RRRRRRR", " RRRRR ", "  RRR  ", "   R   "];

/** A wooden shutter with slats and a heart in it. A light is on behind it. */
function shutter(w, h) {
  let out = rect(0, 0, w, h, "#14532d") + rect(1, 1, w - 2, h - 2, "#1f7a43") + rect(1, 1, w - 2, 1, "#4fae72");
  const sill = Math.max(3, Math.round(h * 0.09));
  out += rect(4, sill, w - 8, h - 2 * sill, "#0f4023");
  for (let y = sill; y < h - sill - 1; y += 4) out += rect(4, y, w - 8, 2, "#2f8f52") + rect(4, y, w - 8, 1, "#58b87a");
  const x = Math.floor(w / 2) - 5;
  const y = Math.max(sill, Math.floor(h * 0.24) - 5);
  out += rect(x, y, 11, 10, "#1f7a43") + rect(x, y, 11, 1, "#4fae72");
  out += pixelRects(HEART, { R: "#ffd45e" }, x + 2, y + 2);
  return out + rect(w - 1, 0, 1, h, "#0b3019");
}

/** Half of a barn's door: red boards, a white frame and a cross on it. */
function barnDoor(w, h) {
  let out = rect(0, 0, w, h, "#a8402c");
  for (let x = 0; x < w; x += 6) out += rect(x, 0, 1, h, "#7f2a1b") + rect(x + 1, 0, 1, h, "#c25a42");
  const thick = h > 30 ? 3 : 2;
  const white = "#f4ead6";
  const shade = "#c9b48e";
  for (let y = thick; y < h - thick; y++) {
    const x = Math.round((y / h) * w);
    out += rect(Math.max(0, x - 2), y, 4, 1, white) + rect(x + 2, y, 1, 1, shade);
    out += rect(Math.max(0, w - x - 2), y, 4, 1, white) + rect(w - x + 2, y, 1, 1, shade);
  }
  out += rect(0, 0, w, thick, white) + rect(0, h - thick, w, thick, white) + rect(0, thick, w, 1, shade);
  out +=
    rect(0, 0, thick, h, white) + rect(w - thick, 0, thick, h, white) + rect(thick, thick, 1, h - thick * 2, shade);
  return out + rect(w - 1, 0, 1, h, "#5c4630");
}

const LOOKS = { classic: airlock, xmas: shutter, farm: barnDoor };
const painted = {};

/**
 * The left half of what closes in front of a camera.
 * @param {string} edition
 * @param {number} width the camera's, in the picture's pixels
 * @param {number} height
 * @returns {string} an address for an image
 */
export function shutterOf(edition, width, height) {
  const w = Math.ceil(width / 2 / ART);
  const h = Math.round(height / ART);
  return (painted[`${edition} ${w} ${h}`] ??= svgUri(LOOKS[edition](w, h), w, h));
}
