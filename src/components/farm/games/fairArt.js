/* ====================================================================
   FAIR ART — the county fair around the great pig race
   --------------------------------------------------------------------
   Framework-free. The sky, the tents and the ferris wheel behind the fence,
   the crowd at it, the muddy track, and everything that lies about on it.
   All of it is painted once, in the colours of the day on which the race is
   held (see year.js). The light comes from the upper left.
   ==================================================================== */

import { shade } from "../../pixelSprites.js";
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
import { BARN, STRAW, TIN, TRIM, WOOD } from "../palette.js";
import { figure } from "./figure.js";
import { dayOf, mix, snowOn, sprout, strew } from "./year.js";

/** What mud looks like by day, from light to dark. */
const MUD = ["#cc9b66", "#b8834f", "#a16d40", "#895832", "#714527", "#5a351d", "#472815"];

/**
 * The light of the fair after a round: that of the day (see dayOf), and in it the `mud`, what a lantern makes of it
 * (`glow`), and `chalk`.
 */
export function fairLight(round, night) {
  const day = dayOf(round, night);
  const [tint, much] = day.soil ?? [MUD[0], 0];
  const mud = MUD.map((hex, i) => shade(day.dim(mix(hex, tint, much)), night ? i * -0.05 : 0));
  const glow = night
    ? [0.8, 0.62, 0.42, 0.22].map((f) => mix(mud[0], "#ffc873", f))
    : [0.45, 0.2].map((f) => mix(mud[0], "#fff0cc", f));
  return { ...day, mud, glow, chalk: day.dim("#f6e8cc") };
}

/* ---- behind the fence ---- */

/** The sky, `h` high, with a few clouds; the sun (or the moon) stands in the upper left. */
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
  if (P.night) for (let k = 0; k < W / 8; k++) box(ctx, rnd() * W, rnd() * h * 0.6, 1, 1, P.sun[k % 2]);
  else if (P.air === "rain") paintRainbow(ctx, Math.round(W * 0.72), Math.round(h * 1.25), h * 1.12);
  for (const [f, y, w] of [[0.34, 0.02, 34], [0.62, 0.16, 26], [0.86, 0, 40]]) // prettier-ignore
    ctx.drawImage(oneCloud(w, P.cloud, rnd), Math.round(W * f - w / 2), Math.round(h * y));
  return canvas;
}

