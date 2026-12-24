/* ====================================================================
   ROCKET FLIGHT — how a quiz takes off in the standard edition
   --------------------------------------------------------------------
   Framework-free; spaceScene.js plays it, lib/launch.js says how long it
   takes. Before the first round everybody waits at a launch site on Earth:
   the players in space suits, next to a rocket with a porthole for each of
   them. When the countdown runs, they fly up into it on their jet packs.
   Then it goes up through the clouds, along the edge of the Earth while the
   sun rises, through a warp gate, faster than light, and down to the moon
   base that is behind all screens.

   Where everything is depends on nothing but the time since the start, so
   all screens show the same. Lengths are art pixels, times are seconds.
   ==================================================================== */

import { COUNT } from "../../lib/launch.js";
import { colorOf, faceOf } from "../pixelFace.js";
import { createCrew, dice, lazily, settleDown } from "../scene/journey.js";
import { TAU, between, box, clamp, oneOf, rasterise, smooth } from "../scene/pixelTools.js";
import { drawBank, drawStars } from "../scene/sky.js";
import { MARGIN } from "./basePainter.js";
import {
  createPortal,
  paintBank,
  paintClouds,
  paintGate,
  paintMoon,
  paintPort,
  paintSunrise,
  paintTunnel,
  startOrbit,
} from "./journeyPainter.js";
import { drawPlanet, worldAt } from "./planets.js";
import {
  BOOSTER,
  NAME,
  NOZZLE,
  SPAN,
  SUIT,
  booster,
  drawFire,
  helmet,
  puff,
  rocket,
  rocketPlan,
  suit,
} from "./rocketArt.js";
import { drawBeam, drawDish, drawFlag, drawPower, drawSaucer, sprites } from "./spaceLife.js";

/* ---- the timetable ---- */

/** The engines start … */
const FIRE = 2.15;
/** … and lift it off the ground. */
const GO = COUNT;
/** In the middle of the clouds: that is where the picture changes. */
const UP = 4.8;
/** How long it takes a bank of clouds to go by, half of it. */
const THICK = 0.46;
/** The boosters are empty. */
const SPLIT = 5.5;
const SUNRISE = [5.1, 6.7];
/** The gate comes into view and stands still. */
const GATE = [6, 6.8];
/** Off into it. */
const DIVE = 6.9;
/** A flash, and we are faster than light … */
const IN = 7.35;
/** … until the next one: there is the base. */
const OUT = 8.7;
/** The camera has come down to the ground … */
const SETTLED = 10.5;
/** … and the rocket stands on its pad. */
const LAND = 11.3;

/** How long somebody flies from the ground into the rocket. */
const JUMP = 0.66;
/** The saucer that is after the cow: it comes, its beam is on, and it's gone. */
const THEFT = { comes: 0.15, beams: 1.05, leaves: 2.35 };
/** Later it overtakes us. */
const PASSES = [5.75, 6.75];

const FLAME = ["#ffffff", "#ffe27a", "#ff8a3d"];
const PLASMA = ["#ffffff", "#8df1ff", "#6a5bff"];

/** The smoke at the launch: every puff is born at some moment, rolls away from the pad and grows. */
const BILLOWS = Array.from({ length: 96 }, (_, i) => ({
  at: FIRE + 0.08 + (i / 96) ** 0.8 * 1.95,
  side: i % 2 ? 1 : -1,
  reach: 24 + dice(i, 1) * 128,
  up: dice(i, 2),
  size: 7 + dice(i, 3) * 12,
  front: i % 3 === 0,
}));
/** And the pillar that the rocket leaves behind. */
const PILLAR = Array.from({ length: 60 }, (_, i) => ({
  at: GO + 0.1 + (i / 60) * 1.95,
  off: dice(i, 4) - 0.5,
  size: 7 + dice(i, 5) * 7,
}));

/** Everything about the journey that depends on the size of the screen. */
function planTrip(home) {
  const { W, H, night } = home;
  const world = worldAt(0); // that is where the gate leads
  const pictures = lazily({
    port: () => paintPort(home),
    moon: () => paintMoon(home),
    clouds: () => paintClouds(home),
    bank: () => paintBank(home),
    orbit: () => startOrbit(home),
    sun: () => paintSunrise(home),
    gate: () => {
      const gate = paintGate(home);
      return { ...gate, portal: createPortal(gate, world) };
    },
    tunnel: () => paintTunnel(home, world),
    signs: () => ["#ff7ad9", "#6fe9ff", "#5dff9b"].map((color) => rasterise(NAME, { X: color })),
    // everything that is drawn for the first time during the flight
    smoke: () => {
      const all = [0, 1, 2].flatMap((heat) => Array.from({ length: 11 }, (_, i) => [i * 2 + 2, heat]));
      return {
        work(until = Infinity) {
          while (all.length) {
            puff(...all.pop(), night);
            if (performance.now() > until) break;
          }
          return !all.length;
        },
      };
    },
  });
  const specks = Array.from({ length: Math.round(clamp((W * H) / 900, 70, 170)) }, (_, i) => ({
    x: Math.floor(dice(i, 7) * W),
    y: dice(i, 8) * (H + 6),
    near: 0.25 + dice(i, 9) ** 2 * 0.95,
    phase: dice(i, 10) * TAU,
    color: ["#ffffff", "#cfd8ff", "#ffe9c8"][i % 3],
  }));
  return { home, W, H, wide: W > H, night, pictures, specks };
}

