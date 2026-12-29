/* ====================================================================
   RIDE STATION — the little halt where the hay ride begins
   --------------------------------------------------------------------
   Framework-free. Everybody looks at this picture while the players gather.
   A wooden platform, a house with a clock and a canopy, a water tower, a
   signal, the last snow and the first flowers. `layStation` says where
   everything is, without painting anything; `paintStation` paints what
   stands still onto the sheet of the road (rideAlong.js). Whatever moves is a
   picture of its own: the signal's arm, the vane, the pennant.

   Nothing is written anywhere, because the app speaks two languages: signs
   carry pictures.
   ==================================================================== */

import { clamp, smooth } from "../scene/pixelTools.js";
import {
  area,
  bar,
  blend,
  canvasOf,
  chance,
  createSheet,
  dot,
  each,
  glowing,
  grid,
  ink,
  inks,
  lay,
  limb,
  line,
  oval,
  peek,
  put,
  tone,
  trace,
} from "./rideBrush.js";
import { puddle, snowPatch } from "./rideGround.js";
import { PAINTS } from "./rideLooks.js";
import { prop } from "./rideProps.js";
import { VEHICLE } from "./rideRoad.js";
import { DRESS, SNOW, birch, bush, creeper, shade, tuft } from "./rideTrees.js";

/* ---- materials ---- */

const INK = ink("#2b180e");
const WALL = inks(["#fffdf5", "#fdf3dc", "#f4e1ba", "#e0c492", "#be9c6d", "#957350"]);
const TIMBER = inks(["#d9a469", "#b07a47", "#865632", "#623d27", "#43291d"]);
const DECK = inks(["#f0cf9b", "#d5a96f", "#b58450", "#8d6039", "#674328", "#48301f"]);
const TILE = inks(["#ffb588", "#ec8258", "#cd5f40", "#a24631", "#74312b", "#532527"]);
const PAINT = inks(["#a9e0c0", "#68b795", "#428d78", "#2d6a62", "#1f4d4d"]);
const CREAM = inks(["#fffef6", "#f9efd8", "#e2cfa9", "#b89c74"]);
const STONE = inks(["#e4ddcd", "#bfb7a5", "#958d80", "#6b655f", "#4b4744"]);
const TIN = inks(["#f4f8f6", "#c0d0d2", "#8ba2aa", "#5e7480", "#3f5160"]);
const BRICK = inks(["#e79a72", "#c26c4d", "#97493a", "#6a322d"]);
const GLASS = inks(["#f2fdff", "#b7e2ee", "#7bbbd4", "#4c89ae"]);
const LIT = glowing(["#fff8d8", "#ffe9a8", "#ffcb62", "#f0983a"]);
const DARK = inks(["#5d6a6d", "#414d52", "#2c363c", "#1d2429"]);
const RED = inks(["#ff9a78", "#e4503c", "#b23130", "#7a2029"]);
const CASES = [
  inks(["#e8a765", "#bd7440", "#8a4c2d", "#5b2f20"]),
  inks(["#8fc7d6", "#5593b0", "#386a8a", "#24475f"]),
  inks(["#f0d27a", "#cda044", "#98702f", "#634622"]),
];

/* ---- where everything is ---- */

/**
 * On the roof of the house: from its left end to the chimney, and to the turret with the vane. The turret stands at the
 * edge of the screen, because in the middle of it there are cards that come down lower than that.
 */
const CHIMNEY = 87;
const TURRET = 8;
/** For the same reason the legs of the water tower are short: so high is its barrel. */
const LEGS = 35;

/**
 * Where everything at the station is. Places of the world: while everybody waits, the same as on the screen.
 * @param {{W: number, H: number}} home
 * @param {object} road From `layRoad`.
 */
export function layStation({ W, H }, road) {
  const { base, upright } = road;
  const rear = upright ? 4 : Math.round(W * 0.32);
  const nose = rear + VEHICLE;
  const edge = Math.min(H - 5, base + 17); // on a phone, the lower end of the screen isn't far
  const platform = upright
    ? { x0: 0, x1: W, back: Math.min(base + 5, edge - 11), front: edge }
    : { x0: 0, x1: Math.round(W * 0.3), back: base - 20, front: base - 5 };
  const foot = base - 19;
  const house = { x: upright ? 12 : Math.round(platform.x1 * 0.115), foot, w: 108 };
  const signal = { x: nose + (upright ? 11 : Math.round(W * 0.055)), foot: base - 14, high: 74 };
  const tower = { x: upright ? W + 2 : Math.round(nose + W * 0.185), foot: base - 17 };
  // Where the hay wagon stops: a lantern with a sign below it. Not at the wagon's end of the platform, because the
  // wagon has a lantern of its own there.
  const stop = upright ? { x: W - 12, foot: base - 8 } : { x: Math.max(10, house.x - 7), foot: platform.back + 2 };
  const posts = upright ? [] : [tower.x + 45];

  // (so far apart that the faces of the second row look over the shoulders of the first one)
  const front = platform.front - (upright ? 3 : 1);
  const rows = { front, back: front - (upright ? 7 : 10) };
  /**
   * Where somebody waits: `x` = their middle, `y` = the row under their feet, `back` = in the second row, `gap` = from
   * them to whoever is next to them in the same row.
   */
  const crewAt = (i, n) => {
    const room = platform.x1 - platform.x0 - 14;
    if (upright) {
      const gap = Math.min(21, room / Math.max(1, n));
      const two = gap < 17;
      const back = two && i % 2 === 1;
      const x = Math.round(W / 2 + (i - (n - 1) / 2) * gap);
      return { x, y: back ? rows.back : rows.front, back, gap: two ? gap * 2 : gap };
    }
    // The first ones stand next to the wagon. As long as they fit into one row they stay in it, shoulder to shoulder.
    const two = n * 16 > room;
    const gap = Math.min(23, room / (two ? Math.ceil(n / 2) : Math.max(1, n)));
    const back = two && i % 2 === 1;
    const col = (two ? i >> 1 : i) + (back ? 0.5 : 0);
    return { x: Math.round(platform.x1 - 14 - col * gap), y: back ? rows.back : rows.front, back, gap };
  };

  const lamps = [
    { x: house.x + 19, y: foot - 20, r: 50, hangs: true },
    { x: house.x + 91, y: foot - 20, r: 50, hangs: true },
    { x: stop.x + 1, y: stop.foot - 48, r: 62 },
    ...posts.map((x) => ({ x: x + 1, y: base - 14 - 34, r: 62 })),
  ];
  const deck = (platform.x1 - platform.x0) * 0.6;
  return {
    rear,
    nose,
    platform,
    rows,
    crewAt,
    house,
    tower,
    stop,
    posts,
    /** The middle of the clock's face, `r` = as long as its longer hand may be. */
    clock: { x: house.x + 52, y: foot - 52, r: 6 },
    /** What the signal's arm turns around. */
    signal: { ...signal, y: signal.foot - signal.high + 7 },
    /** What shines at night: the flame's place, `r` = how far its light reaches. */
    lamps,
    /**
     * Everything that light falls on: around the lanterns, below them, in front of the windows, and where everybody
     * stands (for `nightfall`).
     */
    light: [
      ...lamps,
      ...[stop.x, ...posts].map((x) => ({ x: x + 1, y: base - 8, r: 74, flat: 0.42, power: 0.95 })),
      ...[14, 52, 93].map((dx) => ({ x: house.x + dx, y: foot - 2, r: 44, flat: 0.8, power: 0.9 })),
      { x: platform.x0 + deck * 0.8, y: platform.front - 2, r: deck * 1.1, flat: 24 / deck, power: 0.85 },
    ],
    /** Where the smoke comes out. */
    chimney: { x: house.x + CHIMNEY + 4, y: foot - 71 },
    /** What the vane turns around. */
    vane: { x: house.x + TURRET + 6, y: foot - 82 },
    /** Where sparrows sit on the ridge, between the turret, the gable and the chimney. */
    perches: [28, 37, 70, 79].map((dx) => ({ x: house.x + dx, y: foot - 62 })),
    /** The upper corner of the pennant at its pole; a phone has no room for one (null). */
    flag: upright ? null : { x: tower.x + 1, y: tower.foot - LEGS - 66 },
    /** Where a drop falls from the water tower, and how far. */
    drip: { x: tower.x - 27, y: tower.foot - LEGS + 16, fall: LEGS - 19 },
    /** Who lives here: `x` = their middle, `y` = the row under their feet. */
    animals: upright
      ? [{ kind: "hen", x: nose + 4, y: base - 11 }]
      : [
          { kind: "cat", x: Math.round((signal.x + tower.x) / 2) - 18, y: base - 26 },
          { kind: "hen", x: tower.x + 30, y: base - 12 },
          { kind: "chick", x: tower.x + 43, y: base - 11 },
          { kind: "chick", x: tower.x + 15, y: base - 10 },
        ],
    milk: { x: Math.round((signal.x + tower.x) / 2) - 9, foot: base - 14 },
  };
}

