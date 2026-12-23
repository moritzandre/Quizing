/* ====================================================================
   FX ENGINE — snowballs, frost and sparkles in front of the game
   --------------------------------------------------------------------
   Framework-free (the React side is XmasFx.jsx). Listens to lib/cues.js:
     reveal            gold sparks fly off the answer
     correct           two cannons of stars from the bottom corners
     wrong             snowballs hit the screen and slide down
     timeup            frost creeps in from the edges, then melts
     door/first/buzz … a burst from the thing that caused it
   Everything is drawn in the scenery's coarse pixels. The loop only runs
   while something is on screen, and never under reduced motion.
   ==================================================================== */

import { onCue } from "../../lib/cues.js";
import { bayer } from "../pixelArt.js";
import { box, clamp, makeCanvas } from "./sceneryPainter.js";

const TAU = Math.PI * 2;
const GOLD = ["#ffe28a", "#fbbf24", "#ffffff"];
const SNOW = ["#ffffff", "#dcebff", "#a9cbf2"];
const PARTY = ["#ff5d5d", "#ffd34d", "#4fe08a", "#6cc8ff", "#ffffff"];
const FLIGHT = 0.15; // seconds a snowball is in the air; the sound splats then, too
const FROST = { grow: 0.8, hold: 1.7, melt: 2.7 }; // seconds

/**
 * Bursts that come out of an element on screen: cue → [selector, sparks, colours, delay].
 * The delay (ms) is there because a sound comes a moment before React has drawn
 * what it belongs to; the door also needs time to swing open.
 */
const SOURCES = {
  reveal: [".qn-answer", 46, GOLD],
  door: [".qn-door", 60, GOLD, 420],
  first: [".qn-ring", 70, PARTY],
  buzz: [".qn-bauble", 40, SNOW],
  coin: [".qn-float-up", 16, GOLD],
  levelup: [".qn-float-up", 30, PARTY],
  sparkle: [".qn-bob", 34, GOLD],
};

const between = (a, b) => a + Math.random() * (b - a);
const oneOf = (list) => list[Math.floor(Math.random() * list.length)];

/** Smooth random hills between 0 and 1, `cell` pixels apart. */
function noiseField(cell) {
  const grid = Array.from({ length: 64 * 64 }, Math.random);
  const at = (x, y) => grid[(y & 63) * 64 + (x & 63)];
  const ease = (f) => f * f * (3 - 2 * f);
  return (x, y) => {
    const gx = Math.floor(x / cell);
    const gy = Math.floor(y / cell);
    const fx = ease(x / cell - gx);
    const fy = ease(y / cell - gy);
    const top = at(gx, gy) * (1 - fx) + at(gx + 1, gy) * fx;
    const bottom = at(gx, gy + 1) * (1 - fx) + at(gx + 1, gy + 1) * fx;
    return top * (1 - fy) + bottom * fy;
  };
}

/**
 * Play the effects into a canvas that covers the screen.
 * @param {HTMLCanvasElement} canvas
 * @returns {() => void} stop
 */
