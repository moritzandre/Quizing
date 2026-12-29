/* ====================================================================
   RESIDENT FLIERS — whoever is at home in the air
   --------------------------------------------------------------------
   Framework-free. Butterflies from flower to flower, bees between the hives
   and the beds, sparrows on every edge there is, bats around the roof of the
   barn on misty nights. All of them keep to the sides of the picture. How a
   habit works: see residentHabits.js.
   ==================================================================== */

import { between, clamp, oneOf } from "../scene/pixelTools.js";
import { be, cast, createBody, flight, fly } from "./residentBody.js";
import { a, chance } from "./residentHabits.js";

/** From flower to flower, and never straight ahead. As long as there are none, any place in the sun will do. */
export const butterflyHabit = (w) =>
  function* (me) {
    const wings = { even: true, rate: 10, flutter: 2.5 };
    for (;;) {
      const goal = w.flower(me) || w.sunny(me) || beyond(me, w);
      const { x, y } = goal;
      const secs = flight(me, x, y, 34, 0.9, 2.6);
      yield fly((me.x + x) / 2 + between(-12, 12), Math.min(me.y, y) - between(8, 24), secs, 0, wings);
      yield fly(x, y, secs, 3, wings);
      // (until somebody picks the flower)
      const until = () => !goal.stands();
      yield be("sit", a(4), 0, { until });
      if (chance(0.4)) continue;
      yield be("fly", between(0.3, 0.8), 4, { until });
      yield be("sit", a(3), 0, { until });
    }
  };
/** Out of the picture, on the side where somebody is. */
const beyond = (me, w) => ({ x: me.x < w.mid ? w.left - 9 : w.right + 9, y: me.y - 10, stands: () => true });

/** Out to the flowers, from one to the next, and home again. */
export const beeHabit = (w) =>
  function* (me) {
    const [x, y] = w.hive;
    for (;;) {
      // nobody sees what goes on inside
      yield be("fly", a(3), 0, { each: () => (me.alpha = 0) });
      [me.x, me.y] = [x, y];
      for (let n = oneOf([1, 2, 2, 3]); n > 0; n--) {
        const goal = w.flower(me);
        if (!goal) break;
        const secs = flight(me, goal.x, goal.y, 26, 0.8, 3.4);
        yield { ...fly(goal.x, goal.y - 1, secs, 7, { rate: 16, flutter: 2 }), each: () => (me.alpha = 1) };
        yield be("fly", between(0.9, 2.2), 14);
      }
      yield fly(x, y, flight(me, x, y, 26, 0.8, 3.4), 6, { rate: 16, flutter: 2 });
    }
  };

/** Sparrows sit wherever there is an edge. */
export const sparrowHabit = (w) =>
  function* (me) {
    yield be("sit", between(0, 3));
    for (;;) {
      const what = Math.random();
      if (!me.perch) yield* moving(me, w);
      else if (what < 0.4) {
        yield be("sit", a(3));
        yield be("blink", 0.13);
      } else if (what < 0.6) yield be("sit", a(1.2), 0, { dir: -me.dir });
      else if (what < 0.76) yield be("peck", between(0.6, 1.6), 5);
      else if (what < 0.95 || !w.mayGo(me)) yield* hopping(me);
      else yield* moving(me, w);
    }
  };
/** One hop after the other along the edge. */
function* hopping(me) {
  const { x, to } = me.perch;
  const room = (dir) => (dir > 0 ? to - 3 - me.x : me.x - x - 3);
  if (room(me.dir) < 4) me.dir *= -1;
  for (let n = oneOf([1, 2, 3]); n > 0; n--) {
    const step = room(me.dir) > 4 ? me.dir * 22 : 0;
    yield be("sit", 0.34, 0, { hop: 22, air: "hop", each: (_, t, dt) => (me.x += t < 0.17 ? step * dt : 0) });
  }
}
/** Off to another edge. */
function* moving(me, w, next = w.edgeFor(me)) {
  if (!next) {
    yield be("sit", 2);
    return;
  }
  const [perch, x] = next;
  w.leave(me);
  yield fly(x, perch.at(x), flight(me, x, perch.at(x), 60, 0.7, 3.2), 14, { rate: 13 });
  w.mount(me, perch);
}
/** Up and away, until everything is calm again. */
export function startle(me, w, delay) {
  if (me.story) return;
  const side = me.x < w.mid ? -1 : 1;
  cast(
    me,
    (function* () {
      yield be("sit", delay);
      w.leave(me);
      const x = me.x + side * between(70, 130);
      yield fly(x, -14, flight(me, x, -14, between(140, 180), 1, 2.4), 0, { rate: 15 });
      yield* comingBack(me, w, between(6, 15));
    })(),
  );
}
/** So long it takes until they have all come back into the tree, one by one, when nobody was looking. */
const SETTLED = 14;
/** That was loud: a whole flock comes out of the crown of the tree, up and away. In the winter fewer of them are here. */
export function startleTree(w) {
  if (w.t - (w.flushed ?? -SETTLED) < SETTLED) return;
  w.flushed = w.t;
  const { x, y, rx, ry } = w.v.tree.crown;
  const [l, r] = [Math.max(w.left + 3, x - rx * 0.7), x + rx * 0.8];
  for (let i = w.v.white ? 6 : 11; i > 0; i--) {
    const at = { x: between(l, r), y: y + between(-0.5, 0.6) * ry };
    const me = createBody("sparrow", { ...at, night: w.night, layer: "air", tiny: true, guest: true, alpha: 0 });
    // over the house, and out at the top
    const goal = [at.x + between(20, 130) * w.k, -between(8, 24)];
    cast(
      me,
      (function* () {
        yield be("fly", between(0, 0.5));
        me.alpha = 1;
        yield fly(...goal, clamp(flight(me, ...goal, 105), 1.1, 2.4), between(4, 16), { rate: 15 });
        me.over = true;
      })(),
    );
    w.everybody.push(me);
  }
}
/** Here again, after so many seconds, from above. */
export function* comingBack(me, w, secs) {
  w.leave(me);
  me.alpha = 0;
  yield be("fly", secs);
  let edge = w.edgeFor(me);
  // (as long as there isn't one free it stays away)
  for (; !edge; edge = w.edgeFor(me)) yield be("fly", 2);
  [me.x, me.y] = [me.x < w.mid ? w.left - 10 : w.right + 10, between(0.1, 0.4) * w.v.H];
  me.alpha = 1;
  yield* moving(me, w, edge);
}

/** Out of the loft, a few turns around the roof, and back in. */
export const batHabit = (w) =>
  function* (me) {
    const [x, y] = w.v.barn.hoist;
    const { k, right } = w;
    const wings = { rate: 13, flutter: 2, even: true };
    for (;;) {
      yield be("fly", a(9), 0, { each: () => (me.alpha = 0) });
      [me.x, me.y] = [x, y + 8 * k];
      for (let n = oneOf([3, 4, 5]); n > 0; n--) {
        const goal = [between(x - 78 * k, right - 8), y - between(24, 66) * k];
        const way = fly(...goal, flight(me, ...goal, 62, 0.6, 1.6), between(-12, 12), wings);
        yield { ...way, each: () => (me.alpha = 1) };
      }
      yield fly(x, y + 8 * k, 1, 0, wings);
    }
  };
