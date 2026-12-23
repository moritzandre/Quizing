/* ====================================================================
   MUSIC BOX ENGINE — a wind-up music box plays the song
   --------------------------------------------------------------------
   Framework-free; scene/SongCanvas.jsx puts it on the page. The key turns,
   the pins of the cylinder pluck the comb, four friends skate around the
   tree on the lid of the chest, and in the picture behind them the northern
   lights are as high as the music is loud. With every note one of the
   skaters jumps and a note flies out. When the music stops, they glide on
   for a moment; when it runs backwards, so do they.
   ==================================================================== */

import { BANDS } from "../../lib/spectrum.js";
import { bayer } from "../pixelArt.js";
import { FESTIVE } from "../pixelSprites.js";
import { noteSprites } from "../scene/music.js";
import { createParticles } from "../scene/particles.js";
import {
  TAU,
  between,
  box,
  clamp,
  makeCanvas,
  oneOf,
  pack,
  paintPixels,
  pick,
  ramp,
  rasterise,
  rgb,
  seeded,
  stamp,
} from "../scene/pixelTools.js";
import { ORNAMENTS } from "./art.js";
import { paintCloud } from "./giftArt.js";
import { LINE, outlined } from "./giftThemes.js";
import { NIGHT, gableHouse, pine } from "./sceneryPainter.js";

const H = 104;
const SET = 140; // the width of everything that is painted beforehand
const MID = SET / 2;

const LID = { left: MID - 45, top: 4, w: 90, bottom: 58, r: 24 };
const EDGE = 6; // how thick its frame is
const ICE = { y: 60, rx: 40, ry: 7.5 };
const CHEST = { top: 67, bottom: 95, half: 50 };
const PANE = { x: MID - 24, y: 74, w: 48, h: 12 }; // the window with the works behind it
const TREE = { foot: 60, h: 33 };

const GOLD = ["#fff3b5", "#ffd15a", "#d9952a", "#8f5a17"];
const DARK = "#3d0b1a";
const BULBS = ["#ff6b6b", "#ffd84d", "#6cc8ff", "#ff9be0"];

/* ---- the skaters, all of them on their way to the right ---- */

const COLORS = { ...FESTIVE, N: "#27407c", P: "#f472b6", p: "#be3c86", H: "#7a4a22" };
// One row per line, so the drawings stay drawings:
// prettier-ignore
const SKATERS = [
  [
    "   RRRR  ",
    " RRRRRRR ",
    "WWRRRRRR ",
    "W WWWWWW ",
    "  WSSKSO ",
    "  WWSSS  ",
    "  WWWWW  ",
    " RRWWWRR ",
    " RRRRRRSS",
    " KKKYKK  ",
    " RRRRRR  ",
    "  RR RR  ",
    " MMM MMM ",
  ],
  [
    "  KKKKK  ",
    " KKKKKKK ",
    " KKWWWKW ",
    " KKWWWWOO",
    " RRRRRRR ",
    " RRKWWWW ",
    " RKKWWWW ",
    "KKKKWWWWK",
    "KK KWWWW ",
    "  KKWWW  ",
    "  KKWWW  ",
    "  OO OO  ",
    " MMM MMM ",
  ],
  [
    "  WW     ",
    " CCCCC   ",
    " CCCCCC  ",
    " WWWWWWW ",
    " HHSSSS  ",
    " HHSSKS  ",
    " H SSSS  ",
    "  PPPPP  ",
    "  PPPPPSS",
    "  PPPPP  ",
    " PPPPPPP ",
    "  NN NN  ",
    " MMM MMM ",
  ],
  [
    "  bbbbb  ",
    " bbbbbbb ",
    " bbKbbKb ",
    " bbbbbbb ",
    " bbWWWWb ",
    "  bbbbb  ",
    "bbbbbbbbb",
    "bbbbRbbbb",
    "  bbbbb  ",
    "  bbGbb  ",
    "  bbbbb  ",
    "  bb bb  ",
    " MMM MMM ",
  ],
];

