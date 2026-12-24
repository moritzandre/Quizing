/* ====================================================================
   SPACE SCENE — a travelling moon base behind every screen
   --------------------------------------------------------------------
   Framework-free. The engine is scene/stage.js; this is the show it plays.
   basePainter.js paints the still parts: night for the dark theme, day for
   the light one. This file moves everything that moves (stars, traffic, a
   rover, the crew, the rocket) and reacts to the game's cues.

   The quiz is a journey: `warp` (a round opens) makes the whole base jump to
   the next world of planets.js. Before the first round everybody waits on
   Earth, and flies here together (rocketFlight.js). What flies around lives
   here, so it carries on from one screen to the next.
   ==================================================================== */

import { DEPARTURE, LAUNCH } from "../../lib/launch.js";
import { createParticles } from "../scene/particles.js";
import { TAU, between, box, clamp, makeCanvas, oneOf, pick, seeded, smooth } from "../scene/pixelTools.js";
import { createStage, wantsStill } from "../scene/stage.js";
import { ROVER_WHEELS } from "./art.js";
import { MARGIN, paintLand, paintScenery, paintWorld, startSky } from "./basePainter.js";
import { drawPlanet, worldAt } from "./planets.js";
import { createFlight } from "./rocketFlight.js";
import { drawBeam, drawDish, drawFlag, drawPower, drawSaucer, drawSprite, sprites } from "./spaceLife.js";

/** How far each layer moves with the camera, in art pixels. */
const DEPTH = { sky: 2, planet: 5, clouds: 7, traffic: 8, ridge: 4, hills: 7, front: 12 };
/** Per star layer (far, middle, near): drift in art pixels per second, camera depth. */
const STARS = [
  { drift: 1.1, depth: 2.5 },
  { drift: 2.6, depth: 4 },
  { drift: 5.5, depth: 6.5 },
];
const STAR_COLORS = ["#ffffff", "#cfd8ff", "#ffe9c8", "#ffc8ec"];
/** Travelling to the next world (seconds): the skies change at `swap`. */
const WARP = { swap: 0.8, arrive: 2.3 };

const particles = createParticles(["#ff6b9d", "#ffd75e", "#5dff9b", "#6fe9ff", "#c77dff", "#ffffff"]);

let scenery = null;
let clouds = []; // pictures of clouds, for the day
let away = false; // at the launch site on Earth, or on the way from there
let next = null; // the first world's sky, while it is painted in the meantime
const flight = createFlight(particles);

/** Everything in motion. Times are seconds on the show's own clock. */
const sim = {
  t: 0,
  stop: 0, // which world we are at
  warp: null,
  boost: 0, // a short dash sideways between two questions
  cam: { x: 0, y: 0, push: 0 },
  lift: 0, // how high the camera still is above the base when it comes down from space
  landed: -99, // when we have come home
  aim: { x: 0, y: 0 }, // where the pointer is, −1 … 1
  stars: [],
  puffs: [], // clouds
  streaks: [], // the lines of light while travelling
  waves: [],
  darkUntil: 0, // a power cut after a miss
  cheerUntil: 0,
  partyUntil: 0, // fireworks while someone is celebrated
  traffic: [],
  nextTraffic: 1,
  nextWhale: 70,
  meteors: [],
  nextMeteor: 2,
  rocket: { mode: "ready", x: 0, y: 0, lean: 0, v: 0, since: 0 },
  nextLaunch: 24,
  rover: { x: 0, dir: 1, wait: 0, turn: 0 },
  crew: [],
  peek: { up: 0, until: 0, next: 9 },
  ufo: null,
  nextUfo: 16,
  cow: { here: true, lift: 0 },
};

/* ---- set-up ---- */

/** A cloud: a few puffs on a flat base, its underside in the sky's colour. */
function paintCloud(random, w, h, [white, tint]) {
  const c = makeCanvas(w, h);
  const ctx = c.getContext("2d");
  const n = Math.max(3, Math.round(w / h / 0.55));
  const puffs = Array.from({ length: n }, (_, i) => {
    const f = (i + 0.5) / n;
    const r = h * (0.3 + 0.62 * Math.sin(f * Math.PI) * (0.75 + random() * 0.35));
    return { x: h * 0.4 + f * (w - h * 0.8), y: h - 1, r };
  });
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const inside = puffs.some((p) => Math.hypot(x - p.x, y - p.y) < p.r);
      if (inside) box(ctx, x, y, 1, 1, pick([white, white, tint], (y / h) ** 1.4, x, y));
    }
  return c;
}

/** What depends on the world's colours but not on the size of the screen. */
function dress() {
  const { night, u, world } = scenery;
  if (night) return;
  const random = seeded(31);
  clouds = [
    [74, 15],
    [52, 12],
    [96, 19],
    [38, 9],
  ].map(([w, h]) => paintCloud(random, Math.round((w * u) / 270), Math.round((h * u) / 270), world.day.clouds));
}

