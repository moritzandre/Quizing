/* ====================================================================
   THE FARMYARD — where the beanstalks begin (heights.js)
   --------------------------------------------------------------------
   Framework-free pictures, painted once: the valley as it is seen from the
   yard, the barn, the apple tree, a fence. Light comes from the left; at
   night there is a lamp in the barn. Lengths are art pixels.
   ==================================================================== */

import {
  ball,
  box,
  clamp,
  makeCanvas,
  paintPixels,
  pick,
  rasterise,
  rgb,
  pack,
  seeded,
  withOutline,
} from "../../scene/pixelTools.js";
import { dice } from "../../scene/journey.js";
import { BARN, LAMP, STRAW, WOOD } from "../palette.js";
import { paintHills, paintSheaves, paintWood } from "./country.js";
import { mix, moonlit } from "./days.js";

/**
 * Hills, a wood, and in front of them the fields, which run towards us.
 * @param {number} W
 * @param {number} H
 * @param {number} horizon The row in which the fields begin.
 * @returns {{canvas: HTMLCanvasElement, hub: {x: number, y: number}}} With the place of the windmill's sails.
 */
export function paintValley(W, H, horizon, mood) {
  const canvas = makeCanvas(W, H);
  const ctx = canvas.getContext("2d");
  const rnd = seeded(31);
  const u = Math.min(W, H);
  const { night, sky } = mood;
  const hub = paintHills(ctx, W, horizon, u, mood);
  paintWood(ctx, W, horizon, u, mood, rnd);

  const deep = H - horizon;
  const far = night ? mix(sky[2], sky[3], 0.3) : sky[4];
  // every strip of fields is broader than the one behind it
  const strips = [0, 0.05, 0.12, 0.22, 0.36, 0.56, 1.1];
  const sorts = [mood.bank[1], mood.fields[0], mood.fields[1], mood.fields[2], mood.bank[0], mood.fields[3]];
  const tones = sorts.map((hex) =>
    strips.map((d) =>
      [0, 0.12, 0.26].map((dark) => pack(...rgb(mix(mix(hex, mood.trees[3], dark), far, 0.34 * (1 - d) ** 3)))),
    ),
  );
  const hedge = strips.map((d) => pack(...rgb(mix(mood.trees[2], far, 0.34 * (1 - d) ** 2))));
  paintPixels(ctx, W, H, (x, y) => {
    const d = (y - horizon) / deep;
    if (d < 0) return 0;
    const b = strips.findIndex((from, i) => d < strips[i + 1]);
    const across = ((x - W * 0.42) / (d + 0.2)) * (100 / u) + b * 37;
    const plot = Math.floor(across / 96);
    const inside = (across / 96 - plot) * 96;
    const sort = Math.floor(dice(plot + 20, b + 3) * sorts.length) % sorts.length;
    if (inside < 5 || y - horizon - Math.round(strips[b] * deep) < (b ? 1 : 0)) return hedge[b];
    // furrows run towards the horizon, and close to us it can be seen that something grows in them
    const furrow = (inside / 9) % 1;
    const tuft = b > 3 && furrow < 0.5 && (Math.floor(26 / (d + 0.2)) + Math.floor(inside / 9)) % 2;
    return tones[sort][b][clamp((furrow < 0.5 ? 0 : 1) + (tuft ? 1 : 0), 0, 2)];
  });
  // trees along the hedges, and a few sheep
  for (let i = 0; i < W / 9; i++) {
    const b = 1 + Math.floor(rnd() * 3);
    const y = horizon + Math.round(strips[b] * deep);
    const r = 1 + Math.round(b * 0.7 + rnd() * 1.4);
    ball(
      ctx,
      Math.round(rnd() * W),
      y - r,
      r,
      (rnd() < 0.4 ? mood.wood : mood.trees).map((hex) => mix(hex, far, 0.2)),
      -1,
    );
  }
  if (mood.air === "chaff") {
    paintSheaves(ctx, W * 0.32, W * 0.62, horizon + deep * 0.17, mood, true);
    paintSheaves(ctx, W * 0.3, W * 0.66, horizon + deep * 0.5, mood);
  }
  const wool = night ? moonlit("#fffaf0", 0.7) : "#fffaf0";
  for (let i = 0; i < 7; i++) {
    const x = Math.round(W * (0.36 + rnd() * 0.3));
    const y = Math.round(horizon + deep * (0.26 + rnd() * 0.12));
    box(ctx, x, y, 3, 2, wool);
    box(ctx, x + 3, y, 1, 1, mix(mood.ink, wool, 0.3));
    box(ctx, x, y + 2, 1, 1, mix(mood.ink, wool, 0.4));
    box(ctx, x + 2, y + 2, 1, 1, mix(mood.ink, wool, 0.4));
  }
  return { canvas, hub };
}

