/* ====================================================================
   FARM ASSETS — bakes the small pictures the farm's interface is made of
   --------------------------------------------------------------------
   `npm run farm:assets` writes src/components/farm/ui/*.png: the wooden
   frames, what grows on them in each season, the grain of the big buttons,
   the bales of the podium. src/farm.css puts them where they belong; they
   are so small that the build writes them right into the stylesheet.
   Re-run it after changing a drawing or the tones in farm/palette.js.
   Plain node, no dependencies; the output is the same on every run.
   ==================================================================== */

import { mkdirSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { BARN, LEAF, PARCHMENT, STRAW, TIN, WOOD } from "../src/components/farm/palette.js";

const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "components", "farm", "ui");

/** Deterministic random numbers, so a re-run changes nothing. */
function seeded(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const whole = (random, from, to) => from + Math.floor(random() * (to - from + 1));

/* ---- paper to paint on: "#rrggbb" or "#rrggbbaa" per pixel, null = see-through ---- */

const paper = (w, h) => ({ w, h, px: Array(w * h).fill(null) });
function dot(p, x, y, color) {
  if (x >= 0 && y >= 0 && x < p.w && y < p.h) p.px[y * p.w + x] = color;
}
function bar(p, x, y, w, h, color) {
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) dot(p, i, j, color);
}
/** A character grid; characters that aren't in the palette leave what is there. */
function stamp(p, rows, x, y, palette) {
  rows.forEach((row, j) => [...row].forEach((ch, i) => ch in palette && dot(p, x + i, y + j, palette[ch])));
}

/* ---- wood ---- */

/** The tones of a beam: the line around it, its lit edge, two for the face, its shaded edge. */
const DAY = {
  line: "#4b2a15",
  lit: WOOD[0],
  face: WOOD[1],
  dull: WOOD[2],
  dark: WOOD[3],
  shadow: "#53301a4d",
  aged: "#c98f5038",
};
const NIGHT = {
  line: "#120d0c",
  lit: "#c08b52",
  face: "#875a35",
  dull: "#6d4527",
  dark: "#472b19",
  shadow: "#0b07056b",
  aged: "#0b070540",
};
const NAIL = {
  day: { a: TIN[0], b: TIN[2], c: "#3c2412" },
  night: { a: "#a9b9b6", b: "#5c6c70", c: "#120d0c" },
};

/**
 * A beam made of several planks, none quite like the next. Runs from 0 to `length` and fits to
 * itself at the ends. `put(along, across, color)` = where that is in the picture; across, 0 is
 * the side the light comes from.
 */
function beam(put, length, tones, random, { inside }) {
  let at = 0;
  let last = 0;
  while (at < length) {
    const left = length - at;
    const size = left < 44 ? left : Math.min(left - 18, whole(random, 24, 46));
    // some planks are a little slimmer than their neighbours
    const slim = size < left && last === 0 && random() < 0.6 ? 1 : 0;
    last = slim;
    const outer = inside ? 0 : slim;
    const inner = inside ? 4 - slim : 4;
    const [face, dull] = random() < 0.32 ? [tones.dull, tones.dull] : [tones.face, tones.dull];
    for (let i = at; i < at + size; i++) {
      for (let k = outer; k <= inner; k++) {
        const color = inside
          ? [tones.dull, tones.lit, face, tones.dark, tones.line][k + (inner < 4 && k > 2 ? 1 : 0)]
          : [tones.line, tones.lit, face, dull, tones.dark][k - outer + (outer && k > 2 ? 1 : 0)];
        put(i, k, color);
      }
    }
    // grain: long streaks along the face
    for (let n = whole(random, 2, 3); n > 0; n--) {
      const long = whole(random, 4, 11);
      const from = at + whole(random, 2, Math.max(3, size - long - 3));
      for (let i = from; i < Math.min(from + long, at + size - 2); i++) put(i, 2 + (inside ? 0 : slim), tones.dull);
    }
    // the lit edge is worn here and there
    for (let i = at + 3; i < at + size - 3; i++) if (random() < 0.07) put(i, 1 + (inside ? 0 : slim), face);
    // where two planks meet: a gap, and a nail on this side of it
    put(at, 1 + outer, tones.dark);
    put(at, 2 + (inside ? 0 : outer), tones.line);
    if (!inside && !slim) put(at, 3, tones.line);
    if (size > 22) {
      put(at + 3, 2 + (inside ? 0 : slim), tones.line);
      put(at + size - 3, 2 + (inside ? 0 : slim), tones.line);
    }
    at += size;
  }
}