/* ---- the house ---- */

/** Tiles on a roof: rows of four pixels, each one shifted by half a tile. */
const tiled = (tones, left, top, wide) => (x, y) => {
  const row = Math.floor((y - top) / 4);
  const k = (((y - top) % 4) + 4) % 4;
  const col = Math.floor((x - left + (row & 1) * 3) / 6);
  const q = (((x - left + (row & 1) * 3) % 6) + 6) % 6;
  const f =
    0.3 +
    ((x - left) / wide) * 0.2 +
    (k === 3 ? 0.24 : k === 0 ? -0.1 : 0) +
    (q === 0 ? 0.14 : 0) +
    (chance(col, row, 4) - 0.5) * 0.26;
  return tone(tones, clamp(f, 0, 0.99), x, y, 0.3);
};

function* paintHouse(s, { x: hx, foot }, night) {
  const o = createSheet(146, 118, hx - 18, foot - 104);
  // x to the right, y upwards from the platform
  const box = (x, y, w, h, c) => bar(o, hx + x, foot - y - h, w, h, c);
  const pane = night ? LIT : GLASS;
  const glass = (left, top) => (px, py) => {
    const d = px - left + (py - top);
    if (night) return pane[clamp(1 + Math.floor((py - top) / 5) - (chance(px >> 1, py >> 1, 8) > 0.8 ? 1 : 0), 0, 3)];
    return pane[d % 11 < 2 ? 0 : d % 11 < 4 ? 1 : py - top > 6 ? 3 : 2];
  };
  const boards = (up) => (px, py) => {
    const row = foot - py;
    const k = up ? (px - hx) & 3 : row & 3;
    const under = row < 27 ? smooth(4, 26, row) * 0.24 : row > 30 && row < 46 ? smooth(38, 46, row) * 0.12 : 0;
    const f =
      0.16 +
      ((px - hx) / 108) * 0.16 +
      (k === 0 ? 0.17 : k === 1 ? -0.05 : 0) +
      under +
      (chance((up ? px : row) >> 2, 3) - 0.5) * 0.08;
    return tone(WALL, f, px, py, 0.3);
  };

  // the chimney stands behind the ridge
  box(CHIMNEY, 44, 9, 25, (px, py) => {
    const row = Math.floor((py + 900) / 3);
    const d = px - hx - CHIMNEY;
    if ((py + 900) % 3 === 0 || (d + 3 + (row & 1) * 2) % 4 === 0) return BRICK[d > 5 ? 3 : 2];
    return BRICK[clamp(Math.floor(d / 3.4 + chance(px >> 2, row) * 0.9), 0, 2)];
  });
  box(CHIMNEY - 1, 68, 11, 2, (px) => STONE[px - hx < CHIMNEY + 3 ? 0 : px - hx < CHIMNEY + 7 ? 1 : 2]);
  box(CHIMNEY + 1, 70, 7, 1, STONE[3]);

  // the long wing: a stone foot, boards, posts; above it the roof
  box(
    0,
    0,
    108,
    5,
    (px, py) => STONE[((px + (py & 1) * 3) % 7 === 0 ? 3 : 1) + (chance(px >> 2, py >> 1, 2) > 0.6 ? 1 : 0)],
  );
  box(0, 5, 108, 31, boards(false));
  for (const x of [0, 26, 77, 105]) box(x, 0, 3, 36, (px) => TIMBER[px - hx - x === 0 ? 0 : px - hx - x === 1 ? 1 : 3]);
  box(0, 33, 108, 3, (px, py) => TIMBER[py - (foot - 36) + (px > hx + 70 ? 1 : 0)]);
  const roof = tiled(TILE, hx - 6, foot - 60, 120);
  for (let y = 34; y <= 60; y++) {
    const inset = ((y - 34) / 26) * 9;
    box(-7 + inset, y, 122 - inset * 2, 1, roof);
  }
  box(-7, 32, 122, 2, (px, py) => (py === foot - 34 ? TIN[px < hx + 60 ? 1 : 2] : TIN[3]));
  box(2, 60, 104, 2, (px, py) => TILE[(px % 5 === 0 ? 3 : 1) + (py === foot - 61 ? 1 : 0) - (px < hx + 40 ? 1 : 0)]);
  // snow that hasn't melted yet, on the side that never sees the sun, and moss
  each(o, hx + 78, foot - 48, 38, 15, (px, py, before) => {
    const d = px - hx - 78;
    const deep = Math.min(d * 0.5, 7.5 + 2.2 * Math.sin(d / 4.6) + 1.2 * Math.sin(d / 2.1));
    const up = foot - 34 - py;
    if (!before || up > deep || up < -1) return 0;
    return SNOW[up > deep - 1.5 ? 0 : up < 1 ? 3 : up < 3 || d > 32 ? 2 : 1];
  });
  for (let i = 0; i < 26; i++) {
    const [mx, my] = [hx + 4 + chance(i, 1) * 66, foot - 36 - chance(i, 2) * 15];
    if (peek(o, mx, my)) bar(o, mx, my, 2, 1, ink(i % 3 ? "#8aa35a" : "#b7c86f"));
  }

  yield;

  // a turret with a bell in it, for the vane
  box(TURRET, 58, 13, 4, (px) => TIMBER[px - hx < TURRET + 4 ? 1 : 2]);
  box(TURRET + 1, 62, 2, 7, TIMBER[1]);
  box(TURRET + 10, 62, 2, 7, TIMBER[3]);
  box(TURRET + 3, 62, 7, 7, ink("#3c2c2a"));
  const bell = [".g.", "ghg", "gho", "ggo", ".o."];
  grid(o, bell, hx + TURRET + 5, foot - 68, { g: "#f2b63c", h: "#ffe9a0", o: "#a76a1f" });
  for (let y = 0; y < 9; y++)
    box(
      TURRET - 2 + y * 0.92,
      69 + y,
      17 - y * 1.84,
      1,
      (px) => TILE[clamp(1 + Math.floor(((px - hx - TURRET + 2) / 17) * 3) + (y % 3 === 0 ? 1 : 0), 0, 5)],
    );

  // the gable in the middle
  const gable = [
    [hx + 29, foot],
    [hx + 29, foot - 43],
    [hx + 52.5, foot - 70],
    [hx + 76, foot - 43],
    [hx + 76, foot],
  ];
  area(o, gable, (px, py) => (foot - py > 40 ? boards(true)(px, py) : boards(false)(px, py)));
  box(
    29,
    0,
    47,
    4,
    (px, py) => STONE[((px + (py & 1) * 4) % 8 === 0 ? 3 : 1) + (chance(px >> 2, py >> 1, 5) > 0.6 ? 1 : 0)],
  );
  for (const x of [28, 74]) box(x, 0, 3, 42, (px) => TIMBER[px - hx - x === 0 ? 0 : px - hx - x === 1 ? 1 : 3]);
  box(28, 39, 49, 3, (px, py) => TIMBER[py - (foot - 42) + (px > hx + 60 ? 1 : 0)]);
  // its edges: tiles on top, below them a white board, cut out like lace
  for (let i = 0; i <= 33; i++) {
    const drop = i * 1.04;
    for (const side of [-1, 1]) {
      const px = hx + 52 + side * i + (side > 0 ? 1 : 0);
      const top = foot - 75 + drop;
      bar(o, px, top, 1, 2, TILE[side < 0 ? 0 : 2]);
      bar(o, px, top + 2, 1, 1, TILE[side < 0 ? 2 : 4]);
      bar(o, px, top + 3, 1, 3 + (i % 4 === 1 ? 1 : 0) - (i % 4 === 3 ? 1 : 0), CREAM[side < 0 ? 0 : 1]);
      bar(o, px, top + 6 + (i % 4 === 1 ? 1 : 0) - (i % 4 === 3 ? 1 : 0), 1, 1, WALL[4]);
    }
  }
  box(51, 74, 3, 3, TIMBER[1]);
  box(52, 77, 1, 4, TIMBER[2]);

  yield;

  // the clock; its hands move, so they are drawn in every frame (drawHands)
  const [cx, cy] = [hx + 52, foot - 52];
  oval(o, cx, cy, 9.6, 9.6, (px, py, dx, dy) => PAINT[clamp(Math.floor(2 + dx * 1.4 + dy * 1.8), 0, 4)]);
  oval(o, cx, cy, 7.7, 7.7, (px, py, dx, dy) => (night ? LIT[dx + dy > 0.7 ? 1 : 0] : CREAM[dx + dy < -0.9 ? 1 : 0]));
  for (let h = 0; h < 12; h++) {
    const a = (h / 12) * Math.PI * 2;
    const big = h % 3 === 0;
    dot(o, cx + Math.sin(a) * 6.6, cy - Math.cos(a) * 6.6, big ? INK : TIMBER[2]);
    if (big) dot(o, cx + Math.sin(a) * 5.6, cy - Math.cos(a) * 5.6, INK);
  }

  // windows with shutters and flowers; a door with panes
  for (const x of [8, 87]) {
    box(x - 1, 8, 15, 14, CREAM[0]);
    box(x, 9, 13, 12, glass(hx + x, foot - 21));
    box(x + 6, 9, 1, 12, CREAM[1]);
    box(x, 16, 13, 1, CREAM[1]);
    for (const at of [x - 6, x + 14])
      box(at, 8, 5, 14, (px, py) => PAINT[(py & 1 ? 2 : 1) + (px - hx - at === 0 ? 0 : px - hx - at === 4 ? 1 : 0)]);
    box(x - 2, 3, 17, 4, (px, py) => TIMBER[1 + (py - (foot - 7))]);
    for (let i = 0; i < 17; i++) {
      const c = ["#f7e36a", "#ffffff", "#a583ea", "#f58bb0"][Math.floor(chance(i, x) * 4)];
      dot(o, hx + x - 2 + i, foot - 8 - (i & 1), ink(i % 3 ? c : "#6fae46"));
      if (i % 2) dot(o, hx + x - 2 + i, foot - 8, ink("#5a9a40"));
    }
  }
  box(43, 0, 19, 23, (px) => CREAM[px < hx + 44 ? 0 : 1]);
  box(45, 0, 15, 21, (px, py) => PAINT[(px - hx === 52 ? 4 : 2) + (py > foot - 9 && (px - hx - 45) % 7 === 1 ? 1 : 0)]);
  box(46, 10, 6, 10, glass(hx + 46, foot - 20));
  box(53, 10, 6, 10, glass(hx + 53, foot - 20));
  box(51, 7, 1, 2, LIT[2]);
  box(54, 7, 1, 2, LIT[2]);
  // two pictures behind glass: a sunny field, and a cow
  grid(
    o,
    ["bbbbbbbb", "bbyybbbb", "byyyybbw", "bbyybbww", "bbbbbbbb", "ggggbggg", "gGgggggG", "rrgrrgrr", "gggggGgg"],
    hx + 33,
    foot - 18,
    {
      b: "#9ed8ee",
      y: "#ffd94e",
      w: "#ffffff",
      g: "#7cc04c",
      G: "#4b9440",
      r: "#ef6a5a",
    },
  );
  grid(
    o,
    ["gggggggg", "g.ww.wwg", "gwwwwwwg", "gwbwwwbg", "gwwppwwg", "ggpkpkgg", "ggwppwgg", "gggwwggg", "gggggggg"].map(
      (row) => row.replace(/\./g, "b"),
    ),
    hx + 65,
    foot - 18,
    {
      g: "#8fcf6a",
      w: "#ffffff",
      b: "#4a3a36",
      p: "#f7b2a4",
      k: "#5e3a34",
    },
  );
  for (const x of [32, 64]) {
    box(x, 19, 10, 1, TIMBER[1]);
    box(x, 9, 10, 1, TIMBER[3]);
    box(x, 9, 1, 11, TIMBER[1]);
    box(x + 9, 9, 1, 11, TIMBER[3]);
  }

  yield;

  // the board over the door: what leaves from here
  box(38, 29, 29, 10, (px, py) =>
    py === foot - 39 || py === foot - 30 || px === hx + 38 || px === hx + 66 ? CREAM[0] : PAINT[3],
  );
  grid(
    o,
    [
      "......c.......yy.y..",
      "..cccccc.c...yyyyyyy",
      ".ccccccc.c..yyyyyyyy",
      "c.cc..c..ccc.cccccc.",
      "ccc..ccc....ccc.ccc.",
      ".c....c......c...c..",
    ],
    hx + 42,
    foot - 37,
    {
      c: "#fff8e4",
      y: "#f7cb55",
    },
    true,
  );

  // the canopy, on posts, with a carved edge
  for (let i = -9; i <= 117; i++) {
    const seam = (i + 100) % 6;
    const edge = [2, 3, 4, 4, 3, 2][seam];
    bar(
      o,
      hx + i,
      foot - 31,
      1,
      5,
      (px, py) =>
        PAINT[
          clamp(
            (seam === 0 ? 3 : seam === 1 ? 0 : 1) +
              (py > foot - 28 ? 1 : 0) +
              (i > 80 ? 1 : 0) -
              (py === foot - 31 ? 1 : 0),
            0,
            4,
          )
        ],
    );
    bar(o, hx + i, foot - 26, 1, edge, CREAM[seam < 3 ? 0 : 1]);
    bar(o, hx + i, foot - 26 + edge, 1, 2, WALL[4]);
  }
  for (const x of [-6, 28, 74, 112]) {
    box(x, -2, 2, 27, (px) => CREAM[px - hx - x === 0 ? 0 : 2]);
    for (let i = 1; i < 6; i++) {
      dot(o, hx + x - i, foot - 25 + (5 - i), CREAM[1]);
      dot(o, hx + x + 1 + i, foot - 25 + (5 - i), CREAM[2]);
    }
    box(x - 1, -2, 4, 2, STONE[2]);
  }
  trace(o, (c) => blend(c, INK, 0.74));
  lay(s, o, o.x0, o.y0);
}