const KNEE = 16; // of the roof: above it, it is flat, below it steep
const EAVES = 31;
const FRONT = 24; // half the width of the front, below the roof

/**
 * The barn: its front looks at us, one long side runs to the right.
 * @param {number} w How much of it there is.
 * @param {number} foot How high it is.
 */
export function paintBarn(w, foot, mood) {
  const { night } = mood;
  const canvas = makeCanvas(w, foot);
  const ctx = canvas.getContext("2d");
  const tint = (hex) => (night ? moonlit(hex, 0.72) : mix(hex, mood.sky[4], 0.08));
  const red = BARN.map(tint);
  const white = ["#fff3dc", "#dcc6a4"].map(tint);
  const roof = [
    ["#a98566", "#85644a", "#614633"],
    ["#f6eef6", "#cdc2da", "#a294b4"],
    ["#ffffff", "#dbe8f2", "#b4cbde"],
  ][mood.snow].map(tint);
  const mid = FRONT + 3;
  /** Half the width of the front in a row. */
  const half = (y) =>
    y < KNEE ? 4 + (y / KNEE) * 14 : y < EAVES ? 18 + ((y - KNEE) / (EAVES - KNEE)) * (FRONT - 18) : FRONT;

  // the long side, in the shade
  for (let y = 0; y < foot; y++)
    for (let x = mid + Math.round(half(y)); x < w; x++) {
      const line = Math.floor(y / 3);
      const joint = y % 3 === 2 || (x + line * 4) % 8 === 0;
      const color =
        y < EAVES
          ? roof[(y < KNEE ? 0 : 1) + (joint ? 1 : 0)]
          : y === EAVES
            ? white[1]
            : y < EAVES + 5
              ? red[3]
              : x % 5 === 0
                ? red[3]
                : mix(red[2], red[3], 0.25);
      box(ctx, x, y, 1, 1, color);
    }
  // the front
  for (let y = 0; y < foot; y++) {
    const h = Math.round(half(y));
    for (let x = mid - h; x < mid + h; x++) {
      const board = Math.floor(x / 4);
      const luck = dice(board, 7);
      const under = y < EAVES + 2 ? Math.min(x - mid + h, mid + h - x) : 9;
      const tone =
        x % 4 === 3
          ? red[2]
          : x < mid - 13
            ? mix(red[0], red[1], 0.4 + luck * 0.4)
            : mix(red[1], red[2], luck * 0.4 + (x - mid) / 90);
      box(ctx, x, y, 1, 1, under < 2 ? white[x < mid ? 0 : 1] : under < 4 ? red[3] : tone);
    }
    if (y < EAVES + 2)
      for (const side of [-1, 1]) {
        // the edge of the roof
        const x = side < 0 ? mid - h - 2 : mid + h;
        box(ctx, x, y, 2, 1, roof[side < 0 ? 0 : 2]);
        box(ctx, side < 0 ? x + 1 : x, y, 1, 1, roof[side < 0 ? 1 : 2]);
      }
  }
  box(ctx, mid - 6, 0, 12, 1, roof[0]);
  for (const x of [mid - FRONT, mid + FRONT - 2]) box(ctx, x, EAVES + 2, 2, foot, white[x < mid ? 0 : 1]);

  // up there is the hay
  const loft = [mid - 6, 17, 12, 12];
  box(ctx, loft[0] - 1, loft[1] - 1, 14, 14, white[0]);
  box(ctx, ...loft, night ? "#5a3216" : tint("#4a2415"));
  const hay = STRAW.map((hex) => (night ? mix(hex, "#a35a20", 0.35) : tint(hex)));
  for (let i = 0; i < 12; i++) {
    const h = 5 + dice(i, 3) * 3.4;
    for (let j = 0; j < h; j++) box(ctx, loft[0] + i, loft[1] + 11 - j, 1, 1, hay[j > h - 2 ? 0 : (i + j) % 3 ? 1 : 2]);
    if (i % 3 === 1) box(ctx, loft[0] + i, loft[1] + 12, 1, 2 + (i % 2), hay[1]); // some of it hangs out
  }
  box(ctx, mid - 1, 8, 2, 5, tint(WOOD[3])); // the beam with the hoist
  box(ctx, mid - 2, 12, 4, 2, tint(WOOD[1]));

  // the gate: one half shut, with a cross, the other one open
  const top = foot - 27;
  box(ctx, mid - 13, top - 2, 26, 2, white[0]);
  box(ctx, mid - 13, top, 13, 27, white[0]);
  for (let y = 1; y < 26; y++)
    for (let x = 1; x < 12; x++) {
      const cross = Math.abs(x - (y / 26) * 12) < 1.2 || Math.abs(12 - x - (y / 26) * 12) < 1.2 || y === 13;
      box(ctx, mid - 13 + x, top + y, 1, 1, cross ? white[0] : (x + 1) % 4 ? red[1] : red[2]);
    }
  for (let y = 0; y < 27; y++)
    for (let x = 0; x < 13; x++) {
      // the lamp hangs on the left inside
      const near = Math.hypot(x - 3, (y - 6) * 0.7) / 17;
      box(
        ctx,
        mid + x,
        top + y,
        1,
        1,
        night
          ? pick(["#ffe9ad", "#ffb84f", "#c4702a", "#7a3d1c"], clamp(near, 0, 1), x, y)
          : pick([tint("#6b3a20"), tint("#3a1d12")], clamp(near, 0, 1), x, y),
      );
    }
  for (let i = 0; i < 13; i++) {
    // two bales in there
    const h = i > 4 ? (i > 8 ? 12 : 7) : 0;
    for (let j = 0; j < h; j++)
      box(ctx, mid + i, foot - 1 - j, 1, 1, hay[j === h - 1 || j === 6 ? 0 : i === 8 ? 3 : (i + j) % 4 ? 1 : 2]);
  }
  box(ctx, mid + 12, top, 1, 27, white[1]);
  // a window in the long side
  box(ctx, mid + FRONT + 9, EAVES + 10, 9, 9, white[1]);
  box(ctx, mid + FRONT + 10, EAVES + 11, 7, 7, night ? LAMP[1] : tint("#5f8fa6"));
  box(ctx, mid + FRONT + 13, EAVES + 11, 1, 7, white[1]);
  box(ctx, mid + FRONT + 10, EAVES + 14, 7, 1, white[1]);
  // grass grows along the wall
  for (let x = 2; x < w; x++) {
    const h = 1 + dice(x, 5) * 2.6;
    if (Math.abs(x - mid) > 13)
      for (let j = 0; j < h; j++) box(ctx, x, foot - 1 - j, 1, 1, mood.bank[j > h - 1.6 ? 0 : 1]);
  }
  return withOutline(canvas, mix(red[3], mood.ink, 0.6));
}

