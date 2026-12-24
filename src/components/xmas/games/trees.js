/* ====================================================================
   TRIM THE TREE — a string of lights, as high up as the score
   --------------------------------------------------------------------
   Every player has a fir and flies round it, a string of lights behind them.
   Where it has been wound the tree lights up, and baubles in their colour
   appear on the branches. Whoever leads the quiz gets to the top, last of
   all, and there the star comes on.
   ==================================================================== */

import { shade } from "../../pixelSprites.js";
import { TAU, between, box, clamp, makeCanvas, seeded, stamp } from "../../scene/pixelTools.js";
import { ORNAMENTS } from "../art.js";
import { drawStars } from "../../scene/sky.js";
import { createSnow, drawAurora } from "../sceneryLife.js";
import { NIGHT, firTree, paintNight } from "../sceneryPainter.js";

const GROUND = 11;
const TURNS = 6;
const GOLD = "#ffd34d";
/** The same fir with the lights on it. */
const LIT = { ...NIGHT, fir: ["#0f4a31", "#1b6a45", "#2c8f58", "#58b86f"], snow: ["#ffffff", "#e8f1fb"] };

/** A bauble, 5 or 3 art pixels across. */
function paintBauble(color, big) {
  const size = big ? 5 : 3;
  const canvas = makeCanvas(size, size + 1);
  const ctx = canvas.getContext("2d");
  const mid = (size - 1) / 2;
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++)
      if (Math.hypot(x - mid, y - mid) < mid + 0.5)
        box(ctx, x, y + 1, 1, 1, x + y > size ? shade(color, -0.35) : x + y < mid + 0.5 ? shade(color, 0.35) : color);
  box(ctx, mid, 0, 1, 1, "#fbbf24");
  if (big) box(ctx, 1, 2, 1, 1, "#ffffff");
  return canvas;
}