// prettier-ignore
const KEY = [
  "  YYYYY  ",
  " YWYYYYY ",
  "YWYy  YYy",
  "YYy    Yy",
  "YYy    Yy",
  "YYYy  YYy",
  " YYYYYYy ",
  "  YYYyy  ",
  "  YYYyy  ",
  "  YYYyy  ",
  " YWYYYYy ",
  "YWYy  YYy",
  "YYy    Yy",
  "YYy    Yy",
  "YYYy  YYy",
  " YYYYYYy ",
  "  YYyyy  ",
];

/* ---- what stands still ---- */

/** How deep inside the lid a spot lies; below 0 it is outside. */
function inLid(x, y) {
  const side = Math.min(x - LID.left, LID.left + LID.w - x);
  const up = y - LID.top;
  if (y > LID.bottom) return -1;
  return side < LID.r && up < LID.r ? LID.r - Math.hypot(LID.r - side, LID.r - up) : Math.min(side, up);
}

/** The lid stands open: a frame of red lacquer and gold, and the night in it. */
function paintLid() {
  const lid = makeCanvas(SET, H);
  const ctx = lid.getContext("2d");
  const sky = ramp(["#070d2b", "#0e1c4a", "#1b3672", "#38639f", "#5b8cc4"], 13);
  const red = ramp(["#ff8a80", "#dd3644", "#b01f38", "#7a142d"], 10);
  const gold = GOLD.map((hex) => pack(...rgb(hex)));
  const line = pack(...rgb(DARK));
  paintPixels(ctx, SET, H, (x, y) => {
    const d = inLid(x + 0.5, y + 0.5);
    if (d < 0) return 0;
    if (d < 1) return line;
    const shade = (x - LID.left) / LID.w + (y - LID.top) / 120;
    if (d < 4) return pick(red, clamp(shade * 0.8 + (d > 3 ? 0.2 : 0), 0, 1), x, y);
    if (d < 5) return gold[shade < 0.45 ? 0 : shade < 0.8 ? 1 : 2];
    if (d < EDGE) return gold[3];
    return pick(sky, (y - 8) / 42, x, y);
  });
  const rnd = seeded(9);
  for (let i = 0; i < 46; i++) {
    const x = Math.floor(LID.left + rnd() * LID.w);
    const y = Math.floor(LID.top + rnd() * 40);
    if (inLid(x, y) > EDGE + 1) box(ctx, x, y, 1, 1, i % 4 ? "#8fb0e6" : "#ffffff");
  }
  // it has snowed on it
  for (let x = LID.left - 1; x <= LID.left + LID.w; x++) {
    let top = LID.top;
    while (top < 34 && inLid(x + 0.5, top + 0.5) < 0) top++;
    if (top > 15) continue;
    const thick = 2.2 + Math.sin(x * 0.55) * 0.9 + Math.sin(x * 0.23 + 1) * 0.8;
    box(ctx, x, top - 2, 1, Math.max(2, thick + 2), "#ffffff");
    box(ctx, x, top - 2 + Math.max(2, Math.round(thick + 2)), 1, 1, "#bcd3f0");
  }
  return lid;
}

