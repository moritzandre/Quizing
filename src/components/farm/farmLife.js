/* ====================================================================
   FARM LIFE — whatever moves in the valley
   --------------------------------------------------------------------
   Framework-free. farmPainter.js paints what stands still; this file lays
   the layers over each other and adds the rest: clouds, sails, smoke, the
   wind in the tree and in the crops, washing on the line, glittering water,
   flickering lamps, and what is in the air.

   Where everything is depends on nothing but the time `t` (and the wind), so
   the valley can be drawn at any moment: for a still picture as well as while
   the season changes.

   Sky and land are drawn one after the other, by drawSky and drawLand: on
   the way to the first round there is something else between them.
   ==================================================================== */

import { TAU, clamp, smooth } from "../scene/pixelTools.js";
import { drawStars } from "../scene/sky.js";
import { SAIL_STEPS } from "./farmBarn.js";
import { drawFront, drawLitGround } from "./farmCrops.js";
import { drawGarlands } from "./farmFeast.js";
import { drawDisc } from "./farmSky.js";
import { breeze, gustOf, isSeen, swayed, windAt } from "./farmWind.js";

/** How far each layer moves with the camera, in art pixels. */
export const DEPTH = { sky: 1.5, clouds: 2.4, alps: 3.4, back: 5, hills: 7, near: 10 };
/** When the land comes up from below, what is far away has less of a way than what is near: only this part of it. */
export const RISE = { alps: 0.62, back: 0.7, hills: 0.82 };

/** What has to be added to places on the near layer to find them on the screen: [x, y]. */
export const nearAt = (v, { snap, cam }) => [snap(cam.x * DEPTH.near) - v.margin, snap(cam.y * DEPTH.near)];

/** Always the same random number for the same two numbers, 0 … 1. */
const rand = (a, b = 0) => {
  let n = Math.imul((a + 11) * 374761393 + (b + 7) * 668265263, 1274126177);
  n = Math.imul(n ^ (n >>> 13), 1103515245);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};
const wrap = (v, n) => ((v % n) + n) % n;

/**
 * The time at which somebody sees the valley first (seconds): by then the air isn't empty any more, and the clouds are
 * where farmLooks.js wants them.
 */
export const START = 60;

/* ---- up in the sky ---- */

function drawClouds(ctx, v, now, ox) {
  const { t, snap } = now;
  const { clouds, W, H, look } = v;
  if (!look.clouds) return;
  const { at, speed } = look.clouds;
  for (const [i, [shape, x, foot, pace = 1]] of at.entries()) {
    const { picture: c, lit } = clouds[shape];
    const span = W + c.width + 80;
    const px = wrap(x * W + c.width / 2 + 40 + (t - START) * speed * pace * v.k, span) - c.width / 2 - 40;
    const [left, top] = [snap(px - c.width / 2 + ox), Math.round(foot * H - c.height * 0.88)];
    ctx.drawImage(c, left, top);
    // far away a thunderstorm goes by, so far that nothing is to be heard
    const flash = lit && i % 2 === 0 ? lightning(t, i) : 0;
    if (flash <= 0) continue;
    ctx.globalAlpha = flash;
    ctx.drawImage(lit, left, top);
    ctx.globalAlpha = 1;
  }
}

/** One or two flashes every few seconds. */
function lightning(t, i) {
  const every = 7.3 + i * 1.9;
  const n = Math.floor(t / every);
  const age = t - n * every - rand(n, i) * 3;
  if (age < 0 || age > 0.7) return 0;
  const beat = age < 0.1 ? 1 - age * 4 : age < 0.18 ? 0.2 : age < 0.3 ? 0.9 : Math.max(0, 0.6 - (age - 0.3) * 1.5);
  return beat * (0.5 + rand(i, n) * 0.4);
}

/** Birds far away, their wings up, spread and down: [dx, dy, width] of every stroke. */
const WINGS = [
  [
    [-3, -2, 1],
    [-2, -1, 2],
    [0, 0, 1],
    [1, -1, 2],
    [3, -2, 1],
  ],
  [
    [-3, -1, 2],
    [-1, 0, 3],
    [2, -1, 2],
  ],
  [
    [-1, -1, 3],
    [-2, 0, 1],
    [2, 0, 1],
    [-3, 1, 1],
    [3, 1, 1],
  ],
];
/** How far each of a small flock is from its middle. */
const FLOCK = [
  [25, 3],
  [9, -7],
  [-1, 8],
  [-15, -1],
  [-34, 6],
];
/** @param {number} beat 1 = wings up … −1 = wings down */
function bird(ctx, x, y, beat) {
  for (const [dx, dy, wide] of WINGS[beat > 0.35 ? 0 : beat > -0.35 ? 1 : 2]) ctx.fillRect(x + dx, y + dy, wide, 1);
}

