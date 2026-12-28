/* ====================================================================
   FAIR ART — the county fair around the great pig race
   --------------------------------------------------------------------
   Framework-free. The sky, the tents and the ferris wheel behind the fence,
   the crowd at it, the muddy track, and everything that lies about on it.
   All of it is painted once: by day in the light theme, by lantern light at
   nightfall in the dark one. The light comes from the upper left.
   ==================================================================== */

import { shade } from "../../pixelSprites.js";
import { bayer } from "../../pixelArt.js";
import {
  TAU,
  ball,
  box,
  clamp,
  fractal,
  makeCanvas,
  paintPixels,
  pack,
  pick,
  ramp,
  rasterise,
  rgb,
  seeded,
  valueNoise,
  withOutline,
} from "../../scene/pixelTools.js";
import { oneCloud } from "../../scene/sky.js";
import { BARN, LEAF, STRAW, TIN, TRIM, WOOD } from "../palette.js";
import { figure } from "./figure.js";

/** One colour pulled towards another. */
const mix = (hex, other, f) =>
  `#${rgb(hex)
    .map((v, i) => Math.round(v + (rgb(other)[i] - v) * f))
    .map((v) => v.toString(16).padStart(2, "0"))
    .join("")}`;

const DAY = {
  sky: ["#5aa7e0", "#86c5ee", "#b5e0f4", "#e4f3ee", "#fdf0cf"],
  sun: ["#fffdf0", "#fff1b8"],
  cloud: ["#ffffff", "#f4f8fb", "#dbe8f1", "#bfd3e3", "#a9c3d8"],
  hills: ["#a9cfa0", "#8dbd86", "#74aa6d"],
  mud: ["#cc9b66", "#b8834f", "#a16d40", "#895832", "#714527", "#5a351d", "#472815"],
  chalk: "#f6e8cc",
  water: ["#f2fbfd", "#a3d6ec", "#6fb3d8", "#4f8ab4"],
  glow: ["#e6bd86", "#dbab72"],
  dim: (hex) => hex,
  far: (hex) => mix(hex, "#cfe6ee", 0.34),
  lamp: null,
};
const DUSK = {
  sky: ["#1d2250", "#3c3473", "#74508a", "#c26d78", "#f59a5f", "#ffc77d"],
  sun: ["#fff3c4", "#ffd98a"],
  cloud: ["#f7a98a", "#cf7f8c", "#9b6591", "#6d4f86", "#4d3f77"],
  hills: ["#5d4a7c", "#4a3f6f", "#393461"],
  mud: ["#a57a62", "#86604f", "#6d4c44", "#583c3b", "#462f33", "#37252c", "#2b1c25"],
  chalk: "#e3cba6",
  water: ["#ffc58c", "#8a5f93", "#54488a", "#393368"],
  glow: ["#ffcf87", "#d89c60"],
  dim: (hex) => mix(hex, "#3a2a5c", 0.24),
  far: (hex) => mix(hex, "#4a3a70", 0.5),
  lamp: ["#fff3c4", "#ffcf6b", "#ff9d3c"],
};
export const fairLight = (night) => (night ? DUSK : DAY);

/* ---- behind the fence ---- */

/** The sky, `h` high, with a few clouds; the sun stands in the upper left. */
export function paintSky(W, h, P) {
  const canvas = makeCanvas(W, h);
  const ctx = canvas.getContext("2d");
  const sky = ramp(P.sky, 13);
  const disc = ramp(P.sun, 3);
  const sun = { x: Math.round(W * 0.16), y: Math.round(h * 0.34), r: Math.max(4, Math.round(h * 0.13)) };
  paintPixels(ctx, W, h, (x, y) => {
    const d = Math.hypot(x - sun.x, y - sun.y);
    if (d <= sun.r) return pick(disc, d / sun.r, x, y);
    return pick(sky, y / h + Math.max(0, 1 - (d - sun.r) / (h * 0.8)) ** 2 * 0.3, x, y);
  });
  const rnd = seeded(23);
  for (const [f, y, w] of [[0.34, 0.02, 34], [0.62, 0.16, 26], [0.86, 0, 40]]) // prettier-ignore
    ctx.drawImage(oneCloud(w, P.cloud, rnd), Math.round(W * f - w / 2), Math.round(h * y));
  return canvas;
}

/** A striped tent, `w` wide, with a pennant on top. */
function tent(ctx, x, base, w, h, [light, dark], P) {
  const wall = Math.round(h * 0.42);
  const roof = h - wall;
  const mid = x + w / 2;
  for (let j = 0; j < h; j++) {
    const up = j < roof ? j / roof : 1;
    const half = j < roof ? (w / 2) * (0.06 + 0.94 * up ** 1.35) : w / 2 - 1.5;
    for (let i = Math.ceil(-half); i < half; i++) {
      const at = i / half;
      const stripe = Math.floor((at * 0.5 + 0.5) * 8) % 2;
      const tone = shade(stripe ? light : dark, -0.05 - (at + 1) * 0.11 - (j >= roof ? 0.08 : 0));
      box(ctx, mid + i, base - h + j, 1, 1, tone);
    }
  }
  for (let i = 0; i < w; i++) box(ctx, x + i, base - wall - 1, 1, 1 + (Math.floor(i / 2) % 2), TRIM); // the valance
  box(ctx, mid - 3, base - wall + 4, 6, wall - 4, shade(dark, -0.55)); // the way in
  box(ctx, mid - 1, base - h - 7, 1, 8, P.far(WOOD[3]));
  box(ctx, mid, base - h - 7, 5, 2, light);
  box(ctx, mid, base - h - 5, 3, 1, dark);
}

