/* ====================================================================
   FARM TREE — the big old apple tree in front of the farmhouse
   --------------------------------------------------------------------
   Framework-free. The tree is the calendar of the farm: blossoms, leaves,
   apples, bare branches under snow or hoarfrost. The trunk stands still; the
   crown is made of a dozen clumps of leaves, each a picture of its own, so
   that a light wind can go through it.

   A clump is made leaf by leaf, the dark ones first and those in the light
   last. Of every clump there are two pictures, one a little larger and dark:
   if all of these are drawn first, the line runs around the crown as a whole
   and not around every clump.

   Measures are art pixels at k = 1, counted from where the trunk leaves the
   ground: x to the right, y up.
   ==================================================================== */

import { clamp, seeded, valueNoise } from "../scene/pixelTools.js";
import {
  LINE,
  M,
  at,
  ball,
  curve,
  darker,
  dot,
  flat,
  limb,
  line,
  outline,
  oval,
  print,
  sheet,
  snowOn,
} from "./farmBrush.js";
import { workshop } from "./farmHouse.js";

/** The middle of the crown, and its clumps around it: x, y (down), radius. The upper ones stand behind. */
const MIDDLE = [2, 92];
const CLUMPS = [
  [2, -35, 18],
  [-17, -28, 16],
  [23, -28, 16],
  [-33, -14, 16],
  [-2, -17, 20],
  [38, -13, 15],
  [18, -9, 19],
  [-44, 4, 13],
  [-18, 0, 18],
  [47, 6, 12],
  [32, 8, 16],
  [5, 8, 19],
  [-32, 16, 14],
  [-11, 21, 14],
  [18, 22, 14],
  [38, 22, 10],
];
/** So few are left when it gets cold. */
const LAST = [1, 3, 5, 7, 8, 11, 12, 15];

/** Little bunches of leaves: a = in the light, b = as it is, c = in the shade. */
const LEAVES = [
  [" ab ", "abbc", " bc "],
  ["ab ", "abc", " bc"],
  [" ab", "abc", "bc "],
  ["aab ", " bbc"],
  [" a ", "abc", " c "],
];

/**
 * One clump.
 * @param {number} r
 * @param {object} how
 * @param {number} how.shade How far in the shade of the whole crown it is (−1 … 1).
 * @param {(light: number) => number} how.leaf The material of a bunch of leaves, `light` = −1 … 1.
 * @param {number} [how.loose] How much of it has fallen already.
 */
function clump(r, { rnd, shade, leaf, loose = 0 }) {
  const mid = Math.ceil(r) + 6;
  const s = sheet(mid * 2 + 1, mid * 2 + 1);
  const all = [];
  const noise = valueNoise(rnd, 16);
  for (let gy = -r - 1; gy <= r + 1; gy += 2.3)
    for (let gx = -r - 1; gx <= r + 1; gx += 3) {
      const x = gx + (rnd() - 0.5) * 2.4;
      const y = gy + (rnd() - 0.5) * 2;
      const a = Math.atan2(y, x);
      const rim = r * (0.94 + (noise(Math.cos(a) * 2.2 + 4, Math.sin(a) * 2.2 + 4) - 0.5) * 0.34);
      const d = Math.hypot(x, y) / rim;
      if (d > 1 || rnd() < loose) continue;
      // a ball, but a lumpy one
      const lump = (noise(x / 4.6 + 6, y / 3.8 + 6) - 0.5) * 0.5;
      all.push([x, y, (-x / r) * 0.52 + (-y / r) * 0.84 + Math.sqrt(1 - d * d) * 0.24 - shade * 0.34 + lump]);
    }
  all.sort((p, q) => p[2] - q[2]);
  if (!loose) oval(s, mid, mid, r * 0.8, r * 0.76, (x, y, dx, dy) => leaf(-1) + (dx + dy > -0.4 ? 4 : 3));
  for (const [x, y, light] of all) {
    const m = leaf(light);
    const i = clamp(Math.round(2.15 - light * 2.5), 0, 4);
    print(s, LEAVES[Math.floor(rnd() * LEAVES.length)], mid + x - 1.5, mid + y - 1, {
      a: m + Math.max(0, i - 1),
      b: m + i,
      c: m + Math.min(4, i + 1),
    });
  }
  return { s, mid };
}
/** Single blossoms on top, wide open: what makes pink clouds a tree in spring. */
function blossoms(s, mid, r, rnd) {
  for (let n = 0; n < r * 0.9; n++) {
    const a = rnd() * 6.3;
    const d = Math.sqrt(rnd()) * r * 0.86;
    const [x, y] = [Math.round(mid + Math.cos(a) * d), Math.round(mid + Math.sin(a) * d)];
    if (!at(s, x, y)) continue;
    const light = Math.cos(a) * -0.5 + Math.sin(a) * -0.7 > -0.1 ? 0 : 1;
    print(s, [" p ", "pyp", " p "], x - 1, y - 1, { p: M.leaf + light, y: M.yellow + 1 + light });
    dot(s, x + 1, y + 1, M.leaf + 3);
  }
}