function drawBirds(ctx, v, now) {
  const { t, snap } = now;
  const { W, H, season, k } = v;
  ctx.fillStyle = v.look.birds || "#51606e";
  if (season.key === "harvest") {
    // geese, on their way to the south
    const x = W + 60 - wrap(t * 8 + W * 0.28, W + 420);
    for (let i = 0; i < 9; i++) {
      const side = i % 2 ? 1 : -1;
      const back = Math.ceil(i / 2);
      bird(
        ctx,
        snap(x + back * 7 * k),
        snap(H * 0.25 + side * back * 4 * k + x * 0.03 + Math.sin(t * 0.8 + i) * 1),
        Math.sin(t * 7 + i * 1.3),
      );
    }
  } else if (season.key === "wheat") {
    // swifts chase each other through the evening
    for (let i = 0; i < 7; i++) {
      const a = t * (0.5 + rand(i) * 0.4) + rand(i, 2) * TAU;
      const [cx, cy] = [W * (0.72 + rand(i, 3) * 0.1), H * (0.26 + rand(i, 4) * 0.12)];
      const [x, y] = [cx + Math.cos(a) * W * 0.16, cy + Math.sin(a * 2 + i) * H * 0.07];
      // a few quick strokes, then they glide
      bird(ctx, snap(x), snap(y), wrap(t * 0.4 + rand(i, 5), 1) < 0.4 ? Math.sin(t * 22 + i) : 0);
    }
  } else if (season.time !== "winter") {
    // a few that belong together: sometimes one is ahead, sometimes another one
    const x = wrap((t - START) * 6 * k + W * 0.32 + 60, W + 120) - 60;
    const y = H * 0.31 + Math.sin(t * 0.13) * 6 * k;
    for (const [i, [dx, dy]] of FLOCK.entries())
      bird(
        ctx,
        snap(x + (dx + Math.sin(t * 0.23 + i * 2.1) * 5) * k),
        snap(y + (dy + Math.sin(t * 0.41 + i * 1.7) * 3) * k),
        Math.sin(t * 6 + i * 2) * smooth(0.2, 0.5, wrap(t * 0.2 + i * 0.3, 1)),
      );
  }
}

/** A star falls: one every few seconds, somewhere else each time. */
function shootingStar(ctx, v, now, every) {
  const { t, snap } = now;
  const n = Math.floor(t / every);
  const age = t - n * every - rand(n, 5) * (every - 1);
  if (age < 0 || age > 0.8) return;
  const { W, H, k } = v;
  const [x0, y0] = [W * (0.3 + rand(n, 6) * 0.62), H * (0.06 + rand(n, 7) * 0.2)];
  ctx.fillStyle = "#ffffff";
  const [x, y] = [x0 - age * 120 * k, y0 + age * 52 * k];
  for (let i = 0; i < 20; i++) {
    ctx.globalAlpha = (1 - i / 20) * Math.min(1, (0.8 - age) * 3, age * 8);
    ctx.fillRect(snap(x + i * 1.7 * k), snap(y - i * 0.74 * k), 1, 1);
  }
  ctx.globalAlpha = 1;
}

/** A balloon, far out over the hills: somebody has the best view of all. */
function drawBalloon(ctx, v, now) {
  const { t, snap } = now;
  const { W, H, balloon } = v;
  const x = wrap(W * 0.7 + t * 1.3, W + 60) - 30;
  ctx.drawImage(balloon, snap(x), snap(H * 0.33 + Math.sin(t * 0.21) * H * 0.025));
}

/* ---- smoke and steam ---- */

/**
 * Smoke that curls out of something.
 * @param {object} how `n` puffs, one every `every` seconds, which rise `rise` pixels a second, lean by `lean` and get
 *   `size` pixels big.
 */
function smoke(ctx, v, now, x, y, { n = 12, every = 0.75, rise = 7.5, lean = 1, size = 7, alpha = 0.8 }) {
  const { t, snap } = now;
  const k = v.k;
  if (!isSeen(now, x - 16 * k, 100 * k)) return;
  const gust = gustOf(now, x);
  const newest = Math.floor(t / every);
  for (let j = n - 1; j >= 0; j--) {
    const born = newest - j;
    const age = t - born * every;
    const f = age / (n * every);
    if (f >= 1) continue;
    const r = Math.max(1, Math.round((1 + f ** 0.8 * size) * k * (0.8 + rand(born) * 0.4)));
    const px = x + (lean * f ** 1.5 * 34 + Math.sin(born * 2.3 + age * 1.1) * f * 4 + gust * f * 30) * k;
    const py = y - rise * age * (1 - f * 0.3) * k;
    const puff = v.puffs[Math.min(v.puffs.length - 1, r)];
    ctx.globalAlpha = Math.min(1, f * 12) * (1 - f) ** 1.1 * alpha;
    ctx.drawImage(puff, snap(px - puff.width / 2), snap(py - puff.height / 2));
  }
  ctx.globalAlpha = 1;
}