/** The hills and the village at the bottom of that picture, in front of the northern lights. */
function paintLand() {
  const land = makeCanvas(SET, H);
  const ctx = land.getContext("2d");
  const rnd = seeded(5);
  for (let x = LID.left; x < LID.left + LID.w; x++) {
    const far = Math.round(43 + 2.4 * Math.sin(x * 0.085 + 0.2));
    const near = Math.round(47 + 1.6 * Math.sin(x * 0.13 + 3));
    box(ctx, x, far, 1, 20, "#5d84bf");
    box(ctx, x, far, 1, 1, "#a5c3ec");
    box(ctx, x, near, 1, 20, "#b7cff0");
    box(ctx, x, near, 1, 1, "#f4f9ff");
  }
  const village = { P: NIGHT, windows: [], chimneys: [], lights: [] };
  pine(ctx, LID.left + 10, 50, 13, NIGHT.pine, NIGHT.snow);
  pine(ctx, LID.left + LID.w - 10, 51, 15, NIGHT.pine, NIGHT.snow);
  gableHouse(ctx, village, LID.left + 14, 51, 13, 7, NIGHT.walls[0], rnd);
  gableHouse(ctx, village, LID.left + LID.w - 29, 51, 15, 7, NIGHT.walls[2], rnd);
  for (const w of village.windows) box(ctx, w.x, w.y, w.w, w.h, NIGHT.lit);
  for (const l of village.lights) box(ctx, l.x, l.y, 1, 1, l.on);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < SET; x++) if (inLid(x + 0.5, y + 0.5) < EDGE) ctx.clearRect(x, y, 1, 1);
  return land;
}

/** The chest itself, with the ice on top and the window in its front. */
function paintChest() {
  const chest = makeCanvas(SET, H);
  const ctx = chest.getContext("2d");
  const red = ramp(["#ff7f78", "#e23b46", "#c1263c", "#951a32", "#6a1028"], 12);
  const ice = ramp(["#ffffff", "#e4f6ff", "#bfe5fa", "#93cbee", "#6fb0de"], 11);
  const level = (y, half, color) => box(ctx, MID - half, y, half * 2, 1, color);
  // its upper side, seen from slightly above
  for (let y = 52; y < CHEST.top; y++)
    level(y, 45 + Math.round(((y - 52) / (CHEST.top - 52)) * 5), y < 53 ? DARK : y < 55 ? "#8d1830" : "#c02a40");
  const onIce = (x, y) => ((x + 0.5 - MID) / ICE.rx) ** 2 + ((y + 0.5 - ICE.y) / ICE.ry) ** 2 < 1;
  paintPixels(ctx, SET, H, (x, y) => {
    if (!onIce(x, y)) return 0;
    if (!onIce(x - 1, y) || !onIce(x + 1, y) || !onIce(x, y - 1) || !onIce(x, y + 1))
      return pack(...rgb(GOLD[y < ICE.y ? 1 : 0]));
    const shine = (x + y * 3) % 29 < 4 ? -0.3 : 0;
    return pick(ice, clamp(0.5 - (y - ICE.y) / 22 + ((x - MID) / ICE.rx) * 0.16 + shine, 0, 1), x, y);
  });
  // the front: gold at the top and the bottom, red lacquer in between
  const { top, bottom, half } = CHEST;
  level(top, half + 1, GOLD[0]);
  level(top + 1, half + 1, GOLD[1]);
  level(top + 2, half + 1, GOLD[3]);
  for (let y = top + 3; y < bottom - 4; y++)
    for (let x = MID - half; x < MID + half; x++) {
      const f =
        0.2 + ((x - MID + half) / (half * 2)) * 0.5 + ((y - top) / (bottom - top)) * 0.25 + (y < top + 5 ? 0.25 : 0);
      box(
        ctx,
        x,
        y,
        1,
        1,
        `#${(pick(red, f, x, y) & 0xffffff)
          .toString(16)
          .padStart(6, "0")
          .replace(/(..)(..)(..)/, "$3$2$1")}`,
      );
    }
  level(bottom - 4, half + 1, GOLD[0]);
  level(bottom - 3, half + 2, GOLD[1]);
  level(bottom - 2, half + 2, GOLD[2]);
  level(bottom - 1, half + 2, GOLD[3]);
  for (const side of [-1, 1]) {
    const x = side < 0 ? MID - half : MID + half - 4;
    box(ctx, x, top + 3, 4, bottom - top - 7, GOLD[1]);
    box(ctx, x, top + 3, 1, bottom - top - 7, GOLD[0]);
    box(ctx, x + 3, top + 3, 1, bottom - top - 7, GOLD[3]);
    // an inlaid snowflake, with its shadow
    const flake = ORNAMENTS.flake;
    stamp(ctx, flake, MID + side * 36 - 4, 77, { W: "#7a1026", C: "#7a1026" });
    stamp(ctx, flake, MID + side * 36 - 4, 76, { W: GOLD[1], C: GOLD[0] });
  }
  const { x, y, w, h } = PANE;
  box(ctx, x - 3, y - 3, w + 6, h + 6, DARK);
  box(ctx, x - 2, y - 2, w + 4, h + 4, GOLD[1]);
  box(ctx, x - 2, y - 2, w + 4, 1, GOLD[0]);
  box(ctx, x - 2, y + h + 1, w + 4, 1, GOLD[3]);
  box(ctx, x - 1, y - 1, w + 2, h + 2, "#23080f");
  // the ends of a pair of screws, and where the key goes in
  box(ctx, MID + half, 78, 3, 5, GOLD[2]);
  box(ctx, MID + half, 78, 3, 1, GOLD[0]);
  return chest;
}

