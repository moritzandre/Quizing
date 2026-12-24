/* ====================================================================
   JOURNEY PAINTER — what lies between the Earth and the moon base
   --------------------------------------------------------------------
   Framework-free. The still pictures for rocketFlight.js: a launch site in
   the country, the clouds above it, the edge of the Earth at sunrise, a
   warp gate that floats up there, and what is behind it. The moon base
   where the journey ends is painted by basePainter.js, like the houses and
   towers here.

   Everything is painted for one size and theme (`home` = the base's
   scenery). Lengths are art pixels.
   ==================================================================== */

import { bayer } from "../pixelArt.js";
import { cloudBank, oneCloud } from "../scene/sky.js";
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
  stamp,
  valueNoise,
} from "../scene/pixelTools.js";
import { COSMIC, SHUTTLE } from "./art.js";
import { MARGIN, gantry, glow, habitat, lamp, slope, startSky, tanks, toolsOf, tower } from "./basePainter.js";
import { createPlanet } from "./planets.js";
import { NAME, SPAN } from "./rocketArt.js";

const timeOf = ({ night }) => (night ? "night" : "day");

/** The countryside: an evening after a hot day, or a clear morning. */
const EARTH = {
  night: {
    sky: ["#040822", "#081440", "#122a66", "#2c4688", "#6a5f9f", "#c5777f", "#f39a62", "#ffcf7d"],
    peakCrest: "#7d86c4",
    peak: ["#4d5a9c", "#343f7c"],
    woodCrest: "#3d6480",
    wood: ["#2c4d69", "#223a58"],
    pines: ["#2a5064", "#1d3a50"],
    crest: "#8fcf8c",
    ground: ["#4f9465", "#326d58", "#20504c", "#173b42"],
    leaves: ["#69b071", "#357a5b", "#1f514d"],
    trunk: "#4a3340",
    slab: ["#aeb3d2", "#868bb4", "#646a96", "#4a4f7a"],
    joint: "#585e8a",
    rail: ["#e9ecff", "#9298c0"],
  },
  day: {
    sky: ["#3f92e4", "#62aef0", "#8ecbf7", "#b7e0fa", "#d8effa", "#eef8f4", "#fdf6e0", "#fff0c8"],
    peakCrest: "#ffffff",
    peak: ["#b4cbe8", "#96b4da"],
    woodCrest: "#a5d9a0",
    wood: ["#84c492", "#6fb386"],
    pines: ["#5da47c", "#48906e"],
    crest: "#d9f59a",
    ground: ["#a5e274", "#7dcc66", "#5cb45d", "#479c57"],
    leaves: ["#b9ea78", "#62c35c", "#349353"],
    trunk: "#8a5b43",
    slab: ["#fbfcff", "#e3e7f2", "#c9cfe0", "#aab2c9"],
    joint: "#bac1d6",
    rail: ["#ffffff", "#c3cbdc"],
  },
};

const CLOUDS = {
  // the sun has set: what is left of its light comes from below
  night: {
    near: ["#6f7fc0", "#7d7fbd", "#a987b4", "#e29a92", "#ffc08a"],
    far: ["#4a5fa6", "#5d66a8", "#8a74a8", "#c98790", "#eaa67e"],
    fog: ["#dfe4ff", "#c3caf0", "#a9b2e2", "#949fd4", "#858fc8"],
  },
  day: {
    near: ["#ffffff", "#fbfdff", "#eaf3fb", "#d4e6f6", "#c0d9ef"],
    far: ["#ffffff", "#f4f9fe", "#e2effa", "#d0e4f5", "#c3dbf0"],
    fog: ["#ffffff", "#f8fbfe", "#ecf4fb", "#e0ecf8", "#d6e5f4"],
  },
};

/* ---- the launch site ---- */

function paintEvening({ W, H, night }, P) {
  const w = W + 40;
  const canvas = makeCanvas(w, H);
  const colors = ramp(P.sky, 34);
  const noise = valueNoise(seeded(4), 64);
  paintPixels(canvas.getContext("2d"), w, H, (x, y) => {
    let f = clamp(y / (H * 0.875), 0, 1);
    // it is brightest where the sun has gone down (or comes from)
    const near = Math.exp(-(((x - w * 0.24) / (W * 0.4)) ** 2));
    f += (near - 0.45) * 0.13 * f * f;
    // long thin clouds, lit by it
    const streak = fractal(noise, x / 84 + y / 60, y / 5.2, 4);
    f += smooth(0.53, 0.74, streak) * smooth(0.3, 0.62, f) * (night ? 0.17 : 0.2) * (1 - f * 0.5);
    return pick(colors, f ** (night ? 1.28 : 1.1), x, y);
  });
  return canvas;
}