/** Trees, tents and stalls, `w` wide, that go on at their other side. Where the ferris wheel stands is `wheel`. */
export function paintGrounds(w, h, P) {
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext("2d");
  const rnd = seeded(8);
  const { far } = P;
  const hills = ramp(P.hills, 6);
  const top = (x) => Math.round(h - 13 - 4 * Math.sin((x / w) * TAU + 1) - 2.5 * Math.sin((x / w) * TAU * 3));
  paintPixels(ctx, w, h, (x, y) => (y < top(x) ? 0 : pick(hills, (y - top(x)) / 14, x, y)));
  const leaves = [LEAF[1], LEAF[2], LEAF[3], LEAF[4]].map(far);
  for (let k = 0; k < 12; k++) {
    const x = Math.round((k / 12) * w + rnd() * 16);
    const r = 5 + Math.round(rnd() * 4);
    for (const [dx, dy, dr] of [[0, -r, r], [-r + 1, -r * 0.4, r - 2], [r - 1, -r * 0.5, r - 2]]) // prettier-ignore
      ball(ctx, Math.round(x + dx), Math.round(h - 5 - r * 0.4 + dy), Math.max(3, Math.round(dr)), leaves, -1);
  }
  tent(ctx, Math.round(w * 0.08), h, 50, 34, [far("#fff3dc"), far(BARN[1])], P);
  tent(ctx, Math.round(w * 0.3), h, 24, 21, [far("#ffe08a"), far("#3f8fb5")], P);
  tent(ctx, Math.round(w * 0.72), h, 30, 24, [far("#fff3dc"), far("#55a23c")], P);
  tent(ctx, Math.round(w * 0.86), h, 22, 18, [far("#ffe08a"), far("#c9592f")], P);
  if (P.lamp)
    for (const [x, y] of [[0.08, 18], [0.3, 11], [0.72, 13], [0.86, 10]]) // prettier-ignore
      for (let k = 0; k < 5; k++) box(ctx, Math.round(w * x) + 3 + k * 5, h - y, 1, 1, P.lamp[k % 2]);
  return { canvas, wheel: Math.round(w * 0.52) };
}

/** The ferris wheel, in the 12 positions of a quarter turn. */
export function paintWheel(r, P) {
  const size = r * 2 + 13;
  const mid = (size - 1) / 2;
  const [rim, spoke] = [P.far(TIN[0]), P.far(TIN[2])];
  const cabins = [BARN[1], "#ffc93c"].map(P.far); // two colours in turns: after a quarter turn the wheel looks the same again
  return Array.from({ length: 12 }, (_, f) => {
    const canvas = makeCanvas(size, size);
    const ctx = canvas.getContext("2d");
    const turn = (f / 12) * (TAU / 4);
    for (let k = 0; k < 8; k++)
      for (let d = 0; d < r; d += 0.7)
        box(ctx, mid + Math.cos(turn + (k * TAU) / 8) * d, mid + Math.sin(turn + (k * TAU) / 8) * d, 1, 1, spoke);
    for (const q of [r, r * 0.55])
      for (let a = 0; a < TAU; a += 0.6 / q) box(ctx, mid + Math.cos(a) * q, mid + Math.sin(a) * q, 1, 1, rim);
    for (let k = 0; k < 8; k++) {
      const x = Math.round(mid + Math.cos(turn + (k * TAU) / 8) * r);
      const y = Math.round(mid + Math.sin(turn + (k * TAU) / 8) * r);
      const color = cabins[k % 2];
      box(ctx, x - 2, y + 1, 5, 1, shade(color, 0.3));
      box(ctx, x - 2, y + 2, 5, 3, color);
      box(ctx, x + 1, y + 2, 2, 3, shade(color, -0.25));
      box(ctx, x, y, 1, 1, rim);
      if (P.lamp) box(ctx, x - 1, y + 2, 2, 1, P.lamp[0]);
    }
    return canvas;
  });
}

/** What the letters of the drawings stand for. */
export const PAINT = {
  W: "#fffaf0",
  w: "#dcc9ab",
  K: "#2b180e",
  R: "#e0452f",
  r: "#a02c20",
  Y: "#ffc93c",
  y: "#d9922a",
  P: "#fcb9b1",
  p: "#dd7f87",
  B: "#a86c3e",
  b: "#6f4424",
  G: "#b3aaa2",
  g: "#77706a",
  O: "#f29a45",
  o: "#c76a24",
  E: "#7ccf4f",
  e: "#3f8f43",
};

