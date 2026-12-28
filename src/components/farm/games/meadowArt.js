/* ====================================================================
   MEADOW ART — the farm above the mine
   --------------------------------------------------------------------
   Framework-free. What can be seen of the world before everybody falls into
   the earth: hills, the barn, a tree, the meadow, a winding tower, a way down
   for everybody, and the hill of the mole. It is the day of the round (see
   year.js), so there are blossoms on it, or leaves, or snow.
   ==================================================================== */

import { shade } from "../../pixelSprites.js";
import {
  TAU,
  ball,
  box,
  clamp,
  makeCanvas,
  pack,
  paintPixels,
  pick,
  ramp,
  rgb,
  seeded,
  valueNoise,
  withOutline,
} from "../../scene/pixelTools.js";
import { BARN, TIN, TRIM, WOOD } from "../palette.js";
import { mix, paintSky, snowOn, sprout, strew } from "./year.js";

/** Some way off, but not as far as the hills. */
const yonder = (P) => (hex) => mix(P.dim(hex), P.sky[3], P.night ? 0.06 : 0.14);

/** The barn with its silo, 52 × 37: its front looks to the left, into the light. */
function paintBarn(P) {
  const tint = yonder(P);
  const [front, seam, side, dark, trim] = [BARN[1], "#bf4a32", BARN[2], BARN[3], TRIM].map(tint);
  const roof = [["#cbb0a0", "#b69888"], ["#957a70", "#7e635b"]].map((plane) => plane.map(tint)); // prettier-ignore
  const tin = [TIN[0], TIN[1], TIN[1], TIN[2], TIN[2], TIN[3]].map(tint);
  const canvas = makeCanvas(50, 35);
  const ctx = canvas.getContext("2d");
  for (let y = 0; y < 35; y++) {
    const r = [1, 3, 4, 4][y] ?? 5;
    const hoop = y > 5 && y % 5 === 1 ? 1 : 0;
    for (let d = -r; d <= r; d++) box(ctx, 43 + d, y, 1, 1, tin[Math.min(5, Math.floor(((d + 5) / 11) * 6) + hoop)]);
  }
  const half = (y) => [1, 3, 5, 7, 8, 8, 9, 9][y] ?? 10; // the roof is bent on both sides
  for (let y = 0; y < 28; y++) {
    const x = 10 - half(y);
    const long = half(y) * 2 + 1;
    for (let k = 0; k < 19; k++) {
      const tile = roof[y < 4 ? 0 : 1][(k + y * 2) % 5 ? 0 : 1];
      box(ctx, x + long + k, 7 + y, 1, 1, y < 9 ? tile : y === 9 || k % 4 === 3 ? dark : side);
    }
    box(ctx, x, 7 + y, long, 1, front);
    for (let k = 2; k < 21; k += 4) if (k > x && k < x + long) box(ctx, k, 7 + y, 1, 1, seam);
    const edge = y < 9 ? 2 : 1;
    for (const at of [x, x + long - edge]) box(ctx, at, 7 + y, edge, 1, trim);
  }
  for (const x of [24, 32]) {
    box(ctx, x, 20, 5, 6, trim);
    box(ctx, x + 1, 21, 3, 4, P.lamp ? P.lamp[2] : dark);
  }
  // the hayloft, and the door
  box(ctx, 8, 13, 5, 6, trim);
  box(ctx, 9, 14, 3, 4, P.lamp ? P.lamp[1] : dark);
  box(ctx, 4, 22, 13, 13, trim);
  box(ctx, 5, 23, 11, 12, dark);
  for (let k = 0; k < 11; k++) for (const x of [5 + k, 15 - k]) box(ctx, x, 23 + k, 1, 1, trim);
  return snowOn(withOutline(canvas, tint("#5b2320")), P);
}

