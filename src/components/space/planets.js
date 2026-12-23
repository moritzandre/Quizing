/* ====================================================================
   PLANETS — little pixel worlds that turn
   --------------------------------------------------------------------
   Framework-free. `createPlanet` paints a surface once (a map wrapped around
   a globe) and then only looks up which spot of it every pixel shows, so
   turning one costs next to nothing. The same worlds hang in the sky, sit
   behind the round gate, mark the stops on the route map and make the
   phone's buzzer.
   ==================================================================== */

import { bayer } from "../pixelArt.js";
import { shade } from "../pixelSprites.js";
import { TAU, clamp, makeCanvas, pack, rgb, seeded, smooth } from "../scene/pixelTools.js";

const TW = 160; // the map's width …
const TH = 80; // … and height
const LEVELS = 7; // from full light to the night side
const LIGHT = [-0.58, -0.5, 0.64]; // where the light comes from (towards the viewer = +z)

/* ---- surfaces ---- */

/** Random hills in space, so a globe has neither seams nor pinched poles. */
function noise3(random) {
  const S = 16;
  const grid = Float32Array.from({ length: S * S * S }, random);
  const at = (x, y, z) => grid[((z & 15) * S + (y & 15)) * S + (x & 15)];
  const ease = (f) => f * f * (3 - 2 * f);
  const one = (x, y, z) => {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const iz = Math.floor(z);
    const fx = ease(x - ix);
    const fy = ease(y - iy);
    const fz = ease(z - iz);
    const row = (j, k) => at(ix, j, k) * (1 - fx) + at(ix + 1, j, k) * fx;
    const slab = (k) => row(iy, k) * (1 - fy) + row(iy + 1, k) * fy;
    return slab(iz) * (1 - fz) + slab(iz + 1) * fz;
  };
  /** Several octaves; `f` is how fine the coarsest one is. */
  return (p, f, octaves = 4) => {
    let sum = 0;
    let weight = 0.5;
    let total = 0;
    for (let i = 0; i < octaves; i++) {
      sum += one(p[0] * f + i * 7.3, p[1] * f + i * 3.1, p[2] * f + 8) * weight;
      total += weight;
      weight *= 0.5;
      f *= 2;
    }
    return sum / total;
  };
}

/** Circles strewn over a globe: `[x, y, z, radius]`, the last one in radians. */
const strewn = (random, n, from, to) =>
  Array.from({ length: n }, () => {
    const y = random() * 1.8 - 0.9;
    const a = random() * TAU;
    const flat = Math.sqrt(1 - y * y);
    return [Math.cos(a) * flat, y, Math.sin(a) * flat, from + random() ** 2 * (to - from)];
  });

/** How deep inside a crater a spot is: 0 = outside, 1 = its middle; and on which side. */
function craterAt(craters, p) {
  for (const [x, y, z, r] of craters) {
    const angle = Math.acos(clamp(p[0] * x + p[1] * y + p[2] * z, -1, 1));
    if (angle < r) return { depth: 1 - angle / r, up: (p[1] - y) / r };
  }
  return null;
}

/**
 * Per kind of world: a function that returns, for a spot `p` on the globe
 * (`lat` −1 = top … 1 = bottom), the number of a colour in the world's list.
 */
