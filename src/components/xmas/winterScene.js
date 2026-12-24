/* ====================================================================
   WINTER SCENE — the living pixel-art landscape behind every screen
   --------------------------------------------------------------------
   Framework-free. The engine is scene/stage.js; this is the show it plays.
   The scenery itself (sceneryPainter.js) is painted once per size and
   theme: a village by night for dark, by day for light. This file moves
   everything that moves, and reacts to the game's cues. Snow, sleigh and
   fireworks live here, so they carry on from one screen to the next.
   ==================================================================== */

import { DEPARTURE, LAUNCH } from "../../lib/launch.js";
import { FESTIVE } from "../pixelSprites.js";
import { createParticles } from "../scene/particles.js";
import { TAU, between, clamp, oneOf, rasterise } from "../scene/pixelTools.js";
import { drawStars } from "../scene/sky.js";
import { createStage } from "../scene/stage.js";
import { REINDEER, SLEIGH } from "./art.js";
import { createFlight } from "./santasFlight.js";
import { drawAurora, drawVillage, parcel } from "./sceneryLife.js";
import { paintScenery } from "./sceneryPainter.js";

const particles = createParticles(["#ff5d5d", "#ffd34d", "#4fe08a", "#6cc8ff", "#ff9be0", "#ffffff"]);

/** Per snow depth (far, middle, near): fall speed, how much wind moves it, size, how fast it goes by. */
const DEPTHS = [
  { fall: 9, drift: 4, size: 1, near: 0.35 },
  { fall: 15, drift: 8, size: 1, near: 0.6 },
  { fall: 25, drift: 15, size: 2, near: 1.05 },
];

let scenery = null; // painted for the current size + theme
let sprites = null; // the sleigh team, rasterised on first use
let away = false; // at the North Pole, or on the way from there
const flight = createFlight(particles);

const CALM = { x: 0, y: 0, snow: true };

/** Everything in motion. Times are seconds on the engine's own clock. */
const sim = {
  t: 0,
  flakes: [],
  sleigh: null,
  nextSleigh: 5,
  meteor: null,
  nextMeteor: 9,
  gust: 0,
  waves: [],
  rush: CALM, // how fast the camera goes
  darkUntil: 0, // lights out in the village after a miss
  partyUntil: 0, // fireworks while someone is celebrated
};

/* ---- set-up ---- */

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

/* ---- events ---- */

/**
 * To the North Pole, where everybody waits for the start, or home from there.
 * @returns {boolean} whether that is another place than before
 */
function travel(n) {
  if (n === DEPARTURE) {
    if (away && !flight.flying) return false;
    away = true;
    sim.sleigh = null;
  } else {
    if (!away) return false;
    if (flight.flying && flight.time > LAUNCH - 0.7) return false; // it is almost there, and lands by itself
    away = false;
    sim.nextSleigh = sim.t + 8;
  }
  flight.wait();
  return true;
}

/** The big sleigh has dropped everybody off: in a moment it goes by far away, on its way back. */
function comeHome() {
  away = false;
  flight.wait();
  sim.sleigh = { d: 62, flip: true, gifts: false, nextGift: 0 };
}

function launchSleigh(gifts = false) {
  if (sim.sleigh) {
    sim.sleigh.gifts ||= gifts;
    return;
  }
  sim.sleigh = { d: -20, flip: Math.random() < 0.4, gifts, nextGift: 0 };
}

/** The game speaks, the weather answers. */
function react(kind, detail) {
  const t = sim.t;
  if (kind === "here" || kind === "warp") {
    if (travel(detail?.n)) stage.dissolve();
  } else if (kind === "crew") flight.setCrew(detail);
  else if (kind === "launch") {
    if (away) flight.start();
  } else if (kind === "advance") sim.gust = -9;
  else if (kind === "buzz" || kind === "first") sim.waves.push({ born: t, from: 0.55 });
  else if (kind === "unwrap")
    sim.waves.push({ born: t, from: 0.3 }); // the present is further up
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
  sim.rush = away ? flight.wind : CALM;
  for (const f of sim.flakes) {
    const d = DEPTHS[f.depth];
    // a bang sends a ring outwards that knocks the flakes aside
    for (const w of sim.waves) {
      const dx = f.x - W / 2;
      const dy = f.y - H * w.from;
      const dist = Math.hypot(dx, dy) || 1;
      if (Math.abs(dist - (sim.t - w.born) * reach * 0.8) < reach * 0.05) {
        const push = (2 + f.depth) * 55 * dt * k;
        f.vx += (dx / dist) * push * 6;
        f.vy += (dy / dist) * push * 6;
      }
    }
    f.x += (wind * d.drift * k + Math.sin(sim.t * 1.3 + f.sway) * d.drift * 0.35 * k + f.vx) * dt;
    f.y += (d.fall * k + f.vy) * dt;
    f.x -= sim.rush.x * d.near * dt;
    f.y += sim.rush.y * d.near * dt;
    const damp = Math.exp(-2.6 * dt);
    f.vx *= damp;
    f.vy *= damp;
    if (f.y > H + 2) {
      f.y = -2;
      f.x = Math.random() * W;
    } else if (f.y < -6) f.y = sim.rush.y < 0 ? H + 2 : -2;
    if (f.x < -3) f.x += W + 5;
    else if (f.x > W + 3) f.x -= W + 5;
  }
}