// prettier-ignore
const COCK = [
  // from the side …
  [
    "   R R      WW   ",
    "   RRRR   WYYYW  ",
    "   WYYR  WYYoYYo ",
    " ooYKYY  WYo YYo ",
    "  oWYYY   Yo  Yo ",
    "   RYYYY WYYo Yo ",
    "   RWYYYWYYYo o  ",
    "    WYYYYYYYo    ",
    "    oYYYYYYo     ",
    "     oYYYoo      ",
    " M    oMo    MM  ",
    "MMMMMMMMMMMMMMM  ",
    " M     M     mm  ",
    "       M         ",
    "       m         ",
  ],
  // … and from the front
  [
    "       R         ",
    "       RR        ",
    "      WYY        ",
    "      KoK        ",
    "      WYo        ",
    "      RRY        ",
    "     WYYYo       ",
    "     WYYYo       ",
    "     oYYYo       ",
    "      oYo        ",
    "       M         ",
    "      MMm        ",
    "       M         ",
    "       M         ",
    "       m         ",
  ],
];
/** The weathercock on the barn, which turns in the wind: from the side, from the front, from the other side. */
export function weathercock(mood) {
  const tint = (hex) => (mood.night ? moonlit(hex, 0.5) : hex);
  const [side, front] = COCK.map((rows) =>
    withOutline(
      rasterise(rows, {
        W: tint("#fff0b0"),
        Y: tint("#ffcf4a"),
        o: tint("#bf7a2a"),
        R: tint("#d3553a"),
        K: mood.ink,
        M: tint("#b9ccd0"),
        m: tint("#6d8590"),
      }),
      mood.ink,
    ),
  );
  const other = makeCanvas(side.width, side.height);
  const ctx = other.getContext("2d");
  ctx.scale(-1, 1);
  ctx.drawImage(side, -side.width, 0);
  return [side, front, other, front];
}