/** What rises from a warm pie. */
function steam(ctx, { t, snap }, x, y) {
  ctx.fillStyle = "#ffffff";
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 5; j++) {
      const f = wrap(t * 0.5 + i * 0.37 + j * 0.05, 1);
      ctx.globalAlpha = Math.sin(f * Math.PI) * 0.5;
      ctx.fillRect(snap(x + i * 3 + Math.sin(f * 6 + i * 2) * 1.2), snap(y - f * 9), 1, 1);
    }
  ctx.globalAlpha = 1;
}

/* ---- on the hills ---- */

/** The hills with the shadows of the clouds that wander over them. They are only painted anew once these have moved. */
function hillsOf({ hills, shadows, k }, { t }) {
  if (!shadows) return hills.picture;
  const at = Math.floor(t * 3 * k) % hills.picture.width;
  if (shadows.at !== at) {
    const { ctx: own, tile } = shadows;
    own.globalCompositeOperation = "copy";
    own.drawImage(hills.picture, 0, 0);
    own.globalCompositeOperation = "source-atop";
    own.drawImage(tile, at, 0);
    own.drawImage(tile, at - tile.width, 0);
    shadows.at = at;
  }
  return shadows.canvas;
}

function drawMill(ctx, v, now, ox, oy) {
  const { mill } = v;
  const { snap, t, turned = 0 } = now;
  if (!isSeen(now, mill.hub[0] - mill.size / 2 + ox, mill.size)) return;
  ctx.drawImage(mill.tower, mill.x + ox, mill.y + oy);
  flicker(ctx, mill.windows, now, ox, oy, 3);
  // four sails look the same again after a quarter of a turn
  const turn = wrap(t * 0.42 + turned, Math.PI / 2) / (Math.PI / 2);
  const i = Math.min(SAIL_STEPS - 1, Math.floor(turn * SAIL_STEPS));
  const half = (mill.size - 1) / 2;
  ctx.drawImage(
    mill.sails,
    i * mill.size,
    0,
    mill.size,
    mill.size,
    mill.hub[0] - half + ox,
    snap(mill.hub[1] - half) + oy,
    mill.size,
    mill.size,
  );
}

/** Behind the windows a fire burns, and somebody walks up and down. */
function flicker(ctx, windows, { t, still }, ox, oy, seed = 0) {
  if (still) return;
  for (let i = 0; i < windows.length; i++) {
    const w = windows[i];
    const a = 0.5 + 0.5 * Math.sin(t * (2.1 + rand(i, seed) * 1.7) + i * 2) * Math.sin(t * 0.9 + i + seed);
    ctx.globalAlpha = 0.05 + a * 0.13;
    ctx.fillStyle = "#c2560f";
    ctx.fillRect(w.x + ox, w.y + oy, w.w, w.h);
  }
  ctx.globalAlpha = 1;
}

/** Light on water, `glints` = [x, y, width]. */
function glitter(ctx, glints, { t, snap }, ox, oy, color, k = 1) {
  ctx.fillStyle = color;
  for (let i = 0; i < glints.length; i++) {
    const [x, y, wide] = glints[i];
    const a = Math.sin(t * (0.9 + rand(i) * 0.8) + i * 2.4);
    if (a < 0.1) continue;
    const w = Math.max(1, Math.round(wide * k * Math.min(1, a * 1.6)));
    ctx.globalAlpha = 0.3 + a * 0.6;
    ctx.fillRect(snap(x - w / 2 + Math.sin(t * 0.7 + i) * 1.4) + ox, y + oy, w, 1);
  }
  ctx.globalAlpha = 1;
}

/* ---- right in front of us ---- */

/** The clumps of the crown, each moved a little by the wind. */
function drawCrown(ctx, v, now, ox, oy) {
  const { t, snap } = now;
  const { crown, stuck, tree, margin } = v;
  const { x: middle, rx } = tree.crown;
  if (!isSeen(now, middle - rx - 24 + ox, rx * 2 + 48)) return;
  const calm = (breeze(t) - 0.42) * 1.5;
  const foot = tree.crown.y + tree.crown.ry;
  const dx = (c) => {
    const { width, height } = c.front;
    // in a gust all of it leans, and the more the higher up
    const gust =
      gustOf(now, c.x + width / 2 - margin) * (1 + 3 * clamp((foot - c.y - height / 2) / tree.crown.ry, 0, 2));
    return snap((Math.sin(t * 1.1 + c.phase) * 0.5 + Math.sin(t * 0.47 + c.phase * 1.7) * 0.4 + calm) * c.loose + gust);
  };
  const dy = (c) => snap(Math.sin(t * 0.8 + c.phase * 1.3) * 0.35 * c.loose);
  for (const c of crown) ctx.drawImage(c.back, c.x + dx(c) + ox, c.y + dy(c) + oy);
  for (const [i, c] of crown.entries()) {
    ctx.drawImage(c.front, c.x + dx(c) + ox, c.y + dy(c) + oy);
    if (stuck && i === stuck.after) ctx.drawImage(stuck.picture, stuck.x + dx(c) + ox, stuck.y + dy(c) + oy);
  }
}