/** The same shape a pixel larger all around, in the darkest tone: what the line of the crown is made of. */
function backOf(s) {
  const back = outline({ w: s.w, h: s.h, px: s.px.slice() });
  for (let i = 0; i < back.px.length; i++) if (back.px[i]) back.px[i] += LINE - ((back.px[i] - 1) % 6);
  return back;
}

/** Where the branches end and the twigs begin: from where, which way, how long. */
const TIPS = [
  [9, 118, -1.4, 15],
  [3, 98, -2.1, 17],
  [-22, 104, -1.9, 15],
  [-42, 85, -2.7, 14],
  [-28, 77, -2.2, 17],
  [-16, 84, -2.4, 15],
  [29, 106, -1.1, 14],
  [47, 82, -0.4, 15],
  [33, 77, -0.9, 17],
  [20, 86, -1.2, 15],
  [46, 61, 0.05, 8],
  [-36, 81, 2.75, 10],
  [6, 76, -1, 15],
  [-8, 70, -1.7, 14],
];
/** Twigs, as fine as lace. Snow lies on them, or they are white with hoarfrost all over. */
function twigs({ s, k, P }, key, rnd) {
  const frost = key === "frost";
  const all = [];
  for (const [x, y, angle, long] of TIPS)
    grow(P(x, y), angle, long * k, 1, key === "mist" ? 2 : 3, rnd, (path, deep) => all.push([path, deep]));
  for (const [path, deep] of all)
    for (let i = 0; i + 1 < path.length; i++) {
      const [ax, ay] = path[i];
      const [bx, by] = path[i + 1];
      if (deep > 1) line(s, ax + 1, ay, bx + 1, by, M.bark + 4);
      line(s, ax, ay, bx, by, frost && deep < 2 ? M.leaf + 3 : M.bark + (deep > 1 ? 2 : 3));
      // what lies on it, on whatever isn't too steep
      const flat = Math.abs(bx - ax) > Math.abs(by - ay) * (frost ? 0.1 : 0.7);
      if (frost || (key === "snow" && flat))
        line(s, ax, ay - 1, bx, by - 1, frost ? M.leaf + (deep < 1 ? 0 : 1) : M.snow);
    }
}

/** Somebody has been busy overnight, in the corner between trunk and branch: every thread carries drops of dew. */
function cobweb({ s, k, P }) {
  const [x0, y0] = P(9, 50);
  const spokes = 5;
  const knot = (i, f) => {
    const a = (i / (spokes - 1)) * 1.42 + 0.02;
    return [x0 + Math.cos(a) * f * 21 * k, y0 + Math.sin(a) * f * 21 * k];
  };
  for (let i = 0; i < spokes; i++) line(s, x0, y0, ...knot(i, 1.08), M.cloth + 2);
  for (const f of [0.36, 0.64, 0.94])
    for (let i = 0; i + 1 < spokes; i++) {
      const slack = knot(i + 0.5, f * 0.84);
      line(s, ...knot(i, f), ...slack, M.cloth + 1);
      line(s, ...slack, ...knot(i + 1, f), M.cloth + 1);
      dot(s, ...knot(i, f), M.cloth);
    }
}

