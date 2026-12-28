/* ====================================================================
   MINE ART — who digs for treasure, and with what
   --------------------------------------------------------------------
   Framework-free. Bodies with their pickaxes (the faces are the avatars),
   carts, gems, the trapdoors in the meadow, a swim ring, a bat, the mole in
   all situations of its life, and the light of the lanterns.
   Everything is lit: down here only what is near a lantern can be seen.
   ==================================================================== */

import { bayer } from "../../pixelArt.js";
import { shade } from "../../pixelSprites.js";
import {
  box,
  clamp,
  makeCanvas,
  pack,
  paintPixels,
  rasterise,
  smooth,
  stamp,
  withOutline,
} from "../../scene/pixelTools.js";
import { LAMP, STRAW, TIN, WOOD, atNight } from "../palette.js";
import { FANS, MOLE, PAINT } from "./fairArt.js";
import { figure } from "./figure.js";

const LINE = "#2b1a1c";
const BOOT = ["#9a6640", "#7a4b2c", "#54321e"];
const GLOVE = ["#fff3d8", "#ecd2a2", "#c79f66"];
const STEEL = [TIN[0], TIN[1], TIN[2], TIN[3]];

/** A digger's picture: how big, where the middle of the feet is, and how far above it the face. */
export const DIGGER = { w: 46, h: 48, x: 23, foot: 42, face: 17 };

/**
 * Where hands and pickaxe are: `hands`, the direction the handle points to, and what the body does. `far` = the
 * other arm reaches for the handle behind the head, `both` = it is held up with both hands, `behind` = it is carried
 * on the shoulder.
 */
const POSES = {
  stand: { hands: [29, 34], angle: -1.02, body: "stand", behind: true },
  up: { hands: [31, 26], angle: -1.12, body: "stretch", face: -1, far: true },
  high: { hands: [31, 24.5], angle: -1.36, body: "stretch", face: -2, far: true },
  swing: { hands: [14.5, 26], angle: -2.75, body: "stand", far: true, trail: true },
  hit: { hands: [18.5, 33.5], angle: 2.13, body: "crouch", face: 2 },
  pull: { hands: [21, 34], angle: 1.72, body: "crouch", face: 1 },
  lift: { hands: [28, 32.5], angle: 0.35, body: "stand" },
  cheer: { hands: [23, 13], angle: 0, body: "stretch", face: -1, both: true },
  fall: { hands: [23, 13], angle: 0, body: "fall", both: true },
  float: { hands: null, body: "none" },
};
export const POSE_NAMES = Object.keys(POSES);

/** How far down the face goes in a pose. */
export const nodOf = (pose) => POSES[pose].face || 0;

/**
 * A digger without a face: `back` belongs behind it, `front` (arms and pickaxe) in front of it.
 * @param {string} color
 * @param {string} name One of POSE_NAMES.
 */