/** The block in a corner of the frame, with the nail that holds it. */
const BLOCK = ["-ooooo-", "olllldo", "olfffdo", "olfabdo", "olfbcdo", "oddddDo", "-ooooo-"];

const CORNER = 8;
const TILE = { across: 136, down: 72 };

/**
 * The frame of a card in nine parts (border-image): four corners, and beams between them that
 * repeat. It is five pixels thick; what is left of a slice is the shadow on what it frames.
 */
function frame(tones, nail) {
  const p = paper(CORNER * 2 + TILE.across, CORNER * 2 + TILE.down + 1);
  const random = seeded(17);
  const right = p.w - 1;
  const bottom = p.h - 2;
  // (a pixel of beam belongs to the corners: the blocks are smaller than a slice)
  const above = [tones.line, tones.lit, tones.face, tones.dull, tones.dark];
  const below = [tones.dull, tones.lit, tones.face, tones.dark, tones.line];
  for (let k = 0; k < 5; k++) {
    bar(p, CORNER - 1, k, p.w - 2 * CORNER + 2, 1, above[k]);
    bar(p, CORNER - 1, bottom - 4 + k, p.w - 2 * CORNER + 2, 1, below[k]);
    bar(p, k, CORNER - 1, 1, bottom - 2 * CORNER + 3, above[k]);
    bar(p, right - 4 + k, CORNER - 1, 1, bottom - 2 * CORNER + 3, below[k]);
  }
  for (const edge of [0, bottom - 4]) bar(p, CORNER, edge, TILE.across, 5, null);
  for (const edge of [0, right - 4]) bar(p, edge, CORNER, 5, TILE.down, null);
  beam((i, k, c) => dot(p, CORNER + i, k, c), TILE.across, tones, random, { inside: false });
  beam((i, k, c) => dot(p, CORNER + i, bottom - 4 + k, c), TILE.across, tones, random, { inside: true });
  beam((i, k, c) => dot(p, k, CORNER + i, c), TILE.down, tones, random, { inside: false });
  beam((i, k, c) => dot(p, right - 4 + k, CORNER + i, c), TILE.down, tones, random, { inside: true });
  // what is framed has darkened along the edge
  const aged = seeded(29);
  for (let deep = 5; deep < CORNER; deep++) {
    const often = [0.72, 0.4, 0.16][deep - 5];
    const mark = (x, y) => aged() < often && dot(p, x, y, tones.aged);
    for (let x = deep; x <= right - deep; x++) [deep, bottom - deep].forEach((y) => mark(x, y));
    for (let y = deep + 1; y < bottom - deep; y++) [deep, right - deep].forEach((x) => mark(x, y));
  }
  // the upper and the left beam throw a shadow on it, the lower one on what is behind the card
  bar(p, 5, 5, p.w - 10, 1, tones.shadow);
  bar(p, 5, 6, 1, bottom - 10, tones.shadow);
  bar(p, 1, bottom + 1, p.w - 2, 1, tones.shadow);
  const palette = { o: tones.line, l: tones.lit, f: tones.face, d: tones.dull, D: tones.dark, ...nail };
  for (const x of [0, right - 6]) for (const y of [0, bottom - 6]) stamp(p, BLOCK, x, y, palette);
  return p;
}

/* ---- what is inside a frame ---- */

