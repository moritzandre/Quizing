/* ====================================================================
   FARM SKY — what hangs over the valley
   --------------------------------------------------------------------
   Framework-free. A sky is painted once, a few rows at a time: its colours,
   the sun or the moon in the upper left, thin high clouds, and whatever is
   special about the season (a rainbow, the Milky Way, a comet). The clouds
   that drift are pictures of their own, lit from the upper left like
   everything else in the valley.
   ==================================================================== */

import { bayer } from "../pixelArt.js";
import { clamp, fractal, makeCanvas, pack, ramp, rgb, seeded, smooth, valueNoise } from "../scene/pixelTools.js";

const RAINBOW = ["#ff7a6e", "#ffb057", "#ffe866", "#86dd86", "#6fbdf0", "#a58be8"].map(rgb);

/** The phases of the moon: how far inside its lit part a point lies, below 0 in the dark one. `x`, `y` = −1 … 1 */
const PHASES = {
  crescent: (x, y) => Math.hypot(x - 0.52, y + 0.2) - 0.86,
  // the shadow comes from the lower right, and its edge runs from pole to pole
  gibbous: (x, y) => 0.4 * Math.sqrt(Math.max(0, 1 - (y * 0.92 - x * 0.39) ** 2)) - (x * 0.92 + y * 0.39),
};
/** The dark spots on the moon: where, and how big. */
const SPOTS = [
  [-0.36, -0.28, 0.25],
  [-0.12, -0.5, 0.15],
  [0.22, -0.16, 0.2],
  [0.42, 0.2, 0.15],
  [-0.08, 0.3, 0.23],
  [-0.5, 0.26, 0.12],
  [0.16, 0.62, 0.1],
];

/**
 * @param {object} scene `{W, H, u, w, margin, night, look, disc}`; the picture is `margin` wider than the screen
 *   (W × H) on either side, and `disc` = where sun or moon stand on it.
 * @param {number} h How many rows of it are to be seen above the land.
 * @returns {Generator<void, HTMLCanvasElement>}
 */