/** Curtains of light, one column per pixel; the lower edge is the brightest. */
const AURORA = { x: LID.left + EDGE, w: LID.w - EDGE * 2, h: 34 };
function paintAurora() {
  const lights = makeCanvas(AURORA.w, AURORA.h);
  const tones = [["#5dffa8", "#4fe8d8"], ["#4fe8d8", "#5db8ff"], ["#5db8ff", "#b07cff"], ["#b07cff", "#ff7ad9"]].map((p) => p.map(rgb)); // prettier-ignore
  paintPixels(lights.getContext("2d"), AURORA.w, AURORA.h, (x, y) => {
    const up = 1 - y / (AURORA.h - 1);
    const f = (x / AURORA.w) * tones.length;
    const [a, b] = tones[Math.min(tones.length - 1, Math.floor(f))];
    const pink = [255, 120, 220];
    const c = a.map((v, k) => (v + (b[k] - v) * (f % 1)) * (1 - up * 0.45) + pink[k] * up * 0.45);
    const solid = Math.floor((1 - up) ** 0.6 * 7 + bayer(x, y)) / 7;
    return solid <= 0 ? 0 : pack(...c.map(Math.round), Math.round(Math.min(1, solid) * 250));
  });
  return lights;
}

/** The cylinder's brass, before the pins go on. */
function paintBarrel() {
  const barrel = makeCanvas(PANE.w, PANE.h);
  const brass = ramp(["#5a350e", "#a86a1c", "#f2b84a", "#fff0b8", "#ffd978", "#c07f25", "#6b4413", "#4a2a0c"], 14);
  paintPixels(barrel.getContext("2d"), PANE.w, PANE.h, (x, y) => pick(brass, (y + 0.5) / PANE.h, x, y));
  return barrel;
}

// Yellow light looks dirty on a blue sky, so by day it is almost white.
const GLOW = { day: "#fffbe6", night: "#ffc85c" };
/** Light behind the box, in fat dithered steps. */
function paintGlow(time) {
  const glow = makeCanvas(SET + 40, H);
  const c = rgb(GLOW[time]);
  const mid = SET / 2 + 20;
  paintPixels(glow.getContext("2d"), SET + 40, H, (x, y) => {
    const near = 1 - Math.hypot((x - mid) / (SET / 2 + 18), (y - 48) / 56);
    const step = Math.floor(clamp(near, 0, 1) * 6 + bayer(x, y) * 0.96);
    return step < 1 ? 0 : pack(...c, Math.min(5, step) * (time === "day" ? 34 : 26));
  });
  return glow;
}