export function startFx(canvas) {
  const ctx = canvas.getContext("2d");
  let W = 0;
  let H = 0;
  let px = 3; // screen pixels per art pixel
  let raf = 0;
  let last = 0;
  let sparks = [];
  let balls = [];
  let splats = [];
  let frost = null;
  const timers = new Set();

  const wake = () => {
    if (raf) return;
    px = clamp(Math.round(Math.min(window.innerWidth, window.innerHeight) / 270), 2, 5);
    W = Math.ceil(window.innerWidth / px);
    H = Math.ceil(window.innerHeight / px);
    canvas.width = W;
    canvas.height = H;
    canvas.style.width = `${W * px}px`;
    canvas.style.height = `${H * px}px`;
    canvas.style.display = "block";
    last = performance.now();
    raf = requestAnimationFrame(tick);
  };

  /* ---- the effects ---- */

  const spark = (x, y, angle, speed, colors, more) =>
    sparks.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      age: 0,
      life: between(0.5, 1.2),
      g: 90,
      drag: 1.6,
      color: oneOf(colors),
      star: Math.random() < 0.55,
      ...more,
    });

  /** Sparks from all around an element, flying outwards. */
  const burstFrom = (selector, count, colors) => {
    const rect = document.querySelector(selector)?.getBoundingClientRect();
    if (!rect?.width) return;
    wake();
    const cx = (rect.left + rect.width / 2) / px;
    const cy = (rect.top + rect.height / 2) / px;
    // text can be a full-width line: don't let the sparks start far away from it
    const rx = Math.min(rect.width / 2, window.innerWidth * 0.22) / px;
    const ry = rect.height / 2 / px;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * TAU + between(-0.1, 0.1);
      const x = cx + Math.cos(a) * rx * between(0.6, 1);
      const y = cy + Math.sin(a) * ry * between(0.6, 1);
      spark(x, y, a, between(25, 110), colors);
    }
  };

  const cannons = () => {
    wake();
    for (let i = 0; i < 64; i++) {
      const left = i % 2 === 0;
      const angle = left ? between(-1.35, -0.75) : Math.PI - between(-1.35, -0.75);
      spark(left ? -2 : W + 2, H * 0.92, angle, between(0.7, 1.5) * H, PARTY, {
        age: -between(0, 0.25), // they don't all leave at once
        life: between(1, 1.9),
        g: H * 0.95,
        drag: 0.9,
      });
    }
  };

  const throwSnowballs = () => {
    wake();
    // at the sides, so the question stays readable
    const sides = Math.random() < 0.5 ? [0.17, 0.84, 0.24] : [0.83, 0.16, 0.76];
    sides.forEach((side, i) =>
      balls.push({
        age: -i * 0.12,
        x: W * (side + between(-0.04, 0.04)),
        y: H * between(0.22, 0.6),
        r: Math.round(Math.min(W, H) * between(0.075, 0.12)),
      }),
    );
  };

  /** Where a ball hit: a ragged white blob with drips. */
  const splat = ({ x, y, r }) => {
    const size = r * 2 + 4;
    const blob = makeCanvas(size, size);
    const bctx = blob.getContext("2d");
    const lobes = Array.from({ length: 11 }, () => between(0.6, 1));
    for (let j = 0; j < size; j++)
      for (let i = 0; i < size; i++) {
        const dx = i - size / 2;
        const dy = j - size / 2;
        const turn = (Math.atan2(dy, dx) / TAU + 1) * lobes.length;
        const k = Math.floor(turn);
        const f = turn - k;
        const reach = r * (lobes[k % 11] * (1 - f) + lobes[(k + 1) % 11] * f);
        const depth = Math.hypot(dx, dy) / reach;
        if (depth > 1) continue;
        const shadow = depth + (dx + dy) / (r * 5) + (bayer(i, j) - 0.5) * 0.35;
        box(bctx, i, j, 1, 1, SNOW[shadow > 0.95 ? 2 : shadow > 0.7 ? 1 : 0]);
      }
    const drips = Array.from({ length: 5 }, (_, i) => ({ dx: (i - 2) * r * 0.24, len: between(0.2, 1) * r }));
    splats.push({ blob, x: x - size / 2, y: y - size / 2, cx: x, cy: y, r, drips, age: 0 });
    for (let i = 0; i < 26; i++) spark(x, y, Math.random() * TAU, between(40, 170), SNOW, { star: false, g: 170 });
  };

  const freeze = () => {
    wake();
    const coarse = noiseField(11);
    const fine = noiseField(4);
    const reach = Math.min(W, H) * 0.36;
    // how late each pixel freezes over: the edges first, in feathery patches
    const when = new Float32Array(W * H);
    for (let y = 0, i = 0; y < H; y++)
      for (let x = 0; x < W; x++, i++) {
        const edge = Math.min(x, W - 1 - x, y, H - 1 - y) / reach;
        when[i] = edge + coarse(x, y) * 0.45 + fine(x, y) * 0.3;
      }
    const layer = makeCanvas(W, H);
    const lctx = layer.getContext("2d");
    frost = { when, layer, lctx, img: lctx.createImageData(W, H), age: 0, level: -1 };
  };

  /* ---- drawing ---- */

  const drawFrost = () => {
    const { age, when, img, lctx, layer } = frost;
    const grown = age < FROST.grow ? age / FROST.grow : age < FROST.hold ? 1 : 1 - (age - FROST.hold) / 1;
    const level = Math.round(clamp(grown, 0, 1) * 14) / 14; // in visible steps
    if (level !== frost.level) {
      frost.level = level;
      const buf = new Uint32Array(img.data.buffer);
      for (let y = 0, i = 0; y < H; y++)
        for (let x = 0; x < W; x++, i++) {
          const depth = level * 1.05 - when[i] - bayer(x, y) * 0.16;
          // ABGR, like the ImageData buffer: from thin blue ice to white frost
          buf[i] = depth < 0 ? 0 : depth < 0.14 ? 0x80f2cba9 : depth < 0.34 ? 0xb8ffebdc : 0xe0ffffff;
        }
      lctx.putImageData(img, 0, 0);
    }
    ctx.drawImage(layer, 0, 0);
  };

  const drawSpark = (s) => {
    const left = 1 - s.age / s.life;
    if (left < 0.4 && Math.random() > left * 2.4) return; // twinkle out
    box(ctx, s.x, s.y, 1, 1, "#ffffff");
    if (s.star && left > 0.35) {
      box(ctx, s.x - 1, s.y, 1, 1, s.color);
      box(ctx, s.x + 1, s.y, 1, 1, s.color);
      box(ctx, s.x, s.y - 1, 1, 1, s.color);
      box(ctx, s.x, s.y + 1, 1, 1, s.color);
    } else box(ctx, s.x, s.y, 2, 2, s.color);
  };

  const tick = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    ctx.clearRect(0, 0, W, H);

    if (frost && (frost.age += dt) > FROST.melt) frost = null;
    if (frost) drawFrost();

    splats = splats.filter((s) => (s.age += dt) < 2.6);
    for (const s of splats) {
      const slide = s.age * s.age * 2.2;
      ctx.globalAlpha = clamp((2.6 - s.age) / 0.8, 0, 0.96);
      for (const d of s.drips) {
        const len = d.len * Math.min(1, s.age / 1.5);
        box(ctx, s.cx + d.dx, s.cy + s.r * 0.5 + slide, 2, s.r * 0.25 + len, SNOW[0]);
        box(ctx, s.cx + d.dx + 1, s.cy + s.r * 0.5 + slide, 1, s.r * 0.25 + len, SNOW[1]);
      }
      ctx.drawImage(s.blob, Math.round(s.x), Math.round(s.y + slide));
      ctx.globalAlpha = 1;
    }

    balls = balls.filter((b) => {
      b.age += dt;
      if (b.age < 0) return true;
      if (b.age >= FLIGHT) {
        splat(b);
        return false;
      }
      const f = b.age / FLIGHT; // it comes from the middle and gets bigger
      const r = b.r * (0.12 + 0.6 * f * f);
      ctx.fillStyle = SNOW[0];
      ctx.beginPath();
      ctx.arc(W / 2 + (b.x - W / 2) * f, H * 0.75 + (b.y - H * 0.75) * f, r, 0, TAU);
      ctx.fill();
      return true;
    });

    sparks = sparks.filter((s) => {
      s.age += dt;
      if (s.age < 0) return true;
      if (s.age > s.life) return false;
      const damp = Math.exp(-s.drag * dt);
      s.vx *= damp;
      s.vy = s.vy * damp + s.g * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      drawSpark(s);
      return true;
    });

    if (sparks.length || balls.length || splats.length || frost) raf = requestAnimationFrame(tick);
    else {
      raf = 0;
      canvas.style.display = "none";
    }
  };

  /* ---- cues ---- */

  const off = onCue((kind) => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    if (kind === "correct") cannons();
    else if (kind === "wrong") throwSnowballs();
    else if (kind === "timeup") freeze();
    const source = SOURCES[kind === "correct" ? "reveal" : kind];
    if (!source) return;
    const [selector, count, colors, delay = 90] = source;
    const id = setTimeout(() => {
      timers.delete(id);
      burstFrom(selector, count, colors);
    }, delay);
    timers.add(id);
  });

  return () => {
    off();
    timers.forEach(clearTimeout);
    cancelAnimationFrame(raf);
  };
}
