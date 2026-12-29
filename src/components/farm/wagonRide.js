/* ====================================================================
   WAGON RIDE — how the hay wagon brings everybody to the first round
   --------------------------------------------------------------------
   Framework-free; farmScene.js plays it. While everybody waits, the wagon
   stands in the yard, and whoever comes sits in the hay. Then it takes them
   for a ride around the hills. The camera looks up into the sky, where a
   whole day goes by in a few seconds, and when it comes down to the valley
   again, the wagon is back as well: it stops where it will stand during the
   quiz.

   Where everything is depends on nothing but the seconds since the start
   (lib/launch.js), so every screen shows the same. Lengths are art pixels.
   ==================================================================== */

import { COUNT, LAUNCH } from "../../lib/launch.js";
import { settleDown } from "../scene/journey.js";
import { TAU, clamp, smooth } from "../scene/pixelTools.js";

/** The timetable, in seconds since the start of the countdown. */
const TIMES = {
  engine: 2.2,
  go: COUNT,
  up: [3.9, 5.7], // the valley sinks out of the picture …
  day: [4.4, 10.2], // … sun or moon go once around …
  down: [8.9, 10.6], // … and there it is again
  back: 9.5, // the wagon comes in from the left …
  stops: 11.5, // … and brakes all the way
  end: LAUNCH - 0.3,
};
/** How quickly it sets off, in art pixels per second and second. */
const PULL = 170;

/** How much of the valley's way out of the picture it has gone, 0 … 1. */
const sunkAt = (t) => {
  const [from, to] = TIMES.down;
  return smooth(...TIMES.up, t) * (1 - settleDown((t - from) / (to - from)));
};

/** Where sun or moon are on their way around a place at the lower edge; `disc` = where they start and end. */
function discAt(t, { W, H }, disc) {
  const f = smooth(...TIMES.day, t);
  if (f === 0 || f === 1) return disc;
  const [dx, dy] = [disc.x / W - 0.5, disc.y / H - 1];
  const a = Math.atan2(dy, dx) + f * TAU;
  const far = Math.hypot(dx, dy);
  return { x: (0.5 + Math.cos(a) * far) * W, y: (1 + Math.sin(a) * far) * H, r: disc.r };
}

/**
 * The ride, for farmScene.js.
 * @param {ReturnType<import("../scene/particles.js").createParticles>} fx The scene's sparks.
 * @param {ReturnType<import("./farmWagon.js").createWagon>} wagon The one vehicle of the scenery, with its crew.
 */
export function createFlight(fx, wagon) {
  let since = null; // when the countdown began (performance.now()); null = everybody waits

  const time = () => (since === null ? 0 : (performance.now() - since) / 1000);

  /** The wagon at a moment: the state to draw it in, see RideState in wagonPose.js. */
  const stateAt = (t, { H }, { parked }) => {
    if (t < TIMES.engine || t >= TIMES.stops) return parked;
    const { rig } = wagon;
    const away = t < TIMES.back;
    // so far it still has to go, or has it gone, and how fast it is
    const far = parked.x + rig.length + 16;
    const left = (TIMES.stops - t) / (TIMES.stops - TIMES.back);
    const s = Math.max(0, t - TIMES.go);
    const way = away ? (PULL * s * s) / 2 : -far * left * left;
    const speed = away ? PULL * s : (2 * far * left) / (TIMES.stops - TIMES.back);
    const starts = smooth(TIMES.engine, TIMES.engine + 0.2, t);
    const rests = smooth(TIMES.stops - 0.35, TIMES.stops, t);
    return {
      ...parked,
      x: parked.x + way,
      road: (x) => parked.road(x) + sunkAt(t) * H,
      way,
      speed,
      pan: 0,
      strokes: (t - TIMES.engine) * 9,
      power: 0.5 * starts * (1 - rests),
      lean: away ? smooth(0, 0.25, s) * (1 - smooth(0.6, 1.3, s)) : -clamp(1.4 - left * 2, 0, 0.8) * (1 - rests),
      ground: "dust",
      waiting: false,
      farmer: !away && left < 0.5 ? "brake" : "drive",
    };
  };

  return {
    /** Who travels along (the cue `crew`); at any time, also before the first picture. */
    setCrew: (list) => wagon.crew.set(list),

    /** Everybody waits (again). */
    wait() {
      since = null;
      wagon.rig.reset();
    },

    /** The countdown begins. */
    start() {
      since = performance.now();
    },

    /** From `start` until `wait`. */
    get flying() {
      return since !== null;
    },

    /** Seconds since the countdown began. */
    get time() {
      return time();
    },

    /** From now on there is only the valley, with the wagon parked in it, and the scene goes on by itself. */
    get landed() {
      return since !== null && time() > TIMES.end;
    },

    /**
     * Once per frame, for as long as the ride is what there is to be seen.
     * @param {{W: number, H: number, u: number, night: boolean}} scenery The same object while size and theme stay.
     * @param {number} dt Seconds.
     * @param {object} farm Where the ride ends: the valley of the first round, see `farm` in farmScene.js.
     */
    step(scenery, dt, farm) {
      wagon.rig.emit(fx, stateAt(time(), scenery, farm), dt);
    },

    /**
     * The whole picture.
     * @param {CanvasRenderingContext2D} ctx
     * @param {object} scenery
     * @param {(n: number) => number} snap Rounds to what the canvas can show.
     * @param {object} farm
     */
    draw(ctx, scenery, snap, farm) {
      const t = time();
      const sunk = sunkAt(t);
      farm.sky(ctx, discAt(t, scenery, farm.disc));
      if (sunk < 1) farm.land(ctx, sunk * scenery.H, (own) => wagon.rig.draw(own, stateAt(t, scenery, farm), snap));
      farm.sparks(ctx);
      farm.air(ctx);
    },

    /** Reduced motion: there will be only one picture of everybody waiting. They sit in the wagon already. */
    pose() {},
  };
}