function populate({ W, H, u, ground }) {
  const n = Math.round(clamp((W * H) / 270, 160, 700));
  sim.stars = Array.from({ length: n }, (_, i) => ({
    x: Math.random() * (W + 20) - 10,
    y: Math.random() ** 1.15 * H * 0.88,
    z: i % 7 === 0 ? 2 : i % 3 === 0 ? 1 : 0,
    big: i % 21 === 0,
    phase: Math.random() * TAU,
    speed: between(0.4, 1.9),
    color: oneOf(STAR_COLORS),
  }));
  sim.puffs = Array.from({ length: 9 }, (_, i) => ({
    x: ((i + Math.random()) / 9) * (W + 100) - 50,
    y: H * between(0.05, 0.66),
    z: i % 3,
    shape: i % 4,
  }));
  const wide = W > u * 1.25;
  const L = (f) => MARGIN + f * u;
  const R = (f) => MARGIN + W - f * u;
  sim.rover = {
    x: wide ? L(0.95) : L(0.5),
    dir: 1,
    wait: 1,
    turn: 0,
    from: wide ? L(0.66) : L(0.1),
    to: wide ? R(0.62) : R(0.2),
  };
  const member = (from, to) => ({
    x: between(from, to),
    from,
    to,
    dir: 1,
    mode: "stand",
    since: 0,
    until: between(0.5, 2),
    y: 0,
  });
  sim.crew = wide ? [member(L(0.78), L(1)), member(R(0.32), R(0.2))] : [member(L(0.42), L(0.62))];
  sim.cow = { ...sim.cow, x: wide ? L(1.12) : L(0.56) };
  sim.peek.x = wide ? L(0.62) : L(0.5);
  sim.peek.y = ground[Math.round(sim.peek.x)] + u * 0.05;
}

/* ---- events ---- */

/** Jump to the world of a round (0-based). */
function travel(stop) {
  if (sim.warp && sim.warp.to === stop) return;
  const { W, H, night } = scenery;
  const fresh = worldAt(stop) !== worldAt(sim.stop);
  sim.warp = { t: 0, to: stop, job: fresh ? startSky(W, H, worldAt(stop), night) : null, swapped: !fresh };
  sim.streaks = Array.from({ length: Math.round(clamp((W * H) / 900, 70, 170)) }, () => ({
    a: Math.random() * TAU,
    d: Math.random() * Math.hypot(W, H) * 0.6,
    v: between(0.6, 1.5),
    color: oneOf(night ? ["#ffffff", "#a8c4ff", "#ff9fe0", "#8df1ff"] : ["#ffffff", "#ffffff", "#ffd6f2", "#c9f0ff"]),
  }));
}

/** Arrive: exchange everything that belongs to the old world. `sky` = the new one's (see startSky). */
function arrive(stop, sky) {
  const { W, H, u, night } = scenery;
  const world = worldAt(stop);
  sky.work();
  sim.stop = stop;
  Object.assign(scenery, paintLand(W, H, night, world), { hole: undefined, planet: null, moon: null, world });
  Object.assign(scenery, paintWorld(world, u, night), { sky: sky.canvas });
  dress();
}

/** Everybody is on Earth, at the launch site. In the meantime the base goes to the first world: the flight ends there. */
function leave() {
  const { W, H, night, world } = scenery;
  away = true;
  flight.wait();
  next = world === worldAt(0) ? null : startSky(W, H, worldAt(0), night);
  Object.assign(sim, { stop: 0, warp: null, traffic: [], ufo: null, nextUfo: Infinity, darkUntil: 0, partyUntil: 0 });
  sim.cow.here = false; // it has been seen on a meadow down there
  sim.rocket.mode = "land";
}

/** The base is behind the screens again; `flown` = the rocket has just touched down. */
function comeHome(flown) {
  if (next) arrive(0, next);
  next = null;
  away = false;
  flight.wait();
  Object.assign(sim, { lift: 0, landed: sim.t, nextLaunch: sim.t + between(38, 62) });
  Object.assign(sim.rocket, { mode: "ready", x: 0, y: 0, lean: 0, since: 0 });
  if (flown) sim.cheerUntil = sim.t + 1.6;
  Object.assign(sim.cow, { here: !flown, lift: 0 });
  sim.nextUfo = sim.t + (flown ? 2.6 : between(12, 24)); // somebody still has the cow
}

/** The quiz is somewhere: at the launch site, or at the world of a round (0-based). */
function go(n, opens) {
  if (n === DEPARTURE) {
    if (away && !flight.flying) return;
    stage.dissolve();
    return leave();
  }
  if (away) {
    if (n === 0 && flight.time > LAUNCH - 0.8) return; // it is almost there, and lands by itself
    stage.dissolve();
    comeHome(false);
  }
  const here = n === (sim.warp ? sim.warp.to : sim.stop);
  // whoever has just landed needn't travel to the world they are at
  if (!here || (opens && sim.t - sim.landed > 9)) travel(n);
}

function launch() {
  const r = sim.rocket;
  if (r.mode === "ready") Object.assign(r, { mode: "count", since: 0 });
}

/** The game speaks, the base answers. */
function react(kind, detail) {
  const t = sim.t;
  if (kind === "warp" || kind === "here") go(detail?.n ?? sim.stop + 1, kind === "warp");
  else if (kind === "crew") flight.setCrew(detail);
  else if (kind === "launch") {
    if (away) flight.start();
  } else if (kind === "advance") {
    sim.boost = 1;
    sim.cam.push = -1.5;
  } else if (kind === "buzz" || kind === "first") sim.waves.push({ born: t });
  else if (kind === "reveal") {
    sim.cheerUntil = t + 1.8;
    sim.peek.next = t;
  } else if (kind === "correct") sim.cheerUntil = t + 2.6;
  else if (kind === "wrong" || kind === "timeup") sim.darkUntil = t + 1.9;
  else if (kind === "fanfare") {
    sim.cheerUntil = t + 4;
    launch();
  } else if (kind === "win") {
    sim.partyUntil = t + 10;
    sim.cheerUntil = t + 10;
    launch();
    for (let i = 0; i < 3; i++) sim.traffic.push(newcomer("escort", i));
  }
}

/* ---- motion ---- */

