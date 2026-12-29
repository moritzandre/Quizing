/* ====================================================================
   MEADOW ENGINE — the little world an avatar has on the farm
   --------------------------------------------------------------------
   Framework-free (the React side is Meadow.jsx). A hill on a slice of a tree
   trunk, on it a bale of hay, and on that the avatar, who sits between two
   canvases: one is behind, one in front. Everybody on the hill has a place
   there, an angle and how far out; where that is on the screen depends on how
   far the hill is turned. Tap it, and a wave runs through the grass, and
   whoever it reaches hops, each in their own way. As soon as nothing moves,
   the loop rests until somebody wants to chew or to look around.
   ==================================================================== */

import { TAU, between, clamp, oneOf, smooth } from "../scene/pixelTools.js";
import { animal } from "./animals.js";
import { AIR, createAir } from "./meadowAir.js";
import { STROLL, createLife } from "./meadowLife.js";
import {
  APPLES,
  FLAT,
  HALO,
  HILL,
  MEADOW_H,
  MEADOW_W,
  ROPE,
  UPRIGHT,
  WAVE_CREST,
  WAVE_LIFE,
  WAVE_SPEED,
  WREATH,
  bit,
  blushing,
  butterfly,
  createGlow,
  createHill,
  flower,
  halo,
  lamplit,
  paintFence,
  pennant,
  pole,
  rope,
  sag,
  shadow,
  throne,
  tree,
  trunk,
  wreath,
} from "./meadowPainter.js";
import { LAMP, LEAF, STRAW, WOOD } from "./palette.js";

export { AIR, MEADOW_H, MEADOW_W };
/** Where the avatar sits, and how big it is. */
export const FEET = 45;
export const AVATAR = 33;

const deg = (degrees) => (degrees / 360) * TAU;

/* ---- who is where ---- */

/** Degrees on the hill (0 = on the right, 90 = in front), how far out (1 = the edge), and where they look to. */
const FOLK = { cow: [205, 0.62, 180], sheep: [143, 0.76, 0], pig: [40, 0.78, 180], hen: [57, 0.92, 180] };
const TREE = [-24, 0.8];
const POND = [78, 0.6, 6.6];
const NEST = [91, 0.68, 6];
/** Flowers: degrees, how far out, which one. The first of them grows at the pond. */
// prettier-ignore
const FLOWERS = [
  [101, 0.74, 3], [131, 0.8, 4], [161, 0.93, 0], [174, 0.9, 1], [186, 0.93, 4], [40, 0.97, 1], [19, 0.94, 2],
  [6, 0.92, 3], [118, 0.5, 0], [136, 0.52, 2], [36, 0.42, 4], [225, 0.86, 3], [252, 0.9, 1], [292, 0.92, 4], [334, 0.94, 0],
];
/** Tufts of grass: degrees, how far out. */
const TUFTS = [[86, 0.97], [128, 0.62], [28, 0.6], [196, 0.8], [310, 0.6], [150, 0.97], [68, 0.96], [108, 0.68]]; // prettier-ignore
/** Fences: from where to where, and how many pieces that makes. One runs around the back, one stands beside the path. */
const FENCES = [[188, 372, 11], [113, 149, 2]]; // prettier-ignore
const FENCED = 0.95; // how far out
/** The bunting: how high it hangs, how many pennants. */
const BUNTING = { y: 14, n: 10 };
/** Fireflies: around which place each of them wanders. Nobody flies in front of the avatar's face. */
const FIREFLIES = [[9, 43], [19, 74], [33, 69], [52, 74], [66, 39], [75, 69], [14, 59]]; // prettier-ignore

/** The foot of the lantern: where it is light by night. */
const LANTERN = [deg(-14), 1.05];

/** What the hill has to be like for them. */
const planOf = (trophy) => ({
  level: [
    [deg(FOLK.cow[0]), FOLK.cow[1], 13],
    [deg(FOLK.sheep[0]), FOLK.sheep[1], 9],
    [deg(FOLK.pig[0]), FOLK.pig[1], 8],
    ...(trophy ? [[deg(NEST[0]), NEST[1], NEST[2]]] : []),
  ],
  pond: trophy ? null : [deg(POND[0]), POND[1], POND[2]],
  way: deg(106),
  lamp: [...LANTERN, 27],
});

/** How big somebody is: what they stand on, and how high they are. */
// prettier-ignore
const SIZE = {
  cow: [27, 20], sheep: [19, 16], pig: [19, 14], hen: [9, 11], chick: [5, 6], duckling: [6, 7], duck: [11, 10], egg: [5, 6],
  dog: [15, 14], rooster: [0, 14], tree: [15, 27], nest: [15, 9], frog: [8, 8], apple: [5, 5],
};

