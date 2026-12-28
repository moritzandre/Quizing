/* ====================================================================
   PIG ART — the runners of the great pig race
   --------------------------------------------------------------------
   Framework-free. A pig is a handful of limbs (sausages from one joint to
   another), so a pose is only a matter of where its joints are: a gallop
   with a stretched and a gathered moment in the air, a jump, a snack. They
   come in five builds and eight coats, and wear a saddle cloth and a scarf
   in the colour of whoever rides them. All of them look to the right.
   ==================================================================== */

import { shade } from "../../pixelSprites.js";
import { TAU, clamp } from "../../scene/pixelTools.js";
import { bendLeg } from "../../scene/sculpt.js";
import { figure } from "./figure.js";

/** The picture of a pig: its size, how far down the ground is, and where its snout ends. */
export const PIG = { w: 52, h: 37, foot: 35, nose: 45 };

const spot = (x, y, cx, cy, r) => Math.hypot(x - cx, (y - cy) * 0.55) < r;
const PINK = {
  skin: ["#ffe3dc", "#fdbfb6", "#f09a98", "#cf727c"],
  far: ["#d9838a", "#bd6370"],
  snout: ["#f79a98", "#dc6b74"],
  hoof: "#8b4350",
  line: "#6e2b3b",
};
/** What a pig wears by birth. `patch` = tones of its patches, `where` they are (from rump to chest and from back to belly, 0…1). */
const COATS = [
  PINK,
  {
    skin: ["#8d8290", "#625766", "#483f4d", "#332b38"],
    far: ["#3d3441", "#2c2530"],
    snout: ["#d98e92", "#b0636c"],
    hoof: "#231c26",
    line: "#1f1722",
    patch: ["#ffe3dc", "#fdc7be", "#eea19e"],
    where: (x) => x > 0.6 && x < 0.84,
  },
  {
    skin: ["#ffc98a", "#eb9f5b", "#cb773c", "#96502a"],
    far: ["#a65c2e", "#84441f"],
    snout: ["#f0a27c", "#c86f52"],
    hoof: "#5b2f1c",
    line: "#5a2713",
  },
  {
    ...PINK,
    patch: ["#7a6f7b", "#554a57", "#3d3545"],
    where: (x, y) => spot(x, y, 0.1, 0.2, 0.2) || spot(x, y, 0.72, 0.9, 0.17),
  },
  {
    skin: ["#fff6d8", "#fae3a8", "#e2bd70", "#b2843f"],
    far: ["#c39a50", "#9b7434"],
    snout: ["#f7b09b", "#d57f70"],
    hoof: "#74512a",
    line: "#6b4720",
    curls: "#c99a4e",
  },
  {
    skin: ["#cdbcac", "#a69282", "#7f6c61", "#5a4a45"],
    far: ["#685850", "#4d403c"],
    snout: ["#d39a8d", "#a96d66"],
    hoof: "#3a2c28",
    line: "#35241f",
    tusk: true,
    mane: "#4a3a35",
  },
  {
    ...PINK,
    patch: ["#e09a5c", "#bd6f3f", "#96512f"],
    where: (x, y) => spot(x, y, 0.28, 0, 0.24) || spot(x, y, 0.95, 0.75, 0.2),
  },
  {
    skin: ["#ffd9c4", "#f6a78a", "#dd7c68", "#ad5049"],
    far: ["#bd6054", "#98443f"],
    snout: ["#f28e7c", "#cc6157"],
    hoof: "#74302c",
    line: "#642320",
  },
];

/**
 * How a pig is built: `long` between hips and shoulders, `fat` = radius of its body, `leg` = how high the
 * hips are, `head` = radius of its head, `ear` = length of its ears.
 */
const BUILDS = [
  { long: 11, fat: 5.4, leg: 6, head: 4.7, ear: 5 },
  { long: 9, fat: 6.3, leg: 5.6, head: 4.7, ear: 4.6 }, // round
  { long: 15.5, fat: 4.7, leg: 5, head: 4.6, ear: 5.6 }, // long
  { long: 7.5, fat: 4.6, leg: 4.4, head: 4.9, ear: 6 }, // tiny, with all the bigger ears
  { long: 12, fat: 5, leg: 8, head: 4.5, ear: 5 }, // on long legs
];

/** Which pig the i-th player rides: no two of ten are alike, and every round deals them out anew. */
export const pigFor = (i, round) => ({
  build: BUILDS[(i * 2 + round) % BUILDS.length],
  coat: COATS[(i * 3 + round * 5) % COATS.length],
});

