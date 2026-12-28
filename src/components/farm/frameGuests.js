/* ====================================================================
   FRAME GUESTS — who lives on the picture frame on the barn wall
   --------------------------------------------------------------------
   Framework-free. A cat lies on the upper beam and lets its tail hang down,
   and a snail is on its way to somewhere. By day a bee looks after the
   blossoms, by night the fireflies come out. Their drawings are rows of
   letters, one letter per pixel.
   ==================================================================== */

import { clamp, smooth } from "../scene/pixelTools.js";
import { BEAM, NOON, OUT, UP, kept, lay, lightAt, mirrored, outline, print, sheet, stamp, tint } from "./frameTools.js";

const TOP = -BEAM - 1; // whoever stands on the upper beam has its feet here
const picture = kept();

/* ---- cat ---- */

// prettier-ignore
const COAT = {
  1: "#ffcf85", 2: "#f49d45", 3: "#cf762c", s: "#dc7b2f", S: "#b75d1f",
  w: "#fffaf0", v: "#f4e4cc", u: "#cfb797",
  p: "#ffb3a4", q: "#e8857a", k: "#5e2d0e",
  e: "#c6e667", E: "#2b180e",
};

// prettier-ignore
const BODY = {
  loaf: [
    "      111s1111      ",
    "   111S1111S111s1   ",
    "  1112S1222S222S211 ",
    " 11222S2222S222S2221",
    "11S222S2222S222S2222",
    "12S22222222222222S23",
    "12222222222222222S33",
    "2222233333222wwww333",
    " vwwvv33333 vwwwwvv ",
  ],
  // it has just breathed in
  breath: [
    "     1111s11111     ",
    "   111S1111S111s11  ",
    " 11112S1222S222S2211",
    "111222S2222S222S2221",
    "11S222S2222S222S2222",
    "12S22222222222222S23",
    "12222222222222222S33",
    "2222233333222wwww333",
    " vwwvv33333 vwwwwvv ",
  ],
  // its front down on the wood, its back as high as it gets
  stretch: [
    "                1111s11 ",
    "             111S1111S21",
    "           11S1222S22S22",
    "         111S222S222S223",
    "       1111S222S22222S23",
    "      111S2222S22222 223",
    "     11122222222     223",
    "    111222222233     123",
    "111112222222333      122",
    "wwwww222333          wwv",
  ],
  sit: [
    "   1wwww2    ",
    "  112wwww2   ",
    " 11S2wwww2S2 ",
    " 1222wwwv222 ",
    "11S22wwvv2S23",
    "122222wv22223",
    "12S22wwv22S33",
    "1222wwwvv2233",
    " vwwwvwwwuvv ",
  ],
};
// prettier-ignore
const HEAD = {
  up: [
    " 1     1 ",
    " 12   22 ",
    " 1p1S1p2 ",
    "112SSS122",
    "11eE1eE23",
    "12eE2eE23",
    "13wwqww33",
    "  wvkvw  ",
    "   uvu   ",
  ],
  shut: [
    " 1     1 ",
    " 12   22 ",
    " 1p1S1p2 ",
    "112SSS122",
    "111111123",
    "12kk2kk23",
    "13wwqww33",
    "  wvkvw  ",
    "   uvu   ",
  ],
  // the ear on this side has heard something
  twitch: [
    "       1 ",
    "11    22 ",
    "1pp1S1p2 ",
    " 12SSS122",
    "111111123",
    "12kk2kk23",
    "13wwqww33",
    "  wvkvw  ",
    "   uvu   ",
  ],
  // it looks down at the picture
  down: [
    " 1     1 ",
    " 12   22 ",
    " 1p1S1p2 ",
    "112SSS122",
    "111111123",
    "12eE2eE23",
    "13wwqww33",
    "  wvkvw  ",
    "   uvu   ",
  ],
};
/** Which body, which head and where; `x` = how far the body is to the right of its place; `tail` = where that begins. */
const POSES = {
  sleep: { body: "loaf", head: "shut", at: [-3, 1], x: 0, tail: [8.5, -12.5] },
  breath: { body: "breath", head: "shut", at: [-3, 1], x: 0, tail: [8.5, -12.5] },
  twitch: { body: "loaf", head: "twitch", at: [-3, 1], x: 0, tail: [8.5, -12.5] },
  awake: { body: "loaf", head: "up", at: [-3, -3], x: 0, tail: [8.5, -12.5] },
  blink: { body: "loaf", head: "shut", at: [-3, -3], x: 0, tail: [8.5, -12.5] },
  down: { body: "loaf", head: "down", at: [-3, -2], x: 0, tail: [8.5, -12.5] },
  stretch: { body: "stretch", head: "shut", at: [2, 1], x: -2, tail: [10.5, -18.5] },
  sit: { body: "sit", head: "up", at: [2, -5], x: 4, tail: [6, -11.5] },
  smile: { body: "sit", head: "shut", at: [2, -5], x: 4, tail: [6, -11.5] },
};

