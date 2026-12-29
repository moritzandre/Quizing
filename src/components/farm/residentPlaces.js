/* ====================================================================
   RESIDENT PLACES — where in the valley somebody may be
   --------------------------------------------------------------------
   Framework-free. farmPainter.js tells what stands where, and which pixel is
   meadow, path or water. From that this file works out where there is room
   for feet, how to get from one place to another without walking through a
   deck chair, who is hidden by what, and where a cat may lie. So it is right
   for every window and every season, and nothing here has to be changed when
   something is put somewhere else.

   All places are on the near layer, `valley.margin` further to the right than
   on the screen, and y is always where somebody's feet are.
   ==================================================================== */

import { clamp } from "../scene/pixelTools.js";
import { M } from "./farmBrush.js";

/**
 * The free stretches between x0 and x1.
 * @param {number} x0
 * @param {number} x1
 * @param {Array<[number, number]>} taken From where to where there is something in the way.
 * @param {number} least Shorter ones don't count.
 * @returns {Array<[number, number]>} the longest first
 */
export function openStretches(x0, x1, taken, least) {
  const open = [];
  let from = x0;
  for (const [l, r] of [...taken, [x1, x1]].sort((a, b) => a[0] - b[0])) {
    const to = Math.min(l, x1);
    if (to - from >= least) open.push([Math.round(from), Math.round(to)]);
    from = Math.max(from, r);
  }
  return open.sort((a, b) => b[1] - b[0] - (a[1] - a[0]));
}

/* ---- room for feet ---- */

const isOf = (c, m) => c >= m && c < m + 6;
/** What one can walk on: meadow, path, and the prints somebody has left in the snow. */
const isGround = (c) => isOf(c, M.grass) || isOf(c, M.path) || isOf(c, M.snow);
const isWater = (c) => isOf(c, M.water);
/** What grows on the meadow hides nobody: one sees through it. */
const isThin = (c) => isGround(c) || isOf(c, M.leaf) || isOf(c, M.bloom) || isOf(c, M.green) || isOf(c, M.straw);

/** Does that pixel hide somebody who grazes behind the houses? Whatever is higher up than the meadow is a wall or a roof. */
export const isWall = ({ floor, w, meadowTop }, x, y) => {
  const c = floor.px[y * w + x];
  return !!c && (y < meadowTop[x] - 4 || !isThin(c));
};

/** Petals, daisies and pebbles are nothing to walk around: gaps of so many pixels don't count. */
const SPECK = 3;

/** For every pixel of a row for which `ok` is true: how far it is to the next one for which it isn't, up to 255. */
export function measureRow(ok, w, out = new Uint8Array(w), at = 0) {
  let from = 0;
  let x = 0;
  while (x <= w) {
    if (x < w && ok(x)) {
      x++;
      continue;
    }
    let end = x;
    while (end < w && !ok(end)) end++;
    const speck = x > 0 && end < w && end - x <= SPECK;
    if (!speck) {
      for (let i = from; i < x; i++) out[at + i] = Math.min(255, i - from + 1, x - i);
      from = end;
    }
    x = Math.max(end, x + 1);
  }
  return out;
}

/** How much ground something needs from front to back that is as wide as `wide`. */
const depthOf = (wide) => clamp(Math.round(wide * 0.14), 2, 6);

/** What comes down at harvest time: two crates, and by night a lantern between them. */
const cratesOf = ({ crates, crateLantern }) => (crateLantern ? [...crates, crateLantern] : crates);