/* ---- on the platform ---- */

/** Boards on short piles, seen a little from above; `below` = how high it stands over the grass. */
function paintPlatform(s, { x0, x1, back, front }, below) {
  const from = Math.max(s.x0, x0);
  each(s, from, back, x1 - from, front - back + 1, (x, y) => {
    const d = (y - back) / (front - back);
    // The boards run along the platform: if they ran away from us, it would look like a fence. They get broader towards us.
    const p = d * (5.3 - d * 0.9) + 0.3;
    const board = Math.floor(p);
    const along = x + board * 37;
    if (p - board < 0.26) return DECK[3];
    if (along % 48 === 0) return DECK[4];
    const f =
      0.3 -
      d * 0.14 +
      (chance(Math.floor(along / 48), board) - 0.5) * 0.24 +
      (chance(x >> 2, y, board) > 0.86 ? 0.16 : 0) +
      (y === front ? -0.2 : 0);
    return tone(DECK, clamp(f, 0, 0.9), x, y, 0.35);
  });
  each(s, from, front + 1, x1 - from, below, (x, y) => {
    const d = y - front - 1;
    if (d < 3) return DECK[d === 0 ? 3 : d === 1 ? 2 : 4];
    if ((x + 8) % 24 < 4) return DECK[(x + 8) % 24 === 0 ? 2 : 4];
    return d < 5 ? INK : ink("#3b2a20");
  });
  // grass grows up in front of it
  const { meadow } = PAINTS.early;
  for (let x = from; x < Math.min(s.x0 + s.w, x1); x++) {
    const high = Math.round(chance(x, 61) ** 2 * 4 + chance(x >> 3, 62) * 2);
    for (let i = 0; i < high; i++)
      dot(s, x, front + below - i, meadow[i === high - 1 ? 1 : 2 + (chance(x, i, 63) > 0.6 ? 1 : 0)]);
  }
}

