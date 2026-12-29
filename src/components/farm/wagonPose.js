/* ====================================================================
   WAGON POSE — where tractor and wagon are, and how they move
   --------------------------------------------------------------------
   Framework-free, and without a single picture: only numbers. Tractor and
   wagon each stand on the road with their own wheels, so on a hilltop they
   point in different directions; during a jump the wagon hangs on the tractor.
   wagonRig.js draws what is worked out here, wagonDust.js adds the smoke.

   A place on the tractor is seen from the ground below its rear axle, one on
   the wagon from the ground below its rear end: x to the front, y downwards.
   Lengths are art pixels, angles are radians (the nose points upwards), times
   are seconds.
   ==================================================================== */

import { dice } from "../scene/journey.js";
import { TAU, clamp, smooth } from "../scene/pixelTools.js";
import { turnOf } from "./easel.js";
import { TRACTOR } from "./tractorArt.js";
import { AXLES } from "./wagonArt.js";

/**
 * @typedef {object} RideState Where the hay wagon is and what is going on. Only the first six are always needed.
 *
 * @property {number} x Where the wagon's rear end is on the screen. The tractor is in front of it, to the right.
 * @property {(x: number) => number} road How far down the screen the road is at x (not rounded). All wheels stand on it.
 * @property {number} way How far it has driven, in art pixels: that turns the wheels.
 * @property {number} speed How fast it drives, in art pixels per second (180 to 260 is full speed).
 * @property {number} clock A clock for everything that lives by itself.
 * @property {boolean} night
 *
 * @property {number} [edge] Where on the screen the road breaks off, if it does: the wheels that are past it go
 *   straight ahead as long as those behind them still stand on the ground.
 * @property {number} [pan] How fast the camera goes along: smoke and dust stay behind by that much. `speed`, unless
 *   the camera stands still while the wagon drives (0) or both do something of their own.
 * @property {number} [strokes] How many strokes the engine has made so far (see `engine`). Every one of them gives a
 *   jolt and a puff of smoke.
 * @property {number} [power] 0 … 1: how hard the engine works. 0 = it is off, 0.4 = it runs, 1 = it coughs.
 * @property {number} [lean] 1 = it pulls as hard as it can and leans back, -1 = it brakes.
 * @property {number} [rearing] How far the tractor alone rears up on its hind wheels.
 * @property {number} [slip] 0 … 1: how much its hind wheels are slipping, …
 * @property {number} [spin] … and how much farther than `way` they have turned.
 *
 * @property {number} [lift] A little hop: how far everything is above the road.
 * @property {Flight|null} [flight] A big jump, from `jump`: then the road is only what the shadow falls on
 *   (`() => Infinity` = there is nothing below but air).
 * @property {number} [landed] Seconds since it came down again (left out or negative = it hasn't).
 *
 * @property {(i: number) => number} [jumped] Seconds since passenger i has jumped off the platform (negative = still
 *   stands there, and isn't drawn here). LEAP seconds later they are in the hay. Left out = everybody sits.
 * @property {(i: number) => [number, number]} [from] Where the middle of their face was when they did.
 * @property {(i: number) => (import("./rideMoves.js").Act|null)} [acts] What passenger i does by themselves, on top of how
 *   the wagon shakes them. For this their faces have to come from `riderOf` in riderArt.js.
 * @property {string} [farmer] "drive", "idle" (up to all kinds of things while waiting), "watch", "wave", "back" (turns
 *   around), "tug" (pulls the starter whenever `power` rises), "horn", "hold" (off the seat, and the hat is up in the
 *   air: it falls back onto the head within 0.12 s after the landing), "brake", "lift" (has the bag of seeds), "throw"
 *   (it is gone).
 * @property {{behind: number, pose?: string}|null} [dog] How far it is behind the wagon. From DOG_LEAP down to 0 it is
 *   flying (unless the wagon stands still, or it has a `pose`: "bark", "run"), at 0 it sits in the hay. null = it isn't
 *   there.
 * @property {boolean} [waiting] Everybody is at the station: there is a little surprise every few seconds, …
 * @property {number} [every] … so many of them from one to the next: 3.6, where nothing else is to be seen.
 * @property {"dust"|"petals"|"leaves"|"snow"|"mud"|null} [ground] What flies up behind the wheels.
 * @property {number} [snow] 0 … 1: how high the snow lies on the hay, the bonnet and all hats. If it is gone all at
 *   once (at the landing), it flies off in all directions.
 * @property {(x: number) => number} [white] 0 … 1: how much of the road is covered with snow at x on the screen. There
 *   the shadow is blue. Left out = all of it or nothing, as `snow` says.
 */