/** Branches that fork until they are twigs. `each(path)` hears of every one of them. */
function grow(from, angle, long, r, deep, rnd, each) {
  const [x, y] = from;
  const bend = (rnd() - 0.5) * 0.7;
  const mid = [x + Math.cos(angle + bend) * long * 0.5, y + Math.sin(angle + bend) * long * 0.5];
  const end = [mid[0] + Math.cos(angle - bend * 0.6) * long * 0.5, mid[1] + Math.sin(angle - bend * 0.6) * long * 0.5];
  each(
    [
      [x, y, r],
      [...mid, r * 0.8],
      [...end, r * 0.6],
    ],
    deep,
  );
  if (deep <= 0) return;
  const n = 2 + (rnd() < 0.55 ? 1 : 0);
  for (let i = 0; i < n; i++) {
    const turn = (i / (n - 1) - 0.5) * (1.25 + rnd() * 0.4) + (rnd() - 0.5) * 0.3;
    grow(i === 1 && rnd() < 0.5 ? mid : end, angle + turn, long * (0.64 + rnd() * 0.18), r * 0.62, deep - 1, rnd, each);
  }
}

/**
 * @param {object} scene From farmPainter.js.
 * @returns {Generator<void, object>} `{sheet, ox, oy, places, clumps}`: the trunk (see farmhouse() for its measures), and
 *   the clumps of the crown as sheets: `{front, back, mid, x, y, r}`, x/y = their middle on the trunk's sheet.
 */