/** The crown of a tree that is 4 wide: clumps of leaves, `[x, y, size]`, from the back to the front. */
const CROWN = [
  ...[[2, 0.92, 0.88], [1.2, 1.25, 0.72], [2.85, 1.3, 0.74], [0.78, 1.95, 0.7], [3.22, 2, 0.7]],
  ...[[2.1, 1.7, 0.8], [1.45, 2.3, 0.72], [2.62, 2.4, 0.74]],
]; // prettier-ignore
/** A tree as the season has made it, four times as wide as `r`. */
function paintTree(r, tones, P) {
  const [w, h] = [r * 4, Math.round(r * 4.5)];
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext("2d");
  const bark = [WOOD[2], WOOD[3], WOOD[4]].map(yonder(P));
  for (let y = Math.round(r * 2.4); y < h; y++) {
    const wide = y > h - 3 ? 3 : 2;
    box(ctx, r * 2 - wide, y, wide * 2, 1, bark[1]);
    box(ctx, r * 2 - wide, y, 1, 1, bark[0]);
    box(ctx, r * 2 + wide - 2, y, 2, 1, bark[2]);
  }
  const noise = valueNoise(seeded(12), 32);
  const leaves = ramp(tones.map((hex) => mix(hex, P.sky[3], P.night ? 0.06 : 0.1)), 9); // prettier-ignore
  paintPixels(ctx, w, h, (px, py) => {
    const [x, y] = [(px + 0.5) / r, (py + 0.5) / r];
    const rough = noise(px / 2.2, py / 2.2) - 0.5;
    for (const [cx, cy, size] of CROWN.toReversed()) {
      const [dx, dy] = [(x - cx) / size, (y - cy) / size];
      if (dx * dx + dy * dy > 1 + rough * 0.6) continue;
      return pick(leaves, clamp(0.28 + dx * 0.17 + dy * 0.27 + y * 0.07 + rough * 0.34, 0, 1), px, py);
    }
    return 0;
  });
  return snowOn(withOutline(canvas, mix(tones[4], P.sky[3], 0.08)), P);
}

/** Clouds, where neither the tower nor the tree is in their way (see paintSky). */
const CLOUDS = [[0.03, 0.16, 22], [0.53, 0.05, 32], [0.75, 0, 24]]; // prettier-ignore

/**
 * The hills behind the farm and the meadow in front of it.
 * @param {object} ctx Row 0 is the grass; what is above it has negative rows.
 * @param {number} W
 * @param {number} sky How many rows there are above the grass.
 * @param {object} P The day (see dayOf).
 */
export function paintMeadow(ctx, W, sky, P) {
  const rnd = seeded(41);
  const picture = makeCanvas(W, sky + 5);
  const pc = picture.getContext("2d");
  pc.drawImage(paintSky(W, sky, P, CLOUDS), 0, 0);
  const land = makeCanvas(W, sky);
  const lc = land.getContext("2d");

  // far away: hills with small trees on them
  const ridge = (x) => Math.round(sky - 17 - 6 * Math.sin(x / 41 + 1) - 3 * Math.sin(x / 17));
  const hills = ramp(P.hills, 6);
  for (let k = 0; k < W / 19; k++) {
    const x = Math.round((k + rnd() * 0.8) * 19);
    const r = 3 + Math.round(rnd() * 2);
    const leaves = P.trees[k % P.trees.length].slice(1).map(P.far);
    for (const [dx, up] of [[-2, 0], [2, 1]]) ball(lc, x + dx, ridge(x) - up, r - up, leaves, -1); // prettier-ignore
  }
  paintPixels(lc, W, sky, (x, y) => {
    const deep = y - ridge(x);
    if (deep < 0) return 0;
    // (somebody has ploughed a part of it)
    const field = Math.sin(x / 33 + 2) > 0.25 && deep > 2 && Math.floor((x + deep * 3) / 4) % 2 ? 0.16 : 0;
    return pick(hills, deep / 20 + field, x, y);
  });
  snowOn(land, P);

  // nearer: the end of the meadow with a fence, the barn and a tree
  const edge = (x) => Math.round(sky - 11 - 1.6 * Math.sin(x / 23 + 0.5));
  const barn = paintBarn(P);
  const bx = Math.round(W * 0.61);
  lc.drawImage(barn, bx, edge(bx + 20) - barn.height + 3);
  const near = ramp([P.grass[1], P.grass[2], P.grass[2], P.grass[3]], 6);
  paintPixels(lc, W, sky, (x, y) => (y < edge(x) ? 0 : pick(near, (y - edge(x)) / 14, x, y)));
  const fence = makeCanvas(W, sky);
  const fc = fence.getContext("2d");
  const [rail, post] = [TRIM, "#d9c39c"].map(yonder(P));
  for (let x = 0; x < W; x++) {
    if (x > bx - 8 && x < bx + 57) continue;
    const foot = edge(x) + 1;
    for (const up of [3, 6]) box(fc, x, foot - up, 1, 1, up > 3 ? rail : post);
    if (x % 9 === 4) box(fc, x, foot - 8, 2, 8, rail);
    if (x % 9 === 5) box(fc, x, foot - 7, 1, 7, post);
  }
  lc.drawImage(snowOn(fence, P), 0, 0);
  if (W > 230) {
    const tree = paintTree(Math.round(Math.min(10, sky / 5.5)), P.trees[0], P);
    lc.drawImage(tree, Math.round(W * 0.88 - tree.width / 2), sky - 5 - tree.height);
  }
  pc.drawImage(land, 0, 0);

  // right in front of us: blades of grass (or a cover of snow), and what comes out of it
  const [tip, light, mid] = P.grass;
  const foot = P.grass[P.cold ? 3 : 4];
  for (let x = 0; x < W; x++) {
    const high = 5 + Math.round(Math.sin(x / 13) * 1.2 + rnd() * (P.snowy ? 0.7 : 2));
    box(pc, x, sky - high, 1, high, mid);
    box(pc, x, sky - high, 1, 1 + Math.round(rnd()), rnd() < (P.cold ? 0.8 : 0.4) ? tip : light);
    box(pc, x, sky - 1, 1, 2 + Math.round(rnd() * 2), foot);
  }
  strew(pc, W, sky - 8, sky - 2, W / 9, P, rnd);
  for (let k = 0; k < W / 9; k++) sprout(pc, Math.floor(((k * 0.618) % 1) * W), sky - 2 - Math.floor(rnd() * 4), P, k);
  ctx.drawImage(picture, 0, -sky);
}

