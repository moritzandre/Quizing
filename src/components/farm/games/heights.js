/* ====================================================================
   THE WAY UP — what the beanstalks grow past (beanstalk.js)
   --------------------------------------------------------------------
   Framework-free. Two landscapes on top of each other: the farmyard with the
   valley behind it, and the sky above the clouds with the castle. A bank of
   clouds lies between them, and behind that one takes the place of the other.
   How high the camera is (`climb`) decides where everything stands; what is
   farther away moves more slowly. Lengths are art pixels, times are seconds.
   ==================================================================== */

import { lazily } from "../../scene/journey.js";
import {
  between,
  box,
  clamp,
  makeCanvas,
  oneOf,
  paintPixels,
  pick,
  ramp,
  seeded,
  smooth,
  valueNoise,
} from "../../scene/pixelTools.js";
import { cloudBank, cloudSea, drawStars, oneCloud } from "../../scene/sky.js";
import { BARN, LAMP, STRAW, WOOD } from "../palette.js";
import { sprite } from "./art.js";
import { createCastle } from "./castle.js";
import {
  createSwallows,
  drawMeteor,
  drawStorm,
  milkAt,
  paintCloud,
  paintDisc,
  paintSky,
  turnSails,
} from "./country.js";
import { mix, moonlit } from "./days.js";
import { createAir, createMist } from "./weather.js";
import { paintAppleTree, paintBarn, paintGround, paintValley, weathercock } from "./yard.js";

/** What clouds are made of up there, from the lit crown to the foot. */
const fluffOf = ({ night, cloud, sky }) =>
  night
    ? [
        mix("#e3edfb", cloud[0], 0.2),
        mix("#afc4e4", cloud[0], 0.3),
        mix("#7893c4", cloud[1], 0.35),
        mix("#4c669c", cloud[2], 0.4),
        mix("#30477c", cloud[2], 0.5),
      ]
    : [
        "#ffffff",
        mix(mix("#ffffff", cloud[0], 0.6), cloud[1], 0.24),
        mix(cloud[0], cloud[1], 0.7),
        mix(cloud[1], cloud[2], 0.6),
        mix(cloud[2], sky[0], 0.28),
      ];

/** The sky above the clouds: so high up that there are stars by day as well. */
function paintHighSky(W, H, disc, mood) {
  const { night, sky } = mood;
  const rnd = seeded(61);
  const canvas = makeCanvas(W, H);
  const ctx = canvas.getContext("2d");
  const tones = ramp(
    night
      ? [mix(sky[0], "#030816", 0.5), sky[0], mix(sky[1], sky[2], 0.3), sky[2], mix(sky[3], sky[4], 0.35)]
      : [mix(sky[0], "#0b1746", 0.66), mix(sky[0], "#0d2a6a", 0.4), sky[0], sky[1], mix(sky[2], sky[3], 0.5), sky[4]],
    21,
  );
  const noise = valueNoise(seeded(3), 64);
  paintPixels(ctx, W, H, (x, y) => {
    const far = Math.hypot(x - disc.x, y - disc.y) / (disc.r * 3.4);
    const halo = Math.max(0, 1 - far) ** 1.7 * (night ? 0.3 : 0.34);
    const milk = night ? milkAt(noise, W, H, x, y) : 0;
    return pick(tones, clamp((y / H) ** 1.25 * 0.95 + halo + milk, 0, 1), x, y);
  });
  const stars = [];
  for (let i = 0; i < (W * H) / (night ? 105 : 420); i++) {
    const y = Math.floor(rnd() ** 1.3 * H * (night ? 0.8 : 0.4));
    const x = Math.floor(rnd() * W);
    if (Math.hypot(x - disc.x, y - disc.y) < disc.r + 5) continue;
    stars.push({
      x,
      y,
      phase: rnd() * 6,
      speed: 0.4 + rnd() * 1.5,
      color: rnd() < 0.25 ? "#ffe3b0" : "#ffffff",
      big: rnd() < (night ? 0.12 : 0.05),
    });
  }
  return { canvas, stars };
}

/** In which row a picture that goes on for ever begins, column by column; smoothed, because it moves. */
function crestOf(picture) {
  const { width, height } = picture;
  const { data } = picture.getContext("2d").getImageData(0, 0, width, height);
  const first = Array.from({ length: width }, (_, x) => {
    let y = 0;
    while (y < height && !data[(y * width + x) * 4 + 3]) y++;
    return y;
  });
  const REACH = 5;
  return first.map((_, x) => {
    let sum = 0;
    for (let d = -REACH; d <= REACH; d++) sum += first[(x + d + width) % width];
    return sum / (REACH * 2 + 1);
  });
}