/** A wave with its crest at `at` (of a stride that lasts from 0 to 1). */
const wave = (phase, at) => Math.cos((phase - at) * TAU);

/**
 * Where a foot is at a moment of the gallop: on the ground from `down` on, for a quarter of the stride,
 * and swung forward through the air for the rest of it.
 * @returns {[number, number]} ahead of its joint, and above the ground
 */
function stride(phase, down, ahead, back, high) {
  const at = (((phase - down) % 1) + 1) % 1;
  if (at < 0.25) return [ahead - ((ahead + back) * at) / 0.25, 0];
  const f = (at - 0.25) / 0.75;
  return [(ahead + back) * f * f * (3 - 2 * f) - back, Math.sin(Math.PI * Math.min(1, f * 1.04)) ** 0.8 * high];
}

/** How far a pig of this build gets in one stride of its gallop, if its feet are not to slip. */
export const strideOf = ({ leg }) => leg * 10;

/**
 * The poses. Each gives the joints of a pig of this build: `hip` and `chest` = how much higher they are
 * than at rest, `long` = how much farther apart, `feet` = hind, hind, front, front (the near one first),
 * each as [ahead of its joint, above the ground], `head` = [forward, up], `ear` = which way its ears point
 * (1 = down, before its eyes; -3 = straight back), and what its face does.
 */
