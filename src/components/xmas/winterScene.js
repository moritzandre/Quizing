/* ====================================================================
   WINTER SCENE — the living pixel-art landscape behind every screen
   --------------------------------------------------------------------
   Framework-free canvas engine (the React side is XmasBackdrop.jsx). The
   scene is painted at low resolution and scaled up, so it matches the
   8-bit avatars and costs next to nothing to animate.

   One engine serves every attached canvas. Screens stack (a recap covers
   the question, say), so only the top-most canvas is drawn, while snow,
   sleigh and fireworks live here and carry on from one to the next.

   The scenery itself (sceneryPainter.js) is painted once per size and
   theme: a village by night for dark, by day for light. This file moves
   everything that moves, and reacts to the game through lib/cues.js.
   ==================================================================== */

import { onCue } from "../../lib/cues.js";
import { FESTIVE } from "../pixelSprites.js";
import { REINDEER, SLEIGH } from "./art.js";
import { box, clamp, makeCanvas, paintScenery, stamp } from "./sceneryPainter.js";

const FRAME_MS = 1000 / 30;
const TAU = Math.PI * 2;
const FIREWORK_COLORS = ["#ff5d5d", "#ffd34d", "#4fe08a", "#6cc8ff", "#ff9be0", "#ffffff"];

/** Per snow depth (far, middle, near): fall speed, how much wind moves it, size. */
const DEPTHS = [
  { fall: 9, drift: 4, size: 1 },
  { fall: 15, drift: 8, size: 1 },
  { fall: 25, drift: 15, size: 2 },
];

const layers = []; // attached canvases, top-most last
let scenery = null; // painted for the current size + theme
let fade = null; // the previous theme's picture, while it dissolves
let sprites = null; // the sleigh team, rasterised on first use
let raf = 0;
let last = 0;
let shown = false;
let stopListening = null;

/** Everything in motion. Times are seconds on the engine's own clock. */
const sim = {
  t: 0,
  flakes: [],
  particles: [],
  rockets: [],
  sleigh: null,
  nextSleigh: 5,
  meteor: null,
  nextMeteor: 9,
  gust: 0,
  waves: [],
  darkUntil: 0, // lights out in the village after a miss
  partyUntil: 0, // fireworks while someone is celebrated
  nextRocket: 0,
};

const isNight = () => document.documentElement.classList.contains("dark");
const wantsStill = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
const between = (a, b) => a + Math.random() * (b - a);

/* ---- set-up ---- */

function rasterise(rows, palette) {
  const c = makeCanvas(rows[0].length, rows.length);
  stamp(c.getContext("2d"), rows, 0, 0, palette);
  return c;
}

function loadSprites() {
  const plainNose = { ...FESTIVE, R: FESTIVE.K }; // only the leader's nose is red
  sprites = {
    sleigh: rasterise(SLEIGH),
    deer: REINDEER.map((f) => rasterise(f, plainNose)),
    leader: REINDEER.map((f) => rasterise(f)),
  };
}

function scatterSnow({ W, H }) {
  const count = Math.round(clamp((W * H) / 620, 60, 330));
  sim.flakes = Array.from({ length: count }, (_, i) => ({
    x: Math.random() * W,
    y: Math.random() * H,
    depth: i % 6 === 0 ? 2 : i % 3 === 0 ? 1 : 0,
    star: i % 24 === 0, // a few near flakes are little crosses
    sway: Math.random() * TAU,
    vx: 0,
    vy: 0,
  }));
}

/** Match a canvas to its box, and (re)paint the scenery if size or theme changed. */
function fit(layer) {
  const holder = layer.canvas.parentElement;
  const cw = holder?.clientWidth;
  const ch = holder?.clientHeight;
  if (!cw || !ch) return false;
  const px = clamp(Math.round(Math.min(cw, ch) / 270), 2, 5);
  const W = Math.ceil(cw / px);
  const H = Math.ceil(ch / px);
  if (layer.canvas.width !== W || layer.canvas.height !== H) {
    layer.canvas.width = W;
    layer.canvas.height = H;
    // whole multiples only, so every art pixel is the same size
    layer.canvas.style.width = `${W * px}px`;
    layer.canvas.style.height = `${H * px}px`;
  }
  const night = isNight();
  if (scenery && scenery.W === W && scenery.H === H && scenery.night === night) return true;
  const previous = scenery;
  scenery = paintScenery(W, H, night);
  if (previous && previous.W === W && previous.H === H) {
    const picture = makeCanvas(W, H);
    const ctx = picture.getContext("2d");
    ctx.drawImage(previous.back, 0, 0);
    ctx.drawImage(previous.front, 0, 0);
    fade = { picture, left: 1 };
  } else scatterSnow(scenery);
  return true;
}

