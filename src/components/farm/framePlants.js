/* ====================================================================
   FRAME PLANTS — a plant that winds its way around a picture frame
   --------------------------------------------------------------------
   Framework-free. It grows out of a pot on the ledge and winds around the
   timber: now in front of it, now behind. Its stem is worked out once, pixel
   by pixel and in the order in which it grows, so that growing means nothing
   but adding the next few. Leaves, tendrils and blossoms are stamped on top,
   because those move.
   ==================================================================== */

import { TAU, clamp, seeded, smooth } from "../scene/pixelTools.js";
import {
  NOON,
  OUT,
  byNight,
  dot,
  glowAt,
  ink,
  kept,
  lightAt,
  outline,
  print,
  rect,
  sheet,
  stamp,
} from "./frameTools.js";

/* ---- what it is made of ---- */

const SUN = [-0.55, -0.83]; // the upper left

/**
 * What can grow there. `leaf` and `stem` from light to dark; `thick` = half as thick as the stem is; `turn` = how
 * many pixels it needs to get around the timber once; `size` = how long its leaves are.
 */
export const BEAN = {
  name: "bean",
  leaf: ["#d6ee80", "#93d14c", "#57a53c", "#357a30"],
  stem: ["#d3ec84", "#8cc64a", "#4d9438", "#1f5626"],
  thick: 1.3,
  turn: 28,
  size: 8,
};
export const GLORY = {
  name: "glory",
  leaf: ["#bfe08a", "#74b85a", "#43904a", "#2b6a40"],
  stem: ["#b9dc8c", "#6fae58", "#3f8445", "#1d4f33"],
  thick: 0.9,
  turn: 24,
  size: 7,
};
/** In autumn some leaves have turned, and in winter there is frost on them. */
const TURNED = {
  autumn: [
    ["#fff2a6", "#f4c64e", "#d18f30", "#955c20"],
    ["#ffca90", "#f0904a", "#c6602e", "#883820"],
  ],
  winter: [["#f2fbfa", "#a9d3bb", "#5f9f80", "#386f5f"]],
};
const dressOf = (season, luck) =>
  season === "autumn" ? (luck < 0.3 ? 1 : luck < 0.5 ? 2 : 0) : season === "winter" ? 1 : 0;

/** One leaf: a heart with its point at the far end, and a rib that catches the light. */
function blade(s, x, y, angle, long, tones) {
  const [ux, uy] = [Math.cos(angle), Math.sin(angle)];
  const upper = -uy * SUN[0] + ux * SUN[1] > 0 ? 1 : -1; // the half that looks up into the light
  const r = Math.ceil(long) + 1;
  for (let j = Math.floor(y - r); j <= y + r; j++)
    for (let i = Math.floor(x - r); i <= x + r; i++) {
      const [dx, dy] = [i + 0.5 - x, j + 0.5 - y];
      const u = (dx * ux + dy * uy) / long;
      const v = (-dx * uy + dy * ux) / long;
      if (u < -0.14 || u > 1.02 || (u < 0.02 && Math.abs(v) < 0.09)) continue;
      const t = (u - 0.26) / 0.76;
      const wide = u < 0.26 ? 0.5 * Math.sqrt(1 - ((0.26 - u) / 0.42) ** 2) : 0.5 * (1 - t ** 1.3) ** 1.15;
      if (Math.abs(v) > wide) continue;
      const lit = v * upper > 0;
      const rib = Math.abs(v) * long < 0.5 && u > 0.12 && u < 0.7;
      const rim = (wide - Math.abs(v)) * long < 0.9;
      dot(s, i, j, tones[rib ? 0 : lit ? (rim ? 0 : 1) : rim ? 3 : 2]);
    }
}

const picture = kept();

/**
 * A leaf; its 0/0 is where its stalk ends.
 * @param {object} plant BEAN or GLORY.
 * @param {number} turn Which of 16 directions it points to, 0 = right, then clockwise.
 * @param {number} size How long it is, in pixels.
 * @param {{night: boolean, glow: number}} [light]
 * @param {string} [season]
 * @param {number} [dress] 0 = green; the others are what the season has made of it.
 */
