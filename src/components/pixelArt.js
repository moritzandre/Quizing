/* ====================================================================
   PIXEL ART — turn character grids into crisp SVG images
   --------------------------------------------------------------------
   Framework-free. A drawing is an array of equal-length strings, one
   character per pixel (see FESTIVE in pixelSprites.js for the colours).
   `pixelUri` returns it as an SVG data URI, so one drawing can be a CSS
   background, an <img>, or a picture inside a quiz question.
   ==================================================================== */

import { FESTIVE } from "./pixelSprites.js";

const cache = new Map();

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
/** Ordered-dither threshold (0..1) for a pixel: the classic 4×4 checker look. */
export const bayer = (x, y) => BAYER[(y & 3) * 4 + (x & 3)];

/** SVG <rect>s for a grid; neighbouring pixels of one colour are merged. */
export function pixelRects(rows, palette = FESTIVE, dx = 0, dy = 0) {
  let out = "";
  rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const ch = row[x];
      let end = x + 1;
      while (end < row.length && row[end] === ch) end++;
      const fill = palette[ch];
      if (fill) out += `<rect x="${x + dx}" y="${y + dy}" width="${end - x}" height="1" fill="${fill}"/>`;
      x = end;
    }
  });
  return out;
}

/**
 * Wrap SVG content as a data URI with an explicit size (a canvas needs one to
 * rasterise it, e.g. for the morph round's pixelate effect).
 */
export const svgUri = (body, w, h, scale = 1) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w * scale}" height="${h * scale}" shape-rendering="crispEdges">${body}</svg>`,
  )}`;

/** A character grid as an SVG data URI (memoised per drawing). */
export function pixelUri(rows, palette = FESTIVE) {
  const key = rows.join("\n") + (palette === FESTIVE ? "" : JSON.stringify(palette));
  let uri = cache.get(key);
  if (!uri) {
    uri = svgUri(pixelRects(rows, palette), rows[0].length, rows.length);
    cache.set(key, uri);
  }
  return uri;
}