export function paintDigger(color, name) {
  const { w, h, x, foot } = DIGGER;
  const pose = POSES[name];
  const cloth = [shade(color, 0.4), color, shade(color, -0.22), shade(color, -0.42)];
  const limb = (from, to, tones) => ({ from, to, tones });
  const bodies = {
    stand: { hip: [x, 35.5, 4.6], chest: [x, 31, 4.6], feet: [[19.6, 40.4], [26.4, 40.4]] }, // prettier-ignore
    crouch: { hip: [x + 0.6, 36.5, 5.2], chest: [x - 0.8, 33.4, 4.8], feet: [[17.6, 40.4], [28.6, 40.4]] }, // prettier-ignore
    stretch: { hip: [x, 34.8, 4.3], chest: [x + 0.4, 30, 4.4], feet: [[19.8, 40.4], [26.6, 40.4]] }, // prettier-ignore
    fall: { hip: [x, 35, 4.6], chest: [x, 31, 4.6], feet: [[16.4, 38.6], [30, 37.2]] }, // prettier-ignore
  };
  const parts = [];
  const body = bodies[pose.body];
  if (body) {
    const { hip, chest, feet } = body;
    feet.forEach(([fx, fy], k) => {
      const side = k ? 1 : -1;
      parts.push({ limbs: [limb([hip[0] + side * 2.4, hip[1] + 1, 2], [fx, fy - 1.6, 1.8], cloth.slice(1))] });
      parts.push({ limbs: [limb([fx - 0.4, fy, 1.7], [fx + side * 1.4, fy + 0.2, 1.5], BOOT)], edge: LINE });
    });
    parts.push({
      limbs: [limb(chest, hip, cloth)],
      edge: LINE,
      dots: [
        [hip[0] - 5, hip[1] - 0.5, 10, 1, BOOT[2]],
        [hip[0] - 1, hip[1] - 0.5, 2, 1, STRAW[1]],
      ],
    });
  }
  const front = [];
  const glove = (ax, ay) => ({ limbs: [limb([ax, ay, 1.9], undefined, GLOVE)], edge: LINE });
  const { hands, angle, both } = pose;
  if (hands) {
    const [hx, hy] = hands;
    const [ux, uy] = [Math.cos(angle), Math.sin(angle)];
    const [short, long] = both ? [10, 13] : [4, pose.behind ? 13 : 11];
    const end = [hx + ux * long, hy + uy * long];
    // the head of the pickaxe: two points that bend back a little
    const point = (side) => [end[0] - uy * side * 6.5 - ux * 2.4, end[1] + ux * side * 6.5 - uy * 2.4, 0.7];
    const tool = {
      limbs: [
        limb([hx - ux * short, hy - uy * short, 1], [...end, 1], [WOOD[0], WOOD[1], WOOD[3]]),
        limb([...end, 1.9], point(1), STEEL),
        limb([...end, 1.9], point(-1), STEEL),
      ],
    };
    const held = both
      ? [[x - 7.5, hy], [x + 7.5, hy]] // prettier-ignore
      : [[hx - ux * 1.5, hy - uy * 1.5], [hx + ux * 3, hy + uy * 3]]; // prettier-ignore
    if (!both && hx < x) held.reverse();
    const chest = body.chest[1];
    const arms = held.map(([ax, ay], k) => {
      const side = k ? 1 : -1;
      const shoulder = [x + side * 5, chest - (both ? 0.5 : 0)];
      const elbow = [(shoulder[0] + ax) / 2 + side * (both ? 2.5 : 1.5), (shoulder[1] + ay) / 2 + 0.5, 1.5];
      return { limbs: [limb([...shoulder, 1.7], elbow, cloth), limb(elbow, [ax, ay, 1.4], cloth)], edge: LINE };
    });
    const other = hx < x ? 1 : 0; // the arm on the far side of the handle
    if (pose.behind) {
      parts.unshift(tool);
      front.push(arms[1], glove(...held[1]));
    } else if (pose.far) {
      parts.unshift(arms[other]);
      front.push(tool, glove(...held[other]), arms[1 - other], glove(...held[1 - other]));
    } else front.push(tool, arms[0], glove(...held[0]), arms[1], glove(...held[1]));
  } else {
    // one hand on the swim ring; the other one waves for help, or just waves
    const [shoulder, elbow, hand] = [[x + 5.5, foot - 9.5, 1.7], [x + 11, foot - 12, 1.5], [x + 11.5, foot - 18]]; // prettier-ignore
    front.push(
      { limbs: [limb(shoulder, elbow, cloth), limb(elbow, [...hand, 1.4], cloth)], edge: LINE },
      glove(...hand),
    );
    front.push(glove(x - 7.5, foot - 8));
  }
  const back = figure(w, h, LINE, parts);
  const over = figure(w, h, LINE, front);
  if (pose.trail) {
    // the pickaxe is so fast that all there is to see is where it was
    const ctx = over.getContext("2d");
    const trail = makeCanvas(w, h);
    paintPixels(trail.getContext("2d"), w, h, (px, py) => {
      const [dx, dy] = [px + 0.5 - 23, py + 0.5 - 28];
      const d = Math.hypot(dx, dy * 0.94);
      const f = (-0.75 - Math.atan2(dy, dx)) / 2.1; // from the upper right over the top to the left
      if (dy > -4 || f < 0 || d > 21 || d < 21 - 7 * f) return 0;
      return bayer(px, py) < f * 1.6 ? pack(255, 247, 222, 215) : 0;
    });
    ctx.globalCompositeOperation = "destination-over";
    ctx.drawImage(trail, 0, 0);
  }
  return { back, front: over };
}

