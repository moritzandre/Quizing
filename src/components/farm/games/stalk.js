/* ====================================================================
   BEANSTALKS — what they are made of
   --------------------------------------------------------------------
   Framework-free. Two shoots that wind around each other, heart-shaped
   leaves in every position between folded and spread, tendrils, blossoms,
   pods and pots. Everything is painted once and then only stamped. Light
   comes from the left. Lengths are art pixels.
   ==================================================================== */

import { TAU, box, makeCanvas, withOutline } from "../../scene/pixelTools.js";

/** No two plants are quite the same green: light → dark, and the line around it. */
const GREENS = [
  ["#dcf08a", "#9ed653", "#5fae3f", "#37803a", "#1c4a2b"],
  ["#ecf07e", "#bdd64c", "#7fa838", "#4c7a30", "#294a24"],
  ["#c8f2a4", "#7fd06a", "#45a556", "#2a7749", "#154634"],
];
const LINE = 4;

/** After so many pixels a shoot has gone once around the other one. */
export const PERIOD = 32;
/** A stalk is drawn in pieces this high, each a little beside the other: that is how it bends. */
export const STRIP = 2;
/** From the tender end down to the ground: how thick each of the two shoots is, and how far apart they are. */
const GIRTH = [
  [1.5, 0.5],
  [1.9, 1.2],
  [2.3, 1.7],
  [2.9, 2.2],
];

// Everything there is, painted when it is first needed. (By numbers: they are looked up hundreds of times a frame.)
const vines = [];
const leaves = [];
const tendrils = [];
const curls = [];

function paintVine([r, swing], tones) {
  const w = Math.ceil((r + swing) * 2) + 2;
  const canvas = makeCanvas(w, PERIOD * 3);
  const ctx = canvas.getContext("2d");
  for (let y = 0; y < PERIOD * 3; y++) {
    const a = (y / PERIOD) * TAU;
    const near = Math.cos(a) > 0 ? 1 : -1;
    const back = w / 2 - Math.sin(a) * swing * near;
    const front = w / 2 + Math.sin(a) * swing * near;
    for (let x = Math.round(back - r); x < Math.round(back + r); x++)
      box(ctx, x, y, 1, 1, Math.abs(x + 0.5 - front) < r + 1 ? tones[LINE] : tones[x + 0.5 < back ? 2 : 3]);
    for (let x = Math.round(front - r); x < Math.round(front + r); x++) {
      const f = (x + 0.5 - front) / r;
      const glint = (y * near + 64) % 8 < 3 ? 0 : 1; // the light catches it here and there
      box(ctx, x, y, 1, 1, tones[f < -0.3 ? glint : f < 0.35 ? 1 : f < 0.7 ? 2 : 3]);
    }
  }
  const lined = withOutline(canvas, tones[LINE]);
  const tile = makeCanvas(lined.width, PERIOD + STRIP);
  tile.getContext("2d").drawImage(lined, 0, -PERIOD - 1);
  return tile;
}

/** One turn of the two shoots; its rows go on for ever. */
export const vineOf = (tone, girth) => (vines[tone * 4 + girth] ??= paintVine(GIRTH[girth], GREENS[tone]));

/** Leaves unfold from pointing up (the first) to hanging down a little (the last). */
const POSES = [-1.4, -1.12, -0.84, -0.58, -0.34, -0.12, 0.1, 0.32];
export const SPREAD = POSES.length - 1;
/** How long the leaves are: a bud, a young one, a grown one, one to sit on. */
const LENGTHS = [6, 10, 13, 17];

function paintLeaf(len, angle, tones) {
  const S = len + 2;
  const canvas = makeCanvas(S * 2, S * 2);
  const ctx = canvas.getContext("2d");
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  for (let y = 0; y < S * 2; y++)
    for (let x = 0; x < S * 2; x++) {
      const [dx, dy] = [x + 0.5 - S, y + 0.5 - S];
      const u = dx * cos + dy * sin;
      const v = dy * cos - dx * sin;
      const s = (u - 2) / (len - 2);
      if (s <= 0 && u > -0.5 && Math.abs(v) < 0.8) box(ctx, x, y, 1, 1, tones[2]); // what it hangs on
      if (s <= 0 || s > 1) continue;
      // like a heart: broad where it begins, pointed at its end
      const half =
        len *
        0.4 *
        (s < 0.26 ? Math.sqrt(1 - ((0.26 - s) / 0.26) ** 2) : Math.cos(((s - 0.26) / 0.74) * (Math.PI / 2)) ** 0.85);
      if (Math.abs(v) > half) continue;
      const rib = Math.abs(v) < 0.55 && s < 0.8;
      const vein = len > 7 && (u + Math.abs(v) * 0.8) % 3.6 < 0.9 && Math.abs(v) > 0.6;
      const lower = v > 0 ? 1 : 0; // the half that looks up is lit
      const edge = v / half > 0.62 ? 1 : v / half < -0.66 && s < 0.7 ? -1 : 0;
      box(ctx, x, y, 1, 1, tones[rib ? 0 : Math.max(0, Math.min(3, 1 + lower + edge + (vein ? 1 : 0)))]);
    }
  return withOutline(canvas, tones[LINE]);
}

/** Something that looks the other way. */
const mirrored = (picture) => {
  const canvas = makeCanvas(picture.width, picture.height);
  const ctx = canvas.getContext("2d");
  ctx.scale(-1, 1);
  ctx.drawImage(picture, -picture.width, 0);
  return canvas;
};

