/* ====================================================================
   SCENERY PAINTER — the still parts of the winter scene
   --------------------------------------------------------------------
   Framework-free. Paints sky, mountains, village, fir tree and snowman
   once for a given size and theme, and reports where the windows,
   chimneys and fairy lights ended up, so winterScene.js can bring them to
   life. Gradients are dithered between a few flat colours, the way an old
   console would have done it.

   Sizes are in art pixels; `u` is the shorter screen side, so the same
   picture composes on a TV and on a phone. The middle stays calm because
   the game sits on top of it.
   ==================================================================== */

import { bayer } from "../pixelArt.js";
import { FESTIVE } from "../pixelSprites.js";
import { ball, box, clamp, makeCanvas, paintPixels, pick, ramp, seeded, stamp } from "../scene/pixelTools.js";
import { ORNAMENTS } from "./art.js";

export const NIGHT = {
  sky: ["#050a1c", "#0a1734", "#142d56", "#264674", "#3a5a8e"],
  disc: ["#fffdf0", "#f8eec8", "#e0cf95"],
  crater: "#eadba6",
  peakLit: ["#7496ca", "#35568c"],
  peakShade: ["#1b2f55", "#27426f"],
  hill: ["#43679f", "#2a477a"],
  hillCrest: "#6d92c9",
  ground: ["#5f86bd", "#3d6199", "#27447a"],
  groundCrest: "#b5cdee",
  print: "#33558c",
  farPine: ["#1a335c", "#25426f", "#2f5083"],
  pine: ["#0a1d2c", "#12343f", "#1d4f4d"],
  snow: ["#f1f7ff", "#bfd4f1", "#86a8d8", "#5b7fb5"],
  walls: [
    ["#7a4048", "#552d39"],
    ["#5f5080", "#43395f"],
    ["#4a628e", "#34466b"],
    ["#795a44", "#543f33"],
  ],
  stone: ["#6a7ca3", "#4b5a7d"],
  slate: "#2c3b5e",
  brick: "#6d3d48",
  door: "#3b2130",
  glass: "#1f2745",
  lit: "#ffcf5c",
  litHot: "#fff1bd",
  litDim: "#d99a3a",
  bars: "#94602c",
  warm: "#f3b653",
  fir: ["#06211b", "#0c382a", "#135039", "#1f7350"],
  smoke: "#a9bfe0",
  smokeAlpha: 0.5,
  flakeColors: ["#7f9ccb", "#c5d8f3", "#ffffff"],
};

export const DAY = {
  sky: ["#86bde8", "#a9d2f1", "#cbe4f7", "#e6f1fb", "#fdf1e4"],
  disc: ["#fffef8", "#fff6d8", "#ffeeb8"],
  crater: null,
  peakLit: ["#ffffff", "#e2edf7"],
  peakShade: ["#b4cee6", "#d5e3f1"],
  hill: ["#eaf3fb", "#cbddee"],
  hillCrest: "#ffffff",
  ground: ["#ffffff", "#f1f7fd", "#d8e6f4"],
  groundCrest: "#ffffff",
  print: "#c3d7ea",
  farPine: ["#7ba3a6", "#8fb5b5", "#a9c9c7"],
  pine: ["#1b4d3c", "#2b6b4e", "#478c67"],
  snow: ["#ffffff", "#dbe8f5", "#b3cbe4", "#93b2d3"],
  walls: [
    ["#c05b46", "#994434"],
    ["#d39a55", "#ad783d"],
    ["#6a8bb4", "#4f6d94"],
    ["#a8714d", "#85563a"],
  ],
  stone: ["#c9c4bb", "#a39d93"],
  slate: "#7188a6",
  brick: "#a14d3f",
  door: "#7f1d1d",
  glass: "#4c5f80",
  lit: "#ffd977",
  litHot: "#fff4cf",
  litDim: "#e9b456",
  bars: "#a9743a",
  warm: "#ffe9b8",
  fir: ["#0e3d2b", "#17573c", "#22734e", "#379264"],
  smoke: "#ffffff",
  smokeAlpha: 0.75,
  flakeColors: ["#ffffff", "#ffffff", "#ffffff"],
};

/** Fairy-light colours as [on, off]. */
const BULBS = [
  ["#ff5a5a", "#5b1a22"],
  ["#ffd34d", "#5c481c"],
  ["#6cc8ff", "#1d4260"],
  ["#ff9be0", "#5c2a4a"],
];
const BAUBLES = ["#e23b3b", "#f2b632", "#5aa9f0", "#c86be0", "#f5f5f5"];

