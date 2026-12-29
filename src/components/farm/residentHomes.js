/* ====================================================================
   RESIDENT HOMES — where everybody belongs
   --------------------------------------------------------------------
   Framework-free. Where the dog lies and the pig has its mud, which corners
   of the yard the flock likes, where one of the herd grazes in front of the
   hay wagon, and where the ducks go while that hides their pond. All of it
   follows from what residentPlaces.js knows about a valley, so it is right
   for every window and every season.
   ==================================================================== */

import { clamp } from "../scene/pixelTools.js";
import { atOnce } from "./residentPlaces.js";
import { SEASONS } from "./seasons.js";

/**
 * The hay wagon changes a few things: it is "parked" in the yard, "awaited" there, or there is a list of quizzes in the
 * middle of the picture, and the yard is empty ("idle").
 */
const whenIsIt = (v) => (v.parked ? "parked" : v.awaited ? "awaited" : "idle");

/**
 * Where everybody is at home. Looking for that takes a few milliseconds.
 * @param {object} v A finished valley.
 * @param {object} places See createPlaces() in residentPlaces.js; it has to know already whether the wagon is there.
 * @param {"parked"|"awaited"|"idle"} [when]
 * @yields after every millisecond or so
 */
export function* findHomes(v, places, when = whenIsIt(v)) {
  const { W, H, k, margin, season, wide, parking } = v;
  const [left, right, mid] = [margin, margin + W, margin + W / 2]; // what of the near layer is on the screen
  const [parked, awaited] = [when === "parked", when === "awaited"];
  const isNear = (p, x, y, far) => !!p && Math.abs(p.x - x) < far * k && Math.abs(p.y - y) < 26 * k;
  /** How much closer it is to a place than so many pixels. */
  const tooNear = (p, x, y, far) => (p ? Math.max(0, far * k - Math.hypot(x - p.x, y - p.y)) : 0);
  // Every other season they are at home the other way round, or one would soon know where to look.
  const isTurned = wide && SEASONS.findIndex(({ key }) => key === season.key) % 2 === 1;
  /** Room for somebody on this side of the hay wagon, as near to a place as possible, but not in front of somebody. */
  const inFront = (wide, high, x, y, somebody) =>
    places.roomFor(wide, 4, high, { x, y, down: 1.2 }, (x, y) =>
      y < parking.y + 3 || (somebody && Math.abs(x - somebody.x) < 40) ? Infinity : 0,
    );

  // While the hay wagon hides pasture and pond, one of the herd grazes in front of the tractor (or of the wheels), and the
  // ducks are ashore. (On a phone the pasture is a part of the yard anyway.)
  const { pasture } = places.meadows;
  const beside = Math.max(left + W * 0.68, parking.x + 98);
  const lawn = wide
    ? inFront(26, 20, isTurned ? left + W * 0.5 : beside, v.yard + 24 * k)
    : inFront(18, 13, (pasture.x0 + pasture.x1) / 2, pasture.y1);
  yield;
  const shore = wide ? inFront(32, 13, isTurned ? beside : left + W * 0.52, v.yard + 28 * k, lawn) : null;
  yield;
  /** Whoever lies in front of the pond hides the ducks. */
  const isWet = (x, y) => Math.abs(x - v.pond.x) < v.pond.rx + 10 && y > v.pond.y && y < v.pond.y + v.pond.ry + 14;

  const { steps, door } = v.house;
  const threshold = { x: Math.round(steps.x + steps.w * 0.62), y: Math.max(steps.y, door.y) + 1 };
  // the mud of the pig: not in front of the door, and nowhere where the wagon hides it one day
  const size = Math.round(34 * clamp(k, 0.85, 1.2));
  const mire = places.roomFor(size, 6, 15, { x: mid, y: v.yard + 14 * k, across: 0 }, (x, y) => {
    if (x - size / 2 < left + 2 || x + size / 2 > right - 2 || places.isBehindWagon(x, y)) return Infinity;
    // (right in front of the dog it would hide it)
    if (tooNear(threshold, x, y, wide ? 26 : 30)) return Infinity;
    // (on a phone there isn't always room for a pig)
    if (!wide && (isWet(x, y) || tooNear(lawn, x, y, 40))) return Infinity;
    const others = tooNear(threshold, x, y, 36) * 3 + tooNear(lawn, x, y, 48) * 2 + tooNear(shore, x, y, 48) * 2;
    const middle = Math.max(0, W * 0.24 - Math.abs(x - mid));
    return others + middle + (isWet(x, y) ? 60 : 0);
  });
  yield;

  const isIdle = wide && !parked && !awaited; // there is a list in the middle of the picture
  const step = isIdle ? { x: Math.round(steps.x + steps.w * 0.12), y: threshold.y } : threshold;
  const isCovered = places.hidden(step.x, step.y, 8, 14); // by a heap of leaves, or by the hay wagon
  /** Right beside the door, where nothing is in the way. */
  const nextTo = () => {
    const near = { x: step.x, y: step.y + 3, down: 1.6 };
    return places.roomFor(18, 3, 14, near, (x, y) => (isNear(step, x, y, 34) && !isWet(x, y) ? 0 : Infinity));
  };
  const outside = () =>
    places.roomFor(20, 4, 14, { x: threshold.x, y: parking.y + 8, down: 1.2 }, (x, y) =>
      y < parking.y + 3 || isWet(x, y) ? Infinity : tooNear(lawn, x, y, 40) + tooNear(mire, x, y, 48),
    );
  const doorstep = (isCovered > 0.2 && nextTo()) || (isCovered >= 0.5 && outside()) || step;
  yield;
  // On a phone the hay wagon leaves hardly any room in front of it, and then the pig stays at home.
  const mud = wide || (!parked && !awaited) ? mire : null;

  // The flock has a few places it likes, spread over the yard, but none right under the nose of the dog. As long as
  // the hay wagon is still to come, it is right in its way, but nowhere where the wagon would shut it in.
  const haunts = [];
  const isTaken = (x, y) =>
    isNear(doorstep, x, y, wide ? 46 : 30) ||
    haunts.some((h) => isNear(h, x, y, 44)) ||
    (awaited && wide && places.isBehindWagon(x, y)) ||
    (parked && wide && (isNear(lawn, x, y, 38) || isNear(shore, x, y, 38)));
  const lookFor = function* (wishes) {
    for (const f of wishes) {
      const wish = { x: left + W * f, y: v.yard + 14 * k, down: 0.7 };
      const spot = places.roomFor(Math.round(38 * Math.max(0.8, k)), 7, 13, wish, (x, y) =>
        isTaken(x, y) ? Infinity : tooNear(mud, x, y, 48) * 2,
      );
      if (spot && Math.abs(spot.x - wish.x) < W * 0.2) haunts.push(spot);
      yield;
    }
  };
  if (!wide) yield* lookFor([0.7, 0.3]);
  else if (awaited) yield* lookFor([0.4, 0.88, 0.24, 0.62]);
  else if (isTurned && parked) yield* lookFor([0.1, 0.24, 0.9, 0.42]);
  if (!haunts.length && wide) yield* lookFor([0.9, 0.42, 0.24, 0.6]);
  if (isIdle) haunts.length = Math.min(1, haunts.length);
  return {
    parked,
    isIdle,
    /** Where the dog lies. */
    doorstep,
    /** The middle of the pig's mud, and how wide that is. */
    mire: mud && { x: mud.x, y: mud.y - 2, wide: size },
    /** Where the flock likes to be, and where it is at the moment. */
    haunts,
    haunt: haunts[0] || { x: mid, y: H - 8 },
    /** Where one of the herd grazes on this side of the hay wagon, and where the ducks are ashore meanwhile. */
    lawn: parked || !wide ? lawn : null,
    shore: parked ? shore : null,
    // what there is to swim on: in the rain a puddle will do (and on a phone there is no pond)
    pool: (parked && wide) || !v.pond.rx ? v.puddles[0] || null : v.pond,
  };
}

/** Where everybody is at home right now. What has been found once is kept in `places.homes`, see `lookAgain` there. */
export function homesOf(v, places) {
  const when = whenIsIt(v);
  return (places.homes[when] ||= atOnce(findHomes(v, places, when)));
}