const suitcase = (s, x, foot, w, h, tones, sticker) => {
  const o = createSheet(w + 2, h + 5, x - 1, foot - h - 4);
  bar(o, x + w / 2 - 3, foot - h - 2, 6, 3, tones[3]);
  bar(o, x + w / 2 - 2, foot - h - 1, 4, 2, 0);
  bar(
    o,
    x,
    foot - h,
    w,
    h,
    (px, py) =>
      tones[clamp((px === x ? 0 : px > x + w - 3 ? 2 : 1) + (py > foot - 3 ? 1 : 0) - (py === foot - h ? 1 : 0), 0, 3)],
  );
  for (const at of [x + 2, x + w - 3]) bar(o, at, foot - h, 1, h, tones[3]);
  if (sticker)
    grid(o, sticker, x + w / 2 - 2, foot - h + 2, {
      r: "#ef5a4a",
      y: "#ffd94e",
      w: "#ffffff",
      g: "#6fbf5a",
      b: "#6fb6e0",
    });

  trace(o, blend(tones[3], INK, 0.6));
  lay(s, o, o.x0, o.y0);
};

function paintBench(s, x, foot) {
  const o = createSheet(34, 18, x - 2, foot - 15);
  for (const [y, c] of [
    [-13, 1],
    [-10, 2],
  ])
    bar(o, x, foot + y, 28, 2, (px, py) => PAINT[c + (py & 1) - 1]);
  bar(o, x - 1, foot - 6, 30, 2, (px, py) => PAINT[(py & 1) + 1]);
  for (const at of [x + 1, x + 25]) {
    bar(o, at, foot - 13, 2, 7, DARK[1]);
    bar(o, at, foot - 4, 2, 4, DARK[1]);
    bar(o, at - 1, foot - 1, 4, 1, DARK[2]);
  }
  trace(o, DARK[3]);
  lay(s, o, o.x0, o.y0);
}