/** `room` and `pond` say for every pixel from row y0 on how much ground or water there is to both sides of it. */
function* measureGround(v) {
  const { floor, w, H, meadowTop, things, front, fence, washing } = v;
  const y0 = Math.floor(Math.min(...meadowTop)) + 2;
  const rows = H - y0;
  const [room, pond] = [new Uint8Array(w * rows), new Uint8Array(w * rows)];

  // the yard ends at the fence of the pasture, at the pond (there are reeds behind it) and at the washing on its line
  const since = new Int16Array(w).fill(y0);
  const shutUntil = (from, to, y) => {
    for (let x = Math.max(0, Math.round(from)); x <= Math.min(w - 1, to); x++) since[x] = Math.max(since[x], y);
  };
  if (fence) shutUntil(fence.x - 4, fence.x + fence.w + 4, fence.y + 3);
  shutUntil(v.pond.x - v.pond.rx - 4, v.pond.x + v.pond.rx + 4, v.pond.y);
  if (washing) shutUntil(washing.from[0] - 2, washing.to[0] + 4, v.yard + 7);

  // the plants in the beds and the white fence are drawn last: one can stand behind them, but not in front
  const until = new Int16Array(w).fill(H);
  for (const p of front) {
    const wide = (p.picture || p.sway[0]).width * (p.sway ? 0.5 : 0.9);
    for (let x = Math.max(0, Math.round(p.x - wide / 2)); x <= Math.min(w - 1, p.x + wide / 2); x++)
      until[x] = Math.min(until[x], p.y - 1);
  }
  const taken = new Uint8Array(w * rows);
  const take = (x, y, wide) => {
    const [l, r] = [Math.max(0, Math.round(x - wide * 0.44)), Math.min(w, Math.round(x + wide * 0.44))];
    for (let row = Math.max(y0, y - depthOf(wide)); row < Math.min(H, y + 2); row++)
      taken.fill(1, (row - y0) * w + l, (row - y0) * w + r);
  };
  for (const t of things) if (!t.spot && !t.front) take(t.x, t.y, t.wide);
  // the hay wagon and the crates of the harvest, also as long as they aren't there: nobody wants to be in their way
  take(v.parking.x, v.parking.y, v.parking.w);
  for (const { x, y, picture } of cratesOf(v)) take(x, y, picture.width);
  for (let y = y0; y < H; y++) {
    const at = (y - y0) * w;
    const free = (x) => y >= since[x] && y <= until[x] && !taken[at + x];
    measureRow((x) => free(x) && isGround(floor.px[y * w + x]), w, room, at);
    measureRow((x) => free(x) && isWater(floor.px[y * w + x]), w, pond, at);
    if (y % 16 === 0) yield;
  }
  return { y0, rows, room, pond };
}

/* ---- ways ---- */

/** The net in which ways are looked for: so many pixels are one of its cells. */
const [CW, CH] = [4, 3];
/** Uphill and downhill is further than it looks. */
export const STEEP = 2;

/**
 * Looks for the way from one place to another, around everything that stands there.
 * @returns {(x0: number, y0: number, x1: number, y1: number, half: number) => Array<[number, number]> | null}
 */