export const POSES = {
  /** `phase` 0…1 is a whole stride: push off, fly stretched, land in front, gather. */
  gallop(phase, { leg }) {
    const stretch = wave(phase, 0.12);
    const fly = 1.6 * wave(phase, 0.16) + 1.1 * Math.cos((phase - 0.17) * 2 * TAU);
    const pitch = 1.7 * wave(phase, 0.02);
    return {
      long: stretch * 2.8,
      fat: -stretch * 0.4,
      hip: fly - pitch + 0.7,
      chest: fly + pitch + 0.7,
      arch: Math.max(0, -stretch) * 1.7,
      feet: [
        stride(phase, 0.75, leg * 1.15, leg * 1.45, leg * 0.6),
        stride(phase, 0.83, leg * 1.1, leg * 1.45, leg * 0.6),
        stride(phase, 0.28, leg * 1.35, leg * 1.05, leg * 0.62),
        stride(phase, 0.36, leg * 1.35, leg * 1.05, leg * 0.62),
      ],
      head: [stretch * 1.2, -1 * wave(phase, 0.42)],
      ear: -3 - 0.8 * wave(phase, 0.86),
      tail: Math.floor(phase * 4) % 2,
      eye: "wide",
      mouth: stretch > -0.1,
    };
  },
  /** Over a hurdle: `q` 0…1 from the push-off to the landing. */
  jump(q, { leg }) {
    const tuck = Math.sin(q * Math.PI);
    const pitch = 2.8 * Math.cos(q * Math.PI);
    return {
      long: 1.8 - tuck * 1.2,
      hip: 1 - pitch,
      chest: 1 + pitch,
      feet: [
        [-leg * (1.3 - q * 1.6), leg * (0.05 + tuck * 0.6)],
        [-leg * (1.1 - q * 1.7), leg * (0.1 + tuck * 0.6)],
        [leg * (0.8 + q * 0.5), leg * (0.9 - q * 0.75)],
        [leg * (1.05 + q * 0.4), leg * (0.8 - q * 0.75)],
      ],
      head: [0.6, 1.2 - q * 2.4],
      ear: -3.7 + q * 1.5,
      tail: 1,
      eye: q < 0.75 ? "wide" : "shut",
      mouth: true,
    };
  },
  /** At rest; `q` 0…1 is a breath, `paw` 0…1 = how far a foot has scraped. */
  stand(q, { leg }, { paw = 0 } = {}) {
    const breath = Math.sin(q * TAU) * 0.5;
    return {
      fat: breath * 0.5,
      hip: 0,
      chest: breath * 0.4 - (paw ? 0.8 : 0),
      feet: [[-0.6, 0], [1.4, 0], paw ? [3 - paw * 6, Math.sin(paw * Math.PI) * leg * 0.4] : [0, 0], [2, 0]],
      head: [0, breath - (paw ? 1.4 : 0)],
      ear: 0.95 - 0.5 * Math.max(0, breath),
      tail: q > 0.5 ? 1 : 0,
      eye: "open",
    };
  },
  /** It can't wait, and scrapes with a foot. */
  paw: (q, build) => POSES.stand(0, build, { paw: q }),
  /** Its nose in something good: `q` = chewing. */
  munch(q) {
    const bite = Math.sin(q * TAU);
    return {
      hip: 1.2,
      chest: -1.6,
      feet: [
        [-1.6, 0],
        [0.6, 0],
        [1.8, 0],
        [3.4, 0],
      ],
      head: [1.4, -5 + bite * 0.8],
      ear: 1.1,
      tail: q > 0.5 ? 1 : 0,
      eye: "happy",
      mouth: bite > 0,
    };
  },
  /** On its behind. */
  sit(q, { leg }) {
    const sway = Math.sin(q * TAU) * 0.5;
    return {
      long: -2.2,
      hip: -leg * 0.45,
      chest: 2.8 + sway,
      feet: [
        [leg * 0.95, 0],
        [leg * 1.2, 0],
        [0.6, 0],
        [2.2, 0],
      ],
      head: [-0.6, 1.2 + sway],
      ear: 0.9,
      tail: q > 0.5 ? 1 : 0,
      eye: "open",
      mouth: q > 0.5,
    };
  },
  /** All four feet against the ground. */
  brake(q, { leg }) {
    const shake = Math.sin(q * TAU) * 0.4;
    return {
      long: -0.8,
      hip: -leg * 0.24,
      chest: 1.5 + shake,
      feet: [
        [leg * 0.85, 0],
        [leg * 1.1, 0],
        [leg * 0.95, 0],
        [leg * 1.2, 0],
      ],
      head: [-0.8, 1.6 + shake],
      ear: -0.25 + shake * 0.5,
      tail: 1,
      eye: "wide",
      mouth: true,
    };
  },
  /** On its belly through the mud, everything stretched out. */
  slide(q, { leg }) {
    const rock = Math.sin(q * TAU) * 0.6;
    return {
      long: 1.6,
      hip: 0.6 - leg * 0.55,
      chest: 1.2 - leg * 0.55,
      feet: [
        [-leg * 1.5, 1.2],
        [-leg * 1.3, 2.6 + rock],
        [leg * 1.5, 1.4],
        [leg * 1.4, 3 - rock],
      ],
      head: [1.4, 1.6 + rock],
      ear: -2.7 + rock * 0.5,
      tail: 1,
      eye: q > 0.5 ? "wide" : "happy",
      mouth: true,
    };
  },
  /** As happy as a pig in mud. */
  wallow: (q, build) => POSES.lie(q, build, { happy: true }),
  /** Flat out, with its chin on the ground, and asleep unless it is `happy`. */
  lie(q, { leg }, { happy = false } = {}) {
    const breath = Math.sin(q * TAU);
    return {
      fat: breath * 0.35,
      hip: 0.4 - leg * 0.55,
      chest: 0.2 - leg * 0.55,
      feet: [
        [leg * 0.9, 0],
        [leg * 1.1, 0.3],
        [leg * 1.1, 0],
        [leg * 1.3, 0.3],
      ],
      head: [1, -1.6 + breath * 0.3],
      ear: happy ? 0.9 : 1.2,
      tail: happy && q > 0.5 ? 1 : 0,
      eye: happy ? "happy" : "shut",
    };
  },
  /** Up on its hind legs for joy. */
  rear(q, { leg }) {
    const kick = Math.sin(q * TAU);
    return {
      long: -1,
      hip: -0.4,
      chest: 6.6 + kick * 0.7,
      feet: [
        [0.6, 0],
        [2.4, 0],
        [leg * 0.75 + kick, leg * 0.5 + 5 + kick * 1.8],
        [leg * 0.8 - kick, leg * 0.5 + 5 - kick * 1.8],
      ],
      head: [-1.6, 1.4],
      ear: -2.6 + kick * 0.6,
      tail: q > 0.5 ? 1 : 0,
      eye: "happy",
      mouth: true,
    };
  },
};

/** Two ways a curly tail can swing, seen from where it grows. */
const TAILS = [
  [[-1, 0], [-2, -1], [-3, -2], [-2, -3], [-1, -2], [-4, -1]],
  [[-1, 0], [-2, 0], [-3, 1], [-4, 0], [-3, -1], [-2, -2]],
]; // prettier-ignore

const HEM = ["#ffd86b", "#e0a03a"];
const LEATHER = "#5a3420";
const DIRT = ["#a87445", "#8a5a35", "#6d4427", "#523219"];

