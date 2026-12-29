/* ====================================================================
   FARM BARN — the red barn on the right, its silo, and the windmill
   --------------------------------------------------------------------
   Framework-free. The barn stands turned a little to the left, so that one
   long side of its roof lies in the light. Its big door is open: hay by day,
   a warm lantern by night. The sails of the windmill are pictures of their
   own, one for every two degrees, because they turn.

   Measures are art pixels at k = 1, counted from the lower left corner of the
   barn's front (or from the middle of the mill's foot): x to the right, y up.
   ==================================================================== */

import { clamp, seeded, valueNoise } from "../scene/pixelTools.js";
import {
  M,
  at,
  ball,
  crook,
  darker,
  dot,
  flat,
  limb,
  line,
  oval,
  outline,
  poly,
  print,
  rect,
  sheet,
  snowOn,
  snowRoof,
  tone,
} from "./farmBrush.js";
import { glazed, icicles, lanternAt, workshop } from "./farmHouse.js";

/** How many pictures of the sails there are for a quarter of a turn (after that they look the same again). */
export const SAIL_STEPS = 45;

/** The weathercock looks to where the wind comes from. */
const VANE = [
  "  c       k  ",
  " ccc    kkkk ",
  " kkk   kk  kk",
  "ykkkk kkk k k",
  "  kkkkkkkkk  ",
  "  kkkkkkkk   ",
  "   kkkkkk    ",
  "    kkkk     ",
  "      y      ",
  " yyyyyyyyyyy ",
  "      y      ",
];

/** Somebody has painted the pride of the farm on the silo … */
const CARROT = [
  "  g gG   ",
  " gg gG G ",
  "  gGgGG  ",
  "   gGG   ",
  "  ooOOO  ",
  " ooooOOQ ",
  " ooOOOOQ ",
  " oooooQQ ",
  "  oOOOQ  ",
  "  oooOQ  ",
  "   oOQ   ",
  "   ooQ   ",
  "    Q    ",
  "    Q    ",
];
/** … and a square of a patchwork quilt on the front of the barn. */
const QUILT = [
  "cccccccccc",
  "cbbcyycbBC",
  "cbcyyyyCBC",
  "ccyyrrYYCC",
  "cyyrccRYYC",
  "cyyrccRYYC",
  "ccyyRRYYCC",
  "cbcYYYYCBC",
  "cbBCYYCBBC",
  "cCCCCCCCCC",
];

