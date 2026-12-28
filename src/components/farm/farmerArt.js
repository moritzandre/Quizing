/* ====================================================================
   FARMER ART — who drives the tractor
   --------------------------------------------------------------------
   Framework-free. A big straw hat, dungarees, a green neckerchief and a
   friendly face, built from limbs (scene/sculpt.js) so that there can be a
   pose for everything that happens on the way: looking at the watch, tugging
   at the starter, holding on while the hat stays behind in the air. The
   steering wheel belongs to the picture, because the hands lie on it.

   Seen from the seat: x to the front, y downwards. Lengths are art pixels. A
   picture is made when it is needed for the first time.
   ==================================================================== */

import { bendLeg, sculpt } from "../scene/sculpt.js";
import { easel, once } from "./easel.js";
import { LEAF, STRAW, TRIM } from "./palette.js";

const DENIM = ["#8fb1d6", "#6189ba", "#44699a", "#2f4d78", "#22395b"];
const DENIM_FAR = ["#4d73a3", "#36598a", "#284569", "#1f3551"];
const SHIRT = ["#fffaf0", "#f8e8c8", "#e3c896", "#b99662"];
const SHIRT_FAR = ["#e3c896", "#c5a472", "#9f7d50"];
const SKIN = ["#ffe3c6", "#f9c79c", "#e39d70", "#b97350"];
/** A face is lighter below, or it looks unshaven. */
const FACE = ["#ffe3c6", "#fbcfa6", "#f3b98c", "#e39d70"];
const NOSE = ["#ffd0b0", "#f59f7c", "#d77a58"];
const HAIR = ["#c98a55", "#9c5f34", "#74431f"];
const BOOT = ["#a9713c", "#7f4d26", "#53301a", "#3a2112"];
const EYE = "#2b180e";
const LIP = "#a4533a";

/** The farmer's picture, and where on it the seat is. */
export const FARMER = { w: 52, h: 62, x: 20, y: 52 };

// prettier-ignore
const HAT = [
  "        1112222         ",
  "       111122223     1  ",
  "      11121222233   12  ",
  "      1121222223334 2   ",
  "      rrrrrrrRRRRR22    ",
  "      rrrrrrrRRRRR3     ",
  "  11111112222222222333  ",
  " 1112121212222323233333 ",
  "112223333333333333344333",
  " 3   44444444444444   4 ",
];
const HAT_INKS = { 1: STRAW[0], 2: STRAW[1], 3: STRAW[2], 4: STRAW[3], r: "#d3553a", R: "#9a2f22" };
/** The straw hat with its upper left corner at x/y; `tilt` = by how many pixels it hangs down in front. */
const putHat = (p, x, y, tilt = 0) =>
  HAT.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) p.dot(x + i, y + j + Math.round((i / 23 - 0.5) * tilt), HAT_INKS[row[i]]);
  });

// prettier-ignore
const STEERING = [
  "      KKKk ",
  "     K   kk",
  "    K    kk",
  "    K    kk",
  "   K    kk ",
  "   K    kk ",
  "  K    kk  ",
  "  K    kk  ",
  " K    kk   ",
  " K    kk   ",
  " k   kk    ",
  "  kkkk     ",
];
// prettier-ignore
const WATCH = [
  "  gg  ",
  " GGGg ",
  "GWWWWg",
  "GWkWWg",
  "GWkkWg",
  "gWWWWg",
  " gggg ",
];

/** Where the hands lie on the steering wheel. */
const NEAR = [10, -8];
const FAR = [14, -14];
/**
 * What the farmer can do. `near`/`far` = where the hands are, `bend` = which way the near elbow points, `lean` = how
 * far forward, `rise` = how far off the seat.
 */