/** The winding tower, 50 × 54; its wheel turns by itself (`wheels`, with their middle at `hub`). */
export function paintTower(P) {
  const { dim } = P;
  const wood = WOOD.map(dim);
  const canvas = makeCanvas(48, 52);
  const ctx = canvas.getContext("2d");
  const beam = (x0, y0, x1, y1, w = 3) => {
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0));
    for (let k = 0; k <= n; k++) {
      const [x, y] = [x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n];
      box(ctx, x, y, w, 1, wood[2]);
      box(ctx, x, y, 1, 1, wood[0]);
      box(ctx, x + w - 1, y, 1, 1, wood[3]);
    }
  };
  // the hut of the winch, with a red roof
  box(ctx, 28, 33, 18, 18, dim("#d8a468"));
  for (let k = 0; k < 18; k += 4) box(ctx, 28 + k, 33, 1, 18, wood[2]);
  box(ctx, 41, 33, 5, 18, dim("#a9713c"));
  box(ctx, 32, 39, 6, 6, P.lamp ? P.lamp[1] : "#5a86a0");
  box(ctx, 34, 39, 1, 6, wood[3]);
  box(ctx, 32, 41, 6, 1, wood[3]);
  for (let k = 0; k < 8; k++) box(ctx, 26 + k * 1.1, 32 - k, 22 - k * 2.2, 1, dim(BARN[k % 3 ? 1 : 2]));
  beam(4, 51, 10, 9);
  beam(24, 51, 17, 9);
  beam(8, 36, 22, 24, 2);
  beam(21, 36, 9, 24, 2);
  beam(28, 45, 17, 12, 2);
  box(ctx, 5, 37, 20, 2, wood[1]);
  box(ctx, 5, 39, 20, 1, wood[3]);
  box(ctx, 7, 21, 15, 2, wood[1]);
  box(ctx, 7, 23, 15, 1, wood[3]);
  const rim = [TIN[1], TIN[3]].map(dim);
  const wheels = [0, 1, 2, 3].map((f) => {
    const wheel = makeCanvas(17, 17);
    const wc = wheel.getContext("2d");
    for (let k = 0; k < 6; k++) {
      const a = (k / 6 + f / 24) * TAU;
      for (let d = 0; d < 7; d += 0.6) box(wc, 8 + Math.cos(a) * d, 8 + Math.sin(a) * d, 1, 1, rim[1]);
    }
    for (let a = 0; a < TAU; a += 0.1) box(wc, 8 + Math.cos(a) * 7, 8 + Math.sin(a) * 7, 1, 1, rim[0]);
    box(wc, 7, 7, 3, 3, rim[0]);
    return withOutline(wheel, dim("#3b2a22"));
  });
  return { tower: snowOn(withOutline(canvas, dim("#3f2414")), P), wheels, hub: [16, 10] };
}

