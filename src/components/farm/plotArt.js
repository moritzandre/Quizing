/* ====================================================================
   PLOT ART — what a garden is made of: raised beds, soil, signs, lanterns
   --------------------------------------------------------------------
   Framework-free. The board of plots (plotPainter.js) and the long bed of
   the quiz (bedPainter.js) are put together from these parts. Seen from the
   front and a little from above, lit from the upper left. By night a thing
   is painted twice, in moonlight and by lamplight, and the lanterns decide
   where which of the two is to be seen (`lamplit`).
   ==================================================================== */

import { bayer } from "../pixelArt.js";
import { box, clamp, makeCanvas, pack, paintPixels, rgb, seeded, smooth, valueNoise } from "../scene/pixelTools.js";
import { ART } from "./cropArt.js";
import { atNight, BARN, LAMP, LEAF, PARCHMENT, SOIL, STRAW, TIN, WET_SOIL, WOOD } from "./palette.js";
import { EDGE } from "./plotPlan.js";
import { fromShelf } from "./plotShelf.js";
import { drawn, inks, lined, mix, moonlit, pens, remember, sheet, sketch, snowed, toCanvas } from "./stencil.js";

const once = remember();

/**
 * A canvas that is kept in main memory. What is painted here will be read again soon, as a data URI or to be put into
 * something else, and to fetch a picture back from the graphics card takes longer than to paint it.
 */
export function paper(w, h) {
  const canvas = makeCanvas(w, h);
  canvas.getContext("2d", { willReadFrequently: true });
  return canvas;
}

/** What moonlight makes of a tone: something between the bright crops on the beds and the dark land behind them. */
const inMoonlight = (hex) => mix(atNight(hex), moonlit({ w: 1, h: 1, px: [hex] }).px[0], 0.45);
/** A tone as it looks by day or by night. */
export const toned = (hex, night) => (night ? once(`tone ${hex}`, () => inMoonlight(hex)) : hex);
const all = (tones, night) => tones.map((hex) => toned(hex, night));

/** A drawing as a picture with its line, by day or by night; `shining` tones don't care. */
const finished = (drawing, night, { hangs = false, shining = [] } = {}) => {
  const picture = lined(drawing, !hangs);
  return toCanvas(night ? moonlit(picture, shining) : picture);
};

/* ---- the seasons ---- */

const DAISY = ["#ffffff", "#ffd23f"];
/** What the ground looks like: grass from light to dark, and what flowers in it ([petals, middle]). */
const GROUNDS = {
  spring: {
    grass: ["#a9df63", "#82cb50", "#60b145", "#46913b", "#33762f"],
    flowers: [["#ffd3e6", "#ffef9e"], DAISY, ["#ffe45e", "#f3a52b"]],
  },
  summer: {
    grass: [LEAF[1], "#74bb47", LEAF[2], "#458c37", LEAF[3]],
    flowers: [DAISY, ["#f0553f", "#4a1a14"], ["#7ea2ff", "#ffe45e"]],
  },
  autumn: {
    grass: ["#cdc45c", "#abb04b", "#869c42", "#678438", "#4c6b2f"],
    flowers: [
      ["#f08a35", "#b8481f"],
      ["#e5bb3f", "#b27a1f"],
    ],
  },
  winter: { grass: ["#ffffff", "#ecf4fd", "#d6e5f4", "#b7cee6", "#93b2d1"], flowers: [] },
};
const SNOW = GROUNDS.winter.grass;

/**
 * @param {string} season "spring", "summer", "autumn" or "winter"
 * @param {boolean} night
 * @returns {{grass: string[], flowers: Array<[string, string]>}} The grass from light to dark; the flowers by daylight.
 */
export const groundOf = (season, night) => {
  const { grass, flowers } = GROUNDS[season] ?? GROUNDS.summer;
  return { grass: all(grass, night), flowers };
};

/* ---- soil ---- */

const WET = [...WET_SOIL].reverse().concat(SOIL[1]);
const DRY = [SOIL[3], "#6a4327", "#7b4f2e", "#8a5a35", "#9d6a40"];