/** A rainbow around x/y, as wide as it is while it still rains here. */
function paintRainbow(ctx, x, y, r) {
  ctx.globalAlpha = 0.42;
  ["#f2705e", "#f8a44a", "#ffe14d", "#82c24a", "#5bb2ea", "#8f7fd6"].forEach((color, k) => {
    const q = r - k * 1.3;
    for (let d = -Math.floor(q); d <= q; d++) {
      const high = Math.sqrt(q * q - d * d);
      const inner = Math.sqrt(Math.max(0, (q - 1.3) ** 2 - d * d));
      box(ctx, x + d, y - high, 1, Math.max(1, high - inner), color);
    }
  });
  ctx.globalAlpha = 1;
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
  const trees = P.trees.map((tones) => tones.slice(1).map(far));
  for (let k = 0; k < 12; k++) {
    const x = Math.round((k / 12) * w + rnd() * 16);
    const r = 5 + Math.round(rnd() * 4);
    const leaves = trees[k % trees.length];
    for (const [dx, dy, dr] of [[0, -r, r], [-r + 1, -r * 0.4, r - 2], [r - 1, -r * 0.5, r - 2]]) // prettier-ignore
      ball(ctx, Math.round(x + dx), Math.round(h - 5 - r * 0.4 + dy), Math.max(3, Math.round(dr)), leaves, -1);
  }
  tent(ctx, Math.round(w * 0.08), h, 50, 34, [far("#fff3dc"), far(BARN[1])], P);
  tent(ctx, Math.round(w * 0.3), h, 24, 21, [far("#ffe08a"), far("#3f8fb5")], P);
  tent(ctx, Math.round(w * 0.72), h, 30, 24, [far("#fff3dc"), far("#55a23c")], P);
  tent(ctx, Math.round(w * 0.86), h, 22, 18, [far("#ffe08a"), far("#c9592f")], P);
  snowOn(canvas, P);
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
/** Everybody in the crowd as [calm, cheering] pictures. If it snows, they have been standing there for a while. */
export function paintCrowd(P) {
  const colors = tinted(PAINT, P);
  return KINDS.map((kind) =>
    FANS[kind].map((rows) => {
      const line = P.dim(kind === "sheep" || kind === "donkey" ? "#4a413c" : "#5a3018");
      const picture = withOutline(rasterise(rows, colors), line);
      return P.snowy ? snowOn(picture, P) : picture;
    }),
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
/** And umbrellas, for a day in April. */
export const paintUmbrellas = (P) =>
  PARTY.slice(0, 5).map((color) => {
    const canvas = makeCanvas(17, 9);
    const ctx = canvas.getContext("2d");
    const tones = [color, "#fffaf0"].map(P.dim);
    for (let d = -8; d <= 8; d++) {
      const high = Math.round(Math.sqrt(1 - (d / 8.6) ** 2) * 7);
      const tone = tones[Math.floor((Math.asin(d / 8.6) / Math.PI + 0.5) * 5) % 2];
      box(ctx, d + 8, 8 - high, 1, high + ((d + 8) % 4 ? 1 : 0), shade(tone, d > 3 ? -0.2 : 0));
      box(ctx, d + 8, 8 - high, 1, 1, shade(tone, d > 3 ? 0 : 0.35));
    }
    return withOutline(canvas, shade(tones[0], -0.55));
  });

/** Two fields of the fence, 64 wide, with pennants on a line. In the evening a lantern hangs on every second post. */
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
  snowOn(canvas, P);
  if (P.lamp) {
    box(ctx, 14, 2, 3, 1, "#4a2f22");
    box(ctx, 13, 3, 5, 5, "#4a2f22");
    box(ctx, 14, 4, 3, 3, P.lamp[1]);
    box(ctx, 14, 4, 2, 2, P.lamp[0]);
  }
  return canvas;
}

/* ---- the track ---- */

/**
 * Where the posts between the lanes stand: for each of them at `x`, and then again and again. Many lanes have fewer.
 * None of them gets in front of the winner on the finishing `line`.
 */
export const postsOf = (lanes, line) =>
  Array.from({ length: lanes }, (_, j) => {
    if (j > lanes - 2 || (lanes > 7 && j % 2)) return null;
    const every = lanes > 5 ? 256 : 128;
    return { x: Math.round(line + 186 + j * 101) % every, every };
  });
/** What stands there: by day a striped pole with a pennant (in two moments of the wind), in the evening a lantern. */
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
    snowOn(canvas, P);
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
      return snowOn(withOutline(canvas, P.dim("#5a3018")), P);
    }),
  );
}

/** Nobody runs between the lanes, so there the meadow has come back: `[{lane, from, to}]`, from one row to another. */
export const lawnsOf = (feet, H) =>
  feet
    .map((foot, lane) => {
      const next = feet[lane + 1] ?? H + 20;
      return { lane, from: foot + clamp(Math.round((next - foot - 22) * 0.45), 4, 9), to: next - 13 };
    })
    .filter(({ from, to }) => to - from > 3);

/**
 * The track, `w` wide (it goes on at its other side), from the fence at `top` down to `H`, and the grass on it.
 * @param {number[]} feet The rows the pigs run in: that is where the mud is deepest.
 * @param {Array<{x: number, every: number}|null>} posts See postsOf: in the evening there is light around them.
 */
