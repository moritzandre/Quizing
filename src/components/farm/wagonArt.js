/* ====================================================================
   WAGON ART — the hay wagon, close up
   --------------------------------------------------------------------
   Framework-free. A ladder wagon as it stands behind every old barn: spoked
   wheels, a board that was painted long ago, a rack in front, a lantern on a
   pole, and hay up to the sky. The hay lies in layers, so that everybody can
   sit in the middle of it: back, a row of passengers, middle, another row,
   front. How long the wagon is and where they sit, wagonPlan says.

   All places are seen from the wagon's rear end and the ground: x to the
   front, y downwards, so what is above the ground is negative. Lengths are
   art pixels. A picture is made when it is needed for the first time.
   ==================================================================== */

import { bayer } from "../pixelArt.js";
import { TAU, clamp, makeCanvas, seeded } from "../scene/pixelTools.js";
import { IRON, SUN, easel, farSide, once, tone, turnOf } from "./easel.js";
import { INK, LEAF, TRIM, WOOD } from "./palette.js";

/** Hay is dried grass: greener than the straw of the hats that lie in it. */
export const HAY = ["#fdf0b4", "#eed36e", "#d0a645", "#a07a30", "#6b4d1f"];
const PAINTED = ["#c3e2cf", "#8cbfae", "#5c9489", "#3d6d6d", "#284a50"];
const FAR = farSide(WOOD);

/* ---- the plan ---- */

/** From the wagon's rear end to its rear axle, and from its front axle to its front end. */
export const AXLES = { rear: 20, front: 18 };
/**
 * How long it is for 0 … 12 passengers. On a wide screen nobody has to sit closer to anybody else than they need to
 * wave, and with the tractor even the longest one takes up less than half of a television. On a phone held upright one
 * for eight just fits.
 */
const LONG = {
  wide: [84, 84, 84, 84, 104, 110, 112, 118, 121, 128, 134, 139, 143],
  upright: [84, 84, 84, 84, 92, 92, 96, 99, 104, 112, 120, 125, 129],
};
/** At its ends there is room for the dog and a hen, and for the rack in front. */
const ENDS = { rear: 26, front: 18 };

/**
 * How a wagon for so many passengers is built. Up to four sit side by side, more of them in two rows: the first
 * ones in front, where everybody can see them, the others higher up behind the gaps.
 * @param {number} passengers 0 … 12
 * @param {boolean} [upright] For a phone (`isUpright` in rideRoad.js): there they sit closer together.
 * @returns {{long: number, rows: 1|2, gap: number, seats: Array<{x: number, y: number, back: boolean}>, rail: number}}
 *   `long` = from its rear end to its front end; `gap` = from one passenger to the next one in the same row; `seats` =
 *   the middle of everybody's face; `rail` = the upper edge of the side, where somebody who jumps in has to get over.
 */
export function wagonPlan(passengers, upright = false) {
  const lengths = upright ? LONG.upright : LONG.wide;
  const n = clamp(passengers, 0, lengths.length - 1);
  const long = lengths[n];
  const rows = n > 4 ? 2 : 1;
  const inFront = Math.ceil(n / rows);
  const steps = inFront - (n === inFront * 2 ? 0.5 : 1); // from the first seat to the last one
  const room = long - ENDS.rear - ENDS.front;
  const gap = steps > 0 ? Math.min(22, room / steps) : 0;
  const from = ENDS.rear + (room - Math.max(0, steps) * gap) / 2;
  const seats = Array.from({ length: n }, (_, i) =>
    i < inFront
      ? { x: Math.round(from + i * gap), y: -40, back: false }
      : { x: Math.round(from + (i - inFront + 0.5) * gap), y: -54, back: true },
  );
  return { long, rows, gap, seats, rail: -34 };
}

/* ---- wheels ---- */

export const WHEEL = { r: 10, spokes: 8 };
const TURNS = 6;

