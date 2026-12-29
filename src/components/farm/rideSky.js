/* ====================================================================
   RIDE SKY — the skies of a year, and the one behind the hilltop
   --------------------------------------------------------------------
   Framework-free. A sky for every season by day and by night, clouds that
   drift, the giant sun (or moon) the wagon flies past, and birds. Everything
   is painted in portions: the painters are generators for `inSteps`
   (rideBrush.js).
   ==================================================================== */

import { bayer } from "../pixelArt.js";
import { TAU, clamp, fractal, pack, rgb, seeded, smooth, valueNoise } from "../scene/pixelTools.js";
import {
  area,
  blend,
  canvasOf,
  chance,
  createSheet,
  dot,
  each,
  ink,
  inks,
  lay,
  limb,
  tone,
  trace,
} from "./rideBrush.js";
import { BACKDROPS, DISC } from "./rideLooks.js";
import { YEAR } from "./rideRoad.js";

/** How coarse the colours of a sky are: that is what makes it dither. */
const STEP = 7;
const coarse = (c, x, y) => {
  const t = bayer(x, y);
  return pack(
    clamp(Math.floor(c[0] / STEP + t) * STEP, 0, 255),
    clamp(Math.floor(c[1] / STEP + t) * STEP, 0, 255),
    clamp(Math.floor(c[2] / STEP + t) * STEP, 0, 255),
  );
};
const over = (c, to, f) => {
  c[0] += (to[0] - c[0]) * f;
  c[1] += (to[1] - c[1]) * f;
  c[2] += (to[2] - c[2]) * f;
};

/* ---- clouds ---- */

/** Puffs [x, y, r] on a sheet, a few of them at a time; the lower ones are in front. `shade` = the ink of a spot. */
function* heap(s, puffs, shade) {
  let painted = 0;
  for (const [cx, cy, r] of [...puffs].sort((a, b) => a[1] + a[2] * 0.55 - b[1] - b[2] * 0.55)) {
    painted += r * r;
    if (painted > 3000) {
      yield;
      painted = r * r;
    }
    each(s, cx - r, cy - r, r * 2 + 1, r * 2 + 1, (x, y) => {
      const nx = (x + 0.5 - cx) / r;
      const ny = (y + 0.5 - cy) / r;
      return nx * nx + ny * ny > 1 ? 0 : shade(x, y, nx, ny);
    });
  }
}

/** Puffs as a cloud of its own: each has a bright crown, and at its foot it frays out. */
function* puffy(w, h, puffs, tones, { foot = h, seed = 1 } = {}) {
  const s = createSheet(w, h);
  const noise = valueNoise(seeded(seed * 7 + 3), 32);
  yield* heap(s, puffs, (x, y, nx, ny) => {
    if (y > foot - 1.5 - noise(x / 7, 9) * h * 0.12 - (bayer(x, y) - 0.5) * 2) return 0;
    const own = 0.52 + nx * 0.34 + ny * 0.6 - Math.sqrt(1 - nx * nx - ny * ny) * 0.1;
    const f = own * 0.62 + (y / foot) * 0.38 + (x / w) * 0.12 - 0.13;
    return tone(tones, clamp(f + (noise(x / 5, y / 4) - 0.5) * 0.16, 0, 0.999), x, y, 0.6);
  });
  return s;
}

/** Every puff wears a crown of small ones, or it would look like a ball. */
const crowned = (puffs, rnd) =>
  puffs.flatMap(([x, y, r]) => [
    [x, y, r],
    ...Array.from({ length: r > 3.5 ? 7 : 0 }, (_, i) => {
      const a = -Math.PI * (0.02 + ((i + rnd() * 0.8) / 7) * 0.96);
      return [x + Math.cos(a) * r * 0.82, y + Math.sin(a) * r * 0.82, r * (0.22 + rnd() * 0.26)];
    }),
  ]);

/** A cloud of fair weather, `w` wide. */
function* fairCloud(w, tones, seed) {
  const rnd = seeded(seed);
  const h = Math.round(w * (0.38 + rnd() * 0.08));
  const n = Math.max(5, Math.round(w / 8));
  const lean = 0.35 + rnd() * 0.3; // where its highest tower is
  const puffs = Array.from({ length: n }, (_, i) => {
    const f = (i + 0.5) / n;
    const swell =
      Math.sin(f ** (Math.log(0.5) / Math.log(lean)) * Math.PI) ** 0.9 * (0.7 + 0.3 * Math.sin(f * 9 + seed));
    const r = h * (0.13 + 0.2 * swell) * (0.85 + rnd() * 0.35);
    return [w * (0.1 + f * 0.8), h * (0.84 - 0.42 * swell) - r * 0.1, r];
  });
  for (let i = 0; i < n * 0.7; i++)
    puffs.push([w * (0.2 + rnd() * 0.6), h * (0.66 + rnd() * 0.16), h * (0.13 + rnd() * 0.08)]);
  const all = crowned(puffs, rnd);
  const up = Math.max(0, 1 - Math.floor(Math.min(...all.map(([, y, r]) => y - r))));
  return yield* puffy(
    w,
    h + up,
    all.map(([x, y, r]) => [x, y + up, r]),
    tones,
    { foot: Math.round(h * 0.9) + up, seed },
  );
}