/* ---- events ---- */

function launchSleigh(gifts = false) {
  if (sim.sleigh) {
    sim.sleigh.gifts ||= gifts;
    return;
  }
  sim.sleigh = { d: -20, flip: Math.random() < 0.4, gifts, nextGift: 0 };
}

function burst(x, y) {
  const u = scenery.u;
  const color = FIREWORK_COLORS[Math.floor(Math.random() * FIREWORK_COLORS.length)];
  const second = FIREWORK_COLORS[Math.floor(Math.random() * FIREWORK_COLORS.length)];
  const kind = Math.floor(Math.random() * 3); // ball, ring, star
  const n = kind === 1 ? 34 : 46;
  const power = u * between(0.2, 0.32);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const speed =
      kind === 0 ? Math.sqrt(Math.random()) : kind === 1 ? 1 : 0.45 + 0.55 * Math.abs(Math.cos(a * 2.5)) ** 1.5;
    sim.particles.push({
      x,
      y,
      vx: Math.cos(a) * speed * power,
      vy: Math.sin(a) * speed * power,
      life: between(0.9, 1.6),
      age: 0,
      g: u * 0.1,
      drag: 1.9,
      size: 2,
      color: i % 3 ? color : second,
      twinkle: true,
    });
  }
}

/** The game speaks, the weather answers. */
function react(kind) {
  if (!scenery) return;
  const t = sim.t;
  if (kind === "advance" || kind === "door") sim.gust = -9;
  else if (kind === "buzz" || kind === "first") sim.waves.push({ born: t });
  else if (kind === "wrong" || kind === "timeup") sim.darkUntil = t + 1.6;
  else if (kind === "fanfare") launchSleigh(true);
  else if (kind === "win") {
    sim.partyUntil = t + 10;
    launchSleigh(true);
  }
}

/* ---- motion ---- */

function moveSnow(dt) {
  const { W, H, u } = scenery;
  const k = u / 270;
  const wind = Math.sin(sim.t * 0.13) * 0.7 + Math.sin(sim.t * 0.41) * 0.3 + sim.gust;
  const reach = Math.hypot(W, H);
  for (const f of sim.flakes) {
    const d = DEPTHS[f.depth];
    // a buzz sends a ring outwards that knocks the flakes aside
    for (const w of sim.waves) {
      const dx = f.x - W / 2;
      const dy = f.y - H * 0.55;
      const dist = Math.hypot(dx, dy) || 1;
      if (Math.abs(dist - (sim.t - w.born) * reach * 0.8) < reach * 0.05) {
        const push = (2 + f.depth) * 55 * dt * k;
        f.vx += (dx / dist) * push * 6;
        f.vy += (dy / dist) * push * 6;
      }
    }
    f.x += (wind * d.drift * k + Math.sin(sim.t * 1.3 + f.sway) * d.drift * 0.35 * k + f.vx) * dt;
    f.y += (d.fall * k + f.vy) * dt;
    const damp = Math.exp(-2.6 * dt);
    f.vx *= damp;
    f.vy *= damp;
    if (f.y > H + 2) {
      f.y = -2;
      f.x = Math.random() * W;
    } else if (f.y < -6) f.y = -2;
    if (f.x < -3) f.x += W + 5;
    else if (f.x > W + 3) f.x -= W + 5;
  }
}