const leaf = (plant, turn, size, light = NOON, season = "", dress = 0) =>
  picture(`${plant.name} leaf ${turn & 15} ${size} ${dress && season}${dress}`, light, () => {
    const r = size + 3;
    const s = sheet(r * 2, r * 2, r, r);
    const angle = ((turn & 15) / 16) * TAU;
    const tones = (dress ? TURNED[season][dress - 1] : plant.leaf).map(ink);
    blade(s, Math.cos(angle), Math.sin(angle), angle, size, tones);
    dot(s, 0, 0, tones[2]);
    return outline(s);
  });

// prettier-ignore
const FLOWERS = {
  // three pictures each: a bud, a fat bud, and open
  bean: [
    [
      " p ",
      "pPd",
      " g ",
    ],
    [
      " pp  ",
      "pPPd ",
      " pWWd",
      "  Wg ",
    ],
    [
      " pp pp ",
      "pPPpPPd",
      "pPdydPd",
      " dWWWd ",
      "  WWw  ",
      "   w   ",
    ],
  ],
  glory: [
    [
      " b ",
      "bBd",
      "bBd",
      " g ",
    ],
    [
      "  b ",
      " bB ",
      " bBd",
      "bBBd",
      " gg ",
    ],
    [
      "  bbB  ",
      " bBwBB ",
      "bBwwwBd",
      "bwwywwd",
      "BBwwwBd",
      " BBwBd ",
      "  ddd  ",
    ],
  ],
};
const PETALS = {
  bean: { p: "#ffe6f3", P: "#f9b9da", d: "#cf6fae", W: "#ffffff", w: "#e9d6ef", y: "#ffd84e", g: "#57a53c" },
  glory: { b: "#a9bbff", B: "#7487f0", d: "#4c55c4", w: "#ffffff", y: "#ffd84e", g: "#43904a" },
};
/** A blossom; its 0/0 is its middle. @param {number} stage 0 = a bud … 2 = open. */
const blossom = ({ name }, stage, light) =>
  picture(`${name} blossom ${stage}`, light, () => {
    const rows = FLOWERS[name][stage];
    const [x, y] = [rows[0].length >> 1, rows.length >> 1];
    const s = sheet(rows[0].length + 2, rows.length + 2, x + 1, y + 1);
    print(s, rows, -x, -y, PETALS[name]);
    return outline(s);
  });

// prettier-ignore
const CURL = [
  " aab  ",
  "a   b ",
  "a a b ",
  "a  bb ",
  " b    ",
  "  bb  ",
  "    c ",
];
/** A tendril that has found nothing to hold on to; too thin for a line around it. */
const curl = ({ name, leaf: [a, b, c] }, light) =>
  picture(`${name} curl`, light, () => {
    const s = sheet(6, 8, 3, 4);
    print(s, CURL, -3, -4, { a, b, c });
    return s;
  });

/** How long a ripe pod is. */
export const POD = 15;
/**
 * A pod with four fat beans in it; its 0/0 is where it hangs.
 * @param {number} long How long it is by now, up to POD.
 */
