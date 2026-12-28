/* ====================================================================
   THE CASTLE IN THE CLOUDS — and who lives there (heights.js)
   --------------------------------------------------------------------
   Framework-free. For the giant the castle is as big as a bed: he is asleep
   behind its wall, his fingers on it, until somebody rings the bell. Then he
   is wide awake, laughs and claps, or puts up his thumb. Everything is
   painted once. Light comes from the left. Lengths are art pixels, times are
   seconds.
   ==================================================================== */

import { oneCloud } from "../../scene/sky.js";
import { ball, box, clamp, makeCanvas, pick, seeded, smooth, withOutline } from "../../scene/pixelTools.js";
import { LAMP } from "../palette.js";
import { mix, moonlit } from "./country.js";

const WIDE = 100; // the castle
const WALL = 21; // how high its wall is

/** Where its windows are: `[x, y]` from the upper left corner of the picture. */
const WINDOWS = [
  [10, 27],
  [10, 38],
  [25, 34],
  [84, 20],
  [90, 20],
  [84, 32],
  [90, 32],
  [35, 51],
  [66, 51],
];

function paintCastle(mood, tint) {
  const canvas = makeCanvas(WIDE, 62);
  const ctx = canvas.getContext("2d");
  const stone = ["#fff6de", "#f0dcb8", "#d3b48e", "#a98a72", "#80675c"].map(tint);
  const roof = ["#f7a07a", "#dd6845", "#b04430", "#7e2f2a"].map(tint);
  const foot = 62;
  /** A tower: round, with battlements or a pointed hat. */
  const tower = (x, w, top, hat) => {
    for (let y = top; y < foot; y++)
      for (let i = 0; i < w; i++) {
        const f = (i + 0.5) / w;
        const seam = (y - top) % 5 === 4 && (i + Math.floor((y - top) / 5) * 3) % 6 < 3;
        box(
          ctx,
          x + i,
          y,
          1,
          1,
          seam ? stone[f < 0.6 ? 2 : 3] : pick(stone, clamp(0.12 + f * f * 0.62, 0, 1), x + i, y),
        );
      }
    box(ctx, x - 1, top, w + 2, 2, stone[0]);
    box(ctx, x - 1, top + 2, w + 2, 1, stone[3]);
    if (!hat) {
      for (let i = 0; i < w + 2; i += 4) box(ctx, x - 1 + i, top - 3, 2, 3, stone[i < w / 2 ? 0 : 1]);
      return;
    }
    for (let j = 0; j < hat; j++) {
      const half = ((j + 1) / hat) * (w / 2 + 2);
      for (let dx = -half; dx < half; dx++) {
        const f = (dx + half) / (half * 2);
        const tile = j % 3 === 2 && Math.round(dx + j) % 3 === 0;
        box(
          ctx,
          x + w / 2 + dx,
          top - hat + j,
          1,
          1,
          tile ? roof[3] : pick(roof, clamp(f * 0.9, 0, 1), Math.round(x + dx) + 40, j),
        );
      }
    }
  };
  tower(21, 10, 30, 0);
  tower(6, 12, 22, 15);
  tower(79, 18, 14, 0);
  // the wall, with the gate in the middle
  for (let y = foot - WALL; y < foot; y++)
    for (let x = 0; x < WIDE - 2; x++) {
      const line = Math.floor((y - foot + WALL) / 5);
      const seam = (y - foot + WALL) % 5 === 4 || (x + line * 5) % 10 === 0;
      const f = 0.16 + (x / WIDE) * 0.34 + ((y - foot + WALL) / WALL) * 0.16;
      box(ctx, x, y, 1, 1, seam ? stone[x < 60 ? 2 : 3] : pick(stone, f, x, y));
    }
  for (let x = 0; x < WIDE - 4; x += 8) {
    box(ctx, x, foot - WALL - 4, 5, 4, stone[1]);
    box(ctx, x, foot - WALL - 4, 5, 1, stone[0]);
    box(ctx, x + 4, foot - WALL - 4, 1, 4, stone[2]);
  }
  box(ctx, 0, foot - WALL, WIDE - 2, 1, stone[0]);
  const gate = tint("#6f4327");
  for (let y = 0; y < 14; y++) {
    const half = y < 6 ? Math.sqrt(36 - (6 - y) ** 2) : 6;
    for (let dx = -Math.round(half) - 1; dx <= half; dx++) {
      const rim = dx < -half || dx > half - 1 || y === 0;
      box(ctx, 50 + dx, foot - 14 + y, 1, 1, rim ? stone[3] : dx % 3 === 0 ? tint("#4a2a1a") : gate);
    }
  }
  return withOutline(canvas, mix(stone[4], mood.ink, 0.4));
}