/** From the crest of a ridge down to the furrow in front of it: where it is, how bright it is. */
const RIDGE = [
  [0, 0.86],
  [0.16, 0.66],
  [0.5, 0.52],
  [0.8, 0.3],
  [0.92, 0.1],
  [1, 0.3],
];
function onRidge(p) {
  const i = Math.max(
    1,
    RIDGE.findIndex(([at]) => at >= p),
  );
  const [[a, from], [b, to]] = [RIDGE[i - 1], RIDGE[i]];
  return from + ((to - from) * (p - a)) / (b - a);
}

/**
 * A patch of soil with ridges and furrows, lit from the upper left, with crumbs on it.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} x0
 * @param {number} y0
 * @param {number} w
 * @param {number} h
 * @param {object} how
 * @param {number} how.seed
 * @param {number[]} [how.ridges] Where their lower ends are, counted from y0. Without any the ground is flat.
 * @param {boolean} [how.wet] Freshly watered.
 * @param {boolean} [how.snow] Snow has remained in the furrows.
 * @param {boolean} [how.night]
 */
export function paintSoil(ctx, x0, y0, w, h, { seed, ridges = [], wet = false, snow = false, night = false }) {
  const tones = all(wet ? WET : DRY, night);
  const colors = tones.map((hex) => pack(...rgb(hex)));
  const white = all(SNOW, night).map((hex) => pack(...rgb(hex)));
  const random = seeded(seed);
  const noise = valueNoise(random);
  const ends = [...ridges].sort((a, b) => a - b);
  const last = tones.length - 1;
  ctx.save();
  ctx.translate(x0, y0);
  paintPixels(ctx, w, h, (x, y) => {
    const v = y + (noise(x / 5, y / 9) - 0.5) * 3.4;
    const k = ends.findIndex((end) => v <= end);
    const from = k > 0 ? ends[k - 1] : (ends[0] ?? 0) - 10;
    const to = k < 0 ? (ends.at(-1) ?? 0) + 10 : ends[k];
    const base = !ends.length || v < from ? 0.5 : onRidge(clamp((v - from) / (to - from), 0, 1));
    if (snow && base * 0.5 + noise(x / 7 + 70, y / 3.4) < 0.46) return white[base < 0.3 ? 2 : (x + y) % 5 ? 1 : 0];
    const f = clamp(base + (noise(x / 2.6 + 30, y / 1.8) - 0.5) * (wet ? 0.34 : 0.2), 0, 1) * last;
    // only half of the dithering: earth is crumbly, but it mustn't flicker
    return colors[clamp(Math.floor(f + 0.25 + bayer(x + x0, y + y0) * 0.5), 0, last)];
  });
  for (let n = Math.round((w * h) / (wet ? 46 : 80)); n--; ) {
    const [x, y] = [Math.floor(random() * (w - 2)), Math.floor(random() * (h - 1))];
    const wide = random() < 0.4 ? 2 : 1;
    box(ctx, x, y, wide, 1, tones[last]);
    box(ctx, x + 1, y + 1, wide, 1, tones[wet ? 0 : 1]);
  }
  ctx.restore();
}

/** The hole that somebody has left behind, with the earth that was dug up around it. */
export function paintHole(ctx, x, y, rx, ry, night) {
  const [light, , , , dark] = [...all(DRY, night)].reverse();
  const [deep, mid] = all([WET_SOIL[3], WET_SOIL[2]], night);
  const rim = toned(DRY[2], night);
  for (let j = -ry - 2; j <= ry + 2; j++)
    for (let i = -rx - 2; i <= rx + 2; i++) {
      const d = Math.hypot(i / rx, j / ry);
      const ragged = d + ((i * 7 + j * 13) & 3) * 0.03;
      if (ragged < 0.82) box(ctx, x + i, y + j, 1, 1, i / rx + j / ry > 0.62 ? mid : deep);
      else if (ragged < 1.04) box(ctx, x + i, y + j, 1, 1, i + j * 1.6 < 0 ? dark : rim);
      else if (ragged < 1.36) box(ctx, x + i, y + j, 1, 1, i + j * 1.6 < 0 ? light : rim);
    }
}

