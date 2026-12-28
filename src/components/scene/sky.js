/* ====================================================================
   SKY — stars, and clouds: one, a sea of them, or a bank to disappear in
   --------------------------------------------------------------------
   Framework-free. Clouds are made of puffs, painted once in a handful of
   tones (from the lit crown to the foot) and then only moved. `rnd` is a
   seeded random, so a sky looks the same on every screen.
   ==================================================================== */

import { bayer } from "../pixelArt.js";
import { clamp, makeCanvas, paintPixels, ramp, seeded } from "./pixelTools.js";

/** Stars that twinkle: `{x, y, phase, speed, color, big}`. */
export function drawStars(ctx, stars, t) {
  for (const s of stars) {
    const a = 0.35 + 0.65 * Math.abs(Math.sin(t * s.speed + s.phase));
    ctx.globalAlpha = a;
    ctx.fillStyle = s.color;
    ctx.fillRect(s.x, s.y, 1, 1);
    if (s.big && a > 0.7) {
      ctx.globalAlpha = (a - 0.7) * 1.8;
      ctx.fillRect(s.x - 1, s.y, 3, 1);
      ctx.fillRect(s.x, s.y - 1, 1, 3);
    }
  }
  ctx.globalAlpha = 1;
}

/**
 * Clouds, made of puffs `[x, y, r]`; the lower ones lie in front of the higher ones.
 * @param {object} [opts]
 * @param {boolean} [opts.loop] The picture goes on at its other side.
 * @param {number} [opts.deep] 0…1: how much darker the whole cloud gets towards its foot.
 * @param {number} [opts.foot] It is flat down there, in this row.
 * @param {[number, number]} [opts.solid] These rows are cloud from edge to edge.
 */
function paintPuffs(w, h, puffs, tones, { loop = false, deep = 0, foot = h, solid } = {}) {
  const canvas = makeCanvas(w, h);
  const light = new Float32Array(w * h).fill(-1); // 1 = at the top of its puff
  if (solid) light.fill(0.3, solid[0] * w, solid[1] * w);
  const puff = (px, py, r) => {
    const [x0, x1] = [Math.max(0, Math.floor(px - r)), Math.min(w - 1, Math.ceil(px + r))];
    for (let x = x0; x <= x1; x++) {
      const dx = x + 0.5 - px;
      const half = Math.sqrt(Math.max(0, r * r - dx * dx));
      const y1 = Math.min(foot - 1, Math.ceil(py + half));
      for (let y = Math.max(0, Math.floor(py - half)); y <= y1; y++)
        light[y * w + x] = clamp(1 - (y + 0.5 - py + half * 0.45 + r * 0.55) / (r * 1.7), 0, 1);
    }
  };
  for (const [px, py, r] of [...puffs].sort((a, b) => a[1] + a[2] - b[1] - b[2])) {
    puff(px, py, r);
    if (loop && px - r < 0) puff(px + w, py, r);
    if (loop && px + r > w) puff(px - w, py, r);
  }
  const colors = ramp(tones, tones.length);
  paintPixels(canvas.getContext("2d"), w, h, (x, y) => {
    const v = light[y * w + x];
    if (v < 0) return 0;
    const dark = (1 - v) * (1 - deep) + (y / h) * deep;
    return colors[clamp(Math.floor(dark * tones.length - 0.5 + bayer(x, y)), 0, tones.length - 1)];
  });
  return canvas;
}

/** Every puff gets a crown of little ones, so that nobody takes it for a ball; `around` = below it as well. */
const fluffy = (puffs, rnd, around = false) =>
  puffs.flatMap(([x, y, r]) => [
    [x, y, r],
    ...Array.from({ length: r > 5 ? (around ? 11 : 6) : 0 }, (_, i, all = around ? 11 : 6) => {
      const a = -Math.PI * (0.02 + ((i + rnd() * 0.8) / all) * (around ? 1.96 : 0.96));
      return [x + Math.cos(a) * r * 0.86, y + Math.sin(a) * r * 0.86, r * (0.2 + rnd() * 0.26)];
    }),
  ]);

/** A sea of clouds, `h` high, that goes on for ever; `size` = its puffs. */
export function cloudSea(w, h, size, tones, rnd) {
  const puffs = [];
  for (let row = 0; row * size * 0.5 < h; row++)
    for (let x = rnd() * size; x < w; x += size * (0.5 + rnd() * 0.8))
      puffs.push([x, size * (1.3 + row * 0.5 + rnd() * 0.5), size * (0.55 + rnd() * 0.5)]);
  return paintPuffs(w, h, fluffy(puffs, rnd), tones, { loop: true, deep: 0.45 });
}

/** One cloud, `w` wide; below it is flat, or, if it is a `loose` one, as fluffy as everywhere else. */
export function oneCloud(w, tones, rnd, loose = false) {
  const h = Math.round(w * 0.46);
  const puffs = [];
  for (let i = 0; i < 7; i++) {
    const f = (i + 0.2 + rnd() * 0.6) / 7;
    const swell = Math.sin(f * Math.PI);
    const r = h * (0.12 + 0.24 * swell) * (0.8 + rnd() * 0.4);
    puffs.push([w * (0.14 + f * 0.72), h * (0.88 - 0.2 * swell * rnd()) - r * 0.6, r]);
  }
  if (loose) {
    // (what towers above it and what hangs down from it needs a little more room)
    const all = fluffy(puffs, rnd, true);
    const above = Math.max(0, Math.ceil(-Math.min(...all.map(([, y, r]) => y - r))));
    const lowered = all.map(([x, y, r]) => [x, y + above, r]);
    return paintPuffs(w, Math.round(h * 1.2) + above, lowered, tones, { deep: 0.62 });
  }
  return paintPuffs(w, h, fluffy(puffs, rnd), tones, { deep: 0.62, foot: Math.round(h * 0.86) });
}

/**
 * A bank of clouds that hides everything while something flies through it. It is higher than the screen,
 * and its lower edge is a fluffy one.
 */
export function cloudBank({ W, H, u }, tones) {
  const rnd = seeded(5);
  const w = W + 8;
  const edge = Math.round(u * 0.3);
  const h = Math.round(H * 1.45) + edge * 2;
  const puffs = [];
  for (let y = edge; y <= h - edge; y += u * 0.065)
    for (let x = rnd() * u * 0.15; x < w + u * 0.1; x += u * (0.09 + rnd() * 0.12))
      puffs.push([x, y + (rnd() - 0.5) * u * 0.16, u * (0.07 + rnd() * 0.11)]);
  // (only the lower edge is seen from below)
  const low = puffs.filter(([, y]) => y > h - edge * 1.7);
  const all = [...fluffy(puffs.slice(0, -low.length), rnd), ...fluffy(low, rnd, true)];
  return paintPuffs(w, h, all, tones, { solid: [edge, h - edge] });
}

/** Draw a bank that goes by, `f` = −1 (still above the screen) … 1 (below it); 0 = nothing else to be seen. */
export function drawBank(ctx, bank, f, H, snap) {
  if (Math.abs(f) > 1) return;
  ctx.drawImage(bank, -4, snap((H - bank.height) / 2 + (f * (H + bank.height)) / 2));
}
