/* ====================================================================
   RIDE LIFE — everything along the road that moves
   --------------------------------------------------------------------
   Framework-free. Smoke, a flag, the clock and the signal at the station,
   lambs, bees, a kite, crows that fly up when the wagon comes, sails that
   turn, and what the wind carries through every season. Nothing is painted
   in a frame, only copied; and wherever it is seen while the wagon drives, it
   depends on nothing but the time, so all screens show the same.

   Everything here is drawn in places of the world: whoever calls it has moved
   the canvas already (ridePainter.js).
   ==================================================================== */

import { bayer } from "../pixelArt.js";
import { dice } from "../scene/journey.js";
import { TAU, clamp, pack, smooth } from "../scene/pixelTools.js";
import { animal } from "./animals.js";
import { canvasOf, createSheet, each, grid, ink, inks, oval, trace } from "./rideBrush.js";
import { paintSails } from "./rideHills.js";
import { LOOK_NAMES, PAINTS } from "./rideLooks.js";
import { TIMES } from "./rideRoad.js";
import { drawHands, paintArm, paintFlag, paintVane } from "./rideStation.js";

const INK = ink("#2b180e");

/* ---- pictures ---- */

/** A lamb: standing, looking at us, and in mid-air. */
const LAMB = [
  [
    "............ee....",
    "............ekkk..",
    "...ww.WWw..kkkkkk.",
    "..WWWWWWWWWkkkokk.",
    "tWWWWWWWWWWkkkkkp.",
    "tWWWWWWWWWWgkkkk..",
    ".wWWWWWWWWwwgg....",
    ".gwwWWWwwwwwg.....",
    "..ggwwwwggggg.....",
    "...kk.kk..kk.kk...",
    "...k...k..k...k...",
    "...k...k..k...k...",
  ],
  [
    "..........e....e..",
    "..........eekkee..",
    "...ww.WWw..kkkk...",
    "..WWWWWWWWkokkok..",
    "tWWWWWWWWWkkkkkk..",
    "tWWWWWWWWWgkppk...",
    ".wWWWWWWWWwwkk....",
    ".gwwWWWwwwwwg.....",
    "..ggwwwwggggg.....",
    "...kk.kk..kk.kk...",
    "...k...k..k...k...",
    "...k...k..k...k...",
  ],
  [
    ".............ee...",
    "......WWw....ekkk.",
    "t..WWWWWWWW.kkkkkk",
    "tWWWWWWWWWWWkkkokk",
    ".WWWWWWWWWWWkkkkkp",
    ".wWWWWWWWWWwgkkkk.",
    "..gwwWWWwwwwgg....",
    "...ggwwwwgggg.....",
    "..kk.kk...kk.kk...",
    ".kk.kk.....kk.kk..",
    "..................",
    "..................",
  ],
];
const LAMB_COLORS = {
  W: "#ffffff",
  w: "#f0e9e6",
  g: "#cbbfc4",
  k: "#594650",
  e: "#75606a",
  o: "#ffffff",
  p: "#f0a0aa",
  t: "#e6dcdc",
};
/** A cow on the ice, its legs in all directions: from the side, from the front, and from behind. */
const COW = [
  [
    "................h..h..",
    "................hwwh..",
    "...............bwwwwb.",
    "...bbbwwwwwbbbwwwkwwp.",
    "..wbbbbwwwbbbbbwwwwpp.",
    ".twbbbwwwwwbbbwwwwpnp.",
    "t.wwwwwwwwwwwwww.ppp..",
    "t.wwwwwwwwwwwwg.......",
    "..gwwwwwwwwwwwgw......",
    "..gww.gppg...gww......",
    ".gww..........gww.....",
    "gww............gww....",
    "kk..............kk....",
  ],
  [
    ".....h......h.....",
    ".....hwwwwwwh.....",
    "....bbwwwwwwbb....",
    ".....wkwwwwkb.....",
    ".....wwwwwwbb.....",
    ".....wppppppw.....",
    "....bpnppppnpb....",
    "...bbwppppppwbb...",
    "...bbwwwwwwwwbb...",
    "...gwwwwwwwwwwg...",
    ".gww.gwwwwwwg.wwg.",
    "gww............wwg",
    "kk..............kk",
  ],
  [
    ".....h......h.....",
    ".....hwwwwwwh.....",
    "....bbwwwbbwbb....",
    ".....wwwbbbww.....",
    "....wwwwwbwwww....",
    "...bbwwwttwwwwb...",
    "...bbbwwttwwwbb...",
    "...bbwwwttwwwwb...",
    "...gwwwwttwwwwg...",
    "...gwwwppppwwwg...",
    ".gww.gwppppwg.wwg.",
    "gww............wwg",
    "kk..............kk",
  ],
];
const COW_COLORS = {
  w: "#fffdf8",
  g: "#cfc6d2",
  b: "#574a52",
  p: "#f9b9ae",
  n: "#a8565e",
  k: "#3a2c30",
  h: "#e9cf95",
  t: "#b9a9a4",
};
/** Sparrows: sitting, looking around, and two pictures of their flight. */
const SPARROW = [
  ["..bb..", ".bbkbo", "dbbww.", ".dbw..", "..k..."],
  [".bb...", "obkbb.", ".wwbbd", "..wbd.", "...k.."],
  ["d..d..", ".dbbbo", "..bbw.", "......", "......"],
  ["......", ".bbbbo", "..bbw.", ".d.d..", "......"],
];
const SPARROW_COLORS = { b: "#a8744a", d: "#6d4630", k: "#2b180e", w: "#f1e2c8", o: "#e8a03c" };

