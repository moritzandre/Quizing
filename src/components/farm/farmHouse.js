/* ====================================================================
   FARM HOUSE — the old farmhouse on the left
   --------------------------------------------------------------------
   Framework-free. A cottage under a thick thatched roof: a gable with a big
   window, a front door under a little hood, a dormer like a half-open eye, a
   crooked chimney with a nest on it, and firewood under a lean-to. It is
   drawn straight and to measure, and then bent a little (`crook`), as if it
   had been standing there for two hundred years.

   Measures are art pixels at k = 1, counted from the lower left corner of the
   wall: x to the right, y up.
   ==================================================================== */

import { clamp, seeded, valueNoise } from "../scene/pixelTools.js";
import {
  M,
  at,
  ball,
  crook,
  curve,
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
} from "./farmBrush.js";

/**
 * A sheet with a corner to measure from.
 * @param {number} k Size.
 * @param {{left: number, right: number, up: number, down?: number}} room Around that corner, at k = 1.
 */
export function workshop(k, { left, right, up, down = 6 }) {
  const z = (n) => Math.round(n * k);
  const [ox, oy] = [z(left) + 4, z(up) + 4];
  const s = sheet(ox + z(right) + 6, oy + z(down) + 4);
  return { s, k, z, ox, oy, X: (n) => ox + z(n), Y: (n) => oy - z(n), P: (x, y) => [ox + x * k, oy - y * k] };
}

/** Thatch: layers of straw, combed downwards. `lit` moves all of it into the light or the shade. */
function thatchOf(noise, y0, y1, lit = 0) {
  return (x, y) => {
    const down = (y - y0) / Math.max(1, y1 - y0);
    const layer = ((y - y0 + (noise(x / 4, 5) - 0.5) * 4) / 8.5) % 1;
    const f = 0.2 + lit + down * 0.24 + (noise(x / 1.5, y / 8) - 0.5) * 0.52 + (layer > 0.86 ? 0.24 : 0);
    return flat(M.thatch, clamp(f, 0, 0.98));
  };
}

/**
 * A window: its frame, two by two panes, and what is to be seen in them.
 * @returns {{x: number, y: number, w: number, h: number}} the glass
 */
export function glazed(s, x, y, w, h, { night, frame = M.trim, iced = false, cross = true }) {
  rect(s, x - 1, y - 1, w + 2, h + 2, (px, py) => frame + (py === y - 1 || px === x - 1 ? 0 : 2));
  const mid = x + Math.floor(w / 2);
  const bar = y + Math.floor(h * 0.45);
  rect(s, x, y, w, h, (px, py) => {
    if (cross && w > 4 && px === mid) return night ? M.wood + 3 : frame + 1;
    if (cross && h > 4 && py === bar) return night ? M.wood + 3 : frame + 1;
    if (night) return M.lamp + clamp(Math.round(Math.abs(px - mid) / w + Math.abs(py - y - h * 0.55) / h + 0.6), 0, 3);
    if (iced) return M.water + ((px * 3 + py * 5) % 7 < 3 ? 0 : 1);
    return M.glass + ((px - x + (py - y) * 1.2) % 9 < 3 ? 1 : py < bar ? 3 : 2);
  });
  return { x, y, w, h };
}

const stones = (noise) => (x, y) => {
  // one course of big, uneven field stones
  const n = noise(Math.floor(x / 6), 3);
  const joint = (x + Math.floor(n * 3)) % 6 === 0;
  return joint
    ? M.stone + 4
    : flat(M.stone, clamp(0.22 + n * 0.4 + ((x + Math.floor(n * 3)) % 6) * 0.05 + (y % 3) * 0.06, 0, 1));
};

/** Logs, sawn and stacked. */
function logs(s, x, y, w, h, r, rnd) {
  for (let row = 0; row * r * 1.7 < h - r; row++)
    for (let i = 0; i * r * 2 < w - r; i++) {
      const cx = Math.round(x + r + i * r * 2 + (row % 2 ? r : 0));
      const cy = Math.round(y - r - row * r * 1.7);
      if (cx + r > x + w) continue;
      oval(s, cx, cy, r, r, (px, py, dx, dy) => {
        const d = Math.hypot(dx, dy);
        return d > 0.8
          ? M.bark + (dx + dy < 0 ? 2 : 4)
          : d > 0.42
            ? M.wood + (dx + dy < 0 ? 0 : 1)
            : M.wood + 1 + (rnd() < 0.3 ? 1 : 0);
      });
      dot(s, cx, cy, M.wood + 2);
    }
}