/** Paper with fibres in it: a few flecks per square, so faint that text doesn't mind. */
function fibres() {
  const p = paper(96, 96);
  const random = seeded(5);
  for (let n = 0; n < 15; n++) {
    const [x, y] = [whole(random, 0, 95), whole(random, 0, 95)];
    const long = whole(random, 2, 6);
    const sinks = random() < 0.5 ? 1 : -1;
    for (let i = 0; i < long; i++)
      dot(p, (x + i) % 96, (y + 96 + (i > long / 2 ? sinks : 0)) % 96, `${PARCHMENT[3]}42`);
  }
  return p;
}

/** The grain of one big board, just enough to tell it from a sheet of plastic. */
function board(dark, light) {
  const p = paper(96, 64);
  const random = seeded(41);
  for (let y = 0; y < p.h; y += whole(random, 3, 6)) {
    let x = whole(random, 0, 40);
    for (const end = x + 96; x < end; x += whole(random, 14, 40)) {
      const tone = random() < 0.4 ? dark : light;
      for (let long = whole(random, 8, 30); long > 0 && x < end; long--, x++) dot(p, x % 96, y, tone);
    }
  }
  return p;
}

/** Three boards one above the other, for a wall or a bench of any colour: the gaps between them,
    an edge that catches the light, a joint here and there, and a little grain. */
function planks({ gap, edge, streak }) {
  const p = paper(96, 48);
  const random = seeded(9);
  for (let y = 0; y < p.h; y += 16) {
    bar(p, 0, y, 96, 1, edge);
    bar(p, 0, y + 15, 96, 1, gap);
    const joint = [22, 71, 46][y / 16];
    bar(p, joint, y, 1, 15, gap);
    for (const x of [joint - 3, joint + 3]) for (const nail of [4, 10]) dot(p, x, y + nail, gap);
    for (let k = y + whole(random, 2, 4); k < y + 14; k += whole(random, 3, 5)) {
      const from = whole(random, 0, 95);
      for (let i = whole(random, 9, 34); i > 0; i--) dot(p, (from + i) % 96, k, streak);
    }
  }
  return p;
}

/**
 * A note: a strip of paper that has been torn off at both ends (at night: a slat that has split).
 * In nine parts, like the frame; along the ends it fits to itself.
 */
function note({ line, lit, face, dull, shade, shadow }) {
  const p = paper(40, 26);
  const random = seeded(12);
  const last = p.h - 2;
  // how far in the paper begins, row by row; the middle part of it comes again and again
  const torn = () => {
    const rows = [2];
    while (rows.length <= last) rows.push(Math.max(0, Math.min(4, rows.at(-1) + whole(random, -1, 1))));
    rows[NOTE.end.y] = rows[NOTE.end.y - 1] = rows[last - NOTE.end.y] = rows[last - NOTE.end.y + 1] = 2;
    return rows;
  };
  const [left, right] = [torn(), torn().map((far) => p.w - 1 - far)];
  const inside = (x, y) => y >= 0 && y <= last && x >= left[y] && x <= right[y];
  for (let y = 0; y <= last; y++)
    for (let x = left[y]; x <= right[y]; x++) {
      const rim = !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1);
      const low = !inside(x, y + 2) || !inside(x + 2, y);
      dot(
        p,
        x,
        y,
        rim ? line : !inside(x, y - 2) || !inside(x - 2, y) ? lit : low ? shade : !inside(x, y + 3) ? dull : face,
      );
    }
  bar(p, 3, last + 1, p.w - 6, 1, shadow);
  return p;
}
const NOTE = { end: { x: 9, y: 5 } };
const PAPER = {
  day: { line: "#a9713c", lit: "#fffdf6", face: "#fff8e8", dull: "#fbf0d6", shade: "#f1dcae", shadow: "#53301a4d" },
  night: { line: "#120d0c", lit: "#8a6038", face: "#3a2614", dull: "#332010", shade: "#25160a", shadow: "#0b07056b" },
};

/* ---- the steps of the podium: bales of straw ---- */

/**
 * One of them the long way, and two below it that show their ends; more of the same follows.
 * @param {string[]} straw From light to dark, five tones.
 */
