/* ====================================================================
   FARM DRAWINGS — what is behind the covers in the farm quiz's morph round
   --------------------------------------------------------------------
   Five things from around a farm that nobody finds beside the picture's
   frame, painted with the valley's own brush (src/components/farm/farmBrush.js):
   the same materials, six tones each, light from the upper left, and a line
   in the dark tone of whatever it runs along.
   A drawing is as high as the frame's opening has pixels of its own, so that
   its pixels are exactly as big as those of the frame around it.
   ==================================================================== */

import {
  ball,
  curve,
  darker,
  dot,
  lighter,
  limb,
  line,
  M,
  mixColours,
  outline,
  oval,
  poly,
  print,
  put,
  rect,
  sheet,
  tone,
} from "../src/components/farm/farmBrush.js";
import { lookOf } from "../src/components/farm/farmLooks.js";
import { png, seeded } from "./bake.mjs";

const W = 168;
const H = 112;
const SCALE = 5;

const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
/** A wave between -1 and 1 that doesn't repeat soon. */
const wavy = (x, seed) =>
  (Math.sin(x * 0.61 + seed) + Math.sin(x * 0.27 + seed * 2.3) + Math.sin(x * 1.13 + seed * 4.1)) / 3;

/* ---- what several of them stand in front of ---- */

/** Upright boards, each of another shade, with grain, knots and dark gaps between them. */
function boards(s, y0, y1, m, seed, { wide = 21, dark = 0.4 } = {}) {
  const rnd = seeded(seed);
  for (let x0 = -Math.floor(rnd() * 9), i = 0; x0 < s.w; i++) {
    const w = wide + Math.round((rnd() - 0.5) * 6);
    const shade = dark + (rnd() - 0.5) * 0.16;
    const phase = rnd() * 40;
    const knot = y0 + 8 + rnd() * (y1 - y0 - 16);
    const kx = x0 + w * (0.35 + rnd() * 0.3);
    rect(s, x0, y0, w, y1 - y0, (x, y) => {
      const edge = x - x0;
      if (edge === w - 1) return m + 5;
      if (edge === 0) return tone(m, shade - 0.22, x, y);
      if (edge === w - 2) return tone(m, shade + 0.22, x, y);
      const d = Math.hypot((x - kx) * 1.7, (y - knot) * 0.8);
      if (i % 2 && d < 2.4) return m + 4;
      // the grain runs around the knots
      const bend = i % 2 ? 5 / (1 + d * 0.25) : 0;
      const grain = Math.sin((edge + bend + wavy(y * 0.16, phase) * 1.6) * 1.9 + phase);
      return tone(m, shade + (grain > 0.72 ? 0.2 : grain < -0.8 ? -0.08 : 0), x, y);
    });
    x0 += w;
  }
}

/** A tuft of grass; the blades lean to both sides. */
function tuft(s, x, y, high, rnd, m = M.grass) {
  for (let i = 0; i < 6; i++) {
    const lean = (i - 2.5) * 1.5 + (rnd() - 0.5) * 2;
    const h = high * (0.6 + rnd() * 0.4);
    line(s, x + i * 1.2 - 3, y, x + i * 1.2 - 3 + lean, y - h, m + (i < 2 ? 1 : i < 4 ? 2 : 3));
  }
}

/** A daisy, seen from above. */
function daisy(s, x, y) {
  for (const [dx, dy] of [
    [-2, 0],
    [2, 0],
    [0, -2],
    [0, 2],
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ])
    dot(s, x + dx, y + dy, dx + dy > 1 ? M.cloth + 2 : M.cloth);
  dot(s, x, y, M.yellow + 2);
  dot(s, x - 1, y, M.yellow + 1);
  dot(s, x, y - 1, M.cloth + 1);
}

/** A tulip with its two leaves; y = the tips of its petals. */
function tulip(s, x, y, m) {
  const piece = sheet(s.w, s.h);
  limb(piece, [[x, y + 7, 0.7], [x, y + 19, 0.7]], () => M.green + 3); // prettier-ignore
  limb(piece, curve([[x, y + 19, 1.2], [x - 4, y + 14, 1.5], [x - 6, y + 9, 0.6]]), (px, py, side) => tone(M.green, 0.34 - side * 0.3, px, py)); // prettier-ignore
  limb(piece, curve([[x, y + 19, 1.2], [x + 4, y + 15, 1.5], [x + 5, y + 11, 0.6]]), (px, py, side) => tone(M.green, 0.56 - side * 0.3, px, py)); // prettier-ignore
  print(piece, ["1.2.3", "11233", "11233", "12233", "12334", ".234."], x - 2, y, {
    1: m + 1,
    2: m + 2,
    3: m + 3,
    4: m + 4,
  });
  dot(piece, x - 1, y + 1, m);
  dot(piece, x - 1, y + 2, m);
  outline(piece);
  put(s, piece, 0, 0);
}

