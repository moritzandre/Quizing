/* ====================================================================
   GIFT ENGINE — the present that every round comes in
   --------------------------------------------------------------------
   Framework-free; RoundGift.jsx puts it on the page, giftArt.js and
   giftThemes.js painted it. A present drops onto a little cloud. Something
   in it wants out: it rattles, light comes from under the lid, and with a
   pop the lid is off (winterFx.js lets it sail across the screen) and the
   round's theme jumps out. After that it stays alive: the theme hovers in
   the light, and small things keep hopping out of the box.
   ==================================================================== */

import { bayer } from "../pixelArt.js";
import { playCanvas } from "../scene/playCanvas.js";
import { TAU, between, box, clamp, makeCanvas, oneOf, smooth } from "../scene/pixelTools.js";
import { wantsStill } from "../scene/stage.js";
import { BOX, DEEP, lidOf, paintBox, paintCloud } from "./giftArt.js";
import { themeOf } from "./giftThemes.js";

/** The picture's size in art pixels. Only `room` of its height needs a place on the page: above that
    things just fly through the air, and `below` it is the underside of the cloud. */
export const GIFT = { W: 128, H: 118, room: 70, below: 6 };

const MID = GIFT.W / 2;
const GROUND = GIFT.H - 13; // where the present stands
const EDGE = GROUND - BOX.h; // the front edge of the opening
/** Where the opening is, as a share of the room (0 = top). */
export const OPENING = 1 - (GIFT.H - GIFT.below - EDGE) / GIFT.room;
const HOVER = EDGE - DEEP - 21; // the middle of the theme, once it is out

/** Seconds: when it lands, … */
const LANDS = 0.36;
/** … and when the lid goes off. */
const POPS = 0.95;

/* ---- cloud and light ---- */

// x and y from where the present stands, radius
const PUFFS = [
  [-38, 1, 6],
  [-27, -2, 8],
  [-13, -1, 9],
  [1, 0, 9],
  [15, -1, 9],
  [28, -2, 8],
  [39, 1, 6],
];
const PUFFS_IN_FRONT = [
  [-30, 4, 5],
  [-20, 3, 6],
  [-9, 5, 4],
  [10, 5, 4],
  [21, 3, 6],
  [31, 4, 5],
];
const cloud = (puffs, time) =>
  paintCloud(
    GIFT.W,
    GIFT.H,
    puffs.map(([x, y, r]) => [MID + x, GROUND + y, r]),
    time,
  );

// Yellow light looks dirty on a blue sky, so by day it is almost white.
const LIGHT = {
  day: ["", "#fff3c4", "#fff7d9", "#fffbec", "#ffffff"],
  night: ["", "#ffd86b", "#ffe48c", "#fff1b8", "#fffbe8"],
};

/** Light in fat dithered steps; `strength(x, y)` between 0 and 1. */
function paintLight(strength, tones) {
  const picture = makeCanvas(GIFT.W, GIFT.H);
  const ctx = picture.getContext("2d");
  for (let y = 0; y < GIFT.H; y++)
    for (let x = 0; x < GIFT.W; x++) {
      const step = Math.floor(clamp(strength(x + 0.5 - MID, y), 0, 1) * 4.4 - 0.4 + bayer(x, y) * 0.96);
      if (step < 1) continue;
      ctx.globalAlpha = [0, 0.24, 0.46, 0.7, 0.9][Math.min(4, step)];
      box(ctx, x, y, 1, 1, tones[Math.min(4, step)]);
    }
  return picture;
}

const beam = (x, y) => {
  const up = (EDGE - y) / 56; // 0 = at the opening
  if (up < 0 || up > 1) return 0;
  const out = Math.abs(x) / (17 + up * 17);
  return out > 1 ? 0 : (1 - up) ** 0.8 * (1 - out * out) * 0.95;
};
const halo = (x, y) => (1 - Math.hypot(x, y - HOVER) / 32) * 0.95;
/** What comes out from under the lid while it is still on. */
const leak = (x, y) => (1 - Math.hypot(x / 38, (y - EDGE) / 13)) * 1.7;
const flash = (x, y) => (1 - Math.hypot(x, y - EDGE + 4) / 42) * 1.9;

const settings = {}; // cloud and light look the same in every present
const settingFor = (time) =>
  (settings[time] ??= {
    back: cloud(PUFFS, time),
    front: cloud(PUFFS_IN_FRONT, time),
    ...Object.fromEntries(
      Object.entries({ beam, halo, leak, flash }).map(([name, f]) => [name, paintLight(f, LIGHT[time])]),
    ),
  });

/* ---- motion ---- */

/** Swings out from `size` to nothing, `since` seconds after a push. */
const swing = (since, size, speed, fade) => (since < 0 ? 0 : size * Math.exp(-fade * since) * Math.cos(speed * since));

/** How the box is squeezed (1 = not at all). */
function squeeze(t) {
  if (t < LANDS) return 1.08;
  if (t < POPS) return 1 - swing(t - LANDS, 0.24, 21, 8) - smooth(POPS - 0.13, POPS, t) * 0.2;
  return 1 + swing(t - POPS, 0.2, 23, 7);
}

