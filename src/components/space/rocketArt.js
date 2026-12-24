/* ====================================================================
   ROCKET ART — the rocket everybody travels in, and its crew
   --------------------------------------------------------------------
   Framework-free. A big sister of the rocket that stands on the pad of the
   base: with a porthole for every player, an alien at the wheel, and two
   boosters that are thrown off on the way. The players wear space suits in
   their own colour. Pictures are made on first use and then kept.

   In a rocket's own coordinates, 0/0 is where it stands on the pad: the
   middle of its foot. Lengths are art pixels.
   ==================================================================== */

import { bayer } from "../pixelArt.js";
import { shade } from "../pixelSprites.js";
import { sculpt } from "../scene/sculpt.js";
import { box, clamp, makeCanvas, pick, smooth, stamp } from "../scene/pixelTools.js";
import { COSMIC, EMBLEMS } from "./art.js";

/* ---- the rocket ---- */

/** Half the hull's width, and how high its nose and its tail are. */
const R = 32;
const NOSE = 42;
const TAIL = 30;
/** The fins stand on the pad, the hull ends this far above it. */
const LEGS = 9;
/** How far the fins reach out. */
const FIN = 21;
/** Above the nose: the antenna. */
const TOP = 9;
/** From one porthole to the next. */
const PITCH = 20;

/** How the portholes are spread, from the top row to the bottom one, for 0, 1, 2, … players. */
const ROWS = [
  [0, 2],
  [0, 1],
  [0, 2],
  [0, 3],
  [2, 2],
  [2, 3],
  [3, 3],
  [2, 3, 2],
  [2, 3, 3],
  [3, 3, 3],
  [2, 3, 3, 2],
  [2, 3, 3, 3],
  [3, 3, 3, 3],
];

/** Where a rocket is widest at its foot, and where its boosters hang. */
export const SPAN = R + FIN;
export const BOOSTER = { x: R + 4, y: -3 };
/** The nozzles: where the fire comes out, how wide it is. */
export const NOZZLE = { y: -4, w: 21, booster: 9 };

/**
 * A rocket for so many.
 * @returns {{key: string, rows: number[], h: number, high: number, seats: Array<{x: number, y: number}>}} `h` = the
 *   hull, `high` = from the pad to the tip of the nose, `seats` = the middles of the portholes, the lower ones first.
 */
export function rocketPlan(n) {
  const rows = ROWS[clamp(n, 0, ROWS.length - 1)];
  const belly = rows.length * PITCH;
  const seats = rows.flatMap((count, row) =>
    Array.from({ length: count }, (_, c) => ({
      x: (c - (count - 1) / 2) * PITCH,
      y: -(LEGS + TAIL + belly - (row + 0.5) * PITCH),
    })),
  );
  const h = NOSE + belly + TAIL;
  return { key: rows.join(""), rows, h, high: h + LEGS, seats: seats.sort((a, b) => b.y - a.y || a.x - b.x) };
}

/** Its outline: half the width, so far below the tip of the nose. */
const outline = (h) => (y) =>
  y < NOSE
    ? R * Math.sin(((y + 0.8) / NOSE) * (Math.PI / 2)) ** 0.9
    : R * (1 - 0.4 * smooth(h - TAIL - 4, h + 8, y) ** 1.25);

/** How dark a spot of something round is: lit from the left, a bit off the edge. */
const round = (side) => clamp(side < -0.36 ? (-0.36 - side) * 0.8 : (side + 0.36) * 0.72, 0, 1);

/** The name on the hull, while there is room for it. */
export const NAME = [
  " XXX  X   X XXX XXXXX",
  "X   X X   X  X     X ",
  "X   X X   X  X    X  ",
  "X X X X   X  X   X   ",
  "X  X  X   X  X  X    ",
  " XX X  XXX  XXX XXXXX",
];