/** Wild geese high up and far away, their wings up, level and down. */
const GOOSE = [
  ["d...d", ".dbd.", "..b.."],
  [".....", "ddbdd", "..b.."],
  ["..b..", ".dbd.", "d...d"],
];

const KITES = [
  { a: "#ff5d4a", b: "#ffd84a", c: "#e2433a", d: "#f2b52e" },
  { a: "#58b8f0", b: "#fff6e2", c: "#3a86cc", d: "#e2d3b4" },
];
const KITE = [
  ".....ab.....",
  "....aabb....",
  "...aaabbb...",
  "..aaaabbbb..",
  ".aaaaabbbbb.",
  "aaaaaabbbbbb",
  ".dddddccccc.",
  "..ddddcccc..",
  "...dddccc...",
  "...dddccc...",
  "....ddcc....",
  "....ddcc....",
  ".....dc.....",
  ".....dc.....",
];

const FLAME = [
  ["...a...", "..aa...", "..aba..", ".aabaa.", ".abbba.", ".abcba.", ".abcba.", "..bcb..", "..bbb.."],
  ["...a...", "...aa..", "..aba..", "..abaa.", ".aabba.", ".abbca.", ".abcba.", "..bcb..", "..bbb.."],
  [".......", "..a.a..", "..aaa..", ".aaba..", ".abbaa.", ".acbba.", ".abcba.", "..bcb..", "..bbb.."],
];

/** Leaves on their way down, in four positions. */
const LEAF = [
  ["..l..", ".lm..", "lmmd.", ".mdd.", "..d.."],
  ["......", ".lll..", "lmmmmd", "..dd.."],
  ["l..", "lm.", "mmd", ".md", "..d"],
  ["....", "llm.", ".mmd", "...."],
];
const LEAF_COLORS = [
  { l: "#ffe88a", m: "#f7b53c", d: "#c77a26" },
  { l: "#ffb27a", m: "#ea6a35", d: "#a83f2a" },
  { l: "#ff8a6a", m: "#cf3f38", d: "#8a2734" },
];

/* ---- the painter ---- */

/**
 * @param {{W: number, H: number, night: boolean}} home
 * @param {object} land From `layAlong`.
 * @param {object} middle From `layMiddle`.
 */