export function* paintSky({ W, H, u, w, margin, night, look, disc: [sunX, sunY] }, h) {
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext("2d");
  const img = ctx.createImageData(w, h);
  const buf = new Uint32Array(img.data.buffer);
  const stops = look.sky.map(rgb);
  const { disc, milky } = look;
  const [dx0, dy0, dr] = [margin + sunX, sunY, Math.round(disc.r * u)];
  const tones = disc.tones.map(rgb);
  const halo = rgb(disc.halo);
  const reach = disc.reach * u;
  const veils = (look.veils || []).map((v) => ({ ...v, rgb: rgb(v.color), noise: valueNoise(seeded(v.seed), 64) }));
  const galaxy = milky && { a: rgb(milky.a), b: rgb(milky.b), core: rgb(milky.core), noise: valueNoise(seeded(4), 64) };
  const specks = seeded(91);
  const bow = look.rainbow && { x: margin + W * 0.6, y: H * 0.84, r: Math.min(H * 0.7, W * 0.62), wide: u * 0.012 };
  const horizon = H * 0.76;
  const step = night ? 5 : 6;

  for (let y = 0; y < h; y++) {
    const f = clamp(y / horizon, 0, 1) * (stops.length - 1);
    const s = Math.min(stops.length - 2, Math.floor(f));
    const [sr, sg, sb] = stops[s].map((v, k) => v + (stops[s + 1][k] - v) * (f - s));
    // near the horizon the light spreads out sideways
    const low = Math.exp(-(((y - horizon * 0.96) / (H * 0.16)) ** 2)) * (night ? 0.16 : 0.34);
    for (let x = 0; x < w; x++) {
      let [r, g, b] = [sr, sg, sb];
      const to = (c, a) => {
        r += (c[0] - r) * a;
        g += (c[1] - g) * a;
        b += (c[2] - b) * a;
      };
      const [ox, oy] = [x - dx0, y - dy0];
      const d = Math.sqrt(ox * ox + oy * oy);
      if (low > 0.01) to(halo, low * Math.max(0, 1 - Math.abs(ox) / (W * 0.62)));
      if (d < reach) to(halo, disc.strength * (1 - d / reach) ** 2);

      if (galaxy) {
        // from the lower left to the upper right, thinner behind the game
        const bx = (x - w / 2) / u;
        const by = (y - H * 0.34) / u;
        const across = (by * 0.88 + bx * 0.36) / 0.2;
        const band = Math.exp(-across * across);
        const n = galaxy.noise;
        const wx = fractal(n, x / 46 + 9, y / 46 + 2, 2);
        const cloud = fractal(n, x / 40 + wx * 2, y / 34 + wx * 2, 4);
        // clouds of dust before it, here and there
        const dust = 1 - smooth(0, 0.15, Math.abs(fractal(n, x / 38 + 40 + wx * 2, y / 26 + 9, 3) - 0.5));
        const lane = 1 - 0.62 * dust * smooth(0.36, 0.66, n(x / 52 + 21, y / 40 + 33));
        const calm = 1 - 0.45 * Math.exp(-((bx / 0.4) ** 2) - ((y - H * 0.5) / (H * 0.26)) ** 2);
        to(galaxy.a, smooth(0.34, 0.8, cloud * 0.62 + band * 0.42) * 0.7 * lane * calm);
        to(galaxy.b, smooth(0.42, 0.86, cloud * 0.4 + band * 0.52) * 0.5 * lane * calm);
        to(galaxy.core, smooth(0.62, 1.02, cloud * 0.5 + band * 0.6) * 0.5 * lane * calm);
        if (specks() < 0.004 + band * 0.03 * calm) to([255, 250, 235], 0.25 + specks() * 0.6);
      }

      for (const v of veils) {
        const at = y / H;
        const there = smooth(v.from - 0.06, v.from + 0.08, at) * (1 - smooth(v.to - 0.1, v.to + 0.04, at));
        if (there <= 0) continue;
        const bend = v.noise(x / (v.wide * 1.7) + 5, y / 40 + 3);
        const n = fractal(v.noise, x / v.wide + bend * 1.5, y / v.flat + bend * 2.4, 4);
        to(v.rgb, smooth(0.47, 0.74, n) * v.amount * there);
      }

      if (bow) {
        const band = (bow.r - Math.hypot(x - bow.x, y - bow.y)) / bow.wide;
        if (band > -2 && band < RAINBOW.length + 2) {
          const c = RAINBOW[clamp(Math.floor(band), 0, RAINBOW.length - 1)];
          const edge = band < 0 ? 1 + band / 2 : band > RAINBOW.length ? 1 - (band - RAINBOW.length) / 2 : 1;
          to(c, 0.52 * edge * smooth(-0.02, 0.14, y / H) * (0.72 + 0.28 * smooth(0.2, 0.7, y / H)));
        } else if (band >= RAINBOW.length + 2 && band < 90) to([255, 255, 255], 0.1 * (1 - band / 90)); // it is lighter inside
      }

      if (d <= dr + 0.3) {
        const [nx, ny] = [ox / dr, oy / dr];
        const lit = PHASES[disc.kind]?.(nx, ny) ?? 1;
        if (lit > 0) {
          let shade = clamp(0.3 + nx * 0.36 + ny * 0.42, 0, 0.999) * (tones.length - 1) + 1 - smooth(0, 0.3, lit);
          if (night) for (const [px, py, pr] of SPOTS) if (Math.hypot(nx - px, ny - py) < pr) shade += 0.62;
          const i = Math.min(tones.length - 1, Math.floor(shade + bayer(x, y) * 0.9));
          buf[y * w + x] = pack(...tones[i]);
          continue;
        }
        to(halo, 0.18); // the dark side of the moon, and the twilight at its edge
        if (lit > -0.1) to(tones.at(-1), 0.42);
      }
      const q = bayer(x, y) * step;
      const c = (v) => clamp(Math.floor((v + q) / step) * step, 0, 255);
      buf[y * w + x] = pack(c(r), c(g), c(b));
    }
    if (y % (galaxy ? 5 : 10) === 0) yield;
  }
  ctx.putImageData(img, 0, 0);
  if (look.comet) paintComet(ctx, margin + W * (W > H ? 0.8 : 0.7), H * 0.21, u);
  return canvas;
}

/** A comet with its two tails, on its way down to the left. */
function paintComet(ctx, cx, cy, u) {
  const long = u * 0.3;
  const tail = (angle, spread, colors, length, strength) => {
    for (let i = 0; i < length; i++) {
      const half = 1 + i * spread;
      const [mx, my] = [cx + Math.cos(angle) * i, cy + Math.sin(angle) * i];
      for (let j = -half; j <= half; j++) {
        const x = Math.round(mx - Math.sin(angle) * j);
        const y = Math.round(my + Math.cos(angle) * j);
        const a = (1 - i / length) ** 1.5 * (1 - Math.abs(j) / (half + 1)) * strength;
        if (bayer(x, y) > a * 1.5) continue;
        ctx.globalAlpha = clamp(0.25 + a, 0, 0.9);
        ctx.fillStyle = colors[Math.min(colors.length - 1, Math.floor((i / length) * colors.length))];
        ctx.fillRect(x, y, 1, 1);
      }
    }
  };
  tail(-0.66, 0.1, ["#ffffff", "#d6e6ff", "#9dbcf6", "#6f8fe0"], long, 0.9);
  tail(-0.4, 0.04, ["#bfe4ff", "#86b8ff", "#5f86e6"], long * 0.8, 0.7);
  ctx.globalAlpha = 1;
  ctx.fillStyle = "#cfe4ff";
  ctx.fillRect(Math.round(cx) - 2, Math.round(cy) - 1, 5, 3);
  ctx.fillRect(Math.round(cx) - 1, Math.round(cy) - 2, 3, 5);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(Math.round(cx) - 1, Math.round(cy) - 1, 3, 3);
}

