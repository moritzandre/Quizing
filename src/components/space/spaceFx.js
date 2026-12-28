/* ====================================================================
   SPACE FX — sparks, meteors and alarms in front of the game
   --------------------------------------------------------------------
   Framework-free; played by scene/fxStage.js.
     reveal            plasma sparks fly off the answer
     correct           two rings of plasma, and shooting stars climb both sides
     points            stars fly from the answer to whoever scored
     wrong             meteors crack the glass at the sides
     timeup            red alert, three times
     warp              the gate bursts open and speed lines rush past
     first/buzz …      a burst from the thing that caused it
   ==================================================================== */

import { bayer } from "../pixelArt.js";
import { ANSWER, flyPoints, startFx } from "../scene/fxStage.js";
import { TAU, between, clamp, makeCanvas, oneOf, smooth } from "../scene/pixelTools.js";

const PLASMA = ["#6fe9ff", "#c77dff", "#ff7ad9", "#ffffff"];
const GOLD = ["#ffd75e", "#fff3c4", "#6fe9ff"];
const PARTY = ["#6fe9ff", "#ff7ad9", "#ffd75e", "#5dff9b", "#ffffff"];
const FIRE = ["#ffffff", "#ffd75e", "#ff9a3d", "#ff5468"];
const FLIGHT = 0.16; // seconds until a meteor hits
const CRACKED = 2.4; // … and until the glass is whole again

const SOURCES = {
  reveal: [ANSWER, 46, PLASMA],
  correct: [ANSWER, 40, PARTY],
  first: [".qn-moon", 70, PARTY],
  buzz: [".qn-planet", 44, PLASMA],
  coin: [".qn-float-up", 16, GOLD],
  levelup: [".qn-float-up", 30, PARTY],
  sparkle: [".qn-crown", 34, GOLD, 320], // (it has to land first)
};

/** A line of light behind something fast; `dx`/`dy` is where it is going. */
function streak(ctx, x, y, dx, dy, long, colors) {
  for (let i = 0; i < long; i += 1.5) {
    const f = i / long;
    ctx.globalAlpha = (1 - f) ** 1.3;
    ctx.fillStyle = colors[Math.min(colors.length - 1, Math.floor(f * colors.length))];
    const size = f < 0.18 ? 2 : 1;
    ctx.fillRect(x - dx * i, y - dy * i, size, size);
  }
  ctx.globalAlpha = 1;
}

/** Rings of dots that grow out of a point. */
function rings(fx, at, colors) {
  const reach = Math.hypot(fx.W, fx.H) * 0.55;
  colors.forEach((color, k) => {
    let age = -k * 0.13;
    fx.add((ctx, dt) => {
      age += dt;
      if (age < 0) return true;
      const f = age / 0.9;
      const r = (1 - (1 - f) ** 2.4) * reach;
      ctx.fillStyle = color;
      ctx.globalAlpha = clamp((1 - f) * 1.1, 0, 1);
      const n = Math.round(clamp(r * 1.7, 24, 420));
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU;
        ctx.fillRect(at.x + Math.cos(a) * r, at.y + Math.sin(a) * r * 0.62, 2, 2);
      }
      return f < 1;
    });
  });
}

/** Shooting stars that rise in an arc from both lower corners and burst. */
function salute(fx) {
  fx.wake();
  const { W, H } = fx;
  for (let i = 0; i < 10; i++) {
    const side = i % 2 ? -1 : 1;
    let age = -between(0, 0.45);
    let x = W / 2 - side * W * between(0.36, 0.52);
    let y = H + 4;
    let vx = side * W * between(0.02, 0.22);
    let vy = -H * between(1.05, 1.5);
    const color = oneOf(PARTY);
    const life = between(0.75, 1);
    fx.add((ctx, dt) => {
      age += dt;
      if (age < 0) return true;
      vy += H * 1.05 * dt;
      x += vx * dt;
      y += vy * dt;
      const v = Math.hypot(vx, vy);
      streak(ctx, x, y, vx / v, vy / v, clamp(v * 0.09, 6, 40), ["#ffffff", color, color]);
      if (age < life) return true;
      for (let k = 0; k < 14; k++) fx.spark(x, y, (k / 14) * TAU, between(25, 95), [color, "#ffffff"], { life: 0.7 });
      return false;
    });
  }
}

