/* ====================================================================
   PARTICLES — fireworks, trails and smoke in a landscape
   --------------------------------------------------------------------
   Framework-free. Each show (stage.js) owns one set. Lengths are art pixels,
   times are seconds.
   ==================================================================== */

import { TAU, between, oneOf } from "./pixelTools.js";

/**
 * @param {string[]} colors What the fireworks are made of.
 */
export function createParticles(colors) {
  let list = [];
  let rockets = [];
  let nextRocket = 0;

  /**
   * @param {object} p `{x, y, vx, vy, life, g, drag, size, color}`, and optionally
   *   `twinkle` (flickers out), `grow` (art pixels per second), `alpha` (fades from
   *   there to nothing) or `draw(ctx, x, y)` to paint it differently.
   */
  const add = (p) => list.push({ age: 0, g: 0, drag: 0, size: 1, ...p });

  const burst = (x, y, u) => {
    const color = oneOf(colors);
    const second = oneOf(colors);
    const kind = Math.floor(Math.random() * 3); // ball, ring, star
    const n = kind === 1 ? 34 : 46;
    const power = u * between(0.2, 0.32);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      const speed =
        kind === 0 ? Math.sqrt(Math.random()) : kind === 1 ? 1 : 0.45 + 0.55 * Math.abs(Math.cos(a * 2.5)) ** 1.5;
      add({
        x,
        y,
        vx: Math.cos(a) * speed * power,
        vy: Math.sin(a) * speed * power,
        life: between(0.9, 1.6),
        g: u * 0.1,
        drag: 1.9,
        size: 2,
        color: i % 3 ? color : second,
        twinkle: true,
      });
    }
  };

  return {
    add,
    burst,
    /** Send up fireworks for as long as this is called every frame (`t` is the show's clock). */
    celebrate(t, { W, H }) {
      if (t < nextRocket) return;
      rockets.push({
        x: between(0.08, 0.92) * W,
        y: H * 0.72,
        top: between(0.12, 0.42) * H,
        v: H * between(0.6, 0.8),
      });
      nextRocket = t + between(0.25, 0.6);
    },
    step(dt, { H, u }) {
      rockets = rockets.filter((r) => {
        r.y -= r.v * dt;
        r.v *= 1 - 0.5 * dt;
        if (r.y > r.top) return true;
        burst(r.x, r.y, u);
        return false;
      });
      list = list.filter((p) => {
        p.age += dt;
        if (p.age > p.life || p.y > H) return false;
        const damp = Math.exp(-p.drag * dt);
        p.vx *= damp;
        p.vy = p.vy * damp + p.g * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        return true;
      });
    },
    draw(ctx, snap) {
      for (const p of list) {
        if (p.age < 0) continue;
        const left = 1 - p.age / p.life;
        const x = snap(p.x);
        const y = snap(p.y);
        if (p.draw) {
          p.draw(ctx, x, y);
          continue;
        }
        if (p.twinkle && left < 0.45 && Math.random() > left * 2) continue;
        ctx.fillStyle = p.color;
        if (p.alpha) ctx.globalAlpha = p.alpha * left;
        const size = p.grow ? Math.round(p.size + p.grow * p.age) : left > 0.55 ? p.size : 1;
        ctx.fillRect(x - (p.grow ? size / 2 : 0), y - (p.grow ? size / 2 : 0), size, size);
        if (p.alpha) ctx.globalAlpha = 1;
      }
      for (const r of rockets) {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(snap(r.x), snap(r.y), 1, 3);
        ctx.fillStyle = "#ffb347";
        ctx.fillRect(snap(r.x), snap(r.y) + 3, 1, 5);
      }
    },
  };
}