/** Who walked over the harvested soil: what one step looks like, d = pressed down, l = the lit edge of it. */
const STEPS = {
  boot: ["dd.", "ddl", "ddl", "...", "ddl"],
  hen: ["d.d.d", ".ddd.", "..d..", "..l.."],
  paw: ["d.d", "...", "ddd", ".dl"],
};
/** Footprints on the way from one place to another, left and right in turn. */
export function paintSteps(ctx, kind, from, to, night) {
  const [dark, lit] = all([SOIL[3], DRY[4]], night);
  const far = Math.hypot(to.x - from.x, to.y - from.y);
  const stride = kind === "boot" ? 7 : 6;
  const [dx, dy] = [(to.x - from.x) / far, (to.y - from.y) / far];
  for (let at = 0, foot = 1; at < far; at += stride, foot = -foot) {
    const [x, y] = [from.x + dx * at - dy * foot * 2.5, from.y + dy * at + dx * foot * 2.5];
    STEPS[kind].forEach((row, j) =>
      [...row].forEach((c, i) => {
        if (c === ".") return;
        ctx.globalAlpha = c === "d" ? 0.8 : 1;
        box(ctx, x + i, y + j, 1, 1, c === "d" ? dark : lit);
      }),
    );
  }
  ctx.globalAlpha = 1;
}

/** Where a mole has been at work: a heap of loose earth. Its foot is at x/y. */
export function paintMolehill(ctx, x, y, w, night) {
  const tones = all(["#b98556", SOIL[0], DRY[4], DRY[2], SOIL[2], SOIL[3]], night);
  const noise = valueNoise(seeded(x * 7 + y));
  const h = Math.round(w * 0.5);
  for (let j = 0; j < h; j++) {
    const half = Math.round((w / 2) * Math.sqrt((j + 0.6) / h) + (noise(j / 1.5, 3) - 0.5) * 1.6);
    for (let i = -half; i <= half; i++) {
      const f = 0.32 + (i / half) * 0.36 + (j / h) * 0.24 + (noise((x + i) / 1.9, (y + j) / 1.6) - 0.5) * 0.36;
      box(ctx, x + i, y - h + j, 1, 1, Math.abs(i) === half ? tones[5] : tones[clamp(Math.floor(f * 6), 0, 5)]);
    }
  }
  // crumbs that have rolled down
  for (const [i, tone] of [[-0.62, 1], [-0.52, 3], [0.6, 4], [0.7, 2]]) box(ctx, x + w * i, y - 1 + (tone % 2), 1, 1, tones[tone]); // prettier-ignore
}

const WILTED = ["#f1dc7a", "#d9b545", "#a9812c", "#7a5a22"];
const LEAVES = [
  [["..12..", ".12223", "122334", ".334.."], LEAF],
  [["..11...", ".12232.", "1.2333.", ".22334.", "...4..."], WILTED],
  [[".12.", "1223", "2334", ".34.", "..4."], LEAF.slice(1).concat(LEAF[4])],
];
/** A leaf that somebody has forgotten; there are three of them. */
export const leaf = (which, night) =>
  once(`leaf ${which} ${night}`, () => {
    const [rows, tones] = LEAVES[which];
    return finished(drawn(rows, inks("1234", pens(tones, tones[4] ?? "#53401a"))), night, { hangs: true });
  });

/* ---- giants ---- */

/** A drawing twice as large, with its corners rounded instead of stepped. */
function doubled(s) {
  const at = (x, y) => (x < 0 || y < 0 || x >= s.w || y >= s.h ? null : s.px[y * s.w + x]);
  const out = sheet(s.w * 2, s.h * 2);
  for (let y = 0; y < s.h; y++)
    for (let x = 0; x < s.w; x++) {
      const [own, up, right, left, down] = [at(x, y), at(x, y - 1), at(x + 1, y), at(x - 1, y), at(x, y + 1)];
      const put = (dx, dy, pen) => (out.px[(y * 2 + dy) * out.w + x * 2 + dx] = pen);
      put(0, 0, left === up && left !== down && up !== right ? up : own);
      put(1, 0, up === right && up !== left && right !== down ? right : own);
      put(0, 1, down === left && down !== right && left !== up ? left : own);
      put(1, 1, right === down && right !== up && down !== left ? right : own);
    }
  return out;
}

