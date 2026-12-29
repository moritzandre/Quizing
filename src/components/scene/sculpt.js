/* ====================================================================
   SCULPT — rounded figures in fat pixels, built from limbs
   --------------------------------------------------------------------
   Framework-free. Whatever has to move its arms and legs would need a
   drawing for every pose. Here a figure is a list of limbs instead (a
   sausage from one point to another, lit from one side), so a pose is only
   a matter of where its joints are. Figures are made once and then drawn
   as pictures.
   ==================================================================== */

import { bayer } from "../pixelArt.js";
import { clamp, makeCanvas, pack, rgb } from "./pixelTools.js";

const packed = new Map();
/** Tones from light to dark, the way an image buffer wants them. */
const tonesOf = (tones) => {
  let list = packed.get(tones);
  if (!list) packed.set(tones, (list = tones.map((hex) => pack(...rgb(hex)))));
  return list;
};

/**
 * @typedef {object} Limb
 * @property {[number, number, number]} from x, y and radius at one end …
 * @property {[number, number, number]} [to] … and at the other one; a ball without it.
 * @property {string[]} tones From light to dark (keep the array, it is remembered).
 * @property {(x: number, y: number) => boolean} [only] Paint just a part of it.
 */

/**
 * Paint a figure. Later limbs lie in front of earlier ones.
 * @param {number} w
 * @param {number} h
 * @param {Array<Limb|null|false>} limbs
 * @param {{sun?: [number, number], soft?: number, read?: boolean}} [light] Where the light comes from, and how much
 *   the tones run into each other. `read` = it isn't to be drawn, but its pixels are needed: then they stay where
 *   getImageData finds them at once, and not only after a trip to the graphics card.
 * @returns {HTMLCanvasElement}
 */
export function sculpt(w, h, limbs, { sun = [-0.42, -0.9], soft = 0.55, read = false } = {}) {
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext("2d", { willReadFrequently: read });
  const img = ctx.createImageData(canvas.width, canvas.height);
  const buf = new Uint32Array(img.data.buffer);
  const { width: W, height: H } = canvas;
  for (const limb of limbs) {
    if (!limb) continue;
    const [ax, ay, ar] = limb.from;
    const [bx, by, br] = limb.to || limb.from;
    const tones = tonesOf(limb.tones);
    const reach = Math.max(ar, br) + 1;
    const dx = bx - ax;
    const dy = by - ay;
    const long = dx * dx + dy * dy || 1;
    const top = Math.max(0, Math.floor(Math.min(ay, by) - reach));
    const bottom = Math.min(H - 1, Math.ceil(Math.max(ay, by) + reach));
    const left = Math.max(0, Math.floor(Math.min(ax, bx) - reach));
    const right = Math.min(W - 1, Math.ceil(Math.max(ax, bx) + reach));
    for (let y = top; y <= bottom; y++)
      for (let x = left; x <= right; x++) {
        const px = x + 0.5;
        const py = y + 0.5;
        const along = clamp(((px - ax) * dx + (py - ay) * dy) / long, 0, 1);
        const r = ar + (br - ar) * along;
        const ox = px - ax - dx * along;
        const oy = py - ay - dy * along;
        if (ox * ox + oy * oy > r * r || limb.only?.(px, py) === false) continue;
        const dark = 0.5 - ((ox * sun[0] + oy * sun[1]) / Math.max(r, 1)) * 0.5;
        const at = Math.floor(dark * tones.length + (bayer(x, y) - 0.5) * soft);
        buf[y * W + x] = tones[clamp(at, 0, tones.length - 1)];
      }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

/**
 * Where the knee is, when a leg of two bones reaches from the hip to a foot.
 * @param {[number, number]} hip
 * @param {[number, number]} foot
 * @param {number} upper Length of the thigh.
 * @param {number} lower Length of the shin.
 * @param {1|-1} bend Which way the knee points.
 * @returns {{knee: [number, number], foot: [number, number]}} The foot is nearer when the leg is too short.
 */
export function bendLeg([hx, hy], [fx, fy], upper, lower, bend) {
  let dx = fx - hx;
  let dy = fy - hy;
  let d = Math.hypot(dx, dy) || 0.01;
  const reach = upper + lower - 0.3;
  if (d > reach) {
    dx *= reach / d;
    dy *= reach / d;
    d = reach;
  }
  const a = clamp((upper * upper + d * d - lower * lower) / (2 * upper * d), -1, 1);
  const out = Math.sqrt(1 - a * a) * upper * bend;
  return {
    knee: [hx + (dx / d) * a * upper + (dy / d) * out, hy + (dy / d) * a * upper - (dx / d) * out],
    foot: [hx + dx, hy + dy],
  };
}