export function paintTrack(w, H, top, feet, posts, P) {
  const canvas = makeCanvas(w, H);
  const ctx = canvas.getContext("2d");
  const fine = valueNoise(seeded(9), 32);
  const wide = valueNoise(seeded(4), 8);
  const inks = (tones) => tones.map((hex) => pack(...rgb(hex)));
  const mud = inks([...P.glow, ...P.mud]);
  const lit = P.lamp ? [0.6, 0.25].map((f) => mix(P.grass[0], P.lamp[1], f)) : []; // what a lantern makes of grass
  const green = inks([...lit, ...P.grass]);
  const lawns = lawnsOf(feet, H);
  /** How deep in the grass a point is; not at all below 0. */
  const inGrass = ({ lane, from, to }, x, y) => {
    const rough = Math.min(1, (to - from) / 16);
    const edge = (side) => (wide((x / w) * 8, side) * 3 + fine((x / w) * 64, side) * 2) * rough;
    return Math.min(y - from - edge(lane * 2), to - y - edge(lane * 2 + 1));
  };
  /** The pattern of the earth, around 0. */
  const soil = (x, y) => fractal(fine, (x / w) * 32, y / 3.1, 3) - 0.5 + (wide((x / w) * 8, y / 13) - 0.5) * 0.5;
  const broad = Math.min(9, (feet.length > 1 ? feet[1] - feet[0] : 60) * 0.36);
  /** How trodden a row is: 1 where all the hooves come down. */
  const trodden = (y) => Math.max(0, ...feet.map((f) => 1 - Math.abs(y - f + 2.5) / broad));
  // the lanterns: on every second post of the fence, and between the lanes
  const lamps = P.lamp ? [0, 64, 128, 192].map((x) => [x + 15, top, 27, 17]) : [];
  if (P.lamp)
    posts.forEach((row, j) => {
      if (row) for (let at = row.x; at < w; at += row.every) lamps.push([at, feet[j] + 3, 44, 19]);
    });
  let near = [];
  let lawn;
  let [here, below] = [0, 0]; // how trodden this row is, and the next one
  /** Is there grass, or snow? */
  const covered = (x, y, trod) =>
    (lawn && inGrass(lawn, x, y) >= 0) || (P.snowy && y > top + 1 && soil(x, y) - trod * 0.42 > 0.03);
  paintPixels(ctx, w, H, (x, y) => {
    if (y < top) return 0;
    if (!x) {
      near = lamps.filter(([, ly, , ry]) => Math.abs(y - ly) < ry);
      lawn = lawns.find(({ from, to }) => y >= from && y < to + 3);
      [here, below] = [trodden(y), trodden(y + 1)];
    }
    let light = 0;
    for (const [lx, ly, rx, ry] of near) {
      const dx = Math.abs(x - lx);
      light += Math.max(0, 1 - Math.hypot(Math.min(dx, w - dx) / rx, (y - ly) / ry));
    }
    light = Math.min(1, light);
    if (covered(x, y, here)) {
      // the light falls on its upper edge, and the lower one lies in the shade
      let v = 0.36 + (fractal(fine, (x / w) * 64, y / 1.6, 2) - 0.5) * 0.7;
      if (!covered(x, y + 1, below)) v = 1;
      else if (lawn && inGrass(lawn, x, y) < 1) v = 0.14;
      // (mown in stripes for the great day, where there is enough of it)
      else if (lawn && lawn.to - lawn.from > 15) v += Math.floor((x + (y - lawn.from) * 0.6) / 32) & 1 ? 0.1 : -0.04;
      return pick(green, (lit.length + v * 4 - light * 2.8) / (green.length - 1), x, y);
    }
    // below the fence and below the grass it is a little darker
    const shadow = Math.max(0, 1 - (y - top) / 5) * 0.24 + (y > top + 9 && covered(x, y - 2, here) ? 0.18 : 0);
    const dark = (P.night ? 0.34 : 0.18) + soil(x, y) * 0.5 + here * 0.27 + shadow;
    return pick(mud, (P.glow.length + dark * 6 - light * (4 + dark * 3)) / (mud.length - 1), x, y);
  });
  const rnd = seeded(31);
  const tone = (i) => P.mud[i];
  const bare = (y) => !lawns.some(({ from, to }) => y > from - 2 && y < to);
  // clods and stones, each with a light and a dark side
  for (let k = 0; k < (w * (H - top)) / 300; k++) {
    const x = Math.floor(rnd() * w);
    const y = Math.floor(top + 3 + rnd() * (H - top - 4));
    const s = rnd() < 0.25 ? 3 : 2;
    if (!bare(y)) continue;
    box(ctx, x, y + 1, s, 1, tone(4));
    box(ctx, x, y, s, 1, tone(rnd() < 0.5 ? 0 : 1));
  }
  // the prints of many small hooves
  for (const f of feet)
    for (let x = rnd() * 5; x < w - 3; x += 5 + rnd() * 9) {
      const y = f - 5 + rnd() * 6;
      box(ctx, x, y, 2, 1, tone(5));
      box(ctx, x, y + 1, 2, 1, tone(2));
    }
  const blades = P.grass.slice(1, 4);
  for (const { from, to } of lawns) {
    const margin = Math.min(9, (to - from) / 2);
    const count = Math.round((w * (to - from + 16)) / 260);
    // (the golden ratio keeps them apart)
    const plants = Array.from({ length: count }, (_, k) => [
      Math.floor(((k * 0.618 + from * 0.37) % 1) * (w - 12)) + 4,
      from + margin + rnd() * Math.max(1, to - from - margin * 1.5),
    ]);
    plants.sort((a, b) => a[1] - b[1]);
    plants.forEach(([x, y], k) => (k % 2 ? tuft(ctx, x, y, blades, rnd) : sprout(ctx, x, y, P, k / 2)));
  }
  for (let k = 0; k < w / 9; k++) tuft(ctx, Math.floor(rnd() * (w - 5)) + 2, top + 1 + rnd() * 2, blades, rnd);
  strew(ctx, w, top + 4, H, (w * (H - top)) / 500, P, rnd);
  return canvas;
}