const SURFACES = {
  // stripes of cloud, with a storm in them
  gas(noise, random) {
    const storm = [Math.cos(2.2) * 0.94, 0.34, Math.sin(2.2) * 0.94];
    const bands = Array.from({ length: 14 }, () => Math.floor(random() * 5));
    return (p, lat) => {
      const dx = Math.acos(clamp(p[0] * storm[0] + p[1] * storm[1] + p[2] * storm[2], -1, 1));
      const oval = Math.hypot(dx, (lat - 0.34) * 1.6);
      if (oval < 0.36) return oval < 0.17 ? 6 : oval < 0.27 ? 5 : 0;
      const v = (lat + 1) * 6.4 + (noise(p, 1.6, 4) - 0.5) * 2.2;
      const band = clamp(Math.floor(v), 0, 13);
      return v - band > 0.82 ? 5 : bands[band];
    };
  },
  // seas, coasts, woods, mountains and ice at the poles
  ocean(noise) {
    return (p, lat, y) => {
      if (Math.abs(lat) > 0.8 + (noise(p, 5, 2) - 0.5) * 0.24) return 6;
      const h = noise(p, 1.55, 5) - Math.abs(y) * 0.02;
      return h > 0.63 ? 5 : h > 0.575 ? 4 : h > 0.53 ? 3 : h > 0.512 ? 2 : h > 0.46 ? 1 : 0;
    };
  },
  // black crust with glowing cracks (the last two colours shine in the dark)
  lava(noise) {
    return (p) => {
      const crack = 1 - Math.abs(2 * noise(p, 2.1, 4) - 1);
      if (crack > 0.945) return 5;
      if (crack > 0.895) return 4;
      if (crack > 0.845) return 3;
      return noise(p, 4, 3) > 0.53 ? 1 : noise(p, 6, 2) > 0.62 ? 2 : 0;
    };
  },
  ice(noise) {
    return (p, lat) => {
      const crack = 1 - Math.abs(2 * noise(p, 2.4, 4) - 1);
      if (crack > 0.93) return 4;
      if (crack > 0.88) return 3;
      const h = noise(p, 3, 3) + Math.abs(lat) * 0.2;
      return h > 0.66 ? 0 : h > 0.5 ? 1 : 2;
    };
  },
  // dust, canyons and craters
  desert(noise, random) {
    const craters = strewn(random, 20, 0.06, 0.34);
    return (p, lat) => {
      const c = craterAt(craters, p);
      if (c) return c.depth < 0.2 ? (c.up > 0 ? 0 : 4) : c.depth < 0.55 ? 3 : 2;
      if (Math.abs(noise(p, 1.7, 3) - 0.5) < 0.012) return 4;
      const h = noise(p, 2, 4) + lat * 0.06;
      return h > 0.58 ? 0 : h > 0.47 ? 1 : 2;
    };
  },
  // a player's own world: one colour in five shades, with seas and craters
  plain(noise, random) {
    const craters = strewn(random, 9, 0.09, 0.26);
    return (p, lat) => {
      const c = craterAt(craters, p);
      if (c) return c.depth < 0.24 ? (c.up > 0 ? 0 : 4) : 3;
      const h = noise(p, 1.5, 4) + Math.sin(lat * 7) * 0.03;
      return h > 0.6 ? 0 : h > 0.52 ? 1 : h > 0.42 ? 2 : 3;
    };
  },
};

/* ---- the worlds ---- */

/**
 * Where the quiz travels: one stop per round, over and over. `planet` is what
 * `createPlanet` takes; `night` and `day` are the sky around it (from the top
 * down to the horizon) and the colours of its nebula. `nebula` picks its shape
 * where the planet's own seed gives an awkward one.
 */
