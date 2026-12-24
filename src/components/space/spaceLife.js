/* ====================================================================
   SPACE LIFE — what moves in front of painted buildings, here and on Earth
   --------------------------------------------------------------------
   Framework-free. Lit windows, beacons, the dish on a roof, visitors: for
   the moon base (spaceScene.js) and for the launch site (rocketFlight.js),
   whose houses basePainter.js has painted and reported. Lengths are art
   pixels, `t` is seconds.
   ==================================================================== */

import { TAU, box, makeCanvas, rasterise } from "../scene/pixelTools.js";
import {
  ASTRONAUT,
  COSMIC,
  COW,
  FLAG,
  PEEKER,
  ROVER,
  SATELLITE,
  SHUTTLE,
  UFO,
  UFO_LAMPS,
  UFO_LAMP_ROW,
  WHALE,
  WHEELS,
} from "./art.js";

/* ---- sprites ---- */

/** A big old space station, far away. */
function paintStation() {
  const c = makeCanvas(66, 30);
  const ctx = c.getContext("2d");
  box(ctx, 2, 14, 62, 2, "#8087bd");
  for (const x of [2, 13, 44, 55])
    for (const y of [2, 17]) {
      box(ctx, x, y, 9, 11, "#2c4bb8");
      for (let i = 0; i < 9; i += 2) box(ctx, x + i, y, 1, 11, "#4f7dff");
      box(ctx, x, y + 5, 9, 1, "#9fb4ff");
    }
  box(ctx, 24, 11, 18, 8, "#cdd4f4");
  box(ctx, 24, 17, 18, 2, "#565e92");
  box(ctx, 24, 11, 18, 1, "#ffffff");
  box(ctx, 30, 4, 6, 22, "#949cce");
  box(ctx, 30, 4, 2, 22, "#e3e6fb");
  for (const x of [26, 33, 38]) box(ctx, x, 14, 2, 2, "#ffd87a");
  return c;
}

let art = null;
/** Everybody who is around, rasterised on first use. */
export function sprites() {
  const paint = (rows) => rasterise(rows, COSMIC);
  return (art ??= {
    shuttle: paint(SHUTTLE),
    satellite: paint(SATELLITE),
    station: paintStation(),
    ufo: paint(UFO),
    whale: WHALE.map(paint),
    rover: paint(ROVER),
    wheels: WHEELS.map(paint),
    crew: Object.fromEntries(Object.entries(ASTRONAUT).map(([k, rows]) => [k, paint(rows)])),
    peeker: paint(PEEKER),
    cow: paint(COW),
    flag: FLAG.map(paint),
  });
}

/** A sprite, mirrored when it travels to the left; x/y is its middle. */
export function drawSprite(ctx, picture, x, y, dir = 1) {
  ctx.save();
  ctx.translate(x, y);
  if (dir < 0) ctx.scale(-1, 1);
  ctx.drawImage(picture, -Math.floor(picture.width / 2), -Math.floor(picture.height / 2));
  ctx.restore();
}

/* ---- buildings ---- */

/**
 * Windows, lamps, beacons: what the electricity is for.
 * @param {CanvasRenderingContext2D} ctx
 * @param {{P, panes?, lamps?, beacons?, glints?}} place As basePainter.js reports it.
 * @param {object} now
 * @param {number} now.t
 * @param {number} [now.out] For how long the power is still out.
 * @param {boolean} [now.party] The lamps are flashing.
 */