function moveCamera(dt) {
  const { cam, aim, t } = sim;
  // always a slow sway, plus a glance towards the pointer
  const x = 0.42 * Math.sin(t * 0.16) + 0.14 * Math.sin(t * 0.37) - 0.44 * aim.x;
  const y = 0.4 * Math.sin(t * 0.13 + 1) - 0.5 * aim.y;
  const follow = 1 - Math.exp(-2.4 * dt);
  cam.push *= Math.exp(-3.4 * dt);
  cam.x = clamp(cam.x + (x + cam.push - cam.x) * follow, -1.2, 1.2);
  cam.y = clamp(cam.y + (y - cam.y) * follow, -1, 1);
}

function moveStars(dt) {
  const { W, H } = scenery;
  const rush = 1 + sim.boost * 60;
  for (const s of sim.stars) {
    s.x -= STARS[s.z].drift * rush * dt;
    if (s.x < -10) {
      s.x += W + 20;
      s.y = Math.random() ** 1.15 * H * 0.88;
    }
  }
  for (const p of sim.puffs) {
    p.x -= (1.6 + p.z * 1.7) * (1 + sim.boost * 26) * dt;
    if (p.x < -140) {
      p.x = W + between(5, 60);
      p.y = H * between(0.05, 0.66);
    }
  }
}

function moveWarp(dt) {
  const w = sim.warp;
  if (!w) return;
  w.t += dt;
  if (!w.swapped) {
    w.job.work(performance.now() + 5); // the next sky, a few rows per frame
    if (w.t >= WARP.swap) {
      arrive(w.to, w.job);
      w.swapped = true;
    }
  }
  const { W, H } = scenery;
  const speed = Math.hypot(W, H) * 1.5 * smooth(0, 0.6, w.t);
  const reach = Math.hypot(W, H) * 0.6;
  for (const s of sim.streaks) {
    s.d += s.v * speed * dt * (0.25 + s.d / reach);
    if (s.d > reach) {
      s.d = between(4, 40);
      s.a = Math.random() * TAU;
    }
  }
  if (w.t > WARP.arrive) sim.warp = null;
}

/** Somebody crosses the sky. `kind` defaults to whoever is due. */
function newcomer(kind, i = 0) {
  const { W, H } = scenery;
  const dir = Math.random() < 0.5 ? 1 : -1;
  const from = (w) => (dir > 0 ? -w : W + w);
  if (kind === "escort") return { kind, dir: 1, x: -40 - i * 34, y: H * (0.16 + (i % 2) * 0.07), v: 62, sway: i };
  if (kind === "whale") return { kind, dir, x: from(50), y: H * between(0.14, 0.34), v: 9, sway: 0 };
  const pickOne = kind || oneOf(["shuttle", "shuttle", "satellite", "station", "probe"]);
  const speed = { shuttle: 22, satellite: 8, station: 5, probe: 34 }[pickOne];
  return {
    kind: pickOne,
    dir,
    x: from(70),
    y: H * between(0.07, pickOne === "station" ? 0.3 : 0.5),
    v: speed * between(0.8, 1.25),
    sway: Math.random() * TAU,
  };
}

function moveTraffic(dt) {
  const { W, H, night } = scenery;
  const t = sim.t;
  if (t > sim.nextTraffic) {
    if (sim.traffic.length < 3) sim.traffic.push(newcomer());
    sim.nextTraffic = t + between(5, 11);
  }
  if (t > sim.nextWhale) {
    sim.traffic.push(newcomer("whale"));
    sim.nextWhale = t + between(110, 170);
  }
  sim.traffic = sim.traffic.filter((s) => {
    s.x += s.dir * s.v * (1 + sim.boost * 3) * dt;
    if (s.kind === "whale" && Math.random() < dt * 9)
      particles.add({
        x: s.x - s.dir * between(0, 20),
        y: s.y + between(-6, 8),
        vx: 0,
        vy: 2,
        life: between(0.8, 1.8),
        color: oneOf(["#8df1ff", "#c77dff", "#ffffff"]),
        twinkle: true,
      });
    return s.x > -110 && s.x < W + 110;
  });
  if (t > sim.nextMeteor) {
    const large = Math.random() < 0.12;
    sim.meteors.push({
      x: between(0.05, 1.05) * W,
      y: between(-0.02, 0.36) * H,
      age: 0,
      life: large ? 1.5 : between(0.45, 0.8),
      v: large ? 0.75 : between(1, 1.6),
      large,
    });
    sim.nextMeteor = t + (night ? between(1.6, 4.5) : between(7, 14));
  }
  sim.meteors = sim.meteors.filter((m) => (m.age += dt) < m.life);
  if (t < sim.partyUntil) particles.celebrate(t, scenery);
}

const smoke = (x, y, vx, vy, more) =>
  particles.add({
    x,
    y,
    vx,
    vy,
    life: between(1.1, 2.4),
    drag: 1.4,
    g: -3,
    size: 2,
    grow: between(2, 5),
    alpha: scenery.P.smokeAlpha,
    color: scenery.P.smoke,
    ...more,
  });