function pathfinder({ y0, rows, room }, w) {
  const [nx, ny] = [Math.floor(w / CW), Math.floor(rows / CH)];
  const far = new Float32Array(nx * ny); // how far it is from each cell to where we want to go
  const open = new Uint8Array(nx * ny);
  const wide = (x, y) =>
    x < 0 || x >= w || y < y0 || y >= y0 + rows ? 0 : room[(Math.round(y) - y0) * w + Math.round(x)];
  const cell = (x, y) => clamp(Math.floor((y - y0) / CH), 0, ny - 1) * nx + clamp(Math.floor(x / CW), 0, nx - 1);
  const place = (c) => [(c % nx) * CW + CW / 2, y0 + Math.floor(c / nx) * CH + 1];
  const [side, down, slope] = [CW, CH * STEEP, Math.hypot(CW, CH * STEEP)];

  const nearer = (c, n, d) => {
    if (!open[n] || far[n] + d >= far[c]) return false;
    far[c] = far[n] + d;
    return true;
  };
  /** One look at every cell, in reading order or against it: is there a shorter way through a neighbour? */
  const sweep = (by) => {
    let better = false;
    for (let i = 0; i < nx * ny; i++) {
      const c = by > 0 ? i : nx * ny - 1 - i;
      if (!open[c]) continue;
      const [x, y] = [c % nx, Math.floor(c / nx)];
      const before = by > 0 ? y > 0 : y < ny - 1;
      if ((by > 0 ? x > 0 : x < nx - 1) && nearer(c, c - by, side)) better = true;
      if (before && nearer(c, c - by * nx, down)) better = true;
      if (before && x > 0 && nearer(c, c - by * nx - 1, slope)) better = true;
      if (before && x < nx - 1 && nearer(c, c - by * nx + 1, slope)) better = true;
    }
    return better;
  };
  /** Can one walk straight on from here to there? */
  const straight = (ax, ay, bx, by, half) => {
    const n = Math.ceil(Math.max(Math.abs(bx - ax) / 2, Math.abs(by - ay)));
    for (let i = 1; i < n; i++) if (wide(ax + ((bx - ax) * i) / n, ay + ((by - ay) * i) / n) < half) return false;
    return true;
  };

  return (x0, y, x1, to, half) => {
    if (straight(x0, y, x1, to, half)) return [[x1, to]];
    for (let c = 0; c < nx * ny; c++) {
      const [x, top] = place(c);
      open[c] = Math.min(wide(x, top - 1), wide(x, top), wide(x, top + 1)) >= half ? 1 : 0;
      far[c] = Infinity;
    }
    const [start, goal] = [cell(x0, y), cell(x1, to)];
    open[start] = open[goal] = 1;
    far[goal] = 0;
    let turns = 24;
    while (turns-- && sweep(1) | sweep(-1));
    if (far[start] === Infinity) return null;

    const cells = [[x0, y]];
    for (let c = start, i = 0; c !== goal && i < 400; i++) {
      let next = c;
      const [cx, cy] = [c % nx, Math.floor(c / nx)];
      for (let j = Math.max(0, cy - 1); j <= Math.min(ny - 1, cy + 1); j++)
        for (let k = Math.max(0, cx - 1); k <= Math.min(nx - 1, cx + 1); k++)
          if (open[j * nx + k] && far[j * nx + k] < far[next]) next = j * nx + k;
      if (next === c) return null;
      c = next;
      if (c !== goal) cells.push(place(c));
    }
    cells.push([x1, to]);
    // (whoever begins or ends right beside something could step over it)
    if (!straight(...cells[0], ...cells[1], 1) || !straight(...cells.at(-2), ...cells.at(-1), 1)) return null;
    // and now as straight as possible
    const way = [];
    for (let i = 0; i < cells.length - 1; ) {
      let n = cells.length - 1;
      while (n > i + 1 && !straight(...cells[i], ...cells[n], half)) n--;
      way.push(cells[n]);
      i = n;
    }
    return way;
  };
}

/* ---- who is behind what ---- */

/** The hay wagon with its tractor and a crew of the usual size: so long is it. */
const USUAL = { length: 184 };
/**
 * What the hay wagon hides from us, or will hide when it is there: `{y, left, top, wide, high}`. (Where it is wider than
 * the yard, its rear end stands outside, see farmWagon.js.)
 */
const wagonOf = ({ parking: { x, y, high }, margin, W }, long) => {
  return { y, left: Math.round(Math.min(x - long / 2, margin + W - long - 4)), top: y - high, wide: long, high };
};

/** The same for a crate of the harvest, with what is piled up in it. */
const crateOf = ({ x, y, picture: { width, height }, heap = [] }) => {
  const high = Math.max(height, ...heap.map(({ up, fruit }) => up + (fruit.height >> 1)));
  const half = Math.max(width / 2, ...heap.map(({ dx, fruit }) => Math.abs(dx) + (fruit.width >> 1) - 2));
  return { y, left: x - half, top: y - high, wide: half * 2, high };
};

/**
 * Everything somebody can walk behind, from back to front: `{y, left, top, wide, high, picture}`. The hay wagon and the
 * crates have no picture here: they are drawn by somebody else.
 */
function screensOf(v, wagon, parked, isHarvest) {
  const list = v.things.filter((t) => !t.spot && !t.front);
  if (parked) list.push(wagon);
  if (isHarvest) list.push(...cratesOf(v).map(crateOf));
  return list.sort((a, b) => a.y - b.y);
}

