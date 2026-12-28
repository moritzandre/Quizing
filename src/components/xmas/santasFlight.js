/* ====================================================================
   SANTA'S FLIGHT — how a quiz takes off in the Christmas Edition
   --------------------------------------------------------------------
   Framework-free; winterScene.js plays it, lib/launch.js says how long it
   takes. Before the first round everybody waits at the North Pole: the
   players' avatars in the snow, Santa and his reindeer in front of the
   workshop. When the countdown runs, they hop into the sleigh. Then it
   goes up through the clouds, past the moon, down again over a small town
   (where parcels fall into the chimneys) and home to the village that is
   behind all screens. There Santa throws a present up into the air, and what
   comes down again is the first round (RoundGift.jsx).

   Where everything is depends on nothing but the time since the start, so
   all screens show the same. Lengths are art pixels, times are seconds.
   ==================================================================== */

import { COUNT, LAUNCH } from "../../lib/launch.js";
import { colorOf, faceOf } from "../pixelFace.js";
import { createCrew, dice, lazily, settleDown } from "../scene/journey.js";
import { TAU, between, box, clamp, oneOf, smooth } from "../scene/pixelTools.js";
import { drawBank, drawStars } from "../scene/sky.js";
import { paintBank, paintClouds, paintHeights, paintPole, paintTown } from "./journeyPainter.js";
import { drawAurora, drawVillage } from "./sceneryLife.js";
import {
  BEAR_SIZE,
  DEER,
  ELF,
  MARGIN,
  SACK_AT,
  SANTA,
  bear,
  elf,
  runningDeer,
  sack,
  santa,
  sleigh,
  sleighLights,
  sleighPlan,
  waitingDeer,
} from "./teamArt.js";

/* ---- the timetable ---- */

const GO = COUNT;
/** The hooves leave the ground. */
const LIFT = GO + 0.75;
/** In the middle of the clouds, on the way up and on the way down: that is where the picture changes. */
const UP = 4.9;
const DOWN = 7;
/** How long it takes a bank of clouds to go by, half of it. */
const THICK = 0.46;
/** The camera brakes … */
const SLOW = 9.85;
/** … and stands still above the village. */
const HOME = 11.35;
/** Santa flies on, … */
const LEAVE = 10.05;
/** … and throws the present. */
const THROW = 10.5;
const THROWN = 1.2;

/** The mountains and the second row of houses go by more slowly. */
const PACE = { far: 0.22, back: 0.55, sky: 0.1 };

/** From one reindeer to the next, and from the sleigh to the first one. */
const REIN = { deer: 41, first: 13 };

const PAPERS = ["#e23b3b", "#2fa35a", "#3b82f6", "#a855f7", "#f5f5f5"];
const BULBS = ["#ff5a5a", "#ffd34d", "#6cc8ff", "#4fe08a"];

/* ---- the size of things ---- */

/** How fast it goes over the town. */
const cruise = ({ W }) => clamp(W * 0.5, 155, 275);

/** Everything about the journey that depends on the size of the screen. */
function planTrip(home) {
  const { W, H, u } = home;
  const v = cruise(home);
  const ways = Math.ceil((v * (SLOW - DOWN) + (v * (HOME - SLOW)) / 2 + 24) / 20) * 20;
  const pictures = lazily({
    pole: () => paintPole(home),
    bank: () => paintBank(home),
    heights: () => paintHeights(home),
    clouds: () => paintClouds(home),
    town: () => paintTown(home, ways, PACE),
    // everything that is drawn for the first time during the flight
    sprites: () => {
      for (let i = 0; i < 10; i++) runningDeer(i % 2 === 0, i);
      for (let i = 0; i < 10; i++) runningDeer(i % 2 === 1, i);
      return santa("go", { blow: true });
    },
  });
  const wide = W > H;
  return { home, W, H, u, v, ways, wide, pictures, park: wide ? Math.round(W * 0.325) : 9 };
}

/** Where the camera is above the town, seen from the village: from `-ways` to 0. */
function townCamera({ v }, t) {
  const brakes = (v * (HOME - SLOW)) / 2;
  if (t < SLOW) return -brakes - v * (SLOW - t);
  return -brakes * clamp((HOME - t) / (HOME - SLOW), 0, 1) ** 2;
}

