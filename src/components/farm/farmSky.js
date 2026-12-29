/* ====================================================================
   FARM SKY — what hangs over the valley
   --------------------------------------------------------------------
   Framework-free. A sky is painted once, a few rows at a time: its colours,
   thin high clouds, and whatever is special about the season (a rainbow, the
   Milky Way, a comet). Sun and moon are pictures of their own, with the light
   around them: on their usual place they are laid into the sky once and for
   all, but on the way to the valley they may stand somewhere else.
   The clouds that drift are in farmClouds.js.
   ==================================================================== */

import { bayer } from "../pixelArt.js";
import { clamp, fractal, makeCanvas, pack, rgb, seeded, smooth, valueNoise } from "../scene/pixelTools.js";

const RAINBOW = ["#ff7a6e", "#ffb057", "#ffe866", "#86dd86", "#6fbdf0", "#a58be8"].map(rgb);

/* ---- sun and moon ---- */

/** The phases of the moon: how far inside its lit part a point lies, below 0 in the dark one. `x`, `y` = −1 … 1 */
const PHASES = {
  crescent: (x, y) => Math.hypot(x - 0.52, y + 0.2) - 0.86,
  // the shadow comes from the lower right, and its edge runs from pole to pole
  gibbous: (x, y) => 0.4 * Math.sqrt(Math.max(0, 1 - (y * 0.92 - x * 0.39) ** 2)) - (x * 0.92 + y * 0.39),
};
/** The seas of the moon: where, and how big. */
const SEAS = [
  [-0.36, -0.26, 0.26],
  [0.08, -0.44, 0.17],
  [0.34, 0.14, 0.29],
  [-0.16, 0.34, 0.21],
  [0.48, -0.3, 0.12],
  [-0.62, 0.16, 0.11],
  [0.16, 0.66, 0.11],
];