/**
 * How the prize exemplar of a crop is shown: the whole plant or only what is harvested, how deep it is in the soil (and
 * where else it can be cut off, if it would be too tall for its place), and which rows of the drawing are left out, so
 * that its leaves aren't all there is to be seen of it.
 */
const PRIZES = {
  radish: { fruit: true, deep: [4] },
  pumpkin: {},
  lavender: { deep: [2] },
  sunflower: { deep: [26, 30] },
  cabbage: { fruit: true, deep: [4] },
  tomato: { fruit: true, deep: [1] },
  corn: { fruit: true, deep: [5] },
  blueberry: {},
  carrot: { without: [3, 6] },
};

/**
 * The biggest one of its kind, twice as large as all others. It stands on the bottom row of its picture; if it would be
 * taller than `most`, it is deeper in the soil.
 */
export const giant = (key, { night = false, snow = false, most = 99 } = {}) =>
  once(`giant ${key} ${night} ${snow} ${most}`, () => {
    const { ink, stages, fruit } = ART[key];
    const { fruit: only = false, deep = [0], without } = PRIZES[key] ?? {};
    const whole = only ? fruit : stages[4];
    const big = doubled(sketch(ink, without ? whole.filter((_, j) => !without.includes(j)) : whole));
    const h = deep.map((below) => big.h - below).find((tall) => tall < most) ?? most - 1;
    const picture = lined({ w: big.w, h, px: big.px.slice(0, big.w * h) });
    const seen = night ? moonlit(picture) : picture;
    return toCanvas(snow ? snowed(seen, { night }) : seen);
  });

/** What hangs below a plant that has been pulled out: roots with earth on them. */
export const roots = (w, night) =>
  once(`roots ${w} ${night}`, () => {
    const canvas = paper(w, 9);
    const ctx = canvas.getContext("2d");
    const random = seeded(w * 3 + 1);
    const [pale, dark, earth, wet] = all(["#ecdcb6", "#b08d5c", SOIL[1], WET_SOIL[1]], night);
    const middle = Math.floor(w / 2);
    for (let i = 0; i < 5; i++) {
      let x = middle + (i - 2) * 1.6;
      const long = [4, 7, 8, 6, 5][i];
      for (let y = 0; y < long; y++) {
        box(ctx, x, y, 1, 1, i % 2 ? dark : pale);
        x += (i - 2) * 0.32 + (random() - 0.5) * 1.1;
      }
    }
    for (let i = 0; i < w * 0.9; i++) {
      const x = middle + (random() - 0.5) * Math.min(w, 14);
      box(ctx, x, random() * 2.6, 1 + random(), 1, random() < 0.5 ? earth : wet);
    }
    return canvas;
  });

/* ---- seed packets ---- */

const PRINTS = inks(
  ...["gG", pens([LEAF[1], LEAF[3]]), "pP", pens(["#ffa9cd", "#e0417f"]), "oO", pens(["#ffb347", "#df6f1a"])],
  ...["vV", pens(["#c6a6ff", "#7c55cf"]), "yY", pens(["#ffd84a", "#e79a1c"]), "bB", pens(["#8fb2ff", "#3f62c4"])],
  ...["tT", pens(["#7fc7ae", "#2f7f74"]), "lL", pens(["#e4f7ac", "#a9d877"]), "rR", pens(["#ff8a6b", "#d8362c"])],
  ...["nN", pens(["#8a5a35", "#53301a"]), "cC", pens(["#dca56a", "#a8703c"]), "wW", pens(["#ffffff", "#cdb98f"])],
  ...["fF", pens(["#ffffff", "#d39cbb"])],
);