/** A dish that listens to the stars, seen from the side. */
function telescope(ctx, scene, x, base, r, blink) {
  const { P } = scene;
  const cy = base - Math.round(r * 1.25);
  for (let i = 0; i <= base - cy; i++) {
    box(ctx, x - i * 0.45, cy + i, 1, 1, P.metal[3]);
    box(ctx, x + i * 0.45, cy + i, 1, 1, P.metal[2]);
  }
  const [ax, ay] = [Math.cos(-0.95), Math.sin(-0.95)]; // that way it looks
  for (let dy = -r - 2; dy <= r + 2; dy++)
    for (let dx = -r - 2; dx <= r + 2; dx++) {
      const along = dx * ax + dy * ay;
      const across = dy * ax - dx * ay;
      const deep = r * 0.42 * (1 - (across / r) ** 2);
      if (Math.abs(across) > r || along > 0.5 || along < -deep - 0.5) continue;
      box(ctx, x + dx, cy + dy, 1, 1, pick(P.metal, clamp(0.12 + (across / r + 1) * 0.3, 0, 1), x + dx, cy + dy));
    }
  for (let i = 0; i < r * 0.85; i++) box(ctx, x + ax * i, cy + ay * i, 1, 1, P.metal[2]);
  scene.beacons.push({ x: Math.round(x + ax * r * 0.85), y: Math.round(cy + ay * r * 0.85), r: blink });
}

/** Everything far away: mountains, woods, and the dishes in front of them. */
function paintFar(home, scene, width) {
  const { H, u } = home;
  const { P, k } = scene;
  const rnd = seeded(12);
  const canvas = makeCanvas(width, H);
  const ctx = canvas.getContext("2d");
  const noise = valueNoise(seeded(21), 64);
  const peaks = Array.from({ length: width }, (_, x) => {
    const ridge = 1 - Math.abs(2 * noise(x / (u * 0.19) + 3, 5) - 1);
    return Math.round(H * 0.85 - u * (0.012 + 0.105 * ridge ** 1.5 + 0.024 * noise(x / 7, 9)));
  });
  slope(ctx, width, H, peaks, P.peakCrest, P.peak, u * 0.13);
  const woods = Array.from({ length: width }, (_, x) =>
    Math.round(H * 0.868 - u * (0.008 + 0.042 * noise(x / (u * 0.3) + 11, 2))),
  );
  const at = (x) => woods[clamp(Math.round(x), 0, width - 1)];
  for (let x = 1; x < width; x += 2 + Math.floor(rnd() * 4)) {
    const tall = Math.round((5 + rnd() * 6) * k);
    for (let i = 0; i < tall; i++) {
      const half = Math.floor((i / tall) * 2.6 + ((i % 3) + 1) * 0.3);
      box(ctx, x - half, at(x) + 2 - tall + i, half + 1, 1, P.pines[0]);
      box(ctx, x + 1, at(x) + 2 - tall + i, half, 1, P.pines[1]);
    }
  }
  slope(ctx, width, H, woods, P.woodCrest, P.wood, u * 0.05);
  [0.33, 0.43, 0.5].forEach((f, i) =>
    telescope(ctx, scene, Math.round(home.W * f), at(home.W * f) + 2, Math.round((i === 1 ? 10 : 8) * k), i * 0.31),
  );
  return canvas;
}

/** A tree with a round crown. */
function tree(ctx, P, x, base, r, rnd) {
  box(ctx, x, base - r, 2, r + 2, P.trunk);
  for (const [dx, dy, f] of [
    [-0.55, -1.05, 0.66],
    [0.6, -1.15, 0.62],
    [0, -1.75, 0.8],
  ])
    ball(ctx, Math.round(x + dx * r), Math.round(base + dy * r), Math.round(r * (f + rnd() * 0.1)), P.leaves, -1);
}