/** The rocket: waiting, counting down, climbing, gone, and coming back tail first. */
function moveRocket(dt) {
  const { pad, H, u } = scenery;
  const r = sim.rocket;
  const x = pad.x - MARGIN; // particles live on the screen, the pad on its wider layer
  r.since += dt;
  if (r.mode === "ready") {
    if (sim.t > sim.nextLaunch) launch();
  } else if (r.mode === "count") {
    if (Math.random() < dt * 40) smoke(x + between(-3, 3), pad.y, between(-26, 26), between(-3, 1));
    if (r.since > 1.1) Object.assign(r, { mode: "up", since: 0, v: 0 });
  } else if (r.mode === "up") {
    r.v += (16 + r.since * 46) * dt;
    r.y -= r.v * dt;
    if (r.since < 1.2 && Math.random() < dt * 60)
      smoke(x + between(-3, 3), pad.y, between(-46, 46), between(-4, 1), { size: 3 });
    if (Math.random() < dt * 50)
      smoke(x + between(-2, 2), pad.y + r.y + 6, between(-3, 3), 14, { life: between(0.6, 1.4) });
    if (pad.y + r.y < -u * 0.1) {
      Object.assign(r, { mode: "gone", since: 0 });
      sim.nextLaunch = sim.t + between(38, 62);
    }
  } else if (r.mode === "gone") {
    if (r.since > 8) Object.assign(r, { mode: "down", since: 0, v: 0 });
  } else if (r.mode === "down") {
    const f = clamp(r.since / 4.2, 0, 1);
    r.y = -(pad.y + H * 0.12) * (1 - f) ** 2.2;
    if (f > 0.55 && Math.random() < dt * 44) smoke(x + between(-3, 3), pad.y, between(-34, 34), between(-3, 1));
    if (f === 1) Object.assign(r, { mode: "ready", y: 0 });
  } else if (r.mode === "land") {
    // coming from Earth, with everybody in it
    Object.assign(r, flight.lander);
    if (r.close && Math.random() < dt * 60)
      smoke(x + between(-3, 3), pad.y, between(-46, 46), between(-4, 1), { size: 3 });
  }
}

const groundAt = (x) => scenery.ground[clamp(Math.round(x), 0, scenery.ground.length - 1)];

function moveGroundCrew(dt) {
  const { u } = scenery;
  const t = sim.t;
  const rover = sim.rover;
  if (rover.wait > 0) rover.wait -= dt;
  else {
    const v = 11 * rover.dir;
    rover.x += v * dt;
    rover.turn += dt * 5;
    if (Math.random() < dt * 14)
      particles.add({
        x: rover.x - MARGIN - rover.dir * 12,
        y: groundAt(rover.x) + u * 0.045,
        vx: -rover.dir * between(3, 9),
        vy: between(-9, -2),
        g: 14,
        life: between(0.4, 0.9),
        color: scenery.P.crest,
      });
    if ((rover.x - (rover.dir > 0 ? rover.to : rover.from)) * rover.dir > 0) {
      rover.dir *= -1;
      rover.wait = between(1.5, 5);
    }
  }
  const cheering = t < sim.cheerUntil;
  for (const c of sim.crew) {
    c.since += dt;
    if (c.mode === "hop") {
      const f = c.since / c.until;
      c.y = -Math.sin(Math.min(1, f) * Math.PI) * u * c.high;
      if (c.travels) c.x = clamp(c.x + c.dir * 9 * dt, c.from, c.to);
    } else if (c.mode === "walk") c.x += c.dir * 6.5 * dt;
    if (c.since < c.until && !(cheering && c.mode !== "hop")) continue;
    c.y = 0;
    const next = cheering ? "hop" : oneOf(["stand", "walk", "walk", "hop"]);
    if (c.x >= c.to - 1) c.dir = -1;
    else if (c.x <= c.from + 1) c.dir = 1;
    Object.assign(c, {
      mode: next,
      since: 0,
      until: next === "hop" ? between(0.9, 1.5) : between(1.2, 3.2), // there is little gravity up here
      high: cheering ? 0.075 : 0.05,
      travels: !cheering,
    });
  }
  const p = sim.peek;
  if (t > p.next) {
    p.until = t + between(1.6, 2.8);
    p.next = t + between(12, 24);
  }
  p.up += ((t < p.until ? 1 : 0) - p.up) * (1 - Math.exp(-7 * dt));
}

/** The UFO visits every now and then: it takes the cow along, or brings it back. */
function moveUfo(dt) {
  const { W, H, u } = scenery;
  const cow = sim.cow;
  if (!sim.ufo && sim.t > sim.nextUfo) {
    const side = Math.random() < 0.5 ? -40 : W + 40;
    sim.ufo = { t: 0, side, taking: cow.here, x: side, y: H * 0.2, beam: 0 };
  }
  const f = sim.ufo;
  if (!f) return;
  f.t += dt;
  const over = { x: cow.x - MARGIN + 7, y: groundAt(cow.x) - u * 0.33 };
  const come = 1 - (1 - clamp(f.t / 2.6, 0, 1)) ** 3;
  f.x = f.side + (over.x - f.side) * come + Math.sin(f.t * 2.3) * 3;
  f.y = H * 0.12 + (over.y - H * 0.12) * come + Math.sin(f.t * 3.1) * 1.6;
  const at = f.t - 3;
  f.beam = smooth(0, 0.4, at) * (1 - smooth(3.5, 3.9, at));
  if (at > 0.5 && at < 3.5) {
    const g = smooth(0.6, 3.3, at);
    cow.lift = f.taking ? g : 1 - g;
    cow.here = true;
  }
  if (at >= 3.5) {
    cow.lift = 0;
    cow.here = !f.taking;
  }
  if (at > 4.2) {
    const away = (at - 4.2) ** 2.4;
    f.x += away * W * 0.5 * (f.side < 0 ? 1 : -1);
    f.y -= away * H * 0.32;
    if (at > 5.8) {
      sim.ufo = null;
      sim.nextUfo = sim.t + between(24, 42);
    }
  }
}

function step(_, dt) {
  sim.t += dt;
  sim.boost *= Math.exp(-3.1 * dt);
  sim.waves = sim.waves.filter((w) => sim.t - w.born < 1.5);
  if (away) {
    flight.step(scenery, dt);
    if (next && (flight.arriving || next.work(performance.now() + 4))) {
      arrive(0, next);
      next = null;
    }
    if (flight.arriving) sim.lift = flight.lift;
    if (flight.landed) comeHome(true);
  }
  if (!away || flight.arriving) {
    moveCamera(dt);
    moveStars(dt);
    moveWarp(dt);
    moveTraffic(dt);
    moveRocket(dt);
    moveGroundCrew(dt);
    moveUfo(dt);
  }
  particles.step(dt, scenery);
}