const RIM = 53; // of the balloon's basket

/** A hot-air balloon in patchwork. There is somebody in its basket, but they are drawn later. */
function paintBalloon(mood) {
  const R = 16;
  const canvas = makeCanvas(R * 2 + 3, 62);
  const ctx = canvas.getContext("2d");
  const tint = (hex) => (mood.night ? moonlit(hex, 0.6) : mix(hex, mood.sky[1], 0.08));
  const patches = [
    ["#f28a63", "#d3553a", "#8f3022"],
    ["#fff6de", "#f1dcae", "#b99b78"],
    ["#ffe07a", "#f2b53f", "#a86d20"],
    ["#a9d86a", "#6fae45", "#3a7040"],
    ["#9fd8e4", "#4f9fc0", "#2b6485"],
  ].map((tones) => tones.map(tint));
  const mid = R + 1;
  for (let y = 0; y < 42; y++) {
    // round above, and running together below
    const half = y < R ? Math.sqrt(R * R - (R - y) ** 2) : R * (1 - smooth(0, 1, (y - R) / 32) * 0.86);
    for (let dx = -Math.round(half); dx <= half; dx++) {
      const across = clamp(dx / Math.max(half, 1), -1, 1);
      const lane = Math.floor((Math.asin(across) / Math.PI + 0.5) * 6.99);
      const [lit, face, dark] = patches[(lane * 2 + Math.floor(y / 9) * 3) % patches.length];
      const seam = y % 9 === 8 || Math.abs((Math.asin(across) / Math.PI + 0.5) * 6.99 - lane) < 0.1;
      box(
        ctx,
        mid + dx,
        y,
        1,
        1,
        seam ? dark : pick([lit, face, dark], clamp(0.3 + across * 0.5 + (y / 42) * 0.24, 0, 1), dx + 40, y),
      );
    }
  }
  const rope = tint("#7f5c3c");
  for (const side of [-1, 1]) for (let j = 0; j < 12; j++) box(ctx, mid + side * (3 + j * 0.36), 41 + j, 1, 1, rope);
  const wicker = [STRAW[1], STRAW[2], STRAW[3], WOOD[4]].map(tint);
  for (let y = 0; y < 9; y++)
    for (let x = y > 7 ? 1 : 0; x < (y > 7 ? 14 : 15); x++) {
      const across = (x + (y >> 1) * 2) % 4 < 2 ? 0 : 1; // woven
      box(ctx, mid - 7 + x, RIM + y, 1, 1, y ? wicker[1 + across + (x > 10 ? 1 : 0)] : wicker[0]);
    }
  return canvas;
}

const PENNANTS = ["#d3553a", "#fff3dc", "#8fcf4d", "#f7cb55", "#7fd3e0"];

/**
 * @param {object} size
 * @param {number} size.W
 * @param {number} size.H
 * @param {number} size.ground The row of the ground as long as the camera is down there.
 * @param {number} size.rise How far the camera climbs; 0 = it stays in the yard.
 * @param {number} size.n How many players there are.
 * @param {number} size.luck 0…1: what is different every time.
 * @param {object} mood See moodOf (days.js).
 */
