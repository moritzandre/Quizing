/* ====================================================================
   JOURNEY PAINTER — what lies between the North Pole and the village
   --------------------------------------------------------------------
   Framework-free. The still pictures for santasFlight.js: the place of
   departure, the clouds, the moon above them, and a small town. The town's
   land goes on into the village behind all screens (sceneryPainter.js) with
   the same mountains, hills and snow, so that whoever comes flying from
   there arrives without a seam.

   Everything is painted for one size and theme, `home` = the village's
   scenery. Lengths are art pixels.
   ==================================================================== */

import { bayer } from "../pixelArt.js";
import { FESTIVE } from "../pixelSprites.js";
import { cloudBank, cloudSea, oneCloud } from "../scene/sky.js";
import { ball, box, clamp, makeCanvas, paintPixels, pick, ramp, seeded, stamp } from "../scene/pixelTools.js";
import { ORNAMENTS } from "./art.js";
import {
  EDGE_FIR,
  addChimney,
  addLight,
  addWindow,
  church,
  firTree,
  gableHouse,
  groundLine,
  longHouse,
  paintFarWest,
  paintGlow,
  paintGround,
  paintSky,
  pine,
  raiseLand,
  scaleOf,
} from "./sceneryPainter.js";

/** Snow and ice up there shimmer more than at home. */
const ICE = {
  night: {
    peakLit: ["#b9e6f7", "#5a9ccb"],
    peakShade: ["#1d4270", "#2f6596"],
    hill: ["#6aa7d6", "#3a6da3", "#2c558a"],
    hillCrest: "#b4e4fa",
    ground: ["#86b4de", "#5583b8", "#335a90"],
    groundCrest: "#dff2ff",
  },
  day: {
    peakLit: ["#ffffff", "#d3ecfa"],
    peakShade: ["#a3cde8", "#cbe5f5"],
    hill: ["#f2faff", "#cfe6f6"],
    hillCrest: "#ffffff",
  },
};
const CRYSTAL = {
  night: ["#e6fbff", "#9adcf5", "#4fa3d1", "#2b6b9e"],
  day: ["#ffffff", "#cdf0fb", "#8fd0ec", "#5aa9d2"],
};

const timeOf = ({ night }) => (night ? "night" : "day");

/** A list of things to look at: a window that is lit, a chimney that smokes, … (see drawVillage). */
const alive = () => ({ windows: [], chimneys: [], lights: [], treeStar: null });

/* ---- the North Pole ---- */

/** Where the sky above the pole lies, seen from the one at home (in widths of the screen): the moon is out of sight. */
const SKY_WEST = 0.56;

function iceCrystals(ctx, x, base, h, tones) {
  for (const [dx, f, lean] of [
    [-5, 0.62, -0.35],
    [6, 0.72, 0.4],
    [0, 1, 0.06],
  ]) {
    const tall = Math.round(h * f);
    for (let i = 0; i < tall; i++) {
      const w = Math.min(3, Math.floor((tall - i) / 3) + 1);
      const cx = x + dx + lean * i;
      box(ctx, cx - w, base - i, w, 1, tones[i > tall * 0.7 ? 0 : 1]);
      box(ctx, cx, base - i, w + 1, 1, tones[i > tall * 0.8 ? 1 : i < 3 ? 3 : 2]);
    }
  }
}

/** The pole itself: striped, with a golden ball on top. */
function northPole(ctx, scene, x, base, h) {
  const r = Math.max(3, Math.round(h * 0.08));
  const half = Math.max(2, Math.round(h * 0.045));
  for (let y = 0; y < h; y++)
    for (let dx = -half; dx <= half; dx++) {
      const red = Math.floor((y + dx * 1.2 + 90) / 6) % 2;
      const shady = dx > half * 0.4;
      box(ctx, x + dx, base - y, 1, 1, red ? (shady ? "#a81c28" : "#e8392f") : shady ? "#c3d3ea" : "#ffffff");
    }
  // snow around its foot
  for (let y = 0; y < 5; y++) box(ctx, x - half * 2 - y * 2, base - 3 + y, half * 4 + y * 4 + 1, 1, scene.P.snow[0]);
  ball(ctx, x, base - h - r + 1, r, ["#fff6c9", "#ffd24a", "#e09a24", "#a4611a"], -1);
  // a sign, so that nobody gets lost
  const y = base - Math.round(h * 0.62);
  box(ctx, x - 9, y - 1, 19, 13, "#4c2b12");
  box(ctx, x - 8, y, 17, 11, "#a9713f");
  box(ctx, x - 8, y + 5, 17, 1, "#8a5930");
  stamp(ctx, ["WW   WW", "WWW  WW", "WWWW WW", "WW WWWW", "WW  WWW", "WW   WW", "WW   WW"], x - 3, y + 2, {
    W: "#fff8e6",
  });
  box(ctx, x - 9, y - 3, 19, 2, scene.P.snow[0]);
  box(ctx, x - 7, y - 4, 12, 1, scene.P.snow[0]);
  scene.treeStar = { x, y: base - h - r + 1 };
}