/** @returns {Generator<void, {sheet: object, ox: number, oy: number, places: object}>} See farmhouse(). */
export function* barn({ k, night, season, white }) {
  const shop = workshop(k, { left: 38, right: 100, up: 112 });
  const { s, z, X, Y, P, ox, oy } = shop;
  const noise = valueNoise(seeded(27), 64);
  const time = season.time;
  const places = { windows: [], lanterns: [], perches: [] };

  /* the silo behind it */
  {
    const [x0, x1, top] = [71, 95, 84];
    const w = z(x1 - x0);
    // sheets of tin, one above the other: bands of light and shade around it, and a little light from behind
    const round = [1, 1, 0, 0, 0, 1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 3];
    rect(s, X(x0), Y(top), w, z(top), (x, y) => {
      const own = round[Math.floor(((x - X(x0)) / w) * round.length)];
      const row = (y - Y(top)) % z(9);
      if (row === 0) return M.tin + Math.min(4, own + ((x - X(x0)) % 4 === 1 ? 0 : 2));
      return M.tin + Math.max(0, own - (row === 1 ? 1 : 0));
    });
    oval(s, X(x0) + (w - 1) / 2, Y(top), w / 2 - 0.4, z(13), (x, y, a, b) =>
      y > Y(top) ? 0 : tone(M.tin, clamp(0.28 + a * 0.46 + b * 0.2, 0, 1), x, y),
    );
    rect(s, X(x0) - 1, Y(top), w + 2, 2, (x, y) => M.tin + (y === Y(top) ? 1 : 3) + (x > X(x0 + 14) ? 1 : 0));
    for (let y = Y(top - 4); y < Y(0); y += 3) rect(s, X(x0 + 15), y, z(4), 1, M.tin + 4);
    rect(s, X(x0 + 14), Y(top - 2), 1, z(top - 2), M.tin + 4);
    rect(s, X(x0 + 19), Y(top - 2), 1, z(top - 2), M.tin + 4);
    rect(s, X(x0 + 10), Y(top + 14), z(3), z(2), M.tin + 2);
    places.silo = [X(x0 + 11), Y(top + 15)];
    print(s, CARROT, X(x0 + 3), Y(62), {
      o: M.orange + 1,
      O: M.orange + 2,
      Q: M.orange + 3,
      g: M.green + 1,
      G: M.green + 2,
    });
  }
  outline(s, true);
  yield;

  /* the long side, in the light */
  const planks = (light, every) => (x, y) => {
    const n = noise(Math.floor(x / every), 3);
    const joint = x % every === 0;
    const worn = noise(x / 2.4, y / 13) > 0.76 ? 1 : 0;
    const low = y > Y(5) ? 1 : 0;
    return joint ? M.barn + 3 : M.barn + clamp(Math.round(light + n * 0.9 - 0.4) + worn + low, 0, 4);
  };
  poly(s, [P(-28, 4), P(-28, 37), P(1, 39), P(1, 0)], planks(0.5, z(4)));
  for (let x = X(-28); x < X(0); x++) {
    // a footing of stones
    const foot = Math.round(oy - 4 * k - ((x - X(-28)) / z(28)) * -4 * k) - 1;
    for (let j = 0; j < z(4); j++) dot(s, x, foot - j, M.stone + (j === z(4) - 1 ? 0 : (x + j) % 5 === 0 ? 3 : 1));
  }
  for (const x of [-23, -12])
    places.windows.push(glazed(s, X(x), Y(26), z(7), z(8), { night, iced: season.key === "frost" }));
  poly(s, [P(-32, 34.5), P(-19, 59), P(9, 64), P(-4, 36)], shingles(noise, Y(64), M.slate, 0.16));
  poly(s, [P(-19, 59), P(11, 75), P(38, 83), P(9, 64)], shingles(noise, Y(83), M.slate, 0.02));
  line(s, ...P(-19, 59), ...P(9, 64), M.slate + 3);
  line(s, ...P(-32, 34), ...P(-4, 35.4), M.slate + 4);
  for (let x = X(-29); x < X(0); x++)
    for (let y = Y(36); y < Y(33); y++)
      dot(s, x, y, at(s, x, y) >= M.barn && at(s, x, y) < M.barn + 6 ? M.barn + 3 : 0);
  yield;

  /* a little tower for fresh air, and the vane on it */
  rect(s, X(11), Y(90), z(11), z(13), (x, y) =>
    x < X(13) || x >= X(20) ? M.trim + (x < X(13) ? 1 : 3) : (y - Y(90)) % 3 === 0 ? M.trim + 3 : M.barn + 2,
  );
  poly(s, [P(8, 89), P(25, 89), P(16.5, 98)], (x) => M.slate + (x < X(16) ? 0 : 2));
  rect(s, X(16), Y(103), 1, z(6), M.coal + 2);
  places.vane = [X(16), Y(103)];

  /* the front */
  const front = [P(0, 0), P(0, 38), P(10, 61.5), P(37, 79), P(64, 61.5), P(74, 38), P(74, 0)];
  poly(s, front, planks(1.5, z(5)));
  // shade under the roof
  for (let x = X(0); x < X(74); x++) {
    const f = Math.abs(x - X(37)) / z(37);
    const roof = f > 0.73 ? 38 + (1 - f) * 87 : 61.5 + (0.73 - f) * 24;
    for (let j = 3; j < 7; j++) {
      const y = Y(roof) + j;
      const c = at(s, x, y);
      if (c >= M.barn && c < M.barn + 6) dot(s, x, y, darker(c, j < 6 ? 2 : 1));
    }
  }
  const board = (x0, y0, x1, y1, r = 1.5) =>
    limb(
      s,
      [
        [...P(x0, y0), r * k],
        [...P(x1, y1), r * k],
      ],
      (x, y, side) => M.trim + (side < -0.1 ? 0 : side < 0.6 ? 1 : 2),
    );
  board(1.4, 0, 1.4, 37);
  board(72.6, 0, 72.6, 37);
  board(0, 39, 74, 39, 1.3);

  /* the loft: hay is coming out of it */
  rect(s, X(28), Y(61), z(18), z(17), M.hollow + 3);
  for (let x = X(28); x < X(46); x++) {
    const high = z(5) + Math.round(noise(x / 3, 9) * 6 * k + Math.sin(((x - X(28)) / z(18)) * Math.PI) * 4 * k);
    for (let j = 0; j < high; j++)
      dot(s, x, Y(44) - j, M.straw + (j > high - 3 ? 0 : noise(x / 1.5, j / 2.5) < 0.42 ? 2 : 1));
  }
  for (const [x, by] of [
    [30, 3],
    [35, 5],
    [41, 4],
    [44, 2],
  ])
    for (let j = 0; j < z(by); j++) dot(s, X(x) + (j > 1 ? 1 : 0), Y(43) + j, M.straw + 1 + (j % 2));
  board(27, 44, 47, 44, 1);
  board(27, 62, 47, 62, 1);
  board(27, 43, 27, 63, 1);
  board(47, 43, 47, 63, 1);
  if (night) for (const x of [32, 33]) dot(s, X(x), Y(55), M.lamp + 1);
  print(s, QUILT, X(11), Y(56), {
    c: M.cloth,
    C: M.cloth + 2,
    b: M.blue + 1,
    B: M.blue + 2,
    y: M.yellow + 1,
    Y: M.yellow + 2,
    r: M.red + 1,
    R: M.red + 2,
  });
  // the hoist
  rect(s, X(35), Y(71), z(4), z(4), M.hollow + 3);
  limb(
    s,
    [
      [...P(37, 69), 1.6 * k],
      [...P(37, 66.5), 1.6 * k],
    ],
    (x, y, side) => M.wood + (side < 0 ? 1 : 3),
  );
  line(s, X(37), Y(66), X(37), Y(60), M.straw + 2);
  dot(s, X(37), Y(60) + 1, M.coal + 1);
  places.hoist = [X(37), Y(60) + 1];

  /* the roof's edge: white boards */
  const edge = [
    [-5, 34],
    [7.6, 62.8],
    [37, 82],
    [66.4, 62.8],
    [79, 34],
  ];
  for (let i = 0; i < 4; i++) {
    const lit = i < 2;
    limb(
      s,
      [
        [...P(...edge[i]), 2.3 * k],
        [...P(...edge[i + 1]), 2.3 * k],
      ],
      (x, y, side) =>
        side < -0.45 ? M.slate + (lit ? 0 : 3) : M.trim + (lit ? (side < 0.4 ? 0 : 1) : side < 0.4 ? 2 : 3),
    );
  }
  yield;

  /* the big door */
  const door = { x0: 21, x1: 53, high: 32 };
  rect(s, X(door.x0), Y(door.high), z(door.x1 - door.x0), z(door.high), (x, y) => {
    const fx = (x - X(37)) / z(16);
    const fy = (Y(0) - y) / z(door.high);
    if (!night) return M.hollow + clamp(Math.floor(1.2 + fy * 2.6 + (y < Y(26) ? 0.8 : 0)), 0, 4);
    return tone(M.wood, clamp(Math.hypot(fx * 0.8, (fy - 0.82) * 1.05) * 1.05 - 0.08, 0, 1), x, y);
  });
  // the far wall, a ladder, and bales
  for (let x = X(door.x0) + 3; x < X(door.x1); x += z(6))
    for (let y = Y(door.high) + 1; y < Y(4); y++) dot(s, x, y, darker(at(s, x, y)));
  for (const x of [25, 29]) rect(s, X(x), Y(30), 1, z(26), M.wood + (night ? 1 : 3));
  for (let y = 6; y < 29; y += 4) rect(s, X(25), Y(y), z(4) + 1, 1, M.wood + (night ? 1 : 2));
  const bale = (x, y, w, h) =>
    rect(s, X(x), Y(y + h), z(w), z(h), (px, py) => {
      const [i, j] = [px - X(x), py - Y(y + h)];
      if (i === Math.round(z(w) * 0.28) || i === Math.round(z(w) * 0.72)) return M.wood + 2;
      return (
        M.straw +
        clamp(
          (j === 0 ? 0 : 1) + (noise(px / 1.6, py / 1.4) > 0.62 ? 1 : 0) + (j === z(h) - 1 ? 2 : 0) + (night ? 0 : 1),
          0,
          4,
        )
      );
    });
  if (time !== "spring") bale(36, 14, 12, 7);
  bale(31, 7, 13, 7);
  bale(39, 0, 13, 7);
  bale(26, 0, 13, 7);
  // where hens sleep: right at the top, on the right one, in front of them
  places.nests = [time === "spring" ? [X(37), Y(14)] : [X(42), Y(21)], [X(46), Y(7)], [X(29), Y(0)]];
  places.lanterns.push(lanternAt(s, X(37), Y(29), night));
  board(19.6, 0, 19.6, 33);
  board(54.4, 0, 54.4, 33);
  board(18.4, 33.4, 55.6, 33.4);
  // its wings are folded back
  const wing = (x0, x1, near) => {
    const [a, b] = [Math.min(x0, x1), Math.max(x0, x1)];
    rect(s, X(a), Y(31), z(b - a), z(31), (x, y) =>
      (x - X(a)) % 3 === 2 ? M.barn + 3 : M.barn + (near ? 1 : 2) + (y > Y(3) ? 1 : 0),
    );
    const plank = (ax, ay, bx, by) => line(s, ...P(ax, ay), ...P(bx, by), M.trim + 1);
    for (const y of [1, 16, 30]) {
      plank(a + 0.6, y, b - 0.8, y);
      line(s, ...P(a + 0.6, y - 1), ...P(b - 0.8, y - 1), M.trim + 3);
    }
    plank(a + 0.6, 16, b - 0.8, 29);
    plank(a + 0.6, 2, b - 0.8, 15);
    rect(s, X(a), Y(31), 1, z(31), M.trim + 1);
    rect(s, X(b) - 1, Y(31), 1, z(31), M.trim + 3);
  };
  wing(8, 18.4, true);
  wing(55.6, 66, false);
  // a horseshoe for luck
  print(s, ["k k", "k k", " k "], X(37) - 1, Y(37), { k: M.tin + 1 });
  places.door = { x: X(door.x0), y: Y(0), w: z(door.x1 - door.x0), h: z(door.high) };
  places.bell = [X(60), Y(50)];
  yield;

  if (season.key === "snow") {
    snowRoof(s, [M.slate], { noise, skirt: z(3) });
    icicles(s, X(-30), X(-3), () => Y(33), k, 18);
  }
  const bent = crook(
    s,
    (y) => 1.6 * k * Math.sin(((oy - y) / z(100)) * 2.2) + ((oy - y) / z(80)) * 0.8 * k,
    (x) => 1.1 * k * Math.sin(((x - ox) / z(74)) * 3.4 + 2.2),
  );
  const to = (p) => (Array.isArray(p) ? bent.to(...p) : (([x, y]) => ({ ...p, x, y }))(bent.to(p.x, p.y)));
  for (const [name, p] of Object.entries(places))
    places[name] =
      Array.isArray(p) && typeof p[0] === "object"
        ? p.map(to)
        : typeof p[0] === "undefined" && Array.isArray(p)
          ? p
          : to(p);
  places.perches = [P(37, 85), P(-5, 71), P(-19, 62), P(83, 101)].map((p) => bent.to(...p));
  if (white)
    snowOn(bent.sheet, z(season.key === "snow" ? 3 : 1), {
      up: season.key === "snow" ? 2 : 0,
      where: (x, y) => y < oy - 2,
    });
  outline(bent.sheet, true);
  // the vane goes on afterwards, it is thin
  const [vx, vy] = places.vane;
  print(bent.sheet, VANE, vx - 6, vy - 10, { k: M.coal + 3, c: M.red + 2, y: M.yellow + 2 });
  return { ...shop, sheet: bent.sheet, places };
}