/** Lay a piece onto the picture, its shade first: moved to the lower right, so many tones darker. */
function lay(s, piece, dx = 4, dy = 4, by = 2) {
  for (let y = 0; y < piece.h; y++)
    for (let x = 0; x < piece.w; x++) {
      if (!piece.px[y * piece.w + x]) continue;
      const i = (y + dy) * s.w + x + dx;
      if (y + dy < s.h && x + dx < s.w && !piece.px[(y + dy) * piece.w + x + dx]) s.px[i] = darker(s.px[i], by);
    }
  put(s, piece, 0, 0);
}

/* ---- 1: a watering can in front of the garden shed ---- */

function wateringCan() {
  const s = sheet(W, H);
  const rnd = seeded(41);
  boards(s, 0, 80, M.wood, 6, { dark: 0.52 });
  // light that falls onto the wall from the upper left
  rect(s, 0, 0, W, 80, (x, y) => (x + y * 1.4 < 74 + wavy(x * 0.3, 2) * 5 ? lighter(s.px[y * W + x]) : 0));
  // the ground: grass, and the bed in front of it
  rect(s, 0, 78, W, 34, (x, y) => tone(M.grass, 0.42 + (84 - y) * 0.04 + wavy(x * 0.7 + y, 3) * 0.12, x, y));
  rect(s, 0, 94, W, 18, (x, y) =>
    y > 96 + wavy(x * 0.4, 8) * 2 ? tone(M.soil, 0.36 + (y - 96) * 0.025 + wavy(x + y * 3, 5) * 0.2, x, y) : 0,
  );
  for (let x = -2; x < W + 4; x += 5 + rnd() * 3) tuft(s, x, 82 + rnd() * 2, 7 + rnd() * 4, rnd);
  for (let i = 0; i < 26; i++) {
    const [x, y] = [rnd() * W, 99 + rnd() * 12];
    dot(s, x, y, M.soil + (rnd() < 0.5 ? 0 : 4));
    dot(s, x + 1, y, M.soil + 1);
  }

  const can = sheet(W, H);
  const [cx, top, foot] = [74, 43, 96];
  const half = (y) => 25 + ((y - top) / (foot - top)) * 4;
  // the handle, behind the body where it begins
  limb(
    can,
    curve(
      [
        [92, 42, 2.6],
        [90, 22, 2.6],
        [71, 11, 2.8],
        [47, 17, 2.8],
        [36, 38, 2.8],
        [40, 62, 2.6],
        [49, 74, 2.4],
      ],
      9,
    ),
    (x, y, side) => tone(M.teal, 0.34 - side * 0.42, x, y),
  );
  // the spout
  limb(
    can,
    [
      [96, 84, 7],
      [118, 60, 4.4],
      [135, 33, 3.4],
    ],
    (x, y, side) => tone(M.teal, 0.42 - side * 0.44, x, y),
  );
  limb(
    can,
    [
      [98, 52, 1.6],
      [122, 53, 1.6],
    ],
    (x, y, side) => tone(M.teal, 0.5 - side * 0.4, x, y),
  );
  // the body: a tin drum that is a little wider at its foot
  oval(can, cx, foot, half(foot), 7, (x, y, dx) => tone(M.teal, 0.5 + dx * 0.45, x, y));
  rect(can, cx - 30, top, 61, foot - top + 1, (x, y) => {
    const dx = (x - cx) / half(y);
    if (Math.abs(dx) > 1) return 0;
    const sheen = dx > -0.72 && dx < -0.5 ? -0.24 : 0;
    const bounce = dx > 0.88 ? -0.16 : 0;
    return tone(M.teal, 0.36 + dx * 0.4 + dx * dx * 0.14 + sheen + bounce, x, y);
  });
  // two rings around it, and the one it stands on
  for (const y0 of [60, 82])
    for (let x = cx - 32; x <= cx + 32; x++) {
      const dx = (x - cx) / half(y0);
      if (Math.abs(dx) > 1) continue;
      const y = Math.round(y0 + Math.sqrt(1 - dx * dx) * 6);
      dot(can, x, y - 1, M.teal + (dx < 0.1 ? 0 : 1));
      dot(can, x, y, tone(M.teal, 0.36 + dx * 0.4, x, y));
      dot(can, x, y + 1, M.teal + (dx > 0.5 ? 5 : 4));
    }
  // the open top: rim, dark inside, water, and the half lid towards the spout
  oval(can, cx, top, 26, 8, (x, y, dx, dy) => tone(M.teal, 0.2 + dx * 0.3 + dy * 0.2, x, y));
  oval(can, cx, top, 23, 6, (x, y, dx, dy) =>
    dy > 0.05 ? tone(M.water, 0.5 - dy * 0.3 + dx * 0.2, x, y) : M.teal + 5,
  );
  oval(can, cx, top, 23, 6, (x, y, dx, dy) =>
    dx > 0.12 + dy * 0.1 ? tone(M.teal, 0.3 + dx * 0.35 + dy * 0.2, x, y) : 0,
  );
  line(can, cx + 3, top - 5, cx + 3, top + 6, M.teal + 4);
  // the rose at the end of the spout
  const rose = sheet(W, H);
  limb(
    rose,
    [
      [134, 34, 3.6],
      [141, 24, 8.2],
    ],
    (x, y, side) => tone(M.yellow, 0.42 - side * 0.4, x, y),
  );
  oval(rose, 144, 20.5, 9.5, 6, (x, y, dx, dy) => tone(M.yellow, 0.26 + dx * 0.25 + dy * 0.3, x, y));
  for (const [x, y] of [
    [138, 21],
    [142, 18],
    [146, 17],
    [150, 19],
    [141, 23],
    [145, 21],
    [149, 23],
    [145, 24.4],
  ])
    dot(rose, x, y, M.yellow + 5);
  outline(rose, true);
  outline(can, true);
  lay(s, can, 7, 3, 1);
  put(s, rose, 0, 0);
  // its shade on the ground
  oval(s, cx + 22, 103, 44, 4, (x, y) => (can.px[y * W + x] ? 0 : darker(s.px[y * W + x], 1)));
  put(s, can, 0, 0);
  put(s, rose, 0, 0);
  // the last drops
  for (const [x, y, long] of [
    [156, 22, 3],
    [160, 31, 4],
    [153, 36, 3],
    [163, 45, 4],
    [157, 52, 4],
    [161, 66, 5],
    [154, 72, 4],
    [164, 82, 4],
  ]) {
    line(s, x, y, x + 1, y + long, M.water + 1);
    dot(s, x + 1, y + long, M.water);
    dot(s, x + 2, y + long, M.water + 3);
    dot(s, x + 1, y + long + 1, M.water + 3);
  }
  // what it is there for
  for (const [x, y, m] of [
    [10, 86, M.pink],
    [25, 91, M.violet],
    [143, 90, M.orange],
    [157, 94, M.pink],
  ])
    tulip(s, x, y, m);
  return s;
}