/** The lamp on everybody's hat, 5 × 5. */
export const paintLamp = () =>
  rasterise([" kkk ", "kYWYk", "kWWWk", "kYWYk", " kkk "], { k: "#6b4420", Y: LAMP[1], W: "#fffef4" });

const GEM_ROWS = ["  kkkkk  ", " kWLLMk  ", "kWWLLMMk ", "kLLLMMDk ", " kLLMDk  ", "  kLDk   ", "   kk    "];
const GEM_TONES = [
  ["#ffe1ec", "#ff7fae", "#e8447f", "#a72a62", "#5e1a3c"], // rose
  ["#e4fbff", "#7fdcf5", "#3fa8dc", "#2a6ea8", "#173e66"], // sky
  ["#ecffdc", "#9be86f", "#4fb84f", "#2d8045", "#184a2c"], // leaf
  ["#fff8d0", "#ffd84d", "#f2a52e", "#b56d1e", "#6b3b12"], // honey
  ["#f6e7ff", "#c79bf5", "#9560d8", "#6539a3", "#38205f"], // plum
];
/** Gems, 9 × 7, in five colours. */
export const paintGems = () => GEM_TONES.map(([W, L, M, D, k]) => rasterise(GEM_ROWS, { W, L, M, D, k }));
// prettier-ignore
const ODDS = [
  [" BBBBB   ", " BbBBb   ", " BBBBb   ", " BbBBb   ", " BBBBbb  ", " BBBBBBb ", " BBBBBBBb", " KKKKKKKK", " KK  KKKK"],
  [" RR   RR ", "RRR K RRR", " RRRRRRR ", " RWWWWWR ", "RWWWKWWWr", "RWWWKWWWr", "RWWWWKWWr", " RWWWWWr ", "  Rrrrr  ", " KK   KK "],
  ["  YYY     ", " YYYYY    ", " YKYYY   Y", "OOYYYY YYY", "OoYYYYYYYY", "  YYYyYYYY", " YYYYyyYYy", "  YYYYYYy ", "   yyyyy  "],
  ["    R   ", "   RR   ", "   RRR  ", "  RRRr  ", "  PPPp  ", "  KPKp  ", " WWpWWw ", " WWWWWw ", "  EWwe  ", "  EEee  ", "  KK KK "],
];
/** What else turns up in the ground: a boot, an alarm clock, a bath duck, a garden gnome. */
export const paintOdds = () => ODDS.map((rows) => withOutline(rasterise(rows, PAINT), LINE));
/** What flies about when a stone with such a gem in it breaks. */
export const gemColor = (kind) => GEM_TONES[kind % GEM_TONES.length][1];

/** A cart on a rope, 19 × 17: `back` = its handle and what is inside, `front` = its side with a band in `color`. */
export function paintCart(color) {
  const back = makeCanvas(19, 17);
  const bc = back.getContext("2d");
  const [iron, rust] = ["#8a9aa3", "#4d5a66"];
  for (let k = 0; k < 7; k++) {
    // the handle: two bars that meet at the rope
    box(bc, 9 - k, 1 + k, 1, 1, iron);
    box(bc, 9 + k, 1 + k, 1, 1, rust);
  }
  box(bc, 8, 0, 3, 3, iron);
  box(bc, 2, 7, 15, 4, "#3a2320");
  const front = makeCanvas(17, 9);
  const fc = front.getContext("2d");
  for (let y = 0; y < 9; y++) {
    const inset = y > 1 ? Math.floor((y - 1) / 3) : 0;
    box(fc, inset, y, 17 - inset * 2, 1, y % 4 === 3 ? WOOD[3] : WOOD[2]);
    box(fc, inset, y, 2, 1, WOOD[1]);
    box(fc, 15 - inset, y, 2, 1, WOOD[3]);
  }
  box(fc, 0, 0, 17, 1, iron);
  box(fc, 1, 1, 15, 1, rust);
  box(fc, 1, 4, 15, 2, color);
  box(fc, 1, 4, 5, 1, shade(color, 0.45));
  box(fc, 11, 5, 5, 1, shade(color, -0.35));
  return { back: withOutline(back, LINE), front: withOutline(front, LINE) };
}