/** Shingles: rows of them, each a little different. */
function shingles(noise, y0, m, lit) {
  return (x, y) => {
    const row = Math.floor((y - y0 + x * 0.12) / 3);
    const col = Math.floor((x + (row % 2) * 2) / 4);
    const joint = (((y - y0 + x * 0.12) % 3) + 3) % 3 >= 2 || (x + (row % 2) * 2) % 4 === 0;
    return flat(m, clamp(lit + (noise(col * 1.7, row * 1.3) - 0.5) * 0.42 + (joint ? 0.3 : 0.1), 0, 1));
  };
}

/* ---- the windmill ---- */

/** The tower. `hub` is where the sails turn, `long` how long they are. */
export function mill({ k, night, white, season }) {
  const shop = workshop(k, { left: 26, right: 26, up: 92 });
  const { s, z, X, Y, P } = shop;
  const noise = valueNoise(seeded(36), 64);
  const half = (y) => 15.5 - (y / 62) * 6 + Math.max(0, 8 - y) * 0.16;
  const wall = [];
  for (const y of [0, 8, 24, 44, 62]) wall.push([-half(y), y]);
  for (const y of [62, 44, 24, 8, 0]) wall.push([half(y), y]);
  poly(
    s,
    wall.map((p) => P(...p)),
    (x, y) => {
      const up = (Y(0) - y) / k;
      const f = (x - X(0)) / (half(up) * k);
      if (up < 13 + noise(x / 4, 2) * 5) {
        const joint =
          Math.floor(y + noise(Math.floor(x / 5), 1)) % 4 === 0 || (x + (Math.floor(y / 4) % 2) * 3) % 6 === 0;
        return flat(M.stone, clamp(0.34 + f * 0.36 + (joint ? 0.3 : 0), 0, 1));
      }
      return flat(M.plaster, clamp(0.24 + f * 0.42 + (noise(x / 4, y / 7) - 0.5) * 0.3, 0, 0.9));
    },
  );
  const windows = [];
  // door, windows, and a gallery around it
  rect(s, X(-4), Y(13), z(8), z(13), (x, y) =>
    (x - X(-4)) % 3 === 2 ? M.teal + 4 : M.teal + 2 + (y === Y(13) ? 1 : 0),
  );
  rect(s, X(-5), Y(14), z(10), 1, M.wood + 2);
  windows.push(glazed(s, X(-2), Y(33), z(5), z(6), { night, cross: false }));
  windows.push(glazed(s, X(-1), Y(50), z(4), z(5), { night, cross: false }));
  rect(s, X(-19), Y(20), z(38) + 1, z(2), (x, y) => M.wood + (y === Y(20) ? 0 : 3));
  for (let x = -18; x <= 18; x += 4) rect(s, X(x), Y(25), 1, z(6), M.wood + (x < 4 ? 1 : 3));
  rect(s, X(-19), Y(26), z(38) + 1, 1, M.wood + 1);
  // the cap: thatch, with a knob
  oval(s, X(0), Y(61), z(14), z(15), (x, y, a, b) =>
    b > 0.12 ? 0 : flat(M.thatch, clamp(0.3 + a * 0.4 + b * 0.2 + (noise(x / 1.5, y / 6) - 0.5) * 0.4, 0, 1)),
  );
  rect(s, X(-14), Y(61), z(28) + 1, z(2), (x, y) => M.thatch + (y === Y(61) ? 2 : 4));
  rect(s, X(0), Y(80), 1, z(5), M.wood + 1);
  if (season.key === "snow") snowRoof(s, [M.thatch], { noise, skirt: z(3) });
  if (white) snowOn(s, z(season.key === "snow" ? 2 : 1), { up: 1, where: (x, y) => y < shop.oy - 3 });
  outline(s);
  return { ...shop, sheet: s, places: { windows, hub: [X(0), Y(63)], top: [X(0), Y(82)] }, long: z(38) };
}