export function* appleTree({ k, season, night, wide }) {
  const { key, time } = season;
  const shop = workshop(k, { left: 64, right: 68, up: 166, down: 9 });
  const { s, z, P, X, Y } = shop;
  const rnd = seeded(51);
  const noise = valueNoise(seeded(52), 64);
  const winter = time === "winter";
  const bare = winter || key === "mist";
  const bark = (x, y, side, along) => {
    const groove = noise(x / 1.5 + side * 2, along / 10 + y / 40);
    return flat(M.bark, clamp(0.34 + side * 0.4 + (groove - 0.5) * 0.62, 0, 1));
  };
  const branch = (points, steps = 6) =>
    limb(
      s,
      curve(
        points.map(([x, y, r]) => [...P(x, y), r * k]),
        steps,
      ),
      bark,
    );

  // what carries the crown
  branch([
    [2, 50, 5.6],
    [6, 76, 4],
    [3, 98, 2.6],
    [9, 118, 1.3],
  ]);
  branch([
    [-1, 46, 5],
    [-13, 64, 3.8],
    [-28, 77, 2.5],
    [-42, 85, 1.3],
  ]);
  branch([
    [4, 48, 4.8],
    [17, 66, 3.4],
    [33, 77, 2.3],
    [47, 82, 1.3],
  ]);
  branch([
    [-10, 60, 2.6],
    [-16, 84, 2],
    [-22, 104, 1.1],
  ]);
  branch([
    [12, 62, 2.6],
    [20, 86, 2],
    [29, 106, 1.1],
  ]);
  // the one that carries the swing
  branch([
    [5, 42, 4],
    [14, 53, 3.2],
    [25, 57, 2.5],
    [38, 58, 1.5],
    [46, 61, 1],
  ]);
  // roots, and the trunk itself
  branch([
    [-3, 4, 6],
    [-13, -1, 3.4],
    [-22, -4, 1.5],
  ]);
  branch([
    [4, 4, 6],
    [14, 0, 3.4],
    [23, -3, 1.4],
  ]);
  branch([
    [0, 3, 5],
    [4, -4, 3],
    [10, -7, 1.2],
  ]);
  branch(
    [
      [0, -1, 10.5],
      [-1.5, 9, 8.4],
      [-3, 24, 7.5],
      [-0.5, 40, 7.2],
      [1, 54, 6.4],
    ],
    8,
  );
  yield;

  // a hole where a branch once was; somebody lives in it
  const hole = [X(-3), Y(31)];
  oval(s, hole[0], hole[1], z(4), z(5), M.bark + 1);
  oval(s, hole[0], hole[1], z(2.7), z(3.7), (x, y, a, b) => M.hollow + (b < -0.2 || a < -0.4 ? 5 : 3));
  // moss on the side without sun, and where the ground is wet
  if (!winter)
    for (let i = 0; i < 46 * k; i++) {
      const y = Y(rnd() ** 2 * 26 - 2);
      const x = X(6 - rnd() * 4);
      const c = at(s, x, y);
      if (c >= M.bark && c < M.bark + 5) dot(s, x, y, M.green + 2 + Math.floor(rnd() * 2));
    }
  if (key === "snow") snowOn(s, z(3));
  if (key === "frost") snowOn(s, 1, { m: M.leaf });
  outline(s, true);
  if (bare) twigs(shop, key, rnd);
  if (key === "mist") cobweb(shop);
  const places = {
    trunk: { x: X(0), y: Y(0), w: z(17), h: z(44) },
    hole,
    // in two seasons there is something else right beside the trunk, and on a phone there is hardly any room
    swing: [X(!wide ? 17 : key === "harvest" || key === "mist" ? 31 : 23), Y(55)],
    branch: [X(-34), Y(76)],
    ladder: [X(11), Y(-2)],
    perches: [
      [X(40), Y(61)],
      [X(-44), Y(88)],
    ],
    crown: { x: X(MIDDLE[0]), y: Y(MIDDLE[1]), rx: z(54), ry: z(44) },
  };
  yield;

  /* the crown */
  const clumps = [];
  if (!winter) {
    const flowers = key === "blossom";
    const few = key === "mist";
    for (const [i, [cx, cy, r]] of CLUMPS.entries()) {
      if (few && !LAST.includes(i)) continue;
      const shade = clamp((cx * 0.5 + cy * 0.78) / 40, -1, 1);
      const leaf = (light) => {
        if (flowers) return light < 0.1 && rnd() < 0.2 ? M.bloom : M.leaf;
        if (few) return rnd() < 0.24 ? M.bloom : M.leaf;
        return M.leaf;
      };
      const size = r * k * (few ? 0.74 : 1);
      const { s: front, mid } = clump(size, { rnd, shade, leaf, loose: few ? 0.42 : 0 });
      if (flowers) blossoms(front, mid, size, rnd);
      const own = seeded(200 + i);
      // apples hang where the light still gets to them
      if (key === "harvest" || key === "wheat")
        for (let n = 0; n < (key === "harvest" ? 3 : 2); n++) {
          const a = own() * 6.28;
          const [ax, ay] = [
            Math.round(mid + Math.cos(a) * size * 0.6),
            Math.round(mid + Math.sin(a) * size * 0.52 + 1),
          ];
          const big = key === "harvest" ? z(2.4) : 1;
          const m = key === "harvest" ? M.bloom : M.yellow;
          oval(front, ax, ay, big + 0.8, big + 0.8, (x, y) => darker(at(front, x, y), 3));
          ball(front, ax, ay, big, m, 0.02);
          dot(front, ax - 1, ay - 1, m);
          dot(front, ax, ay - big - 1, M.bark + 4);
        }
      clumps.push({
        front,
        back: backOf(front),
        mid,
        x: X(MIDDLE[0] + cx * (few ? 0.96 : 1)),
        y: Y(MIDDLE[1] - cy),
        r: size,
        lower: clamp(cy / 40, -1, 1),
      });
      if (i % 3 === 2) yield;
    }
  }
  return { ...shop, sheet: s, places, clumps, night };
}