/** Who watches the race: at ease, and beside themselves. They stand behind the fence, facing us. */
// prettier-ignore
export const FANS = {
  hen: [
    ["    R R    ", "    RRR    ", "   WWWWW   ", "  WWWWWWW  ", "  WKWWWKW  ", "  WWYYYWW  ", "  WWYyYWW  ", "  WWRRRWW  ", " WWWWRWWWW ", "WWWWWWWWWWW", "WwWWWWWWWwW", " wwWWWWWww ", " wwwwwwwww "],
    ["    R R    ", "W   RRR   W", "WW WWWWW WW", "WWWWWWWWWWW", " wWKWWWKWw ", "  WWYYYWW  ", "  WWrrrWW  ", "  WWYYYWW  ", "  WWRRRWW  ", "  WWWRWWW  ", "  WWWWWWW  ", "  wWWWWWw  ", "  wwwwwww  "],
  ],
  cow: [
    ["Y           Y", "YY  BBBBB  YY", " yWWBBBBBWWy ", "bbBWWBBBWWBbb", " bBWWWBWWWBb ", "  BKWWWWWKB  ", "  BWWWWWWWB  ", "   WWWWWWW   ", "  PPPPPPPPP  ", "  PpPPPPPpP  ", "  PPPPPPPPP  ", "   ppPPPpp   ", "    ppppp    "],
    ["Y           Y", "YY  BBBBB  YY", " yWWBBBBBWWy ", "bbBWWBBBWWBbb", " bBWWWBWWWBb ", "  BKWWWWWKB  ", "  BWWWWWWWB  ", "   WWWWWWW   ", "  PPPPPPPPP  ", "  PpPPPPPpP  ", "   PPPPPPPP  ", "    ppPPPppe ", "     ppppp ee"],
  ],
  sheep: [
    ["    WWWWW    ", "  WWWWWWWWW  ", " WWWWWWWWWWW ", " WWWGGGGGWWW ", "ggWGGGGGGGWgg", " gGGKGGGKGGg ", "   GGGGGGG   ", "   GGgGgGG   ", "    GGGGG    ", "   WWGGGWW   ", " WWWWWWWWWWW ", " WWwWWWWWwWW ", " wWWWwWwWWWw "],
    ["    WWWWW    ", "  WWWWWWWWW  ", " WWWWWWWWWWW ", " WWWGGGGGWWW ", "ggWGGGGGGGWgg", " gGGKGGGKGGg ", "   GGGGGGG   ", "   GGgGgGG   ", "    GrrrG    ", "   WWGpGWW   ", " WWWWWWWWWWW ", " WWwWWWWWwWW ", " wWWWwWwWWWw "],
  ],
  piglet: [
    [" PP     PP ", " PpP   PpP ", " PpPPPPPpP ", " PPPPPPPPP ", " PKPPPPPKP ", " PPPpppPPP ", " PPpKpKpPP ", " PPPpppPPP ", "  PPPPPPP  ", " PPPPPPPPP ", " PPPPPPPPP ", " pPPPPPPPp "],
    [" PP     PP ", " PpP   PpP ", " PpPPPPPpP ", "PPPPPPPPPPP", "PPKPPPPPKPP", "PPPPpppPPPP", " PPpKpKpPP ", " PPPpppPPP ", "  PPrrrPP  ", " PPPPPPPPP ", " PPPPPPPPP ", " pPPPPPPPp "],
  ],
  cat: [
    [" O       O ", " OO     OO ", " OpOOOOOpO ", " OOOoOoOOO ", " OEKOOOEKO ", " OOOOpOOOO ", " WWWKWKWWW ", "  WWWWWWW  ", "  OOWWWOO  ", " OOOWWWOOO ", " OoOWWWOoO ", " OOOWWWOOO "],
    [" O       O ", " OO     OO ", " OpOOOOOpO ", " OOOoOoOOO ", "WOEKOOOEKOW", "OOOOOpOOOOO", "OWWWrrrWWWO", "  WWWpWWW  ", "  OOWWWOO  ", " OOOWWWOOO ", " OoOWWWOoO ", " OOOWWWOOO "],
  ],
  duck: [
    ["           ", "   eeeee   ", "  eEEeeee  ", "  eKeeeKe  ", "  eYYYYYe  ", "  YYYYYYY  ", "   yyyyy   ", "   WWWWW   ", "  bBBBBBb  ", " wBBBBBBBw ", " wwBBBBBww ", " wwwBBBwww "],
    ["   eeeee   ", "  eEEeeee  ", "  eKeeeKe  ", "  eYYYYYe  ", "  YYYYYYY  ", "   YrrrY   ", "w  yyyyy  w", "ww WWWWW ww", " wbBBBBBbw ", "  BBBBBBB  ", " wwBBBBBww ", " wwwBBBwww "],
  ],
  donkey: [
    [" GG     GG ", " GpG   GpG ", " GpG   GpG ", "  GGgggGG  ", "  GGGGGGG  ", "  GKGGGKG  ", "  GGGGGGG  ", "  WWWWWWW  ", "  WKWWWKW  ", "  WWWWWWW  ", "   WWKWW   ", "  GGGGGGG  ", " GGGGGGGGG "],
    [" GG        ", " GpG  GGGG ", " GpG GpppG ", "  GGgggGG  ", "  GGGGGGG  ", "  GKGGGKG  ", "  GGGGGGG  ", "  WWWWWWW  ", "  WKWWWKW  ", "  WWrrrWW  ", "   WpppW   ", "  GGGGGGG  ", " GGGGGGGGG "],
  ],
  chicks: [
    ["             ", "             ", "             ", "             ", "             ", "  YYY   YYY  ", " YKYKY YKYKY ", " YYoYY YYoYY ", " YYYYY YYYYY ", " yYYYy yYYYy ", "  yyy   yyy  "],
    ["             ", "             ", "             ", "  YYY        ", " YKYKY       ", " YYoYY  YYY  ", " YYYYY YKYKY ", " yYYYy YYoYY ", "  yyy  YYYYY ", "       yYYYy ", "        yyy  "],
  ],
};
const KINDS = Object.keys(FANS);
export const FAN = { hen: 0, cow: 1, sheep: 2, piglet: 3, cat: 4, duck: 5, donkey: 6, chicks: 7 };
/** Everybody in the crowd as [calm, cheering] pictures. */
export function paintCrowd(P) {
  const colors = tinted(PAINT, P);
  return KINDS.map((kind) =>
    FANS[kind].map((rows) =>
      withOutline(rasterise(rows, colors), P.dim(kind === "sheep" || kind === "donkey" ? "#4a413c" : "#5a3018")),
    ),
  );
}
/** Colours in the light of the fair. */
export const tinted = (colors, P) => Object.fromEntries(Object.entries(colors).map(([k, hex]) => [k, P.dim(hex)]));

export const PARTY = ["#e0452f", "#ffc93c", "#3f9fd0", "#7ccf4f", "#f07fb0", "#fffaf0"];
/** Balloons, one of each colour. */
export const paintBalloons = (P) =>
  PARTY.slice(0, 5).map((color) => {
    const c = P.dim(color);
    const canvas = makeCanvas(7, 9);
    ball(canvas.getContext("2d"), 3, 3, 3, [shade(c, 0.35), c, c, shade(c, -0.28)], -1);
    box(canvas.getContext("2d"), 3, 7, 1, 1, shade(c, -0.35));
    box(canvas.getContext("2d"), 1, 2, 1, 1, "#ffffff");
    return withOutline(canvas, shade(c, -0.55));
  });