function paintWheel(turn, fast, wood) {
  const { r, spokes } = WHEEL;
  const c = r + 1;
  const p = easel(c * 2, c * 2, c, c);
  p.fill(-c, -c, c, c, (x, y) => {
    const [dx, dy] = [x + 0.5, y + 0.5];
    const d = Math.hypot(dx, dy);
    if (d > r) return null;
    const lit = d ? (dx * SUN[0] + dy * SUN[1]) / d : 0;
    if (d > r - 1.1) return tone(IRON, (wood === FAR ? 0.7 : 0.36) - lit * 0.4, x, y);
    if (d > r - 2.9) return tone(wood, 0.36 - lit * (d > r - 2 ? 0.34 : -0.3), x, y);
    if (d < 2.7) return d < 1.1 ? IRON[1] : tone(wood, 0.36 - (lit * d * 0.4) / 2.7, x, y, 0.2);
    const a = (((Math.atan2(dy, dx) / TAU - turn) % 1) + 1) % 1;
    // when it goes fast, the spokes are streaks
    if (fast) return wood[[1, 2, 2, 3, 3, 3, 4, 3][Math.floor(((a * 5 + d * 0.13) % 1) * 8)]];
    const beside = (((a * spokes) % 1) - 0.5) * (TAU / spokes) * d;
    return Math.abs(beside) < 0.9 ? (beside < 0 ? wood[0] : wood[2]) : null;
  });
  p.outline();
  return p;
}
/** A wheel that has rolled so far; see `tyre` in tractorArt.js. */
export function wheel(way, { night = false, fast = false, far = false } = {}) {
  const i = turnOf((way / (TAU * WHEEL.r)) * WHEEL.spokes * (fast ? 1.4 : TURNS), TURNS);
  return once(`wheel ${fast} ${i} ${far} ${night}`, () =>
    paintWheel(i / TURNS / (fast ? 5 : WHEEL.spokes), fast, far ? FAR : WOOD).canvas({ night }),
  );
}

/* ---- hay ---- */

/** Room around the picture of a wagon, for what sticks out of it. */
export const MARGIN = { left: 12, right: 12, top: 78, bottom: 3 };
const sheet = (long) => easel(long + MARGIN.left + MARGIN.right, MARGIN.top + MARGIN.bottom, MARGIN.left, MARGIN.top);

/** A forkful of it: stalks that hang down to both sides, light on top and dark in the hollow below. */
function forkful(p, cx, cy, rx, ry, any, dim, inside) {
  const stalks = [];
  for (let n = rx * ry * 0.62; n > 0; n--) {
    const a = any() * TAU;
    const d = Math.sqrt(any());
    stalks.push({ u: Math.cos(a) * d, v: Math.sin(a) * d, turn: any() - 0.5, long: 1.6 + any() * 2.8 });
  }
  stalks.sort((a, b) => b.v - a.v); // what lies on top comes last
  for (const { u, v, turn, long } of stalks) {
    const slope = u * 0.95 + turn * 0.7;
    const color = HAY[clamp(Math.floor((0.4 + dim + v * 0.36 + u * 0.14 + turn * 0.16) * 5), 0, 4)];
    const [x, y] = [cx + u * rx, cy + v * ry];
    for (let i = -long; i <= long; i += 0.5) {
      const px = Math.round(x + Math.cos(slope) * i);
      const py = Math.round(y + Math.sin(slope) * i);
      if (inside(px, py)) p.dot(px, py, color);
    }
  }
}