/** A lantern to hang up; the hook is at x/y. Returns where its flame is. */
export function lanternAt(s, x, y, night) {
  print(s, [" k ", "kkk", "kgk", "kgk", "kkk"], x - 1, y, { k: M.coal + 2, g: night ? M.lamp + 1 : M.yellow + 1 });
  dot(s, x, y - 1, M.coal + 3);
  return [x, y + 2];
}

/** A bowl of twigs and straw, with eggs in it in spring and a cap of snow in winter. */
const NEST = ["   ef ef    ", "b eefeefe b ", "bbababbababb", " cbabbababc ", " bcbabbabcb ", "  ccbccbcc  "];

/**
 * @param {object} scene From farmPainter.js.
 * @returns {{sheet: object, ox: number, oy: number, places: object}} The sheet's pixel ox/oy is the lower left corner
 *   of the wall. `places` are on the sheet, too.
 */
export function* farmhouse({ k, night, season, white }) {
  const shop = workshop(k, { left: 16, right: 124, up: 100 });
  const { s, z, X, Y, P } = shop;
  const noise = valueNoise(seeded(15), 64);
  const rnd = seeded(16);
  const time = season.time;
  const places = { windows: [], lanterns: [], chimneys: [] };

  /* the chimney stands behind the ridge, beside the gable: its smoke has to stay away from the middle of the screen */
  const [cx, cw] = [44, 13];
  rect(s, X(cx), Y(90), z(cw), z(34), (x, y) => {
    const row = Math.floor((y - Y(90)) / 3);
    const joint = (y - Y(90)) % 3 === 2 || (x - X(cx) + (row % 2) * 3) % 6 === 5;
    const side = (x - X(cx)) / z(cw);
    return joint
      ? M.brick + 3
      : M.brick + (side < 0.3 ? 0 : side < 0.7 ? 1 : 2) + (noise(Math.floor((x + row * 3) / 6), row) > 0.7 ? 1 : 0);
  });
  rect(s, X(cx) - 1, Y(91), z(cw) + 2, z(3), (x, y) => M.stone + (y === Y(91) ? 0 : 2) + (x > X(cx + 9) ? 1 : 0));
  // one flue has a tall pot and is in use, the other one belongs to the birds
  rect(s, X(cx), Y(100), z(4), z(9), (x, y) =>
    y === Y(100) + 1 ? M.brick + 4 : M.orange + clamp(x - X(cx), 0, 3) + (y === Y(100) ? 0 : 1),
  );
  places.chimneys.push([X(cx + 2), Y(101)]);
  const inside = { blossom: M.cloth, snow: M.snow }[season.key];
  print(s, NEST, X(cx + 5), Y(91) - NEST.length, {
    a: M.straw + (time === "winter" ? 4 : 2),
    b: M.bark + 1,
    c: M.bark + 3,
    e: inside,
    f: inside && inside + 2,
  });
  places.nest = [X(cx + 10), Y(95)];

  /* the walls */
  const plaster = (x, y) => {
    const n = noise(x / 11, y / 9);
    const low = clamp((y - Y(12)) / z(12), 0, 1);
    return flat(M.plaster, clamp(0.06 + n * 0.34 + low * 0.2 + ((x - X(0)) / z(94)) * 0.14, 0, 0.8));
  };
  rect(s, X(40), Y(34), z(54), z(34), plaster);
  poly(s, [P(0, 0), P(0, 34), P(21, 74), P(42, 34), P(42, 0)], plaster);
  // where the plaster has come off, there are bricks
  oval(s, X(36), Y(9), z(4), z(4), (x, y) => {
    if (noise(x / 2.5, y / 2.5) < 0.32) return 0;
    return (y - Y(9)) % 3 === 0 || (x + Math.floor(y / 3) * 2) % 5 === 0 ? M.brick + 2 : M.brick;
  });
  rect(s, X(0), Y(5), z(94), z(5), stones(noise));
  // the timber frame
  const beam = (x0, y0, x1, y1, r = 1.25) =>
    limb(
      s,
      [
        [...P(x0, y0), r * k],
        [...P(x1, y1), r * k],
      ],
      (x, y, side) => M.wood + (side < -0.2 ? 2 : side < 0.5 ? 3 : 4),
    );
  beam(1.4, 5, 1.4, 34);
  beam(40.6, 5, 40.6, 34);
  beam(92.6, 5, 92.6, 32);
  beam(69, 5, 69, 32);
  beam(45, 5, 45, 32);
  beam(0, 35, 42, 35, 1.5);
  beam(21, 60, 21, 72);
  beam(11, 59, 31, 59);
  beam(4, 36, 13, 52);
  beam(38, 36, 29, 52);
  yield;

  /* the main roof: a ridge that has settled over the years */
  const ridge = (f) => 70 - Math.sin(f * Math.PI) * 2.4 - f * 1.5;
  const eaves = (f) => 29 + Math.sin(f * Math.PI * 1.6) * 0.9;
  const along = [0, 0.2, 0.4, 0.6, 0.8, 1];
  const top = along.map((f) => P(18 + f * 74, ridge(f)));
  const foot = along.map((f) => P(36 + f * 66, eaves(f))).reverse();
  poly(s, [...top, P(98, 52), ...foot], thatchOf(noise, Y(70), Y(30)));
  places.roof = [0.08, 0.36, 0.62, 0.94].map((f) => P(18 + f * 74, ridge(f) + 1));
  // the cut ends of the straw, and the shade below them
  for (let x = X(36); x <= X(102); x++) {
    const y = Math.round(P(0, eaves((x - X(36)) / z(66)))[1]);
    dot(s, x, y - 1, M.thatch + (x % 3 ? 1 : 2));
    dot(s, x, y, M.thatch + (x % 2 ? 2 : 3));
    dot(s, x, y + 1, M.thatch + (x % 3 ? 3 : 4));
    if (x < X(94)) for (let j = 2; j < 5; j++) dot(s, x, y + j, darker(at(s, x, y + j), j < 4 ? 2 : 1));
  }
  // the ridge is covered with a second layer, bound with hazel
  for (let x = X(20); x <= X(92); x++) {
    const y = Math.round(P(0, ridge((x - X(18)) / z(74)))[1]);
    const deep = z(6) + ((x >> 1) % 4 < 2 ? 1 : 0) + (x % 8 < 4 ? 1 : 0);
    for (let j = 0; j < deep; j++)
      dot(
        s,
        x,
        y + j,
        M.thatch + (j === 0 ? 0 : j === deep - 1 ? 3 : (x + j) % 6 === 0 || (x - j + 60) % 6 === 0 ? 2 : 1),
      );
  }
  yield;

  /* the dormer */
  const [dx, dy] = [70, 43];
  oval(s, X(dx), Y(dy + 1), z(14), z(12), (x, y, a, b) =>
    b > 0.35 ? 0 : M.thatch + (b < -0.72 ? 0 : a < -0.2 ? 1 : a < 0.5 ? 2 : 3),
  );
  oval(s, X(dx), Y(dy), z(9), z(8.5), (x, y, a, b) =>
    b > 0.5 ? 0 : b < -0.62 ? M.thatch + 4 : M.plaster + (a < 0.3 ? 2 : 3),
  );
  places.windows.push(glazed(s, X(dx - 4), Y(dy + 3), z(8), z(6), { night, iced: season.key === "frost" }));

  /* the gable's roof lies in front of all that */
  const outer = curve(
    [
      [21, 81],
      [12, 67],
      [3, 49],
      [-5, 36],
      [-12, 27],
    ],
    5,
  );
  const inner = curve(
    [
      [21, 69],
      [13, 55],
      [6, 42],
      [-1, 31],
      [-5, 24.5],
    ],
    5,
  );
  const slope = (dir) => {
    const turn = ([x, y]) => P(dir > 0 ? x : 42 - x, y);
    poly(s, [...outer.map(turn), ...inner.map(turn).reverse()], (x, y) => {
      const n = noise(x / 1.4 + y * 0.5 * dir, y / 7 + 20);
      return flat(M.thatch, clamp((dir > 0 ? 0.14 : 0.44) + (n - 0.5) * 0.5 + ((y - Y(80)) / z(56)) * 0.12, 0, 1));
    });
    // its edge: light where it faces the sky, dark below
    const rim = inner.map(turn);
    for (let i = 0; i + 1 < rim.length; i++) {
      line(s, ...rim[i], ...rim[i + 1], M.thatch + 4);
      for (const by of [1, 2, 3]) {
        const [ax, ay] = rim[i];
        const [bx, by2] = rim[i + 1];
        const steps = Math.max(1, Math.ceil(Math.abs(bx - ax) + Math.abs(by2 - ay)));
        for (let q = 0; q <= steps; q++) {
          const [px, py] = [Math.round(ax + ((bx - ax) * q) / steps), Math.round(ay + ((by2 - ay) * q) / steps) + by];
          const c = at(s, px, py);
          if (c && c < M.thatch) dot(s, px, py, M.plaster + 3);
        }
      }
    }
  };
  slope(-1);
  slope(1);
  // a knot of straw on the peak
  oval(s, X(21), Y(81), z(4), z(3), (x, y, a, b) => M.thatch + (a + b < -0.3 ? 0 : a + b < 0.5 ? 1 : 3));
  yield;

  /* the attic window */
  places.windows.push(glazed(s, X(18), Y(52), z(6), z(7), { night, iced: season.key === "frost" }));

  /* the big window, its shutters and the sill */
  const shutter = (x) => {
    rect(
      s,
      X(x),
      Y(27),
      z(6),
      z(16),
      (px, py) => M.teal + (px === X(x) ? 0 : (py - Y(27)) % 3 === 2 ? 3 : px > X(x + 4) ? 2 : 1),
    );
    print(s, ["h h", "hhh", " h "], X(x + 1.4), Y(22), { h: night ? M.lamp + 2 : M.teal + 4 });
  };
  shutter(6);
  shutter(30);
  places.windows.push(glazed(s, X(13), Y(26), z(16), z(14), { night, iced: season.key === "frost" }));
  rect(s, X(12), Y(29), z(18), z(2), (x, y) => M.wood + (y === Y(29) ? 1 : 3));
  // curtains, tied back
  for (const [x, dir] of [
    [13, 1],
    [28, -1],
  ])
    for (let j = 0; j < z(9); j++)
      dot(s, X(x) + dir * (j < z(4) ? 1 : 0), Y(26) + j, night ? M.red + 1 : M.red + (dir > 0 ? 1 : 2));
  places.sill = { x: X(11), y: Y(11), w: z(20) };
  rect(s, X(10), Y(11), z(22), z(2), (x, y) => M.wood + (y === Y(11) ? 0 : 2));

  /* the small window on the right */
  rect(s, X(88), Y(25), z(5), z(13), (px, py) => M.teal + (px === X(88) ? 0 : (py - Y(25)) % 3 === 2 ? 3 : 1));
  places.windows.push(glazed(s, X(75), Y(25), z(11), z(12), { night, iced: season.key === "frost" }));
  flowerBox(shop, season);
  places.sill2 = { x: X(73), y: Y(12), w: z(15) };
  rect(s, X(73), Y(12), z(15), z(2), (x, y) => M.wood + (y === Y(12) ? 0 : 2));

  /* the door under its hood */
  const [hx, hw, hh] = [51, 14, 27];
  const arch = (x, y, grow) => {
    const a = (x + 0.5 - X(hx) - z(hw) / 2) / (z(hw) / 2 + grow);
    const b = (Y(hh - 7) - y) / (z(7) + grow);
    return Math.abs(a) <= 1 && (b <= 0 || a * a + b * b <= 1.04);
  };
  rect(s, X(hx) - 3, Y(hh) - 3, z(hw) + 6, z(hh) + 3, (x, y) => {
    if (arch(x, y, 0)) {
      const plank = (x - X(hx)) % 4 === 3;
      return M.teal + (plank ? 4 : (x - X(hx)) % 4 === 0 ? 1 : 2);
    }
    return arch(x, y, 2) ? M.wood + (x < X(hx) ? 1 : 2) : 0;
  });
  oval(s, X(hx + 7), Y(19), z(3), z(3), (x, y, a, b) =>
    Math.hypot(a, b) > 0.72 ? M.wood + 1 : night ? M.lamp + (b < 0 ? 0 : 1) : M.glass + 2,
  );
  places.windows.push({ x: X(hx + 6), y: Y(20), w: z(3), h: z(3), small: true });
  dot(s, X(hx + hw - 3), Y(12), M.yellow + 1);
  dot(s, X(hx + hw - 3), Y(11), M.yellow + 3);
  for (const y of [7, 21]) rect(s, X(hx), Y(y), z(4), 1, M.coal + 2);
  places.door = { x: X(hx), y: Y(0), w: z(hw), h: z(hh), wreath: [X(hx + 7), Y(19)] };
  // posts, and the hood
  for (const x of [46, 68]) {
    rect(s, X(x), Y(31), z(3), z(31), (px) => M.wood + (px === X(x) ? 0 : px === X(x) + 1 ? 1 : 3));
    rect(s, X(x) - 1, Y(3), z(3) + 2, z(3), (px, py) => M.stone + (py === Y(3) ? 0 : 2));
  }
  poly(s, [P(41, 30), P(76, 30), P(71, 41), P(59, 45), P(46, 41)], (x, y) => {
    const row = Math.floor((y - Y(45)) / 4);
    const seam = (y - Y(45)) % 4 === 3 || (x + row * 3) % 6 === 0;
    return seam ? M.wood + 4 : M.wood + ((x + row * 3) % 6 < 3 ? 1 : 2) + (x > X(63) ? 1 : 0);
  });
  rect(s, X(41), Y(31), z(35) + 1, z(2), (x, y) => M.wood + (y === Y(31) ? 0 : 3));
  for (let x = X(49); x < X(68); x++)
    for (let j = 1; j < 3; j++) dot(s, x, Y(29) + j - 1, darker(at(s, x, Y(29) + j - 1), 2));
  // steps
  rect(s, X(48), Y(2), z(20), z(3), (x, y) => M.stone + (y === Y(2) ? 0 : 2) + ((x * 5) % 11 === 0 ? 1 : 0));
  rect(s, X(45), Y(-1), z(26), z(3), (x, y) => M.stone + (y === Y(-1) ? 1 : 3) + ((x * 7) % 13 === 0 ? 1 : 0));
  places.steps = { x: X(45), y: Y(-1), w: z(26) };
  places.lanterns.push(lanternAt(s, X(74), Y(27), night));
  yield;

  /* the lean-to with the firewood */
  rect(s, X(95), Y(20), z(20), z(20), (x, y) => M.hollow + (y < Y(12) ? 3 : 2));
  logs(
    s,
    X(95),
    Y(0),
    z(19),
    z(season.key === "sunflower" ? 9 : time === "winter" ? 13 : 16),
    Math.max(2, z(2.4)),
    rnd,
  );
  rect(s, X(113), Y(20), z(3), z(20), (px) => M.wood + (px === X(113) ? 0 : px === X(113) + 1 ? 1 : 3));
  poly(
    s,
    [P(92, 29), P(119, 20), P(119, 16.5), P(92, 25)],
    (x, y) => M.wood + ((x - X(92)) % 7 === 0 ? 4 : noise(x / 5, y) > 0.6 ? 2 : 1),
  );
  for (let x = X(93); x < X(119); x++) dot(s, x, Math.round(P(0, 29 - ((x - X(92)) / z(27)) * 9)[1]), M.wood);
  places.post = P(116, 20);

  climber(shop, { time, key: season.key, noise });
  if (season.key === "snow") {
    snowRoof(s, [M.thatch], { noise, skirt: z(4) });
    poly(s, [P(41, 30), P(76, 30), P(72, 42), P(59, 46.5), P(45, 42)], (x, y) =>
      y > Y(33) - noise(x / 4, 8) * 3 ? 0 : M.snow + (y > Y(36) - noise(x / 4, 8) * 3 ? 2 : x > X(64) ? 1 : 0),
    );
    icicles(s, X(38), X(100), (x) => Math.round(P(0, eaves((x - X(36)) / z(66)))[1]) + 2, k, 17);
  }

  // two hundred years
  const bent = crook(
    s,
    (y) => (-1.5 * k * (shop.oy - y)) / z(60) + 1.1 * k * Math.sin(((shop.oy - y) / z(90)) * Math.PI),
    (x) => 1.2 * k * Math.sin(((x - shop.ox) / z(110)) * 5 + 0.6),
  );
  const moved = (p) =>
    Array.isArray(p)
      ? bent.to(...p)
      : p && Object.assign(p, Object.fromEntries(["x", "y"].map((q, i) => [q, bent.to(p.x, p.y)[i]])));
  for (const [name, p] of Object.entries(places)) {
    if (Array.isArray(p) && typeof p[0] === "object") places[name] = p.map(moved);
    else places[name] = moved(p);
  }
  if (places.door) places.door.wreath = bent.to(...places.door.wreath);
  if (white)
    snowOn(bent.sheet, z(season.key === "snow" ? 3 : 1), {
      up: season.key === "snow" ? 2 : 0,
      // the pot is warm: nothing stays on it
      where: (x, y) => y < shop.oy - 2 && (y > Y(93) || (x > X(cx + 5) && season.key !== "snow")),
    });
  outline(bent.sheet, true);
  return { ...shop, sheet: bent.sheet, places };
}