/** The swing (or the tyre, or the lantern) on its branch. */
function drawSwing(ctx, v, now, ox, oy) {
  const { swing } = v;
  const { t, snap, still } = now;
  const { x, y, ropes, long, picture, color } = swing;
  if (!isSeen(now, x - long + ox, long * 2)) return;
  const a = still ? 0.05 : Math.sin(t * 1.25) * (0.045 + breeze(t) * 0.05) + gustOf(now, x - v.margin) * 0.3;
  ctx.fillStyle = color;
  const steps = Math.ceil(long / 3);
  for (const by of ropes)
    for (let i = 0; i < steps; i++) {
      const f = (i / steps) * long;
      ctx.fillRect(snap(x + by + Math.sin(a) * f) + ox, snap(y + Math.cos(a) * f) + oy, 1, 3.2);
    }
  ctx.drawImage(
    picture,
    snap(x + Math.sin(a) * long - picture.width / 2 + swing.mid) + ox,
    snap(y + Math.cos(a) * long - swing.grip) + oy,
  );
}

/** Washing on the line. In hard frost it is as stiff as a board. */
function drawWashing(ctx, v, now, ox, oy) {
  const { t } = now;
  const { from, to, lineAt, clothes, stiff } = v.washing;
  if (!isSeen(now, from[0] + ox, to[0] - from[0])) return;
  for (const c of clothes) {
    const x = Math.round(from[0] + (to[0] - from[0]) * c.f);
    const gust = gustOf(now, x - v.margin);
    const beat = stiff ? gust : Math.sin(t * 2.2 - c.f * 7) * 0.6 + breeze(t) * 1.4 + gust * 2;
    ctx.drawImage(c.sway[clamp(Math.round(beat) + 1, 0, c.sway.length - 1)], x + ox, Math.round(lineAt(c.f)) + oy);
  }
}

/** The long grass bends in the wind. */
function drawTufts(ctx, v, now, ox, oy) {
  for (const p of v.tufts)
    if (isSeen(now, p.left + ox, 16))
      ctx.drawImage(swayed(p.sway, p.phase, now, p.left - v.margin), p.left + ox, p.top + oy);
}

/** The light around a lantern, which is never quite still. */
function drawHalos(ctx, v, now, ox, oy) {
  const { t, still } = now;
  for (let i = 0; i < v.halos.length; i++) {
    const h = v.halos[i];
    const a = still ? 0.5 : 0.5 + 0.5 * Math.sin(t * 5.1 + i * 2) * Math.sin(t * 2.3 + i);
    ctx.globalAlpha = h.power * (0.8 + a * 0.2);
    ctx.drawImage(h.picture, h.x + ox, h.y + oy);
  }
  ctx.globalAlpha = 1;
}

/* ---- the whole picture ---- */

/** Smoke from the chimneys: straight up on a windless winter's day, else it leans with the wind. */
const CHIMNEY = {
  snow: { n: 11, every: 0.95, rise: 7, lean: 0.1, size: 4.6, alpha: 0.7 },
  frost: { n: 11, every: 0.95, rise: 7, lean: 0.4, size: 4.6, alpha: 0.7 },
  mist: { n: 11, every: 0.8, rise: 6, lean: 0.5, size: 5, alpha: 0.7 },
};
const FAR_SMOKE = { n: 9, every: 1.1, rise: 2.6, lean: 0.4, size: 2.2, alpha: 0.55 };
const STOVE = { n: 8, every: 0.8, rise: 3.2, lean: 0.22, size: 2, alpha: 0.75 };