/** Two fields of the fence, 64 wide, with pennants on a line. At dusk a lantern hangs on every second post. */
export function paintFence(P) {
  const canvas = makeCanvas(64, 13);
  const ctx = canvas.getContext("2d");
  const tones = [TRIM, "#eadbbd", "#c9b48f", "#8f7755"].map(P.dim);
  const gap = P.dim("#5a3f28");
  for (const y of [2, 7]) {
    box(ctx, 0, y, 64, 3, tones[1]);
    box(ctx, 0, y, 64, 1, tones[0]);
    box(ctx, 0, y + 2, 64, 1, tones[2]);
    box(ctx, 0, y + 3, 64, 1, gap);
    for (const x of [6, 25, 39, 54]) box(ctx, x + (y % 3), y + 1, 4, 1, tones[2]);
  }
  for (const left of [18, 50])
    for (let k = 0; k < 4; k++) {
      const color = P.dim(PARTY[(k + (left > 30 ? 2 : 0)) % 5]);
      const x = (left + 2 + k * 7) % 64;
      const y = 3 + [0, 1, 1, 0][k];
      box(ctx, x, y, 5, 1, shade(color, 0.3));
      box(ctx, x, y + 1, 5, 1, color);
      box(ctx, x + 1, y + 2, 3, 1, color);
      box(ctx, x + 2, y + 3, 1, 1, shade(color, -0.2));
    }
  for (const x of [13, 45]) {
    box(ctx, x, 0, 5, 12, tones[1]);
    box(ctx, x, 0, 1, 12, tones[0]);
    box(ctx, x + 3, 0, 2, 12, tones[2]);
    box(ctx, x, 0, 5, 1, tones[0]);
    box(ctx, x + 5, 1, 1, 11, gap);
    box(ctx, x + 2, 9, 1, 1, tones[3]);
  }
  if (P.lamp) {
    box(ctx, 14, 2, 3, 1, "#4a2f22");
    box(ctx, 13, 3, 5, 5, "#4a2f22");
    box(ctx, 14, 4, 3, 3, P.lamp[1]);
    box(ctx, 14, 4, 2, 2, P.lamp[0]);
  }
  return canvas;
}

/* ---- the track ---- */

/** Where the posts between the j-th lane and the next one stand: at `x`, and then again and again. Many lanes have fewer. */
export const postsAt = (j, lanes) => {
  if (j > lanes - 2 || (lanes > 7 && j % 2)) return null;
  const every = lanes > 5 ? 256 : 128;
  return { x: (70 + j * 101) % every, every };
};
/** What stands there: by day a striped pole with a pennant (in two moments of the wind), at dusk a lantern. */
export function paintPosts(P) {
  const wood = [TRIM, "#e0452f"].map(P.dim);
  if (P.lamp) {
    const canvas = makeCanvas(9, 19);
    const ctx = canvas.getContext("2d");
    box(ctx, 4, 8, 2, 11, "#5a3a26");
    box(ctx, 4, 8, 1, 11, "#8d6040");
    box(ctx, 3, 0, 3, 1, "#3a241a");
    box(ctx, 1, 1, 7, 8, "#3a241a");
    box(ctx, 2, 2, 5, 6, P.lamp[2]);
    box(ctx, 2, 2, 4, 4, P.lamp[1]);
    box(ctx, 3, 3, 2, 3, P.lamp[0]);
    return [[canvas, canvas]];
  }
  return PARTY.slice(0, 5).map((color) =>
    [0, 1].map((f) => {
      const canvas = makeCanvas(11, 17);
      const ctx = canvas.getContext("2d");
      for (let k = 0; k < 6; k++) box(ctx, 8, 2 + k * 2.5, 2, 3, wood[k % 2]);
      box(ctx, 7, 0, 3, 2, P.dim("#ffc93c"));
      for (let k = 0; k < 7; k++) {
        const high = Math.max(1, 6 - k * 0.8);
        const y = 2 + k * 0.4 + (f ? (k % 4 > 1 ? 1 : 0) : k % 5 > 2 ? -1 : 0);
        box(ctx, 7 - k, y, 1, high, shade(P.dim(color), k % 3 === 2 ? -0.12 : 0.05));
      }
      return withOutline(canvas, P.dim("#5a3018"));
    }),
  );
}

/** Where there is room below a lane, the meadow has come back: `[{lane, from, to}]`, from one row to another. */
export const lawnsOf = (feet, H) =>
  feet
    .map((f, lane) => ({ lane, from: f + 9, to: lane < feet.length - 1 ? feet[lane + 1] - 14 : H + 6 }))
    .filter(({ from, to }) => to - from >= 16);

/**
 * The track, `w` wide (it goes on at its other side), from the fence at `top` down to `H`.
 * @param {number[]} feet The rows the pigs run in: that is where the mud is deepest.
 */
