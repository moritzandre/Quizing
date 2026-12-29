/* ====================================================================
   RIDE MOVES — the choreography of the way to the first round
   --------------------------------------------------------------------
   Pure: no canvas, and no clock of its own. What tractor, farmer, dog and
   everybody in the hay do at which second. The road and the timetable are in
   rideRoad.js, the sounds to it in lib/farmSounds.js; wagonRig.js draws the
   states that come out of here, and wagonRide.js puts it all together.

   Up to the edge of the last hill the wagon goes by the country's camera.
   Then it flies, and comes down on a screen that stands still: in the valley,
   a little to the left of the place where it is parked during a quiz
   (`goal`). From the landing on it belongs to the valley: farmWagon.js asks
   `arrivalAt` what happens until it has come to rest. So the last picture of
   the ride is the first one of the quiz.

   Lengths are art pixels, times are seconds since the countdown began.
   ==================================================================== */

import { dice } from "../scene/journey.js";
import { TAU, clamp, smooth } from "../scene/pixelTools.js";
import { TIMES } from "./rideRoad.js";
import { DOG_LEAP, LEAP, engine, jump, place } from "./wagonPose.js";

const { engine: STARTS, go: GO, summer: SUMMER, autumn: AUTUMN, winter: WINTER, jump: JUMP, land: LAND } = TIMES;
const { coughs, slips, seeds: SEEDS } = TIMES;
const [BRAKE, STOP] = TIMES.brake;

/** From when on the valley can be seen, coming up from below: until then nothing takes the eye off the giant sun. */
export const IN_SIGHT = 10.05;
/** So long after the landing nothing of the ride is left, apart from a lantern that still swings a little. */
export const AT_REST = 4;

/* ---- helpers ---- */

/** 0 … 1 … 0 within `long` seconds. */
const arc = (t, from, long) => (t > from && t < from + long ? Math.sin(((t - from) / long) * Math.PI) : 0);
/** 0, then 1 from one moment to another one, and 0 again; `a` and `b` = how long the way up and down takes. */
const hold = (t, from, to, a = 0.12, b = 0.2) => smooth(from, from + a, t) * (1 - smooth(to, to + b, t));
/** How fast something changes. */
const rate = (f, t) => (f(t + 0.004) - f(t - 0.004)) / 0.008;
/** What is going on: the last entry of a list of [since, what] that has begun. */
const latest = (list, t) => list.reduce((what, [since, next]) => (t >= since ? next : what), list[0][1]);

/* ---- the engine ---- */

/** When it can be heard: stroke by stroke as in `ride()` in lib/farmSounds.js. */
export const BEATS = (() => {
  const list = [
    ...[0, 0.12, 0.27].map((at) => coughs[0] + at),
    ...[0, 0.1, 0.21, 0.35, 0.5].map((at) => coughs[1] + at), // the last one is a bang
  ];
  const run = (from, to, a, b) => {
    for (let at = from; at < to - Math.min(a, b) / 2; at += a + (b - a) * ((at - from) / (to - from))) list.push(at);
  };
  run(STARTS, GO - 0.02, 0.2, 0.1);
  for (const [from, to] of [
    [GO, SUMMER],
    [SUMMER, AUTUMN],
    [AUTUMN, WINTER],
  ])
    for (let i = 0; i < 16; i++) list.push(from + ((to - from) * i) / 16);
  run(WINTER, JUMP - 0.05, 0.12, 0.21);
  run(JUMP, LAND - 0.2, 0.09, 0.07); // up there it whirrs, because it has nothing to pull
  run(BRAKE, STOP + 0.2, 0.11, 0.2);
  return list;
})();
const strokesAt = engine(BEATS);

/** How hard it works. */
function powerAt(t) {
  if (t < STARTS - 0.05) {
    const last = BEATS.reduce((so, at) => (at <= t ? at : so), -Infinity);
    return Math.min(1, 1.05 * Math.exp((last - t) * 5)); // it coughs, and dies away
  }
  if (t < GO) return 0.9;
  if (t < WINTER) return 0.45;
  if (t < JUMP) return 0.8;
  if (t < LAND - 0.2) return 0.3;
  return t < BRAKE ? 0 : 0.4 * (1 - smooth(STOP, STOP + 0.25, t));
}