/* ---- what they do ---- */

/** How they hop: how fast they go up, and what pulls them down again (pixels per second, and that per second). */
const HOPS = {
  cow: { up: 56, pull: 330 },
  sheep: { up: 72, pull: 260, again: 0.6 }, // like a ball
  pig: { up: 84, pull: 280, flip: true }, // head over heels
  hen: { up: 46, pull: 100, pose: "flap" }, // she flutters down again
  rooster: { up: 34, pull: 90, pose: "flap" },
  chick: { up: 50, pull: 320, again: 0.62, pose: "hop" },
  duckling: { up: 46, pull: 320, again: 0.5 },
  duck: { up: 44, pull: 130, pose: "flap" },
  egg: { up: 40, pull: 300, again: 0.4 },
  frog: { up: 80, pull: 260 },
  avatar: { up: 98, pull: 330, again: 0.42 },
};

/** What they do for a winner. */
const CROW = ["crow", 0.11, [0, 1, 2, 2, 2, 2, 2, 2, 1]];
const DANCE = ["dance", 0.16, 8];
/** What they do when nobody wants anything from them: the pose, seconds per picture, how many pictures (or which). */
// prettier-ignore
const PASTIMES = {
  cow: [["graze", 0.45, 8], ["chew", 0.32, 10], ["tail", 0.15, 6], ["look", 1.6, 1], ["blink", 0.13, 1], ["blink", 0.13, 1]],
  sheep: [["graze", 0.5, 6], ["look", 1.5, 1], ["blink", 0.13, 1], ["blink", 0.13, 1]],
  pig: [["root", 0.28, 8], ["look", 1.3, 1], ["blink", 0.13, 1], ["blink", 0.13, 1]],
  hen: [["peck", 0.15, 8], ["look", 0.7, 1], ["blink", 0.12, 1], ["scratch", 0.17, 6]],
  rooster: [["blink", 0.13, 1], ["blink", 0.13, 1], CROW],
  chick: [["peck", 0.25, 1], ["peck", 0.25, 1], ["blink", 0.13, 1], ["hop", 0.12, 4]],
  duck: [["blink", 0.13, 1]],
};

const HAY = STRAW.slice(0, 3);
const TURF = LEAF.slice(1, 4);
const DUST = WOOD.slice(0, 3);

const MAX_SPIN = 13; // radians per second
const PENDULUM = 13; // how strongly the hill wants to stand the way it stood …
const RUB = 1.7; // … and what slows it down
const LAP = 140; // how fast the dog runs
const TRIP = 2.2; // how long the butterfly takes from flower to flower

/**
 * How finely to paint: canvas pixels per art pixel, and whether the edges can stay hard. If an art pixel is a whole
 * number of screen pixels wide, it can be divided evenly; otherwise a finer picture is scaled down softly, so that all
 * art pixels look the same.
 */
function grain(fine) {
  const whole = Math.round(fine);
  if (Math.abs(fine - whole) < 0.02) return [[4, 3, 5, 2].find((n) => whole % n === 0) || Math.min(whole, 7), true];
  return fine > 5 ? [Math.round(fine / 2), true] : [Math.max(2, Math.ceil(fine)), false];
}

const isNight = () => document.documentElement.classList.contains("dark");

/**
 * @param {{back: HTMLCanvasElement, front: HTMLCanvasElement, hero: HTMLElement}} parts The avatar (`hero`) sits
 *   between the canvases and is moved from here.
 * @param {object} how
 * @param {string} how.color The player's.
 * @param {number} how.zoom CSS pixels per art pixel.
 * @param {boolean} [how.named] A sign hangs in front of the bark. Without one there is a heart in it.
 * @param {boolean} [how.trophy] With wreath, bunting, a golden egg and a rooster who knows about it. Otherwise it is a
 *   toy with a little life of its own (meadowLife.js).
 * @param {boolean} [how.still] Reduced motion: a picture.
 * @returns {{tap: (x?: number, y?: number) => void, roll: (dx: number) => void, letGo: () => void, stop: () => void}}
 *   `tap` takes a place in art pixels (without one it is the whole hill), `roll` by how many art pixels a finger has
 *   moved, `letGo` ends that.
 */