/** Glass that was hit: jagged lines away from the point, joined by a few arcs. */
function paintCrack(r) {
  const size = r * 2 + 4;
  const picture = makeCanvas(size, size);
  const ctx = picture.getContext("2d");
  const mid = size / 2;
  const rays = 9 + Math.floor(Math.random() * 3);
  const paths = Array.from({ length: rays }, (_, i) => {
    let a = ((i + between(-0.25, 0.25)) / rays) * TAU;
    const long = r * between(0.55, 1);
    const points = [[mid, mid]];
    for (let d = 0; d < long; d += r * 0.16) {
      a += between(-0.28, 0.28);
      const [x, y] = points[points.length - 1];
      points.push([x + Math.cos(a) * r * 0.16, y + Math.sin(a) * r * 0.16]);
    }
    return points;
  });
  const line = (from, to, color, dx = 0) => {
    const n = Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]));
    ctx.fillStyle = color;
    for (let i = 0; i <= n; i++)
      ctx.fillRect(
        Math.round(from[0] + ((to[0] - from[0]) * i) / n + dx),
        Math.round(from[1] + ((to[1] - from[1]) * i) / n + dx),
        1,
        1,
      );
  };
  for (const [color, dx] of [
    ["rgb(10 6 32 / 0.55)", 1],
    ["#e9fbff", 0],
  ])
    paths.forEach((points, i) => {
      for (let k = 1; k < points.length; k++) line(points[k - 1], points[k], color, dx);
      const next = paths[(i + 1) % rays];
      for (const ring of [1, 3])
        if (Math.random() < 0.75 && points[ring] && next[ring]) line(points[ring], next[ring], color, dx);
    });
  // splinters in the middle
  for (let i = 0; i < 26; i++) {
    const a = Math.random() * TAU;
    const d = Math.random() ** 2 * r * 0.24;
    ctx.fillStyle = i % 3 ? "#ffffff" : "#a8ecff";
    ctx.fillRect(Math.round(mid + Math.cos(a) * d), Math.round(mid + Math.sin(a) * d), 2, 1);
  }
  return picture;
}