const POSES = {
  drive: { near: NEAR, far: FAR },
  watch: { near: [7, -4], far: FAR, look: "down", holds: "watch" },
  wave0: { near: [-14, -13], far: FAR, bend: 1 },
  wave1: { near: [-11, -20], far: FAR, bend: 1 },
  back: { near: NEAR, far: FAR, look: "back" },
  tug0: { near: [14, -5], far: FAR, lean: 2, look: "down" },
  tug1: { near: [-15, -16], far: FAR, lean: -3, bend: 1, mouth: "teeth", holds: "cord" },
  horn: { near: [-4, -4], far: FAR, lean: 0.5, mouth: "open" },
  hold: { near: NEAR, far: FAR, rise: 5, bare: true, mouth: "open" },
  brake: { near: NEAR, far: FAR, lean: -3, mouth: "teeth", slipped: true },
  lift: { near: [10, -8], far: [15, -9], lean: -1, bend: -1 },
  throw: { near: [-12, -19], far: [15, -20], rise: 3, look: "up", mouth: "open", bend: 1 },
};
export const FARMER_POSES = Object.keys(POSES);

function paint(name, shut) {
  const { near, far, look = "ahead", lean: s = 0, rise = 0, bare, bend = -1, mouth, slipped, holds } = POSES[name];
  const p = easel(FARMER.w, FARMER.h, FARMER.x, FARMER.y);
  const at = (x, y, r) => [x + FARMER.x, y + FARMER.y - rise, r];
  const put = (limbs, seam) => p.lay(sculpt(FARMER.w, FARMER.h, limbs, { read: true }), -FARMER.x, -FARMER.y, seam);
  const dot = (x, y, color, w = 1, h = 1) => p.bar(Math.floor(x), Math.floor(y - rise), w, h, color);
  const down = look === "down" ? 1 : look === "up" ? -1 : 0;
  const d = look === "back" ? -1 : 1; // which way the face looks
  const hx = 2.2 + s * 1.25 + down * 0.6 - (d < 0 ? 1 : 0);
  const hy = -18 + Math.max(0, down) * 0.8;

  const arm = (shoulder, [x, y], sleeve, way) => {
    const { knee: elbow, foot: hand } = bendLeg(shoulder, [x, y + rise], 6.9, 7.3, way);
    const cuff = [elbow[0] + (hand[0] - elbow[0]) * 0.3, elbow[1] + (hand[1] - elbow[1]) * 0.3];
    return [
      { from: at(...cuff, 1.9), to: at(...hand, 1.7), tones: SKIN },
      { from: at(...shoulder, 2.8), to: at(...elbow, 2.4), tones: sleeve },
      { from: at(...elbow, 2.4), to: at(...cuff, 2.3), tones: sleeve },
      { from: at(...hand, 2.1), tones: SKIN },
    ];
  };
  const leg = (hip, foot, tones) => {
    const { knee, foot: end } = bendLeg(hip, foot, 9.5, 10.5, -1);
    return [
      { from: at(...hip, 3.7), to: at(...knee, 3.1), tones },
      { from: at(...knee, 3), to: at(...end, 2.4), tones },
      { from: at(end[0], end[1] + 1.4, 2.3), to: at(end[0] + 4, end[1] + 2, 1.9), tones: BOOT },
    ];
  };

  put([
    ...leg([1.5, -2.5], [13.5, 7 + rise], DENIM_FAR),
    ...arm([3.4 + s, -10.6], far, SHIRT_FAR, -1),
    { from: at(0, -4, 7.4), to: at(1 + s, -10.4, 6.4), tones: SHIRT },
  ]);
  // the dungarees with their bib, a strap over the shoulder and a brass button
  put([{ from: at(0, -3.6, 7.8), to: at(2.2 + s * 0.8, -8, 6), tones: DENIM }], true);
  p.stroke(2 + s, -14 - rise, 3.4 + s, -11 - rise, DENIM[1]);
  dot(3 + s, -11, STRAW[1]);
  put([
    { from: at(hx - 4.6 * d, hy + 1.4, 2.6), to: at(hx - 3 * d, hy + 3.4, 2.4), tones: HAIR },
    { from: at(0.6 + s, -12.4, 2.6), to: at(5.4 + s, -12, 2.2), tones: LEAF },
    { from: at(hx, hy, 6.2), tones: FACE },
    { from: at(hx - 5 * d, hy - 1.4, 2.4), to: at(hx - 4.8 * d, hy + 1.6, 2), tones: HAIR },
    { from: at(hx - 3.4 * d, hy + 1, 1.5), tones: SKIN }, // an ear
  ]);

  // the face
  const [fx, fy] = [Math.round(hx), Math.round(hy + down)];
  const face = (x, y, color, w = 1, h = 1) => dot(d > 0 ? fx + x : fx - x - w, fy + y, color, w, h);
  face(-1, 1, NOSE[1], 2, 2);
  face(5, 1, NOSE[2], 1, 2);
  for (const x of [0, 4])
    if (shut) face(x, -1, SKIN[3], 2, 1);
    else if (look === "up") face(x - 1, -3, EYE, 1, 2);
    else face(x, -2, EYE, 1, 2);
  if (mouth === "open") {
    face(1, 3, "#8e2a26", 3, 2);
    face(1, 4, "#f08a7c", 2, 1);
  } else if (mouth === "teeth") {
    face(0, 3, "#ffffff", 4, 1);
    face(0, 4, SKIN[3], 4, 1);
  } else {
    face(0, 3, LIP);
    face(1, 4, LIP, 2, 1);
    face(3, 3, LIP);
  }
  put([{ from: at(fx + 2.8 * d, fy + 0.8, 1.7), tones: NOSE }]);
  if (bare) {
    // the hat has been blown off, and the hair stands on end
    put([{ from: at(hx - 1.4, hy - 2.6, 5), to: at(hx + 0.6, hy - 3.6, 4.4), tones: HAIR, only: (_, y) => y < FARMER.y - rise + hy - 2 }], true);
    for (const [x, y] of [[-5, -9], [-2, -11], [1, -10], [4, -9]]) p.stroke(hx + x * 0.8, hy - 6 - rise, hx + x - 1, hy + y - rise, HAIR[1]);
  } else putHat(p, fx - 11 + (slipped ? 3 : look === "up" ? -2 : 0), fy - 13 - rise + (slipped ? 2 : 0), down * 2); // prettier-ignore

  put(leg([-0.5, -2], [11.5, 8.5 + rise], DENIM), true);
  if (holds === "cord") p.stroke(near[0], near[1], 15, -3, [TRIM, TRIM, "#c9a878"]);
  put(arm([-1 + s, -10], near, SHIRT, bend), true);
  if (holds === "cord") p.bar(near[0] - 1, near[1] - 2, 2, 5, "#d3553a");
  if (holds === "watch") {
    p.stroke(6, -6, 1, -6, STRAW[1]);
    p.rows(WATCH, 5, -12, { G: STRAW[0], g: STRAW[2], W: "#ffffff", k: "#4a2c1c" });
  }
  p.outline();
  // the steering wheel: a ring that we can look through, behind the hands
  STEERING.forEach((row, j) => {
    for (let i = 0; i < row.length; i++)
      if (row[i] !== " " && !p.get(8 + i, -17 + j)) p.dot(8 + i, -17 + j, row[i] === "K" ? "#5f5650" : "#322b2a");
  });
  return p;
}

/**
 * The farmer from the seat upwards (and the boots); drawn at -FARMER.x, -FARMER.y.
 * @param {string} pose One of FARMER_POSES.
 * @param {{shut?: boolean, night?: boolean}} [look] `shut` = with closed eyes.
 */
export const farmer = (pose, { shut = false, night = false } = {}) =>
  once(`farmer ${pose} ${shut} ${night}`, () => paint(pose, shut).canvas({ night }));

/** The hat by itself, for the moment in which it hangs in the air; drawn around its middle. */
export const hat = (night) =>
  once(`hat ${night}`, () => {
    const p = easel(28, 14, 2, 2);
    putHat(p, 0, 0);
    p.outline();
    return p.canvas({ night });
  });