const PUFFS = [[-62, 3, 5], [-54, 0, 8], [-42, 0, 9], [-28, 1, 9], [-14, 0, 9], [0, 1, 9], [14, 0, 9], [28, 1, 9], [42, 0, 9], [54, 0, 8], [62, 3, 5]]; // prettier-ignore
const PUFFS_IN_FRONT = [[-55, 4, 6], [-46, 5, 5], [-36, 6, 4], [-20, 6, 4], [-11, 6, 5], [12, 6, 4], [30, 6, 5], [40, 5, 5], [49, 4, 6], [57, 4, 5]]; // prettier-ignore
const cloud = (puffs, time) =>
  paintCloud(
    SET,
    H,
    puffs.map(([x, y, r]) => [MID + x, CHEST.bottom + y, r]),
    time,
  );

let things = null;
/** Everything that looks the same in every music box, painted once. */
const paintThings = () =>
  (things ??= {
    lid: paintLid(),
    land: paintLand(),
    chest: paintChest(),
    aurora: paintAurora(),
    barrel: paintBarrel(),
    tree: (() => {
      const tree = makeCanvas(40, TREE.h + 3);
      pine(tree.getContext("2d"), 20, TREE.h + 1, TREE.h, ["#0c4530", "#177547", "#3fb36a"], ["#ffffff", "#cfe0f6"]);
      return outlined(tree, "#07281d");
    })(),
    star: outlined(rasterise(ORNAMENTS.star, FESTIVE), "#7a4a10"),
    key: outlined(rasterise(KEY, { Y: GOLD[1], W: GOLD[0], y: GOLD[2] }), "#5c3610"),
    skaters: SKATERS.map((rows) => outlined(rasterise(rows, COLORS))),
    notes: noteSprites(["#ff6b6b", "#ffd84d", "#5fe08f", "#7cc8ff", "#ffffff"], LINE),
  });
const settings = {};
const settingFor = (time) =>
  (settings[time] ??= { glow: paintGlow(time), back: cloud(PUFFS, time), front: cloud(PUFFS_IN_FRONT, time) });

/* ---- what moves ---- */

/** Bulbs on the tree: x and y from its foot, along the edges of its branches. */
const LAMPS = Array.from({ length: 6 }, (_, row) => {
  const down = 0.26 + row * 0.125; // 0 = the top of the tree
  const half = TREE.h * 0.36 * (down * 0.68 + 0.14);
  return [-0.85, 0, 0.85].map((side, i) => [
    Math.round(side * half + (row % 2 ? half * 0.4 * (i - 1 ? 1 : 0) * -side : 0)),
    Math.round(-TREE.h * (1 - down)),
  ]);
}).flat();

/** Pins on the cylinder: which track, and where around it. */
const PINS = (() => {
  const rnd = seeded(21);
  return Array.from({ length: 84 }, (_, i) => ({ track: i % BANDS, a: rnd() * TAU }));
})();

