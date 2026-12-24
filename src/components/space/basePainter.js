/* ====================================================================
   BASE PAINTER — the still parts of the space scene
   --------------------------------------------------------------------
   Framework-free. A small moon with a base on it: a garden dome, habitat
   modules, a control tower and a launch pad, under the sky of whatever world
   the quiz has travelled to. Paints each layer once for a given size, theme
   and world, and reports where the windows, lamps and the pad ended up, so
   spaceScene.js can bring them to life.

   Sizes are in art pixels; `u` is the shorter screen side, so the same
   picture composes on a TV and on a phone. Layers are MARGIN wider than the
   screen on either side, because the camera sways. The middle stays calm: the
   game sits on top of it.
   ==================================================================== */

import { bayer } from "../pixelArt.js";
import {
  TAU,
  ball,
  box,
  clamp,
  fractal,
  makeCanvas,
  pack,
  paintPixels,
  pick,
  ramp,
  rgb,
  seeded,
  smooth,
  valueNoise,
} from "../scene/pixelTools.js";
import { createPlanet, worldAt } from "./planets.js";

export const MARGIN = 16;

const NIGHT = {
  crest: "#c3b4f7",
  ground: ["#8a7dcc", "#61559f", "#41367b", "#271f53"],
  hillCrest: "#7567bd",
  hill: ["#493e88", "#2e265f"],
  ridgeCrest: "#544a99",
  ridge: ["#352d6b", "#272053"],
  hollow: ["#2b2359", "#3f3577", "#62569f"],
  metal: ["#f2f3ff", "#bcc2ec", "#8087bd", "#515790", "#2f3362"],
  glass: ["#b4eeff", "#62bbe8", "#3577ba", "#22498e", "#182f66"],
  garden: "#ffe49a",
  leaves: ["#a5f08a", "#4fc36c", "#27855a"],
  trunk: "#5b3a4a",
  pane: "#1c204b",
  lit: "#ffd87a",
  litHot: "#fff6d2",
  litDim: "#dd9a3c",
  cool: "#8df1ff",
  solar: ["#5b8cff", "#3657cf", "#22368f"],
  grid: "#9fb4ff",
  accent: "#ff8a3d",
  hull: ["#ffffff", "#e3e6fb", "#b4badf", "#7d84b3"],
  red: ["#ff6b70", "#ee3f52", "#b32a45"],
  glowOnGround: "#ffd58a",
  smoke: "#cdc4f0",
  smokeAlpha: 0.6,
};

const DAY = {
  crest: "#ffffff",
  ground: ["#fff6f0", "#f6e4f2", "#e2cdee", "#c9b2e2"],
  hillCrest: "#fbf0fd",
  hill: ["#e6d2f3", "#d0b9e8"],
  ridgeCrest: "#eee2fb",
  ridge: ["#dccef4", "#cdc2f1"],
  hollow: ["#c4aedf", "#d8c4ea", "#efe0f5"],
  metal: ["#ffffff", "#eceefa", "#c9cce4", "#9a9fc0", "#6d7299"],
  glass: ["#f2fdff", "#c3efff", "#8fd3f2", "#63b0de", "#478cc4"],
  garden: "#fff3bf",
  leaves: ["#a8ec7f", "#5cc66a", "#2f9560"],
  trunk: "#8a5b4c",
  pane: "#5b6b9a",
  lit: "#ffe08a",
  litHot: "#fff9df",
  litDim: "#efc163",
  cool: "#c9f7ff",
  solar: ["#7fa6ff", "#4f74e6", "#3a55bd"],
  grid: "#d6e0ff",
  accent: "#ff8a3d",
  hull: ["#ffffff", "#f1f2fc", "#cfd3ea", "#a3a8c8"],
  red: ["#ff7a78", "#f24d5c", "#c4364e"],
  glowOnGround: null,
  smoke: "#ffffff",
  smokeAlpha: 0.85,
};

/** The colours of everything that is built, wherever it stands. */
export const toolsOf = (night) => (night ? NIGHT : DAY);

