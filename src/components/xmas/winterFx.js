/* ====================================================================
   WINTER FX — snowballs, frost and sparkles in front of the game
   --------------------------------------------------------------------
   Framework-free; played by scene/fxStage.js.
     unwrap       the lid of a present sails off, its theme rains down
     reveal       gold sparks fly off the answer
     correct      two cannons of stars from the bottom corners
     points       stars fly from the answer to whoever scored
     wrong        snowballs hit the screen and slide down
     timeup       frost creeps in from the edges, then melts
     first/buzz … a burst from the thing that caused it
   ==================================================================== */

import { bayer } from "../pixelArt.js";
import { ANSWER, flyPoints, startFx } from "../scene/fxStage.js";
import { TAU, between, box, clamp, makeCanvas, oneOf, valueNoise } from "../scene/pixelTools.js";
import { lidOf } from "./giftArt.js";
import { GIFT, OPENING } from "./giftEngine.js";
import { themeOf } from "./giftThemes.js";

const GOLD = ["#ffe28a", "#fbbf24", "#ffffff"];
const SNOW = ["#ffffff", "#dcebff", "#a9cbf2"];
const PARTY = ["#ff5d5d", "#ffd34d", "#4fe08a", "#6cc8ff", "#ffffff"];
const FLIGHT = 0.15; // seconds a snowball is in the air; the sound splats then, too
const FROST = { grow: 0.8, hold: 1.7, melt: 2.7 }; // seconds

const SOURCES = {
  reveal: [ANSWER, 46, GOLD],
  correct: [ANSWER, 46, GOLD],
  first: [".qn-ring", 70, PARTY],
  buzz: [".qn-bauble", 40, SNOW],
  coin: [".qn-float-up", 16, GOLD],
  levelup: [".qn-float-up", 30, PARTY],
  sparkle: [".qn-crown", 34, GOLD, 320], // (it has to land first)
};

/** The present of round `n` bursts open (giftEngine.js draws the rest of it). */
function unpack(fx, { type, n }) {
  const gift = fx.find(".qn-gift");
  if (!gift) return;
  const zoom = gift.h / GIFT.room; // one pixel of the present, in pixels of the effects
  const x = gift.x;
  const y = gift.y + gift.h * (OPENING - 0.5);

  // the lid turns over in the air, comes closer and falls out of the picture
  const lid = lidOf(n);
  const side = Math.random() < 0.5 ? -1 : 1;
  const up = fx.H * 0.72;
  const away = Math.max(fx.W * 0.17, zoom * 60); // on a phone it would cover the title otherwise
  let age = 0;
  fx.add((ctx, dt) => {
    age += dt;
    const size = zoom * (1 + age * 0.55);
    const height = y - 8 * zoom - up * age + fx.H * 0.6 * age * age;
    ctx.save();
    ctx.translate(x + side * away * (0.65 * (1 - Math.exp(-7 * age)) + age), height);
    ctx.rotate(side * (0.25 + age * 4.6));
    ctx.drawImage(lid, (-lid.width / 2) * size, (-lid.height / 2) * size, lid.width * size, lid.height * size);
    ctx.restore();
    return height < fx.H + lid.width * size;
  });

  // like out of a party popper: they shoot off to all sides, then flutter down
  const { bits } = themeOf(type);
  let things = Array.from({ length: 34 }, () => {
    const angle = -TAU / 4 + between(-1.25, 1.25);
    const speed = fx.H * between(0.8, 2.5);
    return {
      picture: oneOf(bits),
      size: Math.max(1, Math.round(zoom * between(0.7, 1.3))),
      x: x + between(-14, 14) * zoom,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      turn: Math.random() * TAU,
      spin: between(4, 11),
      left: between(1.6, 3),
    };
  });
  fx.add((ctx, dt) => {
    things = things.filter((o) => {
      const damp = Math.exp(-2.6 * dt);
      o.left -= dt;
      o.vx *= damp;
      o.vy = o.vy * damp + fx.H * 0.85 * dt;
      o.x += o.vx * dt;
      o.y += o.vy * dt;
      o.turn += o.spin * dt;
      if (o.left > 0.45 || Math.floor(o.left * 16) % 2) {
        const w = Math.max(1, Math.abs(Math.cos(o.turn)) * o.picture.width * o.size);
        const h = o.picture.height * o.size;
        ctx.drawImage(o.picture, o.x - w / 2, o.y - h / 2, w, h);
      }
      return o.left > 0 && o.y < fx.H + 20;
    });
    return things.length > 0;
  });

  for (let i = 0; i < 44; i++)
    fx.spark(x + between(-16, 16) * zoom, y, -TAU / 4 + between(-1.3, 1.3), fx.H * between(0.15, 0.75), GOLD, {
      life: between(0.5, 1.3),
      g: fx.H * 0.4,
    });
}