/** A tower of cloud; its foot is hidden behind the hills. */
function* tower(w, h, tones, seed) {
  const rnd = seeded(seed);
  const puffs = [];
  const levels = Math.max(5, Math.round(h / 11));
  for (let level = 0; level < levels; level++) {
    const f = level / (levels - 1); // 0 = its top
    const y = w * 0.15 + (h - w * 0.13) * f;
    const half = w * (0.05 + 0.36 * f ** 0.75) * (0.86 + 0.2 * Math.sin(level * 2.1 + seed));
    const lean = w * (0.47 + 0.07 * Math.sin(level * 1.3 + seed));
    for (let x = -half; x <= half; x += w * 0.09)
      puffs.push([lean + x + (rnd() - 0.5) * w * 0.05, y + (rnd() - 0.5) * h * 0.07, w * (0.055 + rnd() * 0.055)]);
  }
  return yield* puffy(w, h, crowned(puffs, rnd), tones, { foot: h + 9, seed });
}

/** A long flat bank of cloud, lit from above; `ragged` = how much it frays. */
function streak(w, h, tones, seed, ragged = 1) {
  const s = createSheet(w, h);
  const noise = valueNoise(seeded(seed), 32);
  const mid = h * 0.52;
  each(s, 0, 0, w, h, (x, y) => {
    const f = x / w;
    const thick = Math.max(1, h * 0.46 * Math.sin(f * Math.PI) ** 0.7);
    const wave = (noise(x / 26, 3) - 0.5) * h * 0.36;
    const edge = (fractal(noise, x / 13, y / 2.6 + 9, 3) - 0.5) * h * 0.95 * ragged;
    const at = (y - mid - wave) / thick;
    if (Math.abs(at) + Math.abs(edge) / Math.max(2, thick) > 1) return 0;
    return tone(tones, clamp(0.5 + at * 0.48 + (f - 0.4) * 0.16, 0, 0.999), x, y, 0.8);
  });
  return s;
}

/* ---- the skies ---- */

/** Dark spots on the moon: [x, y, r]. */
const SEAS = [
  [-0.34, -0.3, 0.26],
  [-0.02, -0.46, 0.15],
  [0.34, -0.12, 0.23],
  [-0.14, 0.18, 0.2],
  [0.3, 0.44, 0.15],
  [-0.52, 0.22, 0.13],
];

const VEILS = {
  spring: { long: 104, high: 14, from: 0.54, to: 0.84, power: 0.5 },
  summer: { long: 130, high: 9, from: 0.6, to: 0.88, power: 0.36 },
  autumn: { long: 136, high: 7, from: 0.46, to: 0.74, power: 0.85 },
  winter: { long: 150, high: 18, from: 0.44, to: 0.8, power: 0.5 },
};

/** Thin clouds high up in the sky of a season: how much of them there is at a place (0 … 1). */
function wisps(season, W) {
  const noise = valueNoise(seeded(season.length * 5 + 9), 64);
  const { long, high, from, to, power } = VEILS[season];
  return { noise, at: (x, y) => smooth(from, to, fractal(noise, x / long + 5, y / high + (x / W) * 1.3, 4)) * power };
}

/**
 * Where on the screen the sun or the moon stands all year. On a phone, the player's score lies over the top of the
 * screen, so there it stands further down.
 */
export function discPlace({ W, H }) {
  const wide = W > Math.min(W, H) * 1.25;
  return { x: Math.round(W * DISC.x), y: Math.round(H * (wide ? DISC.y : 0.262)) };
}

/**
 * The sky of a season without its sun, a few rows at a time. The glow around the sun is part of it, except in winter:
 * there it goes down together with the sun.
 * @param {{W: number, H: number, u: number, night: boolean}} home
 * @param {string} season
 * @param {{w: number, horizon: number}} size How wide the picture is, and the last row that can be seen above the hills.
 * @returns {Generator<void, {canvas: HTMLCanvasElement}>}
 */