/** Half a barrel full of flowers. */
function paintTub(s, x, foot, kinds) {
  const o = createSheet(24, 26, x - 12, foot - 24);
  kinds.forEach((colors, i) => {
    const px = x - 6 + i * (12 / Math.max(1, kinds.length - 1));
    const high = 8 + (i % 2) * 3 + chance(i, x) * 2;
    line(o, px, foot - 8, px, foot - 8 - high + 4, ink("#5a9a40"));
    dot(o, px - 1, foot - 10, ink("#8fcf4d"));
    dot(o, px + 1, foot - 11, ink("#6fae46"));
    const [light, mid, dark] = colors.map(ink);
    for (const [dx, dy, c] of [
      [-1, 0, light],
      [1, 0, dark],
      [-1, 1, light],
      [0, 1, mid],
      [1, 1, mid],
      [-1, 2, light],
      [0, 2, mid],
      [1, 2, dark],
      [0, 3, dark],
    ])
      dot(o, px + dx, foot - 8 - high + dy, c);
  });
  for (let i = -7; i <= 7; i++) dot(o, x + i, foot - 9 - (i & 1), ink(i % 3 ? "#7cc04c" : "#4b9440"));
  for (let y = 0; y < 9; y++) {
    const half = 8 - y * 0.28;
    bar(
      o,
      x - half,
      foot - 8 + y,
      half * 2 + 1,
      1,
      (px) =>
        (y === 2 || y === 6 ? TIN : TIMBER)[
          clamp(Math.floor(((px - x) / half + 1) * 1.7 + ((px + 40) % 4 === 0 ? 1 : 0)), 0, 4)
        ],
    );
  }
  trace(o, (c) => blend(c, INK, 0.74));
  lay(s, o, o.x0, o.y0);
}

const TULIPS = [
  ["#ff9a8a", "#ea4a48", "#b02a3a"],
  ["#fff3a0", "#ffd23e", "#e0962a"],
  ["#ffc6dd", "#f585b4", "#c05490"],
];
const CROCUS = [
  ["#dcc2ff", "#a87cec", "#7450b8"],
  ["#ffffff", "#f0ecff", "#c0b4e0"],
  ["#fff0a0", "#ffcc3e", "#e0902a"],
];

/** An iron post with a lantern; `up` = how much taller than usual. */
function paintLamp(s, x, foot, night, up = 0) {
  const o = createSheet(18, 46 + up, x - 9, foot - 43 - up);
  bar(o, x, foot - 30 - up, 2, 30 + up, (px) => DARK[px === x ? 0 : 2]);
  bar(o, x - 1, foot - 4, 4, 4, (px) => DARK[px < x + 1 ? 1 : 2]);
  bar(o, x - 2, foot - 1, 6, 2, DARK[2]);
  foot -= up;
  bar(o, x - 1, foot - 24, 4, 1, DARK[1]);
  bar(o, x - 3, foot - 30, 8, 1, DARK[1]);
  bar(o, x - 2, foot - 37, 6, 7, (px, py) =>
    night ? LIT[Math.abs(px - x - 0.5) < 1.5 && py > foot - 36 ? 0 : 1] : GLASS[px < x ? 0 : px > x + 2 ? 2 : 1],
  );
  for (const at of [x - 3, x + 4]) bar(o, at, foot - 37, 1, 7, DARK[1]);
  if (!night) bar(o, x, foot - 34, 2, 4, LIT[2]);
  bar(o, x - 4, foot - 38, 10, 1, DARK[2]);
  bar(o, x - 3, foot - 39, 8, 1, DARK[1]);
  bar(o, x - 1, foot - 41, 4, 2, DARK[0]);
  trace(o, DARK[3]);
  lay(s, o, o.x0, o.y0);
}

function paintHangingLamp(s, x, y, night) {
  // y = its flame
  const o = createSheet(9, 12, x - 4, y - 7);
  bar(o, x, y - 7, 1, 3, DARK[2]);
  bar(o, x - 2, y - 4, 5, 1, DARK[1]);
  bar(o, x - 2, y - 3, 5, 5, (px, py) =>
    night ? LIT[px === x && py > y - 2 ? 0 : 1] : px === x ? LIT[2] : GLASS[px < x ? 0 : 2],
  );
  bar(o, x - 2, y + 2, 5, 1, DARK[2]);
  trace(o, DARK[3]);
  lay(s, o, o.x0, o.y0);
}

/** A lantern, and below it a round sign with a picture of a tractor. */
function paintStop(s, x, foot, night) {
  paintLamp(s, x, foot, night, 14);
  const o = createSheet(26, 26, x - 12, foot - 45);
  oval(o, x + 0.5, foot - 32, 9.4, 9.4, (px, py, dx, dy) => PAINT[clamp(Math.floor(1.6 + dx + dy * 1.4), 0, 4)]);
  oval(o, x + 0.5, foot - 32, 7.7, 7.7, (px, py, dx, dy) => LIT_SIGN[dx + dy > 0.5 ? 1 : 0]);
  grid(
    o,
    [
      "....k......",
      "....k.kkk..",
      ".kkkkkk.k..",
      ".kkkkkkkkk.",
      "k..kkk...k.",
      "kk.kk.....k",
      "k..k.k...k.",
      ".kk...kkk..",
    ],
    x - 5,
    foot - 36,
    { k: "#2f4a2e" },
    true,
  );
  trace(o, DARK[3]);
  lay(s, o, o.x0, o.y0);
}
const LIT_SIGN = inks(["#ffe05a", "#f5bf38"]);

/* ---- beside the road ---- */