/* ---- drawing the sky ---- */

function drawStars(ctx, snap) {
  const { W, H } = scenery;
  const travelling = sim.warp ? smooth(0, 0.35, sim.warp.t) * (1 - smooth(1.1, 2, sim.warp.t)) : 0;
  const long = sim.boost * 26;
  const reach = Math.hypot(W, H) * 0.95;
  for (const s of sim.stars) {
    let a = 0.4 + 0.6 * Math.abs(Math.sin(sim.t * s.speed + s.phase));
    const depth = STARS[s.z].depth;
    let x = s.x + sim.cam.x * depth;
    let y = s.y + (sim.cam.y * 0.4 + sim.lift * 0.04) * depth;
    // a buzz sends a ring outwards that sweeps the stars along
    for (const w of sim.waves) {
      const dx = x - W / 2;
      const dy = y - H * 0.88;
      const d = Math.hypot(dx, dy) || 1;
      const hit = 1 - Math.abs(d - (sim.t - w.born) * reach) / (reach * 0.07);
      if (hit <= 0) continue;
      a = 1;
      x += (dx / d) * hit * 7;
      y += (dy / d) * hit * 7;
    }
    ctx.globalAlpha = a * (1 - travelling);
    ctx.fillStyle = s.color;
    ctx.fillRect(snap(x), snap(y), 1 + (long * (s.z + 1)) / 3, 1);
    if (s.big && a > 0.62 && long < 2) {
      ctx.globalAlpha = (a - 0.62) * 1.9 * (1 - travelling);
      ctx.fillRect(snap(x) - 2, snap(y), 5, 1);
      ctx.fillRect(snap(x), snap(y) - 2, 1, 5);
    }
  }
  ctx.globalAlpha = 1;
}

/** Lines of light rushing past, from a point in the middle of the sky. */
function drawStreaks(ctx, snap) {
  const w = sim.warp;
  const { W, H } = scenery;
  const strength = smooth(0.05, 0.4, w.t) * (1 - smooth(1, 1.7, w.t));
  if (strength <= 0) return;
  const cx = W / 2;
  const cy = H * 0.42;
  for (const s of sim.streaks) {
    const long = (3 + s.d * 0.2 * s.v) * strength;
    const dx = Math.cos(s.a);
    const dy = Math.sin(s.a);
    ctx.fillStyle = s.color;
    ctx.globalAlpha = strength * clamp(s.d / 60, 0.15, 1);
    const n = Math.ceil(long / 1.5);
    for (let i = 0; i < n; i++) ctx.fillRect(snap(cx + dx * (s.d - i * 1.5)), snap(cy + dy * (s.d - i * 1.5)), 1.5, 1);
  }
  ctx.globalAlpha = 1;
}

/** The planet, with its moon going around it; and both flying past while we travel. */
function drawWorld(ctx, snap) {
  const { W, H, home, planet, moon, hole } = scenery;
  const far = { x: W / 2, y: H * 0.42 };
  let zoom = 1;
  let out = 1;
  const w = sim.warp;
  if (w && w.job) {
    if (!w.swapped) {
      const f = smooth(0.1, WARP.swap, w.t) ** 2;
      zoom = 1 + f * 2.5;
      out = 1 + f * 4;
    } else {
      const f = 1 - (1 - clamp((w.t - WARP.swap) / (WARP.arrive - WARP.swap), 0, 1)) ** 3;
      zoom = 0.05 + 0.95 * f;
      out = f;
    }
  }
  const x = far.x + (home.x - far.x) * out + sim.cam.x * DEPTH.planet;
  const y = far.y + (home.y - far.y) * out + sim.cam.y * DEPTH.planet * 0.5 + sim.lift * 0.1;
  if (hole) return drawHole(ctx, x, y, zoom);
  planet.turn(sim.t * 0.022);
  moon.turn(sim.t * 0.01);
  const a = sim.t * 0.1 + 2.4;
  const around = planet.r * 2.6;
  const mx = x + Math.cos(a) * around * zoom;
  const my = y + (Math.sin(a) * around * 0.3 + Math.cos(a) * around * 0.24) * zoom;
  const behind = Math.sin(a) < 0;
  const small = zoom * (1 + Math.sin(a) * 0.16);
  if (behind) drawPlanet(ctx, moon, snap(mx), snap(my), small);
  drawPlanet(ctx, planet, zoom === 1 ? snap(x) : x, zoom === 1 ? snap(y) : y, zoom);
  if (!behind) drawPlanet(ctx, moon, snap(mx), snap(my), small);
}

