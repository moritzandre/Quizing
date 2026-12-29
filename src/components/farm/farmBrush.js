/* ====================================================================
   FARM BRUSH — how the valley is painted
   --------------------------------------------------------------------
   Framework-free. A picture is first of all a sheet of palette numbers, as
   in an old console: what is wood is wood, whatever light falls on it. Only
   when a sheet is finished it is developed into colours: those of the season,
   of the day or the night, paler with the distance, and warm where a lamp is
   near. So a house is painted once, and the lantern next to it really lights
   it up.

   A material has six tones, from light to dark. The last one is its line:
   whatever stands in front of us has one around it, in the dark tone of its
   own hue. Light comes from the upper left.
   ==================================================================== */

import { bayer } from "../pixelArt.js";
import { TAU, clamp, makeCanvas, pack, rgb } from "../scene/pixelTools.js";

const TONES = 6;
/** The tone of the line around something. */
export const LINE = TONES - 1;

/* ---- what there is to paint with ---- */

/** Everything the valley is made of. A season exchanges some of them (farmLooks.js). */
const MATERIALS = {
  // built
  wood: ["#e8bd7c", "#c98f50", "#a9713c", "#7f4d26", "#53301a", "#2f1a0f"],
  plank: ["#d8c3a2", "#b39873", "#8d7354", "#66503a", "#463527", "#271c14"],
  plaster: ["#fffaf0", "#fbf0d6", "#f1dcae", "#ddbd84", "#b08a58", "#5d4026"],
  thatch: ["#ffe7a6", "#efc568", "#d29b43", "#a8712f", "#794c22", "#452912"],
  slate: ["#c3d0d6", "#97a9b4", "#718592", "#526472", "#3a4956", "#212c37"],
  barn: ["#ee8560", "#d3553a", "#ac3a28", "#7c261d", "#571814", "#33100d"],
  trim: ["#fffdf6", "#fff3dc", "#ecd6b0", "#c7a679", "#8e6c49", "#4a3320"],
  stone: ["#ebe6d9", "#d0c9b8", "#a9a292", "#7f796c", "#5a554c", "#35312c"],
  brick: ["#eda27a", "#cf7753", "#a9543e", "#7e3b2f", "#572720", "#311612"],
  tin: ["#f0f6f4", "#b9ccd0", "#839da6", "#566d79", "#3c505c", "#212f39"],
  coal: ["#8f857d", "#675c56", "#4a403c", "#362e2c", "#281f1e", "#1b1413"],
  teal: ["#9fdccb", "#5fb6a5", "#3c8f86", "#286b69", "#1c4e50", "#123336"],
  tractor: ["#ff9a72", "#e2553a", "#b93527", "#86241d", "#5c1715", "#350e0e"],
  hollow: ["#8a5a35", "#5f3d25", "#422919", "#2e1c11", "#22140c", "#190e08"], // inside, in the dark
  // ground
  grass: ["#c8ec74", "#9bd650", "#6fbb41", "#4b9a3a", "#33762f", "#1d4a22"],
  path: ["#f7e3b0", "#e6c78a", "#cda669", "#a9804c", "#7d5a36", "#483120"],
  soil: ["#bd8a57", "#a06c41", "#7d5133", "#5b3822", "#3f2616", "#26150c"],
  water: ["#e2fbf6", "#a5e3e6", "#62bfd6", "#3a90b8", "#276d96", "#174a6c"],
  snow: ["#ffffff", "#eef5fc", "#d5e5f3", "#b1cce4", "#8bacd0", "#5f7fa8"],
  // what grows
  leaf: ["#cfe978", "#8fcf4d", "#55a23c", "#33762f", "#1e5128", "#12351d"], // the big tree
  bloom: ["#fff8f8", "#ffdfe8", "#fcb8cc", "#ee8cae", "#c9648f", "#7c3560"], // what else is on it
  green: ["#d3ee80", "#96d352", "#5aa83f", "#377d32", "#225729", "#13381d"], // everything else
  fir: ["#8cc48a", "#569a68", "#357650", "#23583f", "#173f31", "#0e2a22"],
  bark: ["#cda274", "#a67c52", "#7e593a", "#5a3d29", "#40291c", "#26170f"],
  straw: ["#ffefb8", "#fbd56a", "#e3a93a", "#b27624", "#7a4b17", "#46290d"],
  // colours
  red: ["#ff9c86", "#ee5445", "#c93333", "#94222b", "#651722", "#3a0e18"],
  orange: ["#ffd08a", "#fda048", "#ea7328", "#b94e1d", "#7f3217", "#4a1c0e"],
  yellow: ["#fff6ae", "#ffe15a", "#f9bf31", "#cf8a1f", "#8e5917", "#50300e"],
  pink: ["#ffe6ee", "#ffb9d1", "#f585ab", "#cb5685", "#8f3762", "#521e3c"],
  violet: ["#e8d0fb", "#c49bee", "#9a6cd2", "#7049a5", "#4c3176", "#2c1c49"],
  blue: ["#cfeaff", "#8cc6f5", "#4f98de", "#336fb5", "#264f86", "#172f55"],
  cloth: ["#ffffff", "#f3f1ea", "#d6dbe2", "#aab7c6", "#76869b", "#3d4a5e"],
  // light
  glass: ["#eafcff", "#b4e0ea", "#79b3c8", "#4d7f98", "#355a72", "#1f3648"],
  lamp: ["#fffdee", "#fff3c4", "#ffe08f", "#ffbe55", "#f58f34", "#a84f1c"],
  // far away
  alp: ["#f2f9fb", "#d9e9f0", "#c3dbe8", "#abcadd", "#94b8d1", "#7fa6c4"],
  field1: ["#e0f39c", "#bfe373", "#9fd058", "#7cb84b", "#5c9a41", "#3f7a37"],
  field2: ["#c5e882", "#9bd45f", "#74bd4e", "#55a045", "#3e813c", "#2b6233"],
  field3: ["#fff3a0", "#ffe35c", "#f6cb3c", "#d9a930", "#ae852c", "#7c6227"],
  field4: ["#dfb98c", "#c39767", "#a57a4f", "#85603f", "#694a32", "#4c3525"],
  field5: ["#b6dd86", "#8cc56b", "#68a85a", "#4d8b4c", "#397040", "#285434"],
  forest: ["#a9d96d", "#74bb52", "#4c9a46", "#347a3e", "#255d35", "#18432a"],
  forest2: ["#ffe4ec", "#fcc0d2", "#ee94b1", "#c9698d", "#96496b", "#5f2f49"],
  roof: ["#ffc79c", "#ee8a62", "#cc5f48", "#9c453b", "#6f3231", "#472226"],
};