/**
 * The ways down, over shafts that are `wide`: for everybody a frame with a pulley and a flag in their color (wide + 10
 * × 32, the grass at 31), and for all of them the same trapdoor, shut and open (wide + 4 × 14, the grass at 1).
 * `slim` = the frames are narrower by 4, because the next one stands right beside it.
 */
export function paintHatches(colors, wide, P, slim) {
  const { dim } = P;
  const wood = WOOD.map(dim);
  const line = dim("#3f2414");
  const long = wide + (slim ? 4 : 8);
  const mid = Math.floor(long / 2);
  const canvas = makeCanvas(long, 30);
  const ctx = canvas.getContext("2d");
  const post = slim ? 2 : 3;
  for (const x of [1, long - 1 - post]) {
    box(ctx, x, 5, post, 25, wood[1]);
    box(ctx, x + post - 1, 5, 1, 25, wood[x > 1 ? 3 : 2]);
  }
  for (let k = 0; k < (slim ? 0 : 5); k++) {
    box(ctx, 4 + k, 11 - k, 2, 1, wood[3]);
    box(ctx, long - 6 - k, 11 - k, 2, 1, wood[3]);
  }
  box(ctx, 0, 3, long, 3, wood[1]);
  box(ctx, 0, 3, long, 1, wood[0]);
  box(ctx, 0, 5, long, 1, wood[3]);
  box(ctx, mid - 2, 5, 5, 5, dim(TIN[2]));
  box(ctx, mid - 1, 6, 3, 3, dim(TIN[1]));
  box(ctx, mid, 7, 1, 1, dim(TIN[3]));
  const bare = snowOn(withOutline(canvas, line), P);
  const frames = colors.map((color) => {
    const own = makeCanvas(bare.width, bare.height);
    const flag = makeCanvas(7, 4);
    const fc = flag.getContext("2d");
    box(fc, 0, 0, 1, 4, wood[3]);
    for (let y = 0; y < 3; y++) box(fc, 1, y, 6 - y * 2, 1, dim(y ? color : shade(color, 0.3)));
    own.getContext("2d").drawImage(bare, 0, 0);
    own.getContext("2d").drawImage(withOutline(flag, line), mid, 0);
    return own;
  });
  const span = wide + 2;
  const doors = [false, true].map((open) => {
    const door = makeCanvas(span, 12);
    const dc = door.getContext("2d");
    if (open)
      for (const x of [0, span - 3]) {
        box(dc, x, 0, 3, 12, wood[2]);
        box(dc, x + (x ? 0 : 2), 0, 1, 12, wood[1]);
        box(dc, x, 3, 3, 1, dim(TIN[2]));
      }
    else {
      box(dc, 0, 0, span, 3, wood[1]);
      box(dc, 0, 0, span, 1, wood[0]);
      for (let k = 3; k < span; k += 4) box(dc, k, 1, 1, 2, wood[3]);
      box(dc, Math.floor(span / 2), 0, 1, 3, wood[4]);
    }
    return withOutline(door, line);
  });
  return { frames, doors };
}

/**
 * The mole's hill in the meadow, 29 × 13, the grass at 12; the way in is on top, and ends in front at row 5. The earth
 * on it is fresh, so no snow has stayed there.
 */
export function paintHill(P) {
  const soil = ramp(["#d9a674", "#b07a4b", "#875631", "#633d22", "#472a18"].map(P.dim), 9);
  const hole = pack(...rgb(P.dim("#2b180e")));
  const noise = valueNoise(seeded(5), 16);
  const canvas = makeCanvas(27, 11);
  paintPixels(canvas.getContext("2d"), 27, 11, (x, y) => {
    const side = (x - 13) / 13.6;
    const clod = noise(x / 2.3, y / 1.9) - 0.5;
    const up = 11 - y;
    if (up > 10.5 * Math.sqrt(1 - side * side) + clod * 2) return 0;
    if (Math.hypot((x - 13) / 7.5, (y - 2) / 2.2) < 1) return hole;
    return pick(soil, clamp(0.5 + side * 0.34 - up * 0.028 - clod * 0.95, 0, 1), x, y);
  });
  return withOutline(canvas, P.dim("#3f2414"));
}