/**
 * A picture of the cat; its 0/0 is the middle of it, at its feet.
 * @param {string} pose One of POSES.
 * @param {{night: boolean, glow: number}} light
 */
const cat = (pose, light) =>
  picture(pose, light, () => {
    const { body, head, at, x } = POSES[pose];
    const s = sheet(32, 21, 14, 18);
    const [left, top] = [x - 10, 1 - BODY[body].length];
    print(s, BODY[body], left, top, COAT);
    outline(s);
    const face = sheet(11, 11, 1, 1);
    print(face, HEAD[head], 0, 0, COAT);
    lay(s, outline(face), left + at[0], top + at[1]);
    return s;
  });

const LONG = 14; // so many pixels of tail
const tailX = new Int16Array(LONG);
const tailY = new Int16Array(LONG);
/**
 * Its tail. While it sleeps, the tip is rolled up, so that it hangs in front of the wood and not of the picture.
 * `lift` = 1 when it stands up, `life` = how much the cat is awake: the more, the more it swings.
 */
function drawTail(ctx, x, y, t, lift, life, light) {
  const swing = Math.sin(t * 0.9) * 0.16 * (1 - life) + Math.sin(t * 2.3) * 0.5 * life;
  const roll = 2.7 + Math.sin(t * 0.7) * 0.25 - life * (1.3 + Math.sin(t * 2.3 + 1) * 1.1);
  for (let k = 0; k < LONG; k++) {
    const f = Math.max(0, (k - 4) / (LONG - 5));
    // over the edge and down, or up into the air, bent like a walking stick
    const hangs = 0.35 + Math.min(1, k / 4) * (Math.PI / 2 - 0.35) + swing * f - roll * smooth(0.2, 1, f);
    const stands = -1.45 + 2.7 * smooth(2, 11, k) + 0.3 * Math.sin(t * 3 + k * 0.4) * f;
    const a = hangs + (stands - hangs) * lift;
    tailX[k] = Math.round(x);
    tailY[k] = Math.max(1 - UP, Math.round(y));
    x += Math.cos(a);
    y += Math.sin(a);
  }
  ctx.fillStyle = tint("#43200c", light);
  for (let k = 0; k < LONG; k++) ctx.fillRect(tailX[k] - 1, tailY[k] - 1, 4, 4);
  for (let k = 0; k < LONG; k++) {
    const dark = k % 5 > 2 || k > LONG - 3;
    ctx.fillStyle = tint(dark ? COAT.S : COAT[2], light);
    ctx.fillRect(tailX[k], tailY[k], 2, 2);
    if (dark) continue;
    ctx.fillStyle = tint(COAT[1], light);
    ctx.fillRect(tailX[k], tailY[k], 1, 1);
  }
}

/** Always the same for the same number, somewhere between 0 and 1. */
const chance = (n) => Math.abs((Math.sin(n * 127.1) * 43758.5453) % 1);

/**
 * The cat on the upper beam. It sleeps, twitches an ear now and then, wakes up when somebody buzzes, and has a good
 * stretch when the answer is out.
 * @param {number} W Width of the picture.
 * @param {number} x Where the middle of it lies.
 * @returns {(ctx: CanvasRenderingContext2D, t: number, night: boolean, since: number, buzz: number) => void} `since`
 *   = seconds since the answer is out, `buzz` = since somebody has buzzed.
 */