/** @type {import("../scene/SongCanvas.jsx").default} what a `stage` is, see there */
export const MUSIC_BOX = {
  H,
  MIN: SET - 8,
  build(W) {
    const art = paintThings();
    const left = Math.round(W / 2 - MID); // everything painted beforehand starts here
    const sparks = createParticles(["#ffd84d", "#ff6b6b", "#7df0a8", "#7cc8ff", "#ffffff"]);
    const jumps = SKATERS.map(() => 9); // seconds since each one jumped
    let bursts = 0;

    const flyNote = (m) => {
      const picture = oneOf(oneOf(art.notes));
      const side = (m.band + between(-1, 1) - (BANDS - 1) / 2) / (BANDS / 2); // −1 … 1
      sparks.add({
        x: W / 2 + side * 34,
        y: between(38, 50),
        vx: side * between(12, 34),
        vy: -between(20, 36),
        drag: 0.55,
        life: between(1.7, 2.5),
        draw(ctx, x, y) {
          const size = clamp(this.age * 6, 0.3, 1) * clamp((this.life - this.age) * 3, 0, 1);
          const w = picture.width * size;
          const h = picture.height * size;
          ctx.drawImage(picture, x - w / 2 + Math.sin(this.age * 5 + this.life * 9) * 2, y - h / 2, w, h);
        },
      });
    };

    const drawLights = (ctx, t, m) => {
      for (let i = 0; i < AURORA.w; i++) {
        const f = (i / (AURORA.w - 1)) * (BANDS - 1);
        const b = Math.min(BANDS - 2, Math.floor(f));
        const level = m.levels[b] + (m.levels[b + 1] - m.levels[b]) * (f - b);
        const tall = 8 + 4 * Math.sin(i * 0.21 + t * 0.9) + 2 * Math.sin(i * 0.63 - t * 1.7) + level * 34;
        const bottom = 45 + Math.sin(i * 0.16 + t * 0.6) * 1.6;
        let top = Math.max(LID.top + EDGE, Math.round(bottom - tall));
        const x = AURORA.x + i;
        while (top < 40 && inLid(x + 0.5, top + 0.5) < EDGE) top++;
        ctx.globalAlpha = clamp(0.4 + level * 0.8, 0, 1);
        ctx.drawImage(art.aurora, i, 0, 1, AURORA.h, left + x, top, 1, Math.max(1, bottom - top));
      }
      ctx.globalAlpha = 1;
    };

    /** The works: pins come over the top, go down and pluck the comb. */
    const drawWorks = (ctx, m) => {
      const x = left + PANE.x;
      ctx.drawImage(art.barrel, x, PANE.y);
      for (const { track, a } of PINS) {
        const at = a + m.turn * 1.5;
        const near = Math.cos(at);
        if (near < 0.1) continue;
        const y = PANE.y + PANE.h / 2 - 1 + Math.sin(at) * (PANE.h / 2 - 1);
        ctx.fillStyle = near > 0.55 ? "#fffbe0" : "#c98a2c";
        ctx.fillRect(x + track * 4 + 1, y, 2, 1);
        ctx.fillStyle = "rgb(60 30 8 / 0.55)";
        ctx.fillRect(x + track * 4 + 1, y + 1, 2, 1);
      }
      for (let b = 0; b < BANDS; b++) {
        const plucked = m.levels[b] > 0.55;
        const y = PANE.y + PANE.h - 4 - (plucked ? 1 : 0);
        box(ctx, x + b * 4, y, 3, 5, plucked ? "#ffffff" : "#b9c6d8");
        box(ctx, x + b * 4 + 2, y, 1, 5, plucked ? "#ffe9a3" : "#70829c");
      }
    };

    const drawKey = (ctx, m) => {
      const c = Math.cos(m.turn * 2.6 + 0.35);
      const h = Math.max(3, Math.abs(c) * art.key.height);
      ctx.drawImage(art.key, left + MID + CHEST.half + 2, 80.5 - h / 2, art.key.width, h);
    };

    const drawTree = (ctx, t, m) => {
      const foot = TREE.foot;
      const x = left + MID;
      ctx.fillStyle = "rgb(60 110 160 / 0.35)";
      ctx.fillRect(x - 9, foot - 1, 19, 2);
      ctx.drawImage(art.tree, x - 21, foot - TREE.h - 2);
      LAMPS.forEach(([dx, dy], i) => {
        const on = m.speed || m.cheer >= 0 ? m.levels[(i * 5) % BANDS] > 0.42 : Math.sin(t * 1.6 + i * 2.1) > 0.2;
        const lit = on || (m.cheer >= 0 && Math.sin(t * 14 + i * 2) > 0);
        const color = BULBS[i % BULBS.length];
        if (lit) {
          ctx.globalAlpha = 0.45;
          box(ctx, x + dx - 1, foot + dy, 3, 1, color);
          box(ctx, x + dx, foot + dy - 1, 1, 3, color);
          ctx.globalAlpha = 1;
        }
        box(ctx, x + dx, foot + dy, 1, 1, lit ? "#ffffff" : color);
      });
      const top = foot - TREE.h - 3;
      const shine = Math.max(m.beat, m.cheer >= 0 ? 0.75 + 0.25 * Math.sin(t * 9) : 0, 0.25 + 0.15 * Math.sin(t * 2));
      const ray = 5 + shine * 5;
      ctx.globalAlpha = shine * 0.85;
      ctx.fillStyle = "#fff3b5";
      ctx.fillRect(x + 0.5 - ray, top, ray * 2, 1);
      ctx.fillRect(x, top + 0.5 - ray, 1, ray * 2);
      ctx.globalAlpha = 1;
      ctx.drawImage(art.star, x - 5, top - 5);
    };

    const drawSkater = (ctx, t, m, i, a) => {
      const depth = Math.sin(a);
      const x = left + MID + Math.cos(a) * (ICE.rx - 9);
      const y = ICE.y + 1 + depth * (ICE.ry - 2.6);
      const f = jumps[i] / 0.42;
      const party = m.cheer >= 0 && m.cheer < 6;
      const lift = party ? Math.abs(Math.sin(t * 6 + i * 1.6)) * 6 : f < 1 ? Math.sin(f * Math.PI) * 5 : 0;
      // to the right in front, to the left behind the tree; in between they turn around
      const facing = clamp(depth * 9, -1, 1) * (m.speed < -0.05 ? -1 : 1);
      const turned = party ? Math.cos(t * 11 + i) : facing;
      const wide = Math.max(0.34, Math.abs(turned)) * (turned < 0 ? -1 : 1);
      const picture = art.skaters[i];
      ctx.fillStyle = "rgb(50 100 150 / 0.35)";
      ctx.fillRect(x - 4 + lift * 0.3, y - 0.5, 8 - lift * 0.6, 1.5);
      ctx.save();
      ctx.translate(x, y - lift + Math.sin(m.turn * 5 + i * 2) * 0.5 * Math.abs(m.speed));
      ctx.rotate(0.09 * m.speed * Math.sign(facing || 1));
      ctx.scale(wide, 1);
      ctx.drawImage(picture, -picture.width / 2, 1 - picture.height);
      ctx.restore();
    };

    return (ctx, t, dt, m) => {
      const look = settingFor(document.documentElement.classList.contains("dark") ? "night" : "day");
      if (m.note) {
        jumps[m.count % jumps.length] = 0;
        flyNote(m);
      }
      if (m.cheer < 0) bursts = 0;
      else if (bursts < 6 && m.cheer >= bursts * 0.32) {
        const side = bursts % 2 ? 1 : -1;
        sparks.burst(W / 2 + side * between(40, Math.min(78, W / 2 - 8)), between(18, 40), 130);
        for (let i = 0; i < 3; i++) flyNote({ band: Math.floor(between(0, BANDS)) });
        bursts += 1;
      }
      jumps.forEach((_, i) => (jumps[i] += dt));
      sparks.step(dt, { H, u: 130 });

      ctx.globalAlpha = clamp(0.35 + m.loud * 0.4 + m.beat * 0.25 + (m.cheer >= 0 ? 0.3 : 0), 0, 1);
      ctx.drawImage(look.glow, left - 20, 0);
      ctx.globalAlpha = 1;
      ctx.drawImage(look.back, left, 0);
      ctx.drawImage(art.lid, left, 0);
      drawLights(ctx, t, m);
      ctx.drawImage(art.land, left, 0);
      drawKey(ctx, m);
      ctx.drawImage(art.chest, left, 0);
      drawWorks(ctx, m);
      const places = SKATERS.map((_, i) => (i / SKATERS.length) * TAU + 0.6 - m.turn * 0.85);
      const behind = (a) => Math.sin(a) < 0;
      places.forEach((a, i) => behind(a) && drawSkater(ctx, t, m, i, a));
      drawTree(ctx, t, m);
      places
        .map((a, i) => [a, i])
        .filter(([a]) => !behind(a))
        .sort(([a], [b]) => Math.sin(a) - Math.sin(b))
        .forEach(([a, i]) => drawSkater(ctx, t, m, i, a));
      ctx.drawImage(look.front, left, 0);
      sparks.draw(ctx, (v) => v);
    };
  },
};