/**
 * Let a present drop into this canvas and open it.
 * @param {HTMLCanvasElement} canvas
 * @param {object} gift
 * @param {string} gift.type Round type: what is in it.
 * @param {number} gift.n The round's number (1-based): its paper and its label.
 * @param {number} gift.sub Canvas pixels per art pixel.
 * @param {() => void} gift.onLand
 * @param {() => void} gift.onPop The lid goes off.
 * @returns {() => void} stop
 */
export function openGift(canvas, { type, n, sub, onLand, onPop }) {
  const { emblem, bits } = themeOf(type);
  const open = paintBox(n);
  const lid = lidOf(n);
  const shining = makeCanvas(emblem.width, emblem.height);
  const sctx = shining.getContext("2d");
  const glints = Array.from({ length: 6 }, (_, i) => ({
    a: Math.PI * (0.9 + i * 0.24), // all around it, but not down in the box
    d: 20 + ((i * 7) % 5) * 1.6,
    every: 1.7 + ((i * 5) % 6) * 0.35,
    at: (i * 0.61) % 1.7,
  }));
  let loose = []; // what is flying or lying around
  let landed = false;
  let popped = false;
  let nextHop = POPS + 1.1;

  /** Something hops out of the box and comes down beside it. */
  const hop = (t) => {
    const side = Math.random() < 0.5 ? -1 : 1;
    loose.push({
      picture: oneOf(bits),
      x: MID + side * between(8, 13),
      y: EDGE + 6,
      vx: side * between(24, 33),
      vy: -between(74, 94),
      spin: between(5, 10),
      floor: GROUND + between(-1, 2),
      age: 0,
      life: 2.6,
    });
    nextHop = t + between(0.7, 1.5);
  };
  /** Snow flies up where the present comes down. */
  const puff = () => {
    for (let i = 0; i < 28; i++) {
      const side = i % 2 ? 1 : -1;
      loose.push({
        size: oneOf([2, 2, 3, 4]),
        x: MID + side * between(14, 26),
        y: GROUND - between(0, 5),
        vx: side * between(18, 78),
        vy: -between(14, 62),
        age: 0,
        life: between(0.4, 0.85),
      });
    }
  };

  const move = (dt) => {
    loose = loose.filter((o) => {
      o.age += dt;
      o.vy += 210 * dt;
      o.x += o.vx * dt;
      o.y += o.vy * dt;
      if (o.floor && o.y > o.floor) {
        o.y = o.floor;
        o.vy *= -0.35; // it bounces a little, then lies there
        o.vx *= 0.4;
        if (Math.abs(o.vy) < 14) o.vy = o.vx = o.spin = 0;
      }
      return o.age < o.life;
    });
  };

  const drawLoose = (ctx, inside) => {
    for (const o of loose) {
      if (!o.picture) {
        if (inside) continue;
        const size = o.size * (1 - o.age / o.life);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(o.x - size / 2, o.y - size / 2, size, size);
        continue;
      }
      if (inside !== (o.vy < 0 && o.y > EDGE - 9 && o.age < 0.4)) continue;
      const left = o.life - o.age;
      if (left < 0.5 && Math.floor(left * 14) % 2) continue; // it blinks, then it's gone
      const turn = o.spin ? Math.cos(o.age * o.spin) : 1;
      const w = Math.max(1, Math.abs(turn) * o.picture.width);
      ctx.drawImage(o.picture, o.x - w / 2, o.y - o.picture.height, w, o.picture.height);
    }
  };

  const drawTheme = (ctx, t) => {
    const since = t - POPS;
    const spring = Math.exp(-4.6 * since) * Math.cos(10.5 * since);
    // every now and then it turns around once, with a little jump
    const turning = clamp(((t - 3.2) % 5.4) / 0.75, 0, 1) * (t > 3.2 ? 1 : 0);
    const y =
      HOVER +
      (EDGE + 14 - HOVER) * spring +
      Math.sin((t - POPS) * 1.9) * 1.4 * smooth(1.4, 2.2, t) -
      Math.sin(turning * Math.PI) * 5;
    const size = 1 - 0.75 * Math.exp(-5.2 * since) * Math.cos(9.5 * since);
    const turn = Math.max(0.08, Math.abs(Math.cos(turning * TAU)));
    let picture = emblem;
    // light runs across it
    const sweep = ((t - 1.9) % 5.4) / 0.6;
    if (t > 1.9 && sweep < 1) {
      sctx.globalCompositeOperation = "source-over";
      sctx.clearRect(0, 0, emblem.width, emblem.height);
      sctx.drawImage(emblem, 0, 0);
      sctx.globalCompositeOperation = "source-atop";
      sctx.fillStyle = "rgb(255 255 255 / 0.5)";
      for (let row = 0; row < emblem.height; row++)
        sctx.fillRect(Math.round(sweep * emblem.width * 1.7 - 8 - row * 0.5), row, 6, 1);
      picture = shining;
    }
    ctx.save();
    ctx.translate(MID, y);
    ctx.rotate(swing(since, 0.35, 8, 4) + Math.sin(since * 1.3) * 0.045 * smooth(1.4, 2.4, t));
    ctx.scale(size * turn, size);
    ctx.drawImage(picture, -emblem.width / 2, -emblem.height / 2);
    ctx.restore();
  };

  const drawGlints = (ctx, t) => {
    ctx.fillStyle = "#ffffff";
    for (const g of glints) {
      const f = ((t + g.at) % g.every) / 0.6;
      if (t < POPS + 0.4 || f > 1) continue;
      const x = Math.round(MID + Math.cos(g.a) * g.d * 1.25);
      const y = Math.round(HOVER + Math.sin(g.a) * g.d);
      const r = f > 0.3 && f < 0.7 ? 2 : 1;
      ctx.fillRect(x - r, y, r * 2 + 1, 1);
      ctx.fillRect(x, y - r, 1, r * 2 + 1);
    }
  };

  /** Golden dust that rises in the light. */
  const drawDust = (ctx, t) => {
    for (let i = 0; i < 11; i++) {
      const f = (t * (0.28 + (i % 4) * 0.05) + i * 0.377) % 1;
      ctx.globalAlpha = Math.sin(f * Math.PI) * 0.9;
      ctx.fillStyle = i % 3 ? "#fff3b5" : "#ffffff";
      ctx.fillRect(
        MID + Math.sin(i * 2.4) * (13 + f * 12) + Math.sin(t * 1.6 + i) * 2,
        EDGE - f * 52,
        1,
        i % 2 ? 1 : 2,
      );
    }
    ctx.globalAlpha = 1;
  };

  const draw = (ctx, t, dt) => {
    if (!landed && t >= LANDS) {
      landed = true;
      puff();
      onLand();
    }
    if (!popped && t >= POPS) {
      popped = true;
      onPop();
    }
    if (t > nextHop && dt) hop(t);
    move(dt);

    const look = settingFor(document.documentElement.classList.contains("dark") ? "night" : "day");
    const sink = swing(t - LANDS, 3.5, 13, 5) + swing(t - POPS, 2.5, 15, 5);
    ctx.save();
    ctx.translate(0, sink);
    ctx.drawImage(look.back, 0, 0);

    // the present stands with its lower edge on the cloud, whatever happens to it
    const tall = squeeze(t);
    const restless = t > LANDS + 0.1 && t < POPS ? smooth(LANDS, POPS, t) : 0;
    const lift = Math.abs(Math.sin(t * 33)) * 3.4 * restless;
    if (popped) {
      ctx.globalAlpha = smooth(POPS, POPS + 0.35, t) * (0.9 + 0.1 * Math.sin(t * 2.3));
      ctx.drawImage(look.halo, 0, 0);
    } else {
      ctx.globalAlpha = clamp(lift / 2.2, 0, 1);
      ctx.drawImage(look.leak, 0, 0);
    }
    ctx.globalAlpha = 1;
    const stand = () => {
      ctx.translate(MID, GROUND - (t < LANDS ? (1 - (t / LANDS) ** 2) * GIFT.H : 0));
      ctx.rotate(Math.sin(t * 33) * 0.085 * restless);
      ctx.scale(1 + (1 - tall) * 0.7, tall);
      ctx.translate(-open.width / 2, 1 - open.height);
    };
    ctx.save();
    stand();
    ctx.drawImage(open, 0, 0);
    if (!popped) {
      if (lift > 0.4) box(ctx, 2, DEEP - 3, BOX.w - 2, 7, "#fff3b5");
      ctx.drawImage(lid, (open.width - lid.width) / 2, DEEP + 5 - lid.height - lift);
    }
    ctx.restore();

    if (popped) {
      ctx.globalAlpha = smooth(POPS, POPS + 0.2, t) * (0.85 + 0.15 * Math.sin(t * 3.1));
      ctx.drawImage(look.beam, 0, 0);
      ctx.globalAlpha = 1 - smooth(POPS + 0.05, POPS + 0.28, t);
      ctx.drawImage(look.flash, 0, 0);
      ctx.globalAlpha = 1;
      drawDust(ctx, t);
      drawLoose(ctx, true);
      drawTheme(ctx, t);
      // its front again, in front of what is still in there
      ctx.save();
      stand();
      ctx.drawImage(
        open,
        0,
        DEEP + 1,
        open.width,
        open.height - DEEP - 1,
        0,
        DEEP + 1,
        open.width,
        open.height - DEEP - 1,
      );
      ctx.restore();
      drawGlints(ctx, t);
    }
    drawLoose(ctx, false);
    ctx.drawImage(look.front, 0, 0);
    ctx.restore();
  };

  if (wantsStill()) {
    // it stands open right away
    landed = popped = true;
    const id = setTimeout(onPop, 200);
    const stop = playCanvas(canvas, GIFT.W, GIFT.H, draw, { sub, still: 2.6 });
    return () => {
      clearTimeout(id);
      stop();
    };
  }
  return playCanvas(canvas, GIFT.W, GIFT.H, draw, { sub });
}