const NAMES = Object.keys(MATERIALS);
/** The lightest tone of every material as a palette number; the next ones are darker. */
export const M = Object.fromEntries(NAMES.map((name, i) => [name, 1 + i * TONES]));
const COUNT = 1 + NAMES.length * TONES;
/** These keep some of their warmth at night; everything else turns to blue and green. */
const WARM = new Set([
  "wood",
  "plank",
  "thatch",
  "barn",
  "brick",
  "tractor",
  "path",
  "soil",
  "bark",
  "straw",
  "red",
  "orange",
  "yellow",
  "roof",
]);
/** These shine by themselves. */
const SHINES = new Set(["lamp"]);

/** A tone of a material, f = 0 (light) … 1 (dark), dithered where one goes over into the next. */
export const tone = (m, f, x, y) => m + clamp(Math.floor(f * (LINE - 1) + bayer(x, y)), 0, LINE - 1);
/** The same without dithering: clear shapes. */
export const flat = (m, f) => m + clamp(Math.round(f * (LINE - 1)), 0, LINE - 1);
/** One step into the shade. */
export const darker = (c, by = 1) => (c ? c + Math.min(by, Math.max(0, LINE - 1 - ((c - 1) % TONES))) : 0);
/** One step into the light. */
export const lighter = (c, by = 1) => (c ? c - Math.min(by, (c - 1) % TONES) : 0);
const lineOf = (c) => c - ((c - 1) % TONES) + LINE;

/* ---- sheets ---- */

/**
 * @typedef {object} Sheet
 * @property {number} w
 * @property {number} h
 * @property {Uint16Array} px Palette numbers row by row, 0 = nothing there.
 */