/** A barrel on legs, for the engine that brings the guests. */
function paintTower(s, x, foot) {
  const tub = foot - LEGS; // the row it stands on
  const o = createSheet(76, LEGS + 59, x - 40, tub - 51);
  const wood = TIMBER;
  // the legs behind, then their crosses, then the legs in front
  limb(o, x - 9, tub + 5, 1.2, x - 12, foot - 3, 1.2, wood.slice(2), 0);
  limb(o, x + 10, tub + 5, 1.2, x + 13, foot - 3, 1.2, wood.slice(2), 0);
  bar(o, x - 2, tub + 3, 5, LEGS - 3, (px) => TIN[clamp(px - x + 3, 0, 4)]);
  limb(o, x - 18, tub + 7, 0.9, x + 20, foot - 9, 0.9, wood.slice(1), 0);
  limb(o, x + 18, tub + 7, 0.9, x - 20, foot - 9, 0.9, wood.slice(1), 0);
  limb(o, x - 18, foot - 9, 1, x + 20, foot - 9, 1, wood, 0);
  for (const side of [-1, 1]) {
    limb(o, x + side * 16, tub + 3, 1.9, x + side * 21, foot - 1, 1.9, wood, 0.3);
    bar(
      o,
      x + side * 21 - 3,
      foot - 2,
      7,
      4,
      (px, py) => STONE[clamp((px - x - side * 21 + 3) >> 1, 0, 3) + (py > foot ? 1 : 0)],
    );
  }
  bar(o, x - 22, tub, 45, 4, (px, py) => wood[clamp(py - tub + (px > x + 8 ? 1 : 0), 0, 4)]);
  // the barrel
  for (let i = -21; i <= 21; i++) {
    const d = i / 21;
    const seam = (i + 42) % 5 === 0;
    const round = Math.round((1 - d * d) * 1.6); // it is seen a little from above
    const top = tub - 30 - Math.round((1 - d * d) * 1.4);
    bar(o, x + i, top, 1, tub + round - top, (px, py) => {
      const hoop = [24, 13, 4].some((h) => py >= tub - h + round && py < tub - h + 2 + round);
      const f = 0.42 + d * 0.46 - Math.exp(-(((d + 0.45) / 0.3) ** 2)) * 0.24;
      if (hoop) return TIN[clamp(Math.floor(f * 5), 0, 4)];
      return tone(
        wood,
        clamp(f + (seam ? 0.2 : 0) + (chance((i + 42) / 5, 2) - 0.5) * 0.16 + (py > tub - 5 ? 0.1 : 0), 0, 0.99),
        px,
        py,
        0.3,
      );
    });
  }
  // the roof, with the last snow on its dark side
  for (let y = 0; y < 17; y++) {
    const half = 25 - y * 1.42;
    bar(o, x - half, tub - 29 - y, half * 2 + 1, 1, (px) => {
      const d = (px - x) / half;
      const from = 4 + y * 0.35 + 2 * Math.sin(y / 1.9);
      if (px - x > from && y < 13)
        return SNOW[(y === 0 ? 2 : px - x < from + 1.5 ? 0 : d > 0.86 ? 3 : d > 0.6 ? 2 : 1) + (y === 1 ? 1 : 0)];
      const row = Math.floor(y / 3);
      const k = (px + (row & 1) * 2 + 300) % 5;
      return PAINT[clamp(Math.floor((0.36 + d * 0.32) * 5 + (y % 3 === 0 ? 0.9 : 0) + (k === 0 ? 0.7 : 0)), 0, 4)];
    });
  }
  bar(o, x - 1, tub - 48, 3, 3, (px) => LIT[px < x ? 1 : 2]);
  // icicles on its edge
  for (const [at, long] of [
    [6, 2],
    [9, 5],
    [11, 3],
    [14, 4],
    [17, 2],
    [19, 6],
    [22, 3],
  ])
    bar(o, x + at, tub - 28, 1, long, (px, py) => SNOW[py > tub - 27 ? 3 : 1]);
  // the spout, with a hose on it
  bar(o, x - 27, tub + 1, 9, 3, (px, py) => TIN[py - tub]);
  bar(o, x - 29, tub + 1, 4, 13, (px) => TIN[clamp(px - x + 30, 0, 4)]);
  bar(o, x - 30, tub + 12, 6, 3, (px) => DARK[clamp(px - x + 30, 0, 3) >> 1]);
  line(o, x - 18, tub - 3, x - 27, tub + 6, DARK[1]);
  // the ladder
  for (const at of [24, 29]) bar(o, x + at, tub - 7, 1, LEGS + 7, wood[at === 24 ? 1 : 3]);
  for (let y = 4; y < LEGS + 7; y += 5) bar(o, x + 25, foot - y, 4, 1, wood[1]);
  creeper(
    o,
    [
      [x - 21, foot - 1],
      [x - 20, foot - 14],
      [x - 18, foot - 24],
    ],
    () => DRESS.first,
    3,
  );
  trace(o, (c) => blend(c, INK, 0.72));
  lay(s, o, o.x0, o.y0);
}

function paintSignal(s, { x, foot, high }, night) {
  const o = createSheet(26, high + 12, x - 11, foot - high - 6);
  bar(o, x - 1, foot - high, 3, high, (px, py) => {
    const band = Math.floor((foot - py) / 9) % 2 === 1 && foot - py > 26 && foot - py < 62;
    return (band ? RED : CREAM)[px - x + 1];
  });
  bar(o, x - 2, foot - high - 1, 5, 1, DARK[1]);
  bar(o, x, foot - high - 4, 1, 3, LIT[2]);
  // rungs, a lamp, and the box with the lever
  for (let y = 10; y < high - 12; y += 5) bar(o, x + 2, foot - y, 4, 1, DARK[1]);
  bar(o, x + 5, foot - high + 13, 1, high - 22, DARK[0]);
  bar(o, x + 3, foot - high + 5, 5, 6, (px, py) =>
    px > x + 3 && px < x + 7 && py > foot - high + 5 && py < foot - high + 10 ? (night ? LIT[1] : GLASS[1]) : DARK[2],
  );
  bar(
    o,
    x - 4,
    foot - 9,
    9,
    10,
    (px, py) => STONE[clamp(((px - x + 4) >> 1) + (py > foot - 3 ? 1 : 0) - (py === foot - 9 ? 1 : 0), 0, 4)],
  );
  bar(o, x + 6, foot - 13, 2, 13, (px) => DARK[px - x - 6 + 1]);
  bar(o, x + 5, foot - 15, 4, 3, RED[1]);
  trace(o, (c) => blend(c, INK, 0.72));
  lay(s, o, o.x0, o.y0);
}

/** Where the farmers leave their milk for the train. */
function paintMilk(s, x, foot) {
  const o = createSheet(44, 34, x - 20, foot - 30);
  bar(o, x - 17, foot - 11, 36, 3, (px, py) => DECK[py - foot + 11 + (px > x + 8 ? 1 : 0)]);
  for (const at of [-14, 13]) bar(o, x + at, foot - 8, 3, 9, (px) => DECK[px - x - at + 2]);
  limb(o, x - 11, foot, 0.8, x - 2, foot - 8, 0.8, DECK.slice(2), 0);
  limb(o, x + 13, foot, 0.8, x + 4, foot - 8, 0.8, DECK.slice(2), 0);
  trace(o, blend(DECK[4], INK, 0.7));
  lay(s, o, o.x0, o.y0);
  put(s, prop("churn"), x + 10, foot - 12);
}