function moveSky(dt) {
  const { W, H, u, night } = scenery;
  if (sim.t < sim.partyUntil && sim.t > sim.nextRocket) {
    sim.rockets.push({
      x: between(0.08, 0.92) * W,
      y: H * 0.72,
      top: between(0.12, 0.42) * H,
      v: H * between(0.6, 0.8),
    });
    sim.nextRocket = sim.t + between(0.25, 0.6);
  }
  sim.rockets = sim.rockets.filter((r) => {
    r.y -= r.v * dt;
    r.v *= 1 - 0.5 * dt;
    if (r.y > r.top) return true;
    burst(r.x, r.y);
    return false;
  });
  sim.particles = sim.particles.filter((p) => {
    p.age += dt;
    if (p.age > p.life || p.y > H) return false;
    const damp = Math.exp(-p.drag * dt);
    p.vx *= damp;
    p.vy = p.vy * damp + p.g * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    return true;
  });
  // Santa drops by every minute or so
  if (!sim.sleigh && sim.t > sim.nextSleigh) launchSleigh();
  if (sim.sleigh) {
    const s = sim.sleigh;
    s.d += (24 + u * 0.12) * dt;
    if (s.d > W + 100) {
      sim.sleigh = null;
      sim.nextSleigh = sim.t + between(45, 80);
    } else trailSleigh(s);
  }
  if (night && !sim.meteor && sim.t > sim.nextMeteor) {
    sim.meteor = { x: between(0.15, 0.75) * W, y: between(0.05, 0.25) * H, age: 0 };
    sim.nextMeteor = sim.t + between(14, 34);
  }
  if (sim.meteor && (sim.meteor.age += dt) > 0.7) sim.meteor = null;
}

/** Where the back of the sleigh is on screen: it passes right in front of the moon. */
function sleighAt(s) {
  const { W, H, moon } = scenery;
  const x = s.flip ? W + 80 - s.d : s.d - 80;
  const y = moon.y - 7 + Math.sin(((x - moon.x) / W) * 4.4) * H * 0.05;
  return { x, y };
}

function trailSleigh(s) {
  const { x, y } = sleighAt(s);
  sim.particles.push({
    x: x + between(-2, 2),
    y: y + between(4, 13),
    vx: between(-4, 4),
    vy: between(-2, 6),
    life: between(0.5, 1.3),
    age: 0,
    g: 7,
    drag: 0.6,
    size: 1,
    color: Math.random() < 0.6 ? "#ffe28a" : "#ffffff",
    twinkle: true,
  });
  if (s.gifts && sim.t > s.nextGift && x > 8 && x < scenery.W - 8) {
    s.nextGift = sim.t + between(0.45, 0.8);
    sim.particles.push({
      x,
      y: y + 12,
      vx: between(-5, 5),
      vy: 4,
      life: 9,
      age: 0,
      g: scenery.u * 0.14,
      drag: 0.35,
      size: 5,
      gift: true,
      color: ["#e23b3b", "#2fa35a", "#3b82f6", "#a855f7"][Math.floor(Math.random() * 4)],
    });
  }
}

/* ---- drawing ---- */

function drawAurora(ctx) {
  const { W, H, moon } = scenery;
  const t = sim.t;
  for (let x = 0; x < W; x += 2) {
    const curtain = 0.5 + 0.5 * Math.sin(x * 0.017 - t * 0.12);
    const ripple = 0.65 + 0.35 * Math.sin(x * 0.21 + t * 0.8);
    const glow = curtain * ripple * clamp((Math.abs(x - moon.x) - moon.r) / (moon.r * 3), 0, 1); // moonlight outshines it
    if (glow < 0.12) continue;
    const foot = H * (0.33 + 0.045 * Math.sin(x * 0.019 + t * 0.14) + 0.02 * Math.sin(x * 0.05 - t * 0.21));
    const tall = H * (0.17 + 0.06 * Math.sin(x * 0.033 + t * 0.27));
    ctx.fillStyle = "#4df0a8";
    ctx.globalAlpha = 0.2 * glow;
    ctx.fillRect(x, foot - tall * 0.3, 2, tall * 0.3);
    ctx.globalAlpha = 0.11 * glow;
    ctx.fillRect(x, foot - tall * 0.62, 2, tall * 0.32);
    ctx.fillStyle = "#8f7bff";
    ctx.globalAlpha = 0.1 * glow;
    ctx.fillRect(x, foot - tall, 2, tall * 0.38);
  }
  ctx.globalAlpha = 1;
}