/** The hall where rockets are built. Its gate stands open. */
function hangar(ctx, scene, x, base, size) {
  const { P } = scene;
  const half = size(37);
  const wall = size(22);
  const arch = size(19);
  const mid = x + half;
  for (let y = -arch; y < wall + 4; y++) {
    const r = y < 0 ? half * Math.sqrt(1 - (y / arch) ** 2) : half;
    for (let dx = -Math.round(r); dx <= r; dx++) {
      const edge = y < 0 && Math.hypot(dx / half, y / arch) > 0.93;
      const f = clamp(0.3 + (dx / half) * 0.26 + (Math.abs(dx) % 5 === 0 ? 0.17 : 0), 0, 1);
      box(ctx, mid + dx, base - wall + y, 1, 1, edge ? P.metal[dx < 0 ? 0 : 1] : pick(P.metal, f, mid + dx, y + 40));
    }
  }
  box(ctx, mid - half, base - wall, half * 2 + 1, 1, P.metal[3]);
  // the gate, and the light in there
  const [gw, gh] = [size(25), size(21)];
  const light = ["#fff3c4", "#ffd480", "#f2a456", "#a8623f", "#5b3440"];
  for (let y = 0; y < gh + 3; y++)
    for (let dx = -gw; dx <= gw; dx++) {
      const far = Math.hypot(dx / gw, (y - gh * 0.5) / gh);
      box(ctx, mid + dx, base - gh + y, 1, 1, pick(light, clamp(far * 0.82, 0, 1), mid + dx, y));
    }
  for (const side of [-1, 1])
    for (let y = 0; y < gh + 3; y++)
      for (let i = 0; i < size(6); i++)
        box(
          ctx,
          mid + side * (gw - i),
          base - gh + y,
          1,
          1,
          i > size(6) - 2 ? P.metal[3] : (i + y) % 8 < 4 ? "#ffd75e" : "#2b2a4c",
        );
  stamp(ctx, SHUTTLE, mid - 17, base - 10, COSMIC);
  box(ctx, mid - gw - 1, base - gh - 2, gw * 2 + 3, 2, P.metal[0]);
  // the sign over it; the letters light up in rocketFlight.js
  const [sw, sh] = [NAME[0].length + 8, NAME.length + 6];
  const sign = { x: mid - Math.floor(sw / 2), y: base - gh - 4 - sh };
  box(ctx, sign.x - 1, sign.y - 1, sw + 2, sh + 2, P.metal[1]);
  box(ctx, sign.x, sign.y, sw, sh, "#161433");
  stamp(ctx, NAME, sign.x + 4, sign.y + 3, { X: "#4a3f7a" });
  scene.sign = { x: sign.x + 4, y: sign.y + 3, w: sw, h: sh };
  for (let a = Math.PI + 0.22, i = 0; a < TAU - 0.2; a += 0.2, i++)
    lamp(scene, mid + Math.cos(a) * (half - 2), base - wall + Math.sin(a) * (arch - 2), i % 2 ? "#6fe9ff" : "#ffd75e", (i * 0.17) % 1); // prettier-ignore
  return { mid, right: mid + half, gate: { half: gw, y: base } };
}

/** A mast with floodlights, which look at the rocket. */
function floodlight(ctx, scene, x, base, h, dir) {
  const { P } = scene;
  for (let y = 0; y < h; y++) {
    box(ctx, x - 1, base - y, 1, 1, P.metal[2]);
    box(ctx, x + 2, base - y, 1, 1, P.metal[3]);
    if (y % 5 < 2) box(ctx, x, base - y, 2, 1, P.metal[y % 10 < 5 ? 2 : 3]);
  }
  for (let j = 0; j < 3; j++) {
    box(ctx, x - 4, base - h - j * 4 - 3, 9, 3, P.metal[3]);
    for (let i = 0; i < 3; i++) scene.panes.push({ x: x - 3 + i * 3, y: base - h - j * 4 - 2, w: 2, h: 1, r: 0.01, cool: true });
  }
  scene.floods.push({ x: x + dir * 4, y: base - h - 6, dir });
} // prettier-ignore

/**
 * Where everybody waits for the start. Its land goes on to the right, because the camera follows the rocket.
 * @returns {object} `sky`, `far` and `near` are pictures (the last two transparent above the land), `pad` = where
 *   the rocket stands, `base` = the ground the crew stands on; and what is to be brought to life.
 */