/** How long the wheels slip each time, and how far they turn meanwhile without getting anywhere. */
const SLIP = 0.36;
const SPIN = 43;
const slipAt = (t) => slips.reduce((sum, at) => sum + arc(t, at, SLIP), 0);
/** As far as they have turned more than the wagon has driven; in the end it is nothing. */
const spinAt = (t) =>
  slips.reduce((sum, at) => sum - (SPIN / 2) * (1 + Math.cos(clamp((t - at) / SLIP, 0, 1) * Math.PI)), 0);

/** How far it leans back (1) or dives forward (-1); after it has stopped it swings once more. */
const leanAt = (t) =>
  hold(t, GO, 3.5, 0.15, 0.6) +
  0.7 * hold(t, WINTER, JUMP - 0.1, 0.3, 0.1) -
  hold(t, BRAKE, STOP - 0.08, 0.13, 0.08) +
  (t > STOP ? Math.sin((t - STOP) * 14) * Math.exp((STOP - t) * 6) * 0.6 : 0);

/* ---- farmer and dog ---- */

const FARMER = [
  [0, "watch"],
  [0.3, "tug"],
  [STARTS + 0.2, "drive"],
  [GO - 0.05, "horn"],
  [GO + 0.45, "drive"],
  [5.1, "wave"],
  [6, "drive"],
  [6.7, "back"], // are they all still there?
  [7.25, "drive"],
  [JUMP + 0.1, "hold"],
  [LAND + 0.12, "drive"],
  [BRAKE - 0.04, "brake"],
  [11.1, "lift"],
  [SEEDS, "throw"],
  [11.8, "wave"], // here we are! Then he sits down
  [12.9, "idle"],
];

/** The dog didn't expect that, and only barks at first. Then it runs, and is on the wagon before summer comes. */
const [DOG_RUNS, DOG_LEAPS] = [GO + 0.35, GO + 1.2];

const GROUND = [
  [0, "petals"],
  [SUMMER, "dust"],
  [AUTUMN, "leaves"],
  [WINTER, "snow"],
  [LAND, "dust"],
];
/** When the snow flies off: they are just over the edge, and it stays behind as a cloud. */
const SHAKEN = JUMP + 0.06;

/** What is the same on all screens. */
const showAt = (t) => ({
  strokes: strokesAt(t),
  power: powerAt(t),
  lean: leanAt(t),
  slip: slipAt(t),
  spin: spinAt(t),
  farmer: latest(FARMER, t),
  dog: { behind: 0 },
  ground: latest(GROUND, t),
});

/* ---- the landing ---- */

/**
 * How far the wagon still rolls after the landing, and how fast: for a moment as fast as that, then it brakes. (On a
 * phone it is about as long as the screen is wide, and whoever sits at the back wants to be seen, too.)
 */
const rollOf = (W) => {
  const far = W < 230 ? W * 0.12 : clamp(W * 0.15, 34, 90);
  return { far, v: far / (BRAKE - LAND + (STOP - BRAKE) / 2) };
};

/**
 * What happens in the valley, from the landing on.
 * @param {number} s Seconds since the wheels have touched the ground.
 * @param {number} W How wide the screen is.
 * @returns {object} A part of RideState (wagonPose.js), but `x` is seen from the place where the wagon stands in the end.
 */
export function arrivalAt(s, W) {
  const t = LAND + s;
  const { far, v } = rollOf(W);
  const long = STOP - BRAKE;
  const q = clamp(t - BRAKE, 0, long);
  return {
    ...showAt(t),
    x: -far + v * (Math.min(t, BRAKE) - LAND) + v * (q - (q * q) / (2 * long)),
    way: -v * Math.max(0, BRAKE - t), // then its wheels are locked
    speed: v * (1 - q / long),
    pan: 0,
    lift: 4.5 * arc(s, 0.06, 0.19), // it bounces once
    landed: s,
  };
}

/**
 * How much lower than usual the land lies: it comes up from below, at first with nothing but the tips of its mountains,
 * and shakes when the wagon hits it.
 */
export const risen = (t, H) =>
  t < LAND
    ? (1 - smooth(IN_SIGHT, LAND, t)) * H * 0.9
    : 2.4 * Math.abs(Math.sin((t - LAND) * 21)) * Math.exp((LAND - t) * 9);

/* ---- from the station to there ---- */