/** Hay from x0 to x1, from the line `top` down to `bottom`; `size` = of one forkful. */
function paintHay(p, x0, x1, top, bottom, { seed, dim = 0, size = 8 }) {
  const any = seeded(seed);
  const inside = (x, y) => x >= x0 && x <= x1 && y <= bottom && y >= top(x);
  p.fill(x0, -MARGIN.top, x1, bottom, (x, y) => (inside(x, y) ? tone(HAY, 0.62 + dim, x, y) : null));
  for (let row = 0; row < 7; row++)
    for (let x = x0 + (row % 2) * size * 0.8 - 2; x < x1 + size; x += size * (1.35 + any() * 0.4)) {
      const y = top(Math.round(clamp(x, x0, x1))) + size * (0.5 + row * 0.75) + any() * 2;
      const shade = dim + row * 0.07 + ((x - x0) / (x1 - x0)) * 0.08;
      if (y < bottom + size * 0.5) forkful(p, x, y, size * (0.95 + any() * 0.3), size * 0.68, any, shade, inside);
    }
}
/** Single stalks that stick out of it. */
function paintStalks(p, x0, x1, top, seed, every = 6) {
  const any = seeded(seed);
  for (let x = x0; x < x1; x += every * (0.5 + any())) {
    const a = -Math.PI / 2 + (any() - 0.5) * 2.3;
    const long = 2 + any() * 3.5;
    const y = top(Math.round(x));
    p.stroke(x, y, x + Math.cos(a) * long, y + Math.sin(a) * long, any() < 0.5 ? [HAY[2], HAY[1]] : [HAY[3], HAY[1]]);
  }
}
/** The upper edge of a heap: round at its ends and wavy in between. */
function heap(x0, x1, high, seed, wave = 1.6, round = 9) {
  const any = seeded(seed);
  const waves = [0, 1, 2].map((i) => ({ f: 0.14 + i * 0.13 + any() * 0.05, a: any() * TAU, h: wave / (i + 1) }));
  return (x) => {
    const edge = clamp(Math.min(x - x0, x1 - x) / round, 0, 1);
    const drop = (1 - Math.sqrt(1 - (1 - edge) ** 2)) * round;
    return Math.round(-high + drop - waves.reduce((sum, w) => sum + Math.sin(x * w.f + w.a) * w.h, 0));
  };
}

const FLOWERS = [
  [[" w ", "wyw", " w "], { w: "#ffffff", y: "#f7cb55" }],
  [["b b", " B ", "b b"], { b: "#7f9cf0", B: "#3f5cb8" }],
  [["rr ", "rkr", " rr"], { r: "#ea5a3f", k: "#5a1a16" }],
]; // prettier-ignore
/** Whatever grew in the meadow has been mown along with it. */
function paintFlowers(p, places) {
  places.forEach(([x, y], i) => p.rows(FLOWERS[i % 3][0], x, y, FLOWERS[i % 3][1]));
}

/* ---- the wagon ---- */

const post = (p, x, y0, y1, [light, middle, dark]) => {
  p.bar(x, y0, 1, y1 - y0, light);
  p.bar(x + 1, y0, 1, y1 - y0, middle);
  p.bar(x + 2, y0, 1, y1 - y0, dark);
};

/** What lies behind everybody: the far side of the wagon, the pole, and the top of the heap. */
function paintBack({ long, rows }) {
  const p = sheet(long);
  post(p, long + 4, -49, -16, [WOOD[2], WOOD[3], WOOD[4]]);
  p.bar(4, -37, long, 1, WOOD[2]);
  p.bar(4, -36, long, 2, WOOD[3]);
  p.bar(1, -73, 1, 46, WOOD[1]);
  p.bar(2, -73, 1, 46, WOOD[3]);
  p.stroke(0, -58, -5, -58, IRON[2]);
  p.dot(-6, -57, IRON[2]);
  const top = heap(4, long - 3, rows > 1 ? 55 : 46, 7);
  paintHay(p, 4, long - 3, top, -20, { seed: 11, dim: 0.1 });
  p.outline();
  paintStalks(p, 8, long - 8, top, 3);
  return p;
}

/** The hay between the two rows. */
function paintMiddle({ long, rows }) {
  if (rows < 2) return null;
  const p = sheet(long);
  const top = heap(12, long - 5, 49, 21, 1.1);
  paintHay(p, 12, long - 5, top, -20, { seed: 5, dim: 0.04, size: 7 });
  p.outline();
  paintStalks(p, 16, long - 10, top, 9);
  return p;
}

const HEART = [" rr rr ", "rRrrrrr", "rrrrrrd", " rrrrd ", "  rrd  ", "   d   "];
const OX_EYE = [" w w ", "wwyww", " yYy ", "wwyww", " w w "];