export function paintPort(home) {
  const { W, H, u, k, night } = home;
  const P = { ...toolsOf(night), ...EARTH[timeOf(home)] };
  const wide = W > H;
  const size = (n) => Math.round(n * k);
  const width = Math.round(W * 1.42);
  const rnd = seeded(52);
  const scene = { W, H, u, k, P, night, panes: [], lamps: [], beacons: [], domes: [], glints: [], floods: [] };
  const sky = paintEvening(home, P);
  const stars = Array.from({ length: night ? Math.round((W * H) / 700) : 0 }, (_, i) => ({
    x: Math.floor(rnd() * (W + 40)),
    y: Math.floor(rnd() ** 1.5 * H * 0.62),
    phase: rnd() * 6.3,
    speed: 0.3 + rnd() * 1.3,
    big: i % 13 === 0,
    color: ["#ffffff", "#cfd8ff", "#ffe9c8"][Math.floor(rnd() * 3)],
  }));
  const farLife = { P, k, beacons: [] };
  const far = paintFar(home, farLife, Math.round(W * 1.12));

  const near = makeCanvas(width, H);
  const ctx = near.getContext("2d");
  const ground = Array.from({ length: width }, (_, x) =>
    Math.round(H * 0.878 + u * (0.007 * Math.sin(x * 0.021 + 1) + 0.004 * Math.sin(x * 0.057))),
  );
  const at = (x) => ground[clamp(Math.round(x), 0, width - 1)];
  const base = Math.round(H * 0.945);
  const pad = { x: Math.round(W * (wide ? 0.785 : 0.555)), y: base - 5 };
  const reach = SPAN + 8;

  slope(ctx, width, H, ground, P.crest, P.ground, u * 0.12);
  for (let i = 0; i < width / 3; i++) {
    const x = rnd() * width;
    const down = rnd() ** 1.5 * u * 0.11;
    box(ctx, x, at(x) + 2 + down, 1, 1 + Math.round(rnd()), rnd() < 0.6 ? P.crest : P.ground[3]); // grass
  }

  const trees = wide
    ? [[0.265, 9], [0.545, 8], [0.565, 11], [0.985, 11], [1.04, 14], [1.1, 9], [1.24, 12], [1.31, 15], [1.38, 10]]
    : [[0.02, 9], [0.98, 9], [1.1, 11], [1.25, 13], [1.36, 10]]; // prettier-ignore
  for (const [f, r] of trees) tree(ctx, P, Math.round(W * f), at(W * f) + 2, size(r), rnd);

  if (wide) {
    const hall = hangar(ctx, scene, size(3), at(size(40)) + 2, size);
    habitat(ctx, scene, hall.right - size(2), at(hall.right + 15) + 2, size(34), size(13), rnd, 1);
    scene.dish = { x: hall.right + size(20), y: at(hall.right + 15) - size(14), r: size(8) };
    tower(ctx, scene, hall.right + size(47), at(hall.right + size(47)) + 1, size(45), rnd);
    glow(ctx, scene, hall.mid, hall.gate.y + 1, size(22), size(10));
    scene.flag = { x: hall.right + size(64), y: at(hall.right + size(64)) + 2 };
    tanks(ctx, scene, pad.x + reach + size(27), at(pad.x + reach + 30) + 2, size(9), 2);
    floodlight(ctx, scene, pad.x - reach - size(17), at(pad.x - reach) + 2, size(47), 1);
    floodlight(ctx, scene, pad.x + reach + size(20), at(pad.x + reach) + 2, size(47), -1);
  } else {
    tower(ctx, scene, size(17), at(size(17)) + 1, size(52), rnd);
    scene.flag = null;
    floodlight(ctx, scene, W - size(13), at(W - 8) + 2, size(58), -1);
  }
  if (scene.flag) box(ctx, scene.flag.x, scene.flag.y - 22, 1, 23, P.metal[0]);

  // the slabs everything rolls on, with a line of lamps at the front
  const [from, to] = [Math.round(H * 0.902), Math.round(H * 0.972)];
  const left = wide ? size(6) : -9;
  const slab = ramp(P.slab, 9);
  const joint = pack(...rgb(P.joint));
  const line = pack(...rgb("#ffd75e"));
  paintPixels(ctx, width, H, (x, y) => {
    if (y < from || y > to || x < left + (to - y) * 1.1) return 0;
    const deep = (y - from) / (to - from);
    if (y === from) return slab[0];
    if (y === to) return joint;
    if (y === to - 3) return x % 14 < 9 ? line : slab[5];
    const row = Math.floor(deep * 3);
    if ((x + Math.round((to - y) * 0.7) + row * 17) % 34 === 0 || y === from + Math.round(((to - from) * (row + 1)) / 3)) return joint;
    return pick(slab, 0.3 + deep * 0.4 + 0.08 * Math.sin(x * 0.13 + row * 2), x, y);
  }); // prettier-ignore
  const lane = [];
  const meadow = wide ? Math.round(W * 0.1) : 0;
  for (let x = Math.max(left, meadow) + 4, i = 0; x < width; x += 13, i++) lane.push({ x, y: to + 1, i });

  // the pad: a plinth with warning stripes, and a hole for the fire
  for (let y = 0; y < 8; y++) {
    const half = reach + Math.floor(y * 0.7);
    for (let dx = -half; dx <= half; dx++) {
      const pit = Math.abs(dx) < 17 - y * 0.4 && y > 0;
      const stripe = y > 1 && y < 5;
      box(ctx, pad.x + dx, pad.y + y, 1, 1, pit ? "#17142e" : stripe ? ((dx + y + 200) % 10 < 5 ? "#ffd75e" : "#2b2a4c") : pick(P.metal, 0.08 + y * 0.11, dx + 200, y));
    }
  } // prettier-ignore
  for (let dx = -reach + 3, i = 0; dx <= reach - 2; dx += 9, i++)
    if (Math.abs(dx) > 19) lamp(scene, pad.x + dx, pad.y + 6, "#ff5468", (i * 0.21) % 1);
  const frame = { x: pad.x + SPAN + 5, w: size(12), h: Math.max(104, size(112)) };
  gantry(ctx, scene, frame.x, pad.y + 1, frame.w, frame.h, frame.x + frame.w);

  // a meadow in the corner: a fence, and somebody who has seen everything
  const fence = Math.round(H * 0.985);
  for (let x = 0; x < meadow; x++) {
    box(ctx, x, fence - 8, 1, 1, P.rail[0]);
    box(ctx, x, fence - 4, 1, 1, P.rail[0]);
    box(ctx, x, fence - 3, 1, 1, P.rail[1]);
    if ((x + 5) % 12 < 2) box(ctx, x, fence - 11, 1, 13, P.rail[(x + 5) % 12]);
  }
  scene.cow = wide ? { x: Math.round(meadow * 0.48), y: H - 3 } : null;
  return { ...scene, sky, stars, far, farLife, near, width, base, pad, lane, frame, meadow };
}