/** A small flag on a stick, 9 × 11: here somebody was before the round. */
export function paintFlag(color) {
  const canvas = makeCanvas(9, 11);
  const ctx = canvas.getContext("2d");
  box(ctx, 0, 0, 1, 11, WOOD[1]);
  for (let y = 0; y < 5; y++) {
    const long = 7 - Math.abs(y - 2) * 2;
    box(ctx, 1, y + 1, long, 1, y < 2 ? shade(color, 0.3) : color);
  }
  return withOutline(canvas, LINE);
}

/**
 * A way down in the meadow over a shaft that is `wide`: a frame with a pulley (wide + 10 × 32, the grass at 31), and
 * its trapdoor, shut and open (wide + 4 × 14, the grass at 1). `slim` = the frame is narrower by 4, because the next
 * one stands right beside it.
 */
export function paintHatch(color, wide, night, slim) {
  const lamp = (hex) => (night ? atNight(hex) : hex);
  const wood = WOOD.map(lamp);
  const line = lamp("#3f2414");
  const long = wide + (slim ? 4 : 8);
  const mid = Math.floor(long / 2);
  const frame = makeCanvas(long, 30);
  const ctx = frame.getContext("2d");
  const post = slim ? 2 : 3;
  for (const x of [1, long - 1 - post]) {
    box(ctx, x, 5, post, 25, wood[1]);
    box(ctx, x + post - 1, 5, 1, 25, wood[x > 1 ? 3 : 2]);
  }
  for (let k = 0; k < (slim ? 0 : 5); k++) {
    box(ctx, 4 + k, 11 - k, 2, 1, wood[3]);
    box(ctx, long - 6 - k, 11 - k, 2, 1, wood[3]);
  }
  box(ctx, 0, 3, long, 3, wood[1]);
  box(ctx, 0, 3, long, 1, wood[0]);
  box(ctx, 0, 5, long, 1, wood[3]);
  // a pulley, and somebody's colour over it
  box(ctx, mid - 2, 5, 5, 5, lamp(TIN[2]));
  box(ctx, mid - 1, 6, 3, 3, lamp(TIN[1]));
  box(ctx, mid, 7, 1, 1, lamp(TIN[3]));
  box(ctx, mid, 0, 1, 3, wood[3]);
  for (let y = 0; y < 3; y++) box(ctx, mid + 1, y, 6 - y * 2, 1, lamp(color));
  const span = wide + 2;
  const doors = [false, true].map((open) => {
    const door = makeCanvas(span, 12);
    const dc = door.getContext("2d");
    if (open)
      for (const x of [0, span - 3]) {
        box(dc, x, 0, 3, 12, wood[2]);
        box(dc, x + (x ? 0 : 2), 0, 1, 12, wood[1]);
        box(dc, x, 3, 3, 1, lamp(TIN[2]));
      }
    else {
      box(dc, 0, 0, span, 3, wood[1]);
      box(dc, 0, 0, span, 1, wood[0]);
      for (let k = 3; k < span; k += 4) box(dc, k, 1, 1, 2, wood[3]);
      box(dc, Math.floor(span / 2), 0, 1, 3, wood[4]);
    }
    return withOutline(door, line);
  });
  return { frame: withOutline(frame, line), doors };
}