let holeArt = null;
/** A black hole: light swirling around nothing. */
function drawHole(ctx, cx, cy, zoom) {
  const { hole, r, night } = scenery;
  if (!hole) return;
  const reach = Math.round(r * 3.6);
  const size = reach * 2 + 1;
  if (holeArt?.reach !== reach) {
    const canvas = makeCanvas(size, size);
    const own = canvas.getContext("2d");
    const spots = [];
    for (let y = -reach; y <= reach; y++)
      for (let x = -reach; x <= reach; x++) {
        const d = Math.hypot(x, y) / r;
        // the disc leans a little; its far side is bent up and over the hole
        const along = x * 0.97 - y * 0.24;
        const across = (x * 0.24 + y * 0.97) / 0.2;
        const flat = Math.hypot(along, across) / r;
        const front = flat > 1.25 && flat < 3.4 && (across > 0 || d > 1.02);
        const halo = d > 1.02 && d < 1.75;
        if (!front && !halo && d > 1.02) continue;
        spots.push({
          at: (y + reach) * size + x + reach,
          void: d <= 1.02 && !(flat > 1.25 && flat < 3.4 && across > 0),
          turn: front ? Math.atan2(across, along) / TAU : Math.atan2(y, x) / TAU,
          d: front ? flat : 1.2 + (d - 1) * 2.4,
          side: 1 - 0.42 * (x / reach), // the side that comes towards us is brighter
          x,
          y,
        });
      }
    holeArt = { reach, canvas, own, spots, img: own.createImageData(size, size) };
  }
  const { canvas, own, img, spots } = holeArt;
  const buf = new Uint32Array(img.data.buffer);
  const tones = night
    ? [0x00000000, 0xff2a1a5a, 0xff2f3fa8, 0xff2f6fe8, 0xff4fa8ff, 0xffa0e0ff, 0xffffffff]
    : [0x00000000, 0x90d8a8d0, 0xb0a0a0e8, 0xd090b0ff, 0xf0a0d0ff, 0xffd0f0ff, 0xffffffff];
  for (const s of spots) {
    if (s.void) {
      buf[s.at] = night ? 0xff0a0305 : 0xff5a3048;
      continue;
    }
    const speed = 0.34 / s.d ** 1.3;
    const swirl =
      Math.sin((s.turn - sim.t * speed) * TAU * 3 + s.d * 5) * 0.5 +
      Math.sin((s.turn - sim.t * speed * 1.7) * TAU * 7 - s.d * 9) * 0.5;
    const glow = (1.35 - Math.abs(s.d - 1.5) * 0.56 + swirl * 0.3) * s.side;
    const level = clamp(Math.floor(glow * 4.6 + (((s.x * 7 + s.y * 13) & 3) / 4 - 0.4)), 0, 6);
    buf[s.at] = tones[level];
  }
  own.putImageData(img, 0, 0);
  ctx.drawImage(canvas, cx - (reach + 0.5) * zoom, cy - (reach + 0.5) * zoom, size * zoom, size * zoom);
}

function drawPuffs(ctx, snap, near) {
  for (const p of sim.puffs) {
    if ((p.z === 2) !== near) continue;
    const picture = clouds[p.shape];
    if (!picture) continue;
    ctx.globalAlpha = 0.5 + p.z * 0.2;
    const y = p.y + sim.cam.y * 2 + sim.lift * (0.1 + p.z * 0.1);
    ctx.drawImage(picture, snap(p.x + sim.cam.x * (3 + p.z * 3)), snap(y));
  }
  ctx.globalAlpha = 1;
}

function drawMeteors(ctx, snap) {
  const u = scenery.u;
  for (const m of sim.meteors) {
    const f = m.age / m.life;
    const go = m.age * u * m.v;
    const n = m.large ? 46 : 20;
    const fades = Math.min(1, f * 6) * (1 - f);
    for (let i = 0; i < n; i++) {
      ctx.globalAlpha = Math.max(0, (1 - i / n) * fades * 1.6);
      ctx.fillStyle = i < 3 ? "#ffffff" : m.large ? (i < 14 ? "#ffd75e" : "#ff8a5a") : "#bcd0ff";
      const size = m.large && i < 10 ? 2 : 1;
      ctx.fillRect(snap(m.x - go + i * 1.4), snap(m.y + go * 0.42 - i * 0.6), size, size);
    }
  }
  ctx.globalAlpha = 1;
}

function drawTraffic(ctx, snap) {
  const t = sim.t;
  const { night } = scenery;
  const art = sprites();
  for (const s of sim.traffic) {
    const x = snap(s.x + sim.cam.x * DEPTH.traffic);
    const y = snap(s.y + Math.sin(t * 0.9 + s.sway) * 2 + sim.cam.y * 3 + sim.lift * 0.2);
    if (s.kind === "whale") {
      ctx.globalAlpha = night ? 0.92 : 0.75;
      drawSprite(ctx, art.whale[Math.floor(t * 1.7) % 2], x, snap(y + Math.sin(t * 0.8) * 4), s.dir);
    } else if (s.kind === "station") {
      ctx.globalAlpha = night ? 0.8 : 0.6;
      drawSprite(ctx, art.station, x, y);
      if (t % 1.6 < 0.2) box(ctx, x - 1, y - 13, 2, 2, "#ff5468");
    } else if (s.kind === "satellite") {
      drawSprite(ctx, art.satellite, x, y, s.dir);
      if (t % 1.2 < 0.15) box(ctx, x, y - 6, 1, 1, "#ffffff");
    } else if (s.kind === "probe") {
      for (let i = 0; i < 9; i++) {
        ctx.globalAlpha = 0.5 * (1 - i / 9);
        ctx.fillStyle = "#6fe9ff";
        ctx.fillRect(x - s.dir * (2 + i * 1.5), y, 1.5, 1);
      }
      ctx.globalAlpha = 1;
      box(ctx, x - 1, y - 1, 3, 3, "#cdd4f4");
      box(ctx, x, y, 1, 1, t % 0.5 < 0.25 ? "#ff5468" : "#565e92");
    } else {
      const flame = 5 + Math.sin(t * 31 + s.sway) * 2;
      ctx.fillStyle = "#6fe9ff";
      ctx.fillRect(s.dir > 0 ? x - 17 - flame : x + 17, y + 1, flame, 2);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(s.dir > 0 ? x - 17 - flame / 2 : x + 17, y + 1, flame / 2, 2);
      drawSprite(ctx, art.shuttle, x, y, s.dir);
      if (t % 1 < 0.12) box(ctx, x - s.dir * 9, y - 6, 1, 1, "#ff5468");
    }
    ctx.globalAlpha = 1;
  }
}

/* ---- drawing the base ---- */