/* ---- sky and land ----
   All of it goes on beyond the left edge of the screen, for whoever comes flying from there
   (journeyPainter.js): `x0` is where the picture starts, seen from that edge. */

export function paintSky(ctx, scene, x0 = 0, width = scene.W) {
  const { H, P, moon } = scene;
  const sky = ramp(P.sky, 15);
  const disc = ramp(P.disc, 5);
  paintPixels(ctx, width, H, (px, y) => {
    const x = px + x0;
    const dx = x - moon.x;
    const dy = y - moon.y;
    const d = Math.hypot(dx, dy);
    if (d <= moon.r) return pick(disc, 0.25 + (dy - dx * 0.4) / (moon.r * 2.4), x, y);
    const halo = Math.max(0, 1 - (d - moon.r) / (moon.r * 5.5)) ** 2 * 0.45;
    return pick(sky, y / (H * 0.74) + halo, x, y);
  });
  if (P.crater && !x0)
    for (const [cx, cy, cr] of [
      [-0.35, -0.2, 0.2],
      [0.3, 0.25, 0.27],
      [-0.15, 0.5, 0.14],
      [0.35, -0.42, 0.12],
    ])
      ball(ctx, Math.round(moon.x + cx * moon.r), Math.round(moon.y + cy * moon.r), Math.round(cr * moon.r), [
        P.crater,
      ]);
}

function scatterStars({ W, H, moon }, rnd) {
  const n = Math.round((W * H) / 1100);
  return Array.from({ length: n }, (_, i) => ({
    x: Math.floor(rnd() * W),
    y: Math.floor(rnd() ** 1.3 * H * 0.62),
    phase: rnd() * 6.3,
    speed: 0.3 + rnd() * 1.1,
    big: i % 13 === 0,
    color: ["#ffffff", "#cfe0ff", "#ffeec2"][Math.floor(rnd() * 3)],
  })).filter((s) => Math.hypot(s.x - moon.x, s.y - moon.y) > moon.r * 1.7);
}

/**
 * Raise mountains and the far hill in front of them.
 * @param {object} land `rough` = little steps along the crests, one for every column of the picture.
 * @returns {number[]} the hill's skyline, for things to stand on
 */
export function raiseLand(ctx, { W, H, u, P, moon }, { peaks: found, rough, x0 = 0 }) {
  const width = rough.length;
  const foot = H * 0.72;
  const peaks = found.map((p) => ({
    ...p,
    top: rough.map((step, i) => Math.round(foot - p.h * (1 - Math.abs(i + x0 - p.x) / p.w) + step)),
  }));
  const hillTop = Array.from({ length: width }, (_, i) => {
    const f = (i + x0) / W;
    const wave = 0.02 * Math.sin(f * 6.3 + 0.8) + 0.01 * Math.sin(f * 15 + 2) - 0.05 * Math.abs(f - 0.5);
    return Math.round(H * 0.772 + u * wave);
  });
  const lit = ramp(P.peakLit, 7);
  const shade = ramp(P.peakShade, 7);
  const hill = ramp(P.hill, 8);
  const crest = ramp([P.hillCrest, P.hillCrest], 2)[0];
  paintPixels(ctx, width, H, (i, y) => {
    const x = i + x0;
    if (y >= hillTop[i]) {
      const depth = y - hillTop[i];
      return depth === 0 ? crest : pick(hill, depth / (H * 0.15), x, y);
    }
    const peak = peaks.find((p) => y >= p.top[i]);
    if (!peak) return 0;
    const down = y - (foot - peak.h);
    const side = moon.x > peak.x ? 1 : -1; // the moonlit flank
    const wobble = Math.sin(y * 0.52 + peak.seed) * 1.6 + Math.sin(y * 0.21 + peak.seed * 2) * 2.6;
    return pick((x - peak.x - wobble + side * down * 0.16) * side > 0 ? lit : shade, down / (peak.h * 1.35), x, y);
  });
  return hillTop;
}

const crests = (n, rnd) => Array.from({ length: n }, () => (rnd() < 0.3 ? 1 : 0));

/** The low peaks stand in front of the high ones. */
const byHeight = (peaks) => peaks.sort((a, b) => a.h - b.h);