/** The mole's hill in the meadow, 23 × 9. */
export function paintHill(night) {
  const soil = ["#c08a5a", "#97663d", "#744a2b", "#52321d"].map((hex) => (night ? atNight(hex) : hex));
  const canvas = makeCanvas(23, 9);
  const ctx = canvas.getContext("2d");
  for (let y = 0; y < 9; y++)
    for (let x = 0; x < 23; x++) {
      const high = 9 * (1 - ((x - 11) / 11.6) ** 2) - bayer(x * 3, 1) * 1.8;
      if (9 - y > high) continue;
      const lit = (11 - x) / 24 + (9 - y) / 14 + bayer(x + y * 3, y) * 0.5;
      box(ctx, x, y, 1, 1, soil[lit > 0.75 ? 0 : lit > 0.42 ? 1 : lit > 0.05 ? 2 : 3]);
    }
  return canvas;
}

/** A swim ring with the head of a duck, 29 × 18, for somebody whose middle is at 14; the water reaches up to row 13. */
export function paintRing() {
  const duck = ["#fff0a8", "#ffd84d", "#eda52f"];
  const line = "#7a4313";
  const ring = (from, to) => ({
    limbs: Array.from({ length: 12 }, (_, k) => {
      const at = (v) => [14.5 + Math.cos(v) * 9, 10.4 + Math.sin(v) * 2.6, 2.6];
      return { from: at(from + ((to - from) * k) / 12), to: at(from + ((to - from) * (k + 1)) / 12), tones: duck };
    }),
  });
  const back = figure(29, 18, line, [ring(Math.PI, Math.PI * 2)]);
  const front = figure(29, 18, line, [
    { ...ring(0, Math.PI), dots: [[11, 11, 3, 3, "#fff8e0"], [18, 11, 3, 3, "#fff8e0"]] }, // prettier-ignore
    {
      limbs: [
        { from: [4.6, 9.5, 2.2], to: [4.4, 5, 3.3], tones: duck },
        { from: [2.2, 6, 1.2], to: [1.2, 6.2, 0.9], tones: ["#ffa04a", "#d8662a"] },
      ],
      edge: line,
      dots: [[3, 3, 2, 2, "#2b1a1c"], [3, 3, 1, 1, "#fffbe6"]], // prettier-ignore
    },
  ]);
  return { back, front };
}

// prettier-ignore
const BAT = [
  ["B         B", "BB BB BB BB".padEnd(11), "BBB VVV BBB", "BbBBVVVBBbB", " bBKVVVKBb ", "  BVVVVVB  ", "   VWVWV   ", "    VVV    ", "           "],
  ["           ", "   B   B   ", "   VV VV   ", " BBVVVVVBB ", "BbBKVVVKBbB", "BBBVVVVVBBB", "B  VWVWV  B", "    VVV    ", "           "],
  ["           ", "   B   B   ", "   VV VV   ", "   VVVVV   ", " BBKVVVKBB ", "BbBVVVVVBbB", "BbbVWVWVbbB", "BB  VVV  BB", "B         B"],
];
/** A bat that means no harm, 13 × 11, in three beats of its wings. */
export const paintBat = () =>
  BAT.map((rows) =>
    withOutline(rasterise(rows, { B: "#8d7aa8", b: "#5f4f7e", V: "#a996c4", K: "#fff3c4", W: "#fffbe6" }), "#2a2140"),
  );