export function paintTrack(w, H, top, feet, P) {
  const canvas = makeCanvas(w, H);
  const ctx = canvas.getContext("2d");
  const fine = valueNoise(seeded(9), 32);
  const wide = valueNoise(seeded(4), 8);
  const mud = [...P.glow, ...P.mud].map((hex) => pack(...rgb(hex)));
  const gap = feet.length > 1 ? feet[1] - feet[0] : 60;
  // the lanterns: on every second post of the fence, and between the lanes
  const lamps = P.lamp ? [0, 64, 128, 192].map((x) => [x + 15, top, 27, 17]) : [];
  if (P.lamp)
    feet.forEach((f, j) => {
      const row = postsAt(j, feet.length);
      if (row) for (let at = row.x; at < w; at += row.every) lamps.push([at, f + 3, 44, 19]);
    });
  let near = [];
  paintPixels(ctx, w, H, (x, y) => {
    if (y < top) return 0;
    if (!x) near = lamps.filter(([, ly, , ry]) => Math.abs(y - ly) < ry);
    let wet = 0;
    let lane = 0;
    for (const f of feet) {
      wet = Math.max(wet, 1 - Math.abs(y - f + 2.5) / Math.min(9, gap * 0.36));
      if (y > f + 4) lane++;
    }
    let light = 0;
    for (const [lx, ly, rx, ry] of near) {
      const dx = Math.abs(x - lx);
      light += Math.max(0, 1 - Math.hypot(Math.min(dx, w - dx) / rx, (y - ly) / ry));
    }
    const n = fractal(fine, (x / w) * 32, y / 3.1, 3) - 0.5 + (wide((x / w) * 8, y / 13) - 0.5) * 0.5;
    const dark = 0.34 + n * 0.5 + wet * 0.27 + (lane % 2 ? 0.05 : -0.02) + Math.max(0, 1 - (y - top) / 5) * 0.24;
    return pick(mud, clamp(dark - Math.min(1, light) * (0.2 + dark * 0.85), 0.02, 1), x, y);
  });
  const rnd = seeded(31);
  const tone = (i) => P.mud[i];
  // clods and stones, each with a light and a dark side
  for (let k = 0; k < (w * (H - top)) / 150; k++) {
    const x = Math.floor(rnd() * w);
    const y = Math.floor(top + 3 + rnd() * (H - top - 4));
    const s = rnd() < 0.25 ? 3 : 2;
    box(ctx, x, y + 1, s, 1, tone(5));
    box(ctx, x, y, s, 1, tone(rnd() < 0.5 ? 0 : 1));
  }
  // the prints of many small hooves
  for (const f of feet)
    for (let x = rnd() * 5; x < w - 3; x += 4 + rnd() * 5) {
      const y = f - 5 + rnd() * 6;
      box(ctx, x, y, 2, 1, tone(6));
      box(ctx, x, y + 1, 2, 1, tone(2));
    }
  const grass = [LEAF[1], LEAF[2], LEAF[3]].map(P.dim);
  const lawns = lawnsOf(feet, H);
  const green = LEAF.map((hex) => pack(...rgb(P.dim(hex))));
  for (const { from, to } of lawns) {
    const edge = (x, side) => 1 + wide((x / w) * 8, side) * 3 + fine((x / w) * 32 * 2, side) * 2;
    paintPixels(ctx, w, H, (x, y) => {
      const deep = Math.min(y - from - edge(x, 1), to - y - edge(x, 4));
      if (deep < 0) return 0;
      if (deep < 1.2) return green[4];
      // mown in stripes for the great day
      const stripe = Math.floor((x + (y - from) * 0.6) / 32) & 1 ? 0.09 : -0.05;
      const n = fractal(fine, (x / w) * 32 * 2, y / 1.6, 2) - 0.5;
      return pick(green, 0.36 + n * 0.7 + stripe + 0.2 * Math.min(1, (y - from) / 50), x, y);
    });
    for (let k = 0; k < (w * (to - from)) / 260; k++) {
      const x = Math.floor(rnd() * (w - 8)) + 4;
      const y = from + 9 + rnd() * (to - from - 14);
      if (k % 3) tuft(ctx, x, y, grass, rnd);
      else {
        const petal = P.dim(["#fffaf0", "#ffd84d", "#f7a6c0"][Math.floor(rnd() * 3)]);
        for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) box(ctx, x + dx, y + dy, 1, 1, petal); // prettier-ignore
        box(ctx, x, y, 1, 1, P.dim("#e59a1f"));
      }
    }
  }
  // between two lanes: chalk, trodden away here and there, and tufts of grass
  feet.slice(0, -1).forEach((f, i) => {
    if (lawns.some(({ lane }) => lane === i)) return;
    const y = Math.round(f + 4);
    for (let x = 0; x < w; x++)
      if (fine((x / w) * 32 * 4, y) > 0.34)
        box(ctx, x, y, 1, 1, bayer(x, y) < 0.7 ? P.chalk : mix(P.chalk, tone(1), 0.4));
    for (let k = 0; k < w / 70; k++) tuft(ctx, Math.floor(rnd() * (w - 6)) + 2, y + 1, grass, rnd);
  });
  for (let k = 0; k < w / 9; k++) tuft(ctx, Math.floor(rnd() * (w - 5)) + 2, top + 1 + rnd() * 2, grass, rnd);
  return canvas;
}

/** A few blades of grass, standing at x/y. */
export function tuft(ctx, x, y, tones, rnd) {
  for (let i = -2; i <= 2; i++) {
    const h = 1 + Math.round(rnd() * 2) + (i === 0 ? 1 : 0);
    box(ctx, x + i, y - h, 1, h, tones[(i + 3) % 3]);
  }
}

/** A puddle, `w` wide, that mirrors the sky. */
export function paintPuddle(w, P, seed = 3) {
  const h = 9;
  const canvas = makeCanvas(w, h);
  const noise = valueNoise(seeded(seed), 16);
  const water = P.water.map((hex) => pack(...rgb(hex)));
  const [rim, bank] = [P.mud[6], P.mud[1]].map((hex) => pack(...rgb(hex)));
  const inside = (x, y) => {
    const dx = (x + 0.5 - w / 2) / (w / 2 - 1);
    const dy = (y + 0.5 - h / 2) / (h / 2 - 0.6);
    return dx * dx + dy * dy + (noise(x / 5, y / 3) - 0.5) * 0.5 < 0.86;
  };
  paintPixels(canvas.getContext("2d"), w, h, (x, y) => {
    if (!inside(x, y)) return inside(x, y - 1) ? bank : 0;
    if (!inside(x, y - 1) || !inside(x - 1, y - 1)) return rim;
    if (y < h * 0.6 && noise(x / 5 + 7, y * 1.6) > 0.7) return water[0]; // the sky in it
    return pick(water, 0.42 + (y / h) * 0.4 + (noise(x / 9, y / 2) - 0.5) * 0.7, x, y);
  });
  return canvas;
}