/** What is printed on the packets, 7 x 7. */
const LABELS = {
  radish: ["g...g..", ".g.G.g.", "..GG...", ".pPPP..", ".pPPP..", "..PPP..", "...P..."],
  pumpkin: ["...GG..", "...G...", ".oOoOO.", "ooOoOOO", "ooOoOOO", "ooOoOOO", ".oOoOO."],
  lavender: ["...v...", ".v.V.v.", ".V.v.V.", ".v.V.v.", ".V.G.V.", "..GGG..", "...G..."],
  sunflower: [".y.y.y.", "yyyYyYY", ".yNNNY.", "yyNnNYY", ".yNNNY.", "yYyYYYY", ".Y.Y.Y."],
  cabbage: ["..lll..", ".llLll.", "tlLlLLt", "ttlLLTt", "tTtLTTT", "TtTTtTT", ".TTTTT."],
  tomato: ["..gGg..", "...G...", ".rRRRR.", "rrRRRRR", "rRRRRRR", "RRRRRRR", ".RRRRR."],
  corn: ["...y...", "..yYY..", ".gyYYG.", ".gYyYG.", ".gyYYG.", ".ggYGG.", "..gGG.."],
  blueberry: ["..gG...", "..bB...", ".bBBB..", ".BBbBB.", "bBBBBBB", "BBBBBB.", ".BB.BB."],
  strawberry: ["..gGg..", ".gGGGG.", "rrRrRRR", "rRyRRyR", ".rRRRR.", "..RyR..", "...R..."],
  leek: ["g.g.g.G", ".ggGgG.", "..gGG..", "..lLG..", "..wlL..", "..wwW..", "..wwW.."],
  carrot: ["....g.g", "...oGgG", "..ooOG.", ".oooO..", ".ooO...", "ooO....", "oO....."],
  pea: [".....Gg", "...gglG", "..glLgG", ".glLgG.", "glLgG..", "ggGG...", "G......"],
  wheat: ["..y.y..", ".yYyYy.", ".yYyYY.", ".YyYyY.", "..YyY..", "..rRr..", "..Y.Y.."],
  melon: [".......", "GrrrrrG", "grnrrnG", "grrrRRG", ".grnRG.", "..gGG..", "......."],
  grape: ["...nG..", ".gGGgG.", ".vVvVv.", "vVvVvVV", ".VvVvV.", "..vVv..", "...V..."],
  mushroom: ["..ccC..", ".cccCC.", "ccccCCC", "CCCCCCC", "..wwW..", "..wwW..", "......."],
  sprouts: ["....lLG", "..lLlLG", ".lLLLGG", "lLllLG.", "LLlLLG.", "gLLLG..", ".gGG..."],
  hellebore: ["..ffF..", ".ffffF.", "ffyYyfF", "ffYyYfF", ".fyYyF.", ".FfffF.", "..F.F.."],
};

/** A packet of seeds on a stick, at the end of a row, so that everybody knows what is going to grow there. */
export const packet = (key, night) =>
  once(`packet ${key} ${night}`, () => {
    const s = sheet(9, 16);
    const put = (rows, x, y, ink) =>
      rows.forEach((row, j) => [...row].forEach((c, i) => ink[c] && (s.px[(y + j) * s.w + x + i] = ink[c])));
    put(Array(5).fill("ab"), 4, 11, inks("ab", pens([WOOD[1], WOOD[3]], WOOD[4])));
    put(["aaaaaaaab", ...Array(9).fill("abbbbbbbc"), "bcccccccd"], 0, 0, inks("abcd", pens(PARCHMENT, WOOD[4])));
    put(LABELS[key], 1, 2, PRINTS);
    return finished(s, night);
  });

/* ---- the lantern, the rosette ---- */

const FLAME = [LAMP[2], LAMP[1], "#fffbe6"];
const STABLE = [
  "  iiI  ",
  " i   I ",
  " i   I ",
  "  rRQ  ",
  " rrRRQ ",
  " RgfgQ ",
  " RfFfQ ",
  " RfFfQ ",
  " RgfgQ ",
  " rRRQQ ",
  "rrRRRQQ",
];
/** A stable lantern, 9 x 12. */
export const lantern = (night) =>
  once(`lantern ${night}`, () => {
    const line = "#4a1510";
    const tin = pens([TIN[1], TIN[2]], "#33434b");
    return finished(drawn(STABLE, inks("iI", tin, "rRQ", pens(BARN, line), "gfF", pens(FLAME, line))), night, {
      shining: FLAME,
    });
  });