export const pod = (long, light) =>
  picture(`pod ${long}`, light, () => {
    const s = sheet(15, POD + 6, 6, 0);
    const tones = ["#f4fbb8", "#cdeb72", "#98d04f", "#64a83e", "#3f8234"].map(ink);
    const fat = 1.3 + (long / POD) * 1.9;
    const line = []; // its middle: a gentle bow
    let [x, y] = [0, 2];
    for (let i = 0; i <= long * 2; i++) {
      line.push([x, y]);
      const a = Math.PI / 2 - 0.62 + (i / (long * 2)) * 1.24;
      x += Math.cos(a) / 2;
      y += Math.sin(a) / 2;
    }
    for (let j = 0; j < s.h; j++)
      for (let i = -s.ox; i < s.w - s.ox; i++) {
        let near = Infinity;
        let k = 0;
        line.forEach(([lx, ly], n) => {
          const d = Math.hypot(i - lx, j - ly);
          if (d < near) [near, k] = [d, n];
        });
        const f = k / (line.length - 1);
        const bean = Math.abs((((f * 0.92 + 0.04) * 4) % 1) * 2 - 1); // 0 = in the middle of a bean, 1 = between two
        const half = fat * Math.min(1, f * 5 + 0.35, (1 - f) * 5 + 0.2) * (1 - 0.16 * bean * bean);
        if (near > half) continue;
        const sun = ((i - line[k][0]) * SUN[0] + (j - line[k][1]) * SUN[1]) / fat;
        const tone = 2 - sun * 2.1 + (bean > 0.7 ? 0.9 : 0) - (bean < 0.45 && sun > 0 ? 0.6 : 0);
        dot(s, i, j, tones[clamp(Math.round(tone), 0, 4)]);
      }
    const [tx, ty] = line.at(-1);
    dot(s, tx - 0.4, ty + 1, tones[3]);
    // the stalk, and what is left of the blossom
    rect(s, 0, 0, 1, 2, tones[4]);
    rect(s, -1, 1, 3, 1, tones[4]);
    dot(s, -1, 2, tones[4]);
    dot(s, 2, 2, tones[4]);
    return outline(s);
  });

/* ---- its way ---- */

const STEP = 0.5; // a point of its way per half a pixel
const ROUND = 5; // how it takes the corners

/** A way along the timber. `hand` = on which side the wall is: 1 = on the left. */
function wayAlong(corners, hand) {
  const way = [];
  const go = (x, y, dx, dy) => way.push({ x, y, dx, dy, ox: dy * hand, oy: -dx * hand });
  let [x, y] = corners[0];
  for (let n = 1; n < corners.length; n++) {
    const [tx, ty] = corners[n];
    const last = n === corners.length - 1;
    const long = Math.hypot(tx - x, ty - y) - (last ? 0 : ROUND);
    const a = Math.atan2(ty - y, tx - x);
    const [dx, dy] = [Math.cos(a), Math.sin(a)];
    for (let s = 0; s < long; s += STEP) go(x + dx * s, y + dy * s, dx, dy);
    if (last) break;
    const b = Math.atan2(corners[n + 1][1] - ty, corners[n + 1][0] - tx);
    const [ex, ey] = [Math.cos(b), Math.sin(b)];
    for (let f = 0; f < Math.PI / 2; f += STEP / ROUND) {
      const [on, off] = [ROUND * (1 - Math.sin(f)), ROUND * (1 - Math.cos(f))];
      const [c, s] = [Math.cos(f), Math.sin(f)];
      go(tx - dx * on + ex * off, ty - dy * on + ey * off, dx * c + ex * s, dy * c + ey * s);
    }
    [x, y] = [tx + ex * ROUND, ty + ey * ROUND];
  }
  return way;
}

/** Let it wind around the timber on its way; `phase` 0 = on the outer edge, then across its front, then behind it. */
function winding(way, { turn }, seed) {
  const rnd = seeded(seed);
  const loose = [rnd() * 6, rnd() * 6];
  let phase = 0.4;
  return way.map((p, i) => {
    const off = 0.5 + 3.9 * Math.cos(phase);
    const point = { ...p, x: p.x + p.ox * off, y: p.y + p.oy * off, off, phase, front: Math.sin(phase) };
    phase += (TAU / turn) * STEP * (1 + 0.16 * Math.sin(i * 0.021 + loose[0]) + 0.1 * Math.sin(i * 0.057 + loose[1]));
    return point;
  });
}

/** From one place to another in a bow, in front of everything; `like` = what else there is to say about its points. */
const bow = ([x0, y0], [mx, my], [x1, y1], like) => {
  const n = Math.ceil((Math.hypot(mx - x0, my - y0) + Math.hypot(x1 - mx, y1 - my)) / STEP);
  return Array.from({ length: n }, (_, i) => {
    const f = i / n;
    const [a, b, c] = [(1 - f) ** 2, 2 * f * (1 - f), f * f];
    return { ...like, x: x0 * a + mx * b + x1 * c, y: y0 * a + my * b + y1 * c, front: 1 };
  });
};