/** Sun or moon by itself. */
function paintDisc({ tones, halo, kind }, r) {
  const size = r * 2 + 3;
  const canvas = makeCanvas(size, size);
  const ctx = canvas.getContext("2d");
  const img = ctx.createImageData(size, size);
  const buf = new Uint32Array(img.data.buffer);
  const list = tones.map((c) => pack(...rgb(c)));
  const dark = rgb(halo);
  const phase = PHASES[kind];
  for (let j = 0, i = 0; j < size; j++)
    for (let k = 0; k < size; k++, i++) {
      const [x, y] = [(k - r - 1) / r, (j - r - 1) / r];
      const d = Math.hypot(x, y);
      if (d > 1 + 0.3 / r) continue;
      const lit = phase ? phase(x, y) : 1;
      if (lit <= 0) {
        // the side that is turned away can just be made out, and there is some twilight at its edge
        buf[i] = lit > -0.1 ? pack(...rgb(tones.at(-1)), 120) : pack(...dark, 40);
        continue;
      }
      let f = 0.08 + (x + y * 0.9) * 0.23 + d * d * 0.4 + (1 - smooth(0, 0.3, lit)) * 0.4;
      if (kind) for (const [sx, sy, sr] of SEAS) if (Math.hypot(x - sx, y - sy) < sr) f += 0.36;
      buf[i] = list[clamp(Math.floor(f * list.length + (bayer(k, j) - 0.5) * 0.9), 0, list.length - 1)];
    }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

const STEPS = 30; // how many steps there are from dark to bright in the light around them

/** The light around it: a bright narrow ring, and a wide soft one that fills the haze. */
function* paintGlow({ halo, reach, power }, u) {
  const r = Math.round(u * clamp(reach * 2.4, 0.5, 0.95));
  const size = r * 2 + 1;
  const canvas = makeCanvas(size, size);
  const ctx = canvas.getContext("2d");
  const img = ctx.createImageData(size, size);
  const buf = new Uint32Array(img.data.buffer);
  const color = rgb(halo);
  const inks = Array.from({ length: STEPS + 1 }, (_, i) => pack(...color, Math.round((i / STEPS) * 255)));
  // how bright it is so many half pixels away from the middle
  const falls = Float32Array.from({ length: r * 2 + 2 }, (_, i) => {
    const d = i / 2 / u;
    const near = Math.exp(-((d / (reach * 0.36)) ** 2)) * 0.62;
    const wide = Math.exp(-d / (reach * 0.72)) * 0.62;
    return Math.min(0.96, (near + wide) * power) * smooth(1, 0.55, i / 2 / r) * STEPS;
  });
  for (let y = 0, i = 0; y < size; y++) {
    for (let x = 0; x < size; x++, i++) {
      const d = Math.sqrt((x - r) ** 2 + (y - r) ** 2);
      if (d <= r) buf[i] = inks[Math.floor(falls[Math.round(d * 2)] + bayer(x, y))];
    }
    if (y % 60 === 59) yield;
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

/**
 * Sun or moon with the light around it, wherever they are wanted.
 * @param {CanvasRenderingContext2D} ctx
 * @param {{picture: HTMLCanvasElement, glow: HTMLCanvasElement, r: number}} disc From paintSky.
 * @param {{x: number, y: number, r?: number}} at The middle of it, and how big it is.
 * @param {(n: number) => number} [snap] Rounds to what the canvas can show.
 */
export function drawDisc(ctx, disc, { x, y, r = disc.r }, snap = Math.round) {
  for (const c of [disc.glow, disc.picture]) {
    const [w, h] = [(c.width * r) / disc.r, (c.height * r) / disc.r];
    ctx.drawImage(c, snap(x - w / 2), snap(y - h / 2), w, h);
  }
}

/* ---- the sky ---- */

/**
 * The sky of a season.
 * @param {object} scene `{W, H, u, w, margin, night, look, discAt}`; the pictures are `margin` wider than the screen
 *   (W × H) on either side, and `discAt` = where on it sun or moon stand.
 * @param {number} seen How many rows of it are to be seen above the land.
 * @returns {Generator<void, {sky: HTMLCanvasElement, bare: HTMLCanvasElement, disc: object}>} `sky`, only as much of it
 *   as there is to be seen; `bare`, down to the lower edge of the screen, without sun and moon; and these as `disc`:
 *   {picture, glow, x, y (the middle, on the screen), r}
 */
export function* paintSky(scene, seen) {
  const { w, margin, u, look, discAt } = scene;
  const bare = yield* paintAir(scene);
  const [x, y] = discAt.map((v) => Math.floor(v) + 0.5);
  const r = Math.round(look.disc.r * u);
  const picture = paintDisc(look.disc, r);
  yield;
  const disc = { x, y, r, picture, glow: yield* paintGlow(look.disc, u) };
  const sky = makeCanvas(w, seen);
  const ctx = sky.getContext("2d");
  ctx.drawImage(bare, 0, 0);
  drawDisc(ctx, disc, { x: margin + x, y });
  return { sky, bare, disc };
}

function* paintAir({ W, H, u, w, margin, night, look, discAt }) {
  const canvas = makeCanvas(w, H);
  const ctx = canvas.getContext("2d");
  const img = ctx.createImageData(w, H);
  const buf = new Uint32Array(img.data.buffer);
  const stops = look.sky.map(rgb);
  const halo = rgb(look.disc.halo);
  const veils = (look.veils || []).map((v) => ({ ...v, rgb: rgb(v.color), noise: valueNoise(seeded(v.seed), 64) }));
  const upright = W < H;
  const milky = look.milky && galaxy(look.milky, { x: margin + W * 0.8, y: H * 0.25, u });
  const bow = look.rainbow && rainbow({ x: margin + W * 1.02, y: H * 0.84, r: Math.min(H * 0.7, W * 0.62), u });
  const comet = look.comet && tails({ x: margin + W * 0.8, y: H * (upright ? 0.15 : 0.24), u });
  const horizon = H * 0.76;
  const step = night ? 5 : 6;

  const c = [0, 0, 0];
  const to = ([r, g, b], a) => {
    c[0] += (r - c[0]) * a;
    c[1] += (g - c[1]) * a;
    c[2] += (b - c[2]) * a;
  };
  for (let y = 0, i = 0; y < H; y++) {
    const f = clamp(y / horizon, 0, 1) * (stops.length - 1);
    const s = Math.min(stops.length - 2, Math.floor(f));
    const row = stops[s].map((v, k) => v + (stops[s + 1][k] - v) * (f - s));
    // near the horizon the light spreads out sideways
    const low = Math.exp(-(((y - horizon * 0.96) / (H * 0.16)) ** 2)) * (night ? 0.16 : 0.34);
    const here = veils
      .map((v) => ({
        v,
        much: smooth(v.from - 0.06, v.from + 0.08, y / H) * (1 - smooth(v.to - 0.1, v.to + 0.04, y / H)),
      }))
      .filter(({ much }) => much > 0);
    for (let x = 0; x < w; x++, i++) {
      [c[0], c[1], c[2]] = row;
      const q = bayer(x, y);
      if (low > 0.01) to(halo, low * Math.max(0, 1 - Math.abs(x - margin - discAt[0]) / (W * 0.62)));
      milky?.(x, y, to);
      for (const { v, much } of here) {
        const bend = v.noise(x / (v.wide * 1.7) + 5, y / 40 + 3);
        const n = fractal(v.noise, x / v.wide + bend * 1.5, y / v.flat + bend * 2.4, 4);
        // in clear steps, or it would look as if somebody had taken a spray can
        const a = Math.floor(smooth(0.47, 0.74, n) * 5 + q) / 5;
        if (a) to(v.rgb, a * v.amount * much);
      }
      bow?.(x, y, to);
      comet?.(x, y, to);
      buf[i] = pack(...c.map((v) => clamp(Math.floor((v + q * step) / step) * step, 0, 255)));
    }
    if (y % (milky ? 5 : 8) === 0) yield;
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

/* Everything special about a sky: `(x, y, to)` paints one pixel of it with `to(color, how much)`. */

/** The Milky Way: a band that rises behind the hills and leans to the right, away from the questions. */
function galaxy({ a, b, core }, { x: cx, y: cy, u }) {
  const [one, two, light] = [a, b, core].map(rgb);
  const noise = valueNoise(seeded(4), 64);
  const specks = seeded(91);
  return (x, y, to) => {
    const [bx, by] = [(x - cx) / u, (y - cy) / u];
    const band = Math.exp(-(((by * 0.6 + bx * 0.8) / 0.15) ** 2));
    if (band < 0.02) return;
    const bend = fractal(noise, x / 48 + 7, y / 48 + 3, 2);
    const n = fractal(noise, x / 50 + bend * 2.2, y / 42 + 2, 5);
    const m = fractal(noise, x / 30 + 40, y / 26 + bend * 2.6, 4);
    // clouds of dust before it; and it gets fainter where it comes near to what is written
    const much = band * (0.3 + 0.7 * smooth(0.02, 0.12, Math.abs(m - 0.47))) * (0.5 + 0.5 * smooth(-0.34, -0.04, bx));
    to(one, smooth(0.34, 0.86, n * 0.62 + band * 0.44) * much * 0.6);
    to(two, smooth(0.46, 0.9, m * 0.6 + band * 0.44) * much * 0.36);
    to(light, smooth(0.62, 1, n * 0.5 + band * 0.5) * much * 0.32);
    if (specks() < band * 0.035) to([255, 250, 235], 0.2 + specks() * 0.5);
  };
}

/**
 * The light of sun or moon fills the haze as well: most of it lies right below them. Laid over a layer of land, wherever
 * there is some.
 * @param {object} scene @param {HTMLCanvasElement} picture @param {number} strength
 */
export function bathe({ W, w, margin, look, discAt }, picture, strength) {
  const strip = makeCanvas(w, 8);
  const own = strip.getContext("2d");
  const img = own.createImageData(w, 8);
  const buf = new Uint32Array(img.data.buffer);
  const color = rgb(look.disc.halo);
  for (let y = 0, i = 0; y < 8; y++)
    for (let x = 0; x < w; x++, i++) {
      const a = strength * Math.max(0, 1 - Math.abs(x - margin - discAt[0]) / (W * 0.62));
      buf[i] = pack(...color, (Math.floor(a * 16 + bayer(x, y)) / 16) * 255);
    }
  own.putImageData(img, 0, 0);
  const ctx = picture.getContext("2d");
  ctx.globalCompositeOperation = "source-atop";
  ctx.fillStyle = ctx.createPattern(strip, "repeat");
  ctx.fillRect(0, 0, picture.width, picture.height);
  ctx.globalCompositeOperation = "source-over";
}

/** A rainbow, half of it outside the picture: its middle at x/y, its radius r. */
function rainbow({ x: cx, y: cy, r, u }) {
  const n = RAINBOW.length;
  return (x, y, to) => {
    const band = (r - Math.hypot(x - cx, y - cy)) / (u * 0.012);
    if (band <= -2 || band > 90) return;
    if (band >= n + 2) return to([255, 255, 255], 0.1 * (1 - band / 90)); // it is lighter inside
    const edge = band < 0 ? 1 + band / 2 : band > n ? 1 - (band - n) / 2 : 1;
    const down = clamp((y - cy + r) / r, 0, 1);
    // (it is gone before it gets to the mountains, which are so pale that it would seem to be cut off there)
    const much = (0.36 + 0.2 * smooth(0, 0.6, down)) * (1 - smooth(0.4, 0.56, down));
    to(RAINBOW[clamp(Math.floor(band), 0, n - 1)], edge * much);
  };
}

/** A comet, its head at x/y, and its two tails: a broad one of dust and a narrow blue one of gas. */
function tails({ x: cx, y: cy, u }) {
  const long = u * 0.44;
  return (x, y, to) => {
    const [dx, dy] = [x - cx, y - cy];
    const along = (dx * 0.74 - dy * 0.67) / long;
    if (along < -0.1 || along > 1) return;
    if (along > 0) {
      const across = (dx * 0.67 + dy * 0.74) / u;
      const bent = across + along * along * 0.085;
      const dust = Math.exp(-((bent / (0.008 + along * 0.05)) ** 2)) * (1 - along) ** 1.3;
      const gas = Math.exp(-(((across - along * 0.05) / (0.005 + along * 0.014)) ** 2)) * (1 - along) ** 0.9;
      to([255, 240, 214], dust * 0.85);
      to([140, 190, 255], gas * 0.7);
    }
    const head = Math.hypot(dx, dy) / u;
    if (head < 0.05) to([255, 255, 246], clamp(1.35 - head / 0.014, 0, 1));
  };
}

/** Where the stars are that twinkle: `density` = 1 on an ordinary night. */
export function scatterStars({ W, H, u, look, discAt }, density) {
  const rnd = seeded(24);
  const n = Math.round(((W * H) / 900) * density);
  return Array.from({ length: n }, (_, i) => ({
    x: Math.floor(rnd() * W),
    y: Math.floor(rnd() ** 1.35 * H * 0.66),
    phase: rnd() * 6.3,
    speed: 0.3 + rnd() * 1.2,
    big: i % 17 === 0,
    color: ["#ffffff", "#d3e2ff", "#ffeec8", "#ffffff"][Math.floor(rnd() * 4)],
  })).filter((s) => Math.hypot(s.x - discAt[0], s.y - discAt[1]) > (look.disc.r + 0.05) * u);
}