export function* paintSky({ W, H, u, night }, season, { w, horizon }) {
  const look = BACKDROPS[season][night ? "night" : "day"];
  const upright = W < H;
  const s = createSheet(w, horizon);
  const stops = look.sky.map(rgb);
  const last = stops.length - 1;
  const { power, reach = 0.42 } = look.disc;
  const disc = { ...discPlace({ W, H }), r: Math.round(u * look.disc.r) };
  const glow = rgb(look.disc.glow);
  const winter = season === "winter";
  const [light, middle] = look.clouds.map(rgb);
  const { noise, at: wisp } = wisps(season, W);
  const c = [0, 0, 0];

  for (let y = 0, i = 0; y < horizon; y++) {
    if (y % 2 === 1) yield;
    const f = clamp(y / (horizon - 1), 0, 1) * last;
    const at = Math.min(last - 1, Math.floor(f));
    const base = stops[at].map((v, k) => v + (stops[at + 1][k] - v) * (f - at));
    for (let x = 0; x < w; x++, i++) {
      c[0] = base[0];
      c[1] = base[1];
      c[2] = base[2];
      const dx = x + 0.5 - disc.x;
      const dy = y + 0.5 - disc.y;
      const d = Math.hypot(dx, dy);
      if (look.milky) {
        // from the top down to the right, with dark lanes in it
        const from = W * (upright ? 0.12 : 0.36);
        const along = (x - from) * 0.8 + y * 0.6;
        const across = (y - (x - from) * (upright ? 1.7 : 0.72)) / u;
        const band = Math.exp(-((across / (0.13 + 0.05 * noise(along / 60, 7))) ** 2));
        if (band > 0.03) {
          const n = fractal(noise, x / 40 + 3, y / 40, 4);
          const lane = smooth(0.02, 0.13, Math.abs(fractal(noise, x / 34 + 40, y / 34 + 9, 3) - 0.5));
          const a = band * (0.35 + n * 0.95) * (0.36 + 0.64 * lane);
          over(c, [126, 136, 228], clamp(a * 0.52, 0, 0.62));
          over(c, [240, 214, 246], clamp((a - 0.4) * 0.75, 0, 0.55));
          if (chance(x, y, 5) < band * 0.06) over(c, [255, 255, 255], 0.3 + chance(x, y, 6) * 0.55);
        }
      }
      const wide = 0.5 * Math.exp(-((Math.max(0, d - disc.r) / (u * reach)) ** 2));
      over(c, glow, power * (winter ? wide * 0.4 : wide + nearDisc(d - disc.r, u)));
      const v = wisp(x, y);
      if (v > 0) {
        const lit = clamp(1.1 - d / (u * 1.1), 0.2, 1);
        over(c, night ? middle : light, v * (night ? 0.3 + lit * 0.4 : 0.36 + lit * 0.36));
      }
      s.px[i] = coarse(c, x, y);
    }
  }

  // stars that stand still; the ones that twinkle are drawn over it (`twinkles`)
  const rnd = seeded(24);
  if (look.stars)
    for (let i = 0; i < ((w * horizon) / 560) * look.stars; i++) {
      const x = Math.floor(rnd() * w);
      const y = Math.floor(rnd() ** 1.25 * horizon * 0.9);
      const c = STARS[Math.floor(rnd() * STARS.length)];
      if (Math.hypot(x - disc.x, y - disc.y) < disc.r + u * 0.05) continue;
      s.px[y * w + x] = c;
      if (i % 19 === 0 && x > 1 && y > 1 && x < w - 2) for (const at of [-1, 1, -w, w]) s.px[y * w + x + at] = STARS[3];
    }
  yield;

  const clouds = inks(look.clouds);
  const k = u / 270;
  const place = (cloud, x, foot) => lay(s, cloud, Math.round(x - cloud.w / 2), Math.round(foot - cloud.h));
  if (season === "summer") {
    for (const [x, wide, high, seed] of upright
      ? [
          [0.9, 130, 150, 5],
          [0.12, 100, 96, 8],
          [0.55, 90, 60, 2],
        ]
      : [
          [0.36, 110, 66, 8],
          [0.72, 150, 104, 5],
          [0.95, 168, 134, 3],
          [0.54, 96, 44, 2],
          [0.06, 90, 40, 6],
        ]) {
      place(
        yield* tower(Math.round(wide * k), Math.round(high * k), night ? clouds.slice(1) : clouds, seed),
        W * x,
        horizon + 2,
      );
      yield;
    }
    place(yield* fairCloud(Math.round(46 * k), night ? clouds.slice(1) : clouds, 12), W * 0.47, H * 0.2);
    place(yield* fairCloud(Math.round(30 * k), night ? clouds.slice(1) : clouds, 17), W * 0.6, H * 0.13);
  } else if (season === "autumn") {
    for (const [x, y, wide, high, seed] of [
      [0.52, 0.2, 170, 15, 3],
      [0.86, 0.34, 190, 17, 9],
      [0.3, 0.47, 150, 12, 5],
      [0.7, 0.55, 120, 10, 11],
      [0.98, 0.14, 130, 11, 13],
    ]) {
      place(streak(Math.round(wide * k), Math.round(high * k), clouds, seed), W * x, H * y);
      yield;
    }
  } else if (season === "winter") {
    for (const [x, y, wide, high, seed] of [
      [0.6, 0.24, 180, 22, 2],
      [0.9, 0.42, 150, 17, 6],
      [0.3, 0.5, 130, 13, 8],
    ]) {
      place(streak(Math.round(wide * k), Math.round(high * k), clouds, seed, 0.55), W * x, H * y);
      yield;
    }
  }
  return { canvas: canvasOf(s) };
}
const STARS = inks(["#ffffff", "#d3e2ff", "#ffeec8", "#9fb6dc"]);
/** How bright it is right beside the sun. */
const nearDisc = (d, u) => 0.42 * Math.exp(-Math.max(0, d) / (u * 0.07));