/** How far below the middle of the sun the wheels are when the wagon hangs in front of it: then everybody is in it. */
const BELOW = 40;

/**
 * The way on a screen of this size.
 * @param {{W: number, H: number}} home
 * @param {ReturnType<import("./rideRoad.js").layRoad>} road
 * @param {{y: number}} sun The giant one behind the last hill (`sunPlace` in rideSky.js).
 */
export function layDrive({ W, H }, road, sun) {
  const { upright } = road;
  const { far, v } = rollOf(W);
  const aloft = LAND - JUMP;
  /** Where the rear end of a vehicle of this length is on the screen, as long as it is on the road. */
  const rearAt = (t, length) => road.wayAt(t, length) - road.cameraAt(t).x - length / 2;
  /** The road on the screen: for every x how far down it is. */
  const rowAt = (t) => {
    const camera = road.cameraAt(t);
    return (x) => road.base - road.height(x + camera.x) + camera.y;
  };
  const edgeAt = (t) => road.at.lip - road.cameraAt(t).x;
  /** Where on the screen it is covered with snow. */
  const whiteAt = (t) => {
    const camera = road.cameraAt(t);
    return (x) => road.part("winter", x + camera.x);
  };
  const paces = { way: rate(road.wayAt, JUMP), pan: rate((t) => road.cameraAt(t).x, JUMP) };

  /** How far the wheels have turned. It is counted from the end, because there a wagon stands whose `way` is 0. */
  const last = -v * (BRAKE - LAND);
  const coasts = ((paces.way + v) / 2) * aloft; // in the air they get slower and slower
  const wayAt = (t) => {
    const s = t - JUMP;
    if (s < 0) return last - coasts + road.wayAt(t) - road.wayAt(JUMP);
    return last - coasts + paces.way * s + ((v - paces.way) / aloft / 2) * s * s;
  };

  /** The dog waits by the steps, so far behind the wagon. (On a phone there is no room for it.) */
  const waits = upright ? DOG_LEAP + 10 : 12;
  /** Where it is until it sits in the hay. Its paws never slide: how far it is behind follows from both their ways. */
  const dogAt = (t, length) => {
    if (t <= GO) return { behind: waits };
    if (t >= DOG_LEAPS) return { behind: Math.max(0, DOG_LEAP * (1 - (t - DOG_LEAPS) / 0.45)) };
    const gone = (at) => road.wayAt(at, length) - road.wayAt(GO, length);
    if (t < DOG_RUNS) return { behind: waits + gone(t), pose: "bark" };
    const long = DOG_LEAPS - DOG_RUNS;
    const f = (t - DOG_RUNS) / long;
    const far = waits + gone(DOG_LEAPS) - DOG_LEAP; // so far it has to run, …
    const fast = rate(gone, DOG_LEAPS) * long; // … and in the end it is as fast as the wagon
    return { behind: waits + gone(t) - f * f * ((3 - 2 * f) * far - (1 - f) * fast), pose: "run" };
  };

  /** The rear end in the air: it goes on as it came, hangs in front of the sun, and comes down where it will roll on. */
  const soarAt = (u, length, goal) => {
    const [x0, x1] = [rearAt(JUMP, length), goal.x - far];
    const [v0, v1] = [rate((t) => rearAt(t, length), JUMP) * aloft, v * aloft];
    const curve = (f) => (1 - f) ** 2 * ((1 + 2 * f) * x0 + f * v0) + f * f * ((3 - 2 * f) * x1 - (1 - f) * v1);
    // (it leans back, so all faces are farther to the left than the wheels. And where a phone is too narrow for the whole
    // of it, it is better to miss the tip of the daisy than the ones who sit at the back)
    const middle = upright ? Math.min(W * 0.54 - length / 2, W + 10 - length * 0.95) : W * 0.52 - length / 2;
    return curve(u) + (middle - curve(0.5)) * 16 * (u * (1 - u)) ** 2;
  };

  /**
   * The jump itself, for `flight` in the state.
   * @returns {(u: number) => import("./wagonPose.js").Flight} u = 0 … 1 on the way.
   */
  const flightOf = ({ long, length }, goal) => {
    const onRoadAt = (t) => ({ x: rearAt(t, length), road: rowAt(t), edge: edgeAt(t) });
    const [from, to] = [onRoadAt(JUMP), { x: goal.x - far, road: () => goal.y }];
    const heightOf = ({ cart, tractor }) => (cart.y + tractor.y) / 2;
    const over = (high) => jump(from, to, long, { high, tilt: 0.19 });
    /** How fast it goes up at the edge, on the road and then in the air: it must not make a difference. */
    const came = rate((t) => heightOf(place(onRoadAt(t), long)), JUMP - 0.005) * aloft;
    const goes = (high) => (heightOf(over(high)(0.004)) - heightOf(over(high)(0))) / 0.004;
    /** So it takes its time at first, k = 0 … 1. */
    const warp = (u, k) => u - k * u * (1 - u) ** 3;
    let [high, k] = [H * 0.4, 0.75];
    for (let i = 0; i < 3; i++) {
      const half = warp(0.5, k);
      const [low, up] = [heightOf(over(0)(half)), heightOf(over(1)(half))];
      high = Math.max(20, (low - sun.y - BELOW) / (low - up));
      k = clamp(1 - came / goes(high), 0, 1);
    }
    const flight = over(high);
    return (u) => flight(warp(u, k));
  };

  return {
    /**
     * What is going on at second t, up to the landing.
     * @param {number} t
     * @param {{long: number, length: number}} vehicle How long the wagon is, and all of it with the tractor.
     * @param {{x: number, y: number}} goal Where it will stand: its rear end, and the row of its wheels.
     * @returns {object} RideState (wagonPose.js) without what the caller knows better: clock, night and passengers.
     */
    stateAt(t, { long, length }, goal) {
      const snow = t < SHAKEN ? smooth(7.75, 8.9, t) : 0;
      const show = { ...showAt(t), dog: dogAt(t, length), way: wayAt(t), snow };
      if (t <= GO) return { ...show, x: rearAt(0, length), road: rowAt(0), speed: 0 };
      if (t < JUMP)
        return {
          ...show,
          x: rearAt(t, length),
          road: rowAt(t),
          edge: edgeAt(t),
          white: whiteAt(t),
          speed: Math.abs(rate(road.wayAt, t)),
          pan: rate((at) => road.cameraAt(at).x, t),
          rearing: 0.16 * hold(t, GO + 0.02, GO + 0.3, 0.18, 0.25),
        };
      const u = (t - JUMP) / aloft;
      return {
        ...show,
        x: soarAt(u, length, goal),
        road: t > LAND - 0.4 ? () => goal.y + risen(t, H) : () => Infinity,
        speed: paces.way + (v - paces.way) * u,
        pan: paces.pan * (1 - smooth(JUMP + 0.6, LAND - 0.1, t)),
        flight: flightOf({ long, length }, goal)(u),
      };
    },
  };
}