export function drawPower(ctx, { P, panes = [], lamps = [], beacons = [], glints = [] }, now) {
  const { t, out = -1, party = false } = now;
  const powered = (r) => out < 0 || out < r * 0.8; // it comes back bit by bit
  for (const w of panes) {
    if (!powered(w.r)) continue;
    const flicker = Math.sin(t * (0.7 + w.r) + w.r * 40) > 0.97; // somebody walks past the light
    box(ctx, w.x, w.y, w.w, w.h, flicker ? P.litDim : w.cool ? P.cool : P.lit);
    box(ctx, w.x, w.y, w.w, 1, P.litHot);
  }
  for (const l of lamps) {
    if (!powered(l.r)) continue;
    const on =
      l.road !== undefined
        ? (t * 7 - l.road) % 9 < 2.2 && t * 7 > l.road
        : Math.sin(t * (party ? 13 : 2.2) + l.r * TAU) > -0.2;
    if (!on) continue;
    box(ctx, l.x, l.y, l.size, l.size, l.color);
    if (l.road === undefined) continue;
    ctx.globalAlpha = 0.3;
    box(ctx, l.x - 1, l.y, 3, 1, l.color);
    box(ctx, l.x, l.y - 1, 1, 3, l.color);
    ctx.globalAlpha = 1;
  }
  for (const b of beacons) {
    const on = (t * (out > 0 ? 3 : 0.7) + b.r) % 1 < 0.35;
    box(ctx, b.x, b.y, 1, 1, on ? "#ff5468" : "#7a2438");
    if (!on) continue;
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = "#ff5468";
    ctx.fillRect(b.x - 2, b.y - 1, 5, 3);
    ctx.fillRect(b.x - 1, b.y - 2, 3, 5);
    ctx.globalAlpha = 1;
  }
  for (const g of glints) {
    const f = (t * 0.22) % 1.6; // the light runs over the panels
    if (f > 1) continue;
    ctx.globalAlpha = 0.55;
    for (let j = 0; j < g.h; j++) {
      const x = g.x + (g.h - j) * 0.55 + f * (g.w - 3);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(Math.round(x), g.y + j, 2, 1);
    }
    ctx.globalAlpha = 1;
  }
}

/** The dish on the roof, looking around; `hears` = its lamp is on. */
export function drawDish(ctx, { dish, P }, t, hears, snap) {
  const { x, r } = dish;
  const y = dish.y - Math.round(r * 0.9);
  const a = t * 0.55;
  const c = Math.cos(a);
  const face = Math.abs(Math.sin(a));
  const towardsUs = Math.sin(a) > 0;
  box(ctx, x, y, 1, dish.y - y + 5, P.metal[2]);
  for (let j = -r; j <= r; j++) {
    const half = Math.sqrt(r * r - j * j);
    const back = -c * half * 0.62;
    const left = Math.min(-half * face, back);
    const right = Math.max(half * face, back);
    ctx.fillStyle = P.metal[2];
    ctx.fillRect(snap(x + left), y + j, Math.max(1, snap(right - left)), 1);
    if (half * face < 0.6) continue;
    ctx.fillStyle = towardsUs ? P.metal[j < 0 ? 0 : 1] : P.metal[2];
    ctx.fillRect(snap(x - half * face), y + j, snap(half * face * 2), 1);
  }
  const tip = snap(x + c * r * 1.05);
  ctx.fillStyle = P.metal[3];
  ctx.fillRect(Math.min(x, tip), y, Math.abs(tip - x), 1);
  box(ctx, tip, y, 1, 1, hears ? "#6fe9ff" : "#2a9fd0");
}

/** The quiz's flag on its pole. */
export const drawFlag = (ctx, { x, y }, t) => ctx.drawImage(sprites().flag[Math.floor(t * 2.4) % 2], x + 1, y - 22);

/* ---- visitors ---- */

/** A flying saucer, its lamps running around; x/y is its middle. */
export function drawSaucer(ctx, x, y, t) {
  drawSprite(ctx, sprites().ufo, x, y);
  UFO_LAMPS.forEach((column, i) => {
    const on = Math.floor(t * 9) % UFO_LAMPS.length === i;
    box(ctx, x - 12 + column + 1, y - 5 + UFO_LAMP_ROW, 2, 1, on ? "#ffd75e" : "#c77dff");
  });
}

/** What it catches cows with: a beam from below the saucer down to `foot`, `strength` 0 … 1. */
export function drawBeam(ctx, x, y, foot, strength, t, snap) {
  if (strength <= 0) return;
  ctx.fillStyle = "#b6ffe0";
  for (let j = 0; y + 5 + j < foot; j++) {
    const half = 3 + j * 0.16;
    ctx.globalAlpha = strength * (0.2 + 0.14 * Math.sin(j * 0.5 - t * 14));
    ctx.fillRect(snap(x - half), y + 5 + j, snap(half * 2), 1);
  }
  ctx.globalAlpha = 1;
}