/** @returns {Sheet} an empty one */
export function sheet(w, h) {
  w = Math.max(1, Math.ceil(w));
  h = Math.max(1, Math.ceil(h));
  return { w, h, px: new Uint16Array(w * h) };
}

export const at = (s, x, y) => (x < 0 || y < 0 || x >= s.w || y >= s.h ? 0 : s.px[y * s.w + x]);

export function dot(s, x, y, c) {
  x = Math.round(x);
  y = Math.round(y);
  if (c && x >= 0 && y >= 0 && x < s.w && y < s.h) s.px[y * s.w + x] = c;
}

/** Fill a rectangle with a palette number, or with `paint(x, y)`. */
export function rect(s, x, y, w, h, paint) {
  const x0 = Math.max(0, Math.round(x));
  const y0 = Math.max(0, Math.round(y));
  const x1 = Math.min(s.w, Math.round(x) + Math.round(w));
  const y1 = Math.min(s.h, Math.round(y) + Math.round(h));
  const plain = typeof paint === "number";
  for (let j = y0; j < y1; j++)
    for (let i = x0; i < x1; i++) {
      const c = plain ? paint : paint(i, j);
      if (c) s.px[j * s.w + i] = c;
    }
}

/** Fill a shape with straight sides, `points` = [[x, y], …]. */
export function poly(s, points, paint) {
  const plain = typeof paint === "number";
  let top = Infinity;
  let bottom = -Infinity;
  for (const [, y] of points) {
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
  }
  const y1 = Math.min(s.h - 1, Math.floor(bottom));
  for (let y = Math.max(0, Math.ceil(top - 0.5)); y <= y1; y++) {
    const cuts = [];
    for (let i = 0, n = points.length; i < n; i++) {
      const [ax, ay] = points[i];
      const [bx, by] = points[(i + 1) % n];
      if (ay <= y + 0.5 !== by <= y + 0.5) cuts.push(ax + ((y + 0.5 - ay) / (by - ay)) * (bx - ax));
    }
    cuts.sort((a, b) => a - b);
    for (let i = 0; i + 1 < cuts.length; i += 2) {
      const x1 = Math.min(s.w, Math.round(cuts[i + 1]));
      for (let x = Math.max(0, Math.round(cuts[i])); x < x1; x++) {
        const c = plain ? paint : paint(x, y);
        if (c) s.px[y * s.w + x] = c;
      }
    }
  }
}

/** Fill an oval. `paint(x, y, dx, dy)` also hears how far that is from its middle (−1 … 1). */
export function oval(s, cx, cy, rx, ry, paint) {
  const plain = typeof paint === "number";
  const y1 = Math.min(s.h - 1, Math.ceil(cy + ry));
  const x1 = Math.min(s.w - 1, Math.ceil(cx + rx));
  for (let y = Math.max(0, Math.floor(cy - ry)); y <= y1; y++) {
    const dy = (y - cy) / (ry + 0.35);
    for (let x = Math.max(0, Math.floor(cx - rx)); x <= x1; x++) {
      const dx = (x - cx) / (rx + 0.35);
      if (dx * dx + dy * dy > 1) continue;
      const c = plain ? paint : paint(x, y, dx, dy);
      if (c) s.px[y * s.w + x] = c;
    }
  }
}

/** A ball of a material, lit from the upper left. */
export const ball = (s, cx, cy, r, m, from = 0, ry = r) =>
  oval(s, cx, cy, r, ry, (x, y, dx, dy) => tone(m, clamp(from + 0.36 + dx * 0.34 + dy * 0.46, 0, 1), x, y));