/* ---- 2: a horseshoe on the barn's door ---- */

function horseshoe() {
  const s = sheet(W, H);
  boards(s, 0, H, M.barn, 14, { wide: 24, dark: 0.42 });
  // two battens, white as everywhere on the farm
  for (const y0 of [-3, 98]) {
    rect(s, 0, y0, W, 17, (x, y) => {
      const d = y - y0;
      if (d === 0 || d === 16) return M.trim + 5;
      return tone(M.trim, 0.16 + d * 0.03 + (Math.sin(d * 1.7 + wavy(x * 0.1, 4) * 2) > 0.8 ? 0.16 : 0), x, y);
    });
    rect(s, 0, y0 + 17, W, 3, (x, y) => darker(s.px[y * W + x], 2));
  }
  for (const x of [10, 58, 110, 158])
    for (const y of [7, 106]) {
      ball(s, x, y, 2, M.tin, 0.1);
      dot(s, x + 2, y + 2, M.trim + 4);
    }

  const shoe = sheet(W, H);
  // open towards the top, so that the luck stays in
  const [cx, cy] = [84, 55];
  const path = [];
  for (let a = -52; a <= 232; a += 4) {
    const r = (a * Math.PI) / 180;
    const arm = clamp(Math.abs(a - 90) / 142);
    path.push([cx + Math.cos(r) * (32 - arm * 3), cy + Math.sin(r) * (30 + arm * 2) - arm * 3, 9.4 - arm * 2.6]);
  }
  limb(shoe, path, (x, y, side) => {
    const angle = Math.atan2(y - cy, x - cx);
    const rust = wavy(x * 0.9 + y * 0.5, 7) + wavy(y * 1.3 - x * 0.4, 3);
    const f = 0.3 - side * 0.36 + (angle > -0.6 && angle < 1.6 ? 0.1 : 0);
    if (rust > 0.86) return tone(M.brick, f + 0.14, x, y);
    return tone(M.tin, f, x, y);
  });
  // the groove, and the holes for the nails in it
  const groove = (a, out = 0) => {
    const r = (a * Math.PI) / 180;
    const arm = clamp(Math.abs(a - 90) / 142);
    return [cx + Math.cos(r) * (33.5 + out - arm * 3), cy + Math.sin(r) * (31.5 + out + arm * 2) - arm * 3];
  };
  for (let a = -34; a <= 214; a += 1) {
    if (Math.abs(a - 90) < 17) continue;
    const [x, y] = groove(a);
    dot(shoe, x, y, M.tin + 4);
    const [u, v] = groove(a, 1.2);
    dot(shoe, u, v, M.tin + (a > 120 || a < 10 ? 1 : 2));
  }
  for (const a of [-26, -2, 22, 46, 134, 158, 182, 206]) {
    const [x, y] = groove(a);
    rect(shoe, x - 1, y - 1, 3, 3, M.tin + 5);
    dot(shoe, x - 1, y - 2, M.tin + 3);
    dot(shoe, x + 2, y + 2, M.tin);
  }
  outline(shoe, true);
  lay(s, shoe, 5, 6, 2);
  // the two nails it hangs on, bent upwards
  for (const [x, y] of [
    [66, 29],
    [104, 29],
  ]) {
    ball(s, x, y, 2.6, M.coal, 0.12);
    dot(s, x - 1, y - 1, M.coal);
    dot(s, x + 2, y + 3, M.tin + 4);
  }
  // somebody has put a few flowers behind it
  const sprig = sheet(W, H);
  for (const [points, m] of [
    [
      [
        [58, 30],
        [50, 22],
        [47, 12],
      ],
      M.green,
    ],
    [
      [
        [60, 28],
        [58, 18],
        [61, 8],
      ],
      M.green,
    ],
    [
      [
        [56, 32],
        [44, 29],
        [35, 22],
      ],
      M.green,
    ],
  ]) {
    limb(sprig, curve(points.map((p) => [...p, 0.7])), () => m + 3);
    for (const [x, y] of points.slice(1)) {
      ball(sprig, x - 3, y + 2, 2.4, m, 0.1, 1.6);
      ball(sprig, x + 3, y + 3, 2.4, m, 0.3, 1.6);
    }
  }
  for (const [x, y] of [
    [47, 11],
    [61, 7],
    [34, 21],
  ]) {
    for (const [dx, dy] of [
      [-3, 0],
      [3, 0],
      [0, -3],
      [0, 3],
      [-2, -2],
      [2, -2],
      [-2, 2],
      [2, 2],
    ])
      ball(sprig, x + dx, y + dy, 1.3, M.cloth, dx + dy > 0 ? 0.3 : 0);
    ball(sprig, x, y, 1.6, M.yellow, 0.2);
  }
  outline(sprig);
  lay(s, sprig, 2, 3, 1);
  put(s, shoe, 0, 0);
  for (const [x, y] of [
    [66, 29],
    [104, 29],
  ])
    ball(s, x, y, 2.6, M.coal, 0.12);
  return s;
}