/**
 * @typedef {object} Flight Where tractor and wagon are during a jump; x is seen from the wagon's rear end.
 * @property {{x: number, y: number, a: number}} cart
 * @property {{x: number, y: number, a: number}} tractor
 * @property {number} air 0 … 1: how weightless everybody is.
 */

/** From the platform into the hay. */
export const LEAP = 0.55;
/** So far behind the wagon the dog takes off. */
export const DOG_LEAP = 30;
/** From the wagon's front end to the tractor's rear axle. */
export const GAP = 24;
/** From there to the tip of the daisy. */
export const NOSE = 54;

/* ---- where things are ---- */

/** A place on a vehicle, on the screen: [x, y]. The vehicle stands at x/y and points upwards by `a`. */
export const onto = ({ x, y, a }, dx, dy) => [
  x + dx * Math.cos(a) + dy * Math.sin(a),
  y - dx * Math.sin(a) + dy * Math.cos(a),
];

/** How steep it is for something with two axles `base` apart, the rear one of which is at x. */
export function slope(road, x, base) {
  let a = 0;
  for (let i = 0; i < 3; i++) {
    const wide = base * Math.cos(a);
    a = Math.atan2(road(x) - road(x + wide), wide);
  }
  return a;
}

/** The road as the wheels know it: past an edge it goes on straight ahead for them. */
const withoutEnd = (road, edge) => {
  const last = edge - 1; // right at the edge it isn't certain which side of it the road is on
  const up = (road(last) - road(last - 16)) / 16;
  return (x) => (x > last ? road(last) + up * (x - last) : road(x));
};

/** Where tractor and wagon are when nothing but the road carries them. */
function onRoad({ x, road: ground, edge, lift = 0, rearing = 0 }, long) {
  const road = edge === undefined ? ground : withoutEnd(ground, edge);
  const rear = x + AXLES.rear;
  const base = long - AXLES.rear - AXLES.front;
  const a = slope(road, rear, base);
  const front = rear + base * Math.cos(a);
  const bar = AXLES.front + GAP;
  const hind = front + bar * Math.cos(slope(road, front, bar));
  return {
    cart: { x: rear - AXLES.rear * Math.cos(a), y: road(rear) + AXLES.rear * Math.sin(a) - lift, a },
    tractor: { x: hind, y: road(hind) - lift, a: slope(road, hind, TRACTOR.base) + rearing },
  };
}

/**
 * Where tractor and wagon are.
 * @param {RideState} state
 * @param {number} long Of the wagon.
 */
export function place(state, long) {
  const { flight, x } = state;
  if (!flight) return onRoad(state, long);
  return { cart: { ...flight.cart, x: x + flight.cart.x }, tractor: { ...flight.tractor, x: x + flight.tractor.x } };
}

/** Tractor and wagon in the air, seen from the wagon's rear end; `y` = how high the coupling between them is. */
function hanging(y, nose, tail, long) {
  const [hx, hy] = TRACTOR.hitch;
  const [px, py] = onto({ x: 0, y: 0, a: tail }, long + GAP + hx, hy);
  const [tx, ty] = onto({ x: 0, y: 0, a: nose }, hx, hy);
  return { cart: { x: 0, y: y - py, a: tail }, tractor: { x: px - tx, y: y - ty, a: nose } };
}

/**
 * A jump from one place on the road to another one: the nose goes up first and comes down last, and the wagon follows
 * a little later.
 * @param {RideState} from The state when the wheels leave the road, …
 * @param {RideState} to … and when they are back on it.
 * @param {number} long Of the wagon.
 * @param {{high?: number, tilt?: number}} [how] How far it goes up above the straight line in between, and how far
 *   the nose points up and down on the way.
 * @returns {(f: number) => Flight} Where everything is at f = 0 … 1; at 0.5 they are highest, and hang there for a
 *   moment.
 */
export function jump(from, to, long, { high = 60, tilt = 0.17 } = {}) {
  const ends = [from, to].map((state) => {
    const { cart, tractor } = onRoad(state, long);
    const [, y] = onto(tractor, ...TRACTOR.hitch);
    const loose = hanging(y, tractor.a, cart.a, long);
    // on the road the bar between them can bend, in the air it can't: this is the difference
    const off = (name, real) => ({ x: real.x - state.x - loose[name].x, y: real.y - loose[name].y });
    return { y, nose: tractor.a, tail: cart.a, off: { cart: off("cart", cart), tractor: off("tractor", tractor) } };
  });
  const between = (key, f) => ends[0][key] + (ends[1][key] - ends[0][key]) * f;
  return (f) => {
    const y = between("y", f) - high * (1 - Math.abs(2 * f - 1) ** 2.3);
    const nose = between("nose", f) + Math.sin(f * TAU) * tilt;
    const tail = between("tail", f) + Math.sin(f ** 1.35 * TAU) * tilt * 0.85;
    const pose = hanging(y, nose, tail, long);
    const [start, end] = [1 - smooth(0, 0.3, f), smooth(0.7, 1, f)];
    for (const name of ["cart", "tractor"])
      for (const key of ["x", "y"]) pose[name][key] += ends[0].off[name][key] * start + ends[1].off[name][key] * end;
    return { ...pose, air: smooth(0, 0.22, f) };
  };
}