/** Mountains and the far hill of a whole screen; returns the hill's skyline. */
function paintFarLand(ctx, scene, rnd) {
  const { W, u } = scene;
  const count = Math.max(4, Math.round(W / (u * 0.19)));
  const rough = crests(W, rnd);
  scene.peaks = byHeight(
    Array.from({ length: count }, (_, i) => {
      const x = ((i + 0.5 + (rnd() - 0.5) * 0.6) / count) * W;
      const edge = Math.abs(x / W - 0.5) * 2; // lower towards the middle
      const h = u * (0.075 + 0.11 * edge * edge + rnd() * 0.05);
      return { x, h, w: h * (1.5 + rnd() * 0.6), seed: rnd() * 9 };
    }),
  );
  return raiseLand(ctx, scene, { peaks: scene.peaks, rough });
}

/**
 * The same mountains and hill as they go on to the west, `width` art pixels up to the edge of the
 * screen. Whatever stands at the edge there has its other half here.
 */
export function paintFarWest(ctx, scene, width, rnd) {
  const { u } = scene;
  const more = [];
  for (let x = -u * 0.2; x > -width - u * 0.2; x -= u * (0.13 + rnd() * 0.12)) {
    const h = u * (0.09 + rnd() * 0.12);
    const w = h * (1.5 + rnd() * 0.6);
    if (x + w < 0) more.push({ x, h, w, seed: rnd() * 9 });
  }
  const peaks = byHeight([...scene.peaks, ...more]);
  return raiseLand(ctx, scene, { peaks, rough: crests(width, rnd), x0: -width });
}

/** How high the snow lies at x (an art pixel, also beyond the edges of the screen). */
export const groundLine = ({ W, H, u }, x) => {
  const f = x / W;
  return Math.round(H * 0.888 + u * (0.018 * Math.sin(f * 5 + 3.6) + 0.007 * Math.sin(f * 14)));
};

/** The snowy foreground below its skyline `groundTop`. */
export function paintGround(ctx, { H, u, P }, groundTop, x0 = 0) {
  const snow = ramp(P.ground, 12);
  const crest = ramp([P.groundCrest, P.groundCrest], 2)[0];
  paintPixels(ctx, groundTop.length, H, (i, y) => {
    const depth = y - groundTop[i];
    if (depth < 0) return 0;
    const x = i + x0;
    if (depth === 0 || (depth === 1 && (((x * 7) % 5) + 5) % 5 < 2)) return crest;
    // soft drifts across the snow
    const drift = 0.09 * Math.sin(x * 0.045 + depth * 0.22) + 0.05 * Math.sin(x * 0.11 - depth * 0.3);
    return pick(snow, depth / Math.max(u * 0.12, H - groundTop[i]) + drift, x, y);
  });
}

/** A small fir. `tones` are dark, middle, light; `snow` is optional. */
export function pine(ctx, x, base, h, tones, snow, sun = 1) {
  const [dark, middle, light] = tones;
  const half = h * 0.36;
  const tier = Math.max(3, Math.round(h / 4));
  box(ctx, x, base - 2, h > 14 ? 2 : 1, 3, dark);
  for (let i = 0; i < h - 1; i++) {
    const local = (i % tier) / tier;
    const w = Math.floor(((i / h) * 0.68 + local * 0.32) * half);
    const y = base - h + i;
    box(ctx, x - w, y, w * 2 + 1, 1, middle);
    const dim = Math.ceil(w * 0.9);
    box(ctx, sun > 0 ? x - w : x + w - dim + 1, y, dim, 1, dark); // the side away from the light
    if (w > 1) box(ctx, sun > 0 ? x + w - 1 : x - w, y, 2, 1, light);
    if (snow && (i % tier === tier - 1 || i < 2)) {
      box(ctx, x - w, y, w * 2 + 1, 1, snow[1]);
      box(ctx, sun > 0 ? x : x - w, y, w + 1, 1, snow[0]);
    }
  }
}

/* ---- the village ---- */

export function addWindow(ctx, { P, windows }, x, y, w, h, rnd) {
  box(ctx, x - 1, y - 1, w + 2, h + 2, P.bars);
  box(ctx, x - 1, y + h + 1, w + 2, 1, P.snow[0]); // snow on the sill
  box(ctx, x, y, w, h, P.glass);
  windows.push({ x: Math.round(x), y: Math.round(y), w, h, r: rnd() });
}

export function addChimney(ctx, { P, chimneys }, x, y, h) {
  box(ctx, x, y - h, 5, h + 2, P.brick);
  box(ctx, x + 3, y - h, 2, h + 2, P.walls[0][1]);
  box(ctx, x - 1, y - h - 2, 7, 2, P.snow[0]);
  chimneys.push({ x: Math.round(x) + 2, y: Math.round(y - h - 3) });
}