/** A bale of straw across the lane: its end, and its top going back. */
export function paintBale(P) {
  const canvas = makeCanvas(12, 14);
  const ctx = canvas.getContext("2d");
  const straw = STRAW.map(P.dim);
  const rnd = seeded(12);
  for (let y = 0; y < 6; y++)
    for (let x = 0; x < 9; x++) {
      const r = rnd();
      box(ctx, x + 2 - Math.round(y * 0.3), y, 1, 1, straw[r < 0.3 ? 0 : r < 0.92 ? 1 : 2]);
    }
  for (let y = 6; y < 14; y++)
    for (let x = 0; x < 10; x++) {
      const r = rnd();
      box(ctx, x, y, 1, 1, straw[clamp((x > 7 ? 3 : y > 11 ? 3 : 2) + (r < 0.25 ? -1 : r > 0.88 ? 1 : 0), 0, 4)]);
    }
  box(ctx, 0, 6, 10, 1, straw[1]);
  for (const x of [2, 7]) {
    box(ctx, x, 6, 1, 8, P.dim("#c4422f"));
    box(ctx, x + 1, 1, 1, 5, P.dim("#e0452f"));
  }
  return withOutline(canvas, straw[4]);
}

/* ---- what lies, stands and creeps about ---- */

// prettier-ignore
const PROPS = {
  apple: ["    b   ", "   bEE  ", " RRbRR  ", "RWWRRRR ", "RWRRRRRr", "RRRRRRRr", "RRRRRRrr", " RRRRrr ", "  rrrr  "],
  core: ["   b  ", " RRRr ", "  WW  ", "  Ww  ", "  WW  ", " RRrr "],
  carrot: [" E e E ", " EeEeE ", "  eEe  ", " OOOOO ", "OWOOOOo", "OWOOOOo", "OOOOoOo", " OoOOo ", " OOOOo ", "  OOo  ", "  oOo  ", "   o   "],
  chick: [" YYY  ", "YKYKy ", "YoYYy ", "YYYYyy", "wYYYyy", " yyyy ", "  o o "],
  snail: ["          K  K", "          P  P", "   BBBB   P P ", "  BOOOOB  PPP ", " BOObbOOB PKPp", " BObOObOBPPPPp", " BObObbOBPPPp ", " BOObOOOBPPPp ", "PPBOOOOBPPPPp ", "ppPPPPPPPPPp  "],
};
/** The mole of the farm with its helmet: just looking, and having a good time. */
// prettier-ignore
export const MOLE = [
  ["    YYYYY    ", "   YYyyyYY   ", "  YYYyLyYYY  ", "  YYYyyyYYY  ", " yyyyyyyyyyy ", "  MMMMMMMMM  ", "  MWKMMMWKM  ", "  MMMPPPMMM  ", "  MMPPPPPMM  ", "  mMMPpPMMm  ", "PPmMMKKKMmPP ", "PPPmmMMMmPPP "],
  ["    YYYYY    ", "   YYyyyYY   ", "  YYYyLyYYY  ", "  YYYyyyYYY  ", " yyyyyyyyyyy ", "  MMMMMMMMM  ", "  MKMMMMKMM  ", "  KMKPPKMKM  ", "  MMPPPPPMM  ", "  mMMPpPMMm  ", "PPmMMMKKMmPP ", "PPPmmMMMmPPP "],
];
/** Everything small, in the light of the fair, with a line around it. */
export function paintProps(P) {
  const colors = { ...PAINT, M: "#6b5468", m: "#4b394c", L: "#fffbe0" };
  const paint = (rows, line = "#4a2413") => withOutline(rasterise(rows, tinted(colors, P)), P.dim(line));
  return {
    apple: paint(PROPS.apple),
    core: paint(PROPS.core),
    carrot: paint(PROPS.carrot),
    chick: paint(PROPS.chick),
    snail: paint(PROPS.snail),
    mole: MOLE.map((rows) => paint(rows, "#2e2230")),
    hill: paintHill(P),
    straw: strawBalls(P),
  };
}

/** Freshly dug earth. */
function paintHill(P) {
  const canvas = makeCanvas(23, 8);
  const ctx = canvas.getContext("2d");
  const rnd = seeded(5);
  for (let y = 0; y < 8; y++)
    for (let x = 0; x < 23; x++) {
      const high = 8 * (1 - ((x - 11) / 11.5) ** 2) - rnd() * 1.6;
      if (8 - y > high) continue;
      const lit = (11 - x) / 26 + (high - 8 + y) / -14 + rnd() * 0.5;
      box(ctx, x, y, 1, 1, P.mud[lit > 0.42 ? 1 : lit > 0.12 ? 3 : lit > -0.25 ? 4 : 5]);
    }
  return canvas;
}

/** A ball of loose straw, in four turns. */
const strawBalls = (P) =>
  [0, 1, 2, 3].map((turn) => {
    const canvas = makeCanvas(15, 15);
    const ctx = canvas.getContext("2d");
    const rnd = seeded(77);
    const straw = STRAW.map(P.dim);
    for (let k = 0; k < 70; k++) {
      const a = rnd() * TAU + (turn * TAU) / 16;
      const r = Math.sqrt(rnd()) * 6;
      const bend = rnd() * TAU;
      const x = 7 + Math.cos(a) * r;
      const y = 7 + Math.sin(a) * r;
      const tone = straw[clamp(Math.floor(1 + (x + y - 10) / 5 + rnd() * 1.4), 0, 4)];
      for (let j = -1; j < 2; j++) box(ctx, x + Math.cos(bend) * j, y + Math.sin(bend) * j, 1, 1, tone);
    }
    return withOutline(canvas, straw[4]);
  });