/** The moon over the launch site. That is where the journey goes: the base up there is a tiny light. */
export function paintMoon({ u, night }) {
  const colors = ["#f8f5ff", "#dcd7f0", "#b7b1d6", "#928bb9", "#706a98"];
  const haze = night ? undefined : { color: EARTH.day.sky[1], amount: 0.5 };
  const moon = createPlanet({ kind: "desert", colors, seed: 14, tilt: 0.2 }, Math.max(9, Math.round(u * 0.058)), haze);
  moon.turn(0.1);
  return moon;
}

/** Clouds that go by, and the bank the rocket disappears in. */
export function paintClouds(home) {
  const tones = CLOUDS[timeOf(home)];
  const rnd = seeded(17);
  return {
    near: [0.56, 0.4, 0.5].map((f) => oneCloud(Math.round(home.u * f), tones.near, rnd)),
    far: [0.24, 0.32, 0.19].map((f) => oneCloud(Math.round(home.u * f), tones.far, rnd)),
  };
}
export const paintBank = (home) => cloudBank(home, CLOUDS[timeOf(home)].fog);

/* ---- up there ---- */

/** The sky around the Earth, in the way of the other worlds in planets.js. */
const ORBIT = {
  nebula: 21,
  night: { sky: ["#02030f", "#04071c", "#070f2e", "#0b1a48", "#123063"], clouds: ["#2f4fb0", "#6a3f9e"] },
  day: { sky: ["#5a7fe0", "#7d9cf0", "#a4bcfa", "#c8d9fd", "#e6effe"], clouds: ["#ffffff", "#e6d6ff"] },
};

/** The land and the sea down there: in the light of the sun, and on the dark side. */
const GLOBE = {
  night: {
    sea: ["#2f86d6", "#071a40"],
    coast: ["#58b8dc", "#0b2850"],
    land: ["#5cb06a", "#0d2a35"],
    hills: ["#c3b178", "#162f3c"],
    cloud: ["#ffffff", "#35508c"],
    air: ["#e9fbff", "#8fdcff", "#4a9ff0", "#2458c0", "#143a94"],
  },
  day: {
    sea: ["#4fa6ea", "#3a7fd0"],
    coast: ["#8fdcf0", "#5aa9e0"],
    land: ["#8fd77f", "#58a980"],
    hills: ["#e6d596", "#9fb894"],
    cloud: ["#ffffff", "#d3e2fb"],
    air: ["#ffffff", "#e3f6ff", "#c0e4ff", "#a9d0ff", "#98bffa"],
  },
};