/** A line, one pixel wide. */
export function line(s, x0, y0, x1, y1, c) {
  const n = Math.max(1, Math.round(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
  for (let i = 0; i <= n; i++) dot(s, x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, c);
}

/**
 * A trunk, a branch, a rope: `path` = [[x, y, radius], …].
 * @param {(x: number, y: number, side: number, along: number) => number} paint `side` = −1 (its left or
 *   upper edge) … 1, `along` = pixels from its beginning.
 */
export function limb(s, path, paint) {
  let gone = 0;
  for (let i = 0; i + 1 < path.length; i++) {
    const [ax, ay, ar] = path[i];
    const [bx, by, br] = path[i + 1];
    const long = Math.hypot(bx - ax, by - ay) || 0.01;
    const [ux, uy] = [(bx - ax) / long, (by - ay) / long];
    // the side that looks up and to the left is the lit one
    const flip = uy * 0.62 - ux * 0.78 > 0 ? 1 : -1;
    const r = Math.max(ar, br);
    const y1 = Math.min(s.h - 1, Math.ceil(Math.max(ay, by) + r));
    const x1 = Math.min(s.w - 1, Math.ceil(Math.max(ax, bx) + r));
    for (let y = Math.max(0, Math.floor(Math.min(ay, by) - r)); y <= y1; y++)
      for (let x = Math.max(0, Math.floor(Math.min(ax, bx) - r)); x <= x1; x++) {
        const t = clamp((x - ax) * ux + (y - ay) * uy, 0, long);
        const rr = Math.max(0.5, ar + ((br - ar) * t) / long);
        const [dx, dy] = [x - ax - ux * t, y - ay - uy * t];
        if (dx * dx + dy * dy > rr * rr) continue;
        const c = paint(x, y, clamp(((dx * uy - dy * ux) * -flip) / rr, -1, 1), gone + t);
        if (c) s.px[y * s.w + x] = c;
      }
    gone += long;
  }
}

/** A curve through the given points, as a path for `limb` (or a line of [x, y]). */
export function curve(points, steps = 6) {
  const out = [];
  const p = (i) => points[clamp(i, 0, points.length - 1)];
  for (let i = 0; i + 1 < points.length; i++) {
    const [a, b, c, d] = [p(i - 1), p(i), p(i + 1), p(i + 2)];
    for (let k = 0; k < steps; k++) {
      const t = k / steps;
      out.push(
        b.map(
          (v, n) =>
            0.5 *
            (2 * v +
              (c[n] - a[n]) * t +
              (2 * a[n] - 5 * v + 4 * c[n] - d[n]) * t * t +
              (3 * v - a[n] - 3 * c[n] + d[n]) * t * t * t),
        ),
      );
    }
  }
  out.push(points.at(-1));
  return out;
}

/** Print rows of letters with the upper left corner at x/y; `key` = letter → palette number. */
export function print(s, rows, x, y, key) {
  x = Math.round(x);
  y = Math.round(y);
  rows.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) dot(s, x + i, y + j, key[row[i]] || 0);
  });
}

/** Lay one sheet onto another. */
export function put(s, piece, x, y, flip = false) {
  x = Math.round(x);
  y = Math.round(y);
  for (let j = Math.max(0, -y); j < piece.h && y + j < s.h; j++)
    for (let i = 0; i < piece.w; i++) {
      const to = x + (flip ? piece.w - 1 - i : i);
      const c = piece.px[j * piece.w + i];
      if (c && to >= 0 && to < s.w) s.px[(y + j) * s.w + to] = c;
    }
}

/* ---- what happens to a finished piece ---- */

/**
 * The line around everything on a sheet, in the dark tone of what it runs along; on the side that the light comes from
 * it is a softer one.
 * @param {Sheet} s Needs one free pixel all around (two for a heavy line).
 * @param {boolean} [heavy] For something big: twice as wide in the shade, and as good as gone in the light.
 */
export function outline(s, heavy = false) {
  const { w, h, px } = s;
  const found = [];
  const look = (list) => {
    for (const [i, c] of list) px[i] = c;
  };
  const inLight = heavy ? 2 : 1; // so many tones lighter
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (px[i]) continue;
      const lit = (y + 1 < h && px[i + w]) || (x + 1 < w && px[i + 1]) || 0;
      const shaded = (x > 0 && px[i - 1]) || (y > 0 && px[i - w]) || 0;
      if (lit || shaded) found.push([i, shaded ? lineOf(lit || shaded) : lineOf(lit) - inLight]);
    }
  look(found);
  if (!heavy) return s;
  const more = [];
  for (const [i, c] of found) {
    if (c !== lineOf(c)) continue;
    const x = i % w;
    // (only where the piece is to the left of it, or above)
    if (x + 1 < w && !px[i + 1] && x > 0 && px[i - 1] && (px[i - 1] - 1) % TONES !== LINE) more.push([i + 1, c]);
    if (i + w < px.length && !px[i + w] && i >= w && px[i - w] && (px[i - w] - 1) % TONES !== LINE)
      more.push([i + w, c]);
  }
  look(more);
  return s;
}