const FUR = ["#93788f", "#6f5770", "#574459", "#43344a"];
const PINK = ["#ffc4cc", "#f39bab", "#cf6f86"];
const HELMET = ["#fff0a8", "#ffd24a", "#df9f2f"];
/** The mole at work, 30 × 22, digging to the left; the middle of its feet is at 17/20, its lamp at 9/5. */
export const paintMole = () =>
  [0, 1, 2, 3].map((k) => {
    const turn = (k / 4) * Math.PI * 2;
    // two shovels that go round and round, below the nose
    const paw = (phase) => {
      const [px, py] = [7 + Math.cos(turn + phase) * 3, 16.2 + Math.sin(turn + phase) * 2.6];
      return {
        limbs: [
          { from: [13, 15.5, 1.5], to: [px, py, 2.1], tones: PINK },
          { from: [px - 1.6, py - 1.4, 0.7], tones: ["#fff3e4"] },
          { from: [px - 2.2, py + 0.4, 0.7], tones: ["#fff3e4"] },
        ],
        edge: "#2e2230",
      };
    };
    const step = k % 2;
    return figure(30, 22, "#2e2230", [
      { limbs: [{ from: [25, 13, 1], to: [28.2, 10.4 + step, 0.8], tones: PINK }] },
      paw(Math.PI),
      { limbs: [{ from: [23, 18.6, 1.7], to: [20 + step * 2, 19.4, 1.5], tones: PINK }] },
      { limbs: [{ from: [20.5, 13, 6.4], to: [15, 13.4, 5.8], tones: FUR }], edge: "#2e2230" },
      {
        limbs: [
          { from: [11.5, 11.6, 4.8], tones: FUR },
          { from: [9, 12, 3.4], to: [5.4, 13, 2], tones: FUR },
        ],
        edge: "#2e2230",
        dots: [[7, 10, 3, 3, "#fffbe6"], [7, 11, 2, 2, "#1e1522"]], // prettier-ignore
      },
      { limbs: [{ from: [3.8, 12.8, 1.7], tones: PINK }], edge: "#8a3d55" },
      {
        limbs: [
          { from: [13, 8, 5], tones: HELMET, only: (x, y) => y < 8 },
          { from: [7, 8.4, 0.9], to: [18.4, 8.4, 0.9], tones: HELMET.slice(1) },
        ],
        edge: "#6b3b12",
        dots: [[8, 4, 3, 3, "#fffbe6"], [11, 4, 1, 3, HELMET[2]]], // prettier-ignore
      },
      paw(0),
    ]);
  });

/**
 * The mole looking at us, 15 × 14, with its eyes on something to the left and to the right. And on the treasure, 24 ×
 * 19, with its middle at 7: with a crown, or on holiday.
 */
export function paintMoleFace() {
  const colors = { ...PAINT, M: FUR[1], m: FUR[2], L: "#fffbe0" };
  const plain = MOLE.map((rows) => withOutline(rasterise(rows, colors), "#2e2230"));
  const kings = [0, 1].map((holiday) => {
    const king = makeCanvas(24, 19);
    const ctx = king.getContext("2d");
    ctx.drawImage(plain[1], 0, 5);
    const crown = ["Y  Y  Y", "YY Y YY", "YYYYYYY", "YRYGYRY", "yyyyyyy"];
    const gold = { Y: "#ffd34e", y: "#b56d1e", R: "#f0527c", G: "#6fe0ee" };
    if (!holiday) ctx.drawImage(withOutline(rasterise(crown, gold), "#6b3b12"), 3, 0);
    else {
      stamp(ctx, [" KKKKKKKKK ", " KWKKKKWKK ", " KKKK KKKK ", "  KK   KK  "], 2, 11, { K: "#1e1522", W: "#8fd0ea" });
      // something cold to drink
      const glass = [
        "     RR",
        "RRR R  ",
        "  RRR  ",
        " W R W ",
        " WOOOW ",
        " WOOOW ",
        " WOoOW ",
        "  WWW  ",
        "   W   ",
        "  WWW  ",
      ];
      ctx.drawImage(withOutline(rasterise(glass, { ...PAINT, W: "#d8f4ff" }), LINE), 15, 7);
    }
    return king;
  });
  return { plain, kings };
}

/** A hen, 13 × 15: at ease, and with her wings up. */
export const paintHen = () => FANS.hen.map((rows) => withOutline(rasterise(rows, PAINT), "#5a3018"));