export function createHeights({ W, H, ground, rise, snap, fx, n, luck }, mood) {
  const u = Math.min(W, H);
  const rnd = seeded(40);
  const { night } = mood;
  const fluff = fluffOf(mood);

  /* ---- down here ---- */
  const horizon = Math.round(H * 0.6);
  const spare = Math.round(H * 0.3); // of the sky, for when we look up
  const low = {
    x: Math.round(W * 0.24),
    y: spare + Math.round(horizon * (night ? mood.at : mood.at - 0.06)),
    r: Math.round(u * 0.09 * mood.size),
  };
  const sky = paintSky(W, horizon + spare + 2, low, mood);
  const valley = paintValley(W, H + 4, horizon, mood);
  const barn = paintBarn(Math.min(76, Math.round(W * 0.42)), 66, mood);
  const barnX = W - barn.width + 1;
  const cock = weathercock(mood);
  const tree = paintAppleTree(64, 72, mood);
  const yard = paintGround(W, H - ground + 3, mood);
  const swallows = createSwallows(mood);
  const mist = createMist(mood, W, u, snap);
  const air = createAir(mood, { W, H, from: horizon, to: ground, wet: [ground - 2, H - 1] });
  const drifting = [
    [mood.towers || mood.comet ? -0.07 : 0.55, 0.16, 0.24, 0.8, 0.3], // (out of the way of what is special)
    [0.12, -0.18, 0.3, 0.6, 0.36],
    [0.78, -0.34, 0.26, 1, 0.42],
    [0.34, -0.6, 0.34, 0.7, 0.5],
    [0.88, -0.86, 0.3, 0.9, 0.55],
    [0.05, -1.05, 0.26, 0.8, 0.6],
  ].map(([x, y, w, v, slow]) => ({
    x: x * W,
    y: y * H,
    v,
    slow,
    picture: paintCloud(Math.round(clamp(w * W, 24, 80)), mood.cloud, rnd),
  }));
  const balloon = paintBalloon(mood);

  const below = (ctx, t, climb) => {
    ctx.drawImage(sky.canvas, 0, snap(climb * 0.12 - spare));
    // (the land sinks faster than the sky)
    ctx.fillStyle = mood.sky[4];
    ctx.fillRect(0, snap(climb * 0.12 - spare) + sky.canvas.height - 1, W, H);
    ctx.save();
    ctx.translate(0, snap(climb * 0.12 - spare));
    if (sky.storm) drawStorm(ctx, sky.storm, t);
    drawStars(ctx, sky.stars, t);
    ctx.restore();
    for (const { picture, x, y, v, slow } of drifting) {
      const span = W + picture.width * 2;
      const at = y + climb * slow;
      if (at < H && at > -picture.height)
        ctx.drawImage(picture, snap(((x + picture.width + t * v) % span) - picture.width), snap(at));
    }
    swallows.draw(ctx, t, W, horizon, climb * 0.55, snap);
    const land = snap(climb * 0.3);
    if (land < H) {
      ctx.drawImage(valley.canvas, 0, land);
      ctx.save();
      ctx.translate(0, land);
      turnSails(ctx, valley.hub, t, mood);
      ctx.restore();
      mist?.(ctx, t, land + horizon - u * 0.2, 0);
      mist?.(ctx, t, land + horizon + u * 0.02, 1);
    }
    // the balloon waits for them up there
    const by = (climb - H * 0.3) * 0.62 - 46;
    if (by > -60 && by < H) {
      const x = snap(W * (luck < 0.5 ? 0.3 : 0.62) + t * 1.6 - 17);
      const y = snap(by + Math.sin(t * 0.9) * 1.6);
      const rider = sprite((luck * 7) % 1 < 0.5 ? "sheep" : "piglet", Math.sin(t * 1.7) > 0 ? 1 : 0);
      ctx.drawImage(balloon, x, y);
      ctx.drawImage(rider, 0, 0, rider.width, 9, x + 17 - (rider.width >> 1), y + RIM - 9, rider.width, 9);
    }
    if (climb > H * 1.3) return;
    const back = snap(ground - 2 + climb * 0.86);
    ctx.drawImage(barn, barnX, back - barn.height + 1);
    // the weathercock turns, faster and faster
    const turn = climb > 4 ? Math.floor(t * 9) % 4 : [0, 0, 1, 2, 2, 2, 1, 0][Math.floor(t * 0.8) % 8];
    ctx.drawImage(cock[turn], barnX + 18, back - barn.height - 14);
    ctx.drawImage(tree, -17, back - tree.height + 2);
    ctx.drawImage(yard.canvas, 0, snap(ground + climb) - yard.rail);
    air(ctx, t, climb);
  };

  /* ---- up there ---- */
  const disc = {
    x: Math.round(W * clamp(1 / n, 0.17, 0.3)),
    y: Math.round(H * 0.36),
    r: Math.round(u * (night ? 0.19 : 0.2)),
  };
  // between two of them, and in a high picture above their heads: he has to see who is there
  const castleX = Math.round((Math.max(1, Math.round(n * 0.72)) / n) * W - 6);
  const castleY = Math.round(Math.min(H * 0.66, 88));
  const pass = rise * 0.34; // how high the bank of clouds lies
  const loop = W + 24;

  /** The clouds between them and us, and in which row they begin, column by column. */
  const paintShallows = () => {
    const picture = cloudSea(loop, 34, u * 0.12, fluff, seeded(43));
    // (nothing may be seen below them)
    const sc = picture.getContext("2d");
    sc.globalCompositeOperation = "destination-over";
    for (let x = 0; x < loop; x++) {
      const swell = Math.abs(Math.sin((x / loop) * 29)) * 3 + Math.abs(Math.sin((x / loop) * 47)) * 1.5;
      const top = Math.round(u * 0.08 + 2 - swell);
      box(sc, x, top, 1, 1, fluff[0]);
      box(sc, x, top + 1, 1, 30, mix(fluff[1], fluff[2], 0.3));
    }
    return { picture, crest: crestOf(picture) };
  };

  // Nobody gets up here before the show has begun. Until then all of it is painted, one after the other;
  // painted at once it would hold up everything else on the screen.
  const later = lazily({
    bank: () => cloudBank({ W, H: Math.max(8, (H * 0.86 - u * 0.6) / 1.45), u }, fluff),
    sky: () => paintHighSky(W, H, disc, mood),
    orb() {
      const canvas = makeCanvas(disc.r * 2 + 3, disc.r * 2 + 3);
      paintDisc(canvas.getContext("2d"), { x: disc.r + 1, y: disc.r + 1, r: disc.r }, mood);
      return canvas;
    },
    seas() {
      const haze = fluff.map((hex) => mix(hex, night ? mood.sky[2] : mood.sky[3], 0.42));
      return [
        { picture: cloudSea(loop, Math.round(H * 0.4), u * 0.055, haze, seeded(41)), y: 0, v: 1.1 },
        { picture: cloudSea(loop, Math.round(H * 0.4), u * 0.1, fluff, seeded(42)), y: u * 0.055, v: 2.4 },
      ];
    },
    castle: () => createCastle(mood, snap, fluff, (luck * 3) % 1),
    shallows: paintShallows,
    /** Single clouds that go by in front of everybody. */
    passing() {
      const chance = seeded(44);
      return Array.from({ length: 9 }, (_, i) => ({
        x: ((i * 0.37 + chance() * 0.14) % 1) * W,
        at: (i - 4) * H * 0.11, // how much later than the bank
        v: 1.5 + (i % 3) * 0.35,
        picture: oneCloud(Math.round(clamp(u * (0.5 + chance() * 0.42), 44, 96)), fluff, chance, true),
      }));
    },
  });

  const above = (ctx, t, climb, since, p, after) => {
    const rest = rise - climb;
    const high = later.get("sky");
    ctx.drawImage(high.canvas, 0, 0);
    drawStars(ctx, high.stars, t);
    if (night) drawMeteor(ctx, t, W, H);
    const dy = -rest * 0.05;
    ctx.drawImage(later.get("orb"), disc.x - disc.r - 1, snap(disc.y - disc.r - 1 + dy));
    stunt(ctx, t, p, after, dy);
    const surface = H * 0.8 * (1 - Math.exp(-middle(climb) / (H * 0.5)));
    later.get("seas").forEach(({ picture, y, v }, i) => {
      const x = -((t * v) % loop);
      const row = snap(surface + y);
      ctx.drawImage(picture, snap(x), row);
      ctx.drawImage(picture, snap(x) + loop, row);
      if (!i) later.get("castle").draw(ctx, castleX, castleY - rest * 0.5, t, since);
    });
    garland(ctx, t, -rest * 0.8);
  };

  /** Who comes past up here is different every time. */
  const stunt = (ctx, t, p, after, dy) => {
    const f = (p - 0.66) / 0.2;
    if (luck < 0.45) {
      if (f <= 0 || f >= 1) return;
      // the cow jumps over the moon
      const cow = sprite("cow", 0);
      ctx.save();
      ctx.translate(
        snap(disc.x + (f - 0.5) * disc.r * 4.4),
        snap(disc.y + dy + 12 - Math.sin(f * Math.PI) * (disc.r + 24)),
      );
      ctx.rotate((f - 0.5) * 1.5);
      ctx.drawImage(cow, -(cow.width >> 1), -(cow.height >> 1));
      ctx.restore();
    } else {
      // geese on their way south
      const way = (p - 0.6) * 0.9 + after * 0.05;
      for (let i = 0; i < 7; i++) {
        const row = Math.ceil(i / 2) * (i % 2 ? 1 : -1);
        const goose = sprite("goose", Math.floor(t * 5 + Math.abs(row) * 0.6) % 2);
        ctx.drawImage(
          goose,
          snap(W * (way * 1.5 - 0.1) - Math.abs(row) * 11),
          snap(H * 0.2 + row * 6 - way * H * 0.12),
        );
      }
    }
  };

  /** Pennants on a rope from one side to the other. */
  const garland = (ctx, t, dy) => {
    if (dy < -26) return;
    const span = Math.max(46, W / 4);
    for (let x = 0; x < W; x++) {
      const f = (x % span) / span;
      const y = 1 + 4 * 4 * f * (1 - f) + dy;
      ctx.fillStyle = night ? "#c9b48e" : "#7f5c3c";
      ctx.fillRect(x, Math.round(y), 1, 1);
      if (x % 9 !== 4) continue;
      const k = Math.floor(x / 9);
      const sway = Math.sin(t * 3.1 - k * 0.8);
      for (let j = 0; j < 6; j++) {
        const w = 6 - j;
        ctx.fillStyle = night ? moonlit(PENNANTS[k % 5], 0.35) : PENNANTS[k % 5];
        ctx.fillRect(Math.round(x - w / 2 + (sway * j) / 4), Math.round(y) + 1 + j, w, 1);
      }
    }
  };

  /** The middle of the bank of clouds: above it there is the sky, below it the farm. */
  const middle = (climb) => (rise ? (climb - pass) * 1.3 : -H);
  /** The clouds in front of everybody rise into the picture as soon as the bank has gone by. */
  const tide = (climb) => snap(H + 16 - (18 + u * 0.12) * smooth(H * 0.7, H * 1.3, middle(climb)));
  const DRIFT = 4;

  /** Somebody up there has forgotten to water: it rains on everybody, and nothing happens. */
  const shower = rise ? null : oneCloud(46, night ? fluff : ["#f4f6fa", "#d3dae6", "#a4afc2", "#76839b"], rnd);

  return {
    /** Paint some more of what is up there. */
    work() {
      if (rise) later.work();
    },
    /** Everything behind the players. `since` = seconds since the bell has rung (less than 0: it hasn't). */
    back(ctx, { t, p, climb, after, since }) {
      const line = snap(middle(climb));
      if (line < H) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, Math.max(0, line), W, H);
        ctx.clip();
        below(ctx, t, climb);
        ctx.restore();
      }
      if (line > 0) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, W, Math.min(H, line));
        ctx.clip();
        above(ctx, t, climb, since, p, after);
        ctx.restore();
      }
      if (!rise || line < -H || line > H * 2) return;
      const bank = later.get("bank");
      ctx.drawImage(bank, -4, snap(line - bank.height / 2));
    },
    /** In which row those clouds begin at x that will be in front of everything. */
    shoreline(x, t, climb) {
      const row = tide(climb);
      if (row > H + 9) return Infinity; // (they are far below the picture)
      const at = Math.floor(x + t * DRIFT) % loop;
      return row + later.get("shallows").crest[at < 0 ? at + loop : at];
    },
    /** From which row on there is nothing to be seen but those clouds. */
    covered: (climb) => tide(climb) + u * 0.08 + 3,
    /** The clouds between them and us. */
    front(ctx, { t, dt, p, climb, after }) {
      if (rise) {
        if (!climb) return;
        const y = tide(climb);
        const x = -((t * DRIFT) % loop);
        if (y < H) for (const at of [x, x + loop]) ctx.drawImage(later.get("shallows").picture, snap(at), y);
        for (const c of later.get("passing")) {
          const at = (climb - pass - c.at) * c.v + H * 0.5 * (1 - c.v) - c.picture.height / 2;
          if (at > -c.picture.height && at < H)
            ctx.drawImage(c.picture, snap(c.x - c.picture.width / 2 + Math.sin(t * 0.7 + c.at) * 2), snap(at));
        }
        return;
      }
      const f = p * 0.4 + after * 0.62;
      const x = -30 + f * (W + 30);
      ctx.drawImage(shower, snap(x - 23), snap(9 + Math.sin(t * 2) * 1.5));
      if (f > 0.02 && f < 1.1)
        for (let i = 0; i < 2; i++)
          if (Math.random() < dt * 45)
            fx.add({
              x: x + between(-17, 17),
              y: 27,
              vx: 4,
              vy: 60,
              g: 90,
              life: (H - 40) / 110,
              size: 1,
              color: oneOf(["#d9f0fa", "#8fc9e4"]),
            });
    },
    /** The bells, which only whoever leads can reach. `swing` = how far one is out, −1…1. */
    bell(ctx, x, swing, climb) {
      const y = 4 - (rise - climb) * 0.8;
      if (y < -18) return;
      const picture = sprite("bell");
      ctx.fillStyle = night ? "#c9b48e" : "#7f5c3c";
      ctx.fillRect(Math.round(x), Math.round(y - 6), 1, 8);
      ctx.save();
      ctx.translate(Math.round(x) + 0.5, snap(y));
      ctx.rotate(swing * 0.8);
      ctx.fillStyle = "#8a4a1c";
      ctx.fillRect(snap(-1 - swing * 4), 11, 2, 3);
      ctx.drawImage(picture, -(picture.width / 2), 0);
      ctx.restore();
    },
  };
}