/**
 * The edge of the Earth. It takes up the lower part of the screen, and the sun comes up behind it.
 * @returns {{sky: HTMLCanvasElement, earth: HTMLCanvasElement, edge: (x: number) => number, work: (until?: number) => boolean}}
 *   Two pictures, both MARGIN wider than the screen on either side; `edge(x)` = the row where the globe begins in
 *   that column of the screen. They are painted by `work` (see startSky).
 */
export function startOrbit(home) {
  const { W, H, u, night } = home;
  const space = startSky(W, H, ORBIT, night);
  const colors = GLOBE[timeOf(home)];
  const w = W + MARGIN * 2;
  const h = Math.round(H * 0.56);
  const rise = Math.round(u * 0.1);
  const r = Math.max(W * 0.98, u * 1.25);
  const cx = w * 0.42;
  const cy = rise + r;
  const noise = valueNoise(seeded(33), 64);
  const rnd = seeded(8);
  const air = colors.air.map(rgb);
  const tone = Object.fromEntries(
    ["sea", "coast", "land", "hills", "cloud"].map((name) => [name, colors[name].map(rgb)]),
  );
  const earth = makeCanvas(w, h);
  const ctx = earth.getContext("2d");
  const img = ctx.createImageData(w, h);
  const buf = new Uint32Array(img.data.buffer);
  const step = 9;
  const colorAt = (x, y) => {
    const [dx, dy] = [(x - cx) / r, (y - cy) / r];
    const d = Math.hypot(dx, dy);
    const sunny = smooth(-0.42, 0.5, dx + 0.1); // over there it is morning
    if (d > 1) {
      // the air: a thin glowing skin
      const out = ((d - 1) * r) / (rise * 0.8);
      if (out > 1) return 0;
      const strength = (1 - out) ** 1.7 * (night ? 0.4 + 0.6 * sunny : 0.9);
      const level = Math.floor(strength * 9 + bayer(x, y)) / 9;
      if (level <= 0) return 0;
      const [cr, cg, cb] = air[clamp(Math.floor(out * 5 + (1 - sunny) * 1.2), 0, 4)];
      return pack(cr, cg, cb, Math.round(clamp(level, 0, 1) * 255));
    }
    // what lies down there: the closer to the edge, the flatter we look at it
    const z = Math.sqrt(1 - d * d);
    const [px, py] = [Math.asin(dx) * 9 + 5, Math.asin(clamp(dy / Math.max(0.2, Math.hypot(dy, z)), -1, 1)) * 9 + 20];
    const height = fractal(noise, px * 0.75, py * 0.75, 5);
    const over = fractal(noise, px * 1.1 + 30 + height * 2, py * 2.4 + 9, 5);
    const kind = height > 0.66 ? "hills" : height > 0.55 ? "land" : height > 0.52 ? "coast" : "sea";
    const cover = smooth(0.52, 0.72, over);
    const rim = smooth(0.1, 0, z) * 0.55; // the air lies thicker over the edge
    const sun = clamp(sunny * 0.92 + (night ? 0 : 0.35), 0, 1);
    let c = tone[kind][0].map((v, i) => tone[kind][1][i] + (v - tone[kind][1][i]) * sun);
    c = c.map((v, i) => v + (tone.cloud[1][i] + (tone.cloud[0][i] - tone.cloud[1][i]) * sun - v) * cover);
    if (night && sunny < 0.5 && cover < 0.3 && kind !== "sea") {
      // where people live, the lights are on
      const town = fractal(noise, px * 3 + 3, py * 3 + 60, 3);
      if (town > 0.55 && rnd() < (town - 0.5) * 2.4 * (1 - sunny * 1.6)) c = rnd() < 0.4 ? [255, 243, 196] : [255, 196, 92];
    }
    c = c.map((v, i) => v + (air[1][i] - v) * rim * (night ? 0.25 + sunny * 0.75 : 1));
    const q = bayer(x, y);
    return pack(...c.map((v) => clamp(Math.floor(v / step + q) * step, 0, 255)));
  }; // prettier-ignore

  let y = 0;
  let done = false;
  return {
    sky: space.canvas,
    earth,
    edge: (x) => cy - Math.sqrt(Math.max(0, r * r - (x + MARGIN - cx) ** 2)),
    work(until = Infinity) {
      if (done) return true;
      if (!space.work(until)) return false;
      while (y < h) {
        for (let x = 0; x < w; x++) buf[y * w + x] = colorAt(x, y);
        y += 1;
        if (performance.now() > until) return false;
      }
      ctx.putImageData(img, 0, 0);
      return (done = true);
    },
  };
}