/** In how many pictures the sun (or the moon) of one season turns into the next one's. */
export const PHASES = 8;

/**
 * The sun or the moon behind the seasons. There is only one of it, or two would be in the sky while a front goes by.
 * By night a year goes by: the full moon wanes to a sickle in summer, is gone for a moment, and comes back as the big one
 * of autumn.
 * @param {{W: number, H: number, u: number, night: boolean}} home
 * @param {number} n Which one: `PHASES * i` = the one of season i (0 = spring), and in between it changes.
 * @returns {{canvas: HTMLCanvasElement, x: number, y: number}} x/y = where its left upper corner belongs.
 */
export function paintFace({ W, H, u, night }, n) {
  const i = Math.min(YEAR.length - 2, Math.floor(n / PHASES));
  const f = n / PHASES - i;
  const [from, to] = [YEAR[i], YEAR[i + 1]].map((season) => BACKDROPS[season][night ? "night" : "day"]);
  const mix = (a, b) => a + (b - a) * f;
  const { x: cx, y: cy } = discPlace({ W, H });
  const r = mix(Math.round(u * from.disc.r), Math.round(u * to.disc.r));
  // winter brings its glow along
  const glowing = i === 2 ? f : 0;
  const glow = rgb(to.disc.glow);
  const reach = Math.ceil(r + (glowing ? u * 0.17 : 1));
  const s = createSheet(reach * 2 + 1, reach * 2 + 1, cx - reach, cy - reach);
  // the shadow on it: how far beside its middle, 2.2 = not on it any more
  const shadow = night ? mix(...[2.2, 0.62, -2.2, -2.2].slice(i, i + 2)) : 2.2;
  const seen = Math.min(1, Math.abs(shadow) / 0.62);
  const { noise, at: wisp } = wisps("autumn", W);
  const bars = night ? [0, 0, 1, 0].slice(i, i + 2).reduce(mix) : 0;
  const [faceA, faceB] = [from, to].map(({ disc }) => disc.tones.map(rgb));
  const bar = rgb(BACKDROPS.autumn.night.sky[4]);
  each(s, s.x0, s.y0, s.w, s.h, (x, y) => {
    const dx = x + 0.5 - cx;
    const dy = y + 0.5 - cy;
    const d = Math.hypot(dx, dy);
    if (d > r || Math.hypot(dx - r * shadow, dy + r * 0.2 * seen) < r * (1.04 - 0.06 * seen)) {
      const near = glowing * to.disc.power * nearDisc(d - r, u) * smooth(reach, r, d);
      return d > r && near > 0.02 ? pack(...glow, (Math.floor(near * 24 + bayer(x, y)) / 24) * 255) : 0;
    }
    let dark = 0.1 + (dy * 0.5 + dx * 0.44) / (r * 2) + (d / r) ** 2 * 0.36;
    if (night && Math.abs(shadow) > 1)
      for (const [sx, sy, sr] of SEAS)
        if (Math.hypot(dx / r - sx, dy / r - sy) < sr + (noise(x / 3, y / 3) - 0.5) * 0.1) dark += 0.48;
    const toneOf = (tones) =>
      tones[Math.min(tones.length - 1, Math.floor(clamp(dark, 0, 0.999) * (tones.length - 1) + bayer(x, y)))];
    const c = [...toneOf(faceA)];
    over(c, toneOf(faceB), f);
    // the big moon of autumn rises behind bars of cloud
    if (bars && dy > -r * 0.5) over(c, bar, smooth(0.2, 0.62, wisp(x, y)) * 0.72 * bars);
    return pack(...c);
  });
  return { canvas: canvasOf(s), x: s.x0, y: s.y0 };
}