/** Where the stars are that twinkle: `density` = 1 on an ordinary night. */
export function scatterStars({ W, H, u, look, disc }, density) {
  const rnd = seeded(24);
  const n = Math.round(((W * H) / 900) * density);
  return Array.from({ length: n }, (_, i) => ({
    x: Math.floor(rnd() * W),
    y: Math.floor(rnd() ** 1.35 * H * 0.66),
    phase: rnd() * 6.3,
    speed: 0.3 + rnd() * 1.2,
    big: i % 17 === 0,
    color: ["#ffffff", "#d3e2ff", "#ffeec8", "#ffffff"][Math.floor(rnd() * 4)],
  })).filter((s) => Math.hypot(s.x - disc[0], s.y - disc[1]) > look.disc.r * u * 1.35);
}

/**
 * One cloud: balls of steam that pile up on a flat foot.
 * @param {number} w
 * @param {number} h
 * @param {string[]} colors From the lit side to the foot.
 * @param {number} seed
 * @returns {HTMLCanvasElement}
 */
export function paintCloud(w, h, colors, seed) {
  const rnd = seeded(seed);
  w = Math.round(w);
  h = Math.round(h);
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext("2d");
  const img = ctx.createImageData(w, h);
  const buf = new Uint32Array(img.data.buffer);
  const near = new Float32Array(w * h).fill(-1e9);
  const lit = new Float32Array(w * h);
  const puff = (cx, cy, r, z) => {
    for (let y = Math.max(0, Math.floor(cy - r)); y <= Math.min(h - 1, cy + r); y++)
      for (let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(w - 1, cx + r); x++) {
        const nx = (x + 0.5 - cx) / r;
        const ny = (y + 0.5 - cy) / r;
        const d = nx * nx + ny * ny;
        if (d > 1) continue;
        const nz = Math.sqrt(1 - d);
        const i = y * w + x;
        if (z + nz * r <= near[i]) continue;
        near[i] = z + nz * r;
        lit[i] = 0.5 - nx * 0.3 - ny * 0.46 + nz * 0.12;
      }
  };
  /** A ball with a crown of smaller ones, so that nobody takes it for one. */
  const heap = (cx, cy, r, z) => {
    puff(cx, cy, r, z);
    const n = Math.round(4 + r * 0.7);
    for (let i = 0; i < n; i++) {
      const a = -Math.PI * (0.08 + ((i + rnd() * 0.7) / n) * 0.95);
      const s = r * (0.3 + rnd() * 0.24);
      puff(cx + Math.cos(a) * r * 0.78, cy + Math.sin(a) * r * 0.74, s, z + r * 0.42);
    }
  };
  const tall = h / w > 0.4;
  const size = h * (tall ? 0.2 : 0.34);
  const n = Math.max(4, Math.round((w / size) * 0.9));
  const lean = rnd() * 0.3 - 0.15;
  for (let i = 0; i < n; i++) {
    const f = (i + 0.5) / n;
    // higher in the middle, with a second summit
    const top =
      Math.sin(clamp(f + lean * Math.sin(f * Math.PI), 0, 1) * Math.PI) ** 1.1 *
      (0.62 + 0.38 * rnd()) *
      (h - size * 1.6);
    for (let up = 0; up <= top; up += size * (0.62 + rnd() * 0.3)) {
      const r = size * (0.72 + rnd() * 0.5) * (1 - 0.3 * (up / h));
      const x = clamp(f * w + (rnd() - 0.5) * size * 0.9, r * 1.34, w - r * 1.34);
      heap(x, h - r * 0.62 - up, r, rnd() * size * 1.4 - up * 0.25);
    }
  }
  const tones = ramp(colors, colors.length);
  const last = colors.length - 1;
  const hem = valueNoise(rnd, 16);
  for (let y = 0, i = 0; y < h; y++)
    for (let x = 0; x < w; x++, i++) {
      if (near[i] < -1e8 || y > h - 1 - hem(x / 6, 3) * h * 0.09 - hem(x / 2, 9) * 1.4) continue;
      const foot = smooth(0.42, 1.04, y / h);
      // the side away from the sun lies in the shade of the rest, which only shows in the big ones
      const side = tall ? clamp((x / w - 0.3) * 0.34 + (y / h - 0.3) * 0.2, 0, 0.3) : 0;
      const dark = clamp(1.02 - lit[i] * (tall ? 1.02 : 1.16) + side, 0, 1) * (1 - foot * 0.35) + foot * 0.62;
      buf[i] = tones[clamp(Math.floor(dark * last + 0.12 + bayer(x, y) * 0.76), 0, last)];
    }
  ctx.putImageData(img, 0, 0);
  return canvas;
}