/**
 * What everything that moves goes by.
 * @typedef {object} Now
 * @property {number} t Seconds.
 * @property {(n: number) => number} snap Rounds to what the canvas can show.
 * @property {{x: number, y: number}} cam Where the camera has got to, x = −1 … 1, y = −0.6 (up) … 1.
 * @property {?(x: number) => number} gust How much harder than usual the wind blows at a place on the screen.
 * @property {number} turned How far gusts have turned the sails.
 * @property {boolean} still There will be only this one picture.
 * @property {?[number, number]} [seen] From where to where on the screen this valley is to be seen, if it isn't all of
 *   it: ask `isSeen` in farmWind.js.
 *
 * And who else is in the picture. Each of these paints something between two layers of the valley; `ox`, `oy` = what has
 * to be added to places on the near layer. While the season changes there are two valleys at once, so `v` says which one
 * it is about.
 * @property {(ctx, ox: number, oy: number, v: object, rise: number) => void} [pasture] Whoever is behind the fence of the
 *   pasture, or on the hills. `rise`: how much lower than usual the land lies, see drawLand().
 * @property {(ctx, ox: number, oy: number, v: object, from: number, to: number) => void} [yard] Whoever is on this side
 *   of it: in the yard and on the path, in front of the houses and behind the beds. It is called twice, for those whose
 *   feet are behind the wheels of the hay wagon (or where they would be) and for those in front of them: from < y <= to.
 *   Between the two come mist, lamplight and the wagon.
 * @property {(ctx, ox: number, oy: number, v: object) => void} [front] Whoever is in the air, or sits on the scarecrow:
 *   in front of everything.
 * @property {(ctx, v: object, now: Now) => void} [wagon] The hay wagon, in its place between those in the yard. It is only
 *   drawn in a valley that is `parked` in: before the quiz has begun, the place is empty.
 * @property {?(ctx, now: Now, ox: number, oy: number) => void} [thaw] The snow that comes down from the roofs after a
 *   winter (farmGust.js).
 */

/**
 * The sky, with all that floats and flies in it, down to where the land begins.
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} v From startValley() in farmPainter.js.
 * @param {Now} now
 * @param {?{x: number, y: number, r?: number}} [disc] Where on the screen the middle of sun or moon is, and how big it is
 *   (its radius), if it isn't as it always is over this valley; null = it isn't in the picture. In both cases the sky
 *   reaches down to the lower edge of the screen, because the land may be somewhere else as well.
 */
export function drawSky(ctx, v, now, disc) {
  const { snap, t, cam } = now;
  const { night, season } = v;
  const x = snap(cam.x * DEPTH.sky);
  ctx.drawImage(disc === undefined ? v.sky : v.bare, x - v.margin, 0);
  if (night) {
    ctx.save();
    ctx.translate(x, 0);
    drawStars(ctx, v.stars, t);
    if (!now.still && season.time === "winter") shootingStar(ctx, v, now, season.key === "frost" ? 6.5 : 17);
    ctx.restore();
  }
  if (disc) drawDisc(ctx, v.disc, disc, snap);
  drawClouds(ctx, v, now, cam.x * DEPTH.clouds);
  if (v.balloon) drawBalloon(ctx, v, now);
  if (!night) drawBirds(ctx, v, now);
}

/**
 * The land, from the mountains to the beds right in front of us.
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} v From startValley() in farmPainter.js.
 * @param {Now} now
 * @param {number} [rise] How much lower than usual it lies, in art pixels: so it can come up from below. As much as the
 *   screen is high, and nothing of it is to be seen.
 * @param {(ctx: CanvasRenderingContext2D) => void} [wagon] Draws the hay wagon while it isn't parked here yet, wherever
 *   it is on the screen: it doesn't come up together with the land.
 */
export function drawLand(ctx, v, now, rise = 0, wagon = null) {
  const { snap, t, cam } = now;
  const { night, season, look, parking } = v;
  const x = (on) => snap(cam.x * DEPTH[on]) - v.margin;
  const y = (on) => snap(cam.y * DEPTH[on] + rise * RISE[on]);
  const layer = (on, picture = v[on].picture) => {
    const [left, top] = [x(on), y(on) + v[on].y];
    ctx.drawImage(picture, left, top);
    if (!rise) return;
    // What is in front of it still lies lower than usual, and there would be a gap: its last row reaches down to there.
    const { width: w, height: h } = picture;
    ctx.drawImage(picture, 0, h - 1, w, 1, left, top + h, w, Math.ceil(rise * (1 - RISE[on])));
  };

  layer("alps");
  if (v.fog) drawFog(ctx, v, now, "alps", y("alps"));
  layer("back");
  if (v.fog) drawFog(ctx, v, now, "back", y("back"));
  layer("hills", hillsOf(v, now));
  const [hx, hy] = [x("hills"), y("hills")];
  if (night) flicker(ctx, v.hamletLights, now, hx, hy, 9);
  for (const [sx, sy] of v.hamletSmoke) smoke(ctx, v, now, sx + hx, sy + hy, FAR_SMOKE);
  if (!v.white) glitter(ctx, v.riverGlints, now, hx, hy, look.glint);
  drawMill(ctx, v, now, hx, hy);
  if (v.fog) drawFog(ctx, v, now, "hills", hy);

  const [ox, oy] = nearAt(v, now);
  const down = snap(rise);
  ctx.save();
  ctx.translate(0, down);
  for (const [sx, sy] of v.house.chimneys)
    smoke(ctx, v, now, sx + ox, sy + oy, CHIMNEY[season.key] || { lean: breeze(t) * 1.4, size: 5.5, alpha: 0.72 });
  ctx.drawImage(v.near.picture, ox, oy + v.near.y);
  now.pasture?.(ctx, ox, oy, v, rise); // <- the residents behind the fence
  ctx.drawImage(v.rail.picture, ox, oy + v.rail.y);
  glitter(ctx, v.glints, now, ox, oy, look.glint);
  if (night) {
    flicker(ctx, v.house.windows, now, ox, oy, 1);
    flicker(ctx, v.barn.windows, now, ox, oy, 2);
    drawLitGround(ctx, v, now, ox, oy);
  }
  for (const [sx, sy] of v.hot) steam(ctx, now, sx + ox, sy + oy);
  if (v.washing) drawWashing(ctx, v, now, ox, oy);
  now.thaw?.(ctx, now, ox, oy);
  drawTufts(ctx, v, now, ox, oy);
  drawCrown(ctx, v, now, ox, oy);
  drawSwing(ctx, v, now, ox, oy);
  if (v.feast) drawGarlands(ctx, v, now, ox, oy);
  now.yard?.(ctx, ox, oy, v, -Infinity, parking.y); // <- the residents on roofs, at the doors, behind the wagon, …
  // mist and lamplight lie on the yard and on them, but not on what is right in front of us
  if (v.fog) drawFog(ctx, v, now, "near", oy);
  if (night) drawHalos(ctx, v, now, ox, oy);
  if (wagon) {
    ctx.translate(0, -down);
    wagon(ctx);
    ctx.translate(0, down);
  } else if (v.parked) now.wagon(ctx, v, now);
  now.yard?.(ctx, ox, oy, v, parking.y, Infinity); // <- … and those in front of it
  drawFront(ctx, v, now, ox, oy);
  for (const [sx, sy] of v.stoves) smoke(ctx, v, now, sx + ox, sy + oy, STOVE);
  now.front?.(ctx, ox, oy, v); // <- the residents in the air
  ctx.restore();
}