/** The old apple tree. It stands on the bottom row, its trunk at two fifths of the width. */
export function paintAppleTree(w, h, mood) {
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext("2d");
  const rnd = seeded(17);
  const { night } = mood;
  const tint = (hex) => (night ? moonlit(hex) : hex);
  const bark = ["#b98f62", "#8f6843", "#63452d", "#40291b"].map(tint);
  const mid = Math.round(w * 0.4);
  const bare = mood.snow > 0;
  /** A branch that goes on in thinner ones. */
  const branch = (x, y, angle, len, r) => {
    for (let i = 0; i < len; i++) {
      x += Math.cos(angle);
      y += Math.sin(angle);
      angle += (rnd() - 0.5) * 0.22;
      const half = r * (1 - (i / len) * 0.4);
      for (let dx = -Math.round(half); dx <= Math.round(half); dx++)
        box(ctx, x + dx, y, 1, 1, bark[clamp(Math.round(1.2 + (dx / Math.max(1, half)) * 1.4), 0, 3)]);
      if (bare && Math.abs(Math.cos(angle)) > (mood.snow > 1 ? 0.25 : 0))
        box(ctx, x, y - Math.round(half) - 1, 1, 1, tint("#ffffff"));
    }
    if (r < 0.7) return;
    for (const turn of [-0.62, 0.5]) branch(x, y, angle + turn + (rnd() - 0.5) * 0.3, len * 0.72, r * 0.58);
  };
  for (let y = h - 1; y > h * 0.52; y--) {
    const f = (h - 1 - y) / (h * 0.48);
    const half = 3.4 - f * 0.8 + (f < 0.12 ? (0.12 - f) * 18 : 0);
    for (let dx = -Math.round(half); dx <= Math.round(half); dx++)
      box(
        ctx,
        mid + dx + Math.sin(f * 3) * 1.2,
        y,
        1,
        1,
        pick(bark, clamp(0.42 + (dx / half) * 0.44, 0, 1), dx + 9, y),
      );
  }
  const fork = h * 0.52;
  branch(mid, fork, -2.1, h * 0.17, 2);
  branch(mid + 1, fork, -0.95, h * 0.22, 2);
  branch(mid, fork + 2, -1.6, h * 0.24, 1.6);
  if (bare) return withOutline(canvas, mix(bark[3], mood.ink, 0.5));

  const crown = [
    [0.2, 0.4, 0.15],
    [0.64, 0.42, 0.16],
    [0.42, 0.47, 0.13],
    [0.82, 0.34, 0.12],
    [0.1, 0.26, 0.11],
    [0.5, 0.3, 0.2],
    [0.28, 0.22, 0.17],
    [0.7, 0.22, 0.15],
    [0.46, 0.13, 0.13],
  ];
  const blooms = mood.crown === "blossom";
  const thin = mood.crown === "thin"; // most of its leaves have fallen already
  const leaves = blooms ? mood.wood.slice(0, 3) : thin ? mood.wood : mood.trees;
  const dark = blooms ? mood.trees[3] : leaves[3];
  for (const [i, [x, y, r]] of crown.entries()) {
    if (thin && i % 3 === 0) continue;
    const [cx, cy, cr] = [Math.round(x * w), Math.round(y * h), Math.round(r * h * (thin ? 0.7 : 1))];
    ball(ctx, cx + 1, cy + 1, cr, [dark, dark], -1);
    ball(ctx, cx, cy, cr, leaves, -1);
    // single leaves, so that it isn't a ball
    for (let i = 0; i < cr * 2.6; i++) {
      const a = rnd() * 6.28;
      const d = cr * (0.4 + rnd() * 0.72);
      const [px, py] = [cx + Math.cos(a) * d, cy + Math.sin(a) * d];
      box(ctx, px, py, rnd() < 0.5 ? 2 : 1, 1, py < cy ? leaves[0] : leaves[2]);
    }
  }
  if (mood.crown[0] === "#")
    for (let i = 0; i < 11; i++) {
      const [x, y, r] = crown[i % crown.length];
      const px = Math.round((x + (rnd() - 0.5) * r * 1.2) * w);
      const py = Math.round((y + (rnd() - 0.2) * r) * h);
      box(ctx, px, py, 3, 3, tint(mix(mood.crown, "#5a1c14", 0.6)));
      box(ctx, px, py, 2, 2, tint(mood.crown));
      box(ctx, px, py, 1, 1, tint(mix(mood.crown, "#fff3dc", 0.65)));
    }
  return withOutline(canvas, mix(blooms ? "#7c4a58" : dark, mood.ink, 0.45));
}