/**
 * A leaf. It grows out of the middle of the picture.
 * @param {number} tone Which green.
 * @param {number} size 0 = a bud … 3 = one to sit on.
 * @param {number} pose 0 = still folded up … SPREAD = it hangs down a little.
 * @param {number} side −1 = to the left, 1 = to the right.
 */
export const leafOf = (tone, size, pose, side) =>
  (leaves[((tone * 4 + size) * 8 + pose) * 2 + (side < 0 ? 1 : 0)] ??=
    side < 0 ? mirrored(leafOf(tone, size, pose, 1)) : paintLeaf(LENGTHS[size], POSES[pose], GREENS[tone]));

/** From rolled up (0) to stretched out: how far a tendril reaches. */
export const REACH = 5;

function paintTendril(pose, tones) {
  const S = 21;
  const canvas = makeCanvas(S * 2, S * 2);
  const ctx = canvas.getContext("2d");
  const f = pose / REACH;
  const steps = 80;
  const len = 15 + f * 8;
  let [x, y] = [S + 0.5, S + 0.5];
  for (let i = 0; i <= steps; i++) {
    // the farther out, the tighter it curls
    const s = i / steps;
    const angle = -1.1 + f * 0.75 - (6.4 - f * 1.5) * s ** 2.2;
    box(ctx, Math.floor(x), Math.floor(y), 1, 1, tones[s < 0.35 ? 1 : 0]);
    x += (Math.cos(angle) * len) / steps;
    y += (Math.sin(angle) * len) / steps;
  }
  return withOutline(canvas, tones[LINE]);
}

/** A tendril, which looks for something to hold on to. It grows out of the middle of the picture, like the leaves. */
export const tendrilOf = (tone, pose, side) =>
  (tendrils[(tone * 8 + pose) * 2 + (side < 0 ? 1 : 0)] ??=
    side < 0 ? mirrored(tendrilOf(tone, pose, 1)) : paintTendril(pose, GREENS[tone]));

/** The end of a shoot leans to the left (0) … to the right. */
export const LEAN = 4;
/** Where its picture goes, seen from the leaf it grows beside. */
export const CURL = { x: 5, y: -22 };

function paintCurl(lean, tones) {
  const canvas = makeCanvas(17, 25);
  const ctx = canvas.getContext("2d");
  for (const edge of [1, 0])
    for (let s = 0; s <= 1; s += 0.035) {
      let x = 7 + Math.sin(s * 3) * 2 + lean * s;
      let y = -s * 34;
      if (s > 0.5) {
        const turn = (s - 0.5) * 10.4;
        const r = 3.4 * (1.65 - s * 1.3);
        x = 12.4 + lean * 0.6 - Math.cos(turn) * r;
        y = -17 - Math.sin(turn) * r;
      }
      const size = 2 + edge * 2;
      box(ctx, Math.round(x) - CURL.x - edge, Math.round(y) - CURL.y - edge, size, size, tones[edge ? LINE : 1]);
    }
  return canvas;
}

/** What they hold on to: the end of the shoot, which is still curled up. */
export const curlOf = (tone, lean) => (curls[tone * 8 + lean] ??= paintCurl((lean / LEAN) * 2.4 - 1.2, GREENS[tone]));

/**
 * Paint everything there is in one green beforehand, so that nothing has to be painted while they grow.
 * @returns {boolean} true: that's all.
 */
export function prepare(tone) {
  for (let girth = 0; girth < GIRTH.length; girth++) vineOf(tone, girth);
  for (let lean = 0; lean <= LEAN; lean++) curlOf(tone, lean);
  for (const side of [1, -1]) {
    for (let pose = 0; pose <= REACH; pose++) tendrilOf(tone, pose, side);
    for (let size = 0; size < LENGTHS.length; size++)
      for (let pose = 0; pose <= SPREAD; pose++) leafOf(tone, size, pose, side);
  }
  return true;
}

/** The colour a stalk is drawn with where it is only a line. */
export const shootOf = (tone) => GREENS[tone];

/** Blossoms and buds in the player's colour (T, t, L). */
// prettier-ignore
export const BLOSSOM = [
  " TT TT ",
  "TLTtLTt",
  "TTTYTTt",
  " tYWYt ",
  "TTTYTTt",
  "TLTtTTt",
  " Tt Tt ",
];
// prettier-ignore
export const BUD = [
  " T ",
  "TLT",
  "TTt",
  "GTG",
  " G ",
];

// a pod with fat beans in it
// prettier-ignore
export const POD = [
  "  g ",
  " gG ",
  " EGg",
  "EGGg",
  "EGGg",
  " EGg",
  "EGGg",
  "EGGg",
  " EGg",
  "EGGg",
  "EGGg",
  " GG ",
  " g  ",
];

/** A flower pot with a band in the player's colour; the bean is in there. */
// prettier-ignore
export const POT = [
  "  ssSsssSsssSsss  ",
  " OPPPPPPPPPPPPOOo ",
  " OPOOOOOOOOOOOOoo ",
  " oooooooooooooooo ",
  "  OPOOOOOOOOOOoo  ",
  "  TLTTLTTLTTLTtt  ",
  "  TTTTTTTTTTTTtt  ",
  "  TLTTLTTLTTLTtt  ",
  "  OPOOOOOOOOOOoo  ",
  "   OPOOOOOOOOoo   ",
  "   OPOOOOOOOOoo   ",
  "    oooooooooo    ",
];
export const CLAY = {
  O: "#dd7f4c",
  P: "#f7b07a",
  o: "#a4532f",
  S: "#7a5233",
  s: "#5b3a22",
  G: "#5fae3f",
  g: "#37803a",
  E: "#b9e070",
  Y: "#ffd34a",
  W: "#fffaf0",
};