export function createCat(W, x) {
  const poseAt = (t, since, buzz) => {
    if (since >= 0) {
      if (since < 0.35) return "awake";
      if (since < 0.6) return "blink";
      if (since < 1.9) return "stretch";
      // it looks at everybody for a while, then it closes its eyes again
      const at = t % 7;
      return at > 4.6 && (at < 6 || at % 0.5 < 0.42) ? "sit" : "smile";
    }
    if (buzz < 4.6) {
      if (buzz < 0.12) return "twitch";
      if (buzz > 4.2 || (buzz > 1.7 && buzz < 1.85)) return "blink";
      return buzz > 2.4 ? "down" : "awake";
    }
    const at = t % 5.3;
    if (chance(Math.floor(t / 5.3)) > 0.4 && ((at > 2 && at < 2.12) || (at > 2.24 && at < 2.36))) return "twitch";
    return (t + 1.2) % 3.4 < 1.5 ? "breath" : "sleep";
  };
  return (ctx, t, night, since, buzz) => {
    const pose = poseAt(t, since, buzz);
    const { tail } = POSES[pose];
    const light = lightAt(W, x, TOP - 5, night);
    const lift = since < 0 ? 0 : smooth(0.5, 0.75, since) - smooth(1.8, 2, since);
    const awake = smooth(0.05, 0.5, buzz) - smooth(4.2, 5.2, buzz);
    drawTail(ctx, x + tail[0], tail[1] + 1, t, lift, Math.max(awake, 0.5 * smooth(0, 0.5, since)), light);
    // stretching, it trembles with pleasure
    const shiver = pose === "stretch" && since > 1 && since < 1.6 ? Math.round(Math.sin(t * 40) * 0.6) : 0;
    stamp(ctx, cat(pose, light), x + shiver, TOP + 1); // so deep it lies on the wood
  };
}

/* ---- snail ---- */

const SHELL = { 1: "#ffe3a8", 2: "#f0b765", 3: "#d98d42", 4: "#a86030" };
// prettier-ignore
const HOUSE = [
  "   1122  ",
  " 11222233",
  " 12334423",
  "112312243",
  "122431243",
  "122344243",
  " 22233433",
  "   33333 ",
];
const SKIN = { a: "#fbf0c6", b: "#e2cf92", c: "#b3a065", o: "#fffdf0" };
/** Its foot, stretched out and drawn together. */
// prettier-ignore
const FOOT = [
  [
    "           aabb",
    "          aabb ",
    "          aabc ",
    "aab     bbbbc  ",
    " aabbbbbbbbc   ",
  ],
  [
    "               ",
    "          aabb ",
    "          abbc ",
    " aab    bbbbc  ",
    "  aabbbbbbbc   ",
  ],
];
const FEELERS = [
  ["            o o", "            a b", "            a b"],
  ["               ", "           o o ", "           a b "],
];
/**
 * The snail; its 0/0 is the left end of its foot.
 * @param {number} i 0 = stretched out, 1 = drawn together, 2 = at home.
 * @param {boolean} left It is on its way to the left. (The light comes from the same side all the same.)
 * @param {{night: boolean, glow: number}} light
 */
const snail = (i, left, light) =>
  picture(`snail ${i} ${left}`, light, () => {
    const s = sheet(17, 11, 1, 9);
    const turned = (rows) => (left ? mirrored(rows) : rows);
    if (i < 2) print(s, turned(FOOT[i]), 0, -4, SKIN);
    print(s, HOUSE, left ? 6 : 0, i < 2 ? -8 : -7, SHELL);
    outline(s);
    if (i < 2) print(s, turned(FEELERS[i]), 0, -7, SKIN); // too thin for a line around them
    return s;
  });

/**
 * A snail that goes to and fro on the upper beam, and the trail it leaves.
 * @param {number} W Width of the picture.
 * @param {number} from The place of its tail, at the one end …
 * @param {number} to … and at the other.
 * @returns {(ctx: CanvasRenderingContext2D, t: number, dt: number, night: boolean, buzz: number, cold: boolean) => void}
 */
export function createSnail(W, from, to) {
  const wet = new Float32Array(Math.ceil(to - from) + 17).fill(-99); // when it was where
  let way = (to - from) * 0.45;
  let left = false;
  let home = 0; // for so many more seconds it won't come out
  let was = 0;
  for (let i = 0; i < way; i++) wet[i] = (i - way) / 1.7;
  return (ctx, t, dt, night, buzz, cold) => {
    const creeps = t % 1.1 < 0.6;
    if (buzz < was || cold) home = 2.6; // how loud they are! (And in winter it doesn't come out at all.)
    was = buzz;
    if (home > 0) home -= dt;
    else {
      if (creeps) way += dt * (left ? -2.9 : 2.9);
      if (way < 0 || way > to - from) {
        // the end of the world: it thinks it over, and turns around
        way = clamp(way, 0, to - from);
        home = 2;
        left = !left;
      }
      wet[Math.round(way) + 7] = t;
    }
    const x = Math.round(from + way);
    const light = lightAt(W, x + 7, TOP, night);
    for (let i = 0; i < wet.length; i++) {
      const age = t - wet[i];
      if (age > 13 || (i * 5) % 7 < age / 2.4) continue; // it dries up in spots
      const shines = Math.sin(t * 2.2 + i * 1.9) > 0.72;
      ctx.fillStyle = shines ? "#ffffff" : tint(i % 3 ? "#f3e6c4" : "#d6f1ee", light);
      ctx.fillRect(from + i, -BEAM, 1, 1);
    }
    stamp(ctx, snail(home > 0 ? 2 : creeps ? 0 : 1, left, light), x, TOP);
  };
}