/**
 * Nothing on this farm is quite straight: every row moves sideways by dx(y), every column up or down by dy(x).
 * @param {Sheet} s Needs enough room around for that.
 * @returns {{sheet: Sheet, to: (x: number, y: number) => [number, number]}} `to` = where a place has got to
 */
export function crook(s, dx, dy) {
  const { w, h } = s;
  const out = sheet(w, h);
  const left = Array.from({ length: h }, (_, y) => Math.round(dx(y)));
  const down = Array.from({ length: w }, (_, x) => Math.round(dy(x)));
  for (let x = 0; x < w; x++)
    for (let y = 0; y < h; y++) {
      const from = y - down[x];
      if (from >= 0 && from < h) out.px[y * w + x] = at(s, x - left[from], from);
    }
  return {
    sheet: out,
    to(x, y) {
      const nx = clamp(Math.round(x), 0, w - 1) + left[clamp(Math.round(y), 0, h - 1)];
      return [nx, Math.round(y) + down[clamp(nx, 0, w - 1)]];
    },
  };
}

/** The shade something throws on what is already there: an oval, soft at its edge. */
export function shadow(s, cx, cy, rx, ry, by = 1) {
  oval(s, cx, cy, rx, ry, (x, y, dx, dy) => {
    const c = at(s, Math.round(x), Math.round(y));
    if (!c) return 0;
    return darker(c, (1 - dx * dx - dy * dy) * 2.6 > bayer(x, y) ? by : 0);
  });
}

/** How the shade of something lies on the ground: for every pixel it is high, so far to the right, and so far down. */
export const SHADE = [0.62, 0.24];

/**
 * The shade that a piece throws onto the ground: its own shape, lying there to the lower right.
 * @param {Sheet} s The ground, before the piece stands on it.
 * @param {Sheet} piece
 * @param {number} left Where its corner will be. @param {number} top
 * @param {number} foot The row where it stands.
 * @param {Uint8Array} dark One for every pixel of the ground: no place gets darker twice.
 * @param {number} by How many tones.
 */
export function cast(s, piece, left, top, foot, dark, by) {
  for (let j = 0; j < piece.h; j++) {
    const up = foot - top - j;
    const y = Math.round(foot + up * SHADE[1]);
    if (up < 0 || y >= s.h) continue;
    const from = left + Math.round(up * SHADE[0]);
    for (let i = Math.max(0, -from); i < piece.w && from + i < s.w; i++) {
      const n = y * s.w + from + i;
      if (dark[n] || !piece.px[j * piece.w + i]) continue;
      dark[n] = 1;
      s.px[n] = darker(s.px[n], by);
    }
  }
}

/**
 * Snow on everything that looks up into the sky, `deep` = how much of it on something wide.
 * @param {object} [how]
 * @param {number} [how.m] Snow, or hoarfrost.
 * @param {(x: number, y: number) => boolean} [how.where]
 * @param {boolean} [how.lined] The sheet has its line already: that gets paler, and the snow lies below it.
 * @param {number} [how.up] How many pixels it piles up above the edge.
 */
export function snowOn(s, deep = 2, { m = M.snow, where, lined = false, up = 0 } = {}) {
  const { w, h, px } = s;
  const before = px.slice();
  for (let x = 0; x < w; x++)
    for (let y = 0; y < h; y++) {
      const i = y * w + x;
      if (!before[i] || (y > 0 && before[i - w]) || (where && !where(x, y))) continue;
      // the farther from an edge, the thicker
      let edge = 0;
      while (
        edge < deep &&
        x - edge > 0 &&
        x + edge + 1 < w &&
        lies(before, w, h, x - edge - 1, y) &&
        lies(before, w, h, x + edge + 1, y)
      )
        edge++;
      const thick = Math.min(deep, edge + 1);
      if (lined) px[i] = m + 4;
      const from = y + (lined ? 1 : 0);
      for (let j = from - Math.min(up, edge); j < from + thick && j < h; j++) {
        if (j < 0) continue;
        if (j >= from && !before[j * w + x]) break;
        px[j * w + x] = m + (j <= from ? 0 : j === from + thick - 1 ? 2 : 1);
      }
    }
  return s;
}