/**
 * On the way from the platform into the hay: up, over the edge, and down, with a somersault.
 * @param {[number, number]} from
 * @param {[number, number]} to
 * @param {number} f 0 … 1
 */
export function leap([x0, y0], [x1, y1], f) {
  const over = Math.min(y0, y1) - 26;
  return {
    x: x0 + (x1 - x0) * f,
    y: (1 - f) ** 2 * y0 + 2 * f * (1 - f) * (over * 2 - (y0 + y1) / 2) + f * f * y1,
    turn: smooth(0.08, 0.92, f) * TAU,
  };
}

/* ---- how things move ---- */

/**
 * Counts the strokes of the engine, for `strokes` in the state.
 * @param {number[]} beats When each of them sounds, in order.
 * @returns {(t: number) => number} A whole number at every beat. In between it gets on evenly, but after a last one
 *   it comes to rest.
 */
export function engine(beats) {
  const REST = 0.3;
  return (t) => {
    let k = 0;
    while (k < beats.length && beats[k] <= t) k++;
    if (!k) return 0;
    const wait = Math.min(REST, (beats[k] ?? Infinity) - beats[k - 1]);
    return k + Math.min(0.999, (t - beats[k - 1]) / wait);
  };
}

/** Something heavy falls onto springs: how far down it is `s` seconds later, from 1 to less and less. */
export const thud = (s, hz = 17, calm = 5) => (s < 0 || s > 3 ? 0 : Math.sin(s * hz) * Math.exp(-s * calm));

/** From one stone on the road to the next one, more or less. */
const STONES = 150;
/** How high something is thrown (0 … 1) when a wheel that has come so far goes over a stone. */
export function jolt(way) {
  const k = Math.floor(way / STONES);
  const s = way - (k + 0.1 + dice(k, 5) * 0.5) * STONES;
  return s > 0 && s < 40 ? Math.sin((s / 40) * Math.PI) : 0;
}

/** What happens while everybody waits, and how long it takes. After as many turns all of it has happened. */
export const SURPRISES = ["hiccup", "cat", "wave", "mouse", "hens", "bark", "back"];
const TAKES = 1.8;
/** So many seconds there are from one to the next at the station, where nothing else is to be seen. */
const OFTEN = 3.6;
/**
 * What is going on while the wagon waits: `what`, how far it has got, `f` = 0 … 1, and `since` when.
 * @param {number} clock
 * @param {number} [every] See RideState.
 */
export function surprise(clock, every = OFTEN) {
  const slot = Math.floor(clock / every);
  const f = (clock - slot * every) / TAKES;
  const what = f < 1 ? SURPRISES[turnOf(slot * 3 + Math.floor(slot / 7), 7)] : null;
  return { what, f: what ? f : 0, since: slot * every };
}

/**
 * The state with everything that was left out, and with what follows from it: `gait` = 0 … 1 how much of everything
 * that shakes comes from driving, `air` = how weightless everybody is, `going` = the surprise of the moment.
 * @param {RideState} state
 */
export function complete(state) {
  const s = {
    pan: state.speed,
    strokes: 0,
    power: 0,
    lean: 0,
    slip: 0,
    spin: 0,
    lift: 0,
    flight: null,
    landed: -1,
    jumped: () => 99,
    from: () => [0, 0],
    acts: () => null,
    farmer: "drive",
    dog: null,
    waiting: false,
    every: OFTEN,
    ground: null,
    snow: 0,
    white: () => (state.snow ? 1 : 0),
    ...state,
    gait: clamp(state.speed / 160, 0, 1),
    going: { what: null, f: 0 },
  };
  // what was in the air comes down in a moment
  s.air = s.landed >= 0 ? clamp(1 - s.landed / 0.1, 0, 1) : s.flight ? s.flight.air : 0;
  if (s.waiting) {
    s.going = surprise(s.clock, s.every);
    if (s.going.what === "hiccup") {
      s.strokes = s.going.f * 4;
      s.power = 0.75 * (1 - s.going.f);
    }
  }
  return s;
}

/** Seconds since passenger i has come down in the hay. */
export const seatedFor = (s, i) => s.jumped(i) - LEAP;
