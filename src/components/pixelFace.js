/* ====================================================================
   PIXEL FACE — an avatar for a canvas
   --------------------------------------------------------------------
   Framework-free. The same characters as in PixelSprite (pixelAvatar.jsx),
   as little round pictures with open and with closed eyes: for the
   minigames between the rounds, and for the crew that travels along.
   ==================================================================== */

import { ALL_DRAWINGS, EYES, HATS, PAINTS, SPRITES, isEye, mirrorRow, shade, wearsHat } from "./pixelSprites.js";
import { box, makeCanvas, rasterise, stamp } from "./scene/pixelTools.js";

/** An avatar's diameter. */
export const FACE = 15;
/** Where an edition's hat sits, seen from the avatar's upper left corner. */
export const HAT_AT = { xmas: { x: 1.5, y: -5 }, farm: { x: 0, y: -4 } };
/** In which row of an avatar a character begins (they aren't all of the same height). */
export const spriteTop = (rows) => Math.round((FACE - rows.length) / 2);

/** A player's colour, or one that will do. */
export const colorOf = (color) => (/^#[0-9a-f]{6}$/i.test(color) ? color : "#6366f1");

/** An avatar as a round badge: with its eyes open, and shut. */
export function paintFace(color, emoji) {
  const rows = (ALL_DRAWINGS[emoji] || SPRITES.ghost).map(mirrorRow);
  const palette = { ...PAINTS, D: shade(color, -0.42), L: shade(color, 0.4) };
  const asleep = rows.map((row, y) => row.replace(/\S/g, (c) => (isEye(emoji, y, c) ? EYES[emoji].lid : c)));
  const mid = (FACE - 1) / 2;
  return [false, true].map((shut) => {
    const canvas = makeCanvas(FACE, FACE);
    const ctx = canvas.getContext("2d");
    for (let y = 0; y < FACE; y++)
      for (let x = 0; x < FACE; x++) {
        const d = Math.hypot(x - mid, y - mid);
        if (d > mid + 0.6) continue;
        const side = d > mid - 0.9 ? x + y - mid * 2 : 0; // the rim is lit from the upper left
        box(ctx, x, y, 1, 1, shade(color, side < -2 ? 0.5 : side > 2 ? -0.35 : 0));
      }
    stamp(ctx, shut ? asleep : rows, 2, spriteTop(rows), palette);
    return canvas;
  });
}

const hats = {}; // edition → its hat, painted

/**
 * How to draw somebody's face: `(ctx, x, y, t, up)` with its middle at x/y. It blinks now and then. `up` = how high above
 * the head the hat is, if somebody lifts it (or loses it).
 * @param {string} color
 * @param {string} emoji
 * @param {{hats?: string, i?: number}} [look] `hats` = with the hat of that edition, unless it has something
 *   on its head already; `i` = they don't all blink at once.
 */
export function faceOf(color, emoji, { hats: edition, i = 0 } = {}) {
  const faces = paintFace(color, emoji);
  const hat = wearsHat(edition, emoji) && (hats[edition] ??= rasterise(HATS[edition], PAINTS));
  const at = HAT_AT[edition];
  return (ctx, x, y, t, up = 0) => {
    const shut = (t * 0.7 + i * 0.63) % 3 < 0.09;
    ctx.drawImage(faces[shut ? 1 : 0], x - FACE / 2, y - FACE / 2);
    if (hat) ctx.drawImage(hat, x - FACE / 2 + at.x, y - FACE / 2 + at.y - up);
  };
}