/** The near side: a layer of hay for everybody's feet, the ladder, the painted board, the rack in front. */
function paintFront({ long }) {
  const p = sheet(long);
  const any = seeded(41);
  const top = heap(1, long - 4, 34, 33, 0.9, 3);
  paintHay(p, 1, long - 4, top, -22, { seed: 17, dim: 0.02, size: 6 });
  p.outline();
  paintStalks(p, 4, long - 6, top, 13, 7);
  paintFlowers(p, [[17, -28], [long * 0.36, -27], [long * 0.55, -29], [long * 0.78, -27], [long * 0.24, -36]]); // prettier-ignore
  // rungs, none of them quite upright, and a rail that sags
  for (let x = 6; x < long - 4; x += 8) {
    const lean = (any() - 0.5) * 0.2;
    for (let y = -31; y < -23; y++) p.rows(["wsd"], x + (y + 23) * lean, y, { w: WOOD[0], s: WOOD[2], d: HAY[4] });
  }
  for (let x = -1; x < long; x++) {
    const sag = Math.round(Math.sin((x / long) * Math.PI) * 0.8);
    p.dot(x, -33 + sag, WOOD[(x * 5) % 17 < 3 ? 1 : 0]);
    p.dot(x, -32 + sag, WOOD[(x * 7) % 23 < 4 ? 2 : 1]);
    p.dot(x, -31 + sag, WOOD[3]);
  }
  // here and there hay hangs over it
  for (let x = 9; x < long - 8; x += 15 + any() * 12)
    for (let k = 0; k < 4; k++) p.stroke(x + k, -34, x + k + (any() - 0.6) * 4, -31 + any() * 4, HAY.slice(0, 3));
  // two planks, painted long ago and worn at the edges
  p.fill(-1, -23, long - 1, -14, (x, y) => {
    if (y > -16) return tone(WOOD, 0.5 + (y + 16) * 0.2, x, y);
    if (y === -20) return PAINTED[4];
    return y === -23 || y === -19 ? PAINTED[0] : tone(PAINTED, 0.34 + (y + 23) * 0.035, x, y, 0.5);
  });
  for (let n = long * 0.5; n > 0; n--) {
    const y = [-23, -22, -21, -19, -18, -17][Math.floor(any() * 6)];
    const bare = any() < (y === -22 || y === -21 || y === -18 ? 0.12 : 0.45);
    p.bar(any() * long, y, 1 + Math.floor(any() * 3), 1, bare ? WOOD[Math.floor(any() * 3)] : PAINTED[any() < 0.5 ? 1 : 3]);
  } // prettier-ignore
  // somebody with a steady hand has painted a heart on it, and flowers
  const middle = Math.round(long / 2);
  p.rows(HEART, middle - 3, -23, { r: "#e4573c", R: "#ffb49a", d: "#a5301f" });
  for (const side of [-1, 1]) {
    p.rows(OX_EYE, middle + side * 12 - 2, -22, { w: TRIM, y: "#f7cb55", Y: "#df9f2f" });
    p.bar(middle + side * 7 - 1, -20, 2, 1, LEAF[1]);
    p.dot(middle + side * 17, -20, TRIM);
    p.dot(middle + side * 19, -20, TRIM);
  }
  // iron at the corners
  for (const x of [-1, long - 4]) {
    p.fill(x, -23, x + 2, -14, (i, j) => tone(IRON, 0.25 + (i - x) * 0.18 + (j + 23) * 0.02, i, j));
    p.dot(x + 1, -21, "#fff3dc");
    p.dot(x + 1, -17, "#ecd6ab");
  }
  post(p, long - 4, -47, -23, [WOOD[0], WOOD[1], WOOD[3]]);
  for (let y = -46; y < -24; y += 7) {
    p.stroke(long - 1, y, long + 4, y - 2, WOOD[1]);
    p.stroke(long - 1, y + 1, long + 4, y - 1, WOOD[3]);
  }
  post(p, -1, -37, -23, [WOOD[0], WOOD[1], WOOD[3]]);
  p.outline();
  return p;
}