function bales(straw) {
  const [W, H] = [84, 24];
  const p = paper(W, H * 2);
  const random = seeded(7);
  const bale = (x0, y0, w, ends) => {
    // the light comes from the upper left, and every stalk catches it a little differently
    const tone = (x, y, own) => {
      const shade = (x / w) * 1.1 + (y / H) ** 1.6 * 2.6 + own;
      return straw[Math.max(0, Math.min(4, Math.round(shade)))];
    };
    for (let y = 0; y < H; y++)
      for (let x = 0; x < w; ) {
        const own = random() * 1.9 - 0.7;
        for (let long = ends ? 1 : whole(random, 3, 11); long > 0 && x < w; long--, x++)
          dot(p, x0 + x, y0 + y, tone(x, y, own));
      }
    if (ends)
      // cut stalks are hollow
      for (let y = 2; y < H - 2; y += 3)
        for (let x = 1 + (y % 2); x < w - 2; x += 3) {
          const [i, j] = [x + whole(random, 0, 1), y + whole(random, -1, 1)];
          dot(p, x0 + i, y0 + j, tone(i, j, 1.9));
          dot(p, x0 + i, y0 + j - 1, tone(i, j, -0.9));
        }
    else
      // and some are bent
      for (let n = 0; n < 16; n++) {
        const [x, y, way] = [whole(random, 3, w - 9), whole(random, 4, H - 5), random() < 0.5 ? 1 : -1];
        const own = random() < 0.6 ? -1.2 : 1.3;
        for (let i = 0; i < 5; i++) dot(p, x0 + x + i, y0 + y + (i >> 1) * way, tone(x, y, own));
      }
    // twine, pulled tight: the straw beside it bulges
    for (const at of ends ? [w >> 1] : [Math.round(w * 0.22), Math.round(w * 0.77)])
      for (let y = 0; y < H; y++) {
        dot(p, x0 + at - 1, y0 + y, tone(at, y, 1.6));
        dot(p, x0 + at, y0 + y, y % 3 ? BARN[0] : BARN[1]);
        dot(p, x0 + at + 1, y0 + y, y % 3 === 1 ? BARN[3] : BARN[2]);
        dot(p, x0 + at + 2, y0 + y, tone(at, y, -0.8));
      }
    // the gaps around it, with stalks that stick out into them
    for (let x = 0; x < w; x++) {
      if (random() > 0.14) dot(p, x0 + x, y0 + H - 1, straw[4]);
      if (random() < 0.4) dot(p, x0 + x, y0 + H - 2, straw[3]);
      if (random() < 0.3) dot(p, x0 + x, y0, straw[random() < 0.5 ? 4 : 3]);
    }
    for (let y = 0; y < H; y++) {
      dot(p, x0, y0 + y, random() < 0.8 ? straw[y < H / 3 ? 2 : 3] : straw[1]);
      dot(p, x0 + w - 1, y0 + y, random() < 0.86 ? straw[4] : straw[2]);
    }
    for (const [x, y] of [
      [0, 0],
      [w - 1, 0],
      [0, H - 1],
      [w - 1, H - 1],
      [w - 2, H - 1],
      [1, H - 1],
    ])
      dot(p, x0 + x, y0 + y, straw[4]);
  };
  bale(0, 0, W, false);
  bale(0, H, W / 2, true);
  bale(W / 2, H, W / 2, true);
  return p;
}
/** First, second, third: fresh straw, some from last year, and some that has lain in the sun. */
const BALES = {
  gold: STRAW,
  silver: ["#fdf8dd", "#e6dcb4", "#c3b68b", "#948760", "#5c5238"],
  bronze: ["#ffd6a1", "#eda75f", "#c97b3a", "#935022", "#5a2f14"],
};