function drawStars(ctx) {
  for (const s of scenery.stars) {
    const a = 0.35 + 0.65 * Math.abs(Math.sin(sim.t * s.speed + s.phase));
    ctx.globalAlpha = a;
    ctx.fillStyle = s.color;
    ctx.fillRect(s.x, s.y, 1, 1);
    if (s.big && a > 0.7) {
      ctx.globalAlpha = (a - 0.7) * 1.8;
      ctx.fillRect(s.x - 1, s.y, 3, 1);
      ctx.fillRect(s.x, s.y - 1, 1, 3);
    }
  }
  const m = sim.meteor;
  if (m) {
    ctx.fillStyle = "#ffffff";
    for (let i = 0; i < 14; i++) {
      ctx.globalAlpha = Math.max(0, (1 - i / 14) * (1 - m.age / 0.7));
      ctx.fillRect(Math.round(m.x + m.age * 130 - i * 1.6), Math.round(m.y + m.age * 55 - i * 0.7), 1, 1);
    }
  }
  ctx.globalAlpha = 1;
}

function drawSleigh(ctx, s) {
  if (!sprites) loadSprites();
  const at = sleighAt(s);
  ctx.save();
  // drawn facing right; mirrored when it comes from the other side
  ctx.translate(Math.round(at.x), 0);
  if (s.flip) ctx.scale(-1, 1);
  const bob = (i) => Math.round(at.y + Math.sin(sim.t * 3.4 - i * 0.7) * 1.6);
  for (let i = 0; i < 3; i++) {
    const x = 21 + i * 19;
    const y = bob(i + 1);
    box(ctx, x - 6, y + 5, 8, 1, "#d9a441"); // harness
    ctx.drawImage((i === 2 ? sprites.leader : sprites.deer)[Math.floor(sim.t * 7 + i) % 2], x, y);
  }
  ctx.drawImage(sprites.sleigh, 0, bob(0) - 2);
  ctx.restore();
}

function drawParticles(ctx) {
  for (const p of sim.particles) {
    const left = 1 - p.age / p.life;
    const x = Math.round(p.x);
    const y = Math.round(p.y);
    if (p.gift) {
      box(ctx, x - 2, y - 2, 5, 5, p.color);
      box(ctx, x, y - 3, 1, 6, "#ffe28a");
      box(ctx, x - 2, y, 5, 1, "#ffe28a");
      continue;
    }
    if (p.twinkle && left < 0.45 && Math.random() > left * 2) continue;
    const size = left > 0.55 ? p.size : 1;
    box(ctx, x, y, size, size, p.color);
  }
  for (const r of sim.rockets) {
    box(ctx, r.x, r.y, 1, 3, "#ffffff");
    box(ctx, r.x, r.y + 3, 1, 5, "#ffb347");
  }
}