export const addLight = ({ lights }, x, y, i, r, size = 1) =>
  lights.push({
    x: Math.round(x),
    y: Math.round(y),
    on: BULBS[i % BULBS.length][0],
    off: BULBS[i % BULBS.length][1],
    r,
    size,
  });

/** A house seen from its gable end, fairy lights along the roof. */
export function gableHouse(ctx, scene, x, base, w, h, [wall, dark], rnd) {
  const { P } = scene;
  const mid = x + (w - 1) / 2;
  const roof = Math.round(w / 2);
  const top = base - h;
  addChimney(ctx, scene, x + Math.round(w * 0.66), top - Math.round(roof * 0.35), Math.round(roof * 0.55));
  for (let i = 0; i <= roof; i++) {
    const half = (w / 2) * (1 - i / roof);
    box(ctx, mid - half, top - i, half * 2 + 1, 1, wall);
  }
  box(ctx, x, top, w, h + 5, wall);
  for (let y = 2; y < h; y += 3) box(ctx, x, top + y, w, 1, dark); // planks
  const door = Math.round(h * 0.6);
  box(ctx, mid - 3, base - door - 1, 7, door + 6, P.bars);
  box(ctx, mid - 2, base - door, 5, door + 5, P.door);
  box(ctx, mid - 1, base - door + 2, 3, 3, "#1f7a43"); // wreath
  box(ctx, mid, base - door + 3, 1, 1, "#e23b3b");
  const pane = w > 23 ? 4 : 3;
  addWindow(ctx, scene, x + 3, top + 3, pane, pane, rnd);
  addWindow(ctx, scene, x + w - 3 - pane, top + 3, pane, pane, rnd);
  addWindow(ctx, scene, mid - 1, top - Math.round(roof * 0.42), 3, 3, rnd);
  for (let i = -3; i <= roof + 2; i++) {
    const half = (w / 2) * (1 - i / roof);
    box(ctx, mid - half - 3, top - i, 4, 1, P.snow[i < -1 ? 2 : 0]);
    box(ctx, mid + half, top - i, 4, 1, P.snow[i < -1 ? 2 : 1]);
    if (i >= -1 && i < roof - 1 && i % 3 === 0) {
      addLight(scene, mid - half + 1, top - i + 1, i / 3 + 1, rnd());
      addLight(scene, mid + half - 1, top - i + 1, i / 3 + 3, rnd());
    }
  }
}

/** The long side of a house or a church nave: one big snowy roof. */
export function longHouse(ctx, scene, x, base, w, h, [wall, dark], rnd, church = false) {
  const { P } = scene;
  const top = base - h;
  const roof = Math.round(h * 0.95);
  if (!church) addChimney(ctx, scene, x + Math.round(w * 0.22), top - roof + 2, 5);
  box(ctx, x, top, w, h + 5, wall);
  if (!church) for (let y = 2; y < h; y += 3) box(ctx, x, top + y, w, 1, dark);
  box(ctx, x + w - 2, top, 2, h + 5, dark);
  if (church) {
    for (let i = x + 4; i < x + w - 4; i += 6) addWindow(ctx, scene, i, top + 4, 2, 6, rnd);
  } else {
    const door = Math.round(h * 0.6);
    box(ctx, x + w * 0.62 - 1, base - door - 1, 7, door + 6, P.bars);
    box(ctx, x + w * 0.62, base - door, 5, door + 5, P.door);
    for (let i = x + 3; i < x + w * 0.62 - 6; i += 7) addWindow(ctx, scene, i, top + 4, 4, 4, rnd);
  }
  for (let i = -1; i < roof; i++) {
    const inset = Math.round(i * 0.5);
    const tone = i < 1 ? 2 : i < roof * 0.4 ? 1 : 0;
    box(ctx, x - 3 + inset, top - i, w + 6 - inset * 2, 1, P.snow[tone]);
  }
  for (let i = 0; i < w + 4; i += 3) {
    box(ctx, x - 2 + i, top + 2, 1, i % 2 ? 1 : 2, P.snow[1]); // icicles
    if (!church) addLight(scene, x - 1 + i, top + 2, i / 3, rnd());
  }
}