/** A slice of a tree trunk, with the bark still on it: what the place is burnt into. */
function slice(w, h) {
  const p = paper(w, h);
  const far = (x, y) => (Math.abs((2 * x + 1) / w - 1) ** 2.7 + Math.abs((2 * y + 1) / h - 1) ** 2.7) ** (1 / 2.7);
  const inside = (x, y) => far(x, y) <= 1;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (!inside(x, y)) continue;
      const rim = !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1);
      const lit = !inside(x - 2, y) || !inside(x, y - 2);
      const bark = lit || !inside(x + 2, y) || !inside(x, y + 2);
      // the year rings; they aren't quite round, and where the numeral stands they are faint
      const ring = Math.abs(((far(x + (y % 3 ? 0 : 0.4), y) * w) / 5) % 1) < 0.24;
      dot(p, x, y, rim ? DAY.line : bark ? (lit ? WOOD[2] : WOOD[3]) : ring ? "#f3d9a8" : "#fbecca");
    }
  return p;
}

/* ---- what grows on the upper beam of a frame, season by season ----
   Every plant has a small drawing, a bigger one and the finished one. A sprig is a handful of
   them on a tendril, each with its own moment to come out. */

const GREEN = { L: LEAF[0], l: LEAF[1], g: LEAF[2], G: LEAF[3], k: LEAF[4] };
const PLANTS = {
  // leaves that point to the right and to the left
  leaf: [["g"], [".l", "gG"], ["..ll.", ".lLgG", "glgG.", ".GG.."]],
  leaflet: [["g"], ["l.", "gG"], [".ll..", "gLlg.", ".GgGG", "...G."]],
  // spring: apple blossoms
  blossom: [
    [".P.", ".g."],
    [".pP.", "pwPq", ".PqG"],
    ["..ppw..", ".pwwwp.", "pwwyPwp", "wwyoywP", "pwPywpP", ".pwwwP.", "..pPP.."],
  ],
  bud: [["P"], ["pP", "Pq"], [".wp.", "wpPq", "pPPq", ".gG."]],
  // summer: daisies and buttercups
  daisy: [
    [".w.", ".g."],
    [".ww.", "wyow", ".wv."],
    ["..w.w..", ".wwwww.", "wwyyoww", ".wyoow.", "wwooOvv", ".wvwvv.", "..v.v.."],
  ],
  buttercup: [["y"], ["yy", "oo"], [".y.y.", "yyoyy", ".oOo.", "yyoyo", ".o.o."]],
  // autumn: vine leaves, and what they hide
  vine: [["r"], ["e.r", "erR", ".R."], [".e.D.r.", "eeeDrrr", ".eerDrR", "eerDrrR", ".erDrR.", "..rRR..", "...R..."]],
  golden: [["y"], ["y.o", "yyo", ".O."], ["y.O.o", "yyOoo", ".yOo.", "yyOoo", "..O.."]],
  grapes: [["m"], ["mM", "mM"], [".hm.m.", "hmMhmM", "mMmMMM", ".hmMM.", ".mMmM.", "..mM.."]],
};
const TINT = {
  ...GREEN,
  w: "#fffdf4",
  v: "#cfd9dc",
  p: "#fbc7d3",
  P: "#ec8fab",
  q: "#c05a7c",
  y: "#ffdc5e",
  o: STRAW[2],
  O: STRAW[3],
  e: BARN[0],
  r: BARN[1],
  R: BARN[2],
  D: BARN[3],
  h: "#c9a3da",
  m: "#8a5aa3",
  M: "#5b3770",
};

/** Five pictures of growing (the first one is empty), and then how it leans to the left and to the right. */
const MOMENTS = [
  { grown: 0, lean: 0 },
  { grown: 0.34, lean: 0 },
  { grown: 0.6, lean: 0 },
  { grown: 0.84, lean: 0 },
  { grown: 1, lean: 0 },
  { grown: 1, lean: -1 },
  { grown: 1, lean: 1 },
];
const SPRIG = { w: 30, h: 13, frames: MOMENTS.length };

/**
 * A strip of pictures, one below the other: how a sprig grows, and then how it nods.
 * @param {{tendril?: string, parts: [string, number, number, number?][]}} sprig Its plants: which
 *   one, where its middle is, and how late it comes out (0 … 1).
 */