/** A roof under deep snow: of whatever is made of these `materials` only the eaves still look out. */
export function snowRoof(s, materials, { noise, skirt = 4 }) {
  const { w, h, px } = s;
  const roof = (c) => materials.some((m) => c >= m && c < m + TONES);
  for (let x = 0; x < w; x++)
    for (let y = 0; y < h; y++) {
      if (!roof(px[y * w + x])) continue;
      const from = y;
      while (y < h && roof(px[y * w + x])) y++;
      const until = y - skirt - Math.round((noise(x / 5, from / 30) - 0.5) * 5);
      for (let j = from; j < until; j++) {
        const i = j * w + x;
        const dark = (px[i] - 1) % TONES > 2;
        const f = j - from < 2 ? 0 : until - j < 3 ? 0.66 : 0.06 + noise(x / 11, j / 6) * 0.34 + (dark ? 0.16 : 0);
        px[i] = flat(M.snow, f);
      }
      if (until > from) px[until * w + x] = darker(px[until * w + x], 2);
    }
  return s;
}

/** Is there an edge to lie on, about as high as y? */
const lies = (px, w, h, x, y) => {
  for (let k = -1; k <= 1; k++) {
    const j = y + k;
    if (j > 0 && j < h && px[j * w + x] && !px[(j - 1) * w + x]) return true;
  }
  return false;
};

/* ---- from palette numbers to colours ---- */

const FOG = 14; // how many steps there are from clear to gone …
const LIT = 7; // … and from dark to right beside the lamp
/** Which of these steps a pixel gets, dithered where one goes over into the next. */
const lampStep = (glow, x, y) => Math.min(LIT, Math.floor(glow * LIT + bayer(x, y) * 0.98));
const MOONLIT = [0.2, 0.1, 0.03, 0, 0, 0]; // how much of the moon lies on each tone
const toward = (a, b, f) => a + (b - a) * f;
const mixed = (a, b, f) => [toward(a[0], b[0], f), toward(a[1], b[1], f), toward(a[2], b[2], f)];
const lightOf = (c) => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11;
/** Nothing in the valley is darker than these two, by day and by night. */
const DEEPEST = [lightOf(rgb("#2b180e")), lightOf(rgb("#0b1a24"))];
const WHITE = [255, 255, 255];

/**
 * The colours of a day (or night) of the year.
 * @param {object} look From farmLooks.js.
 * @param {boolean} night
 * @returns {{day: number[][], own: number[][], inThisLight: Function, look: object, night: boolean}} `own` = every
 *   palette number as it looks now, `day` = by day; `inThisLight(c, i, warm)` = the same for any other colour that is
 *   the i-th tone of something (0 = light … LINE), `warm` = wood, straw, tomatoes: they keep some of their warmth at night
 */
export function mixColours(look, night) {
  const tint = rgb(look.light?.tint || "#ffffff");
  const deep = rgb(look.light?.shade || "#2b180e");
  const [bright, dim] = [look.light?.bright ?? 0, look.light?.dim ?? 0];
  const dark = night ? rgb(look.dark.tint) : null;
  const moon = night ? rgb(look.dark.moon || "#a9d2ff") : null;
  const least = DEEPEST[night ? 1 : 0];
  const lifted = (c) => mixed(c, WHITE, Math.max(0, least - lightOf(c)) / 255);
  const inThisLight = (c, i, warm) => {
    if (night) {
      // moonlight is cool, and what doesn't get any sinks into the blue
      const { dim: much = 0.72, blue = 0.42 } = look.dark;
      const lit = much * (1.16 - i * 0.07);
      const [r, g, b] = warm ? [1.02, 0.88, 1.02] : [0.86, 0.97, 1.12];
      const cool = mixed([c[0] * lit * r, c[1] * lit * g, c[2] * lit * b], dark, blue * (0.72 + i * 0.12));
      return lifted(mixed(cool, moon, MOONLIT[i]));
    }
    // the light of the season: lit tones take on its colour, dark ones that of the shade
    const tinted = mixed(c, [(c[0] * tint[0]) / 255, (c[1] * tint[1]) / 255, (c[2] * tint[2]) / 255], bright);
    return lifted(mixed(tinted, deep, dim * (1 - lightOf(c) / 255) * (i === LINE ? 0.4 : 1)));
  };
  const day = [[0, 0, 0]];
  const own = [[0, 0, 0]];
  for (const name of NAMES) {
    const given = night && look.paintNight?.[name];
    (look.paint?.[name] || MATERIALS[name]).forEach((hex, i) => {
      const c = rgb(hex);
      const now = SHINES.has(name) ? c : given ? rgb(given[i]) : inThisLight(c, i, WARM.has(name));
      day.push(night ? c : now);
      own.push(now);
    });
  }
  return { day, own, inThisLight, look, night };
}