/** Santa's workshop, with the gate wide open. */
function workshop(ctx, scene, x, base, k, rnd) {
  const { P } = scene;
  const size = (n) => Math.round(n * k);
  const w = size(30) * 2 + 1;
  const h = size(27);
  const mid = x + (w - 1) / 2;
  const top = base - h;
  const roof = Math.round(w / 2);
  // where the toys are made
  longHouse(ctx, scene, x + w - size(4), base, size(50), size(15), P.walls[3], rnd);
  gableHouse(ctx, scene, x, base, w, h, ["#a33a3e", "#7f2b35"], rnd);
  scene.windows.pop(); // a clock hangs where the attic window would be
  const dial = { y: top - Math.round(roof * 0.36), r: Math.max(4, size(6)) };
  ball(ctx, mid, dial.y, dial.r + 1, ["#ffd24a", "#c07a1c"]);
  ball(ctx, mid, dial.y, dial.r - 1, ["#fffdf0", "#f6ecd0"]);
  box(ctx, mid, dial.y - dial.r + 2, 1, dial.r - 1, "#3b2130"); // five to twelve
  for (let i = 0; i < dial.r - 2; i++) box(ctx, mid - i * 0.6, dial.y - i, 1, 1, "#3b2130");
  // the gate
  const [gw, gh] = [size(11), size(21)];
  const gateTop = base - gh;
  for (let y = -gw; y < gh; y++) {
    const half = y < 0 ? Math.sqrt(Math.max(0, gw * gw - y * y)) : gw;
    if (gateTop + y < gateTop - gw * 0.55) continue;
    box(ctx, mid - half - 2, gateTop + y, half * 2 + 5, 1, P.snow[y < 0 ? 0 : 1]);
  }
  const glow = ramp(["#fff6cf", "#ffd86b", "#f3a43a", "#b8621f"], 9).map((c) => `#${rgbOf(c)}`);
  for (let y = -Math.round(gw * 0.45); y < gh + 4; y++) {
    const half = y < 0 ? Math.sqrt(Math.max(0, gw * gw - y * y * 3)) - 1 : gw - 1;
    for (let dx = -Math.round(half); dx <= half; dx++) {
      const far = Math.hypot(dx / gw, (y - gh * 0.45) / gh);
      box(ctx, mid + dx, gateTop + y, 1, 1, glow[clamp(Math.floor(far * 9 + bayer(dx & 7, y & 7)), 0, 8)]);
    }
  }
  // shelves full of presents in there
  for (const y of [gh * 0.28, gh * 0.62]) {
    box(ctx, mid - gw + 1, gateTop + y, gw * 2 - 1, 1, "#7a3b12");
    for (let dx = -gw + 2; dx < gw - 3; dx += 4) {
      const tall = 2 + Math.floor(rnd() * 3);
      box(ctx, mid + dx, gateTop + y - tall, 3, tall, ["#c0392b", "#2f7de0", "#2fa35a", "#8d55d6"][Math.floor(rnd() * 4)]);
      box(ctx, mid + dx + 1, gateTop + y - tall, 1, tall, "#ffe28a");
    }
  } // prettier-ignore
  // candy canes at the corners
  for (const cx of [x, x + w - 3])
    for (let y = 0; y < h; y++) box(ctx, cx, top + y, 3, 1, Math.floor((y + 1) / 3) % 2 ? "#e8392f" : "#ffffff");
  // light on the snow in front of it
  for (let y = 0; y < size(13); y++)
    for (let dx = -gw - y * 1.3; dx <= gw + y * 1.3; dx++)
      if (bayer(Math.round(mid + dx), base + y) < 0.75 * (1 - y / size(13))) scene.warm.push([mid + dx, base + y]);
}