/** The sun, half behind the Earth: a glow in dithered rings, `r` wide. */
export function paintSunrise({ u, night }) {
  const r = Math.round(u * 0.3);
  const canvas = makeCanvas(r * 2 + 1, r * 2 + 1);
  const tones = (night ? ["#ffffff", "#fff3c4", "#ffd27a", "#ff9f66", "#c8608f"] : ["#ffffff", "#ffffff", "#fffbe0", "#fff0c0", "#ffe2b8"]).map(rgb);
  paintPixels(canvas.getContext("2d"), canvas.width, canvas.height, (x, y) => {
    const d = Math.hypot(x - r, (y - r) * 1.25) / r;
    if (d > 1) return 0;
    if (d < 0.1) return pack(255, 255, 255);
    const level = Math.floor((1 - d) ** 2.1 * 10 + bayer(x, y)) / 10;
    return level <= 0 ? 0 : pack(...tones[clamp(Math.floor(d * 5.4), 0, 4)], Math.round(clamp(level, 0, 1) * 235));
  });
  return canvas;
} // prettier-ignore

/* ---- the warp gate ---- */

const STEEL = ["#eef0ff", "#c2c8ef", "#8b92c6", "#5b6299", "#3a4073", "#262a55"];

/**
 * The gate, a hoop that floats high above us: `rx`×`ry` is its opening. It is painted in two halves, because
 * the rocket flies in between: `far` lies behind it, `near` in front. The middle of the opening is in the middle
 * of both pictures. `lamps` = where they are, seen from there.
 */
export function paintGate({ u }) {
  const rx = Math.max(SPAN + 17, Math.round(u * 0.3));
  const ry = Math.round(rx * 0.25);
  const deep = Math.max(8, Math.round(rx * 0.13)); // how high the hoop is
  const rim = 5;
  const wing = Math.round(rx * 0.42);
  const w = (rx + rim + wing) * 2 + 1;
  const h = (ry + deep + rim) * 2 + 1;
  const [cx, cy] = [(w - 1) / 2, (h - 1) / 2];
  const [far, near] = [makeCanvas(w, h), makeCanvas(w, h)];
  const [fctx, nctx] = [far.getContext("2d"), near.getContext("2d")];
  const lamps = [];
  for (let dx = -rx - rim; dx <= rx + rim; dx++) {
    const outer = (ry + rim * 0.6) * Math.sqrt(Math.max(0, 1 - (dx / (rx + rim)) ** 2));
    const inner = Math.abs(dx) > rx ? 0 : ry * Math.sqrt(1 - (dx / rx) ** 2);
    const side = dx / (rx + rim);
    // the half that is further away hangs lower: we see its inner side, in the light of the opening
    for (let y = Math.round(inner); y <= outer + 0.5; y++)
      box(fctx, cx + dx, cy + y, 1, 1, pick(STEEL, 0.3 + side * 0.25 + (y > outer - 1 ? 0.3 : 0), cx + dx, y));
    for (let y = 1; y <= deep * 0.55; y++)
      box(fctx, cx + dx, cy + inner - y, 1, 1, pick(["#7fd8ff", "#5a7fe0", "#453a9c", "#2a2260"], y / (deep * 0.6), cx + dx, y));
    // the nearer half: its outer side, with the lamps
    for (let y = 0; y <= deep; y++) {
      const edge = y < 1 || y > deep - 1;
      box(nctx, cx + dx, cy - outer - y + rim * 0.4, 1, 1, edge ? STEEL[side < 0.2 ? 0 : 2] : pick(STEEL, clamp(0.3 + side * 0.34 + (Math.abs(dx) % 17 === 0 ? 0.3 : 0), 0, 1), cx + dx, y));
    }
    for (let y = Math.round(inner); y <= outer; y++) box(nctx, cx + dx, cy - y, 1, 1, STEEL[4]);
  } // prettier-ignore
  const n = 9;
  for (let i = 0; i < n; i++) {
    const side = -0.88 + (i / (n - 1)) * 1.76;
    const x = Math.round(side * (rx + rim));
    const y = -Math.round((ry + rim * 0.6) * Math.sqrt(1 - side * side) + deep / 2 - rim * 0.4);
    box(nctx, cx + x - 2, cy + y - 2, 5, 5, "#1b1840");
    lamps.push({ x, y });
  }
  // solar panels left and right
  for (const side of [-1, 1]) {
    const from = rx + rim;
    for (let i = 0; i < 6; i++) box(fctx, cx + side * (from + i), cy - 1, 1, 3, STEEL[i % 2 ? 2 : 1]);
    for (let i = 6; i < wing; i++)
      for (let y = -7; y <= 7; y++) {
        const line = i % 7 === 6 || Math.abs(y) === 7 || y === 0 || i === wing - 1;
        const x = cx + side * (from + i);
        box(fctx, x, cy + y + Math.round(i * 0.12), 1, 1, line ? "#9fb4ff" : pick(["#5b8cff", "#3657cf", "#22368f"], clamp((y + 7) / 14 + side * 0.12, 0, 1), x, y + 9));
      }
  } // prettier-ignore
  return { far, near, rx, ry, deep, lamps, cx, cy };
}

