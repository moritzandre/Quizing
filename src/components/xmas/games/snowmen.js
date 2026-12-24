/* ====================================================================
   SNOWMAN SHOWDOWN — whoever has the most points has the tallest one
   --------------------------------------------------------------------
   The players are the heads. For every point of this round a snowball comes
   rolling along, growing on its way; the snowman hops, lands on it and is a
   bit bigger. One that would get too fat for its place gets another ball
   instead. Points that were lost fall off again.
   ==================================================================== */

import { FESTIVE, shade } from "../../pixelSprites.js";
import { dust, shatter } from "../../recap/arcade/machine.js";
import { glyphsForDelta } from "../../recap/recapShared.js";
import { ball, box, clamp, makeCanvas, smooth } from "../../scene/pixelTools.js";
import { drawStars } from "../../scene/sky.js";
import { createSnow, drawAurora, drawVillage } from "../sceneryLife.js";
import { NIGHT, paintNight } from "../sceneryPainter.js";

const GROUND = 13;
const SHOWS = 0.86; // how much of a ball the one on top of it leaves to be seen
/** How much smaller the next ball up is, by how many there are. */
const SLIMMER = [0, 0, 0.74, 0.82, 0.87, 0.9, 0.92, 0.93, 0.94];

/** Diameters of the balls of a body `tall` art pixels high, from the ground up; none is wider than `widest`. */
function pile(tall, widest) {
  if (tall < 3) return [];
  for (let n = 2; ; n++) {
    const q = SLIMMER[n];
    const d = tall / ((SHOWS * (1 - q ** n)) / (1 - q));
    if (d <= widest || n === SLIMMER.length - 1) return Array.from({ length: n }, (_, k) => d * q ** k);
  }
}

const balls = [];
/** A snowball of about this diameter. */
function picture(d) {
  const r = Math.max(1, Math.round((d - 1) / 2));
  if (!balls[r]) {
    balls[r] = makeCanvas(r * 2 + 1, r * 2 + 1);
    ball(balls[r].getContext("2d"), r, r, r, NIGHT.snow);
  }
  return balls[r];
}

/** A twig from x/y, `len` long; `lift` is how steeply it points up. */
function twig(ctx, x, y, side, len, lift) {
  ctx.fillStyle = FESTIVE.B;
  for (let k = 0; k < len; k++) ctx.fillRect(x + side * k - (side < 0 ? 1 : 0), y - k * lift, 1, 1.4);
  const hx = x + side * (len - 1) - (side < 0 ? 1 : 0);
  const hy = y - (len - 1) * lift;
  ctx.fillRect(hx, hy - 2, 1, 2);
  ctx.fillRect(hx + side, hy - 1, 1, 1);
}

