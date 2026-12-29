/* ====================================================================
   PLAY CANVAS — the loop of a small moving picture
   --------------------------------------------------------------------
   Framework-free. For the pieces that are little worlds of their own (a
   gate, a buzzer, a trophy). Like the big stage, the canvas is finer than
   the art, so things glide; under reduced motion one moment stands still.
   ==================================================================== */

import { MIN_FRAME, wantsStill } from "./stage.js";

/** What hardly moves is drawn on every second frame (ms). */
const CALM_FRAME = 30;

/**
 * @param {HTMLCanvasElement} canvas Its size on screen is up to the caller.
 * @param {number} W Width in art pixels.
 * @param {number} H
 * @param {(ctx: CanvasRenderingContext2D, t: number, dt: number) => void} draw Paints the
 *   picture `t` seconds after the start; the canvas has been cleared.
 * @param {{sub?: number, still?: number, isCalm?: () => boolean}} [options] `sub` = canvas pixels per art pixel;
 *   `still` = the moment to show when nothing should move; `isCalm` = whether so little is going on right now that thirty
 *   pictures a second will do.
 * @returns {() => void} stop
 */
export function playCanvas(canvas, W, H, draw, { sub = 2, still = 3, isCalm } = {}) {
  canvas.width = W * sub;
  canvas.height = H * sub;
  const ctx = canvas.getContext("2d");
  const frame = (t, dt) => {
    ctx.setTransform(sub, 0, 0, sub, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, W, H);
    draw(ctx, t, dt);
  };
  if (wantsStill()) {
    frame(still, 0);
    return () => {};
  }
  let t = 0;
  let last = performance.now();
  let raf = 0;
  const tick = (now) => {
    raf = requestAnimationFrame(tick);
    const ms = now - last;
    if (ms < (isCalm?.() ? CALM_FRAME : MIN_FRAME)) return;
    last = now;
    const dt = Math.min(0.1, ms / 1000);
    t += dt;
    frame(t, dt);
  };
  frame(0, 0);
  raf = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(raf);
}