export const WORLDS = [
  {
    key: "ringed",
    nebula: 9,
    planet: {
      kind: "gas",
      colors: ["#ffe9d6", "#f6bfa6", "#e58fa4", "#b86bb5", "#8a55b8", "#fff6ea", "#ff7d6e"],
      air: "#ffc7e6",
      tilt: 0.42,
      seed: 4,
      ring: { colors: ["#ffe3c2", "#d9a4c8", "#9f7ed0"], from: 1.36, to: 2.15 },
    },
    night: { sky: ["#07051a", "#120d35", "#251456", "#4b2078", "#93408f"], clouds: ["#c546b4", "#4a63f0"] },
    day: { sky: ["#a9b4ff", "#c6c1ff", "#e2d0fc", "#fadff0", "#ffeedd"], clouds: ["#ffffff", "#ffd2ee"] },
  },
  {
    key: "ocean",
    planet: {
      kind: "ocean",
      colors: ["#1b4fae", "#2f86d6", "#f0dfa4", "#4fb862", "#2f8f57", "#a08a6a", "#f4fbff"],
      clouds: "#ffffff",
      air: "#8fdcff",
      tilt: 0.36,
      seed: 11,
    },
    night: { sky: ["#030917", "#071b3a", "#0c3160", "#165684", "#36899f"], clouds: ["#1f94d6", "#35d6c0"] },
    day: { sky: ["#8fd0ff", "#b3e1ff", "#d0f0fb", "#e6f8f3", "#fdfbe8"], clouds: ["#ffffff", "#d8fff4"] },
  },
  {
    key: "lava",
    planet: {
      kind: "lava",
      colors: ["#4a2436", "#6a3040", "#341a2c", "#c23a2a", "#ff8a2e", "#ffe27a"],
      glows: 3,
      air: "#ff8f5a",
      tilt: 0.2,
      seed: 7,
    },
    night: { sky: ["#0d0410", "#260b1f", "#4a152d", "#7f2734", "#c65a34"], clouds: ["#e8582f", "#b52567"] },
    day: { sky: ["#ffc2a8", "#ffd3b8", "#ffe2c8", "#fff0d8", "#fff8e8"], clouds: ["#ffffff", "#ffd7c2"] },
  },
  {
    key: "jungle",
    planet: {
      kind: "ocean",
      colors: ["#5b3fae", "#8a63d8", "#d6f58a", "#4fd08a", "#1fa07c", "#e07fc0", "#dffbe8"],
      clouds: "#e6fff0",
      air: "#8dffc4",
      tilt: 0.5,
      seed: 29,
    },
    night: { sky: ["#03100f", "#07251f", "#0c4036", "#17684d", "#479f62"], clouds: ["#32c985", "#3584d8"] },
    day: { sky: ["#a8e8d8", "#c0f0dd", "#d8f6e2", "#eefbe6", "#fffdea"], clouds: ["#ffffff", "#d6ffe0"] },
  },
  {
    key: "ice",
    planet: {
      kind: "ice",
      colors: ["#f6fdff", "#cdeefb", "#9fd4f0", "#6aa9e0", "#4d7fd0"],
      air: "#c9f3ff",
      tilt: 0.62,
      seed: 17,
      ring: { colors: ["#e8fbff", "#a9d9f2", "#8fb6ea"], from: 1.5, to: 1.78 },
    },
    night: { sky: ["#050b1c", "#0b1d3f", "#163b6b", "#2d6c9d", "#76b7d2"], clouds: ["#62ccf2", "#8274f2"] },
    day: { sky: ["#b0d8ff", "#c8e6ff", "#ddf1ff", "#eef8ff", "#ffffff"], clouds: ["#ffffff", "#dcf4ff"] },
  },
  {
    key: "desert",
    planet: {
      kind: "desert",
      colors: ["#ffc987", "#ee9a58", "#d3743f", "#a9512f", "#7c3528"],
      air: "#ffc38a",
      tilt: 0.3,
      seed: 23,
    },
    night: { sky: ["#0f0714", "#27112c", "#4e213d", "#90443c", "#dd904c"], clouds: ["#e58f3f", "#a8448f"] },
    day: { sky: ["#ffd0a0", "#ffdcb5", "#ffe8cc", "#fff2e0", "#fffaf0"], clouds: ["#ffffff", "#ffe6c6"] },
  },
  {
    key: "candy",
    nebula: 16,
    planet: {
      kind: "gas",
      colors: ["#fff0f7", "#ffb8dc", "#ff8fc6", "#a5efe0", "#6fd6d2", "#ffffff", "#ff5fa8"],
      air: "#ffc4e8",
      tilt: 0.24,
      seed: 41,
      ring: { colors: ["#bff7ea", "#ffb3dc", "#e58fe0"], from: 1.3, to: 2.3 },
    },
    night: { sky: ["#120618", "#2c0e3c", "#541c60", "#953282", "#e473a2"], clouds: ["#f364ac", "#7464f2"] },
    day: { sky: ["#ffc0e0", "#ffd0ea", "#ffe0f0", "#ffeef5", "#fff8f5"], clouds: ["#ffffff", "#ffd9f2"] },
  },
  {
    key: "hole",
    hole: true,
    // on the route map and behind the gate, where a planet is expected
    planet: {
      kind: "gas",
      colors: ["#1a1030", "#120a24", "#241542", "#0d0719", "#1c1036", "#3a2060", "#ffb45e"],
      air: "#ffb060",
      tilt: 0.3,
      seed: 3,
      ring: { colors: ["#fff1c8", "#ffb14e", "#e0592f"], from: 1.25, to: 2.2 },
    },
    night: { sky: ["#020208", "#080617", "#120d2e", "#211a4c", "#46307a"], clouds: ["#5b49dd", "#d8853f"] },
    day: { sky: ["#c5bdf5", "#d5cffa", "#e5e1fd", "#f3f0fe", "#fffaf5"], clouds: ["#ffffff", "#ffe2c9"] },
  },
];

/** The stop for a round (0-based), over and over. */
export const worldAt = (i) => WORLDS[((i % WORLDS.length) + WORLDS.length) % WORLDS.length];

/** A world in one colour: the player's. */
export const ownPlanet = (color, seed = 5) => ({
  kind: "plain",
  colors: [shade(color, 0.5), shade(color, 0.2), color, shade(color, -0.2), shade(color, -0.38)],
  air: shade(color, 0.55),
  tilt: 0.38,
  seed,
});

/* ---- the globe ---- */

const maps = new Map(); // painted surfaces, by kind + seed