// prettier-ignore
const ROOSTER = [
  ["      RR RR           ", "     RRRRRRR          ", "     RRWWWRR       e  ", "    WWWWWWW      eEe  ", "    WKWWWWW     eEEe  ", "  YYWWWWWWW    eEEe e ", " YYYWWWWWWW   eEEe eEe", "  yyRWWWWWW   eEEeeEe ", "   RRrWWWWWW WeEEeEEe ", "   RRWWWWWWWWWWeEEEe  ", "    wWWWWWWWWWWWeEe   ", "    CCcCCWWWWWWWWe    ", "    CcccCWwwwWWWWW    ", "    CCcCCwWWWwWWWw    ", "    WWWWWwWWWWwWww    ", "     WWWWWwwwwWWw     ", "     wWWWWWWWWWw      ", "      wwWWWWwww       ", "        wwwww         ", "        y   y         ", "        Y   Y         ", "       YYY YYY        "],
  ["                      ", "                      ", "      RR RR           ", "     RRRRRRR       e  ", "     RRWWWRR     eEe  ", "    WWWWWWW     eEEe  ", "    WKWWWWW    eEEe e ", "  YYWWWWWWW   eEEe eEe", " YYYWWWWWWW   eEEeeEe ", "  yyRWWWWWW  WeEEeEEe ", "   RRrWWWWWWWWWeEEEe  ", "   RRWWWWWWWWWWWeEe   ", "    CCcCCWWWWWWWWe    ", "    CcccCWwwwWWWWW    ", "    CCcCCwWWWwWWWw    ", "     WWWWwWWWWwWw     ", "     wWWWWwwwwWWw     ", "      wwWWWWwww       ", "        wwwww         ", "        y   y         ", "        Y   Y         ", "       YYY YYY        "],
];
// prettier-ignore
const CAMERA = ["        YYYY", "        yyyy", "         b  ", "    KKKKKbK ", "  ggKbBbBKKK", " gGgKBbBbKKK", "KKGgKbBbBKKK", "KWGgKBbBbKKK", " gGgKbBbBKKK", "  ggKKKKKKK ", "       bb   ", "      b bb  ", "      b  b  ", "     b   bb ", "     b    b ", "    b     bb", "    b      b"];

/** The judge, who is a rooster (upright, and behind his camera), and the camera on its three legs. They look to the left. */
export function paintJudge(P) {
  const colors = tinted({ ...PAINT, C: "#3f9fd0", c: "#2b739f", K: "#3b2a22" }, P);
  return {
    rooster: ROOSTER.map((rows) => withOutline(rasterise(rows, colors), P.dim("#5a3018"))),
    camera: withOutline(rasterise(CAMERA, colors), P.dim("#2b180e")),
    flags: Array.from({ length: 8 }, (_, f) => paintFlag(f / 8, P)),
  };
}

/** The chequered flag on its pole, at one moment of the wind. */
function paintFlag(f, P) {
  const canvas = makeCanvas(18, 21);
  const ctx = canvas.getContext("2d");
  for (let x = 0; x < 15; x++) {
    const wave = Math.round(Math.sin((x / 13 - f) * TAU) * (0.4 + x * 0.09));
    for (let y = 0; y < 9; y++)
      box(
        ctx,
        2 + x,
        2 + y + wave,
        1,
        1,
        P.dim((Math.floor(x / 3) + Math.floor(y / 3)) % 2 ? "#3b2a22" : wave < 0 ? "#fffaf0" : "#e2d3b8"),
      );
  }
  box(ctx, 1, 1, 1, 20, P.dim(WOOD[2]));
  box(ctx, 1, 0, 1, 1, P.dim("#ffc93c"));
  return canvas;
}

/* ---- on the glass of the camera ---- */

/**
 * A splash of mud on the glass, about `size` across: flat, with a wet rim, fingers in all directions, and tears.
 * @returns {HTMLCanvasElement} `size * 1.6` wide and `size * 2` high, the middle of the splash at 0.36 of its height.
 */
export function paintSplat(size, seed) {
  const [w, h] = [Math.round(size * 1.6), Math.round(size * 2)];
  const canvas = makeCanvas(w, h);
  const rnd = seeded(seed);
  const [mx, my, r] = [w / 2, h * 0.36, size * 0.4];
  const fingers = Array.from({ length: 9 }, (_, k) => ({
    a: (k + rnd() * 0.7) * (TAU / 9),
    far: 1.12 + rnd() * 0.55,
    wide: 0.17 + rnd() * 0.14,
  }));
  const blobs = fingers
    .filter((_, k) => k % 3)
    .map(({ a, far }) => [
      mx + Math.cos(a) * r * (far + 0.32),
      my + Math.sin(a) * r * (far + 0.24),
      size * (0.03 + rnd() * 0.05),
    ]);
  const tears = [0, 1, 2].map(() => [mx + (rnd() - 0.5) * r * 1.6, r * (1.15 + rnd() * 1.5), 1.2 + rnd() * 1.2]);
  /** How deep in the mud a point is; not at all below 0. */
  const deep = (x, y) => {
    const d = Math.hypot(x - mx, y - my);
    const a = Math.atan2(y - my, x - mx);
    let edge = r * (0.94 + 0.09 * Math.sin(a * 3 + seed) + 0.05 * Math.sin(a * 7));
    for (const f of fingers) {
      const off = Math.abs(Math.atan2(Math.sin(a - f.a), Math.cos(a - f.a))) / f.wide;
      if (off < 1) edge = Math.max(edge, r * (0.9 + (f.far - 0.9) * Math.cos((off * Math.PI) / 2) ** 0.7));
    }
    let deepest = edge - d;
    for (const [bx, by, br] of blobs) deepest = Math.max(deepest, br - Math.hypot(x - bx, y - by));
    for (const [tx, long, tr] of tears)
      if (y > my)
        deepest = Math.max(
          deepest,
          tr + (y > my + long - 2 ? 0.8 : 0) - Math.hypot(x - tx, Math.max(0, y - my - long)),
        );
    return deepest;
  };
  const depth = Float32Array.from({ length: w * h }, (_, i) => deep((i % w) + 0.5, Math.floor(i / w) + 0.5));
  const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? -1 : depth[y * w + x]);
  const [shine, light, mud, dark, rim] = ["#f0d3a6", "#9b6a3f", "#6a4325", "#50301a", "#2c190e"].map((hex) =>
    pack(...rgb(hex)),
  );
  paintPixels(canvas.getContext("2d"), w, h, (x, y) => {
    if (at(x, y) <= 0) return 0;
    if (at(x + 1, y + 1) <= 0 || at(x, y + 1) <= 0) return rim;
    if (at(x - 1, y - 1) <= 0) return light;
    if (at(x - 2, y - 2) <= 0 && at(x, y) > 1.4 && (x + y * 3) % 7 < 3) return shine;
    return at(x + 3, y + 3) <= 0 ? dark : mud;
  });
  return canvas;
}