/* ---- the passengers ---- */

/** When somebody jumps off the platform, the i-th of n: everybody sits before it sets off. */
export const leapAt = (i, n) => 0.35 + (i * 1.7) / Math.max(4, n - 1);
/** Whoever comes when the countdown is over by then doesn't jump any more: they are simply there. */
export const LAST_LEAP = GO - LEAP;

/**
 * @typedef {object} Act What somebody does by themselves, on top of how the wagon shakes them.
 * @property {number} x How far they lean forward, …
 * @property {number} y … and how far down they are.
 * @property {Array<number|string|null>} arms See `drawArms` in riderArt.js.
 * @property {string} legs See LEGS there.
 * @property {number} hat How high above their head their hat is.
 */

/** Nothing at all: they just sit there. @type {Act} */
export const AT_EASE = { x: 0, y: 0, arms: [0, 0], legs: "tuck", hat: 0 };

/** Where passenger i sits: 0 = at the very back … 1 = in front, right behind the tractor. `plan` = the wagon's. */
export const sitsAt = ({ long, seats }, i) => (seats[i] ? (seats[i].x - 26) / (long - 44) : 0);

/**
 * What a passenger does at second t.
 * @param {number} t
 * @param {number} i Who it is.
 * @param {number} along See `sitsAt`.
 * @param {number} [seated] When they came down in the hay.
 * @returns {Act}
 */