const FIRST_PRIZE = [
  "  rRr  ",
  " RyyyR ",
  "rywwyYr",
  "RywyyYR",
  "ryyyYYr",
  " RYYYR ",
  "  RrR  ",
  " rR Rr ",
  " RQ QR ",
  " R   R ",
];
/** The rosette for the biggest one of its kind, 9 x 12. */
export const rosette = (night) =>
  once(`rosette ${night}`, () => {
    const ink = inks(
      "rRQ",
      pens(["#ff7a6b", "#d63a3f", "#97212e"], "#5e1420"),
      "wyY",
      pens([STRAW[0], STRAW[1], STRAW[2]]),
    );
    return finished(drawn(FIRST_PRIZE, ink), night, { hangs: true });
  });

/* ---- wood ---- */

/** No two boards have the same colour. */
const TIMBER = [WOOD, WOOD.map((hex) => mix(hex, "#f0c98a", 0.16)), WOOD.map((hex) => mix(hex, "#6f6252", 0.2))];

/** A board, seen from the front: grain, one lighter edge on top, one darker below. */
export function paintBoard(ctx, x, y, w, h, { night, seed = 1, tones = WOOD } = {}) {
  const t = all(tones, night);
  const random = seeded(seed);
  box(ctx, x, y, w, h, t[2]);
  box(ctx, x, y, w, 1, t[1]);
  for (let j = 1; j < h - 1; j++)
    for (let i = Math.floor(random() * 6); i < w; ) {
      const long = 3 + Math.floor(random() * 9);
      if (random() < 0.42)
        box(ctx, x + i, y + j, Math.min(long, w - i), 1, random() < 0.3 ? t[1] : mix(t[2], t[3], 0.55));
      i += long + 1 + Math.floor(random() * 5);
    }
  box(ctx, x, y + h - 1, w, 1, t[3]);
}

const nail = (ctx, x, y, night) => {
  box(ctx, x, y, 1, 1, toned(WOOD[4], night));
  box(ctx, x, y - 1, 1, 1, toned("#d9cdb8", night));
};

/** A corner post: its top looks up to the sky, its front to us. */
function paintPost(ctx, x, y, h, t, snow) {
  box(ctx, x, y, 5, h, t[4]);
  box(ctx, x + 1, y + 1, 3, 2, snow ? snow[0] : t[0]);
  box(ctx, x + 3, y + 2, 1, 1, snow ? snow[1] : t[1]);
  if (h < 6) return box(ctx, x + 1, y + 3, 3, 1, t[2]);
  box(ctx, x + 1, y + 3, 3, h - 3, t[2]);
  box(ctx, x + 1, y + 3, 1, h - 3, t[1]);
  box(ctx, x + 3, y + 3, 1, h - 3, t[3]);
}

/* ---- lawn ---- */

/** Grass around a bed: `m` pixels wide at every side, with a ragged edge. */
function paintLawn(ctx, w, h, m, { seed, grass }) {
  const noise = valueNoise(seeded(seed));
  for (let y = -m; y < h + m; y++)
    for (let x = -m; x < w + m; x++) {
      if (x >= 0 && x < w && y >= 0 && y < h) continue;
      const out = Math.max(-x, x - w + 1, -y, y - h + 1);
      if (out === m && noise(x / 1.7, y / 1.7) < 0.5) continue;
      const f = noise(x / 4 + 9, y / 3) * 1.2 + bayer(x, y) * 0.5;
      box(ctx, x, y, 1, 1, grass[clamp(Math.floor(f * 2.2), 0, 2)]);
    }
}

/** Blades of grass that have grown up in front of the boards, some of them with a flower. */
function paintBlades(ctx, w, h, { seed, grass, flowers, clear, night }) {
  const random = seeded(seed + 500);
  for (let x = Math.floor(random() * 9); x < w; x += 5 + Math.floor(random() * 11)) {
    if (clear.some((at) => Math.abs(x + 1 - at) < 7)) continue;
    const tall = 2 + Math.floor(random() * 2);
    box(ctx, x, h - tall + 1, 1, tall, grass[2]);
    box(ctx, x + 1, h - tall, 1, tall + 1, grass[0]);
    box(ctx, x + 2, h - 1, 1, 2, grass[4]);
    if (!flowers.length || random() > 0.34) continue;
    const [petal, middle] = all(flowers[Math.floor(random() * flowers.length)], night);
    box(ctx, x, h - tall - 1, 3, 1, petal);
    box(ctx, x + 1, h - tall - 2, 1, 3, petal);
    box(ctx, x + 1, h - tall - 1, 1, 1, middle);
  }
}