/** Stars that twinkle, for scene/sky.js' `drawStars`. */
export function twinkles({ W, H, u, night }, season) {
  const look = BACKDROPS[season].night;
  if (!night) return [];
  const rnd = seeded(77);
  const disc = discPlace({ W, H });
  return Array.from({ length: Math.round((W * H) / 2600) }, (_, i) => ({
    x: Math.floor(rnd() * W),
    y: Math.floor(H * 0.05 + rnd() ** 1.2 * H * 0.55),
    phase: rnd() * TAU,
    speed: 0.3 + rnd() * 1.1,
    big: i % 5 === 0,
    color: ["#ffffff", "#d3e2ff", "#ffeec8"][Math.floor(rnd() * 3)],
  })).filter((star) => Math.hypot(star.x - disc.x, star.y - disc.y) > u * (look.disc.r + 0.06));
}

/**
 * Clouds that drift over the station.
 * @returns {Generator<void, {list: Array<{canvas: HTMLCanvasElement, x: number, y: number, speed: number}>}>}
 *   `x` = where it starts (a share of the way across the screen), `speed` in art pixels per second.
 */
export function* paintClouds({ W, H, u, night }) {
  const tones = inks(BACKDROPS.spring[night ? "night" : "day"].clouds);
  const k = u / 270;
  const disc = discPlace({ W, H });
  const list = [];
  for (const [x, y, wide, seed] of W < H
    ? [
        // on a narrow screen they go by above the sun or below it, or it would hardly ever be free
        [0.62, disc.y - u * 0.45, 84, 31],
        [0.08, disc.y - u * 0.24, 62, 34],
        [0.4, disc.y + u * 0.14, 70, 37],
        [0.86, disc.y + u * 0.42, 58, 41],
      ]
    : [
        [0.36, H * 0.13, 74, 31],
        [0.83, H * 0.15, 104, 34],
        [0.6, H * 0.32, 60, 37],
        [0.02, H * 0.4, 80, 41],
        [0.94, H * 0.45, 54, 43],
      ]) {
    const cloud = yield* fairCloud(Math.round(wide * k), tones, seed);
    list.push({ canvas: canvasOf(cloud), x, y: Math.round(y), speed: (0.8 + ((seed * 7) % 10) / 12) * k });
    yield;
  }
  return { list };
}

/* ---- the jump ---- */

/**
 * The sky behind the hilltop, without its sun: a glow in the middle, bands of cloud, and a sea of clouds far below.
 * @param {{W: number, H: number, u: number, night: boolean}} home
 */
export function* paintJumpSky({ W, H, u, night }) {
  const look = BACKDROPS.jump[night ? "night" : "day"];
  const s = createSheet(W, H);
  const stops = look.sky.map(rgb);
  const last = stops.length - 1;
  const glow = rgb(look.glow);
  const [light, middle] = look.clouds.map(rgb);
  const noise = valueNoise(seeded(5), 64);
  const { x: sx, y: sy, r } = sunPlace({ W, H, u });
  const c = [0, 0, 0];
  for (let y = 0, i = 0; y < H; y++) {
    if (y % 2 === 1) yield;
    const f = (y / (H - 1)) * last;
    const at = Math.min(last - 1, Math.floor(f));
    const base = stops[at].map((v, n) => v + (stops[at + 1][n] - v) * (f - at));
    for (let x = 0; x < W; x++, i++) {
      c[0] = base[0];
      c[1] = base[1];
      c[2] = base[2];
      const dx = x - sx;
      const dy = y - sy;
      const d = Math.hypot(dx, dy);
      // broad rays, so that it isn't just a round spot
      const ray = 0.5 + 0.5 * Math.sin(Math.atan2(dy, dx) * 14 + noise(d / 60, 3) * 2);
      over(c, glow, (night ? 0.34 : 0.62) * Math.exp(-Math.max(0, d - r) / (u * (0.24 + ray * 0.07))));
      const v = smooth(0.5, 0.78, fractal(noise, x / 120 + 5, y / 8 + (x / W) * 1.2, 4)) * 0.7;
      if (v > 0) over(c, night ? middle : light, v * (night ? 0.4 : 0.5));
      s.px[i] = coarse(c, x, y);
    }
  }
  if (look.stars) {
    const rnd = seeded(4);
    for (let i = 0; i < ((W * H) / 520) * look.stars; i++) {
      const x = Math.floor(rnd() * W);
      const y = Math.floor(rnd() ** 1.3 * H * 0.7);
      if (Math.hypot(x - sx, y - sy) > r * 1.24) s.px[y * W + x] = STARS[Math.floor(rnd() * 3)];
    }
  }
  yield;
  return { canvas: canvasOf(s) };
}