function sprigs({ tendril, parts }) {
  const p = paper(SPRIG.w, SPRIG.h * SPRIG.frames);
  MOMENTS.forEach(({ grown, lean }, n) => {
    const top = n * SPRIG.h;
    if (tendril) {
      const reach = Math.round(SPRIG.w * Math.min(1, grown * 1.25));
      for (let x = 1; x < reach - 1; x++) dot(p, x, top + 8 + Math.round(Math.sin(x * 0.55) * 0.9), tendril);
    }
    for (const [kind, x, y, late = 0] of parts) {
      const wait = late * 0.45;
      const size = Math.floor(((grown - wait) / (1 - wait)) * 3.01);
      if (size < 1) continue;
      const rows = PLANTS[kind][Math.min(size, 3) - 1];
      const nods = !kind.startsWith("leaf") && size > 2 ? lean : 0;
      stamp(p, rows, x + nods - (rows[0].length >> 1), top + y - (rows.length >> 1), TINT);
    }
  });
  return p;
}

const SPRIGS = {
  "spring-a": {
    tendril: LEAF[3],
    parts: [
      ["leaf", 5, 6],
      ["leaflet", 13, 10, 0.2],
      ["leaf", 22, 5, 0.4],
      ["leaflet", 27, 9, 0.6],
      ["bud", 27, 5, 0.6],
      ["blossom", 9, 5, 0.2],
      ["blossom", 18, 6, 0.4],
    ],
  },
  "spring-b": {
    tendril: LEAF[3],
    parts: [
      ["leaflet", 6, 9],
      ["leaf", 15, 6, 0.3],
      ["leaflet", 24, 9, 0.5],
      ["bud", 5, 5, 0.3],
      ["blossom", 20, 6, 0.5],
    ],
  },
  "summer-a": {
    tendril: LEAF[3],
    parts: [
      ["leaf", 4, 7],
      ["leaflet", 14, 10, 0.2],
      ["leaf", 25, 6, 0.5],
      ["leaflet", 26, 10, 0.6],
      ["buttercup", 16, 4, 0.5],
      ["daisy", 9, 5, 0.2],
      ["daisy", 21, 6, 0.4],
    ],
  },
  "summer-b": {
    tendril: LEAF[3],
    parts: [
      ["leaflet", 5, 9],
      ["leaf", 13, 6, 0.3],
      ["leaflet", 25, 9, 0.5],
      ["buttercup", 8, 5, 0.4],
      ["daisy", 19, 6, 0.4],
    ],
  },
  "autumn-a": {
    tendril: "#7a4a22",
    parts: [
      ["grapes", 17, 10, 0.4],
      ["golden", 13, 4, 0.3],
      ["vine", 7, 6],
      ["vine", 22, 5, 0.4],
      ["golden", 27, 8, 0.6],
    ],
  },
  "autumn-b": {
    tendril: "#7a4a22",
    parts: [
      ["golden", 5, 7, 0.2],
      ["vine", 13, 5, 0.3],
      ["golden", 21, 8, 0.4],
      ["vine", 25, 6, 0.6],
    ],
  },
};

/** Snow that has stayed on the beam: it gets higher from picture to picture; what nods is a flake that slips off. */
function snow(seed, humps) {
  const p = paper(SPRIG.w, SPRIG.h * SPRIG.frames);
  const random = seeded(seed);
  const fringe = Array.from({ length: SPRIG.w }, (_, x) => Math.round(random() * 1.3 + Math.sin(x * 0.9 + seed) * 0.8));
  MOMENTS.forEach(({ grown, lean }, n) => {
    const top = n * SPRIG.h;
    for (let x = 0; x < SPRIG.w; x++) {
      const high = humps.reduce((most, [mid, wide, tall]) => {
        const f = 1 - ((x - mid) / wide) ** 2;
        return f > 0 ? Math.max(most, Math.sqrt(f) * tall) : most;
      }, 0);
      const h = Math.round(high * grown);
      if (!h) continue;
      const foot = 8 + Math.max(0, fringe[x]);
      for (let y = 8 - h; y <= foot; y++) {
        const deep = y - (8 - h);
        const color = y >= foot ? "#9dbdd6" : y >= foot - 1 ? "#c6dcec" : deep > 1 && x % 7 > 3 ? "#e6f0f8" : "#ffffff";
        dot(p, x, top + y, color);
      }
    }
    if (lean) dot(p, humps[0][0] + lean * 3, top + 11, "#ffffff");
  });
  return p;
}

