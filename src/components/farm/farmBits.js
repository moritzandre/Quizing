/* ====================================================================
   FARM BITS — small pictures for whatever moves in the valley
   --------------------------------------------------------------------
   Framework-free. Smoke, petals and leaves, tufts of grass, the washing, the
   swing, banks of mist and the glow around a lantern: painted once together
   with the valley (farmPainter.js), moved by farmLife.js.
   ==================================================================== */

import { bayer } from "../pixelArt.js";
import { TAU, clamp, fractal, makeCanvas, pack, rgb, seeded, smooth, valueNoise } from "../scene/pixelTools.js";
import { M, dot, limb, line, outline, oval, poly, print, print2canvas, rect, sheet } from "./farmBrush.js";

/** Paint a canvas pixel by pixel, some rows at a time: `colorAt(x, y)` = [r, g, b, a] or null. */
function* pixelRows(w, h, colorAt) {
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext("2d");
  const img = ctx.createImageData(w, h);
  const buf = new Uint32Array(img.data.buffer);
  for (let y = 0, i = 0; y < h; y++) {
    for (let x = 0; x < w; x++, i++) {
      const c = colorAt(x, y);
      if (c) buf[i] = pack(c[0], c[1], c[2], c[3]);
    }
    if (y % 12 === 11) yield;
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

/** The same for small pictures: all of it at once. */
function pixels(w, h, colorAt) {
  const job = pixelRows(w, h, colorAt);
  let step;
  do step = job.next();
  while (!step.done);
  return step.value;
}

/** Puffs of smoke, one for every radius: lit from the upper left. */
export function smokePuffs({ look, night }, biggest) {
  const tones = (look.smoke || (night ? ["#b9c9d8", "#7f94a8", "#566b82"] : ["#ffffff", "#eceff1", "#c6ced6"])).map(
    rgb,
  );
  return Array.from({ length: biggest + 1 }, (_, r) => {
    const size = r * 2 + 1;
    return pixels(size, size, (x, y) => {
      const [dx, dy] = [(x - r) / (r + 0.4), (y - r) / (r + 0.4)];
      if (dx * dx + dy * dy > 1) return null;
      return [...tones[clamp(Math.floor((0.42 + dx * 0.4 + dy * 0.5) * 3 + (bayer(x, y) - 0.5) * 0.8), 0, 2)], 255];
    });
  });
}

const PETALS = [["ab"], ["a", "b"], ["a ", "ab"], ["b"]];
const LEAVES = [
  [" ab", "abb", "bb "],
  ["abb", " b "],
  ["ab ", "abb", " bb"],
  [" a", "ab", "b "],
];
/** What comes down from the tree: sets of pictures, each a turn of the same leaf. */
export function flakes({ season, colours }) {
  const petals = season.air === "petals";
  const from = petals ? [M.leaf, M.leaf + 1, M.leaf + 2] : [M.leaf + 1, M.leaf + 2, M.leaf, M.red + 1, M.leaf + 3];
  return from.map((m) =>
    (petals ? PETALS : LEAVES).map((rows) => {
      const s = sheet(rows[0].length, rows.length);
      print(s, rows, 0, 0, { a: m, b: m + 1 });
      return print2canvas(s, colours);
    }),
  );
}

/** A hot-air balloon, as big as it looks from a few miles away. */
export function hotAirBalloon({ colours, k, look }) {
  const s = sheet(Math.round(19 * k) + 2, Math.round(27 * k) + 2);
  const [cx, r] = [Math.round(9 * k), 8.6 * k];
  oval(s, cx, r, r, r, (x, y, a, b) => {
    const gore = Math.floor(((a / Math.max(0.25, Math.sqrt(1.02 - b * b))) * 0.5 + 0.5) * 6);
    return (gore % 2 ? M.cloth : gore % 4 ? M.yellow + 1 : M.red + 1) + clamp(Math.round(a + b * 0.8), 0, 2);
  });
  for (let j = 0; j < 5 * k; j++)
    rect(s, cx - r * 0.62 + j * 0.9, r * 1.7 + j, r * 1.24 - j * 1.8, 1, (x) => (x < cx ? M.red + 1 : M.red + 2));
  for (const dx of [-2, 2]) line(s, cx + dx * k, r * 2.1, cx + dx * 0.8 * k, r * 2.6, M.wood + 3);
  rect(s, cx - 2 * k, r * 2.55, 4 * k, 3 * k, (x) => M.wood + (x < cx ? 2 : 3));
  return print2canvas(s, colours, { far: (look.air.hills || 0) + 0.12 });
}

/**
 * A pinwheel on its stick, in all its positions: after half a turn it looks the same again.
 * @param {(paint: (colours: object) => HTMLCanvasElement, i: number) => HTMLCanvasElement} inLight Lets it be painted
 *   in the light of the place where it stands.
 */
export function pinwheel(inLight) {
  return Array.from({ length: 16 }, (_, i) =>
    inLight((colours) => {
      const s = sheet(17, 41);
      const [x, y, r] = [8, 8, 7];
      limb(
        s,
        [
          [x, y, 0.6],
          [x, 39, 0.6],
        ],
        (px, py, side) => M.wood + (side < 0 ? 1 : 3),
      );
      for (let wing = 0; wing < 4; wing++) {
        const a = (i / 16 + wing / 2) * Math.PI;
        const tip = (turn, far) => [x + 0.5 + Math.cos(a + turn) * far, y + 0.5 + Math.sin(a + turn) * far];
        const shade = Math.cos(a) + Math.sin(a) < 0.2 ? 1 : 2;
        poly(s, [[x + 0.5, y + 0.5], tip(0, r), tip(0.9, r * 0.8)], (wing % 2 ? M.yellow : M.red) + shade);
        line(s, x, y, ...tip(0.9, r * 0.6), (wing % 2 ? M.yellow : M.red) + shade + 1);
      }
      print(s, ["cc", "cc"], x, y, { c: M.cloth });
      return print2canvas(outline(s), colours);
    }, i),
  );
}

/** The glow around a lantern: `r` pixels far, in three rings that dissolve into each other. */
export function halo(r, color = "#ffb14e") {
  const c = rgb(color);
  return pixels(r * 2 + 1, r * 2 + 1, (x, y) => {
    const d = Math.hypot(x - r, y - r) / r;
    if (d >= 1) return null;
    const level = Math.floor((1 - d) ** 1.7 * 4 + bayer(x, y) * 0.9);
    return level > 0 ? [...c, Math.min(200, level * 34)] : null;
  });
}

/**
 * Where mist lies: in front of which layer, how high above the edge of the meadow (or above the yard) it begins and how
 * deep it is (parts of the shorter side), and how it drifts. The first ones are a sea with billows, out of which woods
 * and roofs rise like islands; the last ones are only wisps.
 */
const MIST = [
  { on: "alps", up: 0.18, deep: 0.18, speed: 0.4, rows: 3 },
  { on: "back", up: 0.085, deep: 0.13, speed: -0.6, rows: 2 },
  { on: "hills", up: 0.04, deep: 0.1, speed: 0.9, rows: 2 },
  { on: "hills", up: 0.19, deep: 0.17, speed: 2.1, alpha: 0.5 },
  { on: "near", up: 0.05, deep: 0.15, speed: 2.7, alpha: 0.5 },
];

/** Banks of mist, painted so that their ends fit together. */
export function* fogBanks({ W, look, u, edge, yard }) {
  const tones = look.mist.map(rgb);
  const cell = Math.ceil((W * 1.15) / 16);
  const wide = cell * 16;
  const banks = [];
  for (const [i, { on, up, deep, speed, rows, alpha = 1 }] of MIST.entries()) {
    const noise = valueNoise(seeded(110 + i), rows ? 8 : 16);
    const high = Math.round(deep * u);
    const picture = yield* pixelRows(
      wide,
      high,
      rows ? billows(noise, wide, high, rows, tones) : wisps(noise, cell, high, u, tones[1]),
    );
    const y = Math.round((on === "near" ? yard : edge) - up * u);
    banks.push({ on, picture, x: i * 190, y, alpha, speed });
    yield;
  }
  return banks;
}

/** A sea of mist: rows of long, round backs, one in front of the other, lit from the upper left. */
function billows(noise, wide, high, rows, tones) {
  const cell = wide / 8;
  const back = (x, y) => Math.min(1, Math.abs(noise(x, y) * 2 - 1) * 1.7); // round on top, with a crease on either side
  const tops = Array.from({ length: rows }, (_, j) =>
    Float32Array.from({ length: wide }, (_, x) => {
      const f = x / cell;
      const n = back(f + j * 3.7, j * 2.3) * 0.62 + back(f * 3 + j * 1.9, j * 2.3 + 3) * 0.38;
      const swell = Math.sin((x / wide) * TAU * 2 + j * 2.1 + 4) * 0.5 + 0.5;
      return high * (j * 0.19 + (1 - n) * 0.24 + swell * 0.12);
    }),
  );
  return (x, y) => {
    let j = rows - 1;
    while (j >= 0 && y < tops[j][x]) j--;
    if (j < 0) return null;
    const down = y - tops[j][x];
    const falls = tops[j][(x + 3) % wide] - tops[j][(x + wide - 3) % wide]; // > 0: away from the light
    const f = 0.04 + (down / high) * 1.7 + clamp(falls * 0.05, -0.12, 0.2);
    return [
      ...tones[clamp(Math.floor(f * (tones.length - 1) + bayer(x, y) * 0.86), 0, tones.length - 1)],
      down < 1 ? 150 : 255,
    ];
  };
}

/** Thin mist, which one can see through. */
const wisps = (noise, cell, high, u, color) => (x, y) => {
  const n = fractal(noise, x / cell, y / (u * 0.045), 3);
  const a = smooth(0.4, 0.78, n * (0.55 + 0.75 * Math.sin(clamp((y / high) * 1.1, 0, 1) * Math.PI) ** 0.7));
  const level = Math.floor(a * 5 + bayer(x, y) * 0.9);
  return level > 0 ? [...color, Math.min(235, level * 48)] : null;
};

/**
 * The shadows that the clouds throw on the hills. `tile` wanders along, `canvas` is the hills with the shadows on them,
 * see drawHills() in farmLife.js.
 */
export function* cloudShadows({ hills, look, u }) {
  const { width: w, height: h } = hills.picture;
  const noise = valueNoise(seeded(130), 16);
  const color = rgb(look.light.shade);
  const tile = yield* pixelRows(w, h, (x, y) => {
    const n = fractal(noise, (x / w) * 16, y / (u * 0.05) + 3, 3);
    const level = Math.floor(smooth(0.5, 0.62, n) * 2 + bayer(x, y) * 0.9);
    return level > 0 ? [...color, level * 30] : null;
  });
  const canvas = makeCanvas(w, h);
  return { tile, canvas, ctx: canvas.getContext("2d"), at: null };
}

/**
 * The pictures of something that bends in the wind.
 * @param {HTMLCanvasElement} picture
 * @param {number[]} amounts How far, in pixels, for each of the pictures.
 * @param {boolean} [foot] It stands on its foot, else it hangs from its top.
 * @param {number} [sheen] How much brighter its upper end gets when it is bent: ripe ears catch the light.
 */
export function bends(picture, amounts, foot = true, sheen = 0) {
  const { width: w, height: h } = picture;
  const room = Math.ceil(Math.max(...amounts.map(Math.abs)));
  return amounts.map((by) => {
    const c = makeCanvas(w + room * 2, h);
    const ctx = c.getContext("2d");
    const at = (y) => Math.round(by * (foot ? 1 - y / h : y / h) ** 1.3);
    for (let y = 0; y < h; ) {
      let rows = 1;
      while (y + rows < h && at(y + rows) === at(y)) rows++;
      ctx.drawImage(picture, 0, y, w, rows, room + at(y), y, w, rows);
      y += rows;
    }
    if (sheen && by > 0) {
      // its own colours once more on top of themselves, less and less of them farther down
      ctx.globalCompositeOperation = "lighter";
      for (let y = 0; y < h * 0.7; y++) {
        ctx.globalAlpha = (by / room) * sheen * (1 - y / (h * 0.7));
        ctx.drawImage(picture, 0, y, w, 1, room + at(y), y, w, 1);
      }
    }
    return c;
  });
}

/** Tufts of long grass, a few kinds of them, each with its pictures in the wind. */
export function grassTufts({ colours, white, season, k }) {
  const rnd = seeded(120);
  const m = white ? M.straw : M.grass;
  return Array.from({ length: 5 }, (_, kind) => {
    const s = sheet(11, Math.round(11 * k) + 1);
    for (let i = 0; i < 6; i++) {
      const x = 2.5 + i * 1.1;
      const high = (4 + rnd() * 5) * k;
      line(
        s,
        x,
        s.h - 1,
        x + (i - 2.5) * 0.8 + (rnd() - 0.5) * 2,
        s.h - 1 - high,
        m + (white ? 1 : 0) + (i < 3 ? (rnd() < 0.5 ? 0 : 1) : 2 + (rnd() < 0.4 ? 1 : 0)),
      );
    }
    if (kind === 1 && !white && season.time !== "autumn")
      print(s, ["y"], 5, s.h - Math.round(9 * k), { y: M.yellow + 1 });
    return bends(print2canvas(s, colours), [-1.4, -0.6, 0, 0.7, 1.5]);
  });
}

const CLOTHES = {
  shirt: ["bb   bb", "bccbccb", "Bbbbbb ", " bccccB", " bbbbbB", " bccccB", " BBBBBB"],
  trousers: ["ddddddd", "ddddddD", "ddd ddD", "ddD ddD", "ddD ddD", "ddD ddD", "dDD dDD"],
  sheet: [
    "ccccccccccc",
    "cccccccccCC",
    "ccrccrccrCC",
    "cccccccccCC",
    "crccrccrcCC",
    "cccccccccCC",
    "ccccccccCCC",
    "CCCCCCCCCCC",
  ],
  sock: ["rr ", "rR ", "rR ", "rrR", " RR"],
  dress: [" p p ", " ppP ", " ppP ", "ppPPP", "pcpcP", "ppPPP", "ppPPPP"],
  johns: ["rr   rr", "rrrrrrR", " rryrR ", " rrrrR ", " rryrR ", " rr rR ", " rR rR ", " rR rR "],
};
const DYES = {
  b: M.blue + 1,
  B: M.blue + 2,
  c: M.cloth,
  C: M.cloth + 2,
  d: M.blue + 3,
  D: M.blue + 4,
  r: M.red + 1,
  R: M.red + 2,
  y: M.yellow + 1,
  p: M.yellow,
  P: M.yellow + 2,
};

/** The washing between two poles: `from`, `to` = where the line is tied. */
export function washingLine({ colours, white }, from, to, names) {
  const stiff = white;
  const clothes = names.map((name, i) => {
    const rows = CLOTHES[name];
    const s = sheet(rows[0].length + 2, rows.length + (stiff ? 5 : 3));
    print(s, rows, 1, 1, DYES);
    outline(s);
    if (stiff)
      for (let x = 2; x < s.w - 2; x += 3) if (x % 2 === 0) rect(s, x, rows.length + 1, 1, 2 + (x % 3), M.water);
    for (const x of [1, s.w - 3]) dot(s, x, 0, M.wood);
    return { f: (i + 0.35) / names.length, sway: bends(print2canvas(s, colours), [-0.7, 0, 1.3, 2.4], false) };
  });
  return { from, to, sag: 3, clothes, stiff, color: white ? "#8a93ad" : "#e9e2cf" };
}

/** What hangs from the big branch: a swing, a tyre, a lantern, or a table for the birds. */
export function swingFor({ season, colours, k, white, night }, hang) {
  const { key } = season;
  const z = (n) => Math.round(n * k);
  const base = {
    x: hang[0],
    y: hang[1],
    ropes: [0],
    long: z(38),
    mid: 0,
    grip: 1,
    color: night ? "#6d6a72" : "#8a6a44",
  };
  if (key === "snow") return { ...base, long: z(13), grip: 2, bird: true };
  if (key === "mist") {
    const s = sheet(11, 14);
    limb(
      s,
      [
        [5, 0, 0.5],
        [5, 2, 0.5],
      ],
      () => M.coal + 2,
    );
    print(s, ["  kkk  ", " kkkkk ", " kgggk ", "kggggGk", "kggggGk", " kgGGk ", " kkkkk ", "  kkk  "], 2, 3, {
      k: M.coal + 2,
      g: night ? M.lamp + 1 : M.yellow + 1,
      G: night ? M.lamp + 3 : M.yellow + 2,
    });
    return { ...base, long: z(19), picture: print2canvas(outline(s), colours), lamp: true };
  }
  if (key === "wheat") {
    const s = sheet(16, 18);
    oval(s, 7, 9, 6.4, 7.2, (x, y, a, b) => {
      const d = Math.hypot(a, b);
      return d < 0.52 ? 0 : M.coal + (a + b < -0.4 ? 1 : a + b < 0.5 ? 2 : 3) - (d > 0.7 && d < 0.8 ? 1 : 0);
    });
    return { ...base, long: z(27), grip: 3, picture: print2canvas(outline(s), colours) };
  }
  const s = sheet(14, 5);
  rect(s, 1, 1, 12, 2, (x, y) => M.wood + (y === 1 ? 0 : 2) + (x > 9 ? 1 : 0));
  if (white) rect(s, 1, 0, 12, 1, M.snow);
  return { ...base, ropes: [-5, 4], picture: print2canvas(outline(s), colours) };
}