/* ---- 3: a fried egg in its pan ---- */

function friedEgg() {
  const s = sheet(W, H);
  // the tablecloth
  rect(s, 0, 0, W, H, (x, y) => {
    const [a, b] = [Math.floor((x + 4) / 12) % 2, Math.floor((y + 3) / 12) % 2];
    const thread = (x + y) % 2 ? 0.04 : 0;
    if (a && b) return tone(M.red, 0.42 + thread, x, y);
    if (a || b) return (x + y) % 2 ? tone(M.red, 0.3, x, y) : M.cloth + 1;
    return tone(M.cloth, 0.14 + thread, x, y);
  });
  const pan = sheet(W, H);
  const [cx, cy, R] = [72, 57, 47];
  // the handle
  limb(
    pan,
    [
      [112, 45, 7],
      [128, 39, 5.4],
      [162, 27, 5.8],
    ],
    (x, y, side) => tone(M.coal, 0.36 - side * 0.4, x, y),
  );
  limb(
    pan,
    [
      [132, 37.6, 3.4],
      [158, 28.4, 3.8],
    ],
    (x, y, side) => tone(M.wood, 0.36 - side * 0.36, x, y),
  );
  oval(pan, 158, 28.4, 1.8, 1.8, M.coal + 5);
  // the pan: rim, wall, bottom
  oval(pan, cx, cy, R, R, (x, y, dx, dy) => tone(M.coal, 0.28 + (dx * 0.5 + dy * 0.6) * 0.42, x, y));
  oval(pan, cx, cy, R - 3, R - 3, (x, y, dx, dy) => tone(M.coal, 0.92 - (dx * 0.5 + dy * 0.6) * 0.42, x, y));
  oval(pan, cx + 0.6, cy + 1, R - 8, R - 8, (x, y, dx, dy) =>
    tone(
      M.coal,
      0.56 + (dx * 0.5 + dy * 0.6) * 0.3 + (Math.sin(Math.hypot(x - cx, y - cy) * 1.4) > 0.86 ? 0.12 : 0),
      x,
      y,
    ),
  );
  outline(pan, true);
  lay(s, pan, 5, 6, 2);

  // the egg: what runs apart first, then its thick white, then the yolk
  const egg = sheet(W, H);
  const [ex, ey] = [70, 58];
  const edge = (a, r, much, seed) =>
    r + Math.sin(a * 3 + seed) * much + Math.sin(a * 5 + seed * 2.1) * much * 0.6 + Math.sin(a * 2 - seed) * much * 0.7;
  const blob = (r, much, seed, paint) =>
    oval(egg, ex, ey, r + much * 2.5, r + much * 2.5, (x, y) => {
      const a = Math.atan2((y - ey) * 1.12, x - ex);
      const d = Math.hypot(x - ex, (y - ey) * 1.12) / edge(a, r, much, seed);
      return d > 1 ? 0 : paint(x, y, d, a);
    });
  blob(28, 2.6, 0.7, (x, y, d) =>
    d > 0.955
      ? tone(M.straw, 0.52 + wavy(x + y * 2, 4) * 0.3, x, y)
      : d > 0.9
        ? tone(M.straw, 0.14, x, y)
        : tone(M.cloth, 0.2 + (d - 0.6) * 0.2 + (x - ex + (y - ey)) * 0.004, x, y),
  );
  blob(18, 1.6, 2.4, (x, y, d) =>
    d > 0.93 && x + y > ex + ey ? M.cloth + 2 : tone(M.cloth, 0.02 + (x - ex + (y - ey)) * 0.006, x, y),
  );
  // bubbles where it was hot
  for (const [x, y, r] of [
    [50, 45, 2.2],
    [92, 66, 2.4],
    [57, 79, 2],
    [84, 38, 1.8],
    [46, 64, 1.6],
    [78, 83, 1.7],
  ]) {
    oval(egg, x, y, r, r, M.cloth + 2);
    oval(egg, x - 0.4, y - 0.4, r - 1, r - 1, M.cloth);
    dot(egg, x + r * 0.6, y + r * 0.6, M.cloth + 3);
  }
  outline(egg);
  lay(s, egg, 2, 2, 1);
  // the yolk
  const yolk = sheet(W, H);
  oval(yolk, 71, 56, 11.6, 11, (x, y, dx, dy) =>
    tone(M.orange, 0.2 + dx * 0.2 + dy * 0.3 + (dx * dx + dy * dy) * 0.12, x, y),
  );
  oval(yolk, 69.4, 54, 8.6, 7.8, (x, y, dx, dy) => tone(M.yellow, 0.3 + dx * 0.16 + dy * 0.24, x, y));
  oval(yolk, 66.4, 50.4, 3, 2, M.cloth);
  dot(yolk, 71, 50, M.yellow);
  dot(yolk, 72, 50, M.yellow);
  outline(yolk);
  lay(s, yolk, 1, 2, 2);
  // pepper and chives
  const rnd = seeded(8);
  for (let i = 0; i < 34; i++) {
    const a = rnd() * 6.3;
    const r = 13 + rnd() * 13;
    dot(s, ex + Math.cos(a) * r, ey + Math.sin(a) * r * 0.9, rnd() < 0.7 ? M.coal + 2 : M.bark + 3);
  }
  for (let i = 0; i < 11; i++) {
    const a = rnd() * 6.3;
    const r = 6 + rnd() * 20;
    const [x, y] = [ex + Math.cos(a) * r, ey + Math.sin(a) * r * 0.9];
    line(s, x, y, x + (rnd() < 0.5 ? 2 : 1), y + (rnd() < 0.5 ? 1 : -1), M.green + 2);
    dot(s, x, y, M.green + 1);
  }
  // a fork beside it
  const fork = sheet(W, H);
  for (const x of [139, 143, 147, 151]) limb(fork, [[x, 58, 1], [x, 74, 1]], (px, py, side) => tone(M.tin, 0.2 - side * 0.4, px, py)); // prettier-ignore
  oval(fork, 145, 77, 7.4, 6, (x, y, dx, dy) => tone(M.tin, 0.3 + dx * 0.36 + dy * 0.2, x, y));
  limb(
    fork,
    [
      [145, 80, 3],
      [145, 92, 2],
      [145, 116, 3.4],
    ],
    (x, y, side) => tone(M.tin, 0.3 - side * 0.42, x, y),
  );
  outline(fork);
  lay(s, fork, 3, 3, 2);
  return s;
}