/** The banks of mist that drift along in front of a layer. `oy` = how far down that is. */
function drawFog(ctx, v, { t, snap, cam }, on, oy) {
  for (const b of v.fog) {
    if (b.on !== on) continue;
    const x = wrap(b.x + t * b.speed + cam.x * DEPTH[on], b.picture.width);
    const y = snap(b.y) + oy;
    ctx.globalAlpha = b.alpha;
    ctx.drawImage(b.picture, snap(x), y);
    ctx.drawImage(b.picture, snap(x) - b.picture.width, y);
  }
  ctx.globalAlpha = 1;
}

/* ---- in the air ---- */

/**
 * Where something is that comes down at the side of the screen, never in the middle, where the game is.
 * @returns {number} x for the i-th of them on its n-th way down
 */
const aside = (i, n, W) => {
  const side = rand(i, n * 3 + 1) < 0.5;
  const f = rand(i, n * 3 + 2) ** 1.25 * 0.3;
  return side ? f * W : W - f * W;
};

/** Things that sail down: petals and leaves. */
function falling(ctx, v, now, { n, fall, sway, drift, pictures, fromTree }) {
  const { t, snap } = now;
  const { W, H, k, tree, margin } = v;
  for (let i = 0; i < n; i++) {
    const under = i < fromTree;
    const pace = fall * (0.7 + rand(i, 1) * 0.6) * k;
    const way = under ? H - tree.crown.y : H * 1.06;
    const life = way / pace;
    const round = Math.floor(t / life + rand(i, 2));
    const f = t / life + rand(i, 2) - round;
    const x0 = under
      ? tree.crown.x - margin + (rand(i, round * 2 + 5) - 0.42) * tree.crown.rx * 1.9
      : aside(i, round, W) - drift * 0.4;
    const y0 = under ? tree.crown.y + (rand(i, round) - 0.2) * tree.crown.ry * 0.9 : -H * 0.04;
    const a = t * (1.1 + rand(i, 4) * 0.9) + i * 1.9;
    const wind = windAt(now, x0) - 0.42;
    const x = x0 + f * drift * k * (0.6 + rand(i, 6) * 0.8) + Math.sin(a) * sway * k + wind * 14 * f * k;
    const y = y0 + f * way + Math.cos(a * 2) * 1.6 * k;
    if (!isSeen(now, x, 4)) continue;
    if (f > 0.94) ctx.globalAlpha = (1 - f) / 0.06;
    const set = pictures[i % pictures.length];
    ctx.drawImage(set[Math.floor(wrap(a / TAU, 1) * set.length)], snap(x), snap(y));
    ctx.globalAlpha = 1;
  }
}