const FACE_W = 64;
const CAP = 14; // that much of his nightcap stands up above the picture of his face
const FACE_H = 62 + CAP;

/** His nightcap: it stands up, bends over to the left, and hangs down beside his ear. */
function paintNightcap(tint, line) {
  const canvas = makeCanvas(FACE_W, FACE_H);
  const ctx = canvas.getContext("2d");
  const cream = [tint("#fff3dc"), tint("#e3cda6")];
  const cloth = ["#c79ade", "#9a66b4", "#744690", "#50306a"].map(tint);
  const curve = (f, a, b, c, d) => (1 - f) ** 3 * a + 3 * (1 - f) ** 2 * f * b + 3 * (1 - f) * f * f * c + f ** 3 * d;
  const spine = Array.from({ length: 41 }, (_, i) => {
    const f = i / 40;
    return { f, x: curve(f, 32, 37, 3, 5), y: curve(f, 18, -11, -11, 25), r: 18 * (1 - f) ** 0.8 + 2 };
  });
  const brim = (x) => 18 - Math.round(Math.sqrt(Math.max(0, 1 - ((x - 32) / 20.6) ** 2)) * 4);
  for (let y = -CAP; y < 28; y++)
    for (let x = 0; x < FACE_W; x++) {
      // which part of it is this?
      let near = 1;
      let part = 0;
      let beside = 0;
      for (const s of spine) {
        const d = Math.hypot(x - s.x, y - s.y) / s.r;
        if (d < near && (s.f > 0.5 || y < brim(x) + 2))
          [near, part, beside] = [d, s.f, (x - s.x + (y - s.y) * 0.7) / 16];
      }
      if (near === 1) continue;
      const striped = Math.floor(part * 8) % 2;
      const tone = striped ? cream[beside < 0.2 ? 0 : 1] : pick(cloth, clamp(0.36 + beside * 0.5, 0, 1), x, y + CAP);
      box(ctx, x, y + CAP, 1, 1, tone);
    }
  const tip = spine.at(-1);
  ball(ctx, tip.x, tip.y + 3 + CAP, 4, ["#ffe48a", "#f7cb55", "#c98f2f"].map(tint), -1);
  const lined = withOutline(canvas, line);
  const lc = lined.getContext("2d");
  for (let x = 12; x <= 52; x++) {
    const y = brim(x) + CAP + 1;
    box(lc, x + 1, y, 1, 6, cream[x < 44 ? 0 : 1]);
    box(lc, x + 1, y + 5, 1, 1, cream[1]);
  }
  return lined;
}

/**
 * @param {"in"|"out"|"wide"|"glad"} mien Asleep, breathing in or out; startled; laughing.
 * @param {(hex: string) => string} tint What a colour looks like up there.
 * @param {string} line The colour of the line around him.
 * @param {HTMLCanvasElement} cap
 */