/* ---- 4: a snail on a leaf of lettuce ---- */

function snail() {
  const s = sheet(W, H);
  const rnd = seeded(19);
  // the bed behind it, out of the light: leaves over leaves
  rect(s, 0, 0, W, H, (x, y) => tone(M.green, 0.92 - y * 0.0016, x, y));
  for (let i = 0; i < 46; i++) {
    const [x, y, r] = [rnd() * W, rnd() * 82, 10 + rnd() * 12];
    const turn = rnd() * 3;
    oval(s, x, y, r, r * 0.6, (px, py, dx, dy) => {
      const rib = Math.abs(dy - dx * Math.sin(turn) * 0.4) < 0.09;
      return tone(M.green, 0.6 + dx * 0.16 + dy * 0.24 + (i < 23 ? 0.16 : 0) + (rib ? -0.16 : 0), px, py);
    });
  }
  // the leaf it sits on: a wavy edge, ribs, light on its waves, and a hole that says who lives here
  const leaf = sheet(W, H);
  const rim = (x) => 84 + wavy(x * 0.62, 5) * 4 - Math.sin((x / W) * Math.PI) * 3;
  rect(leaf, 0, 70, W, H - 70, (x, y) => {
    const d = y - rim(x);
    if (d < 0) return 0;
    const curl = d < 5 ? -0.26 : 0;
    const wave = Math.sin(x * 0.16 + y * 0.09 + wavy(x * 0.2, 1) * 1.4) * 0.17;
    return tone(M.leaf, 0.3 + d * 0.012 + wave + curl, x, y);
  });
  for (const [x0, bend] of [
    [84, 0],
    [40, -30],
    [128, 30],
    [12, -26],
    [156, 26],
  ])
    limb(leaf, curve([[84 + (x0 - 84) * 0.5, 116, 2], [x0 - bend * 0.2, 100, 1.4], [x0 + bend * 0.2, 88, 0.6]]), (x, y, side) => tone(M.leaf, 0.06 - side * 0.24, x, y)); // prettier-ignore
  for (const [x, y, r] of [
    [146, 98, 6],
    [152, 93, 4],
    [23, 103, 4.4],
  ])
    oval(leaf, x, y, r, r * 0.8, M.green + 5);
  outline(leaf, true);
  put(s, leaf, 0, 0);

  const body = sheet(W, H);
  // foot, neck and head
  limb(
    body,
    curve(
      [
        [24, 90, 1.4],
        [44, 86, 4.6],
        [78, 83, 7],
        [108, 82, 7.4],
        [124, 74, 7.2],
        [133, 62, 7],
        [138, 55, 6.6],
      ],
      8,
    ),
    (x, y, side, far) => {
      const skin = (Math.sin(far * 1.1 - side * 5) + Math.sin(far * 0.5 - side * 8)) * 0.07;
      return tone(M.thatch, 0.34 - side * 0.36 + skin, x, y);
    },
  );
  // the edge of its foot
  limb(
    body,
    curve([
      [22, 91, 1.2],
      [50, 90, 2],
      [90, 90, 2.4],
      [118, 86, 2.2],
      [128, 79, 1.2],
    ]),
    (x, y, side) => tone(M.thatch, 0.16 - side * 0.4, x, y),
  );
  // the horns: two long ones with eyes, two short ones to feel its way
  for (const path of [
    [
      [136, 52, 2.2],
      [137, 38, 1.6],
      [134, 26, 1.4],
    ],
    [
      [141, 52, 2.2],
      [148, 40, 1.6],
      [153, 29, 1.4],
    ],
    [
      [143, 58, 1.6],
      [150, 57, 1.1],
      [153, 59, 1],
    ],
    [
      [142, 62, 1.5],
      [148, 64, 1],
      [150, 67, 0.9],
    ],
  ])
    limb(body, curve(path), (x, y, side) => tone(M.thatch, 0.3 - side * 0.4, x, y));
  for (const [x, y] of [
    [134, 25],
    [153, 28],
  ]) {
    ball(body, x, y, 3, M.thatch, 0.06);
    oval(body, x + 0.6, y, 1.6, 1.8, M.coal + 5);
    dot(body, x, y - 1, M.cloth);
  }
  // it smiles
  for (const [x, y] of [
    [136, 60],
    [137, 61],
    [138, 62],
    [139, 62],
    [140, 61],
    [141, 60],
  ])
    dot(body, x, y, M.thatch + 5);
  for (const [x, y] of [
    [133, 58],
    [134, 58],
    [133, 59],
    [134, 59],
  ])
    dot(body, x, y, M.red);
  outline(body, true);
  lay(s, body, 2, 4, 1);

  // the house: a spiral that gets wider with every turn, exactly in the middle of the picture
  const shell = sheet(W, H);
  const [cx, cy, R] = [84, 55, 35];
  const grow = Math.log(2.3); // so many times as wide after one turn
  oval(shell, cx, cy, R, R, (x, y) => {
    const [dx, dy] = [x - cx, y - cy];
    const r = Math.max(0.6, Math.hypot(dx, dy));
    const a = Math.atan2(dy, dx) - 0.35;
    const turns = Math.log(r / R) / grow - a / (2 * Math.PI);
    const across = turns - Math.floor(turns); // 0 at the inner seam … 1 at the outer one
    if (r < 4.2) return tone(M.thatch, 0.3 + dx * 0.06 + dy * 0.08, x, y);
    if (across < Math.max(0.05, 1.1 / r)) return M.bark + 4;
    // round like a tube: light on the side of each turn that looks up to the left
    const bulge = (across - 0.54) * 2;
    const [nx, ny] = [(dx / r) * bulge, (dy / r) * bulge];
    const stripe = r > 9 && Math.sin(a * 15 + turns * 3) > 0.8 ? 0.1 : 0;
    const f = 0.33 + nx * 0.3 + ny * 0.4 + stripe + (dx * 0.5 + dy * 0.7) * 0.004;
    const band = across > 0.36 && across < 0.52;
    return band ? tone(M.brick, f + 0.14, x, y) : tone(M.thatch, f, x, y);
  });
  // its mouth, over the neck
  outline(shell, true);
  lay(s, shell, 3, 4, 1);
  for (const [x, y] of [
    [64, 34],
    [66, 32],
    [68, 31],
    [63, 37],
  ])
    dot(s, x, y, M.cloth);
  // dew
  for (const [x, y, r] of [
    [36, 96, 2.4],
    [60, 104, 2],
    [112, 100, 2.2],
    [98, 95, 1.5],
  ]) {
    oval(s, x, y, r, r, (px, py, dx, dy) => tone(M.water, 0.3 - dy * 0.3 - dx * 0.1, px, py));
    dot(s, x - 1, y - 1, M.cloth);
    dot(s, x + 1, y + r + 1, M.leaf + 4);
  }
  return s;
}