/**
 * The sails as sheets, one for each of the SAIL_STEPS.
 * @returns {{sheet: object, size: number}} all of them side by side, each `size` × `size` with the hub in the middle
 */
export function* sails({ k, white }) {
  const long = Math.round(38 * k);
  const mid = long + 3;
  const size = mid * 2 + 1;
  const s = sheet(size * SAIL_STEPS, size);
  for (let i = 0; i < SAIL_STEPS; i++) {
    const own = sheet(size, size);
    for (let arm = 0; arm < 4; arm++) {
      const a = ((i / SAIL_STEPS + arm) * Math.PI) / 2;
      const [cx, cy] = [Math.cos(a), Math.sin(a)];
      const wide = 9 * k;
      const from = 8 * k;
      // the lattice lies behind the arm as it turns; a strip of canvas is stretched over it
      const y1 = size - 1;
      for (let y = 0; y <= y1; y++)
        for (let x = 0; x <= y1; x++) {
          const [px, py] = [x - mid, y - mid];
          const along = px * cx + py * cy;
          const side = -px * cy + py * cx;
          if (along < from || along > long || side < 0 || side > wide) continue;
          const f = (along - from) / (long - from);
          const rib = Math.abs((along / (5 * k)) % 1) < 0.24;
          const rim = side > wide - 1.15 || along > long - 1.2;
          if (rib || rim) own.px[y * size + x] = M.wood + 2;
          else
            own.px[y * size + x] =
              (white && cy < 0 ? M.snow : M.cloth) +
              (f > 0.86 ? 2 : side > wide * 0.5 ? 1 : 0) +
              (cy * 0.6 + cx * 0.5 > 0.4 ? 1 : 0);
        }
      limb(
        own,
        [
          [mid, mid, 1.3 * k],
          [mid + cx * long, mid + cy * long, 0.8 * k],
        ],
        (x, y, side) => M.wood + (side < 0 ? 1 : 3),
      );
    }
    ball(own, mid, mid, Math.max(2, 3 * k), M.wood, 0.1);
    dot(own, mid - 1, mid - 1, M.wood);
    outline(own);
    for (let y = 0; y < size; y++) s.px.set(own.px.subarray(y * size, (y + 1) * size), y * s.w + i * size);
    if (i % 2) yield;
  }
  return { sheet: s, size };
}