export function createLife({ W, H, night }, land, middle) {
  const { road, station, spring, summer, autumn, winter } = land;
  const { base, at, upright } = road;

  const finish = (s, season, line) => {
    if (line) trace(s, line);
    const { dark } = PAINTS[season];
    if (night) for (let i = 0; i < s.px.length; i++) if (s.px[i]) s.px[i] = dark(s.px[i], 1);
    return canvasOf(s);
  };
  const picture = (rows, colors, season, line, flip = false) => {
    const s = createSheet(Math.max(...rows.map((row) => row.length)) + 2, rows.length + 2);
    grid(s, rows, 1, 1, colors, flip);
    return finish(s, season, line);
  };

  const art = {};
  const makers = {
    arm: () => paintArm(night ? PAINTS.early.dark : null),
    vane: () => paintVane(night ? PAINTS.early.dark : null),
    flag: () => paintFlag(night ? PAINTS.early.dark : null),
    sails: () => paintSails(night, PAINTS.summer.dark),
    lambs: () =>
      LAMB.flatMap((rows) => [false, true].map((flip) => picture(rows, LAMB_COLORS, "spring", ink("#7d6f7a"), flip))),
    sparrows: () => SPARROW.map((rows) => picture(rows, SPARROW_COLORS, "early", INK)),
    geese: () =>
      GOOSE.map((rows) => {
        const s = createSheet(5, 3);
        grid(s, rows, 0, 0, night ? { d: "#9cc7c2", b: "#c9e2d8" } : { d: "#5d7389", b: "#465a70" });
        return canvasOf(s);
      }),
    /** Once around: looking to the right, at us, to the left, and away. */
    cow: () =>
      [
        [0, false],
        [1, false],
        [0, true],
        [2, false],
      ].map(([n, flip]) => picture(COW[n], COW_COLORS, "winter", ink("#53465a"), flip)),
    kites: () => KITES.map((colors) => picture(KITE, colors, "autumn", ink("#7a3a24"))),
    leaves: () => LEAF_COLORS.flatMap((colors) => LEAF.map((rows) => picture(rows, colors, "autumn", null))),
    /** Balls of smoke, from the first one out of a chimney to the last. */
    smoke: () =>
      [2.4, 3.4, 4.4, 5.4, 6.4].map((r) => {
        const s = createSheet(15, 15, -7, -7);
        const tones = inks(night ? ["#8fa3ad", "#6d8390", "#526874"] : ["#ffffff", "#f1f0ee", "#d4d6da"]);
        oval(s, 0, 0, r, r * 0.92, (x, y, dx, dy) => tones[clamp(Math.floor((0.5 + dx * 0.4 + dy * 0.5) * 3), 0, 2)]);
        return canvasOf(s);
      }),
    /** What hangs in the air around a lantern at night. */
    halo: () => {
      const s = createSheet(37, 37, -18, -18);
      each(s, -18, -18, 37, 37, (x, y) => {
        const f = 1 - Math.hypot(x, y) / 18;
        const level = Math.floor(clamp(f, 0, 1) ** 1.5 * 4 + bayer(x + 100, y + 100));
        return level > 0 ? pack(255, 206, 112, level * 17) : 0;
      });
      return canvasOf(s);
    },
  };
  if (night)
    /** A torch's flame, how it flickers. */
    makers.flames = () =>
      FLAME.map((rows) => {
        const s = createSheet(7, 9);
        grid(s, rows, 0, 0, { a: "#ff8a35", b: "#ffcb56", c: "#fff6cf" });
        return canvasOf(s);
      });
  const get = (name) => (art[name] ??= makers[name]());

  const put = (ctx, canvas, x, foot, snap = Math.round) =>
    ctx.drawImage(canvas, snap(x - canvas.width / 2), snap(foot - canvas.height + 1));
  const creature = (ctx, kind, pose, i, x, y, { flip = false, coat = 0, snap = Math.round } = {}) => {
    const canvas = animal(kind, pose, i, { night, coat });
    if (!flip) return put(ctx, canvas, x, y, snap);
    ctx.save();
    ctx.translate(snap(x), 0);
    ctx.scale(-1, 1);
    ctx.drawImage(canvas, -(canvas.width >> 1), snap(y - canvas.height + 1));
    ctx.restore();
  };

  /** When the nose of the wagon is `ahead` pixels before x. */
  const comesTo = (x, ahead) => {
    let t = TIMES.go;
    while (t < TIMES.jump && road.wayAt(t) + road.long / 2 + ahead < x) t += 0.02;
    return t;
  };

  const drawHalo = (ctx, { x, y }) => ctx.drawImage(get("halo"), x - 18, y - 18);

  /* ---- the station ---- */

  /** Smoke that rises from x/y. */
  const drawSmoke = (ctx, x, y, clock, { wind = 6, high = 34, many = 7, strong = 0.75, snap = Math.round } = {}) => {
    const balls = get("smoke");
    for (let i = 0; i < many; i++) {
      const age = (clock * 0.16 + i / many) % 1;
      const ball = balls[Math.min(balls.length - 1, Math.floor(age * balls.length))];
      ctx.globalAlpha = strong * (1 - age) ** 0.8;
      const px = x + wind * age ** 1.4 * 2.2 + Math.sin(age * 5 + i * 1.7) * 2.4 * age;
      ctx.drawImage(ball, snap(px - 7), snap(y - 2 - high * age - 7));
    }
    ctx.globalAlpha = 1;
  };

  // the sparrows sit on the ridge, and don't like the horn
  const perches = [0.27, 0.36, 0.72, 0.8].map((f, i) => ({
    x: station.house.x + 108 * f,
    y: station.house.foot - 62,
    i,
  }));
  const drawSparrows = (ctx, t, clock, snap) => {
    const pictures = get("sparrows");
    for (const { x, y, i } of perches) {
      const off = t - TIMES.go + 0.1 - i * 0.07;
      if (off > 0) {
        if (off < 2.2)
          put(
            ctx,
            pictures[2 + (Math.floor(off * 14 + i) % 2)],
            x + off * (30 + i * 11),
            y - off * 46 - off * off * 14,
            snap,
          );
        continue;
      }
      const slot = clock * 0.7 + i * 0.37;
      const hop =
        dice(Math.floor(slot), i) < 0.3 ? Math.abs(Math.sin((slot % 1) * TAU)) * 2.4 * (slot % 1 < 0.5 ? 1 : 0) : 0;
      put(ctx, pictures[dice(Math.floor(slot * 1.7), i + 9) < 0.5 ? 0 : 1], x, y - hop, snap);
    }
  };

  const drawAnimals = (ctx, t, clock) => {
    const beat = Math.floor(clock * 6) % 2;
    for (const [n, { kind, x, y }] of station.animals.entries()) {
      // what it feels like doing at the moment
      const mood = dice(Math.floor(clock * 0.8 + n * 0.41), n + 3);
      if (kind === "cat") {
        const awake = t > TIMES.coughs[0] - 0.05 && t < TIMES.go + 3;
        const pose = awake ? "sit" : mood < 0.3 ? "wash" : mood < 0.36 ? "blink" : "sit";
        creature(ctx, "cat", pose, pose === "wash" ? Math.floor(clock * 4) % 2 : 0, x, y);
      } else if (kind === "hen") {
        // it wants to get away from there when the tractor coughs
        const scared = TIMES.coughs.some((c) => t > c && t < c + 0.6) || (t > TIMES.go - 0.1 && t < TIMES.go + 2);
        const pose = scared ? "flap" : mood < 0.5 ? "peck" : mood < 0.7 ? "scratch" : mood < 0.76 ? "blink" : "stand";
        const moves = scared || mood < 0.7;
        creature(ctx, "hen", pose, moves ? beat : 0, x, scared ? y - beat * 2 : y, { flip: true });
      } else {
        const pose = mood < 0.4 ? "peck" : mood < 0.7 ? "hop" : "stand";
        creature(ctx, "chick", pose, pose === "hop" ? beat : 0, x, y, { flip: n % 2 === 0 });
      }
    }
  };

  /**
   * What moves at the station.
   * @param {object} view `t` = seconds since the start of the countdown (0 = everybody waits), `clock` = a clock for
   *   whatever lives by itself, `minutes` = what the station's clock shows, `signal` = 0 (stop) … 1 (go).
   */
  const drawStation = (ctx, { t, clock, snap, minutes, signal }) => {
    const [arm, vane] = [get("arm"), get("vane")];
    drawSmoke(ctx, station.chimney.x, station.chimney.y, clock, { snap });
    if (station.flag) {
      const waves = get("flag")[Math.floor(clock * 9) % 8];
      ctx.drawImage(waves.canvas, station.flag.x + waves.x, station.flag.y + waves.y);
    }
    // the vane swings in the wind; the horn makes it spin
    const spin = smooth(TIMES.go, TIMES.go + 0.9, t) * vane.length;
    const turn =
      Math.round(Math.sin(clock * 0.5) * 0.8 + Math.sin(clock * 1.3 + 1) * 0.55 + spin + vane.length) % vane.length;
    ctx.drawImage(vane[turn].canvas, station.vane.x + vane[turn].x, station.vane.y + vane[turn].y);
    const up = arm[clamp(Math.round(signal * (arm.length - 1)), 0, arm.length - 1)];
    ctx.drawImage(up.canvas, station.signal.x + up.x, station.signal.y + up.y);
    drawHands(ctx, station.clock, minutes);
    drawSparrows(ctx, t, clock, snap);
    drawAnimals(ctx, t, clock);
    // a drop falls from the spout every now and then
    const f = (clock * 0.42) % 1;
    const { x, y, fall } = station.drip;
    ctx.fillStyle = night ? "#7fa6b8" : "#e9f8ff";
    if (f < 0.1) ctx.fillRect(x, y, 1, 1);
    else if (f < 0.32) ctx.fillRect(x, snap(y + fall * ((f - 0.1) / 0.22) ** 2), 1, 2);
    else if (f < 0.4) for (const dx of [-2, 0, 2]) ctx.fillRect(x + dx, y + fall - (dx ? 1 : 2), 1, 1);
    if (night)
      for (const [i, lamp] of station.lamps.entries()) {
        drawHalo(ctx, lamp);
        // moths
        for (const k of [0, 1]) {
          const a = clock * (2.3 + k * 1.1) + i * 2 + k * 3;
          ctx.fillStyle = "#f7ecc8";
          ctx.fillRect(
            Math.round(lamp.x + Math.cos(a) * (6 + k * 3)),
            Math.round(lamp.y + Math.sin(a * 1.7) * 5),
            1,
            1,
          );
        }
      }
  };

  /** Every now and then, wild geese cross the sky over the station: they are coming home from the south. */
  const drawFlock = (ctx, clock, snap) => {
    const pace = 15;
    const x = ((clock * pace) % (W + 900)) - 60;
    if (x > W + 90) return;
    for (let i = 0; i < 9; i++) {
      const row = Math.ceil(i / 2);
      const side = i % 2 ? 1 : -1;
      const beat = Math.floor(clock * 4.2 + row * 0.7 + (side > 0 ? 0.4 : 0)) % 4;
      const y = H * (upright ? 0.33 : 0.27) - x * 0.05 + side * row * 4 + Math.sin(clock * 0.8 + i) * 1.2;
      ctx.drawImage(get("geese")[beat === 3 ? 1 : beat], snap(x - row * 9 - (side > 0 ? 3 : 0)), snap(y));
    }
  };

  /* ---- along the road ---- */

  const seen = (camera, x, wide = 40) => x > camera.x - wide && x < camera.x + W + wide;

  const crowsAt = [
    [-13, -23, 0],
    [12, -23, 1],
    [30, -9, 2],
  ].map(([dx, dy, i]) => {
    const [x, y] = [autumn.scarecrow.x + dx, autumn.scarecrow.y + dy];
    return { x, y, i, off: comesTo(x, 70 + i * 16) };
  });

  const drawKite = (ctx, t, camera, snap) => {
    // the scarecrow holds the line
    const hand = { x: autumn.scarecrow.x + 14, y: autumn.scarecrow.y - 22 };
    if (!seen(camera, hand.x, 120)) return;
    get("kites").forEach((kite, i) => {
      if (upright && i) return;
      const sway = t * 1.7 + i * 2;
      const x = hand.x + (i ? 62 : 26) + Math.sin(sway) * 9;
      // on a phone the scarecrow stands in front of the road, and the kite has to get over the trees behind it
      const y = hand.y - (upright ? 176 : i ? 74 : 104) + Math.sin(sway * 1.6) * 5;
      ctx.fillStyle = night ? "#a08a8a" : "#fff6e0";
      const n = 46;
      for (let k = 1; k < n; k++) {
        const f = k / n;
        ctx.fillRect(
          Math.round(hand.x + (x - hand.x) * f),
          Math.round(hand.y + (y - hand.y) * f + Math.sin(f * Math.PI) * 9),
          1,
          1,
        );
      }
      ctx.drawImage(kite, snap(x - 7), snap(y - 8));
      ctx.fillStyle = night ? "#8f4a4a" : i ? "#3a86cc" : "#e2433a";
      for (let k = 1; k < 9; k++) {
        const [tx, ty] = [x - 1 - k * 1.6 + Math.sin(t * 7 - k * 0.8) * 1.6, y + 6 + k * 2.4];
        ctx.fillRect(Math.round(tx), Math.round(ty), k % 3 === 0 ? 3 : 1, k % 3 === 0 ? 2 : 1);
      }
    });
  };

  const drawRoadside = (ctx, { t, clock, snap }, camera) => {
    // lambs that can't stand still
    for (const { x, y, seed } of spring.lambs) {
      if (!seen(camera, x)) continue;
      const f = (t * 1.9 + seed * 0.37) % 1;
      const up = f < 0.6 ? Math.sin((f / 0.6) * Math.PI) * 8 : 0;
      const pose = up > 1 ? 2 : seed % 3 === 1 ? 1 : 0;
      put(ctx, get("lambs")[pose * 2 + (seed % 2)], x, y - up, snap);
    }
    if (!night)
      for (let i = 0; i < 5; i++) {
        const x = at.spring + 40 + (at.summer - at.spring + 90) * dice(i, 4) + Math.sin(t * 2.1 + i * 2) * 11;
        const y = base - 24 - dice(i, 6) * 26 + Math.sin(t * 5 + i) * 5;
        if (seen(camera, x)) creature(ctx, "butterfly", "fly", Math.floor(t * 11 + i) % 3, x, y, { coat: i % 3, snap });
      }
    // bees around their hives, by night fireflies over the fields
    if (night) {
      const from = at.summer - 20;
      for (let i = 0; i < 34; i++) {
        const x = from + dice(i, 1) * (at.autumn - from) + Math.sin(t * 1.1 + i * 1.9) * 9;
        const glow = Math.sin(t * 3.1 + i * 2.4);
        if (glow < -0.1 || !seen(camera, x, 4)) continue;
        const y = Math.round(base - 8 - dice(i, 2) * 62 + Math.cos(t * 1.4 + i) * 6);
        ctx.globalAlpha = 0.3;
        ctx.fillStyle = "#d8f07a";
        ctx.fillRect(Math.round(x) - 1, y - 1, 3, 3);
        ctx.globalAlpha = 1;
        ctx.fillStyle = "#f8ffc0";
        ctx.fillRect(Math.round(x), y, 1, 1);
      }
    } else
      for (const [n, hive] of summer.hives.entries()) {
        if (!seen(camera, hive.x)) continue;
        for (let i = 0; i < 3; i++) {
          const a = t * (2.6 + i * 0.7) + n * 2 + i * 2.1;
          const x = hive.x + Math.cos(a) * (15 + i * 5);
          const y = hive.y - 9 - i * 8 + Math.sin(a * 1.6 + i) * 6;
          creature(ctx, "bee", "fly", Math.floor(t * 16 + i) % 2, x, y, { snap, flip: Math.sin(a) < 0 });
        }
      }
    for (const { x, y, i, off } of crowsAt) {
      if (!seen(camera, x, 130)) continue;
      const s = t - off;
      if (s < 0) {
        const pose = Math.floor(clock * 1.4 + i) % 4 === 0 ? "caw" : "stand";
        creature(ctx, "crow", pose, 0, x, y, { flip: i === 1 });
      } else if (s < 2.4) {
        const [fx, fy] = [x + s * (96 - i * 26), y - s * 74 - s * s * 16];
        creature(ctx, "crow", "fly", Math.floor(s * 13 + i) % 3, fx, fy, { snap });
      }
    }
    drawKite(ctx, t, camera, snap);
    if (night) {
      for (const lantern of [autumn.lantern, ...winter.lanterns]) if (seen(camera, lantern.x)) drawHalo(ctx, lantern);
      for (const [i, torch] of winter.torches.entries()) {
        if (!seen(camera, torch.x)) continue;
        drawHalo(ctx, torch);
        ctx.drawImage(get("flames")[Math.floor(t * 11 + i * 1.7) % FLAME.length], torch.x - 3, torch.y - 5);
      }
    }
  };

  /** Somebody has gone onto the frozen lake, and slides to and fro now, always turning. */
  const drawCow = (ctx, t, snap) => {
    const { x, y, rx, slide } = middle.lake;
    const [a, b] = slide.map((v) => x + rx * v);
    const f = 0.5 - 0.5 * Math.cos(((t - TIMES.winter - 0.4) / 1.7) * Math.PI);
    put(ctx, get("cow")[Math.floor(t * 5.5) % 4], a + (b - a) * f, y + 4, snap);
  };

  /** What moves in the middle ground (`from` … `to` = the part of it that can be seen). */
  const drawMiddle = (ctx, { t, clock, snap }, from, to) => {
    const { hub } = middle.mill;
    if (hub.x > from - 30 && hub.x < to + 30) {
      const sails = get("sails");
      const { canvas, x, y } = sails[Math.floor((t || clock) * 9) % sails.length];
      ctx.drawImage(canvas, snap(hub.x + x), snap(hub.y + y));
    }
    if (t < TIMES.winter - 0.4) return;
    const { chimney } = middle.hut;
    if (chimney.x > from - 20 && chimney.x < to + 20)
      drawSmoke(ctx, chimney.x, chimney.y, clock, { wind: 3, high: 30, many: 6, strong: 0.6, snap });
    if (middle.lake.x - middle.lake.rx < to) drawCow(ctx, t, snap);
  };

  /* ---- in the air ---- */

  const AIR = {
    early: { many: 0 },
    spring: { many: 0.62, fall: 21, sway: 12 },
    summer: { many: 0.3, fall: -5, sway: 9 },
    autumn: { many: 0.9, fall: 34, sway: 17 },
    winter: { many: 1, fall: 44, sway: 7 },
  };
  const PETALS = night ? ["#c9b4c8", "#a58fae", "#dfd3dc"] : ["#fff6fa", "#fccadb", "#f5a8c6"];
  const FLUFF = night ? ["#b9c8f0"] : ["#ffffff", "#fff6c8"];
  const FLAKES = night ? ["#e6f0fb", "#b4cce6"] : ["#ffffff", "#e3eef8"];
  const amount = Math.round(clamp((W * H) / 1500, 44, 130));

  /**
   * Petals, fluff, leaves and snow: whatever belongs to the season at their place. This one is drawn in places of the
   * screen. `near` = only the ones in front of the wagon, false = only those behind it.
   */
  const drawAir = (ctx, { t, snap }, camera, near) => {
    if (t <= TIMES.go || t > TIMES.jump + 1) return;
    const wide = W + 40;
    // it sets in with the ride, and thins out once the wagon is in the air
    const fresh = smooth(TIMES.go, TIMES.go + 0.8, t) * (1 - smooth(TIMES.jump, TIMES.jump + 0.8, t));
    for (let i = near ? 0 : 1; i < amount; i += 2) {
      const pace = near ? 1 + dice(i, 1) * 0.55 : 0.62 + dice(i, 1) * 0.34;
      const sx = ((((dice(i, 2) * wide - camera.x * pace) % wide) + wide) % wide) - 20;
      const x = camera.x + sx;
      let k = 0;
      while (k < 4 && x > at[LOOK_NAMES[k + 1]] + (dice(i, 3) - 0.5) * 60) k++;
      const kind = LOOK_NAMES[k];
      const { many, fall, sway } = AIR[kind];
      if (dice(i, 5) > many * fresh) continue;
      const high = H * 0.93;
      const y =
        ((((dice(i, 4) * high + t * fall * (0.7 + dice(i, 6) * 0.6)) % high) + high) % high) +
        Math.max(0, camera.y - 60) * 0.8;
      const px = sx + Math.sin(t * (1.3 + dice(i, 7)) * 2 + i) * sway * 0.5;
      if (kind === "autumn") {
        const leaf = get("leaves")[(i % 3) * 4 + (Math.floor(t * (5 + dice(i, 8) * 5) + i) % 4)];
        ctx.drawImage(leaf, snap(px), snap(y));
        continue;
      }
      if (kind === "spring") {
        ctx.fillStyle = PETALS[i % PETALS.length];
        const flat = Math.floor(t * 6 + i) % 3;
        ctx.fillRect(snap(px), snap(y), flat === 1 ? 1 : near ? 3 : 2, flat === 2 ? 1 : 2);
      } else if (kind === "summer") {
        ctx.fillStyle = FLUFF[i % FLUFF.length];
        ctx.fillRect(snap(px), snap(y), 1, 1);
      } else {
        ctx.fillStyle = FLAKES[i % FLAKES.length];
        const [fx, fy] = [snap(px), snap(y)];
        if (near && i % 5 === 0) {
          // a big one is a little star
          ctx.fillRect(fx + 1, fy, 1, 3);
          ctx.fillRect(fx, fy + 1, 3, 1);
        } else {
          const size = near || i % 3 === 0 ? 2 : 1;
          ctx.fillRect(fx, fy, size, size);
        }
      }
    }
  };

  return {
    drawFlock,
    drawStation,
    drawRoadside,
    drawMiddle,
    drawAir,
    /** Paint its pictures in advance. */
    work(until = Infinity) {
      for (const name in makers) {
        if (art[name]) continue;
        get(name);
        if (performance.now() >= until) return false;
      }
      return true;
    },
  };
}
