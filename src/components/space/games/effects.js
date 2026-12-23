/* ====================================================================
   EFFECTS — what several of the space games need
   --------------------------------------------------------------------
   Framework-free. Lengths are art pixels, times are seconds.
   ==================================================================== */

import { between, clamp, oneOf } from "../../scene/pixelTools.js";

/**
 * Stars that rush past, faster the nearer they are.
 * @returns {(ctx: CanvasRenderingContext2D, t: number, dt: number, vx: number, vy?: number) => void}
 *   Moves them (`vx`/`vy` = speed of the nearest) and draws them.
 */
export function createStars({ W, H, snap }) {
  const stars = Array.from({ length: 16 + Math.round((W * H) / 300) }, () => ({
    x: Math.random() * W,
    y: Math.random() * H,
    near: between(0.2, 1),
    color: oneOf(["#ffffff", "#ffffff", "#cfd6ff", "#ffe9b8", "#9fe8ff"]),
  }));
  return (ctx, t, dt, vx, vy = 0) => {
    for (const s of stars) {
      s.x = (s.x + vx * s.near * dt + W * 4) % W;
      s.y = (s.y + vy * s.near * dt + H * 4) % H;
      ctx.globalAlpha = clamp(s.near * (0.8 + 0.3 * Math.sin(t * 2.6 + s.near * 90)), 0.15, 1);
      ctx.fillStyle = s.color;
      ctx.fillRect(
        snap(s.x),
        snap(s.y),
        Math.max(1, Math.abs(vx) * s.near * 0.055),
        Math.max(1, Math.abs(vy) * s.near * 0.055),
      );
    }
    ctx.globalAlpha = 1;
  };
}

/** An engine's flame, `len` long, blowing towards dx/dy (one of them is 0). */
export function jet(ctx, x, y, dx, dy, len, wide) {
  for (let k = 0; k < len; k++) {
    const f = k / len;
    const half = (wide / 2) * (1 - f ** 1.6);
    ctx.fillStyle = f < 0.22 ? "#ffffff" : f < 0.5 ? "#ffe37a" : f < 0.78 ? "#ff9a3d" : "#ff5468";
    if (dx) ctx.fillRect(x + dx * k - (dx < 0 ? 1 : 0), y - half, 1, half * 2);
    else ctx.fillRect(x - half, y + dy * k, half * 2, 1);
  }
}