/** A light on top of everything: 1 = nothing else to be seen. */
function drawFlash(ctx, { W, H }, strength) {
  if (strength <= 0) return;
  ctx.globalAlpha = Math.min(1, strength);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = 1;
}

const drawPuff = (ctx, x, y, r, heat, night, snap) => {
  if (r < 1.5) return;
  const picture = puff(clamp(Math.round(r / 2) * 2, 2, 22), heat, night);
  ctx.drawImage(picture, snap(x) - (picture.width - 1) / 2, snap(y) - (picture.height - 1) / 2);
};

/** So much fire there still is in a puff of this age. */
const heatOf = (age) => (age < 0.11 ? 2 : age < 0.36 ? 1 : 0);

/* ---- the show ---- */

/**
 * @param {ReturnType<import("../scene/particles.js").createParticles>} fx The scene's sparks and smoke.
 */
export function createFlight(fx) {
  const crew = createCrew(
    (color, emoji, i) => ({ color: colorOf(color), draw: faceOf(colorOf(color), emoji, { i }) }),
    rocketPlan,
  );
  let trip = null; // for the current size and theme
  let since = null; // when the countdown began (ms), null = everybody waits
  let clock = 0; // a clock of its own for everything that waits
  let last = 0; // the time of the frame before, to notice what has just happened

  const time = () => (since == null ? 0 : (performance.now() - since) / 1000);
  const get = (name) => trip.pictures.get(name);
  const tripFor = (home) => (trip?.home === home ? trip : (trip = planTrip(home)));

  /* -- where everything is -- */

  /** How high the rocket is above its pad. */
  const climbed = (t) => trip.H * 0.17 * Math.max(0, t - GO) ** 2.5;

  /** Where it travels: its foot when it is in the middle of the picture, and in front of the gate. */
  const heights = () => {
    const { H } = trip;
    const { high } = crew.plan;
    const { ry, deep } = get("gate");
    const gate = clamp(H * 0.965 - high - ry - deep - 6, H * 0.14, H * 0.36);
    return { cruise: H * 0.53 + high / 2, gate, low: gate + ry + deep + 6 + high };
  };

  /** The rocket on the screen: its foot, and how it leans. */
  const rocketAt = (t) => {
    const { W, H } = trip;
    const { cruise, gate, low } = heights();
    const { high } = crew.plan;
    if (t < UP) {
      const { pad } = get("port");
      const up = Math.min(climbed(t), Math.max(0, pad.y - cruise) * smooth(GO + 0.25, GO + 1.6, t));
      const over = clamp((t - GO - 0.5) / (UP - GO - 0.5), 0, 1);
      const lean = Math.sin(over * Math.PI) * 0.0005 * (W / 2 - pad.x);
      return { x: pad.x + (W / 2 - pad.x) * smooth(0, 1, over), y: pad.y - up, lean };
    }
    if (t < IN) {
      const calm = 1 - smooth(DIVE - 0.7, DIVE, t);
      const s = (t - UP) * 1.7;
      const y = cruise + (low - cruise) * smooth(GATE[0] - 0.15, DIVE - 0.1, t);
      return {
        x: W / 2 + Math.sin(s) * W * 0.016 * calm,
        y: y - (low - gate + 8) * clamp((t - DIVE) / (IN - DIVE), 0, 1) ** 2.2,
        lean: Math.cos(s) * 0.035 * calm,
      };
    }
    const below = H + high + 16;
    const leaves = clamp((t - OUT + 0.44) / 0.44, 0, 1) ** 2;
    return {
      x: W / 2 + Math.sin(t * 61) * 0.6,
      y: below + (cruise - below) * settleDown((t - IN) / 0.55) - (cruise + 30) * leaves + Math.sin(t * 53) * 0.6,
      lean: 0,
    };
  };

  /** How far the camera has moved away from the launch site: it follows the rocket. */
  const cameraAt = (t) => {
    const { pad } = get("port");
    const at = rocketAt(t);
    return { x: pad.x - at.x, y: Math.max(0, climbed(t) - (pad.y - at.y)) };
  };

  /** How strongly the engines burn (0 … 1). */
  const powerAt = (t) =>
    since == null ? 0 : 0.3 * smooth(FIRE, FIRE + 0.45, t) + 0.7 * smooth(GO - 0.3, GO + 0.12, t);

  /** When somebody takes off: one after the other. */
  const jumpAt = (i) => 0.25 + (i * 1.6) / Math.max(4, crew.list.length - 1);

  /** Where the crew stands: next to the rocket, or in front of it on a phone. */
  const placeOf = (i) => {
    const { wide, W, H } = trip;
    const n = crew.list.length;
    const { pad, base, meadow } = get("port");
    const [from, to] = wide ? [meadow + 18, pad.x - SPAN - 31] : [17, W - 17];
    const gap = clamp((to - from) / Math.max(1, n - 1), 8, wide ? 25 : 28);
    const back = gap < 21 && i % 2 === 1; // when it gets crowded, every other one steps back
    return {
      x: wide ? to - gap * i : W / 2 + gap * (i - (n - 1) / 2),
      y: (wide ? base + 4 : Math.min(H - 2, base + 13)) - (back ? 8 : 0),
      back,
    };
  };

  /* -- drawing: the crew and the rocket -- */

  /** Somebody in their space suit. x/y = the middle of the helmet, `size` = how much of the body there still is. */
  const drawSuit = (ctx, { color, draw }, x, y, pose, now, size = 1) => {
    const [hx, hy] = SUIT.head;
    ctx.drawImage(suit(color, pose), x - hx * size, y - hy * size, SUIT.w * size, SUIT.h * size);
    draw(ctx, x, y, now);
    ctx.drawImage(helmet(color), x - 10.5, y - 10.5);
  };

  /** What somebody does who has nothing to do. */
  const poseOf = (one) => {
    const f = clock / 1.7 + one.i * 0.37;
    if (dice(Math.floor(f), one.i + 3) > 0.2) return "stand";
    return Math.floor(clock * 5) % 2 ? "wave0" : "wave1";
  };

  /** Everybody who isn't in the rocket yet. */
  const drawCrew = (ctx, t, snap) => {
    const { pad, P } = get("port");
    const { seats } = crew.plan;
    const people = crew.list.map((one) => ({ one, place: placeOf(one.i) }));
    for (const { one, place } of [...people.filter((p) => p.place.back), ...people.filter((p) => !p.place.back)]) {
      const seat = seats[one.i];
      const f = since == null || !seat ? -1 : (t - jumpAt(one.i)) / JUMP;
      if (f >= 1) continue;
      const x0 = one.x ?? place.x;
      const head = place.y - SUIT.h + SUIT.head[1];
      if (f >= 0) {
        // up on the jet pack, and into the porthole: the body slips in after the head
        const e = smooth(0, 1, f);
        const [x1, y1] = [pad.x + seat.x + 0.5, pad.y + seat.y + 0.5];
        const over = Math.min(head, y1) - 13;
        const y = (1 - e) ** 2 * head + 2 * e * (1 - e) * (over * 2 - (head + y1) / 2) + e * e * y1;
        const x = x0 + (x1 - x0) * e;
        const size = 1 - 0.65 * smooth(0.72, 1, f);
        if (f < 0.85)
          for (const side of [-6, 6])
            drawFire(ctx, x + side, y + 13 * size, 4, 8 + 3 * Math.sin(t * 50 + side), PLASMA, t, snap);
        drawSuit(ctx, one.face, snap(x) + 0.5, snap(y) + 0.5, "fly", 1, size);
        continue;
      }
      const walks = Math.abs(x0 - place.x) > 0.5;
      const hop = !walks && one.hop > 0 ? Math.sin((1 - one.hop) * Math.PI) * 9 : 0;
      const pose = walks ? (Math.floor(clock * 9 + one.i) % 2 ? "step0" : "step1") : hop > 1 ? "hop" : poseOf(one);
      ctx.globalAlpha = 0.3;
      box(ctx, x0 - 8 + hop * 0.3, place.y - 1, 17 - hop * 0.6, 2, P.slab[3]); // the shadow
      ctx.globalAlpha = 1;
      const bob = walks ? Math.floor(clock * 9 + one.i) % 2 : 0;
      drawSuit(ctx, one.face, snap(x0) + 0.5, snap(head - hop - bob) + 0.5, pose, clock);
    }
  };

  /** The rocket with everybody who is already in it. `long` = its flame. */
  const drawRocket = (ctx, t, at, long, tones, snap) => {
    const { P, night } = get("port");
    const { list, plan } = crew;
    const { back, front } = rocket(plan, P, night);
    const side = booster(P, night);
    const boosted = t < SPLIT;
    ctx.save();
    ctx.translate(snap(at.x), snap(at.y));
    if (at.lean) ctx.rotate(at.lean);
    if (long > 0) {
      const flicker = 1 + 0.12 * Math.sin(t * 41) + 0.08 * Math.sin(t * 67);
      drawFire(ctx, 0.5, NOZZLE.y, NOZZLE.w, long * flicker, tones, t, snap);
      if (boosted)
        for (const x of [-BOOSTER.x, BOOSTER.x])
          drawFire(ctx, x + 0.5, BOOSTER.y - 2, NOZZLE.booster, long * 0.72 * flicker, tones, t + x, snap);
    }
    const [left, top] = [-(back.width - 1) / 2, -back.height];
    ctx.drawImage(back, left, top);
    for (const one of list) {
      const seat = plan.seats[one.i];
      const inside = since == null || !seat ? -1 : t - jumpAt(one.i) - JUMP;
      if (inside < 0) continue;
      one.face.draw(ctx, seat.x + 0.5, seat.y + 0.5, t);
      if (inside > 0.24) continue;
      ctx.globalAlpha = 1 - inside / 0.24; // the light goes on
      for (let dy = -7; dy <= 7; dy++) {
        const half = Math.round(Math.sqrt(52 - dy * dy));
        box(ctx, seat.x - half, seat.y + dy, half * 2 + 1, 1, "#fff6d2");
      }
      ctx.globalAlpha = 1;
    }
    ctx.drawImage(front, left, top);
    if (boosted) for (const x of [-BOOSTER.x, BOOSTER.x]) ctx.drawImage(side, x - 6, BOOSTER.y - side.height);
    const lamp = (since == null ? clock : t) % 1.3 < 0.18;
    box(ctx, -1, top, 3, 2, lamp ? "#ff5468" : "#7a2438");
    ctx.restore();
  };

  /* -- drawing: the launch site -- */

  /** The arms that hold it, until shortly before it takes off. */
  const drawArms = (ctx, t, { pad, frame, P }) => {
    const back = since == null ? 0 : smooth(FIRE - 0.35, FIRE + 0.4, t);
    for (const [up, reach] of [
      [84, 30],
      [51, 43],
    ]) {
      const long = Math.round((frame.x - pad.x - reach) * (1 - back * 0.8));
      const y = pad.y - up;
      box(ctx, frame.x - long, y, long, 1, P.metal[0]);
      box(ctx, frame.x - long, y + 1, long, 2, P.red[1]);
      box(ctx, frame.x - long, y + 3, long, 1, P.red[2]);
      box(ctx, frame.x - long, y - 2, 2, 7, P.metal[2]);
    }
  };

  /** The name over the hangar's gate. */
  const drawSign = (ctx, t, { sign, night }) => {
    if (!sign) return;
    const [pink, cyan, green] = get("signs");
    const flicker = dice(Math.floor(clock * 14), 3) > 0.94;
    const on = since == null ? !flicker : t > GO ? Math.floor(t * 8) % 2 === 0 : t % 1 < 0.62;
    if (!on) return;
    const picture = since == null ? (clock % 9 < 4.5 ? pink : cyan) : t > GO - 0.05 ? green : pink;
    ctx.globalAlpha = night ? 0.3 : 0.2;
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) ctx.drawImage(picture, sign.x + dx, sign.y + dy); // prettier-ignore
    ctx.globalAlpha = 1;
    ctx.drawImage(picture, sign.x, sign.y);
  };

  /** Lamps along the road, which lead to the rocket: faster and faster while it is counted down. */
  const drawLane = (ctx, t, { lane, pad }, from, to) => {
    const fast = since == null ? 0 : smooth(0, GO, t);
    for (const lamp of lane) {
      if (lamp.x < from || lamp.x > to) continue;
      const step = lamp.x < pad.x ? lamp.i : 400 - lamp.i;
      const on =
        since == null
          ? (step - Math.floor(clock * 3) + 4000) % 8 < 1
          : (step - Math.floor(t * (7 + fast * 9)) + 4000) % 5 < 1 + fast * 2;
      const color = since == null ? "#6fe9ff" : t < GO ? "#ffb04a" : "#5dff9b";
      box(ctx, lamp.x, lamp.y, 2, 1, on ? "#ffffff" : "#41486f");
      if (!on) continue;
      ctx.globalAlpha = 0.45;
      box(ctx, lamp.x - 1, lamp.y - 1, 4, 3, color);
      ctx.globalAlpha = 1;
    }
  };

  /** Light on the rocket, at night. */
  const drawFloods = (ctx, { floods, pad, night }) => {
    if (!night) return;
    ctx.fillStyle = "#dff4ff";
    for (const { x, y, dir } of floods)
      for (const [alpha, wide] of [
        [0.05, 1],
        [0.05, 0.6],
      ]) {
        const [tx, ty] = [pad.x + dir * 26, pad.y - 52];
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(tx, ty - 58 * wide);
        ctx.lineTo(tx, ty + 50 * wide);
        ctx.fill();
      }
    ctx.globalAlpha = 1;
  };

  /** The smoke that rolls over the pad (some of it in front of the rocket), and the pillar behind it. */
  const drawSmoke = (ctx, t, { pad, k, night }, front, snap) => {
    if (since == null || t < FIRE) return;
    if (!front)
      for (const p of PILLAR) {
        const age = t - p.at;
        if (age < 0) continue;
        const y = Math.min(pad.y, pad.y - climbed(p.at) + 24);
        drawPuff(ctx, pad.x + p.off * (8 + age * 26), y + age * 4, 5 + p.size * (1 - Math.exp(-2.4 * age)), heatOf(age), night, snap); // prettier-ignore
      }
    for (const p of BILLOWS) {
      const age = t - p.at;
      if (p.front !== front || age < 0 || age > 2.3) continue;
      const strong = p.at < GO - 0.1 ? 0.45 : 1; // it only warms up
      const go = 1 - Math.exp(-2.1 * age);
      const x = pad.x + p.side * (7 + p.reach * k * strong * go);
      const y = pad.y + 4 - p.up * 30 * go * strong - age * age * 5;
      const r = (3 + p.size * strong * (1 - Math.exp(-2.8 * age))) * (1 - smooth(1.5, 2.3, age));
      drawPuff(ctx, x, y, r, heatOf(age), night, snap);
    }
  };

  /** The saucer that takes the cow along; or only the cow, while nothing has happened yet. */
  const drawTheft = (ctx, t, { cow }, snap) => {
    if (!cow) return;
    const { H, W } = trip;
    const { cow: picture } = sprites();
    const s = since == null ? -1 : t;
    const over = { x: cow.x, y: H * 0.66 };
    const come = settleDown((s - THEFT.comes) / (THEFT.beams - THEFT.comes));
    const off = Math.max(0, s - THEFT.leaves);
    const x = -30 + (over.x + 30) * come + Math.sin(s * 5) * 1.5 + off * off * W * 0.7;
    const y = H * 0.3 + (over.y - H * 0.3) * come + Math.sin(s * 6.1) * 1.2 - off ** 1.6 * H * 1.3;
    const up = smooth(THEFT.beams + 0.25, THEFT.leaves, s);
    const foot = cow.y - 5;
    if (s > THEFT.comes && up < 1) {
      const strength = smooth(THEFT.beams - 0.1, THEFT.beams + 0.15, s);
      drawBeam(ctx, snap(x), snap(y), cow.y, strength, s, snap);
    }
    if (up < 1) {
      ctx.save();
      ctx.translate(snap(cow.x + (x - cow.x) * up), snap(foot + (y + 6 - foot) * up));
      if (up > 0) ctx.rotate(Math.sin(s * 5) * 0.4 * Math.min(1, up * 5));
      else if (clock % 6 < 0.5) ctx.translate(0, -Math.abs(Math.sin(clock * 12)));
      ctx.drawImage(picture, -7, -5);
      ctx.restore();
    }
    if (s > THEFT.comes && x < W + 40 && y > -20) drawSaucer(ctx, snap(x), snap(y), s);
  };

  const drawPort = (ctx, t, snap) => {
    const { W, night, home } = trip;
    const port = get("port");
    const { pad } = port;
    const camera = cameraAt(t);
    const [x, y] = [snap(camera.x), snap(camera.y)];
    const power = powerAt(t);
    const high = snap(camera.y * 0.12);
    if (high > 0) box(ctx, 0, 0, W, high + 1, port.P.sky[0]);
    const skyX = -snap(Math.min(38, 2 + x * 0.06));
    ctx.drawImage(port.sky, skyX, high);
    if (night) {
      ctx.save();
      ctx.translate(skyX, high);
      drawStars(ctx, port.stars, clock);
      ctx.restore();
    }
    // that is where we are going: somebody has left the light on
    const moon = get("moon");
    const [mx, my] = [snap(W * 0.93 - x * 0.09), snap(trip.H * 0.21 + camera.y * 0.15)];
    ctx.globalAlpha = night ? 1 : 0.85;
    drawPlanet(ctx, moon, mx, my);
    ctx.globalAlpha = 1;
    if (clock % 1.6 < 0.8) box(ctx, mx + moon.r * 0.25, my + moon.r * 0.3, 1, 1, night ? "#ffe27a" : "#ff8a3d");

    ctx.save();
    ctx.translate(-snap(x * 0.3), snap(camera.y * 0.5));
    ctx.drawImage(port.far, 0, 0);
    drawPower(ctx, port.farLife, { t: clock });
    ctx.restore();

    ctx.save();
    ctx.translate(-x, y);
    // the ground trembles
    const quake = 1.5 * smooth(FIRE + 0.3, GO + 0.1, t) * (1 - smooth(GO + 0.7, GO + 1.6, t));
    if (since != null && quake > 0.1) {
      ctx.drawImage(port.near, 0, 0); // (so that nothing is missing at the edges)
      ctx.translate(snap(Math.sin(t * 83) * quake), snap(Math.sin(t * 97 + 1) * quake));
    }
    ctx.drawImage(port.near, 0, 0);
    drawPower(ctx, port, { t: clock, party: since != null });
    if (port.dish) drawDish(ctx, port, clock, clock % 2 < 1, snap);
    if (port.flag) drawFlag(ctx, port.flag, clock);
    drawSign(ctx, t, port);
    drawLane(ctx, t, port, x - 4, x + W + 4);
    drawArms(ctx, t, port);
    drawFloods(ctx, port);
    if (power > 0) {
      // the fire lights up everything around it
      const glow = get("sun");
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = power * (night ? 0.55 : 0.2) * (0.88 + 0.12 * Math.sin(t * 43));
      const r = (glow.width - 1) / 2;
      ctx.drawImage(glow, snap(pad.x - r), snap(pad.y - r * 0.9 - Math.min(climbed(t), home.u * 0.3)));
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
    }
    drawSmoke(ctx, t, port, false, snap);
    // the flame reaches down to the ground, but not into it
    const long = Math.min(64, 9 + climbed(t)) * power;
    drawRocket(ctx, t, { x: pad.x, y: pad.y - climbed(t), lean: rocketAt(t).lean }, long, FLAME, snap);
    drawSmoke(ctx, t, port, true, snap);
    drawTheft(ctx, t, port, snap);
    drawCrew(ctx, t, snap);
    ctx.restore();
  };

  /* -- drawing: the way there -- */

  /** Clouds that come from above, far away or right in front of us. */
  const drawWisps = (ctx, t, snap, front) => {
    const { W, H } = trip;
    const pictures = get("clouds")[front ? "near" : "far"];
    pictures.forEach((picture, i) => {
      const s = t - (front ? 4.05 : 3.8) - i * 0.27;
      const speed = front ? 1.5 : 0.7;
      const y = -picture.height + s * H * speed * (0.7 + s * 0.7);
      if (s < 0 || y > H) return;
      const x = W * (front ? [0.16, 0.88, 0.44] : [0.7, 0.28, 0.94])[i];
      ctx.drawImage(picture, snap(x - picture.width / 2), snap(y));
    });
  };

  /** Stars by night, a glitter by day: they show how fast we are. */
  const drawSpecks = (ctx, t, snap) => {
    const { H, specks, night } = trip;
    const rush = Math.max(0, t - DIVE + 0.1);
    const way = (t - UP) * 26 + rush * rush * H * 2.4;
    for (const s of specks) {
      const long = 1 + rush * s.near * 60;
      const y = ((s.y + way * s.near) % (H + 6)) - 3;
      ctx.globalAlpha = (night ? 0.45 : 0.3) + 0.5 * Math.abs(Math.sin(t * 1.4 + s.phase));
      ctx.fillStyle = night ? s.color : "#ffffff";
      ctx.fillRect(s.x, snap(y - long), 1, long);
    }
    ctx.globalAlpha = 1;
  };

  /** The boosters fall back, turning over. */
  const drawEmpties = (ctx, t, snap) => {
    const { P, night } = get("port");
    const s = t - SPLIT;
    if (s < 0 || s > 1.5) return;
    const from = rocketAt(SPLIT);
    const picture = booster(P, night);
    for (const side of [-1, 1]) {
      for (let i = 0; i < 6; i++) {
        const out = side * (30 + i * 4 * s + s * 24 * dice(i, side + 20));
        drawPuff(ctx, from.x + out, from.y - 12 - i * 10 + s * 44, (3 + i * 0.7) * (1 - s * 1.6), 0, night, snap);
      }
      ctx.save();
      ctx.translate(
        snap(from.x + side * (BOOSTER.x + 20 * s + 34 * s * s)),
        snap(from.y + BOOSTER.y - 32 + 8 * s + 130 * s * s),
      );
      ctx.rotate(side * (0.3 * s + 1.7 * s * s));
      ctx.drawImage(picture, -6.5, -picture.height / 2);
      ctx.restore();
    }
  };

  const drawOrbit = (ctx, t, snap) => {
    const { W, H, night, home } = trip;
    const { sky, earth, edge } = get("orbit");
    const sun = get("sun");
    const at = rocketAt(t);
    ctx.drawImage(sky, -MARGIN, 0);
    drawSpecks(ctx, t, snap);

    // the Earth stays behind, and the sun comes up over its edge
    const y = H * (0.46 + 0.26 * settleDown((t - UP) / 2.3) + 0.4 * smooth(DIVE - 0.1, IN, t) ** 2);
    const rise = smooth(...SUNRISE, t);
    const [sx, r] = [Math.round(W * 0.79), (sun.width - 1) / 2];
    const sy = y + edge(sx) + 9 - rise * home.u * 0.062;
    ctx.globalAlpha = 0.25 + 0.75 * rise;
    ctx.drawImage(sun, sx - r, snap(sy) - r);
    ctx.globalAlpha = 1;
    ctx.drawImage(earth, -MARGIN, snap(y));
    if (rise > 0.3) {
      ctx.fillStyle = "#ffffff";
      for (const [long, alpha] of [
        [r * 1.9, 0.16],
        [r * 1.1, 0.3],
        [r * 0.5, 0.5],
      ]) {
        ctx.globalAlpha = alpha * (rise - 0.3) * 1.4;
        ctx.fillRect(sx - long, snap(sy), long * 2 + 1, 1);
      }
      ctx.globalAlpha = 1;
    }

    // somebody has caught a cow
    const f = (t - PASSES[0]) / (PASSES[1] - PASSES[0]);
    if (f > 0 && f < 1) {
      const x = snap(-34 + (W + 68) * f);
      const uy = snap(H * (0.5 - 0.3 * f) + Math.sin(t * 7) * 2);
      drawBeam(ctx, x, uy, uy + 24, 1, t, snap);
      ctx.save();
      ctx.translate(x - 2, uy + 18);
      ctx.rotate(0.35 + Math.sin(t * 6) * 0.35);
      ctx.drawImage(sprites().cow, -7, -5);
      ctx.restore();
      drawSaucer(ctx, x, uy, t);
    }

    drawEmpties(ctx, t, snap);

    const opens = (t - GATE[0]) / (GATE[1] - GATE[0]);
    const long = (26 + 34 * smooth(DIVE - 0.15, DIVE + 0.1, t)) * (t < SPLIT ? 1.35 : 1);
    if (opens <= 0) return () => drawRocket(ctx, t, at, long, FLAME, snap);

    const gate = get("gate");
    const { gate: goal, low } = heights();
    const from = -gate.ry - gate.deep - 12;
    const gy = snap(from + (goal - from) * settleDown(opens));
    const [left, top] = [snap(W / 2) - gate.cx, gy - gate.cy];
    // the nose is in it: from there a wave runs outwards
    const enters = DIVE + (IN - DIVE) * (gate.ry / (low - goal + 8)) ** (1 / 2.2);
    const wave = t > enters ? t - enters : null;
    return () => {
      ctx.drawImage(gate.portal(t, 0.12 + 0.88 * smooth(0.1, 0.9, opens), wave), left + gate.cx - gate.rx, top + gate.cy - gate.ry); // prettier-ignore
      ctx.drawImage(gate.far, left, top);
      ctx.save();
      ctx.beginPath();
      if (t > DIVE)
        ctx.rect(0, gy, W, H); // whatever has passed the opening is somewhere else
      else ctx.rect(0, 0, W, H);
      ctx.clip();
      drawRocket(ctx, t, at, long, FLAME, snap);
      ctx.restore();
      ctx.drawImage(gate.near, left, top);
      gate.lamps.forEach((lamp, i) => {
        const on = opens < 1 ? i / gate.lamps.length < opens : Math.floor(t * 14 + i) % 3 > 0;
        if (!on) return;
        const [lx, ly] = [left + gate.cx + lamp.x, top + gate.cy + lamp.y];
        ctx.globalAlpha = night ? 0.4 : 0.3;
        box(ctx, lx - 3, ly - 3, 7, 7, "#6fe9ff");
        ctx.globalAlpha = 1;
        box(ctx, lx - 1, ly - 1, 3, 3, "#ffffff");
      });
    };
  };

  const drawTunnel = (ctx, t, snap) => {
    const { H } = trip;
    const { back, lines } = get("tunnel");
    ctx.drawImage(back, 0, 0);
    lines.forEach((picture, near) => {
      const y = snap(((t - IN) * H * (near ? 5.4 : 2.7)) % (2 * H));
      ctx.drawImage(picture, 0, y - 2 * H);
      ctx.drawImage(picture, 0, y);
    });
  };

  /* -- sparks and steam -- */

  const steam = (x, y, vx, vy, more) =>
    fx.add({ x, y, vx, vy, life: between(0.7, 1.5), drag: 1.5, g: -4, size: 2, grow: between(3, 7), alpha: 0.42, color: trip.night ? "#e4dcf8" : "#ffffff", ...more }); // prettier-ignore

  const makeSparks = (t, dt) => {
    const { W, H } = trip;
    const often = (perSecond) => Math.random() < dt * perSecond;
    if (since == null || t < GO + 0.6) {
      const { pad } = get("port");
      const side = Math.random() < 0.5 ? -1 : 1;
      if (since == null || t < GO) {
        // it breathes: cold vapour comes out of its tanks
        const busy = since == null ? (Math.sin(clock * 0.9) > 0.2 ? 16 : 3) : 34;
        if (often(busy)) steam(pad.x + side * between(31, 44), pad.y - between(4, 16), side * between(6, 26), between(-3, 3));
      }
      if (since != null)
        for (const one of crew.list) {
          const at = jumpAt(one.i);
          if (last >= at || t < at) continue;
          const place = placeOf(one.i);
          for (let i = 0; i < 9; i++) steam(place.x + between(-7, 7), place.y - 2, between(-30, 30), between(-8, 0), { life: between(0.4, 0.8) });
        }
      if (since != null && t > FIRE)
        for (let n = dt * 130 * powerAt(t); n > 0; n--)
          if (Math.random() < n)
            fx.add({ x: pad.x - cameraAt(t).x + between(-14, 14), y: pad.y + cameraAt(t).y + 2, vx: side * between(20, 170), vy: between(-90, 0), g: 190, drag: 0.6, life: between(0.3, 0.8), size: oneOf([1, 1, 2]), color: oneOf(["#fff6d2", "#ffd75e", "#ff8a3d"]) });
      return;
    }
    if (t < UP || t > OUT - 0.2) return;
    // what the engines leave behind
    const at = rocketAt(t);
    const fast = t > IN;
    for (let n = dt * (fast ? 150 : 70); n > 0; n--)
      if (Math.random() < n && at.y < H + 10)
        fx.add({ x: at.x + between(-8, 8), y: at.y + between(4, 24), vx: between(-16, 16), vy: H * between(0.3, 0.9) * (fast ? 2 : 1), life: between(0.3, 0.8), size: oneOf([1, 1, 2]), twinkle: true, color: oneOf(fast ? ["#ffffff", "#8df1ff", "#c77dff"] : ["#fff6d2", "#ffd75e", "#ff8a3d"]) });
    // splinters of light come along the walls
    if (fast && often(40))
      fx.add({ x: Math.random() < 0.5 ? between(0, W * 0.3) : between(W * 0.7, W), y: -2, vx: 0, vy: H * between(1.8, 3), life: 0.7, size: 2, color: oneOf(["#ffffff", "#8df1ff"]) });
  }; // prettier-ignore

  return {
    /** Who travels along (the cue `crew`). */
    setCrew: (list) => crew.set(list),
    /** Everybody waits (again). */
    wait() {
      since = null;
      last = 0;
    },
    /** The countdown begins. */
    start() {
      since = performance.now();
      last = 0;
    },
    get flying() {
      return since != null;
    },
    /** Seconds since the countdown began. */
    get time() {
      return time();
    },
    /** We have come out of the tunnel, or will in a moment: from now on the base has to be alive. */
    get arriving() {
      return since != null && time() > OUT - 0.3;
    },
    /** The rocket stands on its pad, and nothing but the base is left to be seen. */
    get landed() {
      return since != null && time() > LAND + 0.3;
    },
    /** How far the camera still is above the base (art pixels). */
    get lift() {
      return trip.H * 0.85 * (1 - settleDown((time() - OUT) / (SETTLED - OUT)));
    },
    /** The rocket over the base: how far from its pad, how it leans, and whether it is about to touch down. */
    get lander() {
      const { W, home } = trip;
      const f = clamp((time() - OUT - 0.1) / (LAND - OUT - 0.1), 0, 1);
      const { x, y } = home.pad;
      return {
        x: (W / 2 + MARGIN - x) * (1 - smooth(0, 0.78, f)),
        y: -(y + 34) * (1 - f) ** 1.9 - this.lift,
        lean: Math.sin(clamp(f / 0.8, 0, 1) * TAU) * 0.13,
        close: f > 0.7 && f < 1,
        burns: f < 1,
      };
    },

    step(scenery, dt) {
      tripFor(scenery);
      clock += dt;
      trip.pictures.work();
      const t = time();
      crew.gather(
        dt,
        placeOf,
        (i) => (trip.wide ? -20 - i * 6 : i % 2 ? -18 : trip.W + 18),
        trip.W * 0.18,
        since != null,
      );
      makeSparks(t, dt);
      last = t;
    },

    /**
     * Paint the whole picture.
     * @param {object} rest
     * @param {() => void} rest.fx Draws the sparks.
     * @param {() => void} rest.home Draws the base, as `lift` and `lander` say.
     */
    draw(ctx, scenery, snap, rest) {
      tripFor(scenery);
      const t = time();
      if (since == null || t < UP) {
        drawPort(ctx, t, snap);
        if (t > 3.7) drawWisps(ctx, t, snap, false);
        rest.fx();
        if (t > 3.7) drawWisps(ctx, t, snap, true);
      } else if (t < IN) {
        const front = drawOrbit(ctx, t, snap);
        rest.fx();
        front();
      } else if (t < OUT) {
        drawTunnel(ctx, t, snap);
        rest.fx();
        drawRocket(ctx, t, rocketAt(t), 62, PLASMA, snap);
      } else {
        rest.home();
        rest.fx();
      }
      if (since == null) return;
      if (t > UP - THICK && t < UP + THICK) drawBank(ctx, get("bank"), (t - UP) / THICK, trip.H, snap);
      for (const at of [IN, OUT]) drawFlash(ctx, trip, t < at ? 1 - (at - t) / 0.13 : 1 - settleDown((t - at) / 0.5));
    },

    /** Reduced motion: everybody is where they belong. */
    pose(scenery) {
      tripFor(scenery);
      crew.settle(placeOf);
    },
  };
}