/**
 * A sea of clouds far below the jump. The sun is behind it: so the crests glow, and what is below them lies in the
 * shade, the deeper the nearer it is. A bit wider than the screen, so that it can drift.
 * @returns {Generator<void, {canvas: HTMLCanvasElement, y: number}>} `y` = where its upper edge belongs.
 */
export function* paintSea({ W, H, u, night }) {
  // by moonlight the darkest tones would turn the clouds into rocks
  const tones = inks(BACKDROPS.jump[night ? "night" : "day"].clouds).slice(0, night ? 5 : 6);
  const rnd = seeded(9);
  const noise = valueNoise(seeded(24), 32);
  const top = Math.round(H - u * 0.27);
  const wide = Math.ceil(W * 1.2);
  const s = createSheet(wide, H - top + 2);
  const light = wide * 0.5;
  for (const [row, size, shade] of [
    [0.05, 0.055, 0],
    [0.095, 0.08, 0.1],
    [0.15, 0.11, 0.2],
    [0.215, 0.14, 0.3],
  ]) {
    const deep = night ? shade * 0.4 : shade;
    const puffs = [];
    for (let x = -10; x < wide + 10; x += u * size * (0.55 + rnd() * 0.5)) {
      // it has hills and valleys
      const swell = 0.6 * Math.sin(x / (u * 0.21) + row * 40) + 0.4 * Math.sin(x / (u * 0.09));
      const r = u * size * (0.45 + rnd() * 0.5);
      puffs.push([x, u * (row - swell * 0.022) + r * 0.7, r]);
    }
    const floor = Math.round(u * (row + size * 0.6));
    each(s, 0, floor, wide, s.h - floor, (x, y) => tone(tones, 0.62 + deep, x, y, 0.8));
    yield;
    yield* heap(s, crowned(puffs, rnd), (x, y, nx, ny) => {
      const side = clamp((x - light) / (u * 0.9), -1, 1) * 0.42;
      const f = 0.72 + deep * 0.9 + ny * (0.86 - Math.abs(side) * 0.3) + nx * side;
      return tone(tones, clamp(f + (noise(x / 5, y / 4) - 0.5) * 0.22, 0, 0.999), x, y, 0.7);
    });
    yield;
  }
  return { canvas: canvasOf(s), y: top };
}

/** Where the giant sun or moon hangs while the wagon is in the air, and how big it is. */
export const sunPlace = ({ W, H, u }) => ({
  x: Math.round(W * 0.5),
  y: Math.round(H * (W < H ? 0.42 : 0.46)),
  r: Math.round(u * 0.4),
});

/** How much bigger than the sun its picture is: there has to be room for its corona. */
const CORONA = 1.42;

const SUN = inks(["#fffde2", "#fff5b8", "#ffe788", "#ffd15c", "#ffb443", "#fa9336"]);
const MOON = inks(["#fffdf2", "#f6f1e0", "#e2e2db", "#c6ced5", "#a7b6c8", "#889cb9", "#6b82a7"]);
/** In how many steps the giant sun (or moon) shrinks to the size of the one over the farm. */
const SHRINKS = 9;

/** Craters: [x, y, r], all over the moon. The first one is young: bright streaks run away from it. */
const CRATERS = [
  [-0.1, 0.66, 0.09],
  [-0.46, -0.52, 0.1],
  [0.16, -0.66, 0.08],
  [0.56, -0.42, 0.12],
  [-0.1, -0.12, 0.06],
  [0.32, 0.06, 0.09],
  [-0.68, 0.06, 0.09],
  [-0.36, 0.36, 0.13],
  [0.14, 0.36, 0.07],
  [0.58, 0.34, 0.11],
  [0.3, 0.7, 0.09],
  [-0.52, 0.6, 0.07],
  [0.78, 0.02, 0.06],
  [-0.2, -0.76, 0.06],
  [0.06, 0.14, 0.05],
  [-0.8, -0.24, 0.06],
  [0.42, -0.72, 0.05],
  [0.66, 0.6, 0.06],
];