/** What is inside the gate, painted anew for every picture: light that swirls. */
export function createPortal({ rx, ry }, world) {
  const canvas = makeCanvas(rx * 2 + 1, ry * 2 + 1);
  const ctx = canvas.getContext("2d");
  const img = ctx.createImageData(canvas.width, canvas.height);
  const buf = new Uint32Array(img.data.buffer);
  const [a, b] = world.night.clouds;
  const tones = ramp(["#0b0626", world.night.sky[3], a, b, "#8df1ff", "#ffffff"], 14);
  const spots = [];
  for (let y = -ry; y <= ry; y++)
    for (let x = -rx; x <= rx; x++) {
      const [dx, dy] = [x / rx, y / ry];
      const d = Math.hypot(dx, dy);
      if (d <= 1) spots.push({ at: (y + ry) * canvas.width + x + rx, d, a: Math.atan2(dy, dx) / TAU, q: bayer(x + rx, y + ry) });
    } // prettier-ignore
  /** `power` 0 = asleep, 1 = open; `wave` = somebody flies through it (seconds ago). */
  return (t, power, wave) => {
    for (const s of spots) {
      const swirl = Math.sin((s.a * 3 + s.d * 1.3 - t * 0.9) * TAU) * 0.5 + Math.sin((s.a * 5 - s.d * 2.2 + t * 1.3) * TAU) * 0.3;
      const ring = wave == null ? 0 : Math.max(0, 1 - Math.abs(s.d - wave * 2.6) * 5) * Math.exp(-wave * 2);
      const v = power * (0.46 + 0.42 * (1 - s.d) ** 1.4 + swirl * 0.17) + ring * 0.6;
      buf[s.at] = tones[clamp(Math.floor(v * 13 + s.q), 0, 13)];
    }
    ctx.putImageData(img, 0, 0);
    return canvas;
  }; // prettier-ignore
}

/* ---- faster than light ---- */

/**
 * The way through: lines of light that rush by. Both pictures repeat from the top to the bottom.
 * @returns {{back: HTMLCanvasElement, lines: HTMLCanvasElement[]}}
 */
export function paintTunnel({ W, H, night }, world) {
  const rnd = seeded(91);
  const [a, b] = world.night.clouds;
  const back = makeCanvas(W, H);
  const colors = ramp(night ? ["#07031c", "#160a40", "#35177a", a] : ["#6f7ff0", "#8f8cf6", "#b79cf8", "#f0b8f0"], 16);
  paintPixels(back.getContext("2d"), W, H, (x, y) => {
    const side = Math.abs(x / W - 0.5) * 2;
    return pick(colors, side ** 1.5 * 0.86 + 0.05 * Math.sin(x * 0.31) + 0.04 * Math.sin(x * 0.83 + 2), x, y);
  });
  const tints = night ? ["#ffffff", "#8df1ff", a, b, "#c77dff"] : ["#ffffff", "#ffffff", "#ffd6f2", "#c9f0ff", "#e6d6ff"];
  const lines = [0, 1].map((near) => {
    const canvas = makeCanvas(W, H * 2);
    const ctx = canvas.getContext("2d");
    for (let i = 0; i < W * (near ? 0.34 : 0.62); i++) {
      const x = Math.floor(rnd() * W);
      const long = Math.round(H * (near ? 0.3 + rnd() * 0.5 : 0.1 + rnd() * 0.24));
      const y0 = Math.floor(rnd() * H * 2);
      const edge = 0.35 + 0.65 * Math.min(1, Math.abs(x / W - 0.5) * 2.6);
      ctx.fillStyle = tints[Math.floor(rnd() * tints.length)];
      for (let y = 0; y < long; y++) {
        ctx.globalAlpha = Math.sin((y / long) * Math.PI) ** 1.4 * (near ? 0.85 : 0.5) * edge;
        ctx.fillRect(x, (y0 + y) % (H * 2), near && i % 3 === 0 ? 2 : 1, 1);
      }
    }
    return canvas;
  });
  return { back, lines };
} // prettier-ignore