const rgbOf = (v) => [v & 255, (v >> 8) & 255, (v >> 16) & 255].map((n) => n.toString(16).padStart(2, "0")).join("");

function igloo(ctx, scene, cx, base, r) {
  const { P } = scene;
  const tones = P.snow;
  for (let y = 0; y <= r; y++) {
    const half = Math.round(Math.sqrt(r * r - y * y) * 1.25);
    for (let dx = -half; dx <= half; dx++) {
      const row = Math.floor(y / 5);
      const joint = y % 5 === 0 || (Math.round(dx + row * 4 + 100) % 9 === 0 && y < r - 2);
      const shade = clamp(Math.floor(0.4 + (dx / half) * 1.4 + (1 - y / r) * 1.2 + (bayer(cx + dx, y) - 0.5)), 0, 2);
      box(ctx, cx + dx, base - y, 1, 1, tones[joint ? Math.min(3, shade + 1) : shade]);
    }
  }
  const door = Math.round(r * 0.42);
  for (let y = 0; y <= door + 2; y++) {
    const half = Math.round(Math.sqrt(Math.max(0, (door + 2) ** 2 - y * y)));
    box(ctx, cx - r * 0.55 - half, base - y, half * 2 + 1, 1, tones[1]);
  }
  for (let y = 0; y <= door; y++) {
    const half = Math.round(Math.sqrt(door * door - y * y) * 0.85);
    box(ctx, cx - r * 0.55 - half, base - y, half * 2 + 1, 1, y < door * 0.5 ? "#ffd86b" : "#e09a24");
  }
}

/**
 * The place of departure. Its land goes on to the right, for the run-up.
 * @returns {object} `sky`, `far` and `near` are pictures (the last two transparent above the land), `base` =
 *   where the sleigh stands, `lamps` = the lights along the runway; and what drawVillage brings to life.
 */