const metalRing = (P, dx, dy, d) =>
  clamp(0.5 + ((dx * 0.55 + dy * 0.8) / d) * 0.55, 0, 1) * (P.metal.length > 4 ? 0.8 : 1);

/** A porthole's frame, and the light on its glass. */
function porthole(ctx, P, cx, cy, glassOnly) {
  for (let dy = -10; dy <= 10; dy++)
    for (let dx = -10; dx <= 10; dx++) {
      const d = Math.hypot(dx, dy);
      if (d > 10.4) continue;
      const [x, y] = [cx + dx, cy + dy];
      if (d > 9.7) {
        if (dx + dy > 3) box(ctx, x, y, 1, 1, P.hull[3]); // its shadow on the hull
      } else if (d > 7.7) box(ctx, x, y, 1, 1, pick(P.metal, metalRing(P, dx, dy, d), x, y));
      else if (!glassOnly) box(ctx, x, y, 1, 1, pick(["#2c55a8", "#173572", "#0c1c48"], 0.5 + (dx + dy) / 18, x, y));
    }
  // the light on the glass
  ctx.globalAlpha = glassOnly ? 0.75 : 0.45;
  for (const [x, y, w] of [
    [-5, -4, 1],
    [-5, -3, 1],
    [-4, -5, 2],
    [-2, -6, 2],
  ])
    box(ctx, cx + x, cy + y, w, 1, "#ffffff");
  ctx.globalAlpha = 1;
}

/** The fins at both sides, and the feet it stands on. */
function paintFins(ctx, P, cx, top, h) {
  const half = outline(h);
  const from = h - TAIL - 14;
  const foot = h + LEGS;
  for (let y = from; y < foot; y++) {
    const f = (y - from) / (foot - from);
    const out = R - 6 + (FIN + 6) * smooth(-0.35, 0.86, f) ** 1.5;
    const inner = y < h - 4 ? 0 : half(h) + (R + FIN - 8 - half(h)) * ((y - h + 4) / (LEGS + 4)) ** 0.62;
    for (let dx = Math.round(inner); dx <= out; dx++) {
      const edge = out - dx;
      const deep = clamp(1 - (dx - half(Math.min(y, h))) / FIN, 0, 1); // darker close to the hull
      box(ctx, cx - dx, top + y, 1, 1, edge < 1.2 ? P.red[0] : pick(P.red, 0.3 + deep * 0.62, dx, y));
      box(ctx, cx + dx, top + y, 1, 1, edge < 1.2 ? P.red[1] : pick(P.red, 0.62 + deep * 0.38, dx, y));
    }
  }
  for (const side of [-1, 1]) box(ctx, cx + side * (R + FIN - 4) - 4, top + foot - 2, 9, 2, P.metal[3]);
}