export function church(ctx, scene, x, base, k, rnd) {
  const { P } = scene;
  const nave = Math.round(24 * k);
  const tw = Math.round(6 * k) * 2 + 1;
  const th = Math.round(34 * k);
  const spire = Math.round(24 * k);
  longHouse(ctx, scene, x + tw - 2, base, nave, Math.round(15 * k), P.stone, rnd, true);
  const mid = x + (tw - 1) / 2;
  const top = base - th;
  box(ctx, x, top, tw, th + 5, P.stone[0]);
  box(ctx, x + tw - 3, top, 3, th + 5, P.stone[1]);
  for (let i = 0; i < spire; i++) {
    const half = Math.round((tw / 2 + 1) * (1 - i / spire));
    box(ctx, mid - half, top - i, half * 2 + 1, 1, P.slate);
    box(ctx, mid - half, top - i, Math.max(1, half), 1, P.snow[i < 2 ? 1 : 0]);
  }
  box(ctx, x - 2, top, tw + 4, 2, P.snow[0]);
  box(ctx, mid, top - spire - 5, 1, 6, "#ffd34d"); // a cross on top
  box(ctx, mid - 1, top - spire - 3, 3, 1, "#ffd34d");
  addWindow(ctx, scene, mid - 1, top + 5, 3, 4, rnd); // belfry
  ball(ctx, mid, top + Math.round(th * 0.5), 2, [P.litHot]); // clock
  box(ctx, mid, top + Math.round(th * 0.5) - 1, 1, 2, P.door);
  box(ctx, mid - 3, base - 9, 7, 14, P.bars);
  box(ctx, mid - 2, base - 8, 5, 13, P.door);
}

/** Warm light falling out of the windows onto the snow. */
export function paintGlow(ctx, { windows, P, H }, groundTop) {
  for (const w of windows) {
    const cx = w.x + w.w / 2;
    const y0 = groundTop[clamp(Math.round(cx), 0, groundTop.length - 1)] + 1;
    if (y0 - w.y > 26) continue; // attics and belfries are too high up
    ctx.globalAlpha = 0.7;
    for (let dy = 0; dy < 9; dy++) {
      const half = w.w * 0.6 + dy * 0.5;
      for (let x = Math.round(cx - half); x <= cx + half; x++)
        if (y0 + dy < H && bayer(x, y0 + dy) < 0.55 * (1 - dy / 9)) box(ctx, x, y0 + dy, 1, 1, P.warm);
    }
    ctx.globalAlpha = 1;
  }
}

/* ---- the foreground ---- */

function snowman(ctx, { P, u }, cx, base) {
  const [r1, r2, r3] = [0.064, 0.047, 0.036].map((f) => Math.round(u * f));
  const c1 = base - r1 + 1;
  const c2 = Math.round(c1 - r1 * 0.72 - r2 * 0.62);
  const c3 = Math.round(c2 - r2 * 0.7 - r3 * 0.62);
  const tones = P.snow;
  // twig arms, one of them waving
  const arm = (dir, lift) => {
    for (let i = 0; i < r2 * 1.15; i++)
      box(ctx, cx + dir * (r2 * 0.8 + i), c2 - 2 - Math.round(i * lift), 1, 1, FESTIVE.B);
    const hx = cx + dir * (r2 * 0.8 + r2 * 1.1);
    const hy = c2 - 2 - Math.round(r2 * 1.1 * lift);
    box(ctx, hx, hy - 3, 1, 3, FESTIVE.B);
    box(ctx, hx + dir * 2, hy - 1, 2, 1, FESTIVE.B);
  };
  arm(-1, 0.25);
  arm(1, 0.95);
  ball(ctx, cx, c1, r1, tones);
  ball(ctx, cx, c2, r2, tones);
  ball(ctx, cx, c3, r3, tones);
  for (let i = 0; i < 3; i++) box(ctx, cx + 1, c2 - r2 * 0.35 + i * r2 * 0.5, 2, 2, FESTIVE.K);
  // scarf with a hanging end
  const neck = Math.round(c3 + r3 * 0.72);
  box(ctx, cx - r3 + 1, neck, r3 * 2 - 1, 3, FESTIVE.R);
  box(ctx, cx - r3 + 1, neck + 2, r3 * 2 - 1, 1, FESTIVE.r);
  for (let i = 0; i < r2; i++) box(ctx, cx - r3 * 0.6, neck + 3 + i, 4, 1, i % 4 < 2 ? FESTIVE.R : FESTIVE.W);
  // face
  box(ctx, cx - r3 * 0.35, c3 - 3, 2, 2, FESTIVE.K);
  box(ctx, cx + r3 * 0.4, c3 - 3, 2, 2, FESTIVE.K);
  box(ctx, cx + 1, c3, 3, 2, FESTIVE.O);
  box(ctx, cx + 4, c3 + 1, 3, 1, FESTIVE.O);
  for (const [dx, dy] of [
    [-2, 3],
    [0, 4],
    [2, 4],
    [4, 3],
  ])
    box(ctx, cx + dx, c3 + dy, 1, 1, FESTIVE.K);
  // top hat with snow on the brim
  const brim = c3 - Math.round(r3 * 0.72);
  const hatW = Math.round(r3 * 0.68);
  const hatH = Math.round(r3 * 1.15);
  box(ctx, cx - hatW, brim - hatH, hatW * 2 + 1, hatH, "#262b3d");
  box(ctx, cx - hatW, brim - hatH, 2, hatH, "#3b4260");
  box(ctx, cx - hatW, brim - 3, hatW * 2 + 1, 2, FESTIVE.R);
  box(ctx, cx - hatW - 3, brim - 1, hatW * 2 + 7, 2, "#262b3d");
  box(ctx, cx - hatW - 3, brim - 2, 3, 1, tones[0]);
  box(ctx, cx - hatW, brim - hatH - 1, hatW * 2, 1, tones[0]);
}

