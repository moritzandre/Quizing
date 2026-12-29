/* ====================================================================
   HARVEST RAIN — the farm's confetti
   --------------------------------------------------------------------
   Petals, leaves and straw, whatever the season has to offer, and now and
   then something out of the garden. Everything comes down the way it would:
   a petal sails and turns over, a leaf rocks like a cradle, straw whirls,
   and a pumpkin just drops (the movements themselves are in farm.css).
   ==================================================================== */

import Rain, { falling } from "../scene/Rain.jsx";
import { artPixel } from "../scene/stage.js";
import { fruit } from "./crops.js";
import { inTheAir, sides } from "./flyArt.js";

/**
 * How things fall: from side to side, around themselves, how many seconds each of those takes, and how long the way down
 * is, compared to what a piece of confetti usually needs.
 */
const WAYS = {
  petal: { sways: "qn-farm-sails", turns: "qn-farm-flips", side: 1.5, turn: 1.7, long: 1.15 },
  blossom: { sways: "qn-farm-sails", turns: "qn-farm-spins", side: 1.9, turn: 5, long: 1.2 },
  leaf: { sways: "qn-farm-rocks", turns: "none", side: 1.15, turn: 1, long: 1.1 },
  straw: { sways: "qn-farm-sails", turns: "qn-farm-spins", side: 2.4, turn: 1.4, long: 0.9 },
  crop: { sways: "none", turns: "qn-farm-spins", side: 1, turn: 2.6, long: 0.62, pull: "cubic-bezier(0.5, 0.1, 0.85, 0.65)" }, // prettier-ignore
};

const nth = (list, n) => list[n % list.length];

/** What comes out of the garden: its vegetables, now and then a daisy or an egg, and a single golden one. */
function garden(n, crops) {
  if (n === 7) return ["crop", fruit("goldenEgg")];
  if (n % 5 === 2) return ["blossom", fruit("flower")];
  return ["crop", fruit(n % 5 === 4 ? "egg" : nth(crops, n))];
}

/** Six pieces in a row, over and over: how number `i` falls, and its picture. Mostly, it is something small and light. */
function pieceOf(i, { crops, petals, leaves }) {
  const n = Math.floor(i / 6);
  const light = (way, name) => [way, nth(sides(name), n >> 1)];
  switch (i % 6) {
    case 0:
      return garden(n, crops);
    case 2:
      return light("leaf", nth(leaves, n));
    case 4:
      return light("straw", "straw");
    case 5:
      return light("blossom", "blossom");
    default:
      return light("petal", nth(petals, n + (i % 6)));
  }
}

const files = new Map();
/** A picture as a file, made once for each of them. */
function fileOf(picture) {
  if (!files.has(picture)) files.set(picture, picture.toDataURL());
  return files.get(picture);
}

/** @param {{count?: number}} props Number of pieces. */
export default function HarvestRain({ count }) {
  const px = artPixel(window.innerWidth, window.innerHeight);
  const air = inTheAir();
  const look = ({ i, scale, duration, delay }) => {
    const [way, picture] = pieceOf(i, air);
    const { sways, turns, side, turn, long, pull = "linear" } = WAYS[way];
    const near = scale > 1.3 ? 1 : scale < 0.9 ? -1 : 0; // what is nearer is bigger, and passes by faster
    const own = 0.8 + ((i * 41) % 13) / 30; // nobody keeps time with anybody else
    const [fall, ...rest] = [duration * long * (1 - near * 0.14), side * own, turn * own];
    const early = [(i % 7) * 0.4, (i % 5) * 0.5]; // … and nobody begins at the beginning
    // whoever is down has done enough: below the edge a hundred pieces on the move keep the browser as busy as above it
    const times = rest.map((s, k) => Math.ceil((early[k] + delay + fall) / s));
    return {
      ...falling(fileOf(picture), picture.width, picture.height, Math.max(2, px + near)),
      "--sways": sways,
      "--turns": turns,
      "--around": i % 4 > 1 ? "normal" : "reverse",
      "--pull": pull,
      animationDuration: [fall, ...rest].map((s) => `${s.toFixed(2)}s`).join(),
      animationDelay: [delay, ...early.map((s) => -s)].map((s) => `${s}s`).join(),
      animationIterationCount: [1, ...times].join(),
    };
  };
  return <Rain count={count} look={look} />;
}