function mapOf({ kind, seed, clouds }) {
  const key = `${kind}-${seed}-${!!clouds}`;
  const known = maps.get(key);
  if (known) return known;
  const random = seeded(seed);
  const noise = noise3(random);
  const colorAt = SURFACES[kind](noise, random);
  const land = new Uint8Array(TW * TH);
  const sky = clouds ? new Uint8Array(TW * TH) : null;
  for (let v = 0; v < TH; v++) {
    const lat = ((v + 0.5) / TH) * 2 - 1; // −1 … 1
    const y = Math.sin((lat * Math.PI) / 2);
    const flat = Math.cos((lat * Math.PI) / 2);
    for (let u = 0; u < TW; u++) {
      const a = (u / TW) * TAU;
      const p = [Math.cos(a) * flat, y, Math.sin(a) * flat];
      land[v * TW + u] = colorAt(p, lat, y);
      if (sky) sky[v * TW + u] = noise([p[0], p[1] * 2.4, p[2]], 2.2, 4) > 0.585 ? 1 : 0;
    }
  }
  const map = { land, sky };
  maps.set(key, map);
  return map;
}

/** A colour at every light level, from sunlit to the night side (never quite black). */
function litColors(colors, glows, dim) {
  const night = [14, 9, 38];
  return colors.flatMap((hex, i) => {
    const c = rgb(hex);
    return Array.from({ length: LEVELS }, (_, level) => {
      const dark = i >= colors.length - glows ? (level / LEVELS) * 0.25 : (level / (LEVELS - 1)) ** 1.15 * 0.86;
      const own = c.map((v, k) => v * (1 - dark) + night[k] * dark);
      return dim ? own.map((v, k) => v * (1 - dim.amount) + dim.color[k] * dim.amount) : own;
    }).map((c2) => pack(...c2.map(Math.round)));
  });
}

/**
 * @param {object} world See WORLDS for examples.
 * @param {string} world.kind A key of SURFACES.
 * @param {string[]} world.colors The surface's colours, as its function numbers them.
 * @param {number} [world.glows] How many of the last colours shine in the dark.
 * @param {string} [world.clouds] Colour of a layer of clouds.
 * @param {string} [world.air] Colour of the atmosphere around the edge.
 * @param {number} [world.tilt] Lean of the axis, in radians.
 * @param {{colors: string[], from: number, to: number}} [world.ring] Reach in radii.
 * @param {number} r Radius in art pixels.
 * @param {{color: string, amount: number}} [haze] Mixes everything with the sky's
 *   colour, for a planet that is seen by day.
 * @returns {{canvas: HTMLCanvasElement, r: number, pad: number, back: HTMLCanvasElement|null,
 *   front: HTMLCanvasElement|null, reach: number, turn: (t: number) => void}} `canvas` shows the
 *   globe (its middle is at r + pad); `back` and `front` are the ring's halves (middle at
 *   `reach`); `turn(t)` turns it, 1 = once around.
 */
export function createPlanet(world, r, haze) {
  const { land, sky } = mapOf(world);
  const glows = world.glows || 0;
  const dim = haze && { color: rgb(haze.color), amount: haze.amount };
  const colors = world.clouds ? [...world.colors, world.clouds] : world.colors;
  const lut = litColors(colors, world.clouds ? 0 : glows, dim);
  const cloud = colors.length - 1;
  const pad = Math.max(2, Math.round(r * 0.14));
  const size = (r + pad) * 2 + 1;
  const canvas = makeCanvas(size, size);
  const ctx = canvas.getContext("2d");
  const img = ctx.createImageData(size, size);
  const buf = new Uint32Array(img.data.buffer);

  // which spot of the map each pixel sees, and how much light falls on it
  const spots = [];
  const lean = [Math.cos(world.tilt || 0), Math.sin(world.tilt || 0)];
  const air = world.air ? rgb(world.air) : null;
  const edge = r + 0.35;
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const dx = (x - r - pad) / edge;
      const dy = (y - r - pad) / edge;
      const d = Math.hypot(dx, dy);
      const at = y * size + x;
      if (d > 1) {
        // the air glows on the sunny side
        if (!air) continue;
        const out = ((d - 1) * edge) / pad;
        const sunny = clamp(0.55 - (dx * -LIGHT[0] + dy * -LIGHT[1]) * 0.75, 0, 1);
        const glow = (1 - out) ** 1.6 * sunny * 0.75;
        if (glow > 0.03) buf[at] = pack(...air, Math.round(glow * 255 * (dim ? 1 - dim.amount * 0.6 : 1)));
        continue;
      }
      const z = Math.sqrt(1 - d * d);
      const mx = dx * lean[0] + dy * lean[1];
      const my = -dx * lean[1] + dy * lean[0];
      const light = dx * LIGHT[0] + dy * LIGHT[1] + z * LIGHT[2];
      const dark = 1 - smooth(-0.28, 0.82, light);
      spots.push(
        at,
        clamp(Math.floor((Math.asin(clamp(my, -1, 1)) / Math.PI + 0.5) * TH), 0, TH - 1) * TW,
        (Math.atan2(mx, z) / TAU) * TW,
        clamp(Math.floor(dark * (LEVELS - 1) + bayer(x, y)), 0, LEVELS - 1),
      );
    }

  const turn = (t) => {
    const east = ((t % 1) + 1) * TW;
    const wind = east * 1.6;
    for (let i = 0; i < spots.length; i += 4) {
      const row = spots[i + 1];
      const lon = spots[i + 2];
      const over = sky && sky[row + (Math.floor(lon + wind + TW) % TW)];
      const color = over ? cloud : land[row + (Math.floor(lon + east + TW) % TW)];
      buf[spots[i]] = lut[color * LEVELS + spots[i + 3]];
    }
    ctx.putImageData(img, 0, 0);
  };
  turn(0);

  const reach = world.ring ? Math.ceil(r * world.ring.to) + 1 : 0;
  const halves = world.ring ? paintRing(world, r, reach, dim) : [null, null];
  return { canvas, r, pad, back: halves[0], front: halves[1], reach, turn };
}