/** `hex` pulled towards another colour. */
export const mix = (hex, other, amount) => {
  const a = rgb(hex);
  const b = rgb(other);
  return `#${a
    .map((v, i) =>
      Math.round(v + (b[i] - v) * amount)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
};

/** The land takes on some of the sky's colour. */
function palette(night, world) {
  const P = toolsOf(night);
  const sky = night ? world.night.sky : world.day.sky;
  const tint = night ? sky[3] : sky[1];
  const soft = (list, amount) => list.map((c) => mix(c, tint, amount));
  return {
    ...P,
    crest: mix(P.crest, night ? sky[4] : sky[4], 0.24),
    ground: soft(P.ground, night ? 0.24 : 0.14),
    hillCrest: mix(P.hillCrest, sky[4], 0.35),
    hill: soft(P.hill, night ? 0.38 : 0.3),
    ridgeCrest: mix(P.ridgeCrest, sky[4], 0.42),
    ridge: soft(P.ridge, night ? 0.5 : 0.45),
    hollow: soft(P.hollow, 0.2),
  };
}

/* ---- the sky ---- */

/**
 * The sky of a world, painted bit by bit so that travelling doesn't stutter.
 * @returns {{canvas: HTMLCanvasElement, work: (until?: number) => boolean}} `work` goes on
 *   until that moment (performance.now()) and returns true once the picture is finished.
 */
export function startSky(W, H, world, night) {
  const w = W + MARGIN * 2;
  const h = H + 4;
  const u = Math.min(W, H);
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext("2d");
  const img = ctx.createImageData(w, h);
  const buf = new Uint32Array(img.data.buffer);
  const { sky, clouds } = night ? world.night : world.day;
  const stops = sky.map(rgb);
  const [a, b] = clouds.map(rgb);
  const seed = worldSeed(world);
  const noise = valueNoise(seeded(seed), 64);
  const random = seeded(seed + 1);
  const step = night ? 8 : 6; // how coarse the colours are, which is what makes it dither
  let y = 0;

  const row = () => {
    const f = clamp(y / (H * 0.86), 0, 1) * (stops.length - 1);
    const at = Math.min(stops.length - 2, Math.floor(f));
    const base = stops[at].map((v, k) => v + (stops[at + 1][k] - v) * (f - at));
    for (let x = 0; x < w; x++) {
      const bx = (x - w / 2) / u;
      const by = (y - H * 0.34) / u;
      const wx = fractal(noise, x / 52 + 7, y / 52 + 3, 2);
      const wy = fractal(noise, x / 52 + 31, y / 52 + 17, 2);
      let [r, g, bl] = base;
      if (night) {
        // a milky way from the lower left to the upper right, thinner behind the game
        const band = Math.exp(-(((by * 0.86 + bx * 0.34) / 0.27) ** 2));
        const calm = 1 - 0.5 * Math.exp(-((bx / 0.42) ** 2) - ((y - H * 0.5) / (H * 0.28)) ** 2);
        const n = fractal(noise, x / 62 + wx * 2.4, y / 46 + wy * 2.4, 5);
        const m = fractal(noise, x / 38 + 50 - wy * 2.2, y / 32 + 20 + wx * 2.2, 4);
        const dust = 0.45 + 0.55 * smooth(0.015, 0.11, Math.abs(m - 0.5)); // dark lanes
        const da = smooth(0.44, 0.84, n * 0.72 + band * 0.34) * 0.78 * dust * calm;
        const db = smooth(0.46, 0.86, m * 0.72 + band * 0.32) * 0.62 * dust * calm;
        const core = smooth(0.72, 1.02, n * 0.62 + band * 0.5) * 0.4 * dust * calm;
        const over = (v, k) => 255 - (255 - v) * (1 - (a[k] / 255) * da) * (1 - (b[k] / 255) * db) * (1 - core * 0.8);
        r = over(r, 0);
        g = over(g, 1);
        bl = over(bl, 2);
        if (random() < 0.004 + band * 0.018) {
          const speck = 34 + random() * 70;
          r += speck;
          g += speck;
          bl += speck;
        }
      } else {
        // high, thin veils of cloud
        const n = fractal(noise, x / 90 + wx * 2, y / 26 + wy * 1.4, 4);
        const veil = smooth(0.5, 0.8, n) * 0.7 * (1 - y / H);
        const warm = smooth(0.52, 0.85, fractal(noise, x / 70 + 40, y / 30 + 9, 3)) * 0.5;
        const over = (v, k) => {
          const c = v + (b[k] - v) * warm;
          return c + (a[k] - c) * veil;
        };
        r = over(r, 0);
        g = over(g, 1);
        bl = over(bl, 2);
      }
      const d = bayer(x, y);
      const q = (v) => clamp(Math.floor(v / step + d) * step, 0, 255);
      buf[y * w + x] = pack(q(r), q(g), q(bl));
    }
  };

  let done = false;
  return {
    canvas,
    work(until = Infinity) {
      if (done) return true;
      while (y < h) {
        row();
        y += 1;
        if (performance.now() > until) return false;
      }
      ctx.putImageData(img, 0, 0);
      return (done = true);
    },
  };
}

const worldSeed = (world) => (world.nebula ?? world.planet.seed) * 13 + 5;

/* ---- the land ---- */

/** Fill everything below a skyline: a crest on top, then a dithered slope. */
export function slope(ctx, w, h, topAt, crest, colors, depth) {
  const tones = ramp(colors, 10);
  const edge = ramp([crest, crest], 2)[0];
  paintPixels(ctx, w, h, (x, y) => {
    const down = y - topAt[x];
    if (down < 0) return 0;
    return down === 0 ? edge : pick(tones, down / depth, x, y);
  });
}

/** A crater, seen at a slant and lit from the left. */
function crater(ctx, P, cx, cy, rx) {
  const ry = Math.max(1.5, rx * 0.34);
  for (let y = Math.floor(-ry); y <= ry; y++)
    for (let x = Math.floor(-rx); x <= rx; x++) {
      const d = Math.hypot(x / rx, y / ry);
      if (d > 1) continue;
      const px = Math.round(cx + x);
      const py = Math.round(cy + y);
      if (d > 0.76) box(ctx, px, py, 1, 1, x + y * 2 > rx * 0.15 ? P.crest : P.hollow[2]);
      else box(ctx, px, py, 1, 1, pick(P.hollow, clamp(0.45 + (x / rx) * 0.5, 0, 1), px, py));
    }
}

const rock = (ctx, P, x, y, r) => {
  ball(ctx, Math.round(x), Math.round(y - r * 0.5), r, [P.crest, P.ground[0], P.ground[1], P.ground[2]], -1);
};

/* ---- the base ---- */

export const lamp = (scene, x, y, color, r, size = 1) =>
  scene.lamps.push({ x: Math.round(x), y: Math.round(y), color, r, size });

export function pane(ctx, scene, x, y, w, h, r, cool = false) {
  const { P } = scene;
  const at = { x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h), r, cool };
  box(ctx, at.x - 1, at.y - 1, at.w + 2, at.h + 2, P.metal[3]);
  box(ctx, at.x, at.y, at.w, at.h, P.pane);
  scene.panes.push(at);
}

/** The garden under glass. */
function dome(ctx, scene, cx, base, r, rnd) {
  const { P } = scene;
  const half = (dy) => Math.sqrt(Math.max(0, r * r - dy * dy));
  for (let dy = 0; dy <= r; dy++)
    for (let dx = -Math.floor(half(dy)); dx <= half(dy); dx++) {
      const warm = Math.max(0, 1 - dy / (r * 0.62)) * 0.62; // lamps between the plants
      const f = clamp(0.44 + (dx / r) * 0.36 - (dy / r) * 0.26, 0, 1);
      const x = cx + dx;
      box(ctx, x, base - dy, 1, 1, bayer(x, dy) < warm ? P.garden : pick(P.glass, f, x, dy));
    }
  const plants = Math.max(3, Math.round(r / 6));
  for (let i = 0; i < plants; i++) {
    const f = ((i + 0.5) / plants) * 2 - 1;
    const x = Math.round(cx + f * r * 0.74);
    const tall = Math.round(half(f * r * 0.74) * (0.34 + rnd() * 0.34));
    box(ctx, x, base - tall, 1, tall, P.trunk);
    ball(ctx, x, base - tall, Math.max(1, Math.round(r * (0.09 + rnd() * 0.06))), P.leaves, -1);
  }
  // struts: a net of triangles
  const rings = [0, 0.36, 0.68, 0.9].map((f) => Math.round(f * r));
  const spokes = 5;
  const knot = (ring, k) => {
    const f = (k / spokes) * 2 - 1;
    return [cx + f * half(rings[ring]), base - rings[ring]];
  };
  const strut = ([x0, y0], [x1, y1]) => {
    const n = Math.max(1, Math.round(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    for (let i = 0; i <= n; i++) {
      const x = Math.round(x0 + ((x1 - x0) * i) / n);
      const y = Math.round(y0 + ((y1 - y0) * i) / n);
      box(ctx, x, y, 1, 1, P.metal[x < cx ? 1 : 2]);
    }
  };
  for (let ring = 0; ring < 3; ring++)
    for (let k = 0; k <= spokes; k++) {
      strut(knot(ring, k), knot(ring + 1, k));
      if (k < spokes) {
        strut(knot(ring, k), knot(ring + 1, k + 1));
        if (ring) strut(knot(ring, k), knot(ring, k + 1));
      }
    }
  for (let a = Math.PI; a <= TAU; a += 0.6 / r) {
    const x = Math.round(cx + Math.cos(a) * r);
    box(ctx, x, base + Math.sin(a) * r, 1, 1, P.metal[x < cx ? 0 : 2]);
  }
  // the shine on the glass
  for (let a = 3.6; a < 4.25; a += 0.6 / r)
    for (const f of [0.83, 0.79]) box(ctx, cx + Math.cos(a) * r * f, base + Math.sin(a) * r * f, 1, 1, "#ffffff");
  // the foundation, with lamps all along it
  const w = r + 3;
  for (let j = 0; j < 4; j++)
    for (let x = cx - w; x <= cx + w; x++) box(ctx, x, base + j, 1, 1, pick(P.metal, 0.15 + j * 0.22, x, j));
  for (let x = cx - w + 2, i = 0; x < cx + w; x += 5, i++)
    lamp(scene, x, base + 1, i % 2 ? "#6fe9ff" : "#ffd75e", rnd());
  scene.domes.push({ x: cx, y: base, r });
}

/** A habitat: a tube on legs, with windows and a stripe. */
export function habitat(ctx, scene, x, base, w, h, rnd, legs = 3) {
  const { P } = scene;
  x = Math.round(x);
  for (const lx of [x + 3, x + w - 5]) box(ctx, lx, base - legs, 2, legs + 2, P.metal[3]);
  const y = Math.round(base - legs - h);
  for (let j = 0; j < h; j++) {
    const inset = j === 0 || j === h - 1 ? 2 : j === 1 || j === h - 2 ? 1 : 0;
    for (let i = inset; i < w - inset; i++)
      box(ctx, x + i, y + j, 1, 1, pick(P.metal, clamp(0.02 + (j / h) * 0.78 + (i / w) * 0.08, 0, 1), x + i, y + j));
  }
  for (let i = 10; i < w - 3; i += 10) box(ctx, x + i, y + 1, 1, h - 2, P.metal[3]);
  box(ctx, x + 1, y + h - 3, w - 2, 1, P.accent);
  const wh = Math.max(3, Math.round(h * 0.3));
  for (let i = 3; i + 4 < w - 1; i += 10) pane(ctx, scene, x + i, y + 3, 4, wh, rnd(), rnd() < 0.35);
}

/** The control tower: a stalk with a glass cabin and a beacon on top. */
export function tower(ctx, scene, cx, base, h, rnd) {
  const { P, k } = scene;
  cx = Math.round(cx);
  const cabin = Math.round(10 * k);
  for (let j = 0; j < h; j++) {
    const half = Math.round((2.2 + (1 - j / h) * 2.4) * k);
    for (let dx = -half; dx <= half; dx++)
      box(ctx, cx + dx, base - j, 1, 1, pick(P.metal, clamp(0.38 + (dx / half) * 0.36, 0, 1), cx + dx, j));
  }
  for (let j = 8; j < h - 8; j += 9) lamp(scene, cx, base - j, "#6fe9ff", rnd());
  const top = base - h;
  for (let j = 0; j < 4; j++)
    box(ctx, cx - cabin + 5 - j, top - j, (cabin - 5 + j) * 2 + 1, 1, P.metal[2 - Math.floor(j / 2)]);
  const room = Math.round(5 * k);
  box(ctx, cx - cabin, top - 4 - room, cabin * 2 + 1, room, P.metal[3]);
  for (let x = cx - cabin + 1; x + 4 <= cx + cabin; x += 5)
    pane(ctx, scene, x + 1, top - 3 - room, 3, room - 2, rnd(), true);
  for (let j = 0; j < 3; j++)
    box(ctx, cx - cabin - 1 + j * 2, top - 5 - room - j, (cabin + 1 - j * 2) * 2 + 1, 1, P.metal[j ? 1 : 2]);
  const mast = Math.round(9 * k);
  box(ctx, cx, top - 8 - room - mast, 1, mast, P.metal[2]);
  scene.beacons.push({ x: cx, y: top - 9 - room - mast, r: 0 });
}

/** The red frame next to the rocket, with a lift, platforms and two arms. */
export function gantry(ctx, scene, x, base, w, h, armTo) {
  const { P, k } = scene;
  const [light, middle, dark] = P.red;
  for (let j = 0; j < h; j++) {
    box(ctx, x, base - j, 1, 1, light);
    box(ctx, x + w, base - j, 1, 1, dark);
    const zig = Math.abs(((j / w) % 2) - 1) * w; // the braces
    box(ctx, x + zig, base - j, 1, 1, middle);
    box(ctx, x + w - zig, base - j, 1, 1, dark);
  }
  const floor = Math.round(13 * k);
  for (let j = floor, i = 0; j < h; j += floor, i++) {
    box(ctx, x - 1, base - j, w + 3, 1, P.metal[1]);
    lamp(scene, x - 1, base - j - 1, "#ffd75e", (i * 0.23) % 1);
  }
  for (const f of [0.42, 0.7]) {
    box(ctx, x + w, base - h * f, armTo - x - w, 2, middle);
    box(ctx, x + w, base - h * f + 1, armTo - x - w, 1, dark);
  }
  box(ctx, x + w / 2, base - h - 5, 1, 5, P.metal[1]);
  scene.beacons.push({ x: Math.round(x + w / 2), y: Math.round(base - h - 6), r: 0.5 });
}

/** The pad: a plinth with warning stripes. The rocket itself is drawn by the scene. */
function launchPad(ctx, scene, cx, base, w, rnd) {
  const { P } = scene;
  for (let j = 0; j < 5; j++) {
    const half = Math.round(w / 2) + j;
    for (let x = cx - half; x <= cx + half; x++) {
      const stripe = j === 1 || j === 2;
      box(
        ctx,
        x,
        base - 4 + j,
        1,
        1,
        stripe ? ((x + j) % 6 < 3 ? "#ffd75e" : "#2b2a4c") : pick(P.metal, 0.3 + j * 0.14, x, j),
      );
    }
  }
  for (let x = cx - w / 2 + 1, i = 0; x <= cx + w / 2; x += 6, i++)
    lamp(scene, x, base - 5, "#ff5468", (i * 0.17 + rnd() * 0.05) % 1);
  scene.pad = { x: Math.round(cx), y: Math.round(base - 5) };
}

/** Round tanks on legs. */
export function tanks(ctx, scene, x, base, r, n) {
  const { P } = scene;
  for (let i = 0; i < n; i++) {
    const cx = Math.round(x + i * (r * 2 + 3));
    const cy = Math.round(base - r - 4);
    for (const d of [-r + 2, 0, r - 2]) box(ctx, cx + d, cy, 1, r + 6, P.metal[3]);
    ball(ctx, cx, cy, r, P.metal.slice(0, 4), -1);
    box(ctx, cx - r + 1, cy, r * 2 - 1, 1, P.accent);
  }
  box(ctx, x, base - 2, (n - 1) * (r * 2 + 3), 1, P.metal[2]);
}

/** Solar panels, leaning towards the light. */
function solar(ctx, scene, x, base, w, h) {
  const { P } = scene;
  x = Math.round(x);
  box(ctx, x + w / 2 + h * 0.3, base - 4, 1, 6, P.metal[3]);
  for (let j = 0; j < h; j++) {
    const left = x + Math.round(j * 0.55);
    for (let i = 0; i < w; i++) {
      const line = i % 6 === 0 || j % 4 === 0 || i === w - 1 || j === h - 1;
      box(ctx, left + i, base - 4 - j, 1, 1, line ? P.grid : pick(P.solar, clamp(0.9 - j / h - i / w / 3, 0, 1), i, j));
    }
  }
  scene.glints.push({ x, y: base - 3 - h, w, h });
}

/** Light from a window or a door, falling on the ground. */
export function glow(ctx, { P }, cx, y, half, depth) {
  if (!P.glowOnGround) return;
  ctx.globalAlpha = 0.5;
  for (let j = 0; j < depth; j++)
    for (let dx = -half - j; dx <= half + j; dx++) {
      const x = Math.round(cx + dx);
      if (bayer(x, y + j) < 0.6 * (1 - j / depth) * (1 - Math.abs(dx) / (half + j + 1)))
        box(ctx, x, y + j, 1, 1, P.glowOnGround);
    }
  ctx.globalAlpha = 1;
}

/** The rocket as a sprite, so it can take off. Its foot is in the middle of the bottom edge. */
function paintRocket(P, k) {
  const h = Math.round(62 * k);
  const w = Math.round(15 * k);
  const fin = Math.round(7 * k);
  const c = makeCanvas(w + fin * 2 + 1, h + 4);
  const ctx = c.getContext("2d");
  const cx = fin + (w - 1) / 2;
  const nose = h * 0.27;
  const half = (y) =>
    y < nose
      ? (w / 2) * Math.sin(((y + 0.6) / nose) * (Math.PI / 2)) ** 0.86
      : (w / 2) * (1 - 0.3 * smooth(0.72, 1, y / h) ** 1.4);
  // fins behind the hull
  for (let y = Math.round(h * 0.68); y < h + 3; y++) {
    const f = (y - h * 0.68) / (h * 0.32 + 3);
    const out = half(Math.min(y, h - 1)) + fin * smooth(0, 0.85, f);
    box(ctx, cx - out, y, out, 1, P.red[1]);
    box(ctx, cx - out, y, 1, 1, P.red[0]);
    box(ctx, cx + 1, y, out, 1, P.red[2]);
  }
  for (let y = 0; y < h; y++) {
    const r = half(y);
    for (let dx = -Math.round(r); dx <= r; dx++) {
      const f = clamp(0.36 + (dx / Math.max(1, r)) * 0.5, 0, 1);
      const red = y < nose * 0.92 || (y > h * 0.6 && y < h * 0.64) || y > h * 0.95;
      box(ctx, cx + dx, y, 1, 1, red ? pick(P.red, f, dx + 9, y) : pick(P.hull, f, dx + 9, y));
    }
  }
  // the porthole
  const py = Math.round(h * 0.4);
  const pr = Math.max(2, Math.round(3.2 * k));
  ball(ctx, Math.round(cx), py, pr, [P.metal[3]]);
  ball(ctx, Math.round(cx), py, pr - 1, ["#d8fbff", "#6fe9ff", "#2a9fd0"], -1);
  // the middle fin and the nozzle
  box(ctx, cx, h * 0.76, Math.max(1, Math.round(1.6 * k)), h * 0.24 + 3, P.red[2]);
  box(ctx, cx - w * 0.22, h, w * 0.44, 2, "#3a3c63");
  return c;
}

/* ---- the whole picture ---- */

/** The planet over the base, or what is there instead of one. */
export function paintWorld(world, u, night) {
  if (world.hole) return { hole: true, r: Math.round(u * 0.07) };
  const haze = night ? undefined : { color: world.day.sky[1], amount: 0.42 };
  const planet = createPlanet(world.planet, Math.round(u * 0.135), haze);
  const moonColors = ["#e9e4ff", "#c3bbe6", "#9a90c8", "#6f659f"];
  const moon = createPlanet(
    { kind: "desert", colors: [...moonColors, "#544a84"], seed: worldSeed(world) + 2, tilt: 0.2 },
    Math.max(4, Math.round(u * 0.026)),
    haze,
  );
  return { planet, moon };
}

/** A strip of this moon to stand on, `h` high (for the minigames between the rounds). */
export function paintGround(W, h, world) {
  const P = palette(true, world);
  const canvas = makeCanvas(W, h);
  const ctx = canvas.getContext("2d");
  const top = Array.from({ length: canvas.width }, (_, x) => Math.round(0.7 + 0.7 * Math.sin(x * 0.045 + 1)));
  slope(ctx, canvas.width, canvas.height, top, P.crest, P.ground, h * 1.2);
  const rnd = seeded(31);
  for (let x = 6; x < W; x += 16 + rnd() * 30) crater(ctx, P, x, h * (0.4 + rnd() * 0.45), 2.5 + rnd() * 5);
  return canvas;
}

/** Land and base, for a screen of W×H art pixels; everything that depends on the world's colours. */
export function paintLand(W, H, night, world) {
  const u = Math.min(W, H);
  const k = clamp(u / 270, 0.72, 1.5);
  const w = W + MARGIN * 2;
  const h = H + 5;
  const rnd = seeded(77);
  const P = palette(night, world);
  const [ridge, hills, front] = [0, 1, 2].map(() => makeCanvas(w, h));
  const scene = { W, H, u, k, P, night, ridge, hills, front, panes: [], lamps: [], beacons: [], domes: [], glints: [] };
  const mid = w / 2;

  // two ranges of worn-down crater walls
  const noise = valueNoise(seeded(9), 64);
  const far = Array.from({ length: w }, (_, x) => {
    const edge = Math.abs(x - mid) / mid;
    const wall = Math.abs(2 * noise(x / 34 + 3, 4) - 1) * 0.6 + fractal(noise, x / 17, 9, 3) * 0.5;
    return Math.round(H * 0.862 - u * (0.02 + (0.055 + edge * 0.075) * wall));
  });
  slope(ridge.getContext("2d"), w, h, far, P.ridgeCrest, P.ridge, H * 0.12);
  const near = Array.from({ length: w }, (_, x) => {
    const edge = Math.abs(x - mid) / mid;
    return Math.round(
      H * 0.874 - u * (0.012 + 0.05 * edge * fractal(noise, x / 40 + 20, 2, 3) + 0.014 * noise(x / 13, 30)),
    );
  });
  slope(hills.getContext("2d"), w, h, near, P.hillCrest, P.hill, H * 0.11);

  // the ground: a little moon, so it bends away to the sides
  const ctx = front.getContext("2d");
  const ground = Array.from({ length: w }, (_, x) => {
    const f = (x - mid) / mid;
    return Math.round(H * 0.884 + u * (0.026 * f * f + 0.005 * Math.sin(x * 0.045) + 0.004 * Math.sin(x * 0.017 + 2)));
  });
  scene.ground = ground;
  const at = (x) => ground[clamp(Math.round(x), 0, w - 1)];
  const L = (f) => Math.round(MARGIN + f * u);
  const R = (f) => Math.round(MARGIN + W - f * u);
  const size = (n) => Math.round(n * k);
  const wide = W > u * 1.25;

  slope(ctx, w, h, ground, P.crest, P.ground, Math.max(u * 0.15, H * 0.118));
  // craters get bigger towards the viewer
  const holes = wide
    ? [
        [0.36, 0.03, 0.03],
        [0.62, 0.05, 0.045],
        [0.9, 0.035, 0.032],
        [1.08, 0.075, 0.075],
        [0.1, 0.085, 0.08],
        [-0.72, 0.045, 0.04],
        [-0.42, 0.08, 0.085],
        [-0.08, 0.07, 0.06],
        [-0.86, 0.085, 0.06],
      ]
    : [
        [0.12, 0.09, 0.09],
        [0.5, 0.05, 0.05],
        [0.62, 0.12, 0.12],
        [-0.12, 0.08, 0.07],
        [0.3, 0.16, 0.06],
      ];
  for (const [x, down, r] of holes) {
    const cx = x < 0 ? R(-x) : L(x);
    crater(ctx, P, cx, at(cx) + down * u, r * u);
  }
  for (let i = 0; i < (wide ? 26 : 12); i++) {
    const x = rnd() * w;
    const down = rnd() ** 1.4 * 0.1 * u;
    box(ctx, x, at(x) + 3 + down, 1 + Math.round(rnd()), 1, rnd() < 0.5 ? P.crest : P.hollow[1]);
  }

  // left: solar panels, the garden and the living quarters
  const garden = L(wide ? 0.215 : 0.2);
  const gardenR = size(36);
  if (wide) {
    solar(ctx, scene, L(-0.035), at(L(0)) + 3, size(24), size(9));
    dome(ctx, scene, L(0.415), at(L(0.415)) + 1, size(17), rnd);
    // the living quarters, two storeys of them
    habitat(ctx, scene, L(0.49), at(L(0.55)) + 2, size(42), size(13), rnd);
    habitat(ctx, scene, L(0.535), at(L(0.55)) + 2 - size(13) - 1, size(24), size(10), rnd, 1);
    scene.dish = { x: L(0.545), y: at(L(0.55)) + 1 - size(13) - size(10) - 5, r: size(8) };
  } else {
    habitat(ctx, scene, L(0.36), at(L(0.4)) + 2, size(38), size(12), rnd);
    scene.dish = { x: L(0.36) + size(30), y: at(L(0.4)) - size(12) - 4, r: size(7) };
  }
  // tunnels from the garden to its neighbours
  box(ctx, garden, at(garden) - 3, u * 0.24, 5, P.metal[2]);
  box(ctx, garden, at(garden) - 3, u * 0.24, 1, P.metal[0]);
  dome(ctx, scene, garden, at(garden) + 1, gardenR, rnd);
  glow(ctx, scene, garden, at(garden) + 6, gardenR * 0.8, size(9));

  // right: the pad with its rocket, the tower, tanks
  const pad = R(0.135);
  const frame = size(11);
  if (wide) {
    tanks(ctx, scene, R(0.63), at(R(0.6)) + 1, size(8), 2);
    habitat(ctx, scene, R(0.52), at(R(0.47)) + 2, size(32), size(12), rnd);
  }
  tower(ctx, scene, R(0.335), at(R(0.335)) + 1, size(46), rnd);
  gantry(ctx, scene, pad - size(12) - frame, at(pad) + 1, frame, size(74), pad - size(6));
  launchPad(ctx, scene, pad, at(pad) + 3, size(36), rnd);
  glow(ctx, scene, pad, at(pad) + 7, size(18), size(7));
  scene.rocket = paintRocket(P, k);
  scene.flag = wide ? { x: L(0.83), y: at(L(0.83)) + 3 } : null;
  if (scene.flag) {
    box(ctx, scene.flag.x, scene.flag.y - 22, 1, 23, P.metal[0]);
    rock(ctx, P, scene.flag.x - 2, scene.flag.y + 1, 2);
  }
  for (const [x, down, r] of wide
    ? [
        [0.02, 0.075, 4],
        [0.74, 0.07, 3],
        [-0.3, 0.05, 3],
        [-0.03, 0.09, 5],
      ]
    : [
        [0.04, 0.1, 3],
        [-0.3, 0.07, 3],
      ]) {
    const cx = x < 0 ? R(-x) : L(x);
    rock(ctx, P, cx, at(cx) + down * u, Math.max(2, size(r)));
  }
  // a row of lamps marks the road across the middle
  const [from, to] = wide ? [L(0.72), R(0.68)] : [L(0.42), R(0.4)];
  for (let x = from, i = 0; x < to; x += 9, i++) {
    lamp(scene, x, at(x) + 2, "#6fe9ff", 1 - ((i * 0.13) % 1), 1);
    scene.lamps[scene.lamps.length - 1].road = i;
  }
  return scene;
}

/**
 * Paint everything for a screen of W×H art pixels.
 * @param {number} W
 * @param {number} H
 * @param {boolean} night Night for the dark theme, day for the light one.
 * @param {number} stop Which world of the journey (see planets.js).
 */
export function paintScenery(W, H, night, stop) {
  const world = worldAt(stop);
  const sky = startSky(W, H, world, night);
  sky.work();
  return {
    ...paintLand(W, H, night, world),
    world,
    sky: sky.canvas,
    ...paintWorld(world, Math.min(W, H), night),
    // where the planet hangs (upright screens have their headline below it)
    home:
      W > H
        ? { x: Math.round(W * 0.81), y: Math.round(H * 0.27) }
        : { x: Math.round(W * 0.85), y: Math.round(H * 0.1) },
  };
}