export const snowmen = {
  layout: "columns",
  needs: (n) => ({ w: Math.max(116, n * 27), h: 104 }),
  start(stage) {
    const { W, H, snap, fx, cast, max, sound } = stage;
    const col = W / cast.length;
    const foot = H - GROUND + 5;
    const widest = Math.min(col - 4, H * 0.42);
    const most = foot - 34; // above it: the head, its hat, and room to hop
    const night = paintNight(W, H, { ground: GROUND, village: true });
    const snow = createSnow(stage);
    const bodyAt = (score) => pile(clamp(score / max, 0, 1) * most, widest);
    for (const a of cast) {
      const delta = a.to - a.from;
      a.steps = glyphsForDelta(Math.abs(delta), 6);
      a.grow = Math.sign(delta);
      a.balls = bodyAt(a.from);
      a.squash = 0; // flattened by this much, and how fast that changes
      a.press = 0;
      a.nod = 0; // how far the head is off its body, and its speed
      a.jerk = 0;
      a.side = a.i % 2 ? 1 : -1; // where the next snowball comes from
    }
    const middle = (a) => (a.i + 0.5) * col;
    const after = (a, done) => bodyAt(a.from + ((a.to - a.from) * done) / a.steps);

    return {
      step(a, k) {
        const x = middle(a);
        const next = after(a, k + 1);
        if (a.grow < 0) {
          for (const d of a.balls.splice(0, a.balls.length - next.length)) a.nod += d * SHOWS;
          shatter(fx, x, foot - 5, "#dcebfb", 20);
          sound("shatter");
        } else {
          while (a.balls.length < next.length) a.balls.unshift(next[next.length - a.balls.length - 1]);
          dust(fx, x, foot, (next[0] || 10) / 2, "#eef5ff", 14);
          sound("thud");
        }
        a.press += 4.2;
        a.jerk -= 46;
        a.side = -a.side;
      },
      draw(ctx, { t, dt }) {
        ctx.drawImage(night.canvas, 0, 0);
        drawStars(ctx, night.stars, t);
        drawAurora(ctx, night, t);
        drawVillage(ctx, night, { t, snap, lean: Math.sin(t * 0.2) * 6 });
        snow.far(ctx, t, dt, 6);

        const h = Math.min(dt, 0.03); // springs don't like long steps
        for (const a of cast) {
          const x = middle(a);
          const goal = bodyAt(a.score);
          if (goal.length === a.balls.length) a.balls = a.balls.map((d, k) => d + (goal[k] - d) * Math.min(1, dt * 11));
          else a.balls = goal; // the screen was asleep
          a.press += (-190 * a.squash - 9 * a.press) * h;
          a.squash = clamp(a.squash + a.press * h, -0.2, 0.34);
          a.jerk += (-260 * a.nod - 11 * a.jerk) * h;
          a.nod = Math.max(-1, a.nod + a.jerk * h);

          // the next snowball, and the hop onto it
          const rolling = a.busy && a.grow > 0 && a.done < a.steps;
          const q = rolling ? a.next : 0;
          let lift = 0;
          let flat = a.squash;
          if (rolling) {
            const next = after(a, a.done + 1);
            const adds = next.length > a.balls.length;
            const size = adds ? next[0] : Math.max(5, (next[0] || 6) * 0.55);
            const way = clamp(q / 0.72, 0, 1);
            const d = 3 + (size - 3) * way;
            const from = Math.min(col / 2 + 3, 40);
            const bx = x + a.side * from * (1 - way);
            const by = foot - d / 2;
            const u = clamp((q - 0.38) / 0.62, 0, 1);
            lift = (adds ? size * SHOWS * u : 0) + 4 * u * (1 - u) * (size * 0.62 + 5);
            flat += 0.16 * smooth(0.12, 0.34, q) * (1 - smooth(0.36, 0.44, q)) - 0.1 * Math.sin(u * Math.PI);
            if (way > 0) {
              ctx.save();
              ctx.translate(snap(bx), snap(by));
              ctx.rotate(((a.side * -way * from) / Math.max(4, d)) * 2.4);
              ctx.drawImage(picture(d), -d / 2, -d / 2, d, d);
              ctx.restore();
              if (Math.random() < dt * 30)
                fx.add({ x: bx, y: foot, vx: a.side * 14, vy: -9, g: 40, life: 0.35, size: 1, color: "#ffffff" });
            }
          }
          const cheering = a.finished && a.grow > 0;
          if (cheering) lift += Math.abs(Math.sin(t * 6 + a.i)) ** 1.5 * 4;

          // the body, from the ground up
          let y = foot - lift;
          let neck = y;
          a.balls.forEach((d, k) => {
            const w = d * (1 + flat * 0.6);
            const tall = d * (1 - flat);
            const lean = Math.sin(t * 1.5 + a.i) * k * 0.35;
            ctx.drawImage(picture(d), snap(x + lean - w / 2), snap(y - tall), w, tall);
            const above = a.balls.length - 1 - k;
            if (above < 2 && d > 8) {
              box(ctx, x + lean, y - tall * 0.62, 2, 2, FESTIVE.K);
              if (d > 13) box(ctx, x + lean, y - tall * 0.34, 2, 2, FESTIVE.K);
            }
            if (above === 0 && d > 5) {
              const len = clamp(Math.min(d * 0.55, (col - d) / 2 + 2), 3, 10);
              const wave = cheering
                ? 0.9 + 0.5 * Math.sin(t * 11 + a.i)
                : 0.25 + 0.15 * Math.sin(t * 2 + a.i) + lift * 0.06;
              for (const side of [-1, 1])
                twig(ctx, snap(x + lean + side * w * 0.42), snap(y - tall * 0.6), side, len, wave);
            }
            y -= tall * SHOWS;
            neck = y;
          });

          const top = snap(neck + 1 - Math.max(0, a.nod));
          const lean = a.balls.length ? Math.sin(t * 1.5 + a.i) * a.balls.length * 0.35 : 0;
          const hx = snap(x + lean);
          if (a.balls.length) {
            // the scarf, with an end that flutters
            const wide = clamp(a.balls.at(-1) * 0.8, 8, 13);
            box(ctx, hx - wide / 2, top - 1, wide, 3, a.color);
            box(ctx, hx - wide / 2, top + 1, wide, 1, shade(a.color, -0.35));
            const end = clamp(a.balls.at(-1) * 0.4, 3, 8);
            for (let k = 0; k < end; k++) {
              ctx.fillStyle = k % 4 > 1 ? "#ffffff" : a.color;
              ctx.fillRect(snap(hx - wide / 2 + 1 + Math.sin(t * 4 - k * 0.6 + a.i) * k * 0.14), top + 2 + k, 3, 1);
            }
          }
          a.face(ctx, hx, snap(top - 7), t);
        }
        snow.near(ctx, t, dt, 6);
      },
    };
  },
};