/** Everything but the fire, the boosters and the players. */
function paintRocket(plan, P) {
  const { h, rows } = plan;
  const w = SPAN * 2 + 3;
  const cx = (w - 1) / 2;
  const canvas = makeCanvas(w, TOP + plan.high);
  const ctx = canvas.getContext("2d");
  const half = outline(h);
  const top = TOP;
  // the antenna
  box(ctx, cx, 2, 1, TOP, P.metal[1]);
  box(ctx, cx - 1, 5, 3, 1, P.metal[2]);
  paintFins(ctx, P, cx, top, h);
  // the nozzle
  for (let y = 0; y < 6; y++) {
    const r = 9 + y * 0.6;
    for (let dx = -Math.round(r); dx <= r; dx++) box(ctx, cx + dx, top + h + y - 1, 1, 1, pick(P.metal.slice(2), round(dx / r), dx + 20, y));
  } // prettier-ignore
  const cap = Math.round(NOSE * 0.58); // the red part of the nose
  const belly = NOSE + rows.length * PITCH;
  for (let y = 0; y < h; y++) {
    const r = half(y);
    const seam = y === cap || y === belly + 7 || y === h - 5;
    const stripe = y === cap + 2 || (y > belly + 2 && y < belly + 6);
    const red = y < cap || y > h - 5;
    for (let dx = -Math.round(r); dx <= r; dx++) {
      const f = round(dx / Math.max(1, r));
      const x = cx + dx;
      const tones = seam ? P.metal.slice(1) : stripe ? [P.accent, shade(P.accent, -0.3)] : red ? P.red : P.hull;
      box(ctx, x, top + y, 1, 1, pick(tones, f, dx + 40, y));
    }
    // rivets
    if (y % PITCH === NOSE % PITCH && y > cap && y < belly + 4)
      for (const f of [-0.93, 0.93]) box(ctx, cx + f * r, top + y, 1, 1, P.metal[3]);
  }
  // the cockpit: a wide window, and somebody small and green in it
  const [vx, vy, vw, vh] = [cx - 13, top + cap + 5, 27, 10];
  for (let y = -1; y <= vh; y++)
    for (let x = -1; x <= vw; x++) {
      const cut = (y <= 0 || y >= vh - 1 ? 2 : 0) + (y < 0 || y >= vh ? 2 : 0);
      if (x < cut - 1 || x > vw - cut) continue;
      const frame = x < cut || x >= vw - cut || y < 0 || y >= vh;
      box(ctx, vx + x, vy + y, 1, 1, frame ? P.metal[x + y < 12 ? 1 : 3] : pick(["#3f79c8", "#1f4a94", "#12306a"], (x + y * 2) / 44, x, y));
    } // prettier-ignore
  stamp(ctx, EMBLEMS.alien.slice(1, 10), cx - 4, vy + 1, COSMIC);
  ctx.globalAlpha = 0.6;
  for (let i = 0; i < 5; i++) box(ctx, vx + 6 - i, vy + 1 + i, 2, 1, "#ffffff");
  ctx.globalAlpha = 1;
  // the fin in the middle, seen from the front
  for (let y = h - TAIL + 9; y < plan.high; y++) {
    const r = 1 + 2.6 * smooth(h - TAIL + 9, h, y);
    box(ctx, cx - r, top + y, r + 1, 1, P.red[0]);
    box(ctx, cx + 1, top + y, r, 1, P.red[2]);
  }
  if (!rows[0]) stamp(ctx, NAME, cx - 10, top + NOSE + 7, { X: P.red[1] });
  for (const { x, y } of plan.seats) porthole(ctx, P, cx + x, canvas.height + y, false);
  return canvas;
}

const memory = new Map();
const once = (key, make) => {
  let made = memory.get(key);
  if (!made) memory.set(key, (made = make()));
  return made;
};

/**
 * The rocket in two pictures: what lies behind the players' faces, and what lies in front of them.
 * Its foot is in the middle of the lower edge.
 */
export const rocket = (plan, P, night) =>
  once(`rocket-${plan.key}-${night}`, () => {
    const back = paintRocket(plan, P);
    const front = makeCanvas(back.width, back.height);
    const ctx = front.getContext("2d");
    for (const { x, y } of plan.seats) porthole(ctx, P, (back.width - 1) / 2 + x, back.height + y, true);
    return { back, front };
  });

/** One of the two boosters: 13 wide, its nozzle at the lower edge. */
export const booster = (P, night) =>
  once(`booster-${night}`, () => {
    const [w, h] = [13, 64];
    const canvas = makeCanvas(w, h);
    const ctx = canvas.getContext("2d");
    for (let y = 0; y < h; y++) {
      const nozzle = y > h - 5;
      const reach = nozzle ? 3 + (y - h + 5) * 0.5 : y < 12 ? 6 * Math.sin(((y + 0.8) / 12) * (Math.PI / 2)) ** 0.9 : 6;
      for (let dx = -Math.round(reach); dx <= reach; dx++) {
        const f = round(dx / Math.max(1, reach));
        const band = y === 12 || y === 34 || y === h - 6;
        const tones = nozzle || band ? P.metal.slice(2) : y < 12 || (y > 52 && y < 57) ? P.red : P.hull;
        box(ctx, 6 + dx, y, 1, 1, pick(tones, f, dx + 9, y));
      }
    }
    return canvas;
  });