function impact(fx, { x, y, r }) {
  const crack = paintCrack(r);
  let age = 0;
  fx.add((ctx, dt) => {
    age += dt;
    const flash = 1 - age / 0.16;
    if (flash > 0) {
      ctx.globalAlpha = flash;
      ctx.fillStyle = "#fff3d0";
      ctx.beginPath();
      ctx.arc(x, y, r * (0.5 + (1 - flash) * 0.7), 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = clamp((CRACKED - age) / 0.7, 0, 0.95);
    ctx.drawImage(crack, Math.round(x - crack.width / 2), Math.round(y - crack.height / 2));
    return age < CRACKED;
  });
  for (let i = 0; i < 30; i++) fx.spark(x, y, Math.random() * TAU, between(40, 190), FIRE, { g: 150 });
}

function meteors(fx) {
  fx.wake();
  const { W, H } = fx;
  // at the sides, so the question stays readable
  const sides = Math.random() < 0.5 ? [0.15, 0.86, 0.23] : [0.85, 0.14, 0.77];
  sides.forEach((side, i) => {
    let age = -i * 0.12;
    const hit = {
      x: W * (side + between(-0.03, 0.03)),
      y: H * between(0.24, 0.62),
      r: Math.round(Math.min(W, H) * between(0.13, 0.19)),
    };
    const from = { x: hit.x + (side < 0.5 ? 1 : -1) * W * 0.3, y: -H * 0.12 };
    const long = Math.hypot(hit.x - from.x, hit.y - from.y);
    fx.add((ctx, dt) => {
      age += dt;
      if (age < 0) return true;
      if (age >= FLIGHT) {
        impact(fx, hit);
        return false;
      }
      const f = age / FLIGHT;
      const dx = (hit.x - from.x) / long;
      const dy = (hit.y - from.y) / long;
      for (const off of [-1.5, 0, 1.5])
        streak(ctx, from.x + dx * long * f + off, from.y + dy * long * f, dx, dy, 46 - Math.abs(off) * 12, FIRE);
      return true;
    });
  });
}

/** The edges of the screen flash red, three times. */
function redAlert(fx) {
  fx.wake();
  const { W, H } = fx;
  const layer = makeCanvas(W, H);
  const lctx = layer.getContext("2d");
  const img = lctx.createImageData(W, H);
  const buf = new Uint32Array(img.data.buffer);
  const reach = Math.min(W, H) * 0.34;
  for (let y = 0, i = 0; y < H; y++)
    for (let x = 0; x < W; x++, i++) {
      const edge = Math.min(x, W - 1 - x, y, H - 1 - y) / reach;
      const stripes = (x + y) % 16 < 8 && edge < 0.07;
      const level = Math.floor(clamp(1 - edge, 0, 1) * 4 + bayer(x, y));
      // ABGR, like the ImageData buffer
      if (level > 0) buf[i] = stripes ? 0xff4dc6ff : ((40 + level * 38) << 24) | 0x4028ff;
    }
  lctx.putImageData(img, 0, 0);
  let age = 0;
  fx.add((ctx, dt) => {
    age += dt;
    ctx.globalAlpha = Math.sin(clamp((age % 0.62) / 0.56, 0, 1) * Math.PI) * 0.95;
    ctx.drawImage(layer, 0, 0);
    return age < 1.86;
  });
}

/** The gate is open: everything rushes out of it, past the viewer. */
function rush(fx) {
  const gate = fx.find(".qn-gate");
  if (!gate) return;
  const reach = Math.hypot(fx.W, fx.H) * 0.62;
  const lines = Array.from({ length: 70 }, () => ({
    a: Math.random() * TAU,
    d: gate.w * between(0.3, 0.5),
    v: between(0.7, 1.7),
    late: between(0, 0.45),
    color: oneOf(PLASMA),
  }));
  let age = 0;
  fx.add((ctx, dt) => {
    age += dt;
    const fades = 1 - smooth(0.75, 1.25, age);
    for (const l of lines) {
      if (age < l.late) continue;
      l.d += (30 + l.d * 3.4) * l.v * dt;
      if (l.d > reach) continue;
      const dx = Math.cos(l.a);
      const dy = Math.sin(l.a);
      const long = l.d * 0.2 * l.v;
      ctx.fillStyle = l.color;
      ctx.globalAlpha = fades * clamp(l.d / 50, 0.2, 0.9);
      for (let i = 0; i < long; i += 1.5) ctx.fillRect(gate.x + dx * (l.d - i), gate.y + dy * (l.d - i), 1.5, 1);
    }
    return age < 1.25;
  });
  fx.burstFrom(".qn-gate", 46, PLASMA);
}

/** Play the space effects into a canvas that covers the screen; returns the stop. */
export const startSpaceFx = (canvas) =>
  startFx(canvas, {
    sources: SOURCES,
    tap: PLASMA,
    react(kind, detail, fx) {
      if (kind === "correct") {
        salute(fx);
        fx.later(90, () => rings(fx, fx.find(ANSWER) || { x: fx.W / 2, y: fx.H * 0.45 }, ["#6fe9ff", "#ff7ad9"]));
      } else if (kind === "points") flyPoints(detail, fx, GOLD);
      else if (kind === "wrong") meteors(fx);
      else if (kind === "timeup") redAlert(fx);
      else if (kind === "warp") rush(fx);
    },
  });