export function actAt(t, i, along, seated = -9) {
  if (t > 12.6) return AT_EASE;
  const own = dice(i, 41); // nobody is as quick as the others
  const act = { x: 0, y: 0, arms: [0, 0], legs: "tuck", hat: 0 };
  /** Both arms up in the air, as far as that. */
  const arms = (left, right = left) => (act.arms = [Math.max(act.arms[0], left), Math.max(act.arms[1], right)]);

  if (t < GO) {
    // there they are! And then they can hardly wait
    const cheers = arc(t, seated, 0.55);
    arms(cheers * 0.9);
    act.y = -3 * cheers - Math.abs(Math.sin(t * 8 + i * 1.7)) * 1.8 * smooth(seated + 0.6, GO, t);
    return act;
  }
  if (t < SUMMER) {
    // it sets off with a jerk, and joy runs through the rows from front to back
    const jerk = Math.exp((GO - t) * 4) * smooth(GO, GO + 0.06, t);
    const joy = arc(t, 3.85 + (1 - along) * 0.3, 0.46);
    act.x = -6 * jerk;
    act.y = -4 * joy;
    act.hat = 4 * arc(t, GO + 0.03, 0.27) + 2 * joy;
    arms(Math.max(0.8 * jerk, 0.88 * joy));
  } else if (t < AUTUMN) {
    // summer: all arms sway to the music, and some of them wave their hats
    const sun = hold(t, SUMMER + own * 0.2, AUTUMN - 0.25);
    const sway = Math.sin(((t - SUMMER) / 0.75) * TAU);
    const waves = own > 0.68;
    act.x = 1.6 * sway * sun;
    act.hat = waves ? 4 * sun : 0;
    arms((waves ? 0 : 0.74 + 0.24 * sway) * sun, (waves ? 0.92 : 0.74 - 0.24 * sway) * sun);
  } else if (t < WINTER) {
    // autumn: some of them reach for the leaves
    const reach = own < 0.55 ? hold(t, AUTUMN + own * 0.5, 6.62) : 0;
    arms(reach * (0.62 + 0.3 * Math.sin(t * 9 + i * 2)), reach * (0.62 - 0.3 * Math.sin(t * 9 + i * 2)));
  } else if (t < JUMP) {
    // winter: they shiver, and lean forward when the wheels slip, as if that could help
    const push = slips.reduce((sum, at) => sum + arc(t, at - 0.03 + own * 0.05, 0.46), 0);
    act.x = 5.5 * push + Math.sin(t * 74 + i) * 0.5 * (1 - push);
    act.y = -1.5 * push;
    if (t > WINTER + 0.1 + own * 0.25) act.arms = push > 0.3 ? ["across", "push"] : ["rub", "hug"];
  }
  // Heads down where the branches hang low! At the back they are still at it when winter begins.
  const ducks = arc(t, 6.72 + (1 - along) * 0.36, 0.38) + arc(t, 7.28 + (1 - along) * 0.3, 0.36);
  act.y += 5 * ducks;
  if (ducks > 0.3) act.arms = ["hat", "hat"];

  // whee!
  const flies = hold(t, JUMP - 0.04, LAND - 0.02, 0.26, 0.1);
  if (flies > 0) {
    act.x *= 1 - flies;
    act.y -= (6 + 5 * own) * flies;
    act.arms = [1.9, -1.9].map((side) => (0.86 + 0.14 * Math.sin(t * 12 + i * 1.7 + side)) * Math.min(1, flies * 1.6));
    act.legs = `kick${Math.floor(t * 9 + i * 1.3) % 4}`;
  }
  if (t > JUMP) act.hat = (3.5 + 3 * own + Math.sin(t * 7 + i)) * hold(t, JUMP + 0.1, LAND + 0.05, 0.4, 0.17);
  if (t < LAND) return act;

  // down again: they hold on, tumble forward when it brakes, and swing back
  const grip = hold(t, LAND + 0.05, BRAKE, 0.1, 0.2);
  const falls = hold(t, BRAKE + own * 0.06, STOP - 0.04, 0.16, 0.14);
  act.x += 5.5 * falls - 3 * arc(t, STOP + 0.06, 0.34);
  arms(Math.max(0.3 * grip, falls * (0.52 + 0.18 * Math.sin(t * 23 + i * 2))));
  // and there it flies, the bag of seeds
  const looks = hold(t, SEEDS + 0.06 + own * 0.08, 11.85, 0.12, 0.4);
  act.y -= 3 * looks;
  arms(...wavesBoth(t, i).map((arm) => arm * looks));
  return act;
}