function cannons(fx) {
  fx.wake();
  for (let i = 0; i < 64; i++) {
    const left = i % 2 === 0;
    const angle = left ? between(-1.35, -0.75) : Math.PI - between(-1.35, -0.75);
    fx.spark(left ? -2 : fx.W + 2, fx.H * 0.92, angle, between(0.7, 1.5) * fx.H, PARTY, {
      age: -between(0, 0.25), // they don't all leave at once
      life: between(1, 1.9),
      g: fx.H * 0.95,
      drag: 0.9,
    });
  }
}

/** Where a ball hit: a ragged white blob with drips that slides down and fades. */
function splat(fx, { x, y, r }) {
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
  let age = 0;
  fx.add((ctx, dt) => {
    age += dt;
    const slide = age * age * 2.2;
    ctx.globalAlpha = clamp((2.6 - age) / 0.8, 0, 0.96);
    for (const d of drips) {
      const len = r * 0.25 + d.len * Math.min(1, age / 1.5);
      box(ctx, x + d.dx, y + r * 0.5 + slide, 2, len, SNOW[0]);
      box(ctx, x + d.dx + 1, y + r * 0.5 + slide, 1, len, SNOW[1]);
    }
    ctx.drawImage(blob, Math.round(x - size / 2), Math.round(y - size / 2 + slide));
    return age < 2.6;
  });
  for (let i = 0; i < 26; i++) fx.spark(x, y, Math.random() * TAU, between(40, 170), SNOW, { star: false, g: 170 });
}

function throwSnowballs(fx) {
  fx.wake();
  // at the sides, so the question stays readable
  const sides = Math.random() < 0.5 ? [0.17, 0.84, 0.24] : [0.83, 0.16, 0.76];
  sides.forEach((side, i) => {
    let age = -i * 0.12;
    const ball = {
      x: fx.W * (side + between(-0.04, 0.04)),
      y: fx.H * between(0.22, 0.6),
      r: Math.round(Math.min(fx.W, fx.H) * between(0.075, 0.12)),
    };
    fx.add((ctx, dt) => {
      age += dt;
      if (age < 0) return true;
      if (age >= FLIGHT) {
        splat(fx, ball);
        return false;
      }
      const f = age / FLIGHT; // it comes from the middle and gets bigger
      ctx.fillStyle = SNOW[0];
      ctx.beginPath();
      ctx.arc(
        fx.W / 2 + (ball.x - fx.W / 2) * f,
        fx.H * 0.75 + (ball.y - fx.H * 0.75) * f,
        ball.r * (0.12 + 0.6 * f * f),
        0,
        TAU,
      );
      ctx.fill();
      return true;
    });
  });
}

function freeze(fx) {
  fx.wake();
  const { W, H } = fx;
  // how late each pixel freezes over: the edges first, in feathery patches
  const noise = valueNoise(Math.random);
  const reach = Math.min(W, H) * 0.36;
  const when = new Float32Array(W * H);
  for (let y = 0, i = 0; y < H; y++)
    for (let x = 0; x < W; x++, i++) {
      const edge = Math.min(x, W - 1 - x, y, H - 1 - y) / reach;
      when[i] = edge + noise(x / 11, y / 11) * 0.45 + noise(x / 4 + 31, y / 4 + 17) * 0.3;
    }
  const layer = makeCanvas(W, H);
  const lctx = layer.getContext("2d");
  const img = lctx.createImageData(W, H);
  let age = 0;
  let shown = -1;
  fx.add((ctx, dt) => {
    age += dt;
    const grown = age < FROST.grow ? age / FROST.grow : age < FROST.hold ? 1 : 1 - (age - FROST.hold);
    const level = Math.round(clamp(grown, 0, 1) * 14) / 14; // in visible steps
    if (level !== shown) {
      shown = level;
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
    return age < FROST.melt;
  });
}

/** Play the winter effects into a canvas that covers the screen; returns the stop. */
export const startWinterFx = (canvas) =>
  startFx(canvas, {
    sources: SOURCES,
    tap: SNOW,
    react(kind, detail, fx) {
      if (kind === "unwrap") unpack(fx, detail);
      else if (kind === "correct") cannons(fx);
      else if (kind === "points") flyPoints(detail, fx, GOLD);
      else if (kind === "wrong") throwSnowballs(fx);
      else if (kind === "timeup") freeze(fx);
    },
  });