function moveSky(dt) {
  const { W, H, u, night } = scenery;
  if (sim.t < sim.partyUntil) particles.celebrate(sim.t, scenery);
  particles.step(dt, scenery);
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
  particles.add({
    x: x + between(-2, 2),
    y: y + between(4, 13),
    vx: between(-4, 4),
    vy: between(-2, 6),
    life: between(0.5, 1.3),
    g: 7,
    drag: 0.6,
    color: Math.random() < 0.6 ? "#ffe28a" : "#ffffff",
    twinkle: true,
  });
  if (s.gifts && sim.t > s.nextGift && x > 8 && x < scenery.W - 8) {
    s.nextGift = sim.t + between(0.45, 0.8);
    particles.add({
      x,
      y: y + 12,
      vx: between(-5, 5),
      vy: 4,
      life: 9,
      g: scenery.u * 0.14,
      drag: 0.35,
      draw: parcel(oneOf(["#e23b3b", "#2fa35a", "#3b82f6", "#a855f7"])),
    });
  }
}

/* ---- drawing ---- */

function drawMeteor(ctx, m) {
  ctx.fillStyle = "#ffffff";
  for (let i = 0; i < 14; i++) {
    ctx.globalAlpha = Math.max(0, (1 - i / 14) * (1 - m.age / 0.7));
    ctx.fillRect(Math.round(m.x + m.age * 130 - i * 1.6), Math.round(m.y + m.age * 55 - i * 0.7), 1, 1);
  }
  ctx.globalAlpha = 1;
}

function drawSleigh(ctx, s, snap) {
  if (!sprites) loadSprites();
  const at = sleighAt(s);
  ctx.save();
  // drawn facing right; mirrored when it comes from the other side
  ctx.translate(snap(at.x), 0);
  if (s.flip) ctx.scale(-1, 1);
  const bob = (i) => snap(at.y + Math.sin(sim.t * 3.4 - i * 0.7) * 1.6);
  for (let i = 0; i < 3; i++) {
    const x = 21 + i * 19;
    const y = bob(i + 1);
    ctx.fillStyle = "#d9a441"; // harness
    ctx.fillRect(x - 6, y + 5, 8, 1);
    ctx.drawImage((i === 2 ? sprites.leader : sprites.deer)[Math.floor(sim.t * 14 + i * 1.5) % REINDEER.length], x, y);
  }
  ctx.drawImage(sprites.sleigh, 0, bob(0) - 2);
  ctx.restore();
}

function drawSnow(ctx, snap) {
  if (!sim.rush.snow) return;
  const { flakeColors } = scenery.P;
  for (let depth = 0; depth < 3; depth++) {
    const { size, near } = DEPTHS[depth];
    const streak = Math.min(7, sim.rush.x * near * 0.022); // at that speed a flake is a line
    ctx.fillStyle = flakeColors[depth];
    for (const f of sim.flakes) {
      if (f.depth !== depth) continue;
      const x = snap(f.x);
      const y = snap(f.y);
      if (f.star && streak < 2) {
        ctx.fillRect(x - 1, y, 3, 1);
        ctx.fillRect(x, y - 1, 1, 3);
      } else ctx.fillRect(x, y, size + streak, streak > 2 ? 1 : size);
    }
  }
}

function draw(ctx, _, { snap, veil }) {
  const life = {
    t: sim.t,
    snap,
    out: sim.darkUntil - sim.t,
    party: sim.t < sim.partyUntil,
    lean: Math.sin(sim.t * 0.13) * 5 + sim.gust * 2,
  };
  if (away) {
    flight.draw(ctx, scenery, snap, () => particles.draw(ctx, snap), life);
    veil();
    drawSnow(ctx, snap);
    return;
  }
  ctx.drawImage(scenery.back, 0, 0);
  if (scenery.night) {
    drawAurora(ctx, scenery, sim.t);
    drawStars(ctx, scenery.stars, sim.t);
    if (sim.meteor) drawMeteor(ctx, sim.meteor);
  }
  if (sim.sleigh) drawSleigh(ctx, sim.sleigh, snap);
  particles.draw(ctx, snap);
  ctx.drawImage(scenery.front, 0, 0);
  drawVillage(ctx, scenery, life);
  veil();
  drawSnow(ctx, snap);
}

const stage = createStage({
  paint: (W, H, night) => (scenery = paintScenery(W, H, night)),
  populate: scatterSnow,
  step(_, dt) {
    sim.t += dt;
    sim.gust *= Math.exp(-1.5 * dt);
    sim.waves = sim.waves.filter((w) => sim.t - w.born < 1.6);
    if (away) {
      flight.step(scenery, dt);
      particles.step(dt, scenery);
      if (flight.landed) comeHome();
    } else moveSky(dt);
    moveSnow(dt);
  },
  draw,
  react,
  settle(kind, detail) {
    if (kind === "here" || kind === "warp") return travel(detail?.n);
    if (kind !== "crew") return false;
    flight.setCrew(detail);
    return away;
  },
  // everybody at the North Pole, or the sleigh in front of the moon
  pose() {
    if (away) flight.pose(scenery);
    else sim.sleigh = { d: scenery.moon.x + 80 - 40, flip: false };
    return () => (sim.sleigh = null);
  },
});

/** Paints the scene into a canvas for as long as it is attached; see stage.js. */
export const { attach: attachWinter } = stage;