/** The ring as two pictures: the half behind the globe and the half in front of it. */
function paintRing({ ring, tilt = 0, seed = 1 }, r, reach, dim) {
  const random = seeded(seed + 50);
  const grooves = Array.from({ length: 24 }, () => 0.3 + random() * 0.7);
  const colors = ring.colors.map(rgb);
  const size = reach * 2 + 1;
  const halves = [makeCanvas(size, size), makeCanvas(size, size)];
  const bufs = halves.map((c) => {
    const img = c.getContext("2d").createImageData(size, size);
    return { img, px: new Uint32Array(img.data.buffer) };
  });
  // leaning a little less than the globe, and seen from slightly above
  const cos = Math.cos(-tilt * 0.8);
  const sin = Math.sin(-tilt * 0.8);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const dx = x - reach;
      const dy = y - reach;
      const along = dx * cos - dy * sin;
      const across = (dx * sin + dy * cos) / 0.27;
      const f = (Math.hypot(along, across) / r - ring.from) / (ring.to - ring.from);
      if (f < 0 || f >= 1) continue;
      const solid = grooves[Math.floor(f * grooves.length)];
      if (f > 0.56 && f < 0.63) continue; // the gap
      if (bayer(x, y) > solid) continue;
      // the globe's shadow falls on the far half
      const shaded = across < 0 && Math.hypot(dx - r * 0.55, dy - r * 0.35) < r * 1.05;
      const c = colors[Math.min(colors.length - 1, Math.floor(f * colors.length))];
      const lit = c.map((v) => v * (shaded ? 0.35 : across < 0 ? 0.8 : 1));
      const own = dim ? lit.map((v, k) => v * (1 - dim.amount) + dim.color[k] * dim.amount) : lit;
      bufs[across < 0 ? 0 : 1].px[y * size + x] = pack(...own.map(Math.round), dim ? 215 : 235);
    }
  halves.forEach((c, i) => c.getContext("2d").putImageData(bufs[i].img, 0, 0));
  return halves;
}

/** Draw a planet with its ring, its middle at x/y; `zoom` shrinks or grows it. */
export function drawPlanet(ctx, planet, x, y, zoom = 1) {
  const put = (picture, half) =>
    ctx.drawImage(
      picture,
      x - (half + 0.5) * zoom,
      y - (half + 0.5) * zoom,
      picture.width * zoom,
      picture.height * zoom,
    );
  if (planet.back) put(planet.back, planet.reach);
  put(planet.canvas, planet.r + planet.pad);
  if (planet.front) put(planet.front, planet.reach);
}

const portraits = new Map();
/**
 * A still picture of a planet, for the route map, the board and the confetti.
 * @param {object} world What `createPlanet` takes.
 * @param {number} [r] Radius in art pixels.
 * @returns {{uri: string, size: number}} An image URL; the picture is `size` art pixels wide and
 *   high (with a ring that is more than the globe).
 */
export function planetPicture(world, r = 9) {
  const key = `${world.kind}-${world.seed}-${world.colors[2]}-${r}`;
  let picture = portraits.get(key);
  if (!picture) {
    const planet = createPlanet(world, r);
    planet.turn(0.32);
    const half = Math.max(planet.reach, r + planet.pad);
    const c = makeCanvas(half * 2 + 1, half * 2 + 1);
    drawPlanet(c.getContext("2d"), planet, half + 0.5, half + 0.5);
    picture = { uri: c.toDataURL(), size: c.width };
    portraits.set(key, picture);
  }
  return picture;
}