/** How dark the giant moon is at a place (−1 … 1 from its middle): 0 = white, 1 = its darkest tone. */
function moonTone(noise, nx, ny, d, fine) {
  let f =
    0.19 + (nx * 0.42 + ny * 0.58) * 0.24 + d ** 7 * 0.2 + (fractal(noise, nx * 5 + 20, ny * 5 + 20, 4) - 0.5) * 0.3;
  // dark plains with ragged shores
  const shore = (fractal(noise, nx * 7 + 9, ny * 7 + 9, 3) - 0.5) * 0.2;
  let sea = 0;
  for (const [sx, sy, sr] of SEAS)
    sea = Math.max(sea, smooth(sr * 1.22, sr * 0.96, Math.hypot(nx - sx, ny - sy) + shore));
  f += sea * 0.3;
  if (!fine) return f;
  const [bx, by] = CRATERS[0];
  const away = Math.hypot(nx - bx, ny - by);
  const [ax, ay] = [(nx - bx) / (away || 1), (ny - by) / (away || 1)];
  f -= smooth(0.56, 0.74, noise(ax * 4 + 40, ay * 4 + 40)) * Math.exp(-away / 0.42) * 0.3;
  for (const [cx, cy, cr] of CRATERS) {
    const [qx, qy] = [(nx - cx) / cr, (ny - cy) / cr];
    const e = Math.hypot(qx, qy);
    if (e > 1.3) continue;
    // the light comes from the upper left: there the rim is bright outside and its wall dark inside
    const side = (qx * 0.7 + qy * 0.7) / (e || 1);
    f += e < 0.62 ? 0.09 : e < 1 ? side * -0.3 : side * 0.17 * smooth(1.3, 1.05, e);
  }
  return f;
}

/** The same for the giant sun: it boils a little, and gets deeper in colour towards its edge. */
function sunTone(noise, nx, ny, d, fine) {
  let f = 0.03 + d ** 3 * 0.5 + (ny + 0.4) * 0.2 + (fractal(noise, nx * 4 + 9, ny * 5 + 9, 4) - 0.5) * 0.36;
  if (fine)
    for (const [cx, cy, cr] of [
      [-0.3, 0.12, 0.05],
      [-0.22, 0.17, 0.03],
      [0.38, 0.3, 0.06],
      [0.3, 0.34, 0.03],
    ])
      f += 0.4 * smooth(cr * 1.5, cr * 0.5, Math.hypot(nx - cx, (ny - cy) * 1.5));
  return f;
}

/**
 * The giant sun (or moon) as a picture of its own, its middle in the middle.
 * @param {boolean} night
 * @param {number} r How big: half its width without the corona.
 * @param {number} k What it looks like: 1 = the giant one with everything there is on it … 0 = the one over the farm,
 *   whose glow is a part of the sky there.
 */
function* paintSun(night, r, k) {
  const half = Math.round(r * CORONA);
  const s = createSheet(half * 2 + 1, half * 2 + 1, -half, -half);
  const noise = valueNoise(seeded(12), 64);
  // lighter than the sky around it, or it would be a ring
  const corona = inks(night ? ["#bcd6ee", "#8fb4d8", "#6a94c0"] : ["#fffbdc", "#fff3b4", "#ffe58e"]);
  const [thick, thin] = night ? [0.46, 1.9] : [0.8, 1.25];
  const small = inks(DISC[night ? "night" : "day"].tones);
  const faces = (night ? MOON : SUN).map((c, i, { length }) =>
    blend(c, small[Math.min(small.length - 1, Math.floor((i / length) * small.length * 1.2))], 1 - k),
  );
  const face = night ? moonTone : sunTone;
  const edge = 1 + 0.3 / r; // or a single pixel would stick out on each of its four sides
  for (let y = -half; y <= half; y++) {
    if ((y + half) % 2 === 1) yield;
    for (let x = -half; x <= half; x++) {
      const d = Math.hypot(x, y) / r;
      const i = (y + half) * s.w + x + half;
      if (d <= edge) {
        s.px[i] = tone(faces, clamp(face(noise, x / r, y / r, d, k > 0.3), 0, 0.999), x + 200, y + 200, 0.95);
        continue;
      }
      if (d > CORONA || !k) continue;
      // the corona frays out in soft tongues, dot by dot
      const [ax, ay] = [x / d / r, y / d / r];
      const tongue = fractal(noise, ax * 7 + 30, ay * 7 + 30, 3);
      const f = (d - 1) / ((CORONA - 1) * (0.56 + smooth(0.2, 0.8, tongue) * 0.44));
      if (f < 1 && bayer(x + 200, y + 200) < thick * Math.sqrt(k) * (1 - f) ** thin)
        s.px[i] = corona[f < 0.24 ? 0 : f < 0.55 ? 1 : 2];
    }
  }
  // a few bands of cloud lie across it; when it shrinks, they go one after the other
  const clouds = inks(BACKDROPS.jump[night ? "night" : "day"].clouds).slice(1, 5);
  for (const [y, long, high, shift, seed, from] of [
    [0.36, 1.5, 0.1, -0.28, 3, 0.85],
    [0.56, 1.9, 0.13, 0.3, 7, 0.5],
    [0.05, 0.9, 0.06, 0.62, 5, 0.75],
    [0.78, 1.5, 0.12, -0.2, 9, 0.62],
  ]) {
    if (k < from) continue;
    const band = streak(Math.round(long * r), Math.round(high * r) + 3, clouds, seed, 0.8);
    lay(s, band, Math.round((shift - long / 2) * r), Math.round((y - high / 2) * r));
    yield;
  }
  return { canvas: canvasOf(s), r, half };
}