export function paintPole(home) {
  const { W, H, u, night } = home;
  const P = { ...home.P, ...ICE[timeOf(home)] };
  const rnd = seeded(77);
  const k = scaleOf(u);
  const size = (n) => Math.round(n * k);
  const width = W + Math.round(W * 0.95);
  const scene = { ...home, P, ...alive(), warm: [], moon: { x: -W, y: 0, r: 1 } };

  const sky = makeCanvas(W + 40, H);
  paintSky(sky.getContext("2d"), home, -Math.round(W * SKY_WEST), W + 40);
  const stars = Array.from({ length: Math.round((W * H) / 900) }, (_, i) => ({
    x: Math.floor(rnd() * (W + 40)),
    y: Math.floor(rnd() ** 1.2 * H * 0.66),
    phase: rnd() * 6.3,
    speed: 0.3 + rnd() * 1.1,
    big: i % 11 === 0,
    color: ["#ffffff", "#cfe0ff", "#d3fff0"][Math.floor(rnd() * 3)],
  }));

  // mountains of ice on the horizon
  const farWidth = W + Math.round(W * 0.3);
  const far = makeCanvas(farWidth, H);
  const peaks = [];
  for (let x = -u * 0.1; x < farWidth + u * 0.1; x += u * (0.1 + rnd() * 0.16)) {
    const h = u * (0.05 + rnd() ** 2 * 0.17);
    peaks.push({ x, h, w: h * (0.75 + rnd() * 0.5), seed: rnd() * 9 });
  }
  raiseLand(far.getContext("2d"), scene, {
    peaks: peaks.sort((a, b) => a.h - b.h),
    rough: Array.from({ length: farWidth }, () => (rnd() < 0.25 ? 1 : 0)),
  });

  const near = makeCanvas(width, H);
  const ctx = near.getContext("2d");
  const groundTop = Array.from({ length: width }, (_, x) => groundLine(home, x * 0.6 + W * 0.2));
  const at = (x) => groundTop[clamp(Math.round(x), 0, width - 1)];
  const firs = (spots) => {
    for (const [x, tall] of spots) pine(ctx, Math.round(x), at(x) + 3, size(tall), P.pine, P.snow, -1);
  };
  const wide = W > H;
  const left = wide ? size(16) : size(2);
  firs([
    [left - size(8), 30],
    [left + size(116), 27],
    [left + size(128), 19],
    [W * 0.53, 16],
    [W * 0.7, 22],
    [W * 0.98, 30],
    [W * 1.1, 22],
    [W * 1.16, 30],
    [W * 1.45, 26],
    [W * 1.52, 18],
    [W * 1.78, 30],
  ]);
  workshop(ctx, scene, left, at(left + size(30)) + 1, k, rnd);
  const poleX = Math.round(wide ? W * 0.605 : W - size(22));
  northPole(ctx, scene, poleX, at(poleX) + 3, size(wide ? 78 : 66));
  igloo(ctx, scene, Math.round(W * 1.3), at(W * 1.3) + 3, size(21));
  if (wide) igloo(ctx, scene, Math.round(W * 0.8), at(W * 0.8) + 2, size(15));
  paintGround(ctx, scene, groundTop);
  paintGlow(ctx, scene, groundTop);
  for (const [x, y] of scene.warm) box(ctx, x, y, 1, 1, P.warm);
  for (const [f, tall] of [
    [0.75, 12],
    [1.04, 17],
    [1.66, 14],
  ])
    iceCrystals(ctx, Math.round(W * f), at(W * f) + 3, size(tall), CRYSTAL[timeOf(home)]);

  // the runway: pressed snow, and lamps along it
  const base = Math.round(H * 0.945);
  const lane = ramp(night ? ["#a9cbea", "#7ea6d2"] : ["#e3eef8", "#cfe0ef"], 6);
  paintPixels(ctx, width, H, (x, y) => {
    const d = (y - base + 3) / (u * 0.03);
    if (Math.abs(d) > 1 || bayer(x, y) > (1 - Math.abs(d)) * 2.4) return 0;
    return pick(lane, 0.5 + d * 0.4 + 0.3 * Math.sin(x * 0.09), x, y);
  });
  for (let x = 0; x < width; x++) {
    if ((x * 5) % 7 < 5) box(ctx, x, base - 1, 1, 1, P.print); // tracks of runners
    if ((x * 3) % 7 < 4) box(ctx, x, base - 4, 1, 1, P.print);
  }
  const lamps = [];
  for (let x = size(9), i = 0; x < width; x += 21, i++) {
    const foot = base - Math.round(u * 0.034);
    for (let y = 0; y < 7; y++) box(ctx, x, foot - y, 2, 1, Math.floor(y / 2) % 2 ? "#e8392f" : "#ffffff");
    box(ctx, x - 1, foot + 1, 4, 1, P.snow[0]);
    lamps.push({ x, y: foot - 9, i });
  }
  return { sky, stars, far, near, width, base, lamps, P, ...pickAlive(scene) };
}

const pickAlive = ({ windows, chimneys, lights, treeStar }) => ({ windows, chimneys, lights, treeStar });

/* ---- above the clouds ---- */

const CLOUDS = {
  night: {
    near: ["#eef5ff", "#c3d6f2", "#96b2dd", "#6e8fc4", "#5475ab"],
    far: ["#a9c0e4", "#86a2cf", "#6584b9", "#4c6ca0", "#3b588c"],
    fog: ["#dfeafc", "#c6d8f2", "#b0c7e8", "#9fb9df", "#93aed8"],
  },
  day: {
    near: ["#ffffff", "#f6fafe", "#e3eef8", "#cfe0f0", "#bfd5ea"],
    far: ["#fbfdff", "#ecf4fb", "#dae8f5", "#c8dcef", "#bbd2ea"],
    fog: ["#ffffff", "#f8fbfe", "#eef5fb", "#e4eef8", "#dce9f5"],
  },
};

/** A bank of clouds that hides everything while the sleigh goes through it. */
export const paintBank = (home) => cloudBank(home, CLOUDS[timeOf(home)].fog);