/** Lit windows, smoking chimneys, and the bulbs on the tree and the eaves. */
function drawVillage(ctx) {
  const { windows, chimneys, lights, treeStar, P } = scenery;
  const t = sim.t;
  const out = sim.darkUntil - t;
  const powered = (r) => out < 0 || out < r * 0.7; // they come back one by one
  for (const w of windows) {
    if (!powered(w.r)) continue;
    // now and then someone walks past the light
    const flicker = Math.sin(t * (0.7 + w.r) + w.r * 40) > 0.97;
    box(ctx, w.x, w.y, w.w, w.h, flicker ? P.litDim : P.lit);
    box(ctx, w.x, w.y, w.w, 1, P.litHot);
    if (w.w > 2) box(ctx, w.x + Math.floor(w.w / 2), w.y, 1, w.h, P.bars);
    if (w.h > 3) box(ctx, w.x, w.y + Math.floor(w.h / 2), w.w, 1, P.bars);
  }
  const party = t < sim.partyUntil;
  for (const l of lights) {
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
  const lean = Math.sin(t * 0.13) * 5 + sim.gust * 2;
  chimneys.forEach((c, n) => {
    for (let k = 0; k < 6; k++) {
      const p = (t * 0.17 + k / 6 + n * 0.37) % 1;
      const size = 1 + Math.floor(p * 3.4);
      ctx.globalAlpha = (1 - p) * P.smokeAlpha;
      box(ctx, c.x + lean * p + Math.sin(p * 7 + n + k) * 1.5, c.y - p * 26, size, size, P.smoke);
    }
  });
  ctx.globalAlpha = 1;
}

function drawSnow(ctx) {
  const { flakeColors } = scenery.P;
  for (let depth = 0; depth < 3; depth++) {
    const size = DEPTHS[depth].size;
    ctx.fillStyle = flakeColors[depth];
    for (const f of sim.flakes) {
      if (f.depth !== depth) continue;
      const x = Math.round(f.x);
      const y = Math.round(f.y);
      if (f.star) {
        ctx.fillRect(x - 1, y, 3, 1);
        ctx.fillRect(x, y - 1, 1, 3);
      } else ctx.fillRect(x, y, size, size);
    }
  }
}

function draw(layer) {
  const { ctx } = layer;
  const { W, H, night } = scenery;
  ctx.globalAlpha = 1;
  ctx.drawImage(scenery.back, 0, 0);
  if (night) {
    drawAurora(ctx);
    drawStars(ctx);
  }
  if (sim.sleigh) drawSleigh(ctx, sim.sleigh);
  drawParticles(ctx);
  ctx.drawImage(scenery.front, 0, 0);
  drawVillage(ctx);
  if (fade) {
    // dissolve from the old theme into the new one
    ctx.globalAlpha = clamp(fade.left, 0, 1);
    ctx.drawImage(fade.picture, 0, 0, W, H);
    ctx.globalAlpha = 1;
  }
  drawSnow(ctx);
}

/* ---- the loop ---- */

function tick(now) {
  raf = requestAnimationFrame(tick);
  if (now - last < FRAME_MS - 3) return;
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  const layer = layers[layers.length - 1];
  if (!scenery || layer.canvas.width !== scenery.W || layer.canvas.height !== scenery.H) {
    if (!fit(layer)) return;
  }
  sim.t += dt;
  sim.gust *= Math.exp(-1.5 * dt);
  sim.waves = sim.waves.filter((w) => sim.t - w.born < 1.6);
  if (fade && (fade.left -= dt * 1.6) <= 0) fade = null;
  moveSky(dt);
  moveSnow(dt);
  draw(layer);
}

/** Reduced motion: one still picture, with the sleigh posed in front of the moon. */
function drawStill() {
  const layer = layers[layers.length - 1];
  if (!layer || !fit(layer)) return;
  fade = null;
  sim.sleigh = { d: scenery.moon.x + 80 - 40, flip: false };
  draw(layer);
  sim.sleigh = null;
}

function repaint() {
  const layer = layers[layers.length - 1];
  if (!layer) return;
  if (wantsStill()) drawStill();
  else fit(layer);
}

function start() {
  const themeWatch = new MutationObserver(repaint);
  themeWatch.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  const offCue = onCue((kind) => !wantsStill() && react(kind));
  stopListening = () => {
    themeWatch.disconnect();
    offCue();
  };
  last = performance.now();
}

/**
 * Paint the winter scene into a canvas for as long as it is attached. The canvas
 * is sized to its parent element.
 * @param {HTMLCanvasElement} canvas
 * @returns {() => void} detach
 */
export function attachScene(canvas) {
  const layer = { canvas, ctx: canvas.getContext("2d", { alpha: false }) };
  layers.push(layer);
  if (layers.length === 1) start();
  const resize = new ResizeObserver(() => layer === layers[layers.length - 1] && repaint());
  resize.observe(canvas.parentElement);
  repaint();
  if (scenery && !wantsStill()) draw(layer); // no empty first frame under an overlay
  cancelAnimationFrame(raf);
  if (!wantsStill()) raf = requestAnimationFrame(tick);
  if (!shown) canvas.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 700, easing: "ease-out" });
  shown = true;
  return () => {
    resize.disconnect();
    layers.splice(layers.indexOf(layer), 1);
    if (layers.length) return repaint();
    cancelAnimationFrame(raf);
    stopListening?.();
    stopListening = null;
  };
}
