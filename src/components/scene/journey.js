/* ====================================================================
   JOURNEY — what every flight to the first round needs
   --------------------------------------------------------------------
   Framework-free. The flights themselves are the editions' own
   (space/rocketFlight.js, xmas/santasFlight.js, farm/wagonRide.js);
   lib/launch.js says how long they take.
   ==================================================================== */

import { clamp } from "./pixelTools.js";

/** 0 … 1, slowing down to nothing. */
export const settleDown = (f) => 1 - (1 - clamp(f, 0, 1)) ** 2;

/** The same "random" number (0 … 1) for the same question, so that all screens show the same. */
export const dice = (a, b) => {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/**
 * Pictures that are painted when they are needed, or one by one while there is time.
 * @param {Object<string, () => any>} makers What they return may be unfinished: then it has a `work(until)`, which
 *   goes on until that moment (performance.now()) and returns true once there is nothing left to do.
 * @returns {{get: (name: string) => any, has: (name: string) => boolean, work: (until?: number) => boolean}} `work` does a
 *   few milliseconds of that in advance, and says whether everything is there by now; `has` says it of one picture.
 */
export function lazily(makers) {
  const made = {};
  const done = new Set();
  const names = Object.keys(makers);
  const finish = (name, until) => {
    made[name] ??= makers[name]();
    if (!made[name].work || made[name].work(until)) done.add(name);
  };
  return {
    get(name) {
      if (!done.has(name)) finish(name);
      return made[name];
    },
    has: (name) => done.has(name),
    work(until = performance.now() + 5) {
      const next = names.find((name) => !done.has(name));
      if (next) finish(next, until);
      return done.size === names.length;
    },
  };
}

/**
 * Everybody who travels along.
 * @param {(color: ?string, emoji: ?string, i: number) => any} faceFor How to draw somebody.
 * @param {(n: number) => object} planFor What a vehicle for so many looks like.
 */
export function createCrew(faceFor, planFor) {
  let list = [];
  let plan = planFor(0);
  return {
    /** `{id, i, face, x, hop}`: `i` = the seat, `x` = where they stand (null = not here yet), `hop` = 1 … 0 while they do. */
    get list() {
      return list;
    },
    get plan() {
      return plan;
    },
    /** @param {Array<{id: string, color: ?string, emoji: ?string}>} crew The cue `crew`. */
    set(crew) {
      const before = new Map(list.map((one) => [one.id, one]));
      list = (Array.isArray(crew) ? crew : []).map(({ id, color, emoji }, i) => {
        const old = before.get(id);
        const look = `${color}${emoji}`;
        if (old?.look === look) return Object.assign(old, { i });
        const face = faceFor(color, emoji, i);
        return old ? Object.assign(old, { i, look, face }) : { id, i, look, face, x: null, hop: 0 };
      });
      plan = planFor(list.length);
    },
    /** `planFor` has another answer now, for as many as before. */
    replan() {
      plan = planFor(list.length);
    },
    /**
     * While they wait: whoever is new comes running, everybody finds their place, and somebody always hops.
     * @param {(i: number) => {x: number}} placeOf
     * @param {(i: number) => number} from Where a new one comes from.
     * @param {number} speed Art pixels per second.
     * @param {boolean} calm Nobody hops any more.
     */
    gather(dt, placeOf, from, speed, calm) {
      for (const one of list) {
        const { x } = placeOf(one.i);
        one.x ??= from(one.i);
        const way = x - one.x;
        one.x += Math.sign(way) * Math.min(Math.abs(way), (speed + Math.abs(way) * 1.6) * dt);
        one.hop = Math.max(0, one.hop - dt * 2.2);
        if (!calm && !one.hop && Math.random() < dt * 0.16) one.hop = 1; // … and can't wait
      }
    },
    /** Everybody is where they belong. */
    settle(placeOf) {
      for (const one of list) one.x = placeOf(one.i).x;
    },
  };
}