/** Where on it things are. */
export const WAGON = {
  /** The lantern hangs here, … */
  hook: [-6, -57],
  /** … and the pennant flies up there. */
  mast: [1, -70],
};
/** By night the lantern shines on everything around it. */
const lamplight = (x, y) => 1.2 - Math.hypot(x + 5, (y + 46) * 1.1) / 42;
const LAYERS = { back: paintBack, middle: paintMiddle, front: paintFront };
/**
 * One layer of the wagon, drawn at -MARGIN.left, -MARGIN.top.
 * @param {ReturnType<wagonPlan>} plan
 * @param {"back"|"middle"|"front"} layer
 * @param {boolean} night
 * @returns {HTMLCanvasElement|null} There is only a middle when there are two rows.
 */
export const wagon = (plan, layer, night) =>
  once(`wagon ${layer} ${plan.long} ${plan.rows} ${night}`, () => {
    const p = LAYERS[layer](plan);
    return p && p.canvas({ night, lamp: lamplight });
  });

/** How wide the shade around a passenger is. */
export const NEST = 21;
/** The hay behind a passenger with their shade on it; its middle belongs onto the seat's. */
export const nest = (plan, i, night) =>
  once(`nest ${plan.long} ${plan.rows} ${i} ${plan.seats.length} ${night}`, () => {
    const { x, y, back } = plan.seats[i];
    const canvas = makeCanvas(NEST, NEST);
    const ctx = canvas.getContext("2d");
    const c = (NEST - 1) / 2;
    for (let j = 0; j < NEST; j++)
      for (let k = 0; k < NEST; k++) if (Math.hypot(k - c, j - c) + bayer(k, j) * 2.4 < c) ctx.fillRect(k, j, 1, 1);
    ctx.globalCompositeOperation = "source-in";
    ctx.drawImage(
      wagon(plan, back || plan.rows < 2 ? "back" : "middle", night),
      c - x - MARGIN.left,
      c - y - MARGIN.top,
    );
    ctx.globalCompositeOperation = "source-atop";
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = night ? INK.night : "#5a3a18";
    ctx.fillRect(0, 0, NEST, NEST);
    return canvas;
  });

/* ---- the pennant ---- */

const CLOTH = { red: ["#ff9a72", "#ea5a3f", "#c93f2c", "#96291f"], white: ["#ffffff", TRIM, "#ecd6ab", "#c9a878"] };
/** The pennant's picture, and where on it the mast is. */
export const PENNANT = { w: 22, h: 24, x: 20, y: 8 };
/**
 * A pennant that flies backwards.
 * @param {number} wind 0 (it hangs down) … 3 (it is stretched out)
 * @param {number} phase Counts on and on; six pictures are one wave.
 * @param {boolean} night
 */
export function pennant(wind, phase, night) {
  const i = turnOf(phase, 6);
  return once(`pennant ${wind} ${i} ${night}`, () => {
    const p = easel(PENNANT.w, PENNANT.h, PENNANT.x, PENNANT.y);
    const fall = [1.25, 0.75, 0.3, 0.08][wind];
    let [x, y] = [0, 0];
    for (let k = 0; k < 15; k++) {
      const wave = Math.sin((i / 6) * TAU - k * 0.62) * Math.min(1, k / 6);
      const half = Math.max(0, 3.4 - k * 0.22);
      for (let j = -Math.ceil(half); j <= half; j++) {
        const f = 0.42 + wave * 0.3 + (j > 1 ? 0.25 : 0);
        const color = (k > 3 && k < 7 ? CLOTH.white : CLOTH.red)[clamp(Math.floor(f * 4), 0, 3)];
        p.dot(x + Math.sin(fall) * j * 0.6, y + j * Math.cos(fall * 0.6) + wave * (0.6 + wind * 0.35), color);
      }
      x -= Math.cos(fall);
      y += Math.sin(fall);
    }
    p.outline();
    return p.canvas({ night });
  });
}