function drawRocket(ctx, snap) {
  const { rocket, pad } = scenery;
  const r = sim.rocket;
  if (r.mode === "gone") return;
  const burning =
    r.mode === "up" ||
    (r.mode === "land" && r.burns) ||
    (r.mode === "down" && r.since > 1) ||
    (r.mode === "count" && r.since > 0.5);
  const shake = r.mode === "count" ? Math.sin(sim.t * 70) * 0.5 : 0;
  ctx.save();
  ctx.translate(snap(pad.x + r.x + shake), snap(pad.y + r.y));
  if (r.lean) ctx.rotate(r.lean);
  if (burning) {
    const long = (r.mode === "count" ? 5 : 15) * (0.8 + 0.3 * Math.sin(sim.t * 47)) * scenery.k;
    for (let i = 0; i < long; i++) {
      const w = (1 - i / long) * 7 * scenery.k;
      ctx.fillStyle = i < long * 0.3 ? "#ffffff" : i < long * 0.62 ? "#ffd75e" : "#ff8a3d";
      ctx.fillRect(snap(-w / 2 + Math.sin(sim.t * 60 + i) * 0.4), i, snap(w) || 1, 1);
    }
  }
  ctx.drawImage(rocket, snap(-(rocket.width - 1) / 2), 1 - rocket.height);
  ctx.restore();
}

function drawGroundCrew(ctx, snap) {
  const { u, flag, P } = scenery;
  const art = sprites();
  const t = sim.t;
  if (flag) drawFlag(ctx, flag, t);
  // the one in the crater
  const p = sim.peek;
  if (p.up > 0.05) {
    const h = Math.round(p.up * art.peeker.height);
    ctx.drawImage(art.peeker, 0, 0, art.peeker.width, h, Math.round(p.x - 5), Math.round(p.y - h), art.peeker.width, h);
  }
  for (const c of sim.crew) {
    const y = groundAt(c.x) + u * 0.024;
    const pose = c.mode === "hop" ? "jump" : c.mode === "walk" ? (Math.floor(t * 4) % 2 ? "step1" : "step2") : "stand";
    ctx.globalAlpha = 0.25;
    box(ctx, c.x - 4, y, 9, 1, P.hollow[0]);
    ctx.globalAlpha = 1;
    drawSprite(ctx, art.crew[pose], snap(c.x), snap(y - 6 + c.y), c.dir);
  }
  const cow = sim.cow;
  if (cow.here && !(sim.ufo && cow.lift >= 1)) {
    const ground = groundAt(cow.x) + u * 0.035;
    const up = cow.lift * (sim.ufo ? ground - sim.ufo.y - 4 : 0);
    ctx.save();
    ctx.translate(snap(cow.x + 7), snap(ground - 5 - up));
    if (cow.lift > 0) ctx.rotate(Math.sin(t * 3) * 0.35 * Math.min(1, cow.lift * 5));
    else if (t % 7 < 0.5) ctx.translate(0, -Math.abs(Math.sin(t * 12)));
    ctx.drawImage(art.cow, -7, -5);
    ctx.restore();
  }
  const r = sim.rover;
  const base = groundAt(r.x) + u * 0.052;
  const bump = r.wait > 0 ? 0 : Math.abs(Math.sin(r.turn * 2.1)) * 0.8;
  ctx.save();
  ctx.translate(snap(r.x), snap(base - 14));
  if (r.dir < 0) ctx.scale(-1, 1);
  if (scenery.night) {
    ctx.fillStyle = "#ffe9a8"; // headlights
    for (let i = 0; i < 26; i++) {
      ctx.globalAlpha = 0.3 * (1 - i / 26);
      ctx.fillRect(13 + i, 6 - i * 0.12, 1, 3 + i * 0.3);
    }
    ctx.globalAlpha = 1;
  }
  ctx.drawImage(art.rover, -13, snap(-bump));
  for (const [wx, wy] of ROVER_WHEELS) ctx.drawImage(art.wheels[Math.floor(r.turn * 2) % 2], wx - 15, wy - 2);
  ctx.restore();
}

function drawUfo(ctx, snap) {
  const f = sim.ufo;
  if (!f) return;
  const t = sim.t;
  const x = snap(f.x + sim.cam.x * DEPTH.front);
  const y = snap(f.y);
  drawBeam(ctx, x, y, groundAt(sim.cow.x) + scenery.u * 0.04, f.beam, t, snap);
  drawSaucer(ctx, x, y, t);
}