function paintGiant(mien, tint, line, cap) {
  const canvas = makeCanvas(FACE_W, FACE_H);
  const ctx = canvas.getContext("2d");
  ctx.translate(0, CAP);
  const skin = ["#ffe6c8", "#f9c79c", "#e39b6e", "#b56d4a"].map(tint);
  const pink = ["#ffc7a8", "#f59a7c", "#d96f58", "#a84a40"].map(tint);
  const hair = ["#ffd98a", "#e8a848", "#b97428", "#7d4a1c"].map(tint);
  const asleep = mien === "in" || mien === "out";
  const puff = mien === "out" ? 1 : 0;
  const rnd = seeded(9);
  // hair at the sides, ears, the head
  for (const [x, y, r] of [
    [12, 36, 7],
    [52, 36, 7],
    [14, 44, 7],
    [50, 44, 7],
  ])
    ball(ctx, x, y, r, hair, -1);
  for (const x of [9, 55]) {
    ball(ctx, x, 34, 5, skin, -1);
    ball(ctx, x + (x < 30 ? 1 : -1), 35, 2, pink, -1);
  }
  ball(ctx, 32, 33, 20, skin, -1);
  ball(ctx, 18, 40, 5, [pink[0], pink[1]], -1);
  ball(ctx, 46, 40, 5, [pink[1], pink[1]], -1);
  // the beard, curl by curl, and the mouth in it
  for (const [x, y, r] of [
    [14, 48, 6],
    [50, 48, 6],
    [20, 53, 7],
    [44, 53, 7],
    [32, 55, 8],
    [26, 56, 6],
    [38, 56, 6],
  ])
    ball(ctx, x, y, r, hair, -1);
  for (let i = 0; i < 46; i++) box(ctx, 12 + rnd() * 40, 46 + rnd() * 14, 1, 2, hair[rnd() < 0.5 ? 0 : 2]);
  if (mien === "glad") {
    for (let y = 0; y < 9; y++) {
      const half = 9 - y * y * 0.09;
      box(ctx, 32 - half, 45 + y, half * 2, 1, y < 2 ? tint("#fffaf0") : y > 5 ? tint("#ee7d78") : tint("#7a2a26"));
    }
  } else if (mien === "wide") {
    ball(ctx, 32, 49, 4, [tint("#7a2a26"), tint("#5a1c1c")], -1);
  }
  // the moustache lifts when he breathes out
  for (const side of [-1, 1])
    for (const [x, y, r] of [
      [13, 42, 3],
      [9, 42, 4],
      [4, 43, 4],
    ])
      ball(ctx, 32 + side * x, y - (side * x * side > 8 ? puff : 0), r, hair, -1);
  ball(ctx, 32, 37 - (mien === "wide" ? 1 : 0), 7, pink, -1);
  box(ctx, 28, 33, 3, 2, tint("#ffe9da"));
  // the eyes, and the brows above them
  for (const side of [-1, 1]) {
    const x = 32 + side * 11;
    if (asleep) {
      for (let dx = -4; dx <= 4; dx++) box(ctx, x + dx, 31 + Math.round((1 - (dx / 4) ** 2) * 2), 1, 2, line);
      box(ctx, x + side * 5, 30, 1, 1, line);
    } else if (mien === "glad") {
      for (let dx = -4; dx <= 4; dx++) box(ctx, x + dx, 31 - Math.round((1 - (dx / 4) ** 2) * 3), 1, 2, line);
    } else {
      ball(ctx, x, 30, 5, ["#ffffff", "#ffffff", "#dfe6ee"].map(tint), -1);
      ball(ctx, x - 2, 31, 2, [tint("#3f7f45"), line], -1);
      box(ctx, x - 3, 30, 1, 1, "#ffffff");
    }
    const high = mien === "wide" ? -3 : mien === "glad" ? -2 : 1;
    for (let dx = -6; dx <= 5; dx++)
      box(ctx, x + dx, 24 + high + Math.round((dx * side) / 4 + (dx / 6) ** 2 * 1.4), 1, 3, hair[dx < 0 ? 1 : 2]);
  }
  ctx.drawImage(cap, -1, -1 - CAP);
  return withOutline(canvas, line);
}