const COW = {
  fur: ["#fffaf0", "#f6ead4", "#dec9a8", "#b89a76"],
  patch: ["#c98a55", "#a86c3e", "#8a5330", "#643a21"],
  nose: ["#ffdcd2", "#fcc3b6", "#eaa39b", "#c4767a"],
  tongue: ["#ffb9bb", "#f58d95", "#dd6c79", "#ad4a5c"],
  horn: ["#ffe9b0", "#f0c96a", "#c08f3c"],
  line: "#5a3018",
};
/** The picture of a cow that licks the glass: its size, and how far above its lower edge the tongue comes from and gets to. */
export const LICK = { w: 90, h: 78, frames: 7, low: 8, high: 66 };
/**
 * A cow leans in from the right and licks the glass, from below to above.
 * @param {number} f 0…1, how far the tongue is.
 */
export function paintLick(f, P) {
  const tone = Object.fromEntries(Object.entries(COW).map(([k, v]) => [k, [v].flat().map(P.dim)]));
  const mouth = [43, 59];
  const turn = 0.35 + f * 2.2; // the tip of the tongue goes round in front of the nose
  const tip = [30 - Math.sin(turn) * 24, 44 + Math.cos(turn) * 29];
  const bend = [(mouth[0] + tip[0]) / 2 - 9, (mouth[1] + tip[1]) / 2 + 9];
  const at = (q) => [0, 1].map((k) => mouth[k] * (1 - q) ** 2 + 2 * bend[k] * q * (1 - q) + tip[k] * q * q);
  // flat, and broadest near its end; what we see is its upper side
  const flat = [tone.tongue[1], tone.tongue[1], tone.tongue[1], tone.tongue[2]];
  const wide = (q) => 4.4 + 2 * Math.sin(Math.min(1, q * 1.25) * 1.9);
  const tongue = Array.from({ length: 9 }, (_, k) => ({
    from: [...at(k / 9), wide(k / 9)],
    to: [...at((k + 1) / 9), wide((k + 1) / 9)],
    tones: flat,
  }));
  const groove = Array.from({ length: 26 }, (_, k) => at(0.1 + k * 0.029)).map(([x, y]) => [
    x,
    y,
    1,
    1,
    tone.tongue[2],
  ]);
  const wet = [0.7, 0.76, 0.82, 0.88].map((q) => at(q)).map(([x, y]) => [x + 1, y - 3.4, 2, 1, tone.tongue[0]]);
  const look = Math.round(1 - f * 2);
  return figure(LICK.w, LICK.h, tone.line[0], [
    { limbs: [{ from: [55, 17, 2.4], to: [50, 7, 1.2], tones: tone.horn }] },
    { limbs: [{ from: [74, 50, 17], to: [98, 66, 26], tones: tone.fur }, { from: [74, 50, 17], to: [98, 66, 26], tones: tone.patch, only: (x, y) => Math.hypot(x - 86, y - 44) < 13 }] },
    { limbs: [{ from: [52, 57, 7], to: [42, 63, 4.6], tones: tone.fur }], edge: tone.fur[3] },
    { limbs: tongue, edge: tone.tongue[3], dots: [...groove, ...wet] },
    {
      limbs: [
        { from: [66, 28, 13.5], to: [50, 43, 11], tones: tone.fur },
        { from: [66, 28, 13.5], to: [50, 43, 11], tones: tone.patch, only: (x, y) => x + y * 0.35 > 72 || Math.hypot(x - 58, y - 28) < 7 },
      ],
      edge: tone.fur[3],
    },
    { limbs: [{ from: [44, 50, 10], to: [37, 52, 8.6], tones: tone.nose }], edge: tone.nose[3], dots: [[31, 48, 3, 3, tone.tongue[3]], [32, 47, 3, 1, tone.tongue[3]], [36, 60, 9, 1, tone.nose[3]]] },
    { limbs: [{ from: [71, 26, 4.4], to: [84, 33, 3.2], tones: tone.patch }, { from: [74, 28.5, 1.8], to: [81, 32, 1.4], tones: tone.nose }], edge: tone.patch[3] },
    { limbs: [{ from: [64, 15, 2.8], to: [62, 4, 1.4], tones: tone.horn }], edge: tone.line[0] },
    { dots: [[54, 26, 7, 7, "#fffaf0"], [53, 27, 1, 5, "#fffaf0"], [55 + look, 28 + look, 4, 4, "#2b180e"], [55 + look, 28 + look, 1, 1, "#ffffff"], [53, 24, 8, 2, tone.line[0]], [51, 23, 2, 1, tone.line[0]], [52, 25, 1, 1, tone.line[0]], [54, 33, 7, 1, tone.patch[3]]] },
  ]); // prettier-ignore
}

/** What the camera of the judge has seen: a print with a white border, `w` × `h` art pixels inside. */
export function paintPrint(w, h, P) {
  const canvas = makeCanvas(w + 6, h + 14);
  const ctx = canvas.getContext("2d");
  const paper = [TRIM, "#e6d5b4", "#c4ab84"].map((hex) => (P.lamp ? mix(hex, "#ffcf8a", 0.12) : hex));
  box(ctx, 0, 0, w + 6, h + 14, paper[2]);
  box(ctx, 0, 0, w + 5, h + 13, paper[1]);
  box(ctx, 0, 0, w + 5, h + 12, paper[0]);
  box(ctx, 2, 2, w + 2, h + 2, "#6f4a2c");
  // somebody has scribbled three stars below it
  for (let k = -1; k < 2; k++) {
    const x = Math.round(w / 2) + 2 + k * 8;
    box(ctx, x, h + 6, 1, 5, "#d9922a");
    box(ctx, x - 2, h + 8, 5, 1, "#d9922a");
    box(ctx, x - 1, h + 7, 3, 3, "#ffb52e");
  }
  return canvas;
}