/** Somebody's boots. */
function drawBoots(ctx, x, y, step) {
  const lift = Math.round(Math.sin(step) * 1.4);
  for (const [side, up] of [
    [-5, Math.max(0, lift)],
    [1, Math.max(0, -lift)],
  ]) {
    box(ctx, x + side, y - 3 - up, 4, 3, "#3a2417");
    box(ctx, x + side, y - 3 - up, 4, 1, "#f1f5fb");
  }
}

/* ---- the show ---- */

/**
 * @param {ReturnType<import("../scene/particles.js").createParticles>} fx The scene's sparks and smoke.
 */
export function createFlight(fx) {
  const crew = createCrew((color, emoji, i) => faceOf(colorOf(color), emoji, { hats: "xmas", i }), sleighPlan);
  let trip = null; // for the current size and theme
  let since = null; // when the countdown began (ms), null = everybody waits
  let clock = 0; // a clock of its own for everything that waits
  let last = 0; // the time of the frame before, to notice what has just happened
  let gone = []; // parcels that are still to be thrown
  let dips = []; // somebody has jumped into the sleigh: when

  const time = () => (since == null ? 0 : (performance.now() - since) / 1000);
  const plan = () => crew.plan;
  const tripFor = (home) => (trip?.home === home ? trip : (trip = planTrip(home)));

  /** How many reindeer fit in front of the sleigh, and how long it all is. */
  const teamFor = ({ W, park }) => {
    const { long } = plan();
    const pull = clamp(Math.floor((W * 0.985 - park - long - REIN.first) / REIN.deer), 1, 4);
    return { long, pull, whole: long + REIN.first + pull * REIN.deer };
  };

  /* -- who is where -- */

  /** How far the sleigh has come at the pole, and how high, seconds after it has set off. */
  const ranSoFar = ({ W, H }, s) => ({
    way: W * 0.3 * Math.max(0, s) ** 2,
    climb: 1.35 * H * Math.max(0, s - (LIFT - GO)) ** 2,
  });

  /**
   * The sleigh on the screen: its rear end at the runners' lower edge, how steeply it flies, and how
   * fast the reindeer gallop (0 = they stand).
   */
  const sleighAt = (t) => {
    const { W, H, park } = trip;
    const { whole } = teamFor(trip);
    const base = trip.pictures.get("pole").base;
    const cruiseX = (W - whole) / 2 - W * 0.02;
    const s = t - GO;
    if (s < 0) return { x: park, y: base, pitch: 0, gait: 0 };
    const rise = smooth(LIFT, LIFT + 1.25, t);
    // above the clouds and over the town it swings along
    const sway = Math.sin((t - UP) * 1.5) * H * 0.022 * smooth(UP, UP + 1, t) * (1 - smooth(LEAVE - 0.6, LEAVE, t));
    const low = base + (H * 0.64 - base) * rise;
    const over = smooth(DOWN - 0.2, DOWN + 1.3, t) * H * 0.115; // over the roofs it is higher up
    let x = park + (cruiseX - park) * smooth(GO, GO + 1.7, t) + Math.sin(clamp(s / 1.1, 0, 1) * Math.PI) * W * 0.05;
    let y = low - over + sway;
    let pitch =
      0.27 * smooth(LIFT - 0.12, LIFT + 0.45, t) * (1 - smooth(UP - 0.1, UP + 0.75, t)) -
      0.16 * smooth(DOWN - 0.65, DOWN - 0.2, t) * (1 - smooth(DOWN + 0.2, DOWN + 0.9, t)) +
      Math.cos((t - UP) * 1.5) * 0.035 * smooth(UP, UP + 1, t);
    if (t > LEAVE) {
      const away = t - LEAVE;
      x += ((W + 14 - cruiseX) / 1.45 ** 2) * away * away;
      y -= H * 0.34 * (away / 1.45) ** 1.7;
      pitch += 0.24 * smooth(0, 0.8, away);
    }
    return { x, y, pitch, gait: smooth(0, 0.5, s) };
  };

  /** When somebody jumps into the sleigh, and how long that takes. */
  const JUMP = 0.52;
  const jumpAt = (i) => 0.35 + (i * 1.7) / Math.max(4, crew.list.length - 1);

  /** Where the crew stands: next to the sleigh, or in front of it on a phone. */
  const placeOf = (i) => {
    const { wide, W, H, park } = trip;
    const n = crew.list.length;
    const { base } = trip.pictures.get("pole");
    const [from, to] = wide ? [13, park - 20] : [12, W - 12];
    const room = to - from;
    const gap = clamp(room / Math.max(1, n - 1), 9, wide ? 18 : 20);
    const start = wide ? to - gap * (n - 1) : W / 2 - (gap * (n - 1)) / 2;
    const second = gap < 13 && i % 2 ? 6 : 0; // when it gets crowded, every other one steps back
    return { x: start + gap * i, y: (wide ? base + 4 : Math.min(H - 3, base + 12)) - second };
  };

  /* -- drawing: the team -- */

  /** One reindeer of a waiting team does something every now and then. */
  const stanceOf = (i, t) => {
    if (since != null) return t > GO - 0.45 ? "ready" : Math.floor(t * 5 + i) % 3 === 0 ? "lift" : i % 2 ? "stand" : "nod";
    const slot = Math.floor(clock / 2.6 + i * 0.43);
    const f = (clock / 2.6 + i * 0.43) % 1;
    const what = dice(slot, i);
    if (what < 0.22) return f < 0.12 || f > 0.8 ? "nod" : f < 0.72 ? "bow" : "nod";
    if (what < 0.5) return ["lift", "stamp", "lift", "stamp", "lift", "stand"][Math.floor(f * 6)];
    return f > 0.45 && f < 0.5 ? "blink" : "stand";
  }; // prettier-ignore

  const drawReins = (ctx, x0, y0, x1, y1) => {
    const n = Math.max(1, Math.round(Math.abs(x1 - x0)));
    ctx.fillStyle = "#c98a2f";
    for (let i = 0; i <= n; i++) {
      const f = i / n;
      ctx.fillRect(Math.round(x0 + (x1 - x0) * f), Math.round(y0 + (y1 - y0) * f + Math.sin(f * Math.PI) * 2.5), 1, 1);
    }
  };

  /** The sleigh with everybody who is already sitting in it, and the reindeer. */
  const drawTeam = (ctx, t, { x, y, pitch, gait }, snap) => {
    const { long, pull } = teamFor(trip);
    const { bench, seats, sack: load } = plan();
    const parts = sleigh(plan());
    const now = since == null ? clock : t;
    // it gives way under everybody who jumps in
    const dip = dips.reduce((sum, at) => sum + Math.max(0, Math.sin((now - at) * 17)) * 2.4 * Math.exp(-(now - at) * 6), 0);
    const bob = (i) => (gait ? Math.sin(t * 8.4 - i * 0.8) * 1.4 * gait : 0);
    ctx.save();
    ctx.translate(snap(x), snap(y + Math.min(3, dip)));
    if (pitch) ctx.rotate(-pitch);
    const own = snap(bob(0));
    const put = (picture, px, py) => ctx.drawImage(picture, Math.round(px), Math.round(py));
    ctx.translate(0, own);
    ctx.drawImage(parts.back, -MARGIN.left, -parts.ground);
    put(sack(), load.x - SACK_AT.x, load.y - SACK_AT.y + 10);
    // seated: the ones at the back first
    for (const back of [true, false])
      for (const one of crew.list) {
        const seat = seats[one.i];
        if (!seat || seat.back !== back || since == null || t < jumpAt(one.i) + JUMP) continue;
        const bounce = gait ? snap(Math.sin(t * 8.4 + one.i * 1.9) * 1.1) : 0;
        one.face(ctx, Math.round(seat.x) + 0.5, Math.round(seat.y) + 0.5 + bounce, now);
      }
    const waves = since == null ? Math.floor(clock / 6.5) % 2 === 0 && clock % 6.5 > 4.2 : t < GO - 0.6 && t > 0.3;
    const arm = t > GO - 0.35 && t < GO + 1.6 ? "go" : waves ? `wave${Math.floor(now * 4.5) % 2}` : "rest";
    const shut = (now * 0.41) % 1 < 0.035;
    const [sx, sy] = [bench.x - SANTA.seat[0], bench.y - SANTA.seat[1] + 5];
    put(santa(arm, { blow: gait > 0.4, shut }), sx, sy);
    ctx.drawImage(parts.front, -MARGIN.left, -parts.ground);
    sleighLights(plan()).forEach((l, i) => {
      const on = (i + Math.floor(now * (since == null ? 1.6 : 7))) % 3;
      box(ctx, l.x, l.y, 2, 2, on ? BULBS[i % 4] : "#5b1a22");
      if (on) box(ctx, l.x, l.y, 1, 1, "#ffffff");
    });
    ctx.translate(0, -own);

    let from = [sx + SANTA.hand[0], sy + SANTA.hand[1] + own];
    for (let i = 0; i < pull; i++) {
      const leader = i === pull - 1;
      const dx = long + REIN.first + i * REIN.deer - 4;
      const dy = snap(bob(i + 1)) - DEER.foot;
      const picture = gait ? runningDeer(leader, t * 15 + i * 2.7) : waitingDeer(leader, stanceOf(i, t));
      const tie = [dx + DEER.tie[0], dy + DEER.tie[1]];
      drawReins(ctx, ...from, ...tie);
      ctx.drawImage(picture, dx, dy);
      if (leader && trip.home.night) {
        // his nose lights the way
        ctx.globalAlpha = 0.15 + 0.06 * Math.sin(now * 5);
        const [nx, ny] = [dx + 42, dy + 17];
        for (const [w, h] of [[13, 5], [5, 13], [11, 9], [9, 11], [7, 7]]) box(ctx, nx - (w - 1) / 2, ny - (h - 1) / 2, w, h, "#ff4a3d");
        ctx.globalAlpha = 1;
      }
      from = [dx + DEER.tie[0] + 6, dy + DEER.tie[1] + 1];
    }
    ctx.restore();
  }; // prettier-ignore

  /** Everybody who isn't in the sleigh yet. */
  const drawCrew = (ctx, t, snap) => {
    const { x, y } = sleighAt(0);
    for (const one of crew.list) {
      const place = placeOf(one.i);
      const seat = plan().seats[one.i];
      const start = jumpAt(one.i);
      if (since != null && t >= start && seat) {
        const f = (t - start) / JUMP;
        if (f >= 1) continue;
        const [x0, y0] = [one.x ?? place.x, place.y - 10];
        const [x1, y1] = [x + seat.x, y + seat.y];
        const over = Math.min(y0, y1) - 24;
        // up, over the edge, and down into the seat
        const py = (1 - f) ** 2 * y0 + 2 * f * (1 - f) * (over * 2 - (y0 + y1) / 2) + f * f * y1;
        one.face(ctx, snap(x0 + (x1 - x0) * f) + 0.5, snap(py) + 0.5, 1);
        continue;
      }
      const at = one.x ?? place.x;
      const walks = Math.abs(at - place.x) > 0.5;
      const hop = walks ? Math.abs(Math.sin(clock * 11 + one.i)) * 5 : one.hop > 0 ? Math.sin((1 - one.hop) * Math.PI) * 9 : 0;
      box(ctx, at - 5, place.y - 1, 11, 2, trip.home.P.print); // its shadow
      drawBoots(ctx, Math.round(at), snap(place.y - hop), walks ? clock * 16 + one.i : 0);
      one.face(ctx, Math.round(at) + 0.5, snap(place.y - 10 - hop) + 0.5, clock);
    }
  }; // prettier-ignore

  /* -- drawing: the places -- */

  /** A picture that repeats sideways. */
  const drawLoop = (ctx, picture, x, y, W) => {
    const w = picture.width;
    for (let at = -(((x % w) + w) % w); at < W; at += w) ctx.drawImage(picture, at, y);
  };

  const drawPole = (ctx, t, snap) => {
    const { W, H, home } = trip;
    const pole = trip.pictures.get("pole");
    const team = sleighAt(t);
    const { way, climb } = ranSoFar(trip, t - GO);
    const x = snap(Math.max(0, way - (team.x - trip.park)));
    const y = snap(Math.max(0, climb - (pole.base - team.y)));
    const high = snap(y * 0.16);
    if (high > 0) box(ctx, 0, 0, W, high + 1, home.P.sky[0]);
    ctx.drawImage(pole.sky, -snap(Math.min(38, x * 0.05)), high);
    if (home.night) {
      ctx.save();
      ctx.translate(0, high);
      drawAurora(ctx, { W, H, moon: { x: -W, r: 1 } }, clock * 1.3 + 40, 2.1);
      drawStars(ctx, pole.stars, clock);
      ctx.restore();
    }
    ctx.drawImage(pole.far, -snap(x * PACE.far), snap(y * 0.45));
    if (y < H) {
      ctx.save();
      ctx.translate(-x, y);
      ctx.drawImage(pole.near, 0, 0);
      drawVillage(ctx, pole, { t: clock, snap, lean: 4, from: x - 20, to: x + W + 20 });
      const fast = since == null ? 0 : smooth(0, GO, t);
      for (const lamp of pole.lamps) {
        if (lamp.x < x - 4 || lamp.x > x + W + 4) continue;
        // while it counts down, the light runs ahead faster and faster
        const on = since == null ? (lamp.i + Math.floor(clock * 1.4)) % 4 === 0 : (lamp.i - Math.floor(t * (5 + fast * 9)) + 400) % 4 < 1 + fast * 2; // prettier-ignore
        const color = since == null ? BULBS[lamp.i % 4] : t < GO ? "#ff5a5a" : "#4fe08a";
        if (on) {
          ctx.globalAlpha = 0.25;
          box(ctx, lamp.x - 2, lamp.y - 1, 6, 5, color);
          ctx.globalAlpha = 1;
        }
        box(ctx, lamp.x, lamp.y, 2, 3, on ? color : "#41506f");
        if (on) box(ctx, lamp.x, lamp.y, 1, 1, "#ffffff");
      }
      drawOnlookers(ctx, t, pole, snap);
      ctx.restore();
    }
  };

  /** Who stays at the pole. */
  const drawOnlookers = (ctx, t, pole, snap) => {
    const { W, park, wide, H } = trip;
    if (wide) {
      const waving = since != null && t > GO - 0.5 && Math.floor(t * 5) % 2;
      const shut = (clock * 0.31) % 1 < 0.03;
      ctx.drawImage(bear(waving ? "wave" : shut ? "blink" : "sit"), W - BEAR_SIZE.w - 1, Math.round(H * 0.905) - BEAR_SIZE.h);
    }
    const pose =
      since == null
        ? clock % 9 > 6.6
          ? `wave${Math.floor(clock * 4) % 2}`
          : "wait"
        : t < GO - 0.9
          ? Math.floor(t * 4) % 2
            ? "ready"
            : "wave0"
          : t < GO - 0.05
            ? "ready"
            : "go";
    const x = wide ? park - 27 : W - 74;
    ctx.drawImage(elf(pose), x, snap(pole.base - 9 - ELF.h));
  }; // prettier-ignore

  const drawHeights = (ctx, t, snap) => {
    const { W, H, v } = trip;
    const { sky, moon, seas } = trip.pictures.get("heights");
    const s = t - UP;
    // the clouds sink down as the sleigh comes out of them, and rise when it dives in again
    const sink = (1 - settleDown(s / 1.1)) * 0.3 - smooth(DOWN - 0.75, DOWN + 0.15, t) * 0.62;
    ctx.drawImage(sky, 0, 0);
    if (trip.home.night) drawStars(ctx, trip.home.stars, clock);
    // it goes by behind the sleigh, from the first reindeer to the sack
    ctx.drawImage(moon, snap(W * (0.67 - s * 0.19) - moon.width / 2), snap(H * (0.43 + sink * 0.25) - moon.height / 2));
    for (const { picture, pace, y } of seas.slice(0, 2)) drawLoop(ctx, picture, snap(s * v * 1.5 * pace + 60), snap(H * (y + sink * (0.5 + pace))), W);
    return () => {
      const { picture, pace, y } = seas[2];
      drawLoop(ctx, picture, snap(s * v * 1.5 * pace), snap(H * (y + sink * 1.2)), W);
    };
  }; // prettier-ignore

  /** Over the town and home. `c` = the camera, 0 = home. */
  const drawTown = (ctx, t, snap, life) => {
    const { W, H, ways, home } = trip;
    const town = trip.pictures.get("town");
    const { back, stars, far, near, P } = home;
    const c = townCamera(trip, t);
    // it comes up from below, out of the clouds
    const y = snap((1 - settleDown((t - DOWN + 0.12) / 1.25)) * H * 0.62);
    const skyX = -snap(c * PACE.sky);
    const skyY = snap(y * 0.15);
    if (skyY > 0) box(ctx, 0, 0, W, skyY, P.sky[0]);
    ctx.drawImage(back, skyX, skyY);
    if (skyX > 0) ctx.drawImage(town.sky, skyX - town.skyWidth, skyY);
    if (home.night) {
      ctx.save();
      ctx.translate(skyX, skyY);
      drawAurora(ctx, home, life.t);
      drawStars(ctx, stars, life.t);
      ctx.restore();
    }
    const fx0 = -snap(c * PACE.far);
    ctx.drawImage(town.far, fx0 - town.farWidth, snap(y * 0.5));
    ctx.drawImage(far, fx0, snap(y * 0.5));
    if (c < -1) ctx.drawImage(town.back, -snap(c * PACE.back) - town.back.width, snap(y * 0.8));
    const nx = -snap(c);
    if (nx > 0) ctx.drawImage(town.near, nx - town.width, y);
    ctx.drawImage(near, nx, y);
    ctx.save();
    ctx.translate(nx - town.width, y);
    drawVillage(ctx, town, { ...life, from: ways + c - 20, to: ways + c + W + 20 });
    drawPuffs(ctx, t);
    ctx.restore();
    ctx.save();
    ctx.translate(nx, y);
    drawVillage(ctx, home, { ...life, to: W + c + 20 });
    ctx.restore();
  };

  /** Clouds that go by, near and far. */
  const drawWisps = (ctx, t, snap, front) => {
    const { W, H, v } = trip;
    const { near, far } = trip.pictures.get("clouds");
    const pictures = front ? near : far;
    pictures.forEach((picture, i) => {
      // on the way up they come from above, on the way down from below
      const s = t < 6 ? t - (4.15 + i * 0.24) : t - (DOWN - 0.35 + i * 0.27);
      const speed = front ? 1.5 : 0.75;
      const x = W * (front ? [0.72, 0.18, 0.9][i] : [0.5, 0.85, 0.2][i]) - s * v * speed * 0.8;
      const y = t < 6 ? H * (-0.2 + s * speed * 1.7) : H * (1.05 - s * speed * 1.35);
      if (s < 0 || y > H || y < -picture.height) return;
      ctx.drawImage(picture, snap(x - picture.width / 2), snap(y));
    });
  };

  /** In the middle of the clouds: they come from above on the way up, and from below on the way down. */
  const drawBanks = (ctx, t, snap) => {
    const up = t < (UP + DOWN) / 2;
    drawBank(ctx, trip.pictures.get("bank"), up ? (t - UP) / THICK : (DOWN - t) / THICK, trip.H, snap);
  };

  /* -- parcels -- */

  /** Which chimneys get one, and when it has to leave the sleigh for that. */
  const planParcels = () => {
    const { W, ways, v } = trip;
    const { chimneys } = trip.pictures.get("town");
    const fall = 0.78;
    const drop = sleighAt(8.6).x + 12;
    const sorted = [...chimneys].sort((a, b) => a.x - b.x);
    let next = -Infinity;
    return sorted.flatMap((c) => {
      // when this chimney is a little behind the sleigh, the parcel lands
      const lands = SLOW - (-((v * (HOME - SLOW)) / 2) - (c.x - ways - drop + W * 0.02)) / v;
      if (lands < DOWN + 1.05 || lands > SLOW + 0.3 || lands - next < 0.22) return [];
      next = lands;
      return [{ at: lands - fall, lands, x: c.x, y: c.y, paper: PAPERS[Math.round(c.x) % PAPERS.length] }];
    });
  };

  const drawParcels = (ctx, t, snap) => {
    const c = townCamera(trip, t);
    for (const p of gone) {
      const f = (t - p.at) / (p.lands - p.at);
      if (f < 0 || f > 1) continue;
      const team = sleighAt(p.at);
      const from = team.x + 14;
      const x = from + (p.x - trip.ways - c - from) * f;
      const y = team.y - 30 + (p.y - team.y + 30) * (0.25 * f + 0.75 * f * f);
      ctx.save();
      ctx.translate(snap(x), snap(y));
      ctx.rotate(f * 5);
      box(ctx, -4, -4, 8, 8, p.paper);
      box(ctx, -1, -4, 2, 8, "#ffe28a");
      box(ctx, -4, -1, 8, 2, "#ffe28a");
      box(ctx, -3, -6, 2, 2, "#ffe28a");
      box(ctx, 1, -6, 2, 2, "#ffe28a");
      ctx.restore();
    }
  };

  /** Where one has landed, it glitters out of the chimney (drawn along with the town). */
  const drawPuffs = (ctx, t) => {
    for (const p of gone) {
      const f = (t - p.lands) / 0.9;
      if (f < 0 || f > 1) continue;
      for (let i = 0; i < 12; i++) {
        const a = -Math.PI / 2 + (dice(i, p.x) - 0.5) * 1.9;
        const r = (10 + dice(p.x, i) * 20) * settleDown(f);
        if (f > 0.5 && Math.floor(f * 30 + i) % 2) continue;
        const px = p.x + Math.cos(a) * r;
        const py = p.y + Math.sin(a) * r + f * f * 12;
        box(ctx, px, py, i % 3 ? 1 : 2, i % 3 ? 1 : 2, i % 2 ? "#ffe28a" : BULBS[i % 4]);
      }
    }
  };

  /** The present that turns into the first round. */
  const drawThrown = (ctx, t, snap) => {
    const f = (t - THROW) / THROWN;
    if (f < 0 || f > 1) return;
    const { W, H, u } = trip;
    const from = sleighAt(THROW);
    const x = from.x + 18 + (W / 2 - from.x - 18) * smooth(0, 1, f);
    const y0 = from.y - 34;
    const y = y0 + (-u * 0.2 - y0) * (1.55 * f - 0.55 * f * f);
    const size = 7 + u * 0.13 * f ** 1.4; // it comes nearer
    ctx.save();
    ctx.translate(snap(x), snap(Math.min(y, H)));
    ctx.rotate(f * TAU * 1.25);
    const r = Math.round(size / 2);
    box(ctx, -r - 1, -r - 1, r * 2 + 3, r * 2 + 3, "#7a1220");
    box(ctx, -r, -r, r * 2 + 1, r * 2 + 1, "#e23b3b");
    box(ctx, -r, r - Math.ceil(r * 0.3), r * 2 + 1, Math.ceil(r * 0.3) + 1, "#b51f2b");
    const band = Math.max(1, Math.round(size * 0.16));
    box(ctx, -band / 2, -r, band, r * 2 + 1, "#ffd24a");
    box(ctx, -r, -band / 2, r * 2 + 1, band, "#ffd24a");
    if (size > 12) {
      box(ctx, -band * 2, -r - band * 1.5, band * 1.6, band * 1.5, "#ffe28a");
      box(ctx, band * 0.5, -r - band * 1.5, band * 1.6, band * 1.5, "#ffe28a");
    }
    ctx.restore();
  };

  /* -- sparks, snow and breath -- */

  const spark = (x, y, vx, vy, life, extra) =>
    fx.add({ x, y, vx, vy, life, g: 10, size: 1 + Math.round(Math.random()), twinkle: true, ...extra });

  const makeSparks = (t, dt) => {
    const { W, H, u, v } = trip;
    const { long, pull } = teamFor(trip);
    const team = sleighAt(t);
    if (since == null || t < GO) {
      // warm breath in the cold
      for (let i = 0; i < pull; i++)
        if (Math.random() < dt * (since == null ? 0.5 : 1.6))
          fx.add({
            x: team.x + long + REIN.first + i * REIN.deer + 41,
            y: team.y - 29,
            vx: between(7, 13),
            vy: between(-5, -1),
            drag: 1.4,
            life: between(0.7, 1.2),
            size: 1,
            grow: 3.5,
            alpha: 0.4,
            color: "#ffffff",
          });
      return;
    }
    const cos = Math.cos(team.pitch);
    const sin = Math.sin(team.pitch);
    const on = (along, up) => [team.x + along * cos - up * sin, team.y - along * sin - up * cos];
    if (t < LIFT + 0.12) {
      // snow flies up behind the runners and the hooves
      const power = smooth(GO, GO + 0.4, t);
      for (let n = dt * 150 * power; n > 0; n--)
        if (Math.random() < n) {
          const [x, y] = on(Math.random() < 0.5 ? between(-6, long * 0.5) : between(long, long + pull * REIN.deer), 0);
          fx.add({ x, y: y - 1, vx: between(-120, -40) * power, vy: between(-70, -12), g: 150, drag: 0.8, life: between(0.4, 0.9), size: oneOf([1, 2, 2, 3]), color: oneOf(["#ffffff", "#dfeaf8", "#b5cdee"]) });
        }
    } // prettier-ignore
    // a trail of stardust
    const hidden = Math.abs(t - UP) < 0.2 || Math.abs(t - DOWN) < 0.2;
    if (t > LIFT && !hidden && team.x < W + 20)
      for (let n = dt * 150; n > 0; n--)
        if (Math.random() < n) {
          const deer = Math.random() < 0.3;
          const [x, y] = on(deer ? between(long, long + pull * REIN.deer) : between(-8, long * 0.4), deer ? 1 : between(0, 7));
          spark(x, y, between(-0.62, -0.3) * v, between(-7, 9), between(0.5, 1.5), {
            color: oneOf(["#ffe28a", "#ffffff", "#ffd24a", "#fff6cf"]),
          });
        } // prettier-ignore
    if (t > THROW && t < THROW + THROWN && Math.random() < dt * 50) {
      const f = (t - THROW) / THROWN;
      const from = sleighAt(THROW);
      const x = from.x + 18 + (W / 2 - from.x - 18) * smooth(0, 1, f);
      const y0 = from.y - 34;
      spark(x + between(-4, 4), y0 + (-u * 0.2 - y0) * (1.55 * f - 0.55 * f * f), between(-14, 14), between(0, 26), between(0.5, 1.1), { color: "#ffe28a", g: H * 0.12 });
    } // prettier-ignore
  };

  return {
    /** Who travels along (the cue `crew`). */
    setCrew: (list) => crew.set(list),
    /** Everybody waits (again). */
    wait() {
      since = null;
      last = 0;
      dips = [];
    },
    /** The countdown begins. */
    start() {
      since = performance.now();
      last = 0;
      dips = [];
      gone = [];
    },
    get flying() {
      return since != null;
    },
    /** Seconds since the countdown began. */
    get time() {
      return time();
    },
    /** True as soon as nothing is left to be seen but the village at home. */
    get landed() {
      return since != null && time() > Math.min(LAUNCH, THROW + THROWN + 0.05);
    },
    /** How the snow sees it: how fast the camera goes (art pixels per second), and no snow above the clouds. */
    get wind() {
      const t = time();
      if (!trip || since == null || t < GO) return { x: 0, y: 0, snow: true };
      const { W, H, v } = trip;
      if (t < UP) return { x: W * 0.6 * (t - GO), y: H * 1.5 * smooth(LIFT, UP, t), snow: true };
      const slow = clamp((HOME - t) / (HOME - SLOW), 0, 1);
      return { x: v * slow, y: -H * 0.9 * (1 - smooth(DOWN, DOWN + 1.1, t)), snow: t > DOWN };
    },

    step(scenery, dt) {
      tripFor(scenery);
      clock += dt;
      trip.pictures.work();
      const t = time();
      crew.gather(
        dt,
        placeOf,
        (i) => (trip.wide ? -14 - i * 3 : i % 2 ? -14 : trip.W + 14),
        trip.W * 0.2,
        since != null,
      );
      if (since != null) {
        for (const one of crew.list) {
          const seated = jumpAt(one.i) + JUMP;
          if (last < seated && t >= seated) dips.push(seated);
        }
        dips = dips.filter((at) => t - at < 1);
        if (!gone.length && t > UP + 0.4) gone = planParcels();
      }
      makeSparks(t, dt);
      last = t;
    },

    /**
     * Paint the whole picture except the snow.
     * @param {(ctx: object) => void} drawFx Draws the sparks.
     * @param {object} life What the village at home is told (see drawVillage).
     */
    draw(ctx, scenery, snap, drawFx, life) {
      tripFor(scenery);
      const t = time();
      const team = sleighAt(t);
      if (since == null || t < UP) {
        drawPole(ctx, t, snap);
        if (t > 4) drawWisps(ctx, t, snap, false);
        const inFront = !trip.wide;
        if (!inFront) drawCrew(ctx, t, snap);
        drawFx(ctx);
        drawTeam(ctx, t, team, snap);
        if (inFront) drawCrew(ctx, t, snap);
        if (t > 4) drawWisps(ctx, t, snap, true);
      } else if (t < DOWN) {
        const front = drawHeights(ctx, t, snap);
        if (t < 6) drawWisps(ctx, t, snap, false);
        drawFx(ctx);
        drawTeam(ctx, t, team, snap);
        front();
        if (t < 6) drawWisps(ctx, t, snap, true);
      } else {
        drawTown(ctx, t, snap, life);
        drawWisps(ctx, t, snap, false);
        drawParcels(ctx, t, snap);
        drawFx(ctx);
        if (team.x < trip.W + 10) drawTeam(ctx, t, team, snap);
        drawThrown(ctx, t, snap);
        drawWisps(ctx, t, snap, true);
      }
      if (since != null) drawBanks(ctx, t, snap);
    },

    /** Reduced motion: everybody is where they belong. */
    pose(scenery) {
      tripFor(scenery);
      crew.settle(placeOf);
    },
  };
}