/**
 * The big fir, `reach` = half its width. Decorated, its bulbs and star are brought
 * to life by sceneryLife.js.
 */
export function firTree(ctx, scene, cx, base, h, rnd, { decorated = true, reach = h * 0.355 } = {}) {
  const { P } = scene;
  const tiers = 6;
  const top = base - h;
  const leaves = h * 0.95;
  box(ctx, cx - 3, base - h * 0.07, 7, h * 0.07 + 1, FESTIVE.B);
  box(ctx, cx + 2, base - h * 0.07, 2, h * 0.07 + 1, "#4f2e14");
  const shape = Array.from({ length: tiers }, (_, t) => {
    const w = reach * ((t + 1) / tiers) ** 0.86;
    const y0 = top + leaves * (t / tiers) * 0.92;
    const y1 = top + leaves * Math.min(1, ((t + 1) / tiers) ** 0.95 + 0.03);
    // branches: scalloped, and drooping towards the tips
    const hem = (dx) => y1 + (Math.abs(dx) / w) ** 2 * 3 - Math.abs(Math.sin(dx * 0.55 + t * 1.7)) * 2.8;
    return { w, y0, y1, hem, half: (y) => w * (0.26 + 0.74 * clamp((y - y0) / (y1 - y0), 0, 1) ** 1.15) };
  });
  for (let t = tiers - 1; t >= 0; t--) {
    const { w, y0, y1, hem, half } = shape[t];
    if (t < tiers - 1)
      for (let dx = Math.round(-w * 0.92); dx <= w * 0.92; dx++) box(ctx, cx + dx, hem(dx) + 1, 1, 3, P.fir[0]);
    for (let y = Math.round(y0); y <= y1 + 3; y++) {
      const reachHere = half(y);
      for (let dx = Math.round(-reachHere); dx <= reachHere; dx++) {
        const left = hem(dx) - y;
        if (left < 0) continue;
        const speck = rnd();
        let color;
        if (left < 2 && speck > 0.18) color = P.snow[dx < w * 0.25 ? 0 : 1];
        else {
          const light = 0.6 - (dx / w) * 0.45 - ((y - y0) / (y1 - y0)) * 0.25 + (speck - 0.5) * 0.35;
          color = P.fir[clamp(Math.floor(light * 3 + bayer(cx + dx, y)), 0, 3)];
        }
        box(ctx, cx + dx, y, 1, 1, color);
      }
    }
  }
  if (!decorated) return;
  shape.forEach(({ w, y0, y1, hem }, t) => {
    // one string of lights per tier, sagging in the middle
    const y = y0 + (y1 - y0) * 0.66;
    const span = w * 0.72;
    const gap = Math.max(4, h * 0.05);
    let n = t * 2;
    for (let dx = -span; dx <= span; dx += gap)
      addLight(scene, cx + dx, y + (1 - (dx / span) ** 2) * h * 0.02 - 1, n++, rnd(), h > 90 ? 2 : 1);
    // baubles at the branch tips
    const spots = t % 2 ? [-0.82, -0.3, 0.3, 0.82] : [-0.6, 0, 0.6];
    spots.forEach((f, i) => {
      const x = Math.round(cx + f * w);
      const by = Math.round(hem(f * w));
      const color = BAUBLES[(i * 2 + t) % BAUBLES.length];
      box(ctx, x, by - 1, 1, 1, FESTIVE.Y);
      box(ctx, x - 1, by, 3, 3, color);
      box(ctx, x - 1, by, 1, 1, "#ffffff");
    });
  });
  stamp(ctx, ORNAMENTS.star, cx - 4, Math.round(top) - 6);
  scene.treeStar = { x: cx, y: Math.round(top) - 3 };
}