// prettier-ignore
const LODGERS = [
  ["  kkkkkkkkk  ", " kGGkkkkkGGk ", "kGPPGkkkGPPGk", "kGPPGGGGGPPGk", "kkGGGGGGGGGkk", "kkGWKGGGWKGkk", "kkGKKGGGKKGkk", "kkkGGgPgGGkkk", " kkkGgGgGkkk ", "  kkkkkkkkk  "],
  ["  kkkkkkkkk  ", " kkkkPPPkkkk ", "kkkPPPPPPkkkk", "kYYYYPYYYYkkk", "kYWKYYYWKYkkk", "kYYYYPYYYYkkk", "kkkPPPPPPkkkk", "kkkkPKKPpkkkk", " kkkkPPPpkkk ", "  kkkPPPpkk  "],
];
/** Who lives down here, in a hole of its own, 13 × 10: a mouse, and a worm that reads too much. `eyes` = where they are. */
export const paintLodgers = () =>
  LODGERS.map((rows, k) => ({
    picture: rasterise(rows, { ...PAINT, k: "#1f1426" }),
    eyes: k ? [2, 7, 4] : [3, 8, 5],
  }));

/** A "z" of somebody who is fast asleep, small and big. */
export const paintSnores = () =>
  [["ZZZZ", "  Z ", " Z  ", "ZZZZ"], ["ZZZZZ", "   ZZ", "  ZZ ", " ZZ  ", "ZZZZZ"]].map((rows) => withOutline(rasterise(rows, { Z: "#ffeec2" }), "#4a3040")); // prettier-ignore

/**
 * The light of a lamp, as a mask: white, and the less of it the farther away. A ball of light, and a cone down to
 * where the pickaxe strikes. Its middle is in the middle of the picture, the lamp a quarter of `r` above it.
 */
export function paintLight(r) {
  const size = Math.ceil(r * 2) + 2;
  const canvas = makeCanvas(size, size);
  const mid = size / 2;
  const steps = [0, 0.16, 0.36, 0.6, 0.84, 1];
  paintPixels(canvas.getContext("2d"), size, size, (x, y) => {
    const [dx, dy] = [(x + 0.5 - mid) / r, (y + 0.5 - mid) / r];
    const round = 1 - Math.hypot(dx * 1.04, dy + 0.1);
    const down = dy + 0.28;
    const cone = down > 0 ? 1 - Math.max(Math.abs(dx) / (0.2 + down * 0.42), 0) * 0.62 - down * 0.62 : 0;
    const v = clamp(Math.max(round * 1.75, cone * smooth(1, 0.86, Math.hypot(dx, dy)) * 1.25), 0, 1);
    const a = steps[clamp(Math.floor(v * (steps.length - 1) + bayer(x, y) * 0.9), 0, steps.length - 1)];
    return a ? pack(255, 255, 255, Math.round(a * 255)) : 0;
  });
  return canvas;
}

/** What a lamp looks like in the dusty air: a warm shine around it. */
export function paintShine(r, strength = 0.34) {
  const size = r * 2 + 1;
  const canvas = makeCanvas(size, size);
  paintPixels(canvas.getContext("2d"), size, size, (x, y) => {
    const v = 1 - Math.hypot(x - r, y - r) / (r + 0.5);
    const a = clamp(Math.floor(v * 4 + bayer(x, y)) / 4, 0, 1);
    return a ? pack(255, 214, 122, Math.round(a * strength * 255)) : 0;
  });
  return canvas;
}

/** Cracks in the rock below somebody's feet, 27 × 14, in five stages; what shines through them is what is below. */
export const paintCracks = () =>
  [1, 2, 3, 4, 5].map((stage) => {
    const canvas = makeCanvas(27, 14);
    const ctx = canvas.getContext("2d");
    const rows = [
      "             W             ",
      "            WW             ",
      "            Y W            ",
      "           WW  Y           ",
      "       Y  Y Y  WW     Y    ",
      "    Y  WWW  YW   Y  YW     ",
      "     YW      W   WWY       ",
      "   YYY       YY    Y  Y    ",
      "  Y           W    YYY     ",
      "              YY    Y      ",
      "             Y  Y   YY     ",
      "            Y    Y    Y    ",
    ];
    const far = stage * 3.1;
    const near = rows.map((row, y) => [...row].map((c, x) => (Math.hypot(x - 13, y * 1.3) < far ? c : " ")).join(""));
    stamp(ctx, near, 0, 0, { W: stage > 2 ? "#fffbe6" : LAMP[1], Y: stage > 3 ? LAMP[1] : LAMP[3] });
    return canvas;
  });