/** From which row on the plants of the beds hide what is behind them, for every column. */
function hedgeOf({ w, H, front }) {
  const top = new Int16Array(w).fill(H + 99);
  for (const p of front) {
    const wide = (p.picture || p.sway[0]).width * (p.sway ? 0.6 : 0.8);
    for (let x = Math.max(0, Math.round(p.x - wide / 2)); x <= Math.min(w - 1, p.x + wide / 2); x++)
      top[x] = Math.min(top[x], p.top + 2);
  }
  return top;
}

/* ---- places above the ground ---- */

/** What one can lie on, of all the things that stand around: how much of its width is flat. */
const TOPS = { bale: 0.8, bench: 0.9, well: 0.4, deckchair: 0.3, glasshouse: 0.5 };

/**
 * Edges somebody can sit on or walk along.
 * @returns {object[]} `{on, x, to, at}`: what it is, from where to where, and `at(x)` = where the feet are; `under` =
 *   the thing it belongs to, if that stands in the yard; `under.y` is where
 */
function perchesOf(v) {
  const { house, barn, tree, fence, gate, pickets, scarecrow, floor, railing, w, k, white } = v;
  const list = [];
  const edge = (on, x, to, y, more) => {
    const at = typeof y === "function" ? y : () => Math.round(y);
    if (to - x >= 0) list.push({ on, x: Math.round(x), to: Math.round(to), at, ...more });
  };
  /** How high a roof really is, with its crooked boards and with snow on it: the first painted row around there. */
  const reach = Math.round(9 * k);
  const topOf = (x, y) => {
    let row = Math.round(y) - reach;
    while (row < y + reach && !floor.px[row * w + x]) row++;
    return row;
  };
  // whoever sits up there covers the edge with their feet, and in the snow they sink in a little
  const deep = white ? 2 : 1;

  // the ridge of the farmhouse is a bit crooked, there are chimneys in the way, and one end of it is in the tree
  const ridge = house.roof;
  const [from, to] = [Math.round(ridge[0][0]), Math.round(ridge.at(-1)[0] + 4 * k)];
  const heightOf = (x) => {
    const i = clamp(ridge.findIndex(([rx]) => rx > x) - 1, 0, ridge.length - 2);
    const [[ax, ay], [bx, by]] = [ridge[i], ridge[i + 1]];
    return ay + ((by - ay) * clamp(x - ax, 0, bx - ax)) / (bx - ax);
  };
  const { x: cx, y: cy, rx: crx, ry: cry } = tree.crown;
  const leaves = cx + crx * Math.sqrt(Math.max(0, 1 - ((ridge[0][1] - 8 * k - cy) / cry) ** 2)) + 16 * k;
  const shut = [[from - 1, leaves]];
  const tops = new Int16Array(w);
  for (let x = from; x <= to; x++) {
    tops[x] = topOf(x, heightOf(x));
    if (Math.abs(tops[x] - heightOf(x)) > 5 * k) shut.push([x - 3, x + 4]);
  }
  const [free] = openStretches(from, to, shut, 12 * k);
  if (free) edge("roof", ...free, (x) => tops[clamp(Math.round(x), from, to)] + deep);
  for (const [i, [x, y]] of barn.perches.entries()) {
    // (the third one is the very tip of the roof: a bit further up there is more room)
    const col = Math.round(i === 2 ? x + 6 * k : x);
    edge("barn", col, col, topOf(col, y) + deep);
  }
  for (const [x, y] of tree.perches) edge("tree", x, x, y);
  edge("sill", house.sill.x, house.sill.x + house.sill.w, house.sill.y - 1);
  edge("sill2", house.sill2.x, house.sill2.x + house.sill2.w, house.sill2.y - 1);
  if (fence) {
    // and the rail of a fence follows the ground
    const top = new Int16Array(w);
    for (let x = 0; x < w; x++) {
      let y = fence.y - fence.high - 6;
      while (y < fence.y && !isOf(railing.px[y * w + x], M.plank)) y++;
      top[x] = y;
    }
    const rail = (x) => {
      const col = clamp(Math.round(x), 2, w - 3);
      // (a post is higher than the rail)
      return Math.max(top[col - 2], top[col], top[col + 2]);
    };
    // here and there something is in front of it, or a piece of it hangs down
    const isEven = (x) => rail(x) < fence.y - 3 && Math.abs(rail(x) - rail(x - 1)) < 2;
    const shut = [[gate[0] - 12, gate[0] + 12]];
    for (let x = fence.x; x < fence.x + fence.w; x++) if (!isEven(x)) shut.push([x, x + 1]);
    for (const [from, to] of openStretches(fence.x + 6, fence.x + fence.w - 6, shut, 14))
      edge("fence", from, to - 1, rail);
  }
  if (pickets) {
    const [[from, head], [to]] = [pickets[0], pickets.at(-1)];
    edge("pickets", from, to, head, { under: { y: head + Math.round(12 * k) } });
  }
  if (scarecrow) for (const [i, [x, y]] of scarecrow.perches.entries()) edge(i < 2 ? "arm" : "hat", x, x, y);
  for (const t of v.things) {
    if (!TOPS[t.name] || t.spot || t.front) continue;
    const half = (t.wide * TOPS[t.name]) / 2;
    edge(t.name, t.x - half, t.x + half, t.y - t.high + (t.name === "bench" ? 1 : 3), { under: t });
  }
  return list;
}