/* ---- in the air ---- */

const WINGS = { w: "#ffffff", W: "#cfeef2", y: "#ffd23e", Y: "#ffec8a", K: "#4a2a12", E: "#2b180e" };
// prettier-ignore
const BEE = [
  [
    " ww    ",
    " wwW   ",
    " YKYKy ",
    " KyKyyE",
    "  KyK  ",
  ],
  [
    "       ",
    "wwW    ",
    " wYKYy ",
    " KyKyyE",
    "  KyK  ",
  ],
];
const bee = (i, left) =>
  picture(`bee ${i} ${left}`, NOON, () => {
    const s = sheet(9, 7, 4, 3);
    print(s, left ? mirrored(BEE[i]) : BEE[i], -3, -2, WINGS);
    return outline(s);
  });

/** A firefly; `shine` = how bright it is, 0 … 1. */
function drawSpark(ctx, x, y, shine) {
  ctx.fillStyle = "#d9f56a";
  ctx.globalAlpha = 0.3 * shine;
  ctx.fillRect(x - 1, y, 3, 1);
  ctx.fillRect(x, y - 1, 1, 3);
  ctx.globalAlpha = Math.min(1, shine * 1.6);
  ctx.fillStyle = "#fbffc4";
  ctx.fillRect(x, y, 1, 1);
  ctx.globalAlpha = 1;
}

/**
 * By day a bee that visits one open blossom after the other, always along the frame and never in front of the
 * picture; by night fireflies.
 * @param {number} W Size of the picture.
 * @param {number} H
 * @param {object} plant One that createPlant has made.
 * @returns {(ctx: CanvasRenderingContext2D, t: number, dt: number, night: boolean) => void}
 */
export function createVisitors(W, H, plant) {
  let at = 0; // where along the frame the bee is
  let goal = null;
  let stay = 0;
  let left = false;
  const over = (s, out) => plant.beside(plant.pointAt(s), out);
  // whoever is `r` pixels large keeps so far away from where the wall ends
  const sideways = (x, r) => Math.round(clamp(x, r - OUT, W + OUT - 1 - r));
  const upwards = (y, r) => Math.round(Math.max(y, r - UP));
  const fireflies = (ctx, t) => {
    for (let i = 0; i < 5; i++) {
      const s = Math.abs((i * 0.618 + 0.08 + t * 0.0035 * (i % 2 ? 1 : -1)) % 1) * plant.length;
      const [x, y] = over(s, 9 + Math.sin(t * 0.8 + i * 1.7) * 3);
      // near the signs they don't shine: there, a dot too many makes another number
      const shine = Math.max(0, Math.sin(t * (0.7 + i * 0.13) + i * 2.4)) ** 1.5 * smooth(H, H - 12, y);
      if (shine < 0.12) continue;
      drawSpark(ctx, sideways(x + Math.sin(t * 1.3 + i) * 2, 1), upwards(y + Math.cos(t * 1.1 + i * 3) * 2, 1), shine);
    }
  };
  return (ctx, t, dt, night) => {
    if (night) {
      fireflies(ctx, t);
      return;
    }
    const open = plant.blossoms.filter((b) => b.open >= 3);
    if (!open.length) return;
    if (!goal || goal.open < 3) goal = open[0];
    const rest = goal.s - at;
    if (Math.abs(rest) > 1) {
      const step = clamp(rest * 2.4, -44, 44) * dt;
      const [x0] = over(at, 9);
      const [x1] = over(at + Math.sign(rest), 9);
      if (Math.abs(x1 - x0) > 0.1) left = x1 < x0;
      at += clamp(step, -Math.abs(rest), Math.abs(rest));
      stay = 2.2 + goal.luck * 2.4;
    } else if ((stay -= dt) < 0) goal = open[(open.indexOf(goal) + 1) % open.length];
    // on the way it keeps to the frame, and where it wants to go it hovers over the blossom
    const near = 1 - smooth(1, 24, Math.abs(rest));
    const [wx, wy] = over(at, 9);
    const x = wx + (goal.x - wx + 1 + Math.sin(t * 1.9) * 2) * near + Math.sin(t * 5) * (1 - near) * 1.5;
    const y = wy + (goal.y - wy - 5 + Math.sin(t * 3.1) * 1.6) * near + Math.sin(t * 7) * (1 - near) * 1.5;
    stamp(ctx, bee(Math.floor(t * 18) % 2, left), sideways(x, 4), upwards(y, 3));
  };
}
