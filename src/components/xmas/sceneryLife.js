/* ====================================================================
   SCENERY LIFE — what moves in a painted winter landscape
   --------------------------------------------------------------------
   Framework-free. Northern lights, lit windows, smoke and fairy lights are
   drawn over what sceneryPainter.js has painted once; for the big scene
   (winterScene.js) and for the minigames between the rounds. The big scene
   has snow of its own, which feels the wind and every buzz.
   Lengths are art pixels, `t` is seconds.
   ==================================================================== */

import { TAU, between, box, clamp } from "../scene/pixelTools.js";

/** Northern lights, in curtains, `power` = how strong they are. The moon outshines them. */
export function drawAurora(ctx, { W, H, moon }, t, power = 1) {
  for (let x = 0; x < W; x += 2) {
    const curtain = 0.5 + 0.5 * Math.sin(x * 0.017 - t * 0.12);
    const ripple = 0.65 + 0.35 * Math.sin(x * 0.21 + t * 0.8);
    const shade = curtain * ripple * clamp((Math.abs(x - moon.x) - moon.r) / (moon.r * 3), 0, 1);
    const glow = (shade - 0.12) / 0.82; // (fades out to nothing, so that no curtain ends in an edge)
    if (glow <= 0) continue;
    const foot = H * (0.33 + 0.045 * Math.sin(x * 0.019 + t * 0.14) + 0.02 * Math.sin(x * 0.05 - t * 0.21));
    const tall = H * (0.17 + 0.06 * Math.sin(x * 0.033 + t * 0.27));
    ctx.fillStyle = "#4df0a8";
    ctx.globalAlpha = 0.2 * glow * power;
    ctx.fillRect(x, foot - tall * 0.3, 2, tall * 0.3);
    ctx.globalAlpha = 0.11 * glow * power;
    ctx.fillRect(x, foot - tall * 0.62, 2, tall * 0.32);
    ctx.fillStyle = "#8f7bff";
    ctx.globalAlpha = 0.1 * glow * power;
    ctx.fillRect(x, foot - tall, 2, tall * 0.38);
  }
  ctx.globalAlpha = 1;
}

/**
 * Lit windows, smoking chimneys, and the bulbs on the tree and the eaves.
 * @param {CanvasRenderingContext2D} ctx
 * @param {{P, windows, chimneys, lights, treeStar?}} scenery As sceneryPainter.js reports it.
 * @param {object} now
 * @param {number} now.t
 * @param {(v: number) => number} now.snap
 * @param {number} [now.out] For how long the power is still out.
 * @param {boolean} [now.party] The bulbs are flashing.
 * @param {number} [now.lean] How far the wind carries the smoke.
 * @param {number} [now.from] Only what is to the right of this …
 * @param {number} [now.to] … and to the left of this can be seen.
 */
export function drawVillage(ctx, { P, windows, chimneys, lights, treeStar }, now) {
  const { t, snap, out = -1, party = false, lean = 0, from = -Infinity, to = Infinity } = now;
  const powered = (r) => out < 0 || out < r * 0.7; // they come back one by one
  for (const w of windows) {
    if (w.x < from || w.x > to || !powered(w.r)) continue;
    // now and then someone walks past the light
    const flicker = Math.sin(t * (0.7 + w.r) + w.r * 40) > 0.97;
    box(ctx, w.x, w.y, w.w, w.h, flicker ? P.litDim : P.lit);
    box(ctx, w.x, w.y, w.w, 1, P.litHot);
    if (w.w > 2) box(ctx, w.x + Math.floor(w.w / 2), w.y, 1, w.h, P.bars);
    if (w.h > 3) box(ctx, w.x, w.y + Math.floor(w.h / 2), w.w, 1, P.bars);
  }
  for (const l of lights) {
    if (l.x < from || l.x > to) continue;
    const on = powered(l.r) && Math.sin(t * (party ? 11 : 1.9) + l.r * TAU) > -0.35;
    box(ctx, l.x, l.y, l.size, l.size, on ? l.on : l.off);
    if (on && l.size > 1) box(ctx, l.x, l.y, 1, 1, "#ffffff");
  }
  if (treeStar) {
    const ray = 3 + Math.round(Math.sin(t * 2.2) * 2);
    ctx.globalAlpha = 0.55;
    box(ctx, treeStar.x - 5 - ray, treeStar.y, ray, 1, "#fff0a8");
    box(ctx, treeStar.x + 5, treeStar.y, ray, 1, "#fff0a8");
    box(ctx, treeStar.x, treeStar.y - 5 - ray, 1, ray, "#fff0a8");
  }
  chimneys.forEach((c, n) => {
    if (c.x < from || c.x > to) return;
    for (let k = 0; k < 6; k++) {
      const p = (t * 0.17 + k / 6 + n * 0.37) % 1;
      const size = 1 + Math.floor(p * 3.4);
      ctx.globalAlpha = (1 - p) * P.smokeAlpha;
      ctx.fillStyle = P.smoke;
      ctx.fillRect(snap(c.x + lean * p + Math.sin(p * 7 + n + k) * 1.5), snap(c.y - p * 26), size, size);
    }
  });
  ctx.globalAlpha = 1;
}

/** A parcel that fell out of a sleigh, for the `draw` of a particle. */
export const parcel = (paper) => (ctx, x, y) => {
  ctx.fillStyle = paper;
  ctx.fillRect(x - 2, y - 2, 5, 5);
  ctx.fillStyle = "#ffe28a";
  ctx.fillRect(x, y - 3, 1, 6);
  ctx.fillRect(x - 2, y, 5, 1);
};

/** Per depth of the snowfall (far, middle, near): how fast it falls, its size and its colour. */
const DEPTHS = [
  { fall: 8, size: 1, color: "#7f9ccb" },
  { fall: 14, size: 1, color: "#c5d8f3" },
  { fall: 23, size: 2, color: "#ffffff" },
];

/**
 * Snow falling all over a picture.
 * @returns {{far: (ctx: object, t: number, dt: number, wind?: number) => void, near: Function}}
 *   `far` moves and draws the flakes behind the game, `near` the few in front of it;
 *   `wind` is the speed of the nearest sideways.
 */
export function createSnow({ W, H, snap }) {
  const fall = (depth, n) => {
    const { fall: speed, size, color } = DEPTHS[depth];
    const near = speed / DEPTHS[2].fall;
    const flakes = Array.from({ length: n }, () => ({
      x: Math.random() * W,
      y: Math.random() * H,
      sway: between(0, 6),
    }));
    return (ctx, t, dt, wind) => {
      ctx.fillStyle = color;
      const streak = Math.max(size, Math.abs(wind) * near * 0.03);
      for (const f of flakes) {
        f.x = (f.x + (wind + Math.sin(t * 1.3 + f.sway) * 6) * near * dt + W * 4) % W;
        f.y = (f.y + speed * dt) % (H + 4);
        ctx.fillRect(snap(f.x), snap(f.y - 2), streak, size);
      }
    };
  };
  const many = (W * H) / 420;
  const [a, b, c] = [fall(0, many), fall(1, many * 0.6), fall(2, many * 0.16)];
  return {
    far(ctx, t, dt, wind = 0) {
      a(ctx, t, dt, wind);
      b(ctx, t, dt, wind);
    },
    near: (ctx, t, dt, wind = 0) => c(ctx, t, dt, wind),
  };
}