/* ---- the guest: somebody who looks over the upper edge of a card ---- */

const MOLE = [
  "....oooooo....",
  "..oonnnnnnoo..",
  ".onnnnnnnnnmo.",
  "onnnnnnnnnnmmo",
  "onnwknnnwknmmo",
  "onnkknnnkknmmo",
  "onnnnnppnnmmmo",
  "onnnnpwpPnmmmo",
  ".onnnPPPqmmmo.",
];
const PAWS = [".pp........pp.", "pPPP......pPPP", "PqPq......PqPq"];
/** The coat of the mole that lives in the beds (farm/wild.js). */
const FUR = {
  n: "#8d7a82",
  m: "#67555f",
  o: "#2b2129",
  k: "#1c1419",
  w: "#fff6e6",
  p: "#ffc0b3",
  P: "#f0968d",
  q: "#c96c69",
};

/** From nobody there to a nose, a face, both paws on the beam, and a blink. */
function guest() {
  const [w, h] = [14, 12];
  const steps = [-1, 3, 6, 9, 9];
  const p = paper(w, h * steps.length);
  steps.forEach((seen, n) => {
    if (seen < 0) return;
    const rows = MOLE.slice(0, seen).map((row) => (n < 4 ? row : row.replace(/wk/g, "nn").replace(/kk/g, "oo")));
    stamp(p, rows, 0, n * h + (h - 2) - seen, FUR);
    if (seen > 6) stamp(p, PAWS, 0, n * h + h - 3, FUR);
  });
  return p;
}

/* ---- the big buttons ---- */

/** The grain of a painted plank: streaks of shade and light, for any colour below them. */
function grain() {
  const p = paper(72, 32);
  const random = seeded(23);
  for (let y = 1; y < p.h; y += whole(random, 2, 4)) {
    let x = whole(random, 0, 20);
    const end = x + 72;
    while (x < end) {
      const long = whole(random, 7, 26);
      const tone = random() < 0.28 ? "#ffe9c41f" : "#3a120329";
      for (let i = 0; i < Math.min(long, end - x); i++) dot(p, (x + i) % 72, y, tone);
      x += long + whole(random, 5, 22);
    }
  }
  return p;
}
/** A nail that sits a little deep in the wood. */
const nail = ([a, b, c]) => {
  const p = paper(4, 4);
  stamp(p, [".ss.", "sabs", "sbcs", ".ss."], 0, 0, { a, b, c, s: "#2b120a6b" });
  return p;
};

/** The knob of a slider, turned from light wood. */
const KNOB = [
  "..oooo..",
  ".olllfo.",
  "olllfffo",
  "ollffffo",
  "olffffdo",
  "offfffdo",
  "offffddo",
  "offfdddo",
  ".oddddo.",
  "..oooo..",
];
const knob = (tones) => {
  const p = paper(8, 10);
  stamp(p, KNOB, 0, 0, { o: tones.line, l: tones.lit, f: tones.face, d: tones.dull });
  return p;
};

/** The tick of a checkbox. */
const TICK = [".....gg.", "....gLg.", "gg.gLg..", "gLgLg...", ".gLg....", "..g....."];
const tick = () => {
  const p = paper(8, 8);
  stamp(p, TICK, 0, 1, { L: "#fff8e8", g: LEAF[4] });
  return p;
};