/** His hand: four fingers on the wall, a flat hand that claps, or a thumb. */
function paintHand(kind, tint, line) {
  const canvas = makeCanvas(26, 24);
  const ctx = canvas.getContext("2d");
  const skin = ["#ffe6c8", "#f9c79c", "#e39b6e", "#b56d4a"].map(tint);
  const finger = (x, y, w, h) => {
    for (let j = 0; j < h; j++) {
      const round = j < 2 ? 2 - j : 0;
      for (let i = round; i < w - round; i++)
        box(ctx, x + i, y + j, 1, 1, pick(skin, clamp(0.1 + (i / w) * 0.7, 0, 1), x + i, y + j));
      box(ctx, x + w, y + 1 + j * 0.92, 1, 1, line);
    }
  };
  if (kind === "grip") {
    for (let i = 0; i < 4; i++) {
      finger(1 + i * 6, 2 + (i === 0 || i === 3 ? 1 : 0), 5, 10);
      box(ctx, 2 + i * 6, 9 + (i === 0 || i === 3 ? 1 : 0), 3, 2, skin[0]);
    }
  } else if (kind === "thumb") {
    finger(9, 0, 7, 13);
    for (let j = 0; j < 4; j++)
      for (let i = 0; i < 16; i++)
        box(ctx, 5 + i, 10 + j * 3, 1, 3, i === 15 || j * 3 + 2 === 12 ? skin[3] : skin[i < 5 ? 1 : 2]);
    for (let j = 1; j < 4; j++) box(ctx, 9, 9 + j * 3, 12, 1, line);
    ball(ctx, 7, 16, 5, skin, -1);
  } else {
    for (let i = 0; i < 4; i++) finger(3 + i * 5, i === 0 || i === 3 ? 2 : 0, 4, 12);
    ball(ctx, 13, 16, 7, skin, -1);
    ball(ctx, 6, 15, 4, skin, -1);
  }
  return withOutline(canvas, line);
}

// prettier-ignore
const LETTER_Z = ["ZZZZ", "  Z ", " Z  ", "ZZZZ"];

/**
 * @param {object} mood See moodOf (country.js).
 * @param {(v: number) => number} snap
 * @param {string[]} clouds What clouds are made of up here, light → dark.
 * @param {number} luck 0…1: what he does when he wakes up.
 */