export function createMeadow({ back, front, hero }, { color, zoom, named = false, trophy = false, still = false }) {
  const [sub, crisp] = grain(zoom * (window.devicePixelRatio || 1));
  for (const canvas of [back, front]) {
    canvas.width = (MEADOW_W + AIR.x * 2) * sub;
    canvas.height = (MEADOW_H + AIR.top + AIR.below) * sub;
    canvas.style.imageRendering = crisp ? "pixelated" : "auto";
  }
  const behind = back.getContext("2d");
  const before = front.getContext("2d");

  let t = still ? 1 : performance.now() / 1000; // seconds
  let last = 0; // the last frame, in ms
  let raf = 0;
  let timer = 0;

  let night, hill, seat, ring, flags; // see `dress`
  const glow = createGlow(!named); // the light of the lantern on the trunk
  let shaped = null; // how the hill was turned when it was painted last; null = it looks different now
  let turn = 0; // how far the hill is turned (radians) …
  let spin = 0; // … how fast it turns, and whether a finger holds it
  let held = false;
  let pulled = 0;
  let waves = [];
  let windy = 0; // until when the bunting flutters
  const air = createAir();

  /* ---- everybody and everything on the hill ---- */

  const folk = [];
  /** Whenever somebody has gone somewhere else. */
  const settle = (e) => {
    e.hx = Math.cos(e.a) * e.f * HILL.r;
    e.hz = Math.sin(e.a) * e.f * HILL.r;
    e.ground = hill.highAt(e.hx, e.hz);
    e.warm = night ? hill.warmAt(e.hx, e.hz) : 0;
    e.ends?.forEach(settle);
  };
  /** Somebody new: `a` and `f` say where on the hill, `look` where they look to; `more` is up to whoever adds them. */
  const add = (kind, a, f, look = 0, more = {}) => {
    const [wide, high] = SIZE[kind] || [];
    // prettier-ignore
    const e = {
      kind, a, f, look, wide, high,
      x: 0, sy: 0, z: 0, left: false, hidden: false, // where that is on the screen, see `project`
      y: 0, vy: 0, flat: 0, roll: 0, rolls: 0, due: [], // how high in the air, how squashed, how far rolled over
      act: null, next: t + between(0.4, 5), // what they are doing, and when the next thing is due
      bright: 0.2, // how much of its look by day is left by night
      ...more,
    };
    folk.push(e);
    if (hill) settle(e);
    return e;
  };
  const drop = (e) => folk.splice(folk.indexOf(e), 1);

  /** Throw somebody into the air. Who is there already gets a little more, but nobody ends up in the clouds. */
  const kick = (e, power) => {
    const { up, pull, flip } = HOPS[e.kind];
    const most = Math.sqrt(Math.max(0, up * up * 1.35 - 2 * pull * e.y));
    e.vy = e.y > 0.5 ? Math.min(most, Math.max(0, e.vy) + up * 0.5 * power) : up * power;
    e.act = null;
    if (!flip || power < 0.6) return;
    // once around until the landing; who was turning already does it once more
    const aloft = (e.vy + Math.sqrt(e.vy ** 2 + 2 * pull * e.y)) / pull;
    e.rolls = (Math.ceil(e.roll / TAU + 0.35) * TAU - e.roll) / aloft;
  };
  /** Let somebody do something from their list of poses. */
  const play = (e, [pose, per, pictures]) => {
    e.act = { pose, per, seq: pictures.length ? pictures : null, n: pictures.length || pictures, from: t };
  };
  /** Which picture of that it is right now. */
  const pictureNo = ({ act }) => Math.floor((t - act.from) / act.per);

  const [cow, sheep, pig, hen] = ["cow", "sheep", "pig", "hen"].map((kind) => {
    const [a, f, look] = FOLK[kind];
    return add(kind, deg(a), f, deg(look));
  });
  const orchard = add("tree", deg(TREE[0]), TREE[1], 0, { art: tree, shake: 0, apples: APPLES.map(() => 0) });
  const flowers = FLOWERS.slice(trophy ? 1 : 0).map(([a, f, i]) =>
    add("flower", deg(a), f, 0, { colour: i, art: (dark) => flower(i, dark) }),
  );
  for (const [a, f] of TUFTS) add("tuft", deg(a), f, 0, { art: (dark) => bit("tuft", dark) });
  for (const [from, to, pieces] of FENCES)
    for (let i = 0; i < pieces; i++) {
      const [left, right] = [i, i + 1].map((k) => deg(from + ((to - from) * k) / pieces));
      add("fence", (left + right) / 2, FENCED, 0, { ends: [left, right].map((a) => ({ a, f: FENCED })) });
    }
  // he waits behind the bale, out of sight, until there is a reason to run
  const dog = add("dog", deg(270), 1.07, 0, { away: true, togo: 0, speed: 0, way: 0, dir: 1, stride: "run" });
  let rooster = null;
  let gold = null;
  if (trophy) {
    const [a, f] = [deg(NEST[0]), NEST[1]];
    add("nest", a, f, 0, { art: (dark) => bit("nest", dark) });
    gold = add("egg", a, f + 0.005, 0, { art: () => bit("egg"), sunk: 2, rise: 4, wide: 0 });
    rooster = add("rooster", 0, 0, 0, { perch: [4.5, BUNTING.y - 2] });
  } else {
    add("reed", deg(64), 0.47, 0, { art: (dark) => bit("reed", dark) });
    add("lily", deg(85), 0.62, 0, { art: (dark) => bit("lily", dark) });
  }
  const me = { kind: "avatar", y: 0, vy: 0, due: [], s: 0, vs: 0, tilt: 0, lean: 0 };

  /* ---- a guest: a butterfly by day, fireflies by night ---- */

  // It sits on a flower (`on`) and rests until it is time to go; then it comes `from` there, since …
  const moth = add("butterfly", 0, 0, 0, {
    free: true,
    on: flowers[3],
    from: null,
    rests: t + between(2, 4),
    since: 0,
  });
  moth.art = () => butterfly(moth.from ? Math.floor(t * 9) % 2 : 2);
  moth.live = () => {
    moth.unseen = night;
    if (night) return Infinity;
    if (!moth.from && t > moth.rests) {
      moth.from = moth.on;
      moth.on = oneOf(flowers.filter((f) => f !== moth.on && !f.hidden)) || moth.on;
      moth.since = t;
    }
    const { from, on } = moth;
    const p = from ? Math.min(1, (t - moth.since) / TRIP) : 1;
    const way = smooth(0, 1, p);
    for (const key of ["hx", "hz", "ground"]) moth[key] = from ? from[key] + (on[key] - from[key]) * way : on[key];
    moth.y = 4;
    if (p < 1) {
      moth.y += Math.sin(p * Math.PI) * 13 + Math.sin(t * 9) * 1.4 * Math.min(1, 6 * p, 6 - 6 * p);
      return t + STROLL;
    }
    if (from) {
      moth.from = null;
      moth.rests = t + between(5, 10) * (trophy ? 1.6 : 1);
    }
    return moth.rests;
  };

  const fireflies = FIREFLIES.map(([x, y]) => ({ x, y, p: Math.random() * TAU, pace: between(0.7, 1.1) }));
  const paintFireflies = () => {
    plain(before);
    for (const { x, y, p, pace } of fireflies) {
      const shines = clamp(Math.sin(t * pace + p) * 1.7 + 0.25, 0, 1);
      if (!shines) continue;
      const fx = snap(x + Math.sin(t * 0.42 * pace + p) * 6 + Math.sin(t * 1.1 + p * 3) * 1.6);
      const fy = snap(y + Math.cos(t * 0.5 * pace + p * 2) * 4 + Math.sin(t * 1.4 + p) * 1.2);
      before.fillStyle = "#d9ee6a";
      before.globalAlpha = shines * 0.13;
      before.fillRect(fx - 2, fy - 1, 5, 3);
      before.fillRect(fx - 1, fy - 2, 3, 5);
      before.globalAlpha = shines * 0.4;
      before.fillRect(fx - 1, fy, 3, 1);
      before.fillRect(fx, fy - 1, 1, 3);
      before.fillStyle = LAMP[0];
      before.globalAlpha = shines;
      before.fillRect(fx, fy, 1, 1);
    }
    before.globalAlpha = 1;
  };

  /* ---- painting ---- */

  /** Everything that depends on whether it is day or night. */
  const dress = () => {
    night = isNight();
    shaped = null;
    hill = createHill(planOf(trophy), trophy ? "trophy" : "toy", night);
    seat = throne(color, night);
    ring = trophy && wreath(color, night);
    flags = trophy && [0, 1].map((i) => pennant(color, i, night));
    folk.forEach(settle);
  };

  /** Where a place on the hill is right now. */
  const project = (e) => {
    if (e.perch) {
      [e.x, e.sy] = e.perch;
      e.z = -1;
      return;
    }
    const c = Math.cos(turn);
    const s = Math.sin(turn);
    const x = e.hx * c - e.hz * s;
    e.z = e.hx * s + e.hz * c;
    e.x = HILL.x + x;
    e.sy = HILL.y + e.z * FLAT - (e.ground + hill.lift(waves, t, x, e.z)) * UPRIGHT;
    e.hidden = e.z < 0 && (e.f > 1 || hill.hidden(x, e.z));
    const right = Math.cos(e.look + turn);
    if (Math.abs(right) > 0.12) e.left = right < 0;
  };

  /** A length in art pixels, as finely as the canvas can show it. */
  const snap = (v) => Math.round(v * sub) / sub;
  /** One unit is one art pixel, 0/0 the upper left corner of the meadow. */
  const plain = (ctx) => ctx.setTransform(sub, 0, 0, sub, AIR.x * sub, AIR.top * sub);
  /** A picture that stands at x/y: `sx` and `sy` stretch it, a negative `sx` mirrors it, `slant` blows it over. */
  const stand = (ctx, pic, x, y, sx = 1, sy = 1, slant = 0) => {
    const left = Math.round((x + AIR.x) * sub);
    ctx.setTransform(sub * sx, 0, slant * sub, sub * sy, left, Math.round((y + AIR.top) * sub));
    ctx.drawImage(pic, -(pic.width >> 1), -pic.height);
  };
  /** One that hangs from x/y. */
  const hang = (ctx, pic, x, y, slant) => {
    ctx.setTransform(sub, 0, slant * sub, sub, Math.round((x + AIR.x) * sub), Math.round((y + AIR.top) * sub));
    ctx.drawImage(pic, -(pic.width >> 1), 0);
  };
  /** One that stands there, but has rolled over by so much. */
  const tumble = (ctx, pic, x, y, sx, roll) => {
    const c = Math.cos(roll) * sub;
    const s = Math.sin(roll) * sub;
    ctx.setTransform(c * sx, s * sx, -s, c, (x + AIR.x) * sub, (y - pic.height / 2 + AIR.top) * sub);
    ctx.drawImage(pic, -pic.width / 2, -pic.height / 2);
  };
  /** One whose lowest rows can't be seen: they are under water, or in a nest. */
  const emerge = (ctx, pic, x, y, sx, rows) => {
    const h = pic.height - rows;
    ctx.setTransform(sub * sx, 0, 0, sub, Math.round((x + AIR.x) * sub), Math.round((y + AIR.top) * sub));
    if (h > 0) ctx.drawImage(pic, 0, 0, pic.width, h, -(pic.width >> 1), -h, pic.width, h);
  };
  const dot = (ctx, tone, x, y) => {
    plain(ctx);
    ctx.fillStyle = tone;
    ctx.fillRect(snap(x), snap(y), 1, 1);
  };

  const pictureOf = (e, dark) => {
    if (e.art) return e.art(dark, t);
    const look = { night: dark, coat: e.coat };
    if (e.y > 0.6) return animal(e.kind, HOPS[e.kind]?.pose || "jump", t * 11, look);
    if (e.walk != null) return animal(e.kind, e.stride || "walk", e.walk, look);
    if (!e.act) return animal(e.kind, "stand", 0, look);
    const i = pictureNo(e);
    return animal(e.kind, e.act.pose, e.act.seq?.[Math.min(i, e.act.n - 1)] ?? i, look);
  };

  const slantOf = (e) => (e.shake ? Math.sin(t * 34) * e.shake * 0.07 : 0);
  /** A picture of somebody, at their place and the way they are: rolling, half under water, squashed, blown over. */
  const put = (ctx, e, pic, alpha = 1) => {
    const y = e.sy - e.y + 1 - (e.rise || 0);
    const side = e.left ? -1 : 1;
    ctx.globalAlpha = alpha;
    if (e.roll) tumble(ctx, pic, e.x, y, side, e.roll);
    else if (e.sunk && e.y < 0.5) emerge(ctx, pic, e.x, y, side, Math.ceil(e.sunk));
    else stand(ctx, pic, e.x, y, side * (1 + e.flat * 0.1), 1 - e.flat * 0.16, slantOf(e));
    ctx.globalAlpha = 1;
  };

  const paint = (ctx, e) => {
    if (e.ends) {
      const lit = night ? 1 + Math.round(Math.min(1, e.warm) * 2) : 0;
      return paintFence(ctx, plain, e.ends, lit, !turn && !waves.length);
    }
    if (e.unseen) return;
    put(ctx, e, pictureOf(e, night));
    // the light of the lantern: the same picture by day shines through, near it more than elsewhere
    if (night) put(ctx, e, lamplit(pictureOf(e, false)), Math.min(0.85, e.bright + e.warm));
    if (e.blush) put(ctx, e, blushing(pictureOf(e, false)), e.blush * (night ? 0.6 : 1));
    e.wears?.(ctx, stand, e.x, e.sy - e.y + 1, e.left ? -1 : 1);
    if (e === orchard) hangUp(ctx, e.sy + 1, slantOf(e));
  };

  /** The apples in the tree, and the lantern. */
  const hangUp = (ctx, y, slant) => {
    APPLES.forEach(([dx, dy], i) => {
      if (orchard.apples[i] <= t) stand(ctx, bit("fruit"), orchard.x + dx + dy * slant, y + dy);
    });
    const [x, low] = [orchard.x + 10, y - 1];
    stand(ctx, bit("lantern", night), x, low);
    if (night) stand(ctx, halo(), x, low - 4 + HALO + 0.5);
  };

  /** Poles, pennants, and a golden knob on the pole that isn't the rooster's. */
  const paintBunting = () => {
    plain(behind);
    for (const x of [3, 78]) behind.drawImage(pole(night), x, BUNTING.y - 2);
    behind.drawImage(bit("knob", night), 77.5, BUNTING.y - 5);
    behind.drawImage(rope(night), 4.5, BUNTING.y);
    const sway = clamp((windy - t) * 0.7, 0, 1) * 0.35;
    for (let i = 0; i < BUNTING.n; i++) {
      const f = (i + 0.5) / BUNTING.n;
      hang(behind, flags[i % 2], 4.5 + f * ROPE, BUNTING.y + sag(f), Math.sin(t * 9 + i * 1.3) * sway);
    }
  };

  const wipe = (ctx) => {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.imageSmoothingEnabled = false;
  };

  /** Everything the avatar sits in front of. */
  const drawBehind = (bob) => {
    wipe(behind);
    plain(behind);
    behind.drawImage(trunk(night ? "night" : "day", !named), 0, 0);
    if (night) behind.drawImage(glow.canvas, 0, 0);
    if (trophy) paintBunting();
    for (const e of folk) if (e.hidden && !e.away) paint(behind, e);
    plain(behind);
    behind.drawImage(hill.canvas, hill.x, hill.y);
    // shadows lie on the ground only, not on the air beside it
    behind.globalCompositeOperation = "source-atop";
    for (const e of folk) {
      if (!e.wide || e.hidden || e.away || e.unseen) continue;
      const dark = shadow(Math.max(4, Math.round(e.wide * (1 - e.y / 45))), night);
      stand(behind, dark, e.x + 1, e.sy + (dark.height >> 1) + 1);
    }
    stand(behind, shadow(35, night), HILL.x + 1, FEET + 13 - bob);
    behind.globalCompositeOperation = "source-over";
    for (const e of folk) if (!e.hidden && e.z < 0) paint(behind, e);
    stand(behind, seat, HILL.x, FEET + 11 - bob);
    if (ring) stand(behind, ring, HILL.x, FEET - AVATAR / 2 + WREATH / 2 - me.y - bob);
  };

  /** @param {boolean} [calm] Since the last picture only the fireflies have moved, and they are all in front. */
  const draw = (calm) => {
    if (waves.length || shaped !== turn) hill.paint(turn, waves, t);
    if (night && shaped !== turn) {
      const [a, f] = LANTERN;
      glow.paint(HILL.x + Math.cos(a + turn) * f * HILL.r, HILL.y + Math.sin(a + turn) * f * HILL.r * FLAT);
    }
    shaped = waves.length ? null : turn;
    const bob = hill.lift(waves, t, 0, 0) * UPRIGHT;
    for (const e of folk) {
      e.ends?.forEach(project);
      project(e);
    }
    folk.sort((p, q) => p.z - q.z);

    if (!calm) drawBehind(bob);
    wipe(before);
    for (const e of folk) if (!e.hidden && e.z >= 0 && !e.away) paint(before, e);
    air.draw(before, stand, dot);
    if (night) paintFireflies();

    const [wide, high] = [1 + me.s * 0.13, 1 - me.s * 0.15];
    hero.style.transform = `translateY(${(-(me.y + bob) * zoom).toFixed(1)}px) rotate(${me.tilt.toFixed(1)}deg) scale(${wide.toFixed(3)}, ${high.toFixed(3)})`;
  };

  /* ---- what happens ---- */

  /** Push the hill at a place in front of us (pixels from its middle): the wave throws everybody into the air. */
  const push = (x, z, power) => {
    if (waves.length > 3) waves.shift();
    waves.push(hill.wave(x, z, t, 6.5 * power));
    windy = t + 2.6;
    moth.rests = Math.min(moth.rests, t + 0.2);
    for (const e of [me, ...folk]) {
      if (!HOPS[e.kind] || e.free || e.due.length > 2) continue;
      const from = e === me ? Math.hypot(x, z) : e.perch ? 45 : Math.hypot(e.x - HILL.x - x, e.z - z);
      const at = t + (from + WAVE_CREST) / WAVE_SPEED + Math.random() * 0.07;
      e.due.push({ at, power: power / (1 + from / 70) });
    }
  };

  /** The whole programme. */
  const party = (x, z) => {
    push(x, z, 1);
    // some of the flowers lose a blossom as soon as the wave gets there; it flies outwards, not into the avatar's face
    for (const e of flowers)
      if (!e.hidden && Math.random() < 0.8 && !air.crowded())
        air.petal(e.colour, e.x, e.sy - 4, {
          vx: Math.sign(e.x - HILL.x) * between(6, 34),
          age: -Math.hypot(e.x - HILL.x - x, e.z - z) / WAVE_SPEED,
        });
    orchard.shake = 1;
    if (!dog.togo) dog.dir = Math.random() < 0.5 ? 1 : -1;
    dog.togo = Math.min(dog.togo + TAU, TAU * 3);
    dog.away = false;
    if (!trophy) return;
    [rooster.wish, rooster.next] = [CROW, t + 1.1];
    for (const e of [cow, sheep, pig]) [e.wish, e.next] = [DANCE, t + between(1.1, 1.4)];
  };

  /** Who stands where somebody has tapped: the nearest, and small ones first. */
  const whoIsAt = (x, y) => {
    let found = null;
    let least = 5;
    for (const e of folk) {
      if (!e.high || e.away) continue;
      const beside = Math.max(0, Math.abs(x - e.x) - (e.wide || e.high) / 2);
      const low = e.sy - (e.hidden ? 9 : 0); // of whoever is behind the hill, one only sees what is above it
      const off = Math.hypot(beside, Math.max(0, y - low, e.sy - e.y - e.high - y));
      const score = off + ((e.wide || e.high) * e.high) / 200;
      if (score < least) [found, least] = [e, score];
    }
    return found;
  };

  /* ---- one step: everything returns when it has something to do next, in seconds of our clock ---- */

  /** In the air, or about to be. */
  const hop = (e, dt) => {
    while (e.due.length && e.due[0].at <= t) {
      const { power } = e.due.shift();
      kick(e, power);
      if (e === me) e.lean = between(-9, 9);
      else if (power > 0.45 && e.high > 9 && Math.random() < 0.6) air.heart(e);
    }
    if (e.y > 0 || e.vy > 0) {
      const { pull, again } = HOPS[e.kind];
      e.vy -= pull * dt;
      e.y += e.vy * dt;
      e.roll += e.rolls * dt;
      if (e.y > 0) return t;
      const speed = -e.vy;
      e.vy = again && speed > 24 ? speed * again : 0;
      e.y = e.roll = e.rolls = 0;
      if (e === me) {
        e.vs += speed * 0.11;
        if (speed > 40) air.crumbs(HILL.x, FEET - 1, 5, HAY);
      } else {
        e.flat = Math.min(1, speed / 60);
        if (e.wide > 12) air.crumbs(e.x, e.sy, 3, TURF, 0.7);
      }
      return t;
    }
    return e.due.length ? t : Infinity;
  };

  /** Pass the time. */
  const pass = (e) => {
    if (e.act && pictureNo(e) >= e.act.n) {
      e.act = null;
      e.next = t + between(1.2, 5) * (trophy ? 2.2 : 1);
    }
    if (!e.act && t >= e.next) {
      play(e, e.wish || oneOf(PASTIMES[e.kind]));
      e.wish = null;
    }
    return e.act ? e.act.from + (pictureNo(e) + 1) * e.act.per : e.next;
  };

  /** The dog, around the hill. */
  const run = (dt) => {
    dog.speed += ((dog.togo > 1 ? LAP : LAP * 0.7) - dog.speed) * Math.min(1, dt * 7);
    dog.togo -= (dog.speed * dt) / (dog.f * HILL.r);
    dog.way += dog.speed * dt;
    dog.walk = dog.way / 4;
    dog.a = deg(270) - dog.dir * dog.togo;
    dog.look = dog.a + dog.dir * deg(90);
    if (dog.togo <= 0) {
      dog.togo = dog.speed = 0;
      dog.away = true;
    }
    settle(dog);
    if (dog.z > 0 && Math.random() < dt * 14) air.crumbs(dog.x - (dog.left ? -7 : 7), dog.sy, 1, DUST);
    return t;
  };

  /** The hill goes with the finger, and swings back when that lets go. */
  const swing = (dt) => {
    if (held) {
      const now = clamp(pulled / Math.max(dt, 0.001), -MAX_SPIN, MAX_SPIN);
      spin += (now - spin) * Math.min(1, dt * 14);
      pulled = 0;
      return t;
    }
    if (!turn && !spin) return Infinity;
    spin += (-PENDULUM * Math.sin(turn) - RUB * spin) * dt;
    turn += spin * dt;
    if (Math.abs(spin) < 0.03 && Math.abs(Math.sin(turn)) < 0.006 && Math.cos(turn) > 0) turn = spin = 0;
    return t;
  };

  /** The avatar on its springy hay. */
  const bounce = (dt) => {
    const when = hop(me, dt);
    me.vs += (-420 * me.s - 17 * me.vs) * dt;
    me.s += me.vs * dt;
    if (Math.abs(me.s) < 0.01 && Math.abs(me.vs) < 0.2) me.s = me.vs = 0;
    // in the air it leans to one side, and when the hill turns it has to hold on
    const lean = (me.y > 0 ? me.lean : 0) + clamp(spin * 0.8, -9, 9);
    me.tilt += (lean - me.tilt) * Math.min(1, dt * (me.y > 0 ? 7 : 14));
    if (!me.y && Math.abs(me.tilt) < 0.2) me.tilt = 0;
    return me.s || me.vs || me.tilt ? t : when;
  };

  /** @returns {number} In how many seconds there is something to paint again. */
  const step = (dt) => {
    if (waves.length) waves = waves.filter((w) => t - w.at < WAVE_LIFE);
    air.step(dt);
    let soon = Math.min(swing(dt), bounce(dt), dog.togo > 0 ? run(dt) : Infinity);
    // (from the end, because somebody may leave meanwhile)
    for (let i = folk.length - 1; i >= 0; i--) {
      const e = folk[i];
      if (!e) continue;
      if (HOPS[e.kind] && !e.free) soon = Math.min(soon, hop(e, dt));
      if (e.live) soon = Math.min(soon, e.live(dt, t));
      if (PASTIMES[e.kind] && !e.y && !e.free && e.walk == null) soon = Math.min(soon, pass(e));
      if (e.flat || e.shake) {
        e.flat = Math.max(0, e.flat - dt * 7);
        if (e.shake) e.shake = Math.max(0, e.shake - dt * 1.6);
        soon = t;
      }
    }
    return waves.length || air.busy() || t < windy ? 0 : soon - t;
  };

  /* ---- the loop ---- */

  let due = 0; // when somebody moves again
  const next = () => (raf = requestAnimationFrame(tick));
  function tick(now) {
    raf = 0;
    const dt = clamp((now - last) / 1000, 0, 0.06);
    last = now;
    t = now / 1000;
    const calm = t < due;
    const rest = step(dt);
    due = t + rest;
    if (!calm || night) draw(calm);
    // fireflies take their time: twenty pictures a second will do
    const pause = Math.min(rest, night ? 0.05 : 60);
    // (a little earlier: the frame that comes after that is the one that is meant)
    if (pause > 0.02) timer = setTimeout(next, pause * 1000 - 10);
    else next();
  }
  /** Something has happened: go on right now. */
  const wake = () => {
    due = 0;
    if (still || raf) return;
    clearTimeout(timer);
    last = performance.now();
    next();
  };

  dress();
  const life = trophy
    ? null
    : createLife(
        { cow, sheep, pig, hen, orchard, dog, pond: [deg(POND[0]), POND[1]] },
        { ...air, add, drop, settle, kick, play, now: () => t },
      );
  if (gold) {
    // now and then it glints
    let glint = t + between(1, 3);
    gold.live = () => {
      if (t > glint) {
        air.sparkle(gold);
        glint = t + between(2.5, 6);
      }
      return glint;
    };
  }
  moth.live();
  draw();
  wake();

  // by day and by night it looks different
  const watcher = new MutationObserver(() => {
    if (night === isNight()) return;
    dress();
    moth.live();
    draw();
    wake();
  });
  watcher.observe(document.documentElement, { attributeFilter: ["class"] });

  return {
    tap(x, y) {
      if (still) return;
      t = performance.now() / 1000;
      const hit = x != null && whoIsAt(x, y);
      const power = hit ? life?.touch(hit) : 0;
      if (power) push(hit.x - HILL.x, hit.z, power);
      else if (x != null) party(clamp(x - HILL.x, -28, 28), clamp((y - 61) / FLAT, -14, 26));
      else party(0, 0);
      wake();
    },
    roll(dx) {
      if (still) return;
      held = true;
      // what is in front goes with the finger
      pulled -= dx / HILL.r;
      turn -= dx / HILL.r;
      wake();
    },
    letGo() {
      held = false;
      wake();
    },
    stop() {
      cancelAnimationFrame(raf);
      clearTimeout(timer);
      watcher.disconnect();
    },
  };
}