/** What lamplight makes of a colour: `now` = how it looks without, `day` = by day, `l` = how much of it there is. */
const lamplit = (now, day, l) =>
  mixed(now, [Math.min(255, day[0] * 1.12 + 12), Math.min(255, day[1] * 0.84 + 6), day[2] * 0.52], l * 0.92);
/** What lies under snow in winter; at other times of the year they are green or brown. */
const GROUND = new Set(["snow", "grass", "path", "roof", "field1", "field2", "field3", "field4", "field5"]);
/**
 * The same for snow. Where yellow light and blue snow meet, half and half, they would make grey, and it would look like
 * sand. So it turns rose there, and right beside the lamp it is cream rather than orange.
 */
function snowByLamp(now, day, l) {
  const white = clamp((day[0] - 120) / 90, 0, 1) * clamp(1 + (day[2] - day[0]) / 14, 0, 1);
  if (!white) return lamplit(now, day, l);
  const light = [Math.min(255, day[0] * 1.12 + 12), day[1] * (0.84 + 0.05 * white) + 6, day[2] * (0.52 + 0.14 * white)];
  const rose = white * Math.sin(l * Math.PI);
  return mixed(now, light, l * 0.92).map((v, i) => clamp(v + [30, 0, 10][i] * rose, 0, 255));
}

/**
 * Turn a sheet into a picture, a few rows at a time.
 * @param {Sheet} s
 * @param {object} colours From mixColours.
 * @param {object} [air]
 * @param {number} [air.far] 0 = right in front of us … 1 = as good as gone.
 * @param {(x: number, y: number) => number} [air.mist] How much more of the haze there is at a place (0 … 1).
 * @param {Float32Array} [air.glow] Lamplight for every pixel (0 … 1), see `lampLight`.
 * @param {[number, number]} [air.rows] From which row to which one there is something: the picture is only as high as that.
 * @yields after every few rows
 * @returns {Generator<void, HTMLCanvasElement>}
 */