/** What grows in the grass, `[dx, dy, w, h, tone]` from its foot; tone 0 is its own colour, 1 its green, 2 the light. */
const PLANTS = {
  flower: [[0, -2, 1, 4, 1], [-1, -3, 3, 1, 0], [0, -4, 1, 3, 0], [0, -3, 1, 1, 2]],
  tulip: [[0, -3, 1, 5, 1], [-1, -2, 1, 2, 1], [-1, -6, 3, 2, 0], [-1, -7, 1, 1, 0], [1, -7, 1, 1, 0], [-1, -6, 1, 1, 2]],
  shroom: [[0, -1, 1, 3, 2], [-2, -2, 5, 1, 0], [-1, -3, 3, 1, 0], [0, -3, 1, 1, 2]],
}; // prettier-ignore

/** The ground of the yard with the fence behind it. Its row `rail` is where everybody stands. */
export function paintGround(W, h, mood) {
  const rail = 16;
  const canvas = makeCanvas(W, rail + h);
  const ctx = canvas.getContext("2d");
  const rnd = seeded(5);
  const tint = (hex) => (mood.night ? moonlit(hex, 0.85) : mix(hex, mood.sky[4], 0.12));
  const wood = WOOD.map(tint);
  const snow = mood.snow ? (mood.night ? moonlit("#ffffff", 0.5) : "#ffffff") : null;
  for (const y of [4, 9]) {
    box(ctx, 0, y, W, 3, wood[2]);
    box(ctx, 0, y, W, 1, wood[0]);
    box(ctx, 0, y + 2, W, 1, wood[4]);
    if (snow) box(ctx, 0, y - 1, W, 1, snow);
  }
  for (let x = 5; x < W; x += 21) {
    for (let dx = 0; dx < 4; dx++) box(ctx, x + dx, 1, 1, rail, wood[dx ? Math.min(4, dx + 1) : 0]);
    box(ctx, x + 1, 0, 2, 1, wood[0]);
    if (snow) box(ctx, x, -1, 4, 3, snow);
  }
  const [kind, ...colors] = mood.bloom || [];
  const bloom = colors.map(tint);
  for (let x = 0; x < W; x++) {
    const tuft = 1 + rnd() * 2 + (Math.sin(x * 0.7) + Math.sin(x * 0.29 + 1) > 1 ? 2 : 0);
    for (let y = 0; y < h + tuft; y++) {
      const f = (y - tuft) / h;
      box(
        ctx,
        x,
        rail - tuft + y,
        1,
        1,
        y < 1
          ? mood.bank[0]
          : pick([mood.bank[1], mood.bank[2], mix(mood.bank[2], mood.ink, 0.4)], clamp(f, 0, 1), x, y),
      );
    }
    if (kind && rnd() < 0.07) {
      const y = rail - rnd() * 3;
      const tones = [bloom[x % bloom.length], mood.bank[2], tint("#ffe9a3")];
      for (const [dx, dy, w, high, tone] of PLANTS[kind]) box(ctx, x + dx, y + dy, w, high, tones[tone]);
    }
  }
  return { canvas, rail };
}