function snowflakes(ctx, v, now) {
  const { t, snap } = now;
  const { W, H, k } = v;
  const wind = breeze(t);
  const n = Math.round(clamp((W * H) / 1500, 30, 110));
  ctx.fillStyle = v.night ? "#dbe8ff" : "#ffffff";
  for (let i = 0; i < n; i++) {
    const near = i % 5 === 0 ? 2 : i % 2;
    const pace = [7, 11, 17][near] * k * (0.85 + rand(i) * 0.3);
    const life = (H + 10) / pace;
    const round = Math.floor(t / life + rand(i, 2));
    const f = t / life + rand(i, 2) - round;
    const x = wrap(
      aside(i, round, W) + Math.sin(t * 0.9 + i) * (3 + near * 2) * k + f * wind * 26 * k * (0.6 + near * 0.4),
      W,
    );
    const y = f * (H + 10) - 5;
    if (!isSeen(now, x - 1, 3)) continue;
    ctx.globalAlpha = [0.6, 0.85, 1][near];
    if (near === 2 && i % 15 === 0) {
      ctx.fillRect(snap(x) - 1, snap(y), 3, 1);
      ctx.fillRect(snap(x), snap(y) - 1, 1, 3);
    } else ctx.fillRect(snap(x), snap(y), near === 2 ? 2 : 1, near === 2 ? 2 : 1);
  }
  ctx.globalAlpha = 1;
}

/** The last drops of a shower, and those that fall from the leaves. */
function raindrops(ctx, v, now) {
  const { t, snap } = now;
  const { W, H, k, tree, margin, glints, yard } = v;
  ctx.fillStyle = v.night ? "#a9cfd6" : "#f2fbff";
  for (let i = 0; i < 26; i++) {
    const life = 0.62 + rand(i) * 0.2;
    const every = life + 0.8 + rand(i, 1) * 2.2;
    const n = Math.floor(t / every + rand(i, 2));
    const age = (t / every + rand(i, 2) - n) * every;
    if (age > life) continue;
    const f = age / life;
    ctx.globalAlpha = 0.65;
    ctx.fillRect(snap(aside(i, n, W) + f * 8 * k), snap(f * H * 1.1 - H * 0.08), 1, Math.round(5 * k));
  }
  for (let i = 0; i < 12; i++) {
    const every = 1.6 + rand(i, 7) * 2;
    const n = Math.floor(t / every + rand(i, 8));
    const age = (t / every + rand(i, 8) - n) * every;
    const y0 = tree.crown.y + tree.crown.ry * 0.86;
    const y = y0 + age * age * 90 * k;
    if (y > yard + 12) continue;
    ctx.globalAlpha = 0.9;
    ctx.fillRect(snap(tree.crown.x - margin + (rand(i, n) - 0.5) * tree.crown.rx * 1.7), snap(y), 1, 2);
  }
  // rings on the water
  for (let i = 0; i < 9 && glints.length; i++) {
    const every = 1.3 + rand(i, 11) * 1.2;
    const n = Math.floor(t / every + rand(i, 12));
    const f = t / every + rand(i, 12) - n;
    const [x, py] = glints[Math.floor(rand(i, n + 20) * glints.length)];
    const px = x - margin;
    const r = Math.round(1 + f * 4 * k);
    ctx.globalAlpha = (1 - f) * 0.7;
    ctx.fillRect(snap(px) - r, py, 1, 1);
    ctx.fillRect(snap(px) + r, py, 1, 1);
    ctx.fillRect(snap(px) - r + 1, py - 1, r * 2 - 1, 1);
    if (r > 2) ctx.fillRect(snap(px) - r + 1, py + 1, r * 2 - 1, 1);
  }
  ctx.globalAlpha = 1;
}

/** Specks that float: pollen over a summer meadow, the dust of the wheat. */
function specks(ctx, v, now, { n, color, rise, drift, twinkle, low }) {
  const { t, snap } = now;
  const { W, H, k } = v;
  const wind = breeze(t);
  ctx.fillStyle = color;
  for (let i = 0; i < n; i++) {
    const life = 9 + rand(i) * 8;
    const round = Math.floor(t / life + rand(i, 2));
    const f = t / life + rand(i, 2) - round;
    const x = aside(i, round, W) + (f - 0.5) * drift * k * (0.6 + wind) + Math.sin(t * 0.8 + i) * 4 * k;
    const y = H * (low + rand(i, round + 9) * (0.98 - low)) - f * rise * k + Math.sin(t * 1.1 + i * 2) * 2 * k;
    if (!isSeen(now, x, 2)) continue;
    ctx.globalAlpha = Math.sin(f * Math.PI) * (twinkle ? 0.35 + 0.65 * Math.abs(Math.sin(t * 2 + i)) : 0.8);
    ctx.fillRect(snap(x), snap(y), 1, 1);
    if (i % 4 === 0) ctx.fillRect(snap(x) + 1, snap(y), 1, 1);
  }
  ctx.globalAlpha = 1;
}