/** One of several: a hole for a peg, and the peg in it. */
const HOLE = [
  "..wwwww..",
  ".wsssssw.",
  "wsssffffw",
  "wssfffffw",
  "wsffffffw",
  "wsffffffw",
  "wsffffffw",
  ".wfffffw.",
  "..wwwww..",
];
const PEG = [".ggggg.", "ggLLggg", "gLLgggg", "gLggggD", "ggggggD", "gggggDD", ".ggDDD."];
const hole = (tones, pegged) => {
  const p = paper(9, 9);
  stamp(p, HOLE, 0, 0, tones);
  if (pegged) stamp(p, PEG, 1, 1, { L: "#8fdba4", g: "#008244", D: "#00592e" });
  return p;
};
const HOLES = {
  day: { w: "#b98247", s: "#dfc79c", f: "#fffaf0" },
  night: { w: "#8a6238", s: "#1a100a", f: "#2f1f12" },
};

/* ---- PNG with a palette ---- */

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => (buf.reduce((c, b) => crcTable[(c ^ b) & 255] ^ (c >>> 8), 0xffffffff) ^ 0xffffffff) >>> 0;

function png({ w, h, px }) {
  // what is see-through comes first: only the start of the palette can say so
  const colors = [...new Set(px)].sort((a, b) => (b?.length !== 7) - (a?.length !== 7));
  const at = new Map(colors.map((color, i) => [color, i]));
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0);
    body.copy(out, 4);
    out.writeUInt32BE(crc32(body), body.length + 4);
    return out;
  };
  const bits = [1, 2, 4, 8].find((n) => colors.length <= 2 ** n);
  const head = Buffer.alloc(13);
  head.writeUInt32BE(w, 0);
  head.writeUInt32BE(h, 4);
  head.set([bits, 3, 0, 0, 0], 8);
  const rows = Array.from({ length: h }, (_, y) => {
    const line = Buffer.alloc(1 + Math.ceil((w * bits) / 8));
    for (let x = 0; x < w; x++) line[1 + ((x * bits) >> 3)] |= at.get(px[y * w + x]) << (8 - bits - ((x * bits) & 7));
    return line;
  });
  const clear = colors.filter((color) => color?.length !== 7);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", head),
    chunk("PLTE", Buffer.from(colors.map((color) => (color || "#000000").slice(1, 7)).join(""), "hex")),
    chunk("tRNS", Buffer.from(clear.map((color) => (color ? parseInt(color.slice(7), 16) : 0)))),
    chunk("IDAT", deflateSync(Buffer.concat(rows), { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

/* ---- write everything ---- */

const pictures = {
  "frame-day": frame(DAY, NAIL.day),
  "frame-night": frame(NIGHT, NAIL.night),
  fibres: fibres(),
  birch: board("#c98f503d", "#fffdf68c"),
  walnut: board("#0b070538", "#7a5a3c24"),
  "planks-day": planks({ gap: "#a9713c73", edge: "#fffdf6a6", streak: "#c98f502e" }),
  "planks-night": planks({ gap: "#0b07059e", edge: "#c08b5226", streak: "#0b070542" }),
  "note-day": note(PAPER.day),
  "note-night": note(PAPER.night),
  ...Object.fromEntries(Object.entries(SPRIGS).map(([name, sprig]) => [name, sprigs(sprig)])),
  "winter-a": snow(3, [
    [9, 8.5, 6],
    [20, 9, 4.4],
  ]),
  "winter-b": snow(8, [[17, 11, 4.6]]),
  guest: guest(),
  grain: grain(),
  nail: nail(TIN),
  "nail-night": nail(["#a08d74", "#75634e", "#4a3b2c"]),
  knob: knob(DAY),
  tick: tick(),
  hole: hole(HOLES.day),
  peg: hole(HOLES.day, true),
  "hole-night": hole(HOLES.night),
  "peg-night": hole(HOLES.night, true),
  ...Object.fromEntries(Object.entries(BALES).map(([metal, straw]) => [`bales-${metal}`, bales(straw)])),
  slice: slice(20, 17),
  "slice-big": slice(28, 23),
};
mkdirSync(OUT, { recursive: true });
for (const [name, picture] of Object.entries(pictures)) {
  const data = png(picture);
  writeFileSync(path.join(OUT, `${name}.png`), data);
  console.log(`${name.padEnd(16)} ${picture.w} x ${picture.h}  ${data.length} bytes`);
}