/* ---- the meadows ---- */

/** Whatever comes up that far hides whoever stands behind it: they are a little higher (see `Afar` in animals.js). */
const WAIST = 7;
/** Somebody small and far away needs so much of a meadow. */
const ONE = 17;

/**
 * What the houses and the tree leave open of the meadow: the `pieces` of it, from left to right, and `hides(from, to)`: is
 * there nothing but wall? (Under the eaves one can still see somebody's legs, and a trunk is too narrow for a cow.)
 */
function openMeadow(v) {
  const { w, pasture, k } = v;
  const [top, bottom] = [Math.round(pasture.y - 17 * k), Math.round(pasture.y) + 2];
  const shut = [];
  const built = new Uint8Array(w);
  for (let x = 0; x < w; x++) {
    for (let y = top; y < bottom; y++) if (isWall(v, x, y)) built[x]++;
    if (built[x] > 4) shut.push([x, x + 1]); // a pebble is not a wall yet
  }
  const pieces = openStretches(0, w, shut, 10).sort((a, b) => a[0] - b[0]);
  return { pieces, hides: (from, to) => built.subarray(from, to + 1).every((n) => n > bottom - top - 2) };
}

/**
 * Where the herd can be: `{pasture, grove}`, and of each `x0`, `x1`: from where to where, `y0`, `y1`: between which rows
 * (y0 is further away), `seen`: the pieces of it that nothing hides, for how many of them there is `room`, and `ends`:
 * behind those there is a wall, or the edge of the picture, and nobody can be seen any more.
 *
 * The pasture lies behind the fence. During a quiz the hay wagon stands in front of that; so some of them are on the other
 * side of the farmhouse, under the tree. On a phone there is only a part of the yard.
 */