/** The seeds of a dandelion under their little umbrellas. */
function dandelions(ctx, v, now, n) {
  const { t, snap } = now;
  const { W, H, k } = v;
  for (let i = 0; i < n; i++) {
    const life = 14 + rand(i, 31) * 8;
    const round = Math.floor(t / life + rand(i, 32));
    const f = t / life + rand(i, 32) - round;
    const x = aside(i + 40, round, W) + (f - 0.5) * 60 * k + Math.sin(t * 0.7 + i) * 5 * k;
    const y = H * (0.9 - f * 0.55 * (0.7 + rand(i, 33) * 0.5)) + Math.sin(t * 1.3 + i) * 3 * k;
    ctx.globalAlpha = Math.sin(f * Math.PI) * 0.95;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(snap(x) - 1, snap(y), 3, 1);
    ctx.fillRect(snap(x), snap(y) - 1, 1, 1);
    ctx.fillStyle = "#8a7a4a";
    ctx.fillRect(snap(x), snap(y) + 1, 1, 2);
  }
  ctx.globalAlpha = 1;
}

/** Hoarfrost glitters, on the snow and in the air. */
function sparkle(ctx, v, now) {
  const { t } = now;
  const { W, H } = v;
  ctx.fillStyle = "#ffffff";
  for (let i = 0; i < 34; i++) {
    const every = 2.4 + rand(i) * 3;
    const n = Math.floor(t / every + rand(i, 1));
    const f = (t / every + rand(i, 1) - n) * every;
    if (f > 0.7) continue;
    const a = Math.sin((f / 0.7) * Math.PI);
    const x = Math.round(aside(i, n, W));
    const y = Math.round(H * (0.36 + rand(i, n + 3) * 0.62));
    ctx.globalAlpha = a;
    ctx.fillRect(x, y, 1, 1);
    if (a < 0.6) continue;
    ctx.globalAlpha = a * 0.7;
    ctx.fillRect(x - 1, y, 3, 1);
    ctx.fillRect(x, y - 1, 1, 3);
  }
  ctx.globalAlpha = 1;
}

/** They are looking for each other: each has its own rhythm. */
function fireflies(ctx, v, now, n) {
  const { t, snap } = now;
  const { W, H, k } = v;
  for (let i = 0; i < n; i++) {
    const beat = Math.sin(t * (0.9 + rand(i) * 0.7) + rand(i, 1) * TAU);
    if (beat < 0) continue;
    const f = rand(i, 2) ** 1.2 * 0.36;
    const x = (rand(i, 3) < 0.5 ? f : 1 - f) * W + (Math.sin(t * 0.31 + i * 2) * 11 + Math.sin(t * 0.83 + i) * 4) * k;
    const y = H * (0.62 + rand(i, 4) * 0.34) + (Math.cos(t * 0.27 + i * 1.7) * 8 + Math.sin(t * 0.9 + i * 3) * 3) * k;
    ctx.fillStyle = "#d8ff7a";
    ctx.globalAlpha = beat * 0.22;
    ctx.fillRect(snap(x) - 2, snap(y) - 1, 5, 3);
    ctx.fillRect(snap(x) - 1, snap(y) - 2, 3, 5);
    ctx.globalAlpha = beat * 0.5;
    ctx.fillRect(snap(x) - 1, snap(y), 3, 1);
    ctx.fillRect(snap(x), snap(y) - 1, 1, 3);
    ctx.globalAlpha = beat;
    ctx.fillStyle = "#fbffd8";
    ctx.fillRect(snap(x), snap(y), 1, 1);
  }
  ctx.globalAlpha = 1;
}

/** What the season has in the air, and at night the fireflies. */
export function drawAir(ctx, v, now) {
  const { season, night, look } = v;
  const { air } = season;
  if (air === "petals") falling(ctx, v, now, { n: 26, fromTree: 14, fall: 13, sway: 6, drift: 42, pictures: v.flakes });
  if (air === "leaves") falling(ctx, v, now, { n: 22, fromTree: 13, fall: 15, sway: 8, drift: 40, pictures: v.flakes });
  if (air === "mist") falling(ctx, v, now, { n: 7, fromTree: 5, fall: 11, sway: 6, drift: 20, pictures: v.flakes });
  if (air === "pollen") {
    if (!night) dandelions(ctx, v, now, 7);
    specks(ctx, v, now, { n: 26, color: night ? "#9fb4e8" : "#fffbd0", rise: 22, drift: 30, low: 0.5 });
  }
  if (air === "chaff")
    specks(ctx, v, now, { n: 38, color: night ? "#e0b48a" : "#fff0b0", rise: 26, drift: 70, twinkle: true, low: 0.42 });
  if (air === "snow") snowflakes(ctx, v, now);
  if (air === "rain") raindrops(ctx, v, now);
  if (air === "glitter") sparkle(ctx, v, now);
  if (night && look.fireflies) fireflies(ctx, v, now, look.fireflies);
}