/** What is in the box under the small window, from left to right. */
const FLOWERS = {
  blossom: [M.violet, M.yellow, M.pink],
  sunflower: [M.red, M.red, M.pink],
  harvest: [M.violet, M.pink, M.violet],
  rain: [M.yellow, M.cloth, M.yellow],
  wheat: [M.red, M.orange, M.red],
  mist: [M.pink, M.violet, M.pink],
};
function flowerBox({ s, z, X, Y, k }, { key }) {
  const rnd = seeded(18);
  const [x0, w] = [X(74), z(13)];
  if (FLOWERS[key])
    for (let i = 0; i < 16 * k; i++) {
      const [x, y] = [x0 + rnd() * w, Y(14 + rnd() * 5)];
      const m = i % 3 ? M.green + 1 + (i % 2) : FLOWERS[key][Math.floor(((x - x0) / w) * 3)];
      dot(s, x, y, m + (i % 3 ? 0 : 1));
      dot(s, x + 1, y, m + (i % 3 ? 1 : 0));
    }
  else
    for (let i = 1; i < w; i += 3)
      for (let j = 0; j < 4; j++) rect(s, x0 + i - (j >> 1), Y(18) + j, 1 + (j >> 1) * 2, 1, M.fir + (j ? 2 : 1));
  rect(s, x0, Y(14), w, z(3), (x, y) => M.wood + (y === Y(14) ? 0 : 2));
}