/** Up there: the sky, a very big moon, and clouds as far as you can see. */
export function paintHeights(home) {
  const { W, H, u, P } = home;
  const rnd = seeded(31);
  const tones = CLOUDS[timeOf(home)];
  const sky = makeCanvas(W, H);
  const colors = ramp(home.night ? P.sky : ["#5aa2e0", ...P.sky.slice(0, 4)], 15);
  paintPixels(sky.getContext("2d"), W, H, (x, y) => pick(colors, (y / (H * 0.86)) ** 1.5, x, y));

  const r = Math.round(u * 0.25);
  const halo = Math.round(r * 0.75);
  const moon = makeCanvas((r + halo) * 2 + 1, (r + halo) * 2 + 1);
  const disc = ramp(P.disc, 6);
  const rim = ramp(home.night ? ["#5f82ba", "#8fb0dc"] : ["#ffffff", "#ffffff"], 2);
  // the same ones as on the little moon at home, and some that can't be seen from there
  const craters = [
    [-0.35, -0.2, 0.2],
    [0.3, 0.25, 0.27],
    [-0.15, 0.5, 0.14],
    [0.35, -0.42, 0.12],
    [-0.62, 0.2, 0.09],
    [0.02, -0.6, 0.08],
    [0.68, -0.08, 0.07],
    [-0.02, -0.02, 0.06],
    [-0.44, 0.66, 0.06],
  ];
  const shaded = P.crater ? ramp(["#f4e9c3", "#eadba6", "#dfcd92"], 5) : null;
  const c = r + halo;
  paintPixels(moon.getContext("2d"), moon.width, moon.height, (x, y) => {
    const [dx, dy] = [(x - c) / r, (y - c) / r];
    const d = Math.hypot(dx, dy);
    if (d <= 1) {
      const hole = shaded && craters.find(([cx, cy, cr]) => Math.hypot(dx - cx, dy - cy) < cr);
      const light = 0.18 + (dy * 0.45 - dx * 0.3 + 0.5) * 0.7;
      if (!hole) return pick(disc, light, x, y);
      const [cx, cy, cr] = hole;
      return pick(shaded, 0.5 - ((dx - cx) * 0.7 + (dy - cy)) / cr / 2.4, x, y); // its far wall is in the light
    }
    const f = (d - 1) / (halo / r);
    return f < 1 && bayer(x, y) < (1 - f) ** 1.7 * 0.75 ? rim[f < 0.35 ? 1 : 0] : 0;
  });

  const S = Math.ceil((W * 1.3) / 8) * 8;
  return {
    sky,
    moon,
    // from the horizon to the front: how fast they go by, and where on the screen they lie
    seas: [
      { picture: cloudSea(S, Math.round(H * 0.34), u * 0.07, tones.far, rnd), pace: 0.12, y: 0.7 },
      { picture: cloudSea(S, Math.round(H * 0.3), u * 0.11, tones.far, rnd), pace: 0.3, y: 0.765 },
      { picture: cloudSea(S, Math.round(H * 0.26), u * 0.16, tones.near, rnd), pace: 0.85, y: 0.85 },
    ],
  };
}

/** Single clouds that go by. */
export function paintClouds(home) {
  const { u } = home;
  const rnd = seeded(8);
  const { near, far } = CLOUDS[timeOf(home)];
  return {
    near: [0.5, 0.36, 0.62].map((f) => oneCloud(Math.round(u * f), near, rnd)),
    far: [0.22, 0.3, 0.17].map((f) => oneCloud(Math.round(u * f), far, rnd)),
  };
}

/* ---- the small town ---- */

const PLASTER = {
  night: [
    ["#8a5a4a", "#653f38"],
    ["#5a6f9c", "#42547c"],
    ["#7d6a8f", "#5b4c6d"],
    ["#8b7350", "#66533b"],
    ["#4f7f7c", "#3a5f61"],
  ],
  day: [
    ["#e0936b", "#bd7350"],
    ["#8fb4dc", "#6d93bd"],
    ["#d9a3c4", "#b67fa1"],
    ["#e8c878", "#c9a552"],
    ["#8fcbb4", "#6aa890"],
  ],
};