/** How big the sun (or the moon) over the farm is. */
export const discSize = ({ u, night }) => Math.round(u * DISC[night ? "night" : "day"].r);

/**
 * The giant sun in smaller and smaller sizes, so that each one is made of whole pixels. `list` runs from the biggest
 * down to one that can't be told from the one over the farm.
 */
export function* paintSuns({ W, H, u, night }) {
  const [big, small] = [sunPlace({ W, H, u }).r, discSize({ u, night })];
  const list = [];
  for (let i = 0; i <= SHRINKS; i++) {
    const f = i / SHRINKS;
    list.push(yield* paintSun(night, Math.round(big * (small / big) ** f), 1 - f));
  }
  return { list };
}

/** Small clouds that the wagon flies over, lit by the sun behind them. */
export function* paintPuffs({ u, night }) {
  const tones = inks(BACKDROPS.jump[night ? "night" : "day"].clouds);
  const list = [];
  for (const [wide, seed] of [
    [64, 51],
    [44, 53],
    [86, 57],
    [30, 61],
    [52, 67],
  ]) {
    list.push(canvasOf(yield* fairCloud(Math.round((wide * u) / 270), tones, seed)));
    yield;
  }
  return { list };
}

/* ---- birds ---- */

/** How high the tip of a goose's wing is, over one wingbeat. */
const BEAT = [1, 0.62, 0.06, -0.55, -0.8, -0.2];

/**
 * A wild goose in flight, looking to the right.
 * @returns {{pictures: HTMLCanvasElement[]}} One wingbeat; the goose is in the middle of every picture.
 */
export function paintGeese(night) {
  const feathers = inks(
    night ? ["#dfe9f2", "#b4c5d6", "#8298b1", "#5b7390"] : ["#fff4dc", "#dcc0a0", "#b08c72", "#836455"],
  );
  const belly = inks(night ? ["#f4f8fb", "#cbd8e4", "#9db1c6"] : ["#fffdf6", "#f6e8d4", "#d9bfa8"]);
  const dark = ink(night ? "#2f4159" : "#544243");
  const beak = ink(night ? "#d0a066" : "#f98a2c");
  return {
    pictures: BEAT.map((up) => {
      const s = createSheet(39, 35, -19, -18);
      const wing = (dx, dy, tones) => {
        const tip = dy - up * 15;
        area(
          s,
          [
            [dx + 5, dy - 1],
            [dx, dy + (tip - dy) * 0.6],
            [dx - 5, tip],
            [dx - 8, tip + (up > 0 ? 1.5 : -1.5)],
            [dx - 8, dy + (tip - dy) * 0.5],
            [dx - 6, dy + 1.5],
          ],
          (x, y) => {
            const f = Math.abs(y - dy) / Math.max(1, Math.abs(tip - dy));
            if (Math.abs(up) > 0.3 && f > 0.7) return dark;
            return tones[x > dx + 1 - f * 5 ? 0 : (y + 40) % 3 === 0 ? 2 : 1];
          },
        );
      };
      wing(2, -2, feathers.slice(1));
      area(
        s,
        [
          [-7, -2],
          [-14, -2],
          [-14, 1],
          [-7, 2],
        ],
        (x, y) => (y > -1 ? belly[1] : dark),
      );
      limb(s, -6, 0, 2.7, 3, 0, 3.4, feathers, 0.3);
      each(s, -9, 2, 14, 3, (x, y, before) => (before ? belly[y > 2 ? 1 : 0] : 0));
      // a long neck and a small head
      limb(s, 5, -1, 1.7, 14, -4, 0.9, feathers, 0.3);
      limb(s, 14, -4, 1.5, 15, -4, 1.4, feathers, 0.3);
      dot(s, 15, -5, dark);
      for (const [x, y] of [
        [17, -4],
        [18, -3],
        [17, -3],
      ])
        dot(s, x, y, beak);
      wing(0, -1, feathers);
      trace(s, blend(dark, ink("#1d1420"), 0.2));
      return canvasOf(s);
    }),
  };
}