/** Every pixel of its stem in the order in which it appears; `tone` 3 = its line, 4 = its shadow on the wood. */
function stemOf(way, { thick }, W, H) {
  const cells = new Map();
  const shades = new Map();
  way.forEach((p, i) => {
    const s = i * STEP;
    for (let y = Math.floor(p.y - 3); y <= p.y + 3; y++)
      for (let x = Math.floor(p.x - 3); x <= p.x + 3; x++) {
        if (x >= 0 && x < W && y >= 0 && y < H) continue;
        const [dx, dy] = [x + 0.5 - p.x, y + 0.5 - p.y];
        // what is behind the timber can only be seen beside it
        if (p.front < 0 && dx * p.ox + dy * p.oy + p.off < 4.4) continue;
        const d = Math.hypot(dx, dy);
        const key = y * 4096 + x;
        if (d > thick + 0.95) {
          const shadow = p.front >= 0 && Math.hypot(dx - 1.3, dy - 1.3) < thick + 0.6;
          if (shadow && !shades.has(key)) shades.set(key, { x, y, when: s + 5, tone: 4 });
          continue;
        }
        const line = d > thick;
        const have = cells.get(key);
        if (have && (have.line < line || (have.line === line && have.d <= d))) continue;
        const sun = dx * SUN[0] + dy * SUN[1];
        const tone = line ? 3 : sun > thick * 0.35 ? 0 : sun < -thick * 0.4 ? 2 : 1;
        cells.set(key, {
          x,
          y,
          line,
          d,
          tone,
          when: Math.min(have?.when ?? Infinity, s + (line ? 2 : d < 0.7 ? 0 : 3)),
        });
      }
  });
  const list = [...cells.values()];
  for (const [key, c] of shades) if (!cells.has(key)) list.push(c);
  return list.sort((a, b) => a.when - b.when);
}

/** Towards the wall and ahead, and always a little down: leaves are heavy. */
const facing = (p, ahead) =>
  Math.atan2(p.oy * Math.cos(ahead) + p.dy * Math.sin(ahead) + 0.3, p.ox * Math.cos(ahead) + p.dx * Math.sin(ahead));

const SPROUT = 17; // so much of it is there from the start
/** Where on each of its rounds what grows: just in front, across the wood, peeking out from behind, and a stalk. */
const SPOTS = [0.5, 2.3, 4.5, 5.6];

/**
 * A plant around the frame of a picture.
 * @param {object} plant BEAN or GLORY.
 * @param {object} place
 * @param {number} place.W Size of the picture.
 * @param {number} place.H
 * @param {number[][]} place.corners Its way along the middle of the timber.
 * @param {number} place.hand 1 if it goes around the picture clockwise, -1 the other way round.
 * @param {number[]} [place.end] Where exactly it ends.
 * @param {number[][]} [place.keepOff] [x, y, radius] of whatever its leaves are not to hide.
 * @param {number} [place.seed]
 */