/** A tall old house with a stepped gable, as they stand around a market square. */
function townHouse(ctx, scene, x, base, w, h, [wall, dark], rnd) {
  const { P } = scene;
  const top = base - h;
  const steps = 4;
  const step = Math.floor(w / 2 / (steps + 0.6));
  const rise = Math.max(3, Math.round(w * 0.14));
  addChimney(ctx, scene, x + w - step * 2, top - rise, rise + 4);
  for (let i = 0; i < steps; i++) {
    const y = top - (i + 1) * rise;
    box(ctx, x + (i + 1) * step, y, w - (i + 1) * step * 2, rise, wall);
    // snow on every step
    box(ctx, x + i * step - 1, y + rise - 2, step + 1, 2, P.snow[0]);
    box(ctx, x + w - (i + 1) * step, y + rise - 2, step + 1, 2, P.snow[1]);
  }
  const ridge = top - steps * rise;
  box(ctx, x + steps * step - 1, ridge - 2, w - steps * step * 2 + 2, 2, P.snow[0]);
  box(ctx, x, top, w, h + 5, wall);
  box(ctx, x + w - 2, top, 2, h + 5, dark);
  addWindow(ctx, scene, x + (w - 3) / 2, top - rise * 1.6, 3, 4, rnd);
  const columns = w > 23 ? 3 : 2;
  const gap = (w - columns * 4) / (columns + 1);
  for (let y = top + 3; y < base - 14; y += 10) {
    box(ctx, x, y + 7, w, 1, dark);
    for (let c = 0; c < columns; c++) addWindow(ctx, scene, x + gap + c * (4 + gap), y, 4, 5, rnd);
  }
  // a shop on the ground floor, with a striped awning
  const shop = base - 9;
  box(ctx, x + 2, shop, w - 10, 9, P.bars);
  addWindow(ctx, scene, x + 3, shop + 2, w - 12, 5, rnd);
  box(ctx, x + w - 7, base - 10, 5, 14, P.door);
  for (let i = 0; i < w - 2; i++)
    box(ctx, x + 1 + i, shop - 2, 1, 2 + (Math.floor(i / 3) % 2 ? 0 : 1), Math.floor(i / 3) % 2 ? "#ffffff" : "#d8433f");
  for (let i = 0; i < w; i += 4) addLight(scene, x + i, shop - 3, i / 4, rnd());
} // prettier-ignore

/** The town hall: a tower with a clock, and a flight of steps. */
function townHall(ctx, scene, x, base, k, rnd) {
  const { P } = scene;
  const size = (n) => Math.round(n * k);
  const [w, h] = [size(46), size(24)];
  longHouse(ctx, scene, x, base, w, h, P.stone, rnd, true);
  for (let i = 0; i < w - 6; i += 7) addWindow(ctx, scene, x + 4 + i, base - h + 14, 3, 5, rnd);
  const tw = size(8) * 2 + 1;
  const th = size(58);
  const mid = x + Math.round(w / 2);
  const top = base - th;
  box(ctx, mid - (tw - 1) / 2, top, tw, th + 5, P.stone[0]);
  box(ctx, mid + (tw - 1) / 2 - 2, top, 3, th + 5, P.stone[1]);
  for (let i = 0; i < size(11); i++) {
    const half = Math.round((tw / 2 + 1) * Math.sqrt(1 - (i / size(11)) ** 2)); // an onion of copper and snow
    box(ctx, mid - half, top - i, half * 2 + 1, 1, i > size(4) ? P.snow[0] : "#3f8f86");
  }
  box(ctx, mid, top - size(11) - 6, 1, 7, "#ffd34d");
  ball(ctx, mid, top - size(11) - 6, 1, ["#fff2b0"]);
  ball(ctx, mid, top + size(10), size(5) + 1, [P.stone[1]]);
  ball(ctx, mid, top + size(10), size(5) - 1, [P.litHot]);
  box(ctx, mid, top + size(10) - size(3), 1, size(3), P.door);
  box(ctx, mid, top + size(10), size(3), 1, P.door);
  for (const y of [22, 32]) addWindow(ctx, scene, mid - 1, top + size(y), 3, 5, rnd);
  box(ctx, mid - 4, base - 12, 9, 16, P.bars);
  box(ctx, mid - 3, base - 11, 7, 15, P.door);
  for (let i = 0; i < tw; i += 3) addLight(scene, mid - (tw - 1) / 2 + i, top + 1, i / 3, rnd());
}