/** A row of icicles under an edge. */
export function icicles(s, x0, x1, yAt, k, seed) {
  const rnd = seeded(seed);
  for (let x = x0; x < x1; x += 2 + Math.floor(rnd() * 4)) {
    const long = Math.round((1 + rnd() * 4) * k);
    for (let j = 0; j < long; j++) dot(s, x, yAt(x) + j, M.snow + (j > long * 0.6 ? 2 : 0));
  }
}

/** What climbs up the wall between the gable and the door. */
function climber({ s, z, X, Y, k }, { time, key, noise }) {
  const rnd = seeded(8);
  const winter = time === "winter";
  const stem = curve(
    [
      [42, 0],
      [43, 12],
      [40, 22],
      [43, 32],
      [48, 38],
      [55, 44],
      [64, 43],
      [72, 38],
    ],
    6,
  );
  for (let i = 0; i + 1 < stem.length; i++)
    line(s, X(stem[i][0]), Y(stem[i][1]), X(stem[i + 1][0]), Y(stem[i + 1][1]), M.bark + 3);
  if (winter) return;
  const m = { harvest: M.red, mist: M.orange }[key] || M.green;
  for (const [sx, sy] of stem)
    for (let n = 0; n < 5; n++) {
      if (sy < 3) continue;
      const x = X(sx) + Math.round((rnd() - 0.5) * 7 * k);
      const y = Y(sy) + Math.round((rnd() - 0.5) * 6 * k);
      const c = m + 1 + Math.floor(clamp(noise(x / 3, y / 3) * 2 + (x > X(sx) ? 1 : 0), 0, 3));
      dot(s, x, y, c);
      dot(s, x + 1, y, c);
      dot(s, x, y + 1, darker(c));
      if (key === "mist" && n > 2) break;
    }
  if (key === "sunflower" || key === "blossom" || key === "wheat")
    for (const [sx, sy] of stem.filter((_, i) => i % 4 === 2 && i > 4)) {
      const m2 = key === "blossom" ? M.violet : M.red;
      ball(s, X(sx) + Math.round((rnd() - 0.5) * z(4)), Y(sy) + Math.round((rnd() - 0.5) * z(4)), 1, m2);
    }
}