export function createPlant(plant, { W, H, corners, hand, end, keepOff = [], seed = 1 }) {
  const wound = winding(wayAlong(corners, hand), plant, seed);
  const from = [hand > 0 ? -14 : W + 13, H - 8]; // the soil in its pot
  const upright = { dx: 0, dy: -1, ox: -hand, oy: 0, off: 4, phase: 0.4 };
  const way = [...bow(from, [from[0] - hand * 2.5, from[1] - 17], [wound[0].x, wound[0].y], upright), ...wound];
  const first = way.length - wound.length;
  if (end) {
    const p = way.at(-1);
    way.push(...bow([p.x, p.y], [p.x + p.dx * 5, p.y + p.dy * 5], end, { ...p, phase: 0.4 }));
  }
  const length = way.length * STEP;
  const stem = stemOf(way, plant, W, H);
  const pointAt = (s) => way[clamp(Math.round(s / STEP), 0, way.length - 1)];
  const beside = (p, out) => [p.x + p.ox * (out - p.off), p.y + p.oy * (out - p.off)];
  const rnd = seeded(seed + 30);

  /* its leaves and blossoms: each has its place on the round it takes around the timber */
  const leaves = [];
  const blossoms = []; // the `late` ones are still a tendril until there is something to celebrate
  const free = (x, y) => keepOff.every(([cx, cy, r]) => Math.hypot(x - cx, y - cy) > r);
  const inPicture = (x, y, r) => x + r > -1 && x - r < W + 1 && y + r > -1 && y - r < H + 1;
  const addLeaf = (s, p, out, ahead, size) => {
    let [x, y] = beside(p, out);
    let a = facing(p, ahead);
    const turn = () => Math.round((a / TAU) * 16) + 32;
    const middle = () => [x + Math.cos(a) * size * 0.45, y + Math.sin(a) * size * 0.45];
    // it keeps away from the picture, however it sways
    for (let k = 0; k < 6 && inPicture(...middle(), size * 0.55 + 1); k++) {
      x += p.ox;
      y += p.oy;
    }
    // where the wall ends, it rather points the way the plant grows, or keeps closer to the stem
    const tooFar = () => {
      const { ox, width } = leaf(plant, turn(), size);
      const from = Math.round(x) - ox;
      return Math.max(0, -OUT - from, from + width - W - OUT);
    };
    for (; ahead < 1.5 && tooFar(); ahead += 0.1) a = facing(p, ahead);
    x += Math.sign(W / 2 - x) * tooFar();
    if (free(...middle())) leaves.push({ s, x, y, turn: turn(), size, open: 0, luck: rnd() });
  };
  addLeaf(6, { ...way[14], ...upright, off: 0 }, 1, 0.3, plant.size - 1);
  addLeaf(12, { ...way[26], ...upright, ox: hand, off: 0 }, 1, 0.5, plant.size - 1);
  let next = 0;
  for (let i = first; i < way.length && i * STEP < length - 6; i++) {
    const p = way[i];
    const spot = next % 4;
    const round = (next - spot) / 4;
    if (p.phase < round * TAU + SPOTS[spot]) continue;
    next++;
    const s = i * STEP;
    if (spot === 0) addLeaf(s, p, 5, 0.55 + (rnd() - 0.5) * 0.5, plant.size + (rnd() < 0.4 ? 1 : 0));
    else if (spot === 1) addLeaf(s, p, 0.2, 1.35 + (rnd() - 0.5) * 0.4, plant.size - 1);
    else if (spot === 2) addLeaf(s, p, 5, 0.1 + (rnd() - 0.5) * 0.7, plant.size - (rnd() < 0.5 ? 1 : 0));
    else {
      const [x, y] = beside(p, 7.5);
      const [late, early] = plant === BEAN ? [round % 2 === 0, round % 6 === 3] : [false, false];
      if (free(x, y)) blossoms.push({ s, x, y, late, early, open: 0, luck: rnd() });
    }
  }

  let night = false;
  let painted = 0; // so many pixels of the stem are on the wall
  let grown = null;

  /** A tendril that feels for the next hold: `long` pixels, `side` = which way it turns. */
  const feel = (ctx, p, x, y, t, long, side) => {
    let a = Math.atan2(p.dy + p.oy * 0.5, p.dx + p.ox * 0.5) + side * 0.35 + Math.sin(t * 1.3 + side) * 0.3;
    for (let i = 0; i < long; i++) {
      const f = i / long;
      a += side * (0.04 + 0.66 * f * f) + Math.sin(t * 2.1 + i * 0.4) * 0.05;
      x += Math.cos(a) * 0.9;
      y += Math.sin(a) * 0.9;
      const [px, py] = [Math.round(x), Math.round(y)];
      if (px >= -1 && px <= W && py >= -2 && py <= H) continue;
      ctx.fillStyle = night ? "#123024" : plant.stem[3];
      ctx.fillRect(px, py + 1, 1, 1);
      ctx.fillStyle = night ? "#6fae72" : plant.stem[f > 0.6 ? 0 : 1];
      ctx.fillRect(px, py, 1, 1);
    }
  };

  return {
    length,
    blossoms,
    /** A place on its way, and one beside that, `out` pixels from the middle of the timber. */
    pointAt,
    beside,
    get grown() {
      return grown;
    },
    /** Get dressed for a time of the day and of the year; after that all of its stem has to be painted again. */
    dress(dark, season) {
      night = dark;
      painted = 0;
      for (const o of [...leaves, ...blossoms]) o.light = lightAt(W, o.x, o.y, night);
      for (const l of leaves) {
        l.dress = dressOf(season, l.luck);
        l.season = season;
        l.shown = -1;
      }
    },
    /**
     * Let it grow.
     * @param {number} dt 0 = it is a still picture, everything is where it belongs.
     * @param {number} f How far around it is to be by now, 0 … 1; there is always a sprout.
     * @param {boolean} rush Something to celebrate: the rest of the way in no time.
     * @param {number} [open] All blossoms on so many pixels of its way are to be open.
     * @returns {boolean} It is a young plant again, and all of its stem has to be painted anew.
     */
    step(dt, f, rush, open = -1) {
      const goal = SPROUT + (length - SPROUT) * clamp(f, 0, 1);
      const young = grown != null && goal < grown - 8;
      const jump = grown == null || dt === 0 || young;
      if (jump) grown = goal;
      else if (goal > grown)
        grown = Math.min(goal, grown + ((goal - grown) * (rush ? 3.2 : 2.4) + (rush ? 60 : 1)) * dt);
      for (const l of leaves) l.open = grown < l.s + 1 ? 0 : jump ? 1 : Math.min(1, l.open + dt / 0.45);
      for (const b of blossoms) {
        const age = grown - b.s;
        let want = age < 8 ? 0 : b.late ? 0.5 : age < 26 ? 1 : 2;
        if (age >= 8 && (open > b.s || (b.early && age > 60))) want = 3;
        b.open = jump || want < b.open ? want : Math.min(want, b.open + dt * 3.5);
      }
      return young;
    },
    /** Paint on the wall what has grown of its stem since the last time. */
    paint(wall) {
      for (; painted < stem.length && stem[painted].when <= grown; painted++) {
        const { x, y, tone } = stem[painted];
        if (tone === 4) wall.fillStyle = "rgb(24 12 6 / 0.36)";
        else {
          const c = night ? byNight(ink(plant.stem[tone]), glowAt(W, x, y)) : ink(plant.stem[tone]);
          wall.fillStyle = `rgb(${c & 255} ${(c >> 8) & 255} ${(c >> 16) & 255})`;
        }
        wall.fillRect(x, y, 1, 1);
      }
    },
    /** Draw whatever of it moves. */
    draw(ctx, t) {
      // now and then a breeze runs around the frame
      const breeze = ((t * 46) % (length + 260)) - 60;
      for (const l of leaves) {
        if (!l.open) continue;
        const young = 0.55 + 0.45 * smooth(0, 50, grown - l.s);
        const size = Math.max(3, Math.round(l.size * young * (0.35 + 0.65 * smooth(0, 1, l.open))));
        const near = Math.abs(breeze - l.s);
        const sway = near < 34 ? Math.round(Math.sin(t * 7 + l.luck * 5) * (1 - near / 34) * 1.3) : 0;
        const shown = (l.turn + sway) * 64 + size;
        if (shown !== l.shown) {
          l.picture = leaf(plant, l.turn + sway, size, l.light, l.season, l.dress);
          l.shown = shown;
        }
        stamp(ctx, l.picture, l.x, l.y);
      }
      for (const b of blossoms)
        if (b.open >= 1) stamp(ctx, blossom(plant, Math.floor(b.open) - 1, b.light), b.x, b.y);
        else if (b.late && b.open > 0.3) stamp(ctx, curl(plant, b.light), b.x, b.y);
      if (grown > length - 4) return;
      // behind the timber it feels its way around the outer edge
      const p = pointAt(grown);
      const where = p.phase % TAU;
      const [x, y] = beside(p, where < 3.4 ? p.off : 4.8);
      const long = where < 3.4 ? 1 : smooth(4.2, 5.4, where);
      feel(ctx, p, x, y, t, Math.round(12 * long), hand); // the long one turns towards the wood
      feel(ctx, p, x, y, t + 2, Math.round(8 * long), -hand);
    },
  };
}