/**
 * Paint what stands still at the station onto the sheet of the road.
 * @param {object} s
 * @param {object} station From `layStation`.
 * @param {object} road
 * @param {boolean} night Windows and lamps are lit; everything else is turned into night later (`nightfall`).
 */
export function* paintStation(s, station, road, night) {
  const { base, upright } = road;
  const { platform, house, tower, signal, stop, posts, milk, lamps, rear } = station;
  const back = base - 17;

  // old snow where the sun doesn't get to, and the first flowers right beside it
  const W = platform.x1 / (upright ? 1 : 0.3);
  const patches = upright
    ? [
        [W * 0.86, base - 14, 15, 4],
        [W * 0.2, base - 12, 13, 3],
      ]
    : [
        [signal.x + 15, base - 12, 16, 3.4],
        [tower.x + 5, base - 12, 22, 4.4],
        [tower.x + 44, base - 13, 12, 3.2],
        [rear + 40, base - 13, 24, 4],
        [signal.x - 12, base + 13, 20, 4],
        [platform.x1 * 0.4, base + 14, 28, 4.4],
        [tower.x - 30, base + 14, 14, 3],
      ];
  patches.forEach(([x, y, rx, ry], i) => {
    snowPatch(s, x, y, rx, ry, i + 1);
    for (let j = 0; j < 7; j++) {
      const px = Math.round(x + (chance(i, j, 1) - 0.5) * rx * 2.7);
      const py = Math.round(y + (chance(i, j, 2) - 0.35) * ry * 2.4);
      const [light, mid] = CROCUS[(i + j) % 3].map(ink);
      if (peek(s, px, py) && Math.abs(py - base) > 8) {
        dot(s, px, py + 1, ink("#5a9a40"));
        dot(s, px, py, mid);
        dot(s, px - 1, py, light);
        dot(s, px, py - 1, light);
      }
    }
  });
  const mirrored = (...places) => (night ? places.map(Math.round) : []);
  if (!upright) {
    const [px, tx] = [platform.x1 * 0.55, tower.x + 30];
    puddle(s, signal.x - 8, base + 2, 13);
    puddle(s, px, base + 3, 17, mirrored(px - 7, px + 6));
    puddle(s, tx, base - 3, 10, mirrored(tx + 3));
  } else puddle(s, W * 0.9, base - 3, 9, mirrored(W * 0.9 + 2));
  yield;

  // birches behind the house and by the tower
  const first = () => DRESS.first;
  for (const [x, foot, tall, seed, lean] of upright
    ? [
        [house.x + 128, back - 12, 92, 4, 5],
        [house.x - 6, back - 12, 84, 3, -4],
      ]
    : [
        [house.x + 118, back - 2, 92, 4, 5],
        [house.x - 9, back - 2, 98, 3, 3],
        [tower.x - 38, back - 1, 74, 6, -4],
        [tower.x - 47, back, 88, 5, 3],
      ]) {
    birch(s, x, foot, { tall, seed, lean, wear: first });
    yield;
  }
  if (!upright) shade(s, house.x + 60, house.foot + 1, 70, 4, (c) => blend(c, ink("#3a4a2c"), 0.4));
  yield* paintHouse(s, house, night);
  yield;
  for (const lamp of lamps) if (lamp.hangs) paintHangingLamp(s, lamp.x, lamp.y, night);
  bush(s, house.x - 14, house.foot + 1, 9, 9, first, 5);
  bush(s, house.x + 121, house.foot + 1, 8, 7, first, 6);

  // the pennant's pole, on the roof of the tower
  if (station.flag) {
    const { x, y } = station.flag;
    for (const i of [0, 1]) bar(s, x - 1 + i, y - 2, 1, tower.foot - LEGS - 45 - y, CREAM[i ? 3 : 1]);
    bar(s, x - 2, y - 4, 3, 2, LIT[2]);
  }
  yield;

  if (!upright) {
    shade(s, tower.x + 5, tower.foot + 1, 34, 3.4, (c) => blend(c, ink("#33452c"), 0.36));
    paintTower(s, tower.x, tower.foot);
    yield;
    paintMilk(s, milk.x, milk.foot);
    yield;
    for (const x of [tower.x - 13, tower.x + 2, tower.x + 52])
      tuft(s, x, tower.foot + 2, 7, ["#d6ee7c", "#a3c260", "#6d9a48", "#4a7340"].map(ink), x);
  } else {
    paintTower(s, tower.x, tower.foot);
  }
  paintSignal(s, signal, night);
  yield;

  if (upright) {
    paintPlatform(s, platform, 10);
    paintTub(s, 9, platform.front - 2, [TULIPS[0], TULIPS[1], CROCUS[0], TULIPS[2]]);
    paintTub(s, W - 10, platform.front - 2, [CROCUS[1], TULIPS[2], TULIPS[0], CROCUS[0]]);
    paintStop(s, stop.x, stop.foot, night);
  } else {
    paintPlatform(s, platform, 5);
    // steps down to the wagon
    for (let i = 0; i < 2; i++)
      bar(
        s,
        platform.x1 + i * 4,
        platform.front - 9 + i * 5,
        4,
        12 - i * 4,
        (x, y) => DECK[y === platform.front - 9 + i * 5 ? 0 : x === platform.x1 + i * 4 + 3 ? 4 : 2],
      );
    yield;
    paintBench(s, house.x + 2, platform.back + 3);
    suitcase(s, house.x + 33, platform.back + 3, 14, 9, CASES[0], ["ry", "yr"]);
    suitcase(s, house.x + 35, platform.back - 7, 11, 7, CASES[1], ["ww", "wr"]);
    suitcase(s, house.x + 22, platform.back - 3, 9, 6, CASES[2]);
    put(s, prop("churn"), house.x + 71, platform.back + 3);
    put(s, prop("churn"), house.x + 83, platform.back + 4);
    yield;
    paintStop(s, stop.x, stop.foot, night);
    paintTub(s, stop.x - 1, platform.back + 3, [TULIPS[0], CROCUS[0], TULIPS[1], CROCUS[1]]);
    paintTub(s, house.x + 60, platform.back + 3, [CROCUS[2], TULIPS[2], CROCUS[0]]);
    if (platform.x1 > 180) {
      paintBench(s, house.x + 126, platform.back + 3);
      paintTub(s, house.x + 170, platform.back + 3, [TULIPS[1], CROCUS[0], TULIPS[2]]);
    }
    paintTub(s, signal.x - 13, base - 11, [TULIPS[2], TULIPS[0], CROCUS[1]]);
  }
  for (const x of posts) paintLamp(s, x, base - 13, night);
}

