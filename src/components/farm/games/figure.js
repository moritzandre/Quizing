/* ====================================================================
   FIGURE — animals and people for the minigames, limb by limb
   --------------------------------------------------------------------
   Framework-free. Like scene/sculpt.js, but for small figures that have to
   be recognised from the sofa: flat tones without dithering, a line around
   the whole figure, and one between its parts.
   ==================================================================== */

import { clamp, makeCanvas, pack, rgb } from "../../scene/pixelTools.js";

const SUN = [-0.42, -0.9];
const packed = new Map();
const ink = (hex) => {
  if (!packed.has(hex)) packed.set(hex, pack(...rgb(hex)));
  return packed.get(hex);
};

/**
 * Paint limbs part by part. A part that lies in front of others gets a line along its edge there, and
 * the whole figure one around it: that is what keeps a pink leg apart from a pink belly.
 * @param {number} w
 * @param {number} h
 * @param {string} line The colour around the figure.
 * @param {Array<{limbs?: Array, edge?: string, below?: number, dots?: Array}>} parts From the back to the front.
 *   Limbs are those of sculpt.js; `edge` = the line around this part, only below a height of `below`;
 *   `dots` = `[x, y, w, h, color]`, painted on top.
 */
export function figure(w, h, line, parts) {
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext("2d");
  const img = ctx.createImageData(w, h);
  const buf = new Uint32Array(img.data.buffer);
  const owner = new Uint8Array(w * h);
  parts.forEach((part, n) => {
    if (!part) return;
    for (const limb of part.limbs || []) {
      if (!limb) continue;
      const [ax, ay, ar] = limb.from;
      const [bx, by, br] = limb.to || limb.from;
      const dx = bx - ax;
      const dy = by - ay;
      const long = dx * dx + dy * dy || 1;
      const reach = Math.max(ar, br) + 1;
      const tones = limb.tones.map(ink);
      for (
        let y = Math.max(1, Math.floor(Math.min(ay, by) - reach));
        y <= Math.min(h - 2, Math.max(ay, by) + reach);
        y++
      )
        for (
          let x = Math.max(1, Math.floor(Math.min(ax, bx) - reach));
          x <= Math.min(w - 2, Math.max(ax, bx) + reach);
          x++
        ) {
          const at = clamp(((x + 0.5 - ax) * dx + (y + 0.5 - ay) * dy) / long, 0, 1);
          const r = ar + (br - ar) * at;
          const ox = x + 0.5 - ax - dx * at;
          const oy = y + 0.5 - ay - dy * at;
          if (ox * ox + oy * oy > r * r || (limb.only && !limb.only(x + 0.5, y + 0.5))) continue;
          const dark = 0.5 - ((ox * SUN[0] + oy * SUN[1]) / Math.max(r, 1)) * 0.5;
          buf[y * w + x] = tones[clamp(Math.floor(dark * tones.length), 0, tones.length - 1)];
          owner[y * w + x] = n + 1;
        }
    }
    if (part.edge)
      for (let i = w * Math.max(1, Math.round(part.below || 1)); i < w * (h - 1); i++)
        if (owner[i] === n + 1)
          for (const j of [i - 1, i + 1, i - w, i + w]) if (buf[j] && owner[j] !== n + 1) buf[j] = ink(part.edge);
    for (const [x, y, dw, dh, color] of part.dots || [])
      for (let j = Math.round(y); j < Math.round(y) + dh; j++)
        for (let i = Math.round(x); i < Math.round(x) + dw; i++)
          if (i > 0 && j > 0 && i < w - 1 && j < h - 1) {
            buf[j * w + i] = ink(color);
            owner[j * w + i] = n + 1;
          }
  });
  const around = ink(line);
  const bare = buf.slice();
  for (let i = w; i < w * (h - 1); i++)
    if (!bare[i] && (bare[i - 1] || bare[i + 1] || bare[i - w] || bare[i + w])) buf[i] = around;
  ctx.putImageData(img, 0, 0);
  return canvas;
}