/* ---- the crew ---- */

/** An astronaut's picture: this big, with the middle of the helmet here and the soles at the lower edge. */
export const SUIT = { w: 33, h: 34, head: [16.5, 9.5], jets: [10.5, 22.5] };

const WHITE = ["#ffffff", "#e6e9fb", "#b9bfe4", "#868dba"];
const PACK = ["#c3c9ee", "#8b92c4", "#5b6299"];
const SOLE = ["#7f86bd", "#525991", "#343a69"];

/** Hands, feet: per pose, seen from the front. */
const POSES = {
  stand: { hands: [[7.6, 24.4], [25.4, 24.4]], feet: [[12.4, 31], [20.6, 31]] },
  step0: { hands: [[8.6, 23], [24.6, 24.6]], feet: [[11, 30], [21.4, 31]] },
  step1: { hands: [[8.4, 24.6], [24.4, 23]], feet: [[11.6, 31], [22, 30]] },
  wave0: { hands: [[7.6, 24.4], [28.6, 9.5]], feet: [[12.4, 31], [20.6, 31]] },
  wave1: { hands: [[7.6, 24.4], [30, 13]], feet: [[12.4, 31], [20.6, 31]] },
  hop: { hands: [[5, 17], [28, 17]], feet: [[12, 29.6], [21, 29.6]] },
  fly: { hands: [[6, 26], [27, 26]], feet: [[14, 32], [19.4, 31]] },
}; // prettier-ignore

/**
 * Somebody in a space suit, without the head.
 * @param {string} color The player's.
 * @param {keyof typeof POSES} pose
 */
export const suit = (color, pose) =>
  once(`suit-${color}-${pose}`, () => {
    const { hands, feet } = POSES[pose];
    const own = [shade(color, 0.4), color, shade(color, -0.35)];
    const limbs = [
      // the bottles on the back
      { from: [10.5, 16, 2.6], to: [10.5, 22, 2.6], tones: PACK },
      { from: [22.5, 16, 2.6], to: [22.5, 22, 2.6], tones: PACK },
      ...feet.flatMap(([x, y], i) => [
        { from: [i ? 18.8 : 14.2, 24, 2.7], to: [x, y - 2.4, 2.3], tones: WHITE },
        { from: [x, y, 2.4], to: [x + (i ? 0.9 : -0.9), y + 0.4, 2.2], tones: SOLE },
      ]),
      { from: [16.5, 17, 5.2], to: [16.5, 23.4, 4.7], tones: WHITE },
      ...hands.flatMap(([x, y], i) => [
        { from: [i ? 21.2 : 11.8, 17.6, 2.4], to: [x, y, 2], tones: WHITE },
        { from: [x, y, 2.3], tones: own },
      ]),
    ];
    const canvas = sculpt(SUIT.w, SUIT.h, limbs);
    const ctx = canvas.getContext("2d");
    box(ctx, 12, 23, 9, 1, own[1]); // belt and chest in their colour
    box(ctx, 14, 19, 5, 3, own[2]);
    box(ctx, 14, 19, 3, 2, own[1]);
    box(ctx, 18, 19, 1, 1, "#6fe9ff");
    return canvas;
  });