export function createCastle(mood, snap, clouds, luck) {
  const { night, sky } = mood;
  // it is far away: a little of the sky lies over it
  const tint = (hex) => (night ? mix(moonlit(hex, 0.62), sky[1], 0.12) : mix(hex, sky[2], 0.12));
  // (he sleeps with the light on)
  const warm = (hex) => (night ? mix(moonlit(hex, 0.34), sky[1], 0.08) : tint(hex));
  const wall = paintCastle(mood, tint);
  const line = mix(warm("#5a2f20"), mood.ink, 0.3);
  const cap = paintNightcap(warm, line);
  const faces = Object.fromEntries(
    ["in", "out", "wide", "glad"].map((mien) => [mien, paintGiant(mien, warm, line, cap)]),
  );
  const grip = paintHand("grip", warm, line);
  const hand = paintHand(luck < 0.5 ? "flat" : "thumb", warm, line);
  const rnd = seeded(77);
  const island = oneCloud(150, clouds, rnd);
  const front = [58, 46, 64].map((w) => oneCloud(w, clouds, rnd, true));
  const flag = ["#f7cb55", "#df9f2f"].map(tint);
  const dark = tint("#5b6f86");

  return {
    /**
     * @param {number} x The middle of the castle, …
     * @param {number} y … and where it stands.
     * @param {number} since Seconds since the bell has rung; before that: less than 0.
     */
    draw(ctx, x, y, t, since) {
      const left = Math.round(x - WIDE / 2);
      const top = snap(y - 62);
      ctx.drawImage(island, Math.round(x - 75), snap(y - 52));
      // he breathes slowly; when it rings he starts up
      const breath = Math.sin(t * 1.7);
      const up =
        since < 0
          ? breath * 1.2
          : -9 * Math.min(1, since * 7) -
            Math.sin(Math.min(since, 0.5) * 6.28) * 3 -
            (since > 0.55 ? Math.abs(Math.sin(since * 9)) * 2 : 0);
      const mien = since < 0 ? (breath > 0 ? "out" : "in") : since < 0.55 ? "wide" : "glad";
      const [fx, fy] = [left + 24, snap(top - 7 + up)];
      ctx.drawImage(faces[mien], fx, fy - CAP);
      const lively = since > 0.45;
      const beat = lively ? Math.abs(Math.sin(since * 9)) : 0;
      ctx.drawImage(wall, left - 1, top - 1);
      // windows, lit at night, and all of them once he is awake
      for (const [i, [wx, wy]] of WINDOWS.entries()) {
        const on = since > 0.1 + i * 0.05 || (night && i % 3 === 0);
        ctx.fillStyle = on ? LAMP[1] : dark;
        ctx.fillRect(left + wx, snap(top + wy), 2, 4);
        if (on) {
          ctx.fillStyle = "rgb(255 207 107 / 0.35)";
          ctx.fillRect(left + wx - 1, snap(top + wy - 1), 4, 6);
        }
      }
      // pennants on the towers
      for (const [px, py, k] of [
        [12, 6, 0],
        [88, 11, 1.4],
      ]) {
        ctx.fillStyle = dark;
        ctx.fillRect(left + px, snap(top + py - 9), 1, 10);
        for (let i = 0; i < 9; i++) {
          ctx.fillStyle = flag[i % 4 > 1 ? 1 : 0];
          ctx.fillRect(
            left + px + 1 + i,
            snap(top + py - 9 + Math.sin(t * 5 + k - i * 0.7) * 0.9 * (i / 6)),
            1,
            5 - Math.floor(i / 2.2),
          );
        }
      }
      if (!lively)
        for (const side of [0, 1])
          ctx.drawImage(grip, fx + (side ? 40 : -4), snap(top + 35 + (since < 0 ? 0 : up * 0.3)));
      else if (luck < 0.5) {
        // he claps
        for (const side of [-1, 1]) {
          ctx.save();
          ctx.translate(snap(fx + 33 + side * (6 + (1 - beat) * 13)), snap(top + 45));
          ctx.scale(side, 1);
          ctx.drawImage(hand, -14, -13);
          ctx.restore();
        }
      } else {
        const rise = smooth(0.45, 0.65, since);
        ctx.drawImage(hand, fx - 14, snap(top + 47 - rise * 25 - beat * 2));
        ctx.drawImage(grip, fx + 40, snap(top + 35));
      }
      // the clouds in front of it
      ctx.drawImage(front[1], left + 27, snap(y - 7));
      ctx.drawImage(front[0], left - 21, snap(y - 16));
      ctx.drawImage(front[2], left + 55, snap(y - 18));
      if (since < 0) {
        // he snores: a bubble, and what comes with it
        const r = 1 + Math.round((0.5 + 0.5 * Math.sin(t * 1.7 - 1.2)) * 4);
        ctx.globalAlpha = 0.75;
        ball(ctx, Math.round(fx + 24 - r), Math.round(fy + 41 + r * 0.4), r, ["#ffffff", "#cfeaf6", "#8fc4dc"], -1);
        for (let i = 0; i < 3; i++) {
          const f = (t * 0.32 + i / 3) % 1;
          ctx.globalAlpha = Math.sin(f * Math.PI) * 0.95;
          const [zx, zy, size] = [fx + 12 - f * 14 + Math.sin(f * 7 + i) * 2, fy + 30 - f * 38, f < 0.4 ? 1 : 1.5];
          ctx.fillStyle = "#ffffff";
          for (const [j, line] of LETTER_Z.entries())
            for (let k = 0; k < 4; k++)
              if (line[k] !== " ") ctx.fillRect(snap(zx + k * size), snap(zy + j * size), size, size);
        }
        ctx.globalAlpha = 1;
      }
    },
  };
}