/** A few blades of grass, standing at x/y. */
export function tuft(ctx, x, y, tones, rnd) {
  for (let i = -2; i <= 2; i++) {
    const h = 1 + Math.round(rnd() * 2) + (i === 0 ? 1 : 0);
    box(ctx, x + i, y - h, 1, h, tones[(i + 3) % 3]);
  }
}

/** A puddle, `w` wide, that mirrors the sky. In winter it is frozen, and somebody has been skating on it. */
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
    if (P.cold ? (x * 3 + y * 7) % 29 < 3 : y < h * 0.6 && noise(x / 5 + 7, y * 1.6) > 0.7) return water[0];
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
  return snowOn(withOutline(canvas, straw[4]), P, 3);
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
/** Everything small, in the light of the fair, with a line around it. (What the pigs are after is as bright as they are.) */
export function paintProps(P) {
  const colors = { ...PAINT, M: "#6b5468", m: "#4b394c", L: "#fffbe0" };
  const paint = (rows, line = "#4a2413") => withOutline(rasterise(rows, tinted(colors, P)), P.dim(line));
  const treat = (rows) => withOutline(rasterise(rows, colors), "#4a2413");
  return {
    apple: treat(PROPS.apple),
    core: treat(PROPS.core),
    carrot: treat(PROPS.carrot),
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
    camera: snowOn(withOutline(rasterise(CAMERA, colors), P.dim("#2b180e")), P),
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

/** What flies against the glass, from its shine to its rim: mud, or snow. */
const SPLAT = {
  mud: ["#f0d3a6", "#9b6a3f", "#6a4325", "#50301a", "#2c190e"],
  snow: ["#ffffff", "#ffffff", "#eaf3f9", "#c6d9e9", "#7f9cbd"],
};
/**
 * A splash on the glass, about `size` across: flat, with a wet rim, fingers in all directions, and tears.
 * @returns {HTMLCanvasElement} `size * 1.6` wide and `size * 2` high, the middle of the splash at 0.36 of its height.
 */
export function paintSplat(size, seed, P) {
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
  const [shine, light, mud, dark, rim] = SPLAT[P.snowy ? "snow" : "mud"].map((hex) => pack(...rgb(hex)));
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
/** The picture of a cow that licks the glass: its size, and the row in the middle of her tongue's way. */
export const LICK = { w: 90, h: 94, frames: 7, mid: 39 };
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