/** The helmet: a ring for a face to look out of, with ear caps in the player's colour. 21×21, its middle at 10.5. */
export const helmet = (color) =>
  once(`helmet-${color}`, () => {
    const canvas = makeCanvas(21, 21);
    const ctx = canvas.getContext("2d");
    for (const x of [0, 18]) {
      box(ctx, x, 8, 3, 6, color);
      box(ctx, x, 8, 3, 1, shade(color, 0.4));
      box(ctx, x, 13, 3, 1, shade(color, -0.35));
    }
    for (let y = 0; y < 21; y++)
      for (let x = 0; x < 21; x++) {
        const [dx, dy] = [x - 10, y - 10];
        const d = Math.hypot(dx, dy);
        if (d > 9.7 || d <= 7.6) continue;
        box(ctx, x, y, 1, 1, pick(WHITE, clamp(0.42 + ((dx * 0.5 + dy * 0.8) / d) * 0.5, 0, 1), x, y));
      }
    ctx.globalAlpha = 0.75;
    for (const [x, y, w] of [[5, 6, 1], [5, 7, 1], [6, 5, 2], [8, 4, 2]]) box(ctx, x, y, w, 1, "#ffffff"); // prettier-ignore
    return canvas;
  });

/** The little fire under a jet pack, or a rocket's: `x`/`y` = the middle of the nozzle. */
export function drawFire(ctx, x, y, w, long, tones, t, snap) {
  for (let i = 0; i < long; i++) {
    const f = i / long;
    // it bulges a little, then it gets thinner; the edge flickers
    const half = (w / 2) * (0.82 + 0.4 * Math.sin(Math.min(1, f * 2.4) * Math.PI) * 0.6) * (1 - f) ** 0.62;
    const lick = Math.sin(t * 47 + i * 0.9) * 0.5 + Math.sin(t * 31 + i * 0.37) * 0.6;
    for (const [k, color] of [
      [1, tones[2]],
      [0.72, tones[1]],
      [0.42 * (1 - f * 0.8), tones[0]],
    ]) {
      const r = half * k + (k === 1 ? lick * 0.5 : 0);
      if (r < 0.35) continue;
      ctx.fillStyle = color;
      ctx.fillRect(snap(x - r), snap(y + i), Math.max(1, snap(r * 2)), 1);
    }
  }
}

/** A puff of smoke: how big, and how much fire there still is in it (0 … 2). */
export const puff = (r, heat, night) =>
  once(`puff-${r}-${heat}-${night}`, () => {
    const tones = [
      night
        ? ["#f4ecff", "#d9d2f0", "#b1add6", "#8486b6", "#5f6496"]
        : ["#ffffff", "#f6f7fd", "#e4e8f5", "#cbd2e8", "#b3bcda"],
      ["#fff1c9", "#ffcf8a", "#f59a72", "#b8779a", "#75699c"],
      ["#fffbe0", "#ffe08a", "#ffb04a", "#f5773f", "#b6496a"],
    ][heat];
    const size = r * 2 + 3;
    const canvas = makeCanvas(size, size);
    const ctx = canvas.getContext("2d");
    const mid = r + 1;
    // one big ball in the middle and a crown of small ones, each with a light side of its own
    const n = r < 5 ? 0 : 7;
    const balls = [
      ...Array.from({ length: n }, (_, i) => {
        const a = (i / n) * Math.PI * 2 + r * 0.7;
        const own = r * (0.36 + 0.1 * Math.sin(i * 2.4 + r));
        return [mid + Math.cos(a) * (r - own), mid + Math.sin(a) * (r - own), own];
      }).sort((a, b) => b[1] - a[1]),
      [mid, mid, n ? r * 0.7 : r],
    ];
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const hit = balls.findLast(([bx, by, br]) => Math.hypot(x - bx, y - by) <= br);
        if (!hit) continue;
        const [bx, by, br] = hit;
        const dark =
          0.4 + ((x - mid) * 0.3 + (y - mid) * 0.6) / (r * 2) + ((x - bx) * 0.25 + (y - by) * 0.6) / (br * 3);
        box(ctx, x, y, 1, 1, tones[clamp(Math.floor(dark * 4 + bayer(x, y)), 0, 4)]);
      }
    return canvas;
  });