/* ---- a bed ---- */

/**
 * A raised bed without its plants.
 * @param {CanvasRenderingContext2D} ctx Its origin is the bed's upper left corner.
 * @param {number} w
 * @param {number} h
 * @param {object} how
 * @param {number} how.seed
 * @param {number} how.lawn How much grass to paint around it.
 * @param {boolean} how.wet
 * @param {boolean} how.night
 * @param {string} [how.season] "spring", "summer", "autumn" or "winter"
 * @param {number[]} [how.ridges]
 * @param {number[]} [how.clear] Where no grass may grow in front of it, because something is written there.
 * @param {number} [how.front] Height of the board in front.
 */
export function paintBed(ctx, w, h, how) {
  const { seed, lawn, wet, night, season = "summer", ridges = [], clear = [], front = EDGE.front } = how;
  const wood = TIMBER[seed % TIMBER.length];
  const t = all(wood, night);
  const { grass, flowers } = groundOf(season, night);
  const snow = season === "winter" ? grass : null;
  const { back, side, top } = EDGE;
  const face = h - front;
  if (lawn) paintLawn(ctx, w, h, lawn, { seed, grass });
  // the shadow on the grass
  const shade = snow ? grass[4] : mix(grass[4], toned(LEAF[4], night), 0.4);
  box(ctx, w, 3, 1, h - 2, shade);
  box(ctx, 1, h, w, 1, shade);

  box(ctx, 0, 0, w, h, t[4]);
  const room = face - top - back;
  paintSoil(ctx, side, back, w - side * 2, room, {
    seed,
    wet,
    night,
    snow: !!snow,
    ridges: ridges.map((y) => y - back),
  });
  // the boards at the back and at the sides, from above
  const [lit, dim] = snow ? [grass[0], grass[1]] : [t[0], t[1]];
  box(ctx, 1, 1, w - 2, 1, lit);
  box(ctx, 1, 2, w - 2, 1, dim);
  box(ctx, 1, 3, w - 2, 1, t[3]);
  box(ctx, 1, 1, 1, face - 1, dim);
  box(ctx, 2, 2, 1, face - 2, lit);
  box(ctx, 3, 3, 1, face - 3, t[4]);
  box(ctx, w - 2, 1, 1, face - 1, snow ? grass[2] : t[2]);
  box(ctx, w - 3, 2, 1, face - 2, lit);
  box(ctx, w - 4, 3, 1, face - 3, t[2]);
  // the shadow that they throw on the soil
  ctx.globalAlpha = 0.4;
  box(ctx, side, back, w - side * 2, 2, toned(WET_SOIL[3], night));
  box(ctx, side, back, 1, room, toned(WET_SOIL[3], night));
  ctx.globalAlpha = 1;
  // the board in front: its upper edge, its face
  paintBoard(ctx, 1, face, w - 2, front - 1, { night, seed, tones: wood });
  box(ctx, 1, face - top, w - 2, 1, lit);
  box(ctx, 1, face - top + 1, w - 2, 1, dim);
  if (snow) for (let x = 6; x < w - 6; x++) if ((x * 5 + seed) % 11 < 4) box(ctx, x, face, 1, 1, grass[2]);
  const joint = Math.round(w * (0.62 + (seed % 5) * 0.04));
  if (w > 70 && !clear.length) {
    box(ctx, joint, face - top + (snow ? 2 : 0), 1, front + top - (snow ? 3 : 1), t[3]);
    nail(ctx, joint - 2, face + 3, night);
    nail(ctx, joint + 2, face + 3, night);
  }
  for (const x of [0, w - 5]) {
    paintPost(ctx, x, 0, 5, t, snow);
    paintPost(ctx, x, face - top - 2, front + top + 2, t, snow);
  }
  paintBlades(ctx, w, h, { seed, grass, flowers, clear, night });
}