/** A street lamp. */
function lantern(ctx, { windows, P }, x, base) {
  box(ctx, x, base - 13, 1, 14, "#1f2433");
  box(ctx, x - 1, base - 18, 3, 5, "#1f2433");
  box(ctx, x - 2, base - 19, 5, 1, P.snow[0]);
  windows.push({ x, y: base - 17, w: 1, h: 3, r: 0.02 });
}

/** The houses in the second row: only their outlines, and light in many windows. */
function paintBackRow(home, width) {
  const { H, u, night } = home;
  const rnd = seeded(63);
  const k = scaleOf(u);
  const canvas = makeCanvas(width, H);
  const ctx = canvas.getContext("2d");
  const [wall, roof, lit, snow] = night
    ? [["#2a4573", "#243c67", "#304c7b"], "#7d9ccd", "#f2b84e", ["#5a80b8", "#45699f"]]
    : [["#b3cde6", "#a5c2de", "#c0d6ea"], "#f4f9fe", "#ffe6a3", ["#e6f0f9", "#d3e3f1"]];
  // the snow they stand on gets lower towards the village and is gone before it
  const top = (x) => Math.round(H * 0.862 + Math.sin(x * 0.03) * u * 0.008 + clamp((x - width + 90) / 90, 0, 1) ** 2 * u * 0.12);
  for (let x = 2; x < width - 60; ) {
    const w = Math.round((9 + rnd() * 9) * k) * 2;
    const h = Math.round((13 + rnd() * 21) * k);
    const base = top(x + w / 2) + 3;
    const color = wall[Math.floor(rnd() * 3)];
    box(ctx, x, base - h, w, h + 4, color);
    const pitch = rnd() < 0.3 ? 1.5 : 0.9;
    const high = Math.round((w / 2) * pitch);
    for (let i = 0; i <= high; i++) {
      const half = (w / 2) * (1 - i / high);
      box(ctx, x + w / 2 - half, base - h - i, half * 2, 1, color);
      box(ctx, x + w / 2 - half - 1, base - h - i, 2, 1, roof);
      box(ctx, x + w / 2 + half - 1, base - h - i, 2, 1, roof);
    }
    for (let y = base - h + 3; y < base - 5; y += 6)
      for (let wx = x + 3; wx < x + w - 4; wx += 5) if (rnd() < 0.62) box(ctx, wx, y, 2, 3, lit);
    x += w + Math.round((rnd() < 0.3 ? 9 : 1) * k);
  }
  const tones = ramp(snow, 6);
  paintPixels(ctx, width, H, (x, y) => (y < top(x) ? 0 : pick(tones, (y - top(x)) / (u * 0.06), x, y)));
  return canvas;
} // prettier-ignore

/**
 * The town west of the village: `width` art pixels of it up to the left edge of the home screen.
 * @param {object} home
 * @param {number} width Rounded up here; see `width` of the result.
 * @param {{far: number, back: number, sky: number}} pace How fast the mountains, the second row and the sky go by,
 *   next to the houses.
 */