/* ---- for the minigames between the rounds ---- */

/**
 * A winter night to play in front of: sky, moon, mountains and a hazy wood, and in
 * front of them snow to stand on, `ground` high; with a `village` behind it.
 * @returns {{canvas, stars, moon, P, windows, chimneys, lights}} What moves in it is
 *   drawn by sceneryLife.js.
 */
export function paintNight(W, H, { ground = 0, village = false } = {}) {
  const u = Math.min(W, H);
  const rnd = seeded(41);
  const P = NIGHT;
  const canvas = makeCanvas(W, H);
  const ctx = canvas.getContext("2d");
  const moon = { x: Math.round(W * 0.84), y: Math.round(H * 0.2), r: Math.round(u * 0.085) };
  const scene = { W, H, u, P, canvas, moon, windows: [], chimneys: [], lights: [], treeStar: null };
  paintSky(ctx, scene);
  scene.stars = scatterStars(scene, rnd).filter((s) => s.y < H * 0.5);
  const hillTop = paintFarLand(ctx, scene, rnd);
  for (let x = 1; x < W; x += 2 + Math.floor(rnd() * 5))
    pine(ctx, x, hillTop[x] + 1 + Math.floor(rnd() * 4), Math.round(5 + rnd() * 7), P.farPine);
  if (!ground) return scene;

  const groundTop = Array.from({ length: W }, (_, x) => Math.round(H - ground + 0.8 * Math.sin(x * 0.05 + 1)));
  const horizon = H - ground + 1;
  const k = clamp(H / 110, 1, 1.7);
  if (village) {
    const size = (n) => Math.round(n * k);
    for (let x = size(5), i = 0; x < W - size(24); i++) {
      const w = size(8 + rnd() * 2) * 2 + 1;
      if (i % 3 === 2) longHouse(ctx, scene, x, horizon, w + size(8), size(10), P.walls[i % 4], rnd);
      else gableHouse(ctx, scene, x, horizon, w, size(11), P.walls[i % 4], rnd);
      x += w + size(i % 3 === 2 ? 20 : 12 + rnd() * 16);
      pine(ctx, x - size(6), horizon, size(14 + rnd() * 6), P.pine, P.snow, -1);
    }
  }
  paintGround(ctx, scene, groundTop);
  return scene;
}

/** Snowy roofs to fly over: a strip of S × h art pixels that repeats sideways. */
export function paintRoofs(S, h) {
  const rnd = seeded(12);
  const canvas = makeCanvas(S, h);
  const ctx = canvas.getContext("2d");
  const P = NIGHT;
  const scene = { P, canvas, windows: [], chimneys: [], lights: [] };
  const firs = (gap, low, high) => {
    for (let x = 6 + rnd() * gap; x < S - 8; x += gap * (0.6 + rnd()))
      pine(ctx, Math.round(x), h + 1, Math.round(h * (low + rnd() * (high - low))), P.pine, P.snow, -1);
  };
  firs(9, 0.4, 0.75);
  for (let x = 4, i = 0; ; i++) {
    const w = Math.round(h * (0.32 + rnd() * 0.1)) * 2 + 1;
    if (x + w > S - 5) break;
    gableHouse(ctx, scene, Math.round(x), h + Math.round(h * 0.2), w, Math.round(h * 0.42), P.walls[i % 4], rnd);
    x += w + h * (0.5 + rnd() * 0.9);
  }
  firs(26, 0.3, 0.5);
  return scene;
}

/* ---- the whole picture ---- */

/** How big houses and firs are on a screen whose shorter side is `u`. */
export const scaleOf = (u) => clamp(u / 270, 0.72, 1.5);

/** The fir at the left edge of the screen (its place in `u`, its size), half of which stands beyond it. */
export const EDGE_FIR = [0.03, 30];