/** Searchlights while someone is cheered. */
function drawBeams(ctx) {
  const left = sim.cheerUntil - sim.t;
  if (left <= 0) return;
  const strength = Math.min(1, left * 1.6) * (scenery.night ? 0.17 : 0.3);
  const { H, domes } = scenery;
  const lamps = [
    { x: domes[domes.length - 1].x, y: domes[domes.length - 1].y - domes[domes.length - 1].r, c: "#8df1ff", s: 1 },
    { x: scenery.beacons[0].x, y: scenery.beacons[0].y, c: "#ffd7f4", s: -1 },
  ];
  for (const l of lamps) {
    const a = -Math.PI / 2 + Math.sin(sim.t * 1.7 * l.s + l.x) * 0.55;
    ctx.globalAlpha = strength;
    ctx.fillStyle = l.c;
    ctx.beginPath();
    ctx.moveTo(l.x, l.y);
    ctx.lineTo(l.x + Math.cos(a - 0.07) * H * 1.2, l.y + Math.sin(a - 0.07) * H * 1.2);
    ctx.lineTo(l.x + Math.cos(a + 0.07) * H * 1.2, l.y + Math.sin(a + 0.07) * H * 1.2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** The ring of light a buzz sends out. */
function drawWaves(ctx, snap) {
  const { W, H, night } = scenery;
  const reach = Math.hypot(W, H) * 0.95;
  for (const w of sim.waves) {
    const age = sim.t - w.born;
    const r = age * reach;
    ctx.fillStyle = night ? "#8df1ff" : "#ffffff";
    for (const [dr, alpha] of [
      [0, 0.75],
      [-3, 0.4],
      [-7, 0.2],
    ]) {
      if (r + dr < 4) continue;
      ctx.globalAlpha = alpha * (1 - age / 1.5);
      const n = Math.round((r + dr) * 2.2);
      for (let i = 0; i <= n; i++) {
        const a = Math.PI + (i / n) * Math.PI;
        const x = W / 2 + Math.cos(a) * (r + dr);
        const y = H * 0.88 + Math.sin(a) * (r + dr);
        if (x > -2 && x < W + 2 && y > -2) ctx.fillRect(snap(x), snap(y), 1.5, 1.5);
      }
    }
  }
  ctx.globalAlpha = 1;
}

/** The base under its sky, with everything on it. */
function drawBase(ctx, snap) {
  const { W, H, night } = scenery;
  const { cam, lift, t } = sim;
  /** `sinks` = how much of the way down to the base this layer still has to come up. */
  const layer = (picture, depth, sinks) =>
    ctx.drawImage(picture, snap(cam.x * depth) - MARGIN, snap(cam.y * depth * 0.22 + lift * sinks));

  ctx.drawImage(scenery.sky, snap(cam.x * DEPTH.sky) - MARGIN, snap(cam.y * DEPTH.sky * 0.22) - 2);
  if (night) drawStars(ctx, snap);
  drawWorld(ctx, snap);
  if (!night) drawPuffs(ctx, snap, false);
  if (sim.warp) drawStreaks(ctx, snap);
  drawMeteors(ctx, snap);
  drawTraffic(ctx, snap);
  if (!night) drawPuffs(ctx, snap, true);
  const flash = sim.warp?.job ? 1 - Math.abs(sim.warp.t - WARP.swap) / 0.3 : 0;
  if (flash > 0) {
    ctx.globalAlpha = flash * 0.9;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 1;
  }
  layer(scenery.ridge, DEPTH.ridge, 0.55);
  layer(scenery.hills, DEPTH.hills, 0.75);

  const out = sim.darkUntil - t;
  ctx.save();
  ctx.translate(snap(cam.x * DEPTH.front) - MARGIN, snap(cam.y * DEPTH.front * 0.22 + lift));
  drawBeams(ctx);
  drawRocket(ctx, snap);
  ctx.drawImage(scenery.front, 0, 0);
  drawPower(ctx, scenery, { t, out, party: t < sim.partyUntil || t < sim.cheerUntil });
  drawDish(ctx, scenery, t, sim.waves.length > 0 || t % 2 < 1, snap);
  drawGroundCrew(ctx, snap);
  ctx.restore();
  drawUfo(ctx, snap);

  if (out > 0) {
    // the emergency light turns while the power is out: a glow that rises from the ground
    const glow = ctx.createLinearGradient(0, H * 0.35, 0, H * 0.9);
    glow.addColorStop(0, "rgba(255, 47, 79, 0)");
    glow.addColorStop(1, "rgba(255, 47, 79, 0.34)");
    ctx.globalAlpha = Math.max(0, Math.sin(t * 9)) * Math.min(1, out);
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 1;
  }
  if (flash > 0) {
    ctx.globalAlpha = flash * 0.4;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 1;
  }
}

function draw(ctx, _, { snap, veil }) {
  const fx = () => particles.draw(ctx, snap);
  if (away) flight.draw(ctx, scenery, snap, { fx, home: () => drawBase(ctx, snap) });
  else {
    drawBase(ctx, snap);
    fx();
    drawWaves(ctx, snap);
  }
  veil();
}

/* ---- the show ---- */

const stage = createStage({
  paint(W, H, night) {
    if (sim.warp) {
      // the size or the theme changed on the way: be there already
      sim.stop = sim.warp.to;
      sim.warp = null;
    }
    scenery = paintScenery(W, H, night, sim.stop);
    next = null;
    dress();
    return scenery;
  },
  populate,
  step,
  draw,
  react,
  settle(kind, detail) {
    if (kind === "crew") {
      flight.setCrew(detail);
      return away;
    }
    if (kind !== "warp" && kind !== "here") return false;
    const n = detail?.n ?? sim.stop;
    const leaves = n === DEPARTURE;
    const stop = leaves ? 0 : n;
    if (away === leaves && sim.stop === stop) return false;
    flight.wait();
    away = leaves;
    sim.stop = stop;
    return true;
  },
  // everybody waits at the launch site; or a ship passes by, and the crew poses for the photo
  pose() {
    if (away) return flight.pose(scenery);
    const before = sim.traffic;
    sim.traffic = [{ kind: "shuttle", dir: 1, x: scenery.W * 0.34, y: scenery.H * 0.2, v: 0, sway: 0 }];
    sim.cam = { x: 0, y: 0, push: 0 };
    return () => (sim.traffic = before);
  },
});

const onPointer = (e) => {
  if (e.pointerType === "touch") return; // a thumb is not a glance
  sim.aim.x = (e.clientX / window.innerWidth) * 2 - 1;
  sim.aim.y = (e.clientY / window.innerHeight) * 2 - 1;
};
let watchers = 0;

/** Paints the scene into a canvas for as long as it is attached; see stage.js. */
export function attachSpace(canvas) {
  const detach = stage.attach(canvas);
  if (watchers++ === 0 && !wantsStill()) window.addEventListener("pointermove", onPointer, { passive: true });
  return () => {
    detach();
    if (--watchers === 0) window.removeEventListener("pointermove", onPointer);
  };
}