/**
 * Paint a pig.
 * @param {{build: object, coat: object}} pig From `pigFor`.
 * @param {string} color Of the player who rides it.
 * @param {object} pose One of POSES.
 * @param {number} [dirt] 0 = as clean as pigs are, 1 = muddy legs, 2 = up to its belly.
 * @returns {{picture: HTMLCanvasElement, seat: [number, number], neck: [number, number], snout: [number, number]}}
 *   Its points: where the rider sits, where the scarf ends and where its nose is, from the upper left corner.
 */
export function paintPig({ build, coat }, color, pose, dirt = 0) {
  const { long, fat, leg, head, ear } = build;
  const { feet, arch = 0 } = pose;
  const { skin, far } = coat;
  const ground = PIG.foot;
  const L = long + (pose.long || 0);
  const r = fat + (pose.fat || 0);
  const high = leg * 0.55 + fat; // a belly clears the ground by half a leg
  const chest = [PIG.nose - head * 2.75 - fat * 0.6, ground - high - pose.chest];
  const hip = [chest[0] - L, ground - high - pose.hip];
  const mid = [(chest[0] + hip[0]) / 2, (chest[1] + hip[1]) / 2 - arch];
  const skull = [chest[0] + fat * 0.6 + head * 0.6 + pose.head[0], chest[1] - fat * 0.5 - pose.head[1]];
  const along = (f) => hip[0] + L * f;
  /** How high the back is at x. */
  const back = (x) => {
    const f = clamp((x - hip[0]) / L, 0, 1);
    return hip[1] + (chest[1] - hip[1]) * f - arch * (1 - Math.abs(f * 2 - 1)) - r;
  };

  const legOf = (i, tones) => {
    const front = i > 1;
    const near = i % 2 ? 0.9 : -0.4;
    const joint = front ? [chest[0] + 0.4 + near, chest[1] + r * 0.3] : [hip[0] - 0.2 + near, hip[1] + r * 0.3];
    const goal = [joint[0] + feet[i][0], ground - 1.3 - feet[i][1]];
    const { knee, foot } = bendLeg(joint, goal, leg * 0.7, leg * 0.8, front ? 1 : -1);
    return {
      joint,
      limbs: [
        { from: [...joint, front ? 2 : 2.7], to: [...knee, 1.7], tones },
        { from: [...knee, 1.7], to: [...foot, 1.3], tones: dirt ? DIRT : tones },
      ],
      dots: [[foot[0] - 1.5, foot[1] - 0.5, 3, 2, coat.hoof]],
    };
  };
  const [hind, hindFar, front, frontFar] = [0, 1, 2, 3].map((i) => legOf(i, i % 2 ? far : skin));

  const body = (tones, more = 0, only) => [
    { from: [hip[0], hip[1], r + more], to: [mid[0], mid[1], r + more], tones, only },
    { from: [mid[0], mid[1], r + more], to: [chest[0], chest[1], r + more], tones, only },
  ];
  const cloth = [shade(color, 0.42), color, shade(color, -0.2), shade(color, -0.42)];
  const saddle = [Math.round(along(0.5) - 5), Math.round(along(0.5) + 4)];
  const hem = (x) => back(x) + r * 1.2;
  const seat = along(0.5) - 0.5;

  const root = [skull[0] - head * 0.35, skull[1] - head * 0.6];
  const reach = pose.ear > 0 ? 0.6 : 1.05; // (hanging down in front, we see it from the side)
  const tip = [root[0] + Math.cos(pose.ear) * ear * reach, root[1] + Math.sin(pose.ear) * ear * 0.9];

  const nose = [Math.round(skull[0] + head * 1.42), Math.round(skull[1] + head * 0.36)];
  const eye = [Math.round(skull[0] + head * 0.4), Math.round(skull[1] - head * 0.1)];
  const lip = [Math.round(skull[0] + head * 0.62), Math.round(skull[1] + head * 0.86)];
  const face = [
    [nose[0], nose[1] - 2, 2, 5, coat.snout[0]],
    [nose[0] + 1, nose[1] - 2, 1, 5, coat.snout[1]],
    [nose[0], nose[1] - 1, 1, 1, coat.line],
    [nose[0], nose[1] + 1, 1, 1, coat.line],
    ...(pose.mouth ? [[lip[0], lip[1], 4, 1, "#7e2230"], [lip[0] + 1, lip[1] + 1, 2, 1, "#e8707c"]] : [[lip[0] + 1, lip[1], 3, 1, coat.line]]),
    ...(coat.tusk ? [[lip[0] + 3, lip[1] - 2, 1, 2, "#fffaf0"]] : []),
    ...(pose.eye === "shut"
      ? [[eye[0] - 1, eye[1], 3, 1, coat.line]]
      : pose.eye === "happy"
        ? [[eye[0] - 1, eye[1], 1, 1, coat.line], [eye[0], eye[1] - 1, 1, 1, coat.line], [eye[0] + 1, eye[1], 1, 1, coat.line]]
        : [[eye[0], eye[1] - 1, 2, 3, "#2b180e"], [eye[0], eye[1] - 1, 1, 1, "#ffffff"]]),
  ]; // prettier-ignore

  const picture = figure(PIG.w, PIG.h, coat.line, [
    { limbs: [{ from: [root[0] + 3, root[1] + 0.4, 1.9], to: [tip[0] + 3.4, tip[1] + 0.6, 0.8], tones: far }] },
    frontFar,
    hindFar,
    {
      limbs: [
        ...body(skin),
        ...(coat.patch ? body(coat.patch, 0, (x, y) => coat.where((x - hip[0] + r) / (L + r * 2), (y - back(x)) / (r * 2))) : []),
        ...(dirt > 1 ? body(DIRT, 0, (x, y) => y > back(x) + r * (1.5 + 0.16 * Math.sin(x * 1.7))) : []),
      ],
      edge: skin[3],
      dots: [
        ...(coat.curls ? curls(along, back, r, coat.curls) : []),
        ...(dirt ? SPOTS.slice(0, dirt * 3).map(([f, y, w, h]) => [along(f), back(along(f)) + r * y, w, h, DIRT[1]]) : []),
      ],
    },
    { ...hind, edge: skin[3], below: hind.joint[1] + 1 },
    {
      limbs: body(cloth, 0.6, (x, y) => x > saddle[0] && x < saddle[1] && y < hem(x)),
      dots: [
        ...Array.from({ length: saddle[1] - saddle[0] }, (_, k) => [saddle[0] + k, Math.floor(hem(saddle[0] + k + 0.5)) - 1, 1, 1, HEM[k % 2]]),
        [seat - 1, hem(seat) - 3, 3, 2, LEATHER], // the rider's boot
        [seat + 1, hem(seat) - 2, 2, 1, LEATHER],
      ],
      edge: skin[3],
    },
    { ...front, edge: skin[3], below: front.joint[1] + 1 },
    { limbs: [{ from: [chest[0] + r * 0.42, chest[1] - r * 0.8, 1.5], to: [chest[0] + r * 0.62, chest[1] + r * 0.7, 1.5], tones: cloth }] },
    {
      limbs: [
        { from: [...skull, head], to: [skull[0] + head * 0.3, skull[1] + head * 0.42, head * 0.84], tones: skin },
        { from: [skull[0] + head * 0.5, skull[1] + head * 0.3, head * 0.66], to: [skull[0] + head * 1.15, skull[1] + head * 0.36, head * 0.5], tones: skin },
      ],
      edge: skin[3],
      dots: face,
    },
    { limbs: [{ from: [...root, 2], to: [...tip, 0.9], tones: skin }], edge: skin[3] },
    { dots: [
      ...TAILS[pose.tail || 0].map(([x, y]) => [hip[0] - r * 0.9 + x, hip[1] - r * 0.4 + y, 1, 1, coat.snout[1]]),
      ...(coat.mane ? [0, 1, 2, 3].map((k) => [saddle[1] + k * 2, back(saddle[1] + k * 2) - 1, 1, 2, coat.mane]) : []),
    ] },
  ]); // prettier-ignore
  return {
    picture,
    seat: [seat, back(seat)],
    neck: [chest[0] + r * 0.4, chest[1] - r * 0.5],
    snout: [nose[0] + 2, nose[1]],
  };
}

/** Where the mud sticks: along the body, below the back (in radii), and how big. */
const SPOTS = [[-0.25, 0.9, 2, 2], [1.05, 1.3, 2, 1], [-0.1, 1.5, 3, 1], [0.95, 0.7, 2, 2], [-0.35, 0.45, 2, 1], [1.2, 0.9, 1, 2]]; // prettier-ignore

/** The wool of a curly pig: little hooks, in rows. */
const curls = (along, back, r, color) =>
  Array.from({ length: 15 }, (_, k) => {
    const x = along(-0.35 + (k % 5) * 0.34) + (Math.floor(k / 5) % 2) * 2;
    return [x, back(x) + 2 + Math.floor(k / 5) * r * 0.55, k % 2 ? 2 : 1, 1, color];
  });