/* ---- the price ---- */

/** How much of the sign's stake is to be seen below it. */
export const STAKE = 6;

/** A price sign: a board with a parchment face on a stake. The number itself is text on top of it. */
export function paintSign(ctx, w, h, { night, snow }) {
  const t = all(WOOD, night);
  const p = all(PARCHMENT, night);
  const middle = Math.floor(w / 2) - 2;
  box(ctx, middle, h - 1, 5, STAKE + 1, t[4]);
  box(ctx, middle + 1, h - 1, 1, STAKE, t[1]);
  box(ctx, middle + 2, h - 1, 1, STAKE, t[2]);
  box(ctx, middle + 3, h - 1, 1, STAKE, t[3]);
  box(ctx, middle + 1, h, 3, 1, t[4]);

  box(ctx, 1, 0, w - 2, h, t[4]);
  box(ctx, 0, 1, w, h - 2, t[4]);
  box(ctx, 1, 1, w - 2, h - 2, t[1]);
  box(ctx, 1, 1, w - 2, 1, t[0]);
  box(ctx, 1, 1, 1, h - 3, t[0]);
  box(ctx, w - 2, 2, 1, h - 3, t[2]);
  box(ctx, 2, h - 2, w - 3, 1, t[2]);
  box(ctx, 2, 2, w - 4, h - 4, p[1]);
  box(ctx, 2, 2, w - 4, 1, p[0]);
  box(ctx, 2, h - 3, w - 4, 1, p[2]);
  box(ctx, w - 3, 3, 1, h - 5, p[2]);
  if (!snow) return;
  const white = all(SNOW, night);
  box(ctx, 1, 0, w - 2, 1, white[0]);
  for (let x = 1; x < w - 1; x++) if ((x * 7) % 10 < 7) box(ctx, x, 1, 1, 1, white[(x * 7) % 10 < 5 ? 1 : 2]);
}

/* ---- lamplight ---- */

/** Where the light of the lanterns falls: opaque near them, less and less farther away. */
const glow = (w, h, lamps) =>
  fromShelf(`glow ${w} ${h} ${lamps.flatMap(Object.values)}`, () => {
    const canvas = paper(w, h);
    paintPixels(canvas.getContext("2d"), w, h, (px, py) => {
      const near = Math.min(...lamps.map(({ x, y, r }) => Math.hypot(px - x, (py - y) * 1.15) / r));
      const f = 1 - smooth(0.1, 1, near);
      return pack(0, 0, 0, Math.round((clamp(Math.floor(f * 4 + bayer(px, py)), 0, 4) / 4) * 255));
    });
    return canvas;
  });

/**
 * Paint something, by night with the light of lanterns on it.
 * @param {number} w
 * @param {number} h
 * @param {boolean} night
 * @param {Array<{x: number, y: number, r: number}>|null} lamps Where they are and how far their light reaches; null =
 *   the light is the same everywhere.
 * @param {(ctx: CanvasRenderingContext2D, night: boolean) => void} paint
 * @returns {HTMLCanvasElement}
 */
export function lamplit(w, h, night, lamps, paint) {
  const canvas = paper(w, h);
  const ctx = canvas.getContext("2d");
  ctx.save();
  paint(ctx, night);
  ctx.restore();
  if (night) ctx.drawImage(inLight(w, h, lamps, paint), 0, 0);
  return canvas;
}

/** Only what the lanterns light up, see-through everywhere else: for a light that can go out. (See `lamplit`.) */
export function inLight(w, h, lamps, paint) {
  const canvas = paper(w, h);
  const ctx = canvas.getContext("2d");
  ctx.save();
  paint(ctx, false);
  ctx.restore();
  ctx.globalCompositeOperation = "source-atop";
  ctx.globalAlpha = 0.2;
  box(ctx, 0, 0, w, h, LAMP[3]);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "destination-in";
  if (lamps) ctx.drawImage(glow(w, h, lamps), 0, 0);
  return canvas;
}