export function paintTown(home, width, pace) {
  const skyWidth = Math.ceil((width * pace.sky) / 4) * 4 + 4;
  const sky = makeCanvas(skyWidth, home.H);
  paintSky(sky.getContext("2d"), home, -skyWidth, skyWidth);
  const { W, H, u, night, P } = home;
  const rnd = seeded(19);
  const k = scaleOf(u);
  const size = (n) => Math.round(n * k);
  const near = makeCanvas(width, H);
  const ctx = near.getContext("2d");
  const town = { W: width, H, u, P, ...alive() };
  const groundTop = Array.from({ length: width }, (_, i) => groundLine(home, i - width));
  const at = (x) => groundTop[clamp(Math.round(x), 0, width - 1)] + 1;
  const plaster = PLASTER[night ? "night" : "day"];

  const [edge, tall] = EDGE_FIR;
  pine(ctx, width + Math.round(edge * u), groundLine(home, Math.round(edge * u)) + 2, size(tall), P.pine, P.snow, 1);

  // from the village outwards: first the last houses of the town, then its centre
  let x = width - size(30);
  let n = 0;
  const put = (w, gap, build) => {
    x -= w;
    if (x > size(3)) build(Math.round(x), at(x + w / 2));
    x -= gap;
    n++;
  };
  const wall = () => plaster[n % plaster.length];
  const tree = (h) => pine(ctx, Math.round(x), at(x) + 1, size(h), P.pine, P.snow, 1);
  const kinds = {
    cottage: () => put(size(12) * 2 + 1, size(10), (a, b) => gableHouse(ctx, town, a, b, size(12) * 2 + 1, size(14), P.walls[n % 4], rnd)),
    long: () => put(size(36), size(9), (a, b) => longHouse(ctx, town, a, b, size(36), size(13), P.walls[(n + 1) % 4], rnd)),
    tall: (h) => put(size(12) * 2 + 1, 1, (a, b) => townHouse(ctx, town, a, b, size(12) * 2 + 1, size(h), wall(), rnd)),
    slim: (h) => put(size(9) * 2 + 1, 1, (a, b) => townHouse(ctx, town, a, b, size(9) * 2 + 1, size(h), wall(), rnd)),
    hall: () => put(size(46), size(4), (a, b) => townHall(ctx, town, a, b, k, rnd)),
    church: () => put(size(38), size(8), (a, b) => church(ctx, town, a, b, k, rnd)),
    market: () => put(size(64), size(6), (a, b) => market(ctx, town, a, b, size, rnd)),
    fir: () => { x -= size(7); tree(16 + rnd() * 12); x -= size(9); },
  }; // prettier-ignore
  const order = ["cottage", "fir", "long", "fir", "tall:36", "slim:46", "tall:30", "market", "hall", "slim:42", "tall:38", "slim:32", "fir", "church", "fir", "tall:34", "slim:44", "cottage", "long"]; // prettier-ignore
  for (let i = 0; x > size(3) && i < 60; i++) {
    const [kind, h] = order[i % order.length].split(":");
    kinds[kind](Number(h));
  }
  paintGround(ctx, town, groundTop, -width);
  paintGlow(ctx, town, groundTop);
  for (let lx = width - size(20); lx > 0; lx -= size(47)) lantern(ctx, town, lx, at(lx) + size(5));

  const farWidth = Math.ceil((width * pace.far) / 4) * 4 + 4;
  const far = makeCanvas(farWidth, H);
  const fctx = far.getContext("2d");
  const hillTop = paintFarWest(fctx, home, farWidth, rnd);
  for (let i = 1; i < farWidth + 2; i += 2 + Math.floor(rnd() * 5))
    pine(fctx, i, hillTop[Math.min(i, farWidth - 1)] + 1 + Math.floor(rnd() * 4), Math.round(6 + rnd() * 7), P.farPine);

  const back = paintBackRow(home, Math.round(width * pace.back));
  return { width, near, far, farWidth, back, sky, skyWidth, P, ...pickAlive(town) };
}

/** A market square: stalls with striped roofs around a big tree. */
function market(ctx, scene, x, base, size, rnd) {
  const stall = (sx, color) => {
    const w = size(15);
    box(ctx, sx, base - 9, w, 10, "#6b4426");
    box(ctx, sx + 1, base - 8, w - 2, 4, "#ffcf5c");
    for (let i = 2; i < w - 2; i += 3) box(ctx, sx + i, base - 6, 2, 2, ["#d8433f", "#2fa35a", "#8d55d6"][(i / 3) % 3 | 0]);
    for (let i = -1; i <= w; i++) {
      const stripe = Math.floor((i + 1) / 3) % 2 ? "#ffffff" : color;
      box(ctx, sx + i, base - 14, 1, 5 + (Math.floor((i + 1) / 3) % 2), stripe);
    }
    box(ctx, sx - 1, base - 16, w + 2, 2, scene.P.snow[0]);
    for (let i = 0; i < w; i += 3) addLight(scene, sx + i, base - 9, i / 3, rnd());
  };
  const mid = x + size(32);
  stall(x, "#d8433f");
  firTree(ctx, scene, mid, base + size(3), size(62), rnd);
  stall(x + size(49), "#2f8f5a");
  stamp(ctx, ORNAMENTS.gift, mid - size(17), base - 5, { ...FESTIVE, R: "#2f7de0", r: "#1f5cae", Y: "#ffffff" });
  stamp(ctx, ORNAMENTS.gift, mid + size(9), base - 5);
} // prettier-ignore