/* ---- what moves ---- */

const ROOSTER = [
  ".gg.........r.r..",
  "gggg.......rrrr..",
  "gg.gg......hhhk..",
  "gg.ggg....hhhhoo.",
  "g..gggh...hhhr...",
  "g.gggghhhhhhhr...",
  "..gggghhhhhhh....",
  "...ggghhhhhhg....",
  "....gghhhhhgg....",
  ".....ggggggg.....",
  "......ggggg......",
  ".......g.g.......",
  "......gggggg.....",
];

// Pictures of what moves: lists of {canvas, x, y}, where x/y says how far the picture's corner is from the point it
// turns around or hangs on (`station.signal`, `.vane`, `.flag`). `dark` = the night's version of a colour, null by day.

const finish = (o, dark) => {
  // the light of the station reaches up to them
  if (dark) for (let i = 0; i < o.px.length; i++) if (o.px[i]) o.px[i] = dark(o.px[i], 1);
  return { canvas: canvasOf(o), x: o.x0, y: o.y0 };
};
const [GO, STOP] = glowing(["#7dffb0", "#ff5a4a"]);

/** The signal's arm, from "stop" (the first one) to "go" (the last one). */
export const paintArm = (dark) =>
  Array.from({ length: 9 }, (_, n) => {
    const a = (n / 8) * 0.88;
    const o = createSheet(53, 53, -26, -26);
    each(o, -26, -26, 53, 53, (x, y) => {
      // the arm points to the left, and rises; behind the point it turns around is its coloured glass
      const u = -(x * Math.cos(a) + y * Math.sin(a));
      const v = -x * Math.sin(a) + y * Math.cos(a);
      if (u > -9 && u < -2.4 && Math.abs(v) < 3.2) {
        const d = Math.hypot(u + 5.8, v);
        return d < 2 ? (dark ? (n > 5 ? GO : STOP) : n > 5 ? ink("#5fd08a") : ink("#e4503c")) : d < 3.3 ? DARK[1] : 0;
      }
      if (Math.abs(v) > 3.1 || u < -2.6 || u > 21.5) return 0;
      if (Math.hypot(u, v) < 1.4) return DARK[2];
      const light = v < -1.6 ? 0 : v > 1.6 ? 2 : 1;
      return u > 14 && u < 17.4 ? CREAM[light] : RED[light];
    });
    trace(o, blend(RED[3], INK, 0.4));
    return finish(o, dark);
  });

/** The rooster on the roof, once around; the first one looks to the right. */
export const paintVane = (dark) =>
  Array.from({ length: 12 }, (_, n) => {
    const wide = Math.cos((n / 12) * Math.PI * 2);
    const o = createSheet(27, 27, -13, -20);
    const GOLD = inks(["#ffe48a", "#e8a838", "#a86a20"]);
    bar(o, 0, -4, 1, 9, DARK[1]);
    // the arrow below the rooster
    for (let i = -9; i <= 9; i++) dot(o, i * wide, -2, GOLD[1]);
    if (Math.abs(wide) > 0.2) {
      const tip = Math.round(9 * wide);
      const way = Math.sign(wide);
      for (const [dx, dy] of [
        [0, -1],
        [0, 1],
        [way, 0],
      ])
        dot(o, tip + dx * 1, -2 + dy, GOLD[1]);
      for (const dy of [-3, -1]) dot(o, -tip, dy, GOLD[2]);
    }
    const seen = new Set();
    ROOSTER.forEach((row, j) => {
      for (let i = 0; i < row.length; i++) {
        const c = { g: GOLD[1], h: GOLD[0], r: RED[1], o: GOLD[2], k: INK }[row[i]];
        if (!c) continue;
        const x = Math.round((i - 8) * wide);
        const key = `${x},${j}`;
        if (seen.has(key) && "gh".includes(row[i])) continue;
        seen.add(key);
        dot(o, x, j - 17, c);
      }
    });
    trace(o, blend(GOLD[2], INK, 0.6));
    return finish(o, dark);
  });

/** The pennant on the water tower, in the wind. */
export const paintFlag = (dark) =>
  Array.from({ length: 8 }, (_, n) => {
    // a long pennant with a sun on it; the wind runs through it from the pole to its tip
    const o = createSheet(37, 23, 0, -4);
    const [A, B] = [inks(["#ffae62", "#f27f38", "#c4532a"]), inks(["#fff8dc", "#ffe48a", "#eebc4e"])];
    for (let x = 0; x < 33; x++) {
      const a = x / 4.6 - (n / 8) * Math.PI * 2;
      const wave = Math.round(Math.sin(a) * Math.min(2.6, x * 0.13));
      const slant = Math.cos(a) * Math.min(1, x * 0.12);
      const light = slant > 0.4 ? 2 : slant < -0.3 ? 0 : 1;
      const [top, bottom] = [Math.round(x * 0.2), Math.round(14 - x * 0.2)];
      for (let y = top; y < bottom; y++) {
        const d = Math.hypot(x - 8, y - 6.5);
        const ray = d > 3.6 && d < 5.4 && Math.abs((((Math.atan2(y - 6.5, x - 8) / Math.PI) * 4 + 8) % 1) - 0.5) > 0.22;
        dot(o, x, y + wave, d < 2.9 || ray ? B[light] : A[light]);
      }
    }
    trace(o, blend(ink("#c4532a"), INK, 0.6));
    return finish(o, dark);
  });

/**
 * The hands of the station's clock.
 * @param {CanvasRenderingContext2D} ctx
 * @param {{x: number, y: number, r: number}} clock `station.clock`, on the screen.
 * @param {number} minutes Since midnight; fractions make the hands run smoothly.
 */
export function drawHands(ctx, { x, y, r }, minutes) {
  ctx.fillStyle = "#2b180e";
  for (const [turn, long] of [
    [minutes / 720, r * 0.62],
    [minutes / 60, r],
  ]) {
    const a = turn * Math.PI * 2;
    for (let d = 0; d <= long; d += 0.5)
      ctx.fillRect(Math.round(x + Math.sin(a) * d), Math.round(y - Math.cos(a) * d), 1, 1);
  }
  ctx.fillStyle = "#d3553a";
  ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
}