export const trees = {
  layout: "columns",
  needs: (n) => ({ w: Math.max(116, n * 27), h: 104 }),
  start(stage) {
    const { W, H, snap, fx, cast, sound } = stage;
    const col = W / cast.length;
    const base = H - 5;
    const tall = base - 21; // above it there has to be room for the star
    const reach = Math.min(col / 2 - 1.5, tall * 0.35);
    const top = base - tall;
    const leaves = tall * 0.95;
    const night = paintNight(W, H, { ground: GROUND });
    const snow = createSnow(stage);
    const wide = Math.ceil(reach) * 2 + 5;
    const [dark, lit] = [NIGHT, LIT].map((P) => {
      const canvas = makeCanvas(wide, H);
      firTree(canvas.getContext("2d"), { P }, (wide - 1) / 2, base, tall, seeded(5), { decorated: false, reach });
      return canvas;
    });
    const star = makeCanvas(9, 9);
    stamp(star.getContext("2d"), ORNAMENTS.star, 0, 0);

    /** How far the branches reach at a height of f (0 = the lowest, 1 = the tip). */
    const half = (f) => reach * (1 - f) ** 0.9 * 0.94;
    const level = (f) => top + leaves * (1 - f);
    /** Where the string is after a part f of its way; `z` > 0 is in front of the tree. */
    const wound = (f) => {
      const a = f * TURNS * TAU;
      return { x: -Math.cos(a) * half(f), y: level(f) + Math.sin(a) * 1.6, z: Math.sin(a) };
    };
    const bulbs = [];
    for (let turn = 0; turn < TURNS; turn++) {
      const n = Math.max(2, Math.round(half((turn + 0.25) / TURNS) / 2));
      for (let i = 0; i <= n; i++) {
        const f = (turn + Math.acos(1 - (2 * i) / n) / TAU) / TURNS;
        bulbs.push({ f, ...wound(f), i: bulbs.length, first: i === 0 });
      }
    }
    const spots = [0.03, 0.17, 0.33, 0.48, 0.62, 0.76].flatMap((f, tier) =>
      (tier > 4 ? [0] : tier % 2 ? [-0.55, 0.55] : [-0.78, 0, 0.78]).map((x) => ({
        f: f + 0.02 * Math.abs(x),
        x: x * half(f),
        y: level(f) + 1 + Math.abs(x) * 1.5,
      })),
    );
    const big = reach > 17;
    for (const a of cast) {
      a.baubles = [a.color, GOLD].map((color) => paintBauble(color, big));
      a.hung = spots.map(() => null); // seconds since each of them was hung up
      a.star = null; // and since the star came on
      a.at = null; // where the player is: the angle, and how high
    }
    const middle = (a) => (a.i + 0.5) * col;

    const drawString = (ctx, a, cx, t) => {
      const wire = "#0b3b2a";
      let before = null;
      for (const b of bulbs) {
        if (b.f > a.share) break;
        const x = snap(cx + b.x);
        if (before && !b.first) {
          ctx.fillStyle = wire;
          const n = Math.max(1, Math.round(x - before.x));
          for (let k = 0; k < n; k++) ctx.fillRect(before.x + k, snap(before.y + ((b.y - before.y) * k) / n) + 1, 1, 1);
        }
        before = { x, y: b.y };
      }
      for (const b of bulbs) {
        if (b.f > a.share) break;
        const fresh = a.busy && a.share - b.f < 0.05;
        const on = fresh || Math.sin(t * 2.6 + b.i * 2.4 + a.i) > -0.55;
        const color = b.i % 2 ? GOLD : shade(a.color, 0.25);
        const x = snap(cx + b.x) - 1;
        const y = snap(b.y);
        if (on) {
          ctx.globalAlpha = 0.28;
          ctx.fillStyle = color;
          ctx.fillRect(x - 1, y - 1, 4, 4);
          ctx.globalAlpha = 1;
        }
        ctx.fillStyle = fresh ? "#ffffff" : on ? color : shade(color, -0.55);
        ctx.fillRect(x, y, 2, 2);
      }
    };

    /** The star and its slowly turning rays; it has been on for `age` seconds. */
    const drawStar = (ctx, x, age, t) => {
      const pop = age < 0.4 ? 1 + Math.sin((age / 0.4) * Math.PI) * 0.7 : 1 + Math.sin(t * 3) * 0.04;
      ctx.fillStyle = "#fff0a8";
      for (let i = 0; i < 8; i++) {
        const angle = (i / 8) * TAU + t * 0.5;
        const len = (i % 2 ? 9 : 13) * Math.min(1, age * 2.5) + Math.sin(t * 4 + i * 2);
        for (let k = 6; k < len; k++) {
          ctx.globalAlpha = 0.75 * (1 - (k - 6) / (len - 5));
          ctx.fillRect(snap(x + Math.cos(angle) * k), snap(top - 4 + Math.sin(angle) * k), 1, 1);
        }
      }
      ctx.globalAlpha = 1;
      ctx.drawImage(star, x - 4.5 * pop, top - 4 - 4.5 * pop, 9 * pop, 9 * pop);
    };

    const drawPlayer = (ctx, a, cx, t) => {
      const x = snap(cx + a.at.x);
      const y = snap(a.at.y);
      a.face(ctx, x, y, t);
    };

    return {
      draw(ctx, { t, dt }) {
        ctx.drawImage(night.canvas, 0, 0);
        drawStars(ctx, night.stars, t);
        drawAurora(ctx, night, t);
        snow.far(ctx, t, dt, 5);

        for (const a of cast) {
          const cx = Math.round(middle(a) - 0.5) + 0.5;
          // on the way they circle the tree; to rest they come round to the front
          const goal = a.share * TURNS * TAU;
          const angle = a.busy ? goal : (Math.ceil(goal / TAU - 0.25) + 0.25) * TAU;
          const rest = a.finished && a.to > a.from ? Math.abs(Math.sin(t * 5 + a.i)) * 2 : Math.sin(t * 2 + a.i * 1.3);
          const high = base - 9 + (top + 15 - base + 9) * a.share - rest;
          if (!a.at) a.at = { angle, y: high };
          a.at.angle += (angle - a.at.angle) * Math.min(1, dt * 9);
          a.at.y += (high - a.at.y) * Math.min(1, dt * 9);
          a.at.x = -Math.cos(a.at.angle) * (half(a.share) + 3) * (a.busy ? 1 : 0.999);
          const behind = Math.sin(a.at.angle) < -0.15 && half(a.share) > 6; // the tip is too thin to hide behind

          if (behind) drawPlayer(ctx, a, cx, t);
          const left = cx - wide / 2;
          const border = clamp(Math.round(level(a.share)), 0, H);
          if (border > 0) ctx.drawImage(dark, 0, 0, wide, border, left, 0, wide, border);
          if (border < H) ctx.drawImage(lit, 0, border, wide, H - border, left, border, wide, H - border);
          drawString(ctx, a, cx, t);

          spots.forEach((s, i) => {
            const age = a.hung[i];
            if (s.f > a.share || (a.share === 0 && !a.finished)) {
              a.hung[i] = null;
              return;
            }
            if (age == null) {
              a.hung[i] = a.busy ? 0 : 9;
              if (a.busy) sound("coin");
              return;
            }
            a.hung[i] = age + dt;
            const pop = age < 0.3 ? 0.4 + 0.6 * (age / 0.3) + Math.sin((age / 0.3) * Math.PI) * 0.6 : 1;
            const picture = a.baubles[(i * 3 + a.i) % 4 === 1 ? 1 : 0];
            const swing = Math.sin(t * 1.8 + i * 2 + a.i) * 0.4;
            const w = picture.width * pop;
            ctx.drawImage(picture, snap(cx + s.x + swing) - w / 2, snap(s.y), w, picture.height * pop);
          });

          if (a.share >= 0.999 && a.finished) {
            if (a.star == null) {
              a.star = a.to > a.from ? 0 : 9;
              if (!a.star) {
                sound("coin");
                fx.burst(cx, top - 4, 70);
              }
            }
            a.star += dt;
            drawStar(ctx, cx, a.star, t);
          } else a.star = null;
          if (!behind) drawPlayer(ctx, a, cx, t);

          if (a.busy && Math.random() < dt * 45)
            fx.add({
              x: cx + a.at.x + between(-5, 5),
              y: a.at.y + between(0, 8),
              vx: between(-6, 6),
              vy: between(2, 14),
              g: 12,
              life: between(0.4, 1),
              size: 1 + Math.round(Math.random()),
              color: Math.random() < 0.7 ? "#ffe28a" : "#ffffff",
              twinkle: true,
            });
        }
        snow.near(ctx, t, dt, 5);
      },
    };
  },
};