function meadowsOf(v, open, screens, hedge) {
  const { pasture, tree, meadowTop, margin, W, k, wide } = v;
  const { y, deep } = pasture;
  const whole = [pasture.x, pasture.x + pasture.w];
  if (!wide)
    return { pasture: { x0: whole[0], x1: whole[1], y0: y - deep, y1: y, ends: whole, seen: [whole], room: 1 } };
  const shut = screens.filter((s) => s.y > y && s.top < y - WAIST).map((s) => [s.left, s.left + s.wide]);
  for (let x = 0; x < v.w; x++) if (hedge[x] < y - WAIST) shut.push([x, x + 1]);
  const endOf = (x, step) => {
    while (x > margin && x < margin + W && !open.hides(Math.min(x, x + step * ONE), Math.max(x, x + step * ONE))) x += step; // prettier-ignore
    return clamp(x, margin, margin + W);
  };
  const meadow = (pieces) => {
    const seen = pieces.flatMap(([l, r]) => openStretches(Math.max(l, margin), Math.min(r, margin + W), shut, 8));
    seen.sort((a, b) => a[0] - b[0]);
    const [x0, x1] = seen.length ? [seen[0][0], seen.at(-1)[1]] : [0, 0];
    const top = seen.length ? Math.max(meadowTop[x0], meadowTop[x1 - 1]) + 1 : y;
    const room = seen.reduce((sum, [l, r]) => sum + Math.floor((r - l + 3) / ONE), 0);
    const ends = pieces.length ? [endOf(pieces[0][0], -1), endOf(pieces.at(-1)[1], 1)] : [0, 0];
    return { x0, x1, y0: Math.min(y, Math.max(top, y - Math.round(deep * 1.2))), y1: y, ends, seen, room };
  };
  const isBehindFence = ([l, r]) => r > whole[0] + 8 && l < whole[1] - 8;
  const trunk = tree.trunk?.x ?? -99;
  const isUnderTree = ([l, r]) => Math.min(Math.abs(l - trunk), Math.abs(r - trunk)) < 26 * k;
  return {
    pasture: meadow(open.pieces.filter(isBehindFence)),
    grove: meadow(open.pieces.filter((piece) => isUnderTree(piece) && !isBehindFence(piece))),
  };
}

/* ---- room for more than feet ---- */

/**
 * Finds room for something that takes more than a pair of feet: a kennel, a puddle, a pig in it.
 * @returns {(wide: number, deep: number, high: number, near: object, more?: (x: number, y: number) => number) => ?object}
 *   {x, y} = the middle of its lowest row, or null. It is the place with the lowest price: how far it is from
 *   `near` {x, y}, one for every pixel across and down, or as many as `across` and `down` say; and whatever it costs
 *   `more` there (Infinity: not there!)
 */
function surveyor({ y0, rows, room }, w, hidden) {
  // how many free pixels there are above and to the left of each one
  const sum = new Uint32Array((w + 1) * (rows + 1));
  for (let j = 0; j < rows; j++)
    for (let i = 0, row = 0; i < w; i++) {
      row += room[j * w + i] ? 1 : 0;
      sum[(j + 1) * (w + 1) + i + 1] = sum[j * (w + 1) + i + 1] + row;
    }
  return (wide, deep, high, { x: x0, y: ideal, across = 1, down = 1 }, more) => {
    const half = Math.floor(wide / 2);
    let best = null;
    let least = Infinity;
    const look = (x, y, far) => {
      const l = x - half;
      if (l < 0 || l + wide > w) return;
      const [t, b] = [(y - y0 - deep + 1) * (w + 1), (y - y0 + 1) * (w + 1)];
      if (sum[b + l + wide] - sum[b + l] - sum[t + l + wide] + sum[t + l] < wide * deep * 0.97) return;
      const price = more ? far + more(x, y) : far;
      if (price < least && hidden(x, y, half, high) <= 0.3) [best, least] = [{ x, y }, price];
    };
    // from there outwards: so there soon is a place, and whatever is further away needs no look any more
    const [mx, my] = [Math.round(x0), Math.round(ideal)];
    for (let j = 0; j < rows * 2 && j * down < least; j++)
      for (const y of j ? [my - j, my + j] : [my]) {
        if (y < y0 + deep || y >= y0 + rows) continue;
        for (let i = 0; i < w && j * down + i * across < least; i += 2) {
          look(mx - i, y, j * down + i * across);
          if (i) look(mx + i, y, j * down + i * across);
        }
      }
    return best;
  };
}

/* ---- everything together ---- */

/** Does all of a job that comes in portions, for whoever can't wait. @returns what it returns */
export function atOnce(job) {
  for (;;) {
    const { value, done } = job.next();
    if (done) return value;
  }
}

/** Where somebody may be in this valley. The parameters are those of `survey`. */
export const createPlaces = (v, wagon) => atOnce(survey(v, wagon));