/**
 * Paint the scenery for a screen of W×H art pixels.
 * @param {number} W
 * @param {number} H
 * @param {boolean} night Night for the dark theme, day for the light one.
 * @returns canvases (`back` = sky, `front` = land, transparent above it, which consists of
 *   `far` = the mountains and `near` = the village) plus the things to animate: stars, windows,
 *   chimneys, lights, treeStar, moon.
 */
export function paintScenery(W, H, night) {
  const u = Math.min(W, H);
  const rnd = seeded(24);
  const P = night ? NIGHT : DAY;
  const [back, far, near, front] = Array.from({ length: 4 }, () => makeCanvas(W, H));
  const moon = { x: Math.round(W * 0.8), y: Math.round(H * 0.21), r: Math.round(u * 0.06) };
  const scene = { W, H, u, night, P, back, far, near, front, moon };
  Object.assign(scene, { windows: [], chimneys: [], lights: [], treeStar: null });
  paintSky(back.getContext("2d"), scene);
  scene.stars = scatterStars(scene, rnd);

  const behind = far.getContext("2d");
  const ctx = near.getContext("2d");
  const hillTop = paintFarLand(behind, scene, rnd);
  const groundTop = Array.from({ length: W }, (_, x) => groundLine(scene, x));
  const groundAt = (x) => groundTop[clamp(Math.round(x), 0, W - 1)];

  // a hazy forest along the far hill, thinning out towards the middle
  for (let x = 1; x < W; x += 2 + Math.floor(rnd() * 5)) {
    const edge = Math.abs(x / W - 0.5) * 2;
    if (rnd() < 0.16 + edge * 0.9)
      pine(behind, x, hillTop[x] + 1 + Math.floor(rnd() * 4), Math.round(5 + rnd() * 4 + edge * 5), P.farPine);
  }
  // firs between the houses, then the houses themselves, a few firs in front
  const k = scaleOf(u);
  const firs = (spots) => {
    for (const [from, size] of spots) {
      const x = Math.round(from < 0 ? W + from * u : from * u);
      pine(ctx, x, groundAt(x) + 2, Math.round(size * k), P.pine, P.snow, x < moon.x ? 1 : -1);
    }
  };
  firs([
    EDGE_FIR,
    [0.1, 24],
    [0.24, 29],
    [0.45, 21],
    [0.52, 15],
    [-0.62, 17],
    [-0.55, 24],
    [-0.33, 31],
    [-0.26, 25],
    [-0.02, 34],
  ]);
  const size = (n) => Math.round(n * k);
  gableHouse(ctx, scene, size(76), groundAt(size(76)) + 1, size(13) * 2 + 1, size(15), P.walls[0], rnd);
  if (W > H * 0.9) longHouse(ctx, scene, size(112), groundAt(size(118)) + 1, size(34), size(13), P.walls[1], rnd);
  church(ctx, scene, W - size(142), groundAt(W - size(125)) + 1, k, rnd);
  firs([
    [0.27, 15],
    [0.39, 12],
    [-0.39, 14],
  ]);
  paintGround(ctx, scene, groundTop);
  paintGlow(ctx, scene, groundTop);

  // footprints from the tree to the snowman
  const manX = Math.round(u * 0.14);
  const treeX = Math.round(W - u * 0.16);
  for (let x = manX + u * 0.1, i = 0; x < treeX - u * 0.14; x += 4, i++)
    box(ctx, x, groundAt(x) + u * 0.055 + Math.sin(x * 0.035) * u * 0.012 + (i % 2) * 2, 2, 1, P.print);
  snowman(ctx, scene, manX, Math.round(H * 0.958));
  const treeH = Math.round(u * 0.44);
  const treeBase = Math.round(H * 0.968);
  firTree(ctx, scene, treeX, treeBase, treeH, rnd);
  // presents
  const wrap = (R, r, Y, y) => ({ ...FESTIVE, R, r, Y, y });
  stamp(ctx, ORNAMENTS.gift, treeX - Math.round(treeH * 0.34), treeBase - 6, wrap("#2f7de0", "#1f5cae", "#ffffff"));
  stamp(ctx, ORNAMENTS.gift, treeX - Math.round(treeH * 0.2), treeBase - 4);
  stamp(ctx, ORNAMENTS.gift, treeX + Math.round(treeH * 0.1), treeBase - 5, wrap("#8d55d6", "#6a3bab", "#ffe28a"));

  const both = front.getContext("2d");
  both.drawImage(far, 0, 0);
  both.drawImage(near, 0, 0);
  return scene;
}