/* ---- 5: rubber boots after the rain ---- */

function rubberBoots() {
  const s = sheet(W, H);
  const rnd = seeded(77);
  // the house: plaster, and stones where it stands in the wet
  rect(s, 0, 0, W, 76, (x, y) =>
    tone(M.plaster, 0.44 + (y > 48 ? (y - 48) * 0.012 : 0) + wavy(x * 0.4 + y * 0.9, 2) * 0.07, x, y),
  );
  for (let y = 50, row = 0; y < 76; y += 9, row++)
    for (let x = -8 + (row % 2) * 9; x < W; x += 18) {
      rect(s, x, y, 17, 8, (px, py) =>
        tone(M.stone, 0.42 + (px - x) * 0.012 + (py - y) * 0.03 + wavy(px + py * 2 + x, 5) * 0.08, px, py),
      );
      rect(s, x, y + 8, 18, 1, M.stone + 4);
      rect(s, x + 17, y, 1, 9, M.stone + 4);
      rect(s, x, y, 17, 1, M.stone + 1);
    }
  // its door, with a step
  const door = sheet(W, H);
  boards(door, 0, 72, M.teal, 31, { wide: 13, dark: 0.5 });
  rect(s, 112, 0, 48, 72, (x, y) =>
    x < 117 || x > 154 ? tone(M.trim, 0.3 + (x < 114 || x === 155 ? -0.2 : 0.1), x, y) : door.px[y * W + x],
  );
  for (const x of [111, 117, 154, 160]) rect(s, x, 0, 1, 72, M.trim + 5);
  rect(s, 118, 0, 3, 72, (x, y) => darker(s.px[y * W + x], 1));
  for (const y0 of [8, 54]) {
    rect(s, 118, y0, 25, 4, (x, y) => (y === y0 + 3 ? M.coal + 5 : tone(M.coal, 0.2 + (x - 118) * 0.02, x, y)));
    ball(s, 143, y0 + 1.5, 2.4, M.coal, 0.1);
  }
  ball(s, 149, 34, 2.6, M.yellow, 0.2);
  dot(s, 151, 37, M.teal + 5);
  dot(s, 150, 38, M.teal + 5);
  rect(s, 105, 72, 62, 9, (x, y) =>
    y === 72 ? M.stone : y > 78 ? M.stone + 4 : tone(M.stone, 0.2 + (y > 75 ? 0.36 : 0) + wavy(x, 3) * 0.08, x, y),
  );
  // the yard
  rect(s, 0, 76, W, 36, (x, y) =>
    s.px[y * W + x] ? 0 : tone(M.path, 0.46 - (y - 76) * 0.002 + wavy(x * 0.8 + y * 2.2, 7) * 0.13, x, y),
  );
  rect(s, 0, 76, 105, 1, M.path + 5);
  rect(s, 0, 77, 105, 1, M.path + 4);
  rect(s, 104, 81, 64, 2, (x, y) => M.path + 4 + (y === 81 ? 1 : 0));
  for (let x = 2; x < 104; x += 12 + rnd() * 9) tuft(s, x, 78, 8 + rnd() * 5, rnd);
  daisy(s, 30, 73);
  daisy(s, 95, 74);
  // … with a puddle in it
  const puddle = (x, y) => ((x - 80) / 80) ** 2 + ((y - 99) / 12.5) ** 2 + wavy(x * 0.34, 3) * 0.12;
  rect(s, 0, 80, W, 32, (x, y) => {
    const d = puddle(x, y);
    if (d > 1.13) return 0;
    if (d > 1) return y < 99 ? M.path + 4 : M.path + 1;
    if (d > 0.9 && y < 99) return M.water + 4;
    const ripple = Math.sin(y * 1.5 + wavy(x * 0.24, 1) * 1.7);
    return tone(M.water, 0.44 + (99 - y) * 0.02 + (ripple > 0.75 ? -0.22 : 0), x, y);
  });

  /** One boot from the side, its toe to the right: x = its heel, y = the ground, `dark` = how far it is from the light. */
  const boot = (x, foot, dark) => {
    const b = sheet(W, H);
    const top = foot - 71;
    const shape = curve(
      [
        [x + 1, top],
        [x + 2, foot - 36],
        [x + 2, foot - 24],
        [x, foot - 12],
        [x, foot - 4],
        [x + 57, foot - 4],
        [x + 57, foot - 11],
        [x + 51, foot - 18],
        [x + 39, foot - 22],
        [x + 31, foot - 28],
        [x + 29, foot - 38],
        [x + 31, top],
      ],
      8,
    );
    poly(b, shape, (px, py) => {
      const up = clamp((foot - 20 - py) / 14); // 1 = the leg, 0 = the foot
      const dx = ((px - x) / 30) * 2 - 1;
      const leg = 0.36 + dx * 0.36 + (dx > -0.7 && dx < -0.45 ? -0.3 : 0);
      const toe = 0.2 + (py - foot + 22) * 0.034 + clamp((px - x - 44) / 13) * 0.24 + (px - x < 12 ? 0.08 : 0);
      const crease = up > 0 && up < 1 ? Math.max(0, Math.sin((py - px * 0.36) * 1.25)) * 0.2 * (dx > -0.4 ? 1 : 0) : 0;
      return tone(M.yellow, dark + leg * up + toe * (1 - up) + crease, px, py);
    });
    // light on the toe, a seam above the sole, and the sole with its heel
    limb(b, [[x + 38, foot - 18, 1.1], [x + 47, foot - 15.5, 1.1]], () => (dark ? M.yellow + 1 : M.cloth)); // prettier-ignore
    rect(b, x, foot - 7, 58, 2, (px, py) =>
      b.px[py * W + px] ? tone(M.cloth, 0.16 + dark + (px - x) * 0.007, px, py) : 0,
    );
    rect(b, x - 1, foot - 5, 60, 4, (px, py) => M.coal + (py < foot - 3 ? 1 : 3));
    rect(b, x - 1, foot - 1, 17, 3, (px, py) => M.coal + (py < foot + 1 ? 3 : 4));
    for (let k = x + 21; k < x + 57; k += 5) rect(b, k, foot - 1, 3, 1, M.coal + 4);
    // its mouth: the rim, dark inside, and the loop to pull it on
    limb(b, curve([[x + 2, top + 8, 1.4], [x - 4, top + 3, 1.4], [x - 3, top - 4, 1.4], [x + 4, top - 4, 1.4]]), (px, py, side) => tone(M.cloth, dark + 0.3 - side * 0.3, px, py)); // prettier-ignore
    rect(b, x - 1, top, 34, 6, (px, py) => tone(M.cloth, dark + 0.12 + ((px - x) / 32) * 0.5, px, py));
    oval(b, x + 16, top + 5.6, 16.6, 3, (px, py, dx) => tone(M.cloth, dark + 0.2 + dx * 0.3, px, py));
    oval(b, x + 16, top, 16.6, 5, (px, py, dx, dy) => tone(M.cloth, dark + 0.1 + dx * 0.2 - dy * 0.1, px, py));
    oval(b, x + 16, top, 13.8, 3.2, (px, py, dx, dy) => (dy < -0.1 ? M.hollow + 4 : M.hollow + 3));
    return outline(b, true);
  };
  const behind = boot(74, 91, 0.16);
  const front = boot(38, 100, 0);
  /** What the puddle makes of it: upside down, darker, and torn into stripes by the ripples. */
  const mirror = (b, foot) => {
    for (let y = foot; y < H; y++)
      for (let x = 0; x < W; x++) {
        const shake = Math.round(Math.sin(y * 2.1) * 1.6 + Math.sin(y * 0.7 + 1) * 1.2);
        const c = b.px[(3 * foot - 2 * y - 4) * W + clamp(x + shake, 0, W - 1)];
        if (c && y % 4 !== 3 && puddle(x, y) < 0.97) s.px[y * W + x] = darker(c, 1);
      }
  };
  mirror(behind, 93);
  lay(s, behind, 6, 2, 1);
  mirror(front, 102);
  lay(s, front, 6, 2, 1);
  // rings where the last drops fall, and the drops
  for (const [x, y, r] of [
    [143, 97, 9],
    [20, 98, 8],
  ])
    for (let a = 0; a < 6.28; a += 0.05)
      for (const [far, c] of [
        [1, Math.sin(a) < 0 ? 0 : 1],
        [0.45, 1],
      ]) {
        const [px, py] = [Math.round(x + Math.cos(a) * r * far), Math.round(y + Math.sin(a) * r * far * 0.32)];
        if (puddle(px, py) < 0.95 && !front.px[py * W + px] && !behind.px[py * W + px]) dot(s, px, py, M.water + c);
      }
  for (let i = 0; i < 44; i++) {
    const [x, y] = [Math.floor(rnd() * W), Math.floor(rnd() * 92)];
    const long = 4 + Math.floor(rnd() * 4);
    const free = [0, long].every(
      (d) => !front.px[(y + d) * W + x - (d ? 2 : 0)] && !behind.px[(y + d) * W + x - (d ? 2 : 0)],
    );
    if (free) line(s, x, y, x - 2, y + long, M.water + (i % 3 ? 2 : 1));
  }
  return s;
}

/* ---- as files ---- */

/** Everything is painted as on a bright day in summer. */
const { own } = mixColours(lookOf("sunflower", false), false);

/** A sheet as a .png whose palette has only the colours that are in it. */
export function developed(s) {
  const used = [...new Set(s.px)].sort((a, b) => a - b);
  const hex = (v) =>
    Math.round(clamp(v, 0, 255))
      .toString(16)
      .padStart(2, "0");
  return png(
    Array.from({ length: s.h }, (_, y) => Array.from(s.px.subarray(y * s.w, (y + 1) * s.w), (c) => used.indexOf(c))),
    used.map((c) => `#${own[c].map(hex).join("")}`),
    SCALE,
  );
}

export const DRAWINGS = {
  "watering-can": wateringCan,
  horseshoe,
  "fried-egg": friedEgg,
  snail,
  "rubber-boots": rubberBoots,
};