/**
 * Finds out where somebody may be in a valley.
 * @param {object} v A finished valley, see startValley() in farmPainter.js.
 * @param {{length: number}} [wagon] The hay wagon: how long it is with everybody who is on it right now.
 * @yields after every millisecond or so
 */
export function* survey(v, wagon = USUAL) {
  const { w } = v;
  const ground = yield* measureGround(v);
  const { y0, rows, room, pond } = ground;
  const hedge = hedgeOf(v);
  const open = v.wide ? openMeadow(v) : null;
  yield;
  const look = (map, x, y) => {
    const [i, j] = [Math.round(x), Math.round(y) - y0];
    return i < 0 || i >= w || j < 0 || j >= rows ? 0 : map[j * w + i];
  };
  const hidden = (x, y, half, high) => {
    let sum = 0;
    for (let i = -half; i <= half; i++) {
      const col = clamp(Math.round(x + i), 0, w - 1);
      let top = hedge[col];
      for (const s of places.screens)
        if (s.y > y && col >= s.left + 1 && col < s.left + s.wide - 1) top = Math.min(top, s.top + 1);
      sum += clamp((y - top) / high, 0, 1);
    }
    return sum / (half * 2 + 1);
  };
  const fits = (x, y, half) => look(room, x, y) >= half;
  const swims = (x, y, half) => look(pond, x, y) >= half;
  let standing = wagonOf(v, wagon.length);
  const perches = perchesOf(v);
  yield;

  const places = {
    /** The first row of the meadow. */
    y0,
    perches,
    /** Where everybody is at home, as far as somebody has looked for it: see residentHomes.js. */
    homes: {},
    /** Is there ground under somebody's feet, `half` pixels to both sides? */
    fits,
    /** Is there water (or ice)? */
    swims,
    /** Is there whatever somebody needs under their feet? Ducks belong onto the pond, but for those who live ashore. */
    holds: (me, x, y, half) => (me.kind === "duck" && !me.turf ? swims : fits)(x, y, half),
    way: pathfinder(ground, w),
    /** The free stretches of a row, for somebody who needs `least` pixels. */
    lane: (y, least) => {
      const shut = [];
      for (let x = 0; x < w; x++) if (!look(room, x, y)) shut.push([x, x + 1]);
      return openStretches(0, w, shut, least);
    },
    /** How much of somebody can't be seen there, 0 … 1: because of the beds, or what stands around. */
    hidden,
    /** Is it behind the hay wagon, whether that is there or not? `row` is where whatever it belongs to stands. */
    isBehindWagon: (x, y, row = y) =>
      row < standing.y && y > standing.top && x > standing.left && x < standing.left + standing.wide,
    roomFor: surveyor(ground, w, hidden),
    /**
     * Can one see who is there, in one of the `meadows`, looking in that direction? If it is only a back that sticks out
     * from behind a wall, nobody can say.
     */
    shows: ({ seen }, x, dir, half) => {
      const [from, to] = [x - (dir > 0 ? half * 0.3 : half + 3), x + (dir > 0 ? half + 3 : half * 0.3)];
      return seen.some(([l, r]) => from >= l && to <= r);
    },
    /** Is the hay wagon as long as it was? Somebody may have climbed up. */
    isUpToDate: () => standing.wide === wagon.length,
    /**
     * The hay wagon has come or gone, or the crates of the harvest: one sees more or less of what is behind them.
     * @param {boolean} [isHarvest] Are the crates there? Without this they are where they were.
     * @param {boolean} [parked] And the hay wagon?
     */
    lookAgain(isHarvest = !!places.isHarvest, parked = !!v.parked) {
      if (isHarvest !== places.isHarvest || !places.isUpToDate()) places.homes = {};
      places.isHarvest = isHarvest;
      standing = wagonOf(v, wagon.length);
      /** What somebody can be behind, from back to front. */
      places.screens = screensOf(v, standing, parked, isHarvest);
      /** Where the herd is, see meadowsOf. */
      places.meadows = meadowsOf(v, open, places.screens, hedge);
    },
  };
  yield;
  places.lookAgain();
  return places;
}