/** Both arms up in the air, and they wave. */
const wavesBoth = (t, i) => [1.9, -1.9].map((side) => 0.76 + 0.13 * Math.sin(t * 14 + i * 1.7 + side));
/** Something with one arm: the one on the right (1) or on the left (-1). */
export const oneArm = (side, arm, other = 0) => (side > 0 ? [other, arm] : [arm, other]);

/**
 * What somebody does every now and then while the quiz goes on, [how long, what]. `s` = seconds since it began, `up` =
 * 0 … 1 … 0 on the way, `side` = 1 or -1, as they like it.
 */
const PASTIMES = [
  // hello, everybody!
  [1.9, (s, up, side) => ({ y: -1.5 * up, arms: oneArm(side, (0.76 + 0.14 * Math.sin(s * 16)) * up) })],
  // hats off
  [1.7, (s, up, side) => ({ hat: 4.5 * up, arms: oneArm(side, up > 0.4 ? "hat" : 0.5 * up) })],
  // is there anything to be seen?
  [2.6, (s, up, side) => ({ x: 1.6 * side * Math.sin(s * 2.4), y: -2 * up, arms: oneArm(side, "shade") })],
  // a good stretch
  [2.2, (s, up) => ({ y: -2.5 * up, arms: [0.82 * up, 0.82 * up] })],
  // they sway to a song that only they can hear
  [
    3.6,
    (s, up) => {
      const sway = Math.sin(s * 5.2);
      return { x: 1.8 * sway * up, arms: [(0.7 + 0.18 * sway) * up, (0.7 - 0.18 * sway) * up] };
    },
  ],
];

/**
 * What a passenger does in the valley, as long as the quiz goes on. Most of the time they just sit there.
 * @param {number} clock One that always runs.
 * @param {number} i Who it is.
 * @param {{calm?: number, joy?: {from: number, to: number}}} [when] `calm` = nothing begins before that, `joy` = from
 *   when until when there is something to be happy about.
 * @returns {Act}
 */
export function restAt(clock, i, { calm = -Infinity, joy } = {}) {
  if (joy) {
    const much = hold(clock - dice(i, 43) * 0.3, joy.from, joy.to - 0.5, 0.12, 0.2);
    const hop = Math.abs(Math.sin((clock - joy.from) * 7 + i)) * much;
    if (much) return { ...AT_EASE, y: -4 * hop, hat: 2.5 * hop, arms: wavesBoth(clock, i).map((arm) => arm * much) };
  }
  const every = 9 + 5 * dice(i, 44);
  const slot = Math.floor(clock / every + dice(i, 45));
  const from = (slot - dice(i, 45)) * every;
  const [long, what] = PASTIMES[Math.floor(dice(slot, i + 0.7) * PASTIMES.length)];
  const s = clock - from;
  if (s > long || from < calm || dice(slot, i + 0.6) < 0.35) return AT_EASE;
  return { ...AT_EASE, ...what(s, hold(s, 0, long - 0.3, 0.25, 0.3), dice(slot, i + 0.8) < 0.5 ? -1 : 1) };
}

/* ---- the bag of seeds ---- */

/** How long the bag is in the air: as long as it whistles. */
export const THROW = 0.62;
/** … and which part of that is over when its string comes loose, and the seed runs ahead. */
export const OPENS = 0.34;

/**
 * The bag that the farmer has thrown, and what comes out of it.
 * @param {number} s Seconds since the throw.
 * @param {[number, number]} from Where it was in his hands.
 * @param {[number, number]} to Where it is in the end: out of the picture.
 * @returns {null|{f: number, x: number, y: number, turn: number, seed: null|{x: number, y: number, turn: number}}}
 */
export function bagAt(s, [x0, y0], [x1, y1]) {
  const f = s / THROW;
  if (f <= 0 || f >= 1) return null;
  const up = 1.5 * f - 0.5 * f * f; // what is thrown gets slower
  const [x, y] = [x0 + (x1 - x0) * smooth(0, 0.85, f), y0 + (y1 - y0) * up];
  const ahead = clamp((f - OPENS) / (1 - OPENS), 0, 1);
  const seed = ahead > 0 ? { x, y: y - 52 * ahead ** 0.8, turn: 0.25 + ahead * 5 } : null;
  return { f, x, y, turn: f * TAU * 1.1, seed };
}