export function* develop(s, { day, own, look }, { far = 0, mist, glow, rows } = {}) {
  const { w, px } = s;
  const [from, to] = [Math.max(0, rows?.[0] ?? 0), Math.min(s.h, rows?.[1] ?? s.h)];
  const haze = rgb(look.haze);
  const tables = [];
  const table = (fog, lit) => {
    const f = fog / FOG;
    const list = new Uint32Array(COUNT);
    for (let i = 1; i < COUNT; i++) {
      const name = NAMES[Math.floor((i - 1) / TONES)];
      let c = lit ? (GROUND.has(name) ? snowByLamp : lamplit)(own[i], day[i], lit / LIT) : own[i];
      const shines = SHINES.has(name);
      c = mixed(c, haze, clamp(shines ? f * 0.45 : f, 0, 1));
      list[i] = pack(Math.round(c[0]), Math.round(c[1]), Math.round(c[2]));
    }
    return list;
  };
  // the haze of a layer is one clear step; only where it gets thicker, one goes over into the next
  const base = Math.round(far * FOG);
  const canvas = makeCanvas(w, to - from);
  const ctx = canvas.getContext("2d");
  const img = ctx.createImageData(w, to - from);
  const buf = new Uint32Array(img.data.buffer);
  for (let y = from; y < to; y++) {
    for (let x = 0, i = y * w, out = (y - from) * w; x < w; x++, i++, out++) {
      const c = px[i];
      if (!c) continue;
      const d = bayer(x, y);
      const fog = mist ? Math.min(FOG, base + Math.floor(mist(x, y) * FOG + d)) : base;
      const lit = glow ? lampStep(glow[i], x, y) : 0;
      const n = fog * (LIT + 1) + lit;
      buf[out] = (tables[n] ??= table(fog, lit))[c];
    }
    if (y % 24 === 23) yield;
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

/**
 * How much lamplight arrives where.
 * @param {number} w
 * @param {number} h
 * @param {Array<{x: number, y: number, r: number, flat?: number, power?: number}>} lamps `flat` = how much
 *   lower than wide the light falls (on the ground).
 * @param {number} [left] Where the corner of the picture is, seen from the same place as the lamps. @param {number} [top]
 * @param {Float32Array} [glow] What there is already of other lamps: their light is added to it.
 */
export function lampLight(w, h, lamps, left = 0, top = 0, glow = new Float32Array(w * h)) {
  for (const lamp of lamps) {
    const { r, flat: squash = 1, power = 1 } = lamp;
    const [x, y] = [lamp.x - left, lamp.y - top];
    const ry = r * squash;
    const y1 = Math.min(h - 1, Math.ceil(y + ry));
    const x1 = Math.min(w - 1, Math.ceil(x + r));
    for (let j = Math.max(0, Math.floor(y - ry)); j <= y1; j++)
      for (let i = Math.max(0, Math.floor(x - r)); i <= x1; i++) {
        const d = Math.hypot((i - x) / r, (j - y) / ry);
        if (d >= 1) continue;
        const n = j * w + i;
        glow[n] = 1 - (1 - glow[n]) * (1 - power * (1 - d) ** 1.25);
      }
  }
  return glow;
}

/** A small sheet, all at once. */
export function print2canvas(s, colours, air) {
  const job = develop(s, colours, air);
  for (;;) {
    const { done, value } = job.next();
    if (done) return value;
  }
}

/** Snow and hoarfrost on the pictures of the library (stencil.js), and which of our tones they are. */
const CAPS = { "#ffffff": M.snow, "#e6f0fb": M.snow + 1, "#d9ecfb": M.snow + 1, "#bdd2ea": M.snow + 3 };

/**
 * A picture of the edition's library (crops.js, things.js) in the light of this valley, as if it had been painted here.
 * @param {import("./stencil.js").Picture} picture As it looks by day.
 * @param {object} colours From mixColours.
 * @param {number | Float32Array} [glow] Lamplight on all of it, or for every pixel (0 … 1), see `lampLight`.
 * @param {string[]} [flames] What shines by itself: the colour of these pixels, "" for all others.
 * @returns {HTMLCanvasElement}
 */
export function inLight({ w, h, px }, { day, own, inThisLight }, glow = 0, flames) {
  const known = new Map();
  const toneOf = (hex) => {
    if (CAPS[hex]) return [own[CAPS[hex]], day[CAPS[hex]]];
    const c = rgb(hex);
    const i = clamp(Math.round((1 - lightOf(c) / 255) * 6.2 - 0.6), 0, LINE);
    return [inThisLight(c, i, c[0] > c[2] * 1.25 && c[0] >= c[1] * 0.98), c];
  };
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext("2d");
  const img = ctx.createImageData(w, h);
  const buf = new Uint32Array(img.data.buffer);
  px.forEach((hex, i) => {
    if (!hex) return;
    const flame = flames?.[i];
    const everywhere = typeof glow === "number";
    const level = flame ? 0 : everywhere ? Math.round(glow * LIT) : lampStep(glow[i], i % w, Math.floor(i / w));
    const key = flame || hex + level;
    if (!known.has(key)) {
      const [now, light] = flame ? [rgb(flame)] : toneOf(hex);
      const byLamp = CAPS[hex] ? snowByLamp : lamplit;
      known.set(key, pack(...(level ? byLamp(now, light, level / LIT) : now).map(Math.round)));
    }
    buf[i] = known.get(key);
  });
  ctx.putImageData(img, 0, 0);
  return canvas;
}

/** Where the points of a circle are, for petals and spokes: [[x, y], …] */
export const around = (n, r, start = 0) =>
  Array.from({ length: n }, (_, i) => [Math.cos(start + (i / n) * TAU) * r, Math.sin(start + (i / n) * TAU) * r]);
