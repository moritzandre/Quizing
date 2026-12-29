/* ====================================================================
   RESIDENT HABITS — what everybody does all day when nothing happens
   --------------------------------------------------------------------
   Framework-free. Everybody has a small repertoire, and most of it is
   standing around. What comes next is a matter of chance, but nobody does
   the same thing twice in a row if there is something else to do, nor what
   the neighbour is doing right now. Only a few are ever on their way at the
   same time (`w.mayGo`): people are reading in front of this.

   A habit is a generator that hands out acts, see residentBody.js. `w` is
   the world as residents.js knows it.
   ==================================================================== */

import { between, clamp, oneOf } from "../scene/pixelTools.js";
import { be, flight, fly, go, isLying } from "./residentBody.js";

export const chance = (p) => Math.random() < p;
/** A while: mostly about as long as it says, now and then much longer. */
export const a = (secs) => secs * (chance(0.2) ? between(1.4, 2.4) : between(0.6, 1.3));

/** Staying like that. Whoever does so for a while blinks, and some of them can hardly keep their eyes open. */
function* idle(secs, pose = "stand", shut = "blink", drowsy = 0) {
  for (let left = secs; left > 0; ) {
    const now = Math.min(left, between(1.2, 3.4));
    yield be(pose, now);
    left -= now;
    if (left > 0.3) yield be(shut, chance(drowsy) ? between(0.6, 2) : 0.13);
  }
}

/** How long somebody asleep takes to breathe in and out. */
const BREATH = 3.2;
/** Asleep, and breathing. */
export const asleep = (secs, more, pose = "sleep") => be(pose, secs, 2 / BREATH, more);

/** How somebody looks who has just been resting, and how somebody who was standing. */
const AWAKE = { hen: "sit", pig: "sit", duck: "stand", rooster: "stand", chick: "stand", cat: "look" };
const ALERT = { rooster: "stand", chick: "stand", duck: "stand", owl: "sit", crow: "stand", sparrow: "sit" };
/** Up with the head, and maybe in a certain direction. Nobody who lies in the grass gets up only for that. */
export function alert(me, secs, dir) {
  if (me.wet) return be("swim", secs, 1.4, { dir });
  return be((isLying(me) ? AWAKE[me.kind] : ALERT[me.kind]) || (isLying(me) ? "lie" : "look"), secs, 0, { dir });
}

/** Down in the grass: chewing the cud, swallowing, looking at nothing. Now and then the eyes fall shut. */
function* resting(secs, rate) {
  for (let left = secs; left > 0; ) {
    const what = Math.random();
    const now = Math.min(left, between(2, 5));
    if (what < 0.6) yield be("cud", now, rate);
    else if (what < 0.85) yield be("lie", now);
    else yield asleep(now);
    left -= now;
  }
}

/* ---- what each of them can do: [how often, how, only if] ---- */

const HEN = {
  peck: [
    6,
    function* () {
      for (let n = oneOf([1, 1, 2, 3]); n > 0; n--) {
        yield be("peck", between(0.8, 1.7), 3.6);
        yield be(chance(0.5) ? "stand" : "look", between(0.3, 0.8));
      }
    },
  ],
  scratch: [
    3,
    function* () {
      yield be("scratch", between(0.7, 1.2), 5.5);
      yield be("look", between(0.4, 0.9));
      yield be("peck", between(0.5, 1), 4);
    },
  ],
  look: [
    2,
    function* (me) {
      yield be("look", a(1.2));
      if (chance(0.4)) yield be("look", a(0.8), 0, { dir: -me.dir });
    },
  ],
  stroll: [
    4,
    function* (me, w) {
      const way = w.stroll(me, 10, 34);
      if (way) yield go(way, "walk");
    },
    (me, w) => w.mayGo(me),
  ],
  sit: [
    0.8,
    function* () {
      yield be("sit", a(4));
      if (chance(0.5)) yield asleep(a(6));
      yield be("sit", a(2));
    },
  ],
  flap: [
    0.4,
    function* () {
      yield be("flap", 0.55, 10);
    },
  ],
};

/** In the rain they stand somewhere dry, and now and then one of them can't wait any longer. */
const HEN_IN_RAIN = {
  look: [
    5,
    function* () {
      yield* idle(a(2.4));
      yield be("look", a(1.4));
    },
  ],
  sit: [
    3,
    function* () {
      yield be("sit", a(6));
    },
  ],
  shake: [
    1.5,
    function* (me, w) {
      yield be("flap", 0.6, 12);
      w.spray("drop", me.x, me.y - 8, 3);
      yield be("stand", between(0.4, 1));
    },
  ],
  dash: [
    1.2,
    function* (me, w) {
      const [x, y] = me.home;
      const goal = w.around(me, x + oneOf([-1, 1]) * between(16, 34), y + between(2, 8), 10, 4);
      const way = goal && w.way(me, ...goal);
      if (!way) return;
      yield be("look", 0.5);
      yield go(way, "run", 0.9);
      yield be("peck", between(0.7, 1.5), 4);
      yield be("look", 0.4);
      yield* w.goHome(me, "run");
      yield be("flap", 0.6, 12);
      w.spray("drop", me.x, me.y - 8, 4);
    },
    (me, w) => w.mayGo(me),
  ],
};

const ROOSTER = {
  look: [
    5,
    function* (me) {
      yield* idle(a(3));
      if (chance(0.4)) yield be("stand", a(1.4), 0, { dir: -me.dir });
    },
  ],
  strut: [
    2,
    function* (me, w) {
      const way = w.along(me, 6, 26);
      if (way) yield go(way, "walk");
    },
    (me, w) => w.mayGo(me),
  ],
  flap: [
    0.6,
    function* () {
      yield be("flap", 0.7, 9);
    },
  ],
  crow: [0.5, (me, w) => crowing(me, w), (me, w) => !w.night && w.t - (me.crowed ?? -20) > 24],
};
/** Three breaths of preparation, and then the whole valley knows. */
export function* crowing(me, w) {
  me.crowed = w.t;
  yield be("crow", 0.42, 5, { hold: true });
  w.notes(me.x + me.dir * 12, me.y - 19, me.dir);
  yield be("crow", 0.95, 0, { first: 2 });
  yield be("stand", 0.6);
}

/** Where there is only room for one or two of them: over to the other side of the trunk, or for a while out of sight. */
const errand = [
  3,
  function* (me, w) {
    const way = w.errand(me);
    if (!way) return;
    yield be("look", between(0.4, 1));
    yield go(way, "walk");
  },
  (me, w) => w.isTight(me) && w.isInSight(me) && w.mayGo(me),
];

const COW = {
  graze: [
    6,
    function* () {
      yield be("graze", a(6), 1.1);
    },
  ],
  chew: [
    5,
    function* () {
      yield be("chew", a(6), 1.8);
    },
  ],
  look: [
    1.6,
    function* () {
      yield be("look", a(2));
    },
  ],
  tail: [
    3,
    function* () {
      for (let n = oneOf([1, 2, 2]); n > 0; n--) {
        yield be("tail", 0.62, 5);
        yield be("stand", between(0.3, 0.9));
      }
    },
  ],
  stroll: [
    1.4,
    function* (me, w) {
      const way = w.stroll(me, 8, 26);
      if (way) yield go(way, "walk");
    },
    (me, w) => w.mayGo(me),
  ],
  errand,
  lie: [
    0.7,
    function* () {
      yield* resting(a(16), 1.8);
    },
  ],
  moo: [
    0.25,
    function* (me, w) {
      yield be("moo", 1.1);
      if (chance(0.5)) w.notes(me.x + me.dir * 9, me.y - 15, me.dir, 1);
    },
  ],
};

/** In the winter one of them looks out of the barn all day. */
const COW_INSIDE = {
  chew: [6, COW.chew[1]],
  look: [3, COW.look[1]],
  blink: [
    2,
    function* () {
      yield* idle(a(4), "stand", "blink", 0.4);
    },
  ],
  moo: COW.moo,
};

const SHEEP = {
  graze: [
    6,
    function* () {
      yield be("graze", a(6), 1.4);
    },
  ],
  look: [
    2,
    function* () {
      yield be("look", a(1.8));
    },
  ],
  stand: [
    2,
    function* () {
      yield* idle(a(3));
    },
  ],
  stroll: [
    1.6,
    function* (me, w) {
      const way = w.stroll(me, 8, 30);
      if (way) yield go(way, "walk");
      // where one of them goes, the others want to be as well
      w.follow(me);
    },
    (me, w) => w.mayGo(me),
  ],
  errand,
  lie: [
    1,
    function* () {
      yield* resting(a(14), 1.3);
    },
  ],
  bleat: [
    0.4,
    function* () {
      yield be("bleat", 0.8);
      yield be("stand", 0.4);
      if (chance(0.5)) yield be("bleat", 0.6);
    },
  ],
  hop: [
    0.2,
    function* () {
      yield be("stand", 0.7, 0, { hop: 48, air: "jump" });
    },
  ],
};

const PIG = {
  sit: [
    4,
    function* () {
      yield* idle(a(6), "sit", "doze", 0.5);
    },
  ],
  roll: [
    3,
    function* (me, w) {
      yield be("roll", a(2.4), 2.2);
      w.splash(me.x, me.y);
      yield be("sit", between(0.8, 2));
    },
  ],
  root: [
    3,
    function* () {
      yield be("root", a(2.2), 2.6);
      yield be("look", between(0.6, 1.4));
    },
  ],
  sleep: [
    2,
    function* () {
      yield asleep(a(9));
    },
  ],
  stand: [
    1,
    function* () {
      yield* idle(a(2.4));
    },
  ],
};

const DUCK = {
  bob: [
    5,
    function* (me) {
      yield be("swim", a(4), 1.3, chance(0.4) ? { dir: -me.dir } : undefined);
    },
  ],
  drift: [
    4,
    function* (me, w) {
      const way = w.paddle(me);
      if (way) yield go(way, "swim");
    },
    (me, w) => w.mayGo(me),
  ],
  dive: [
    2,
    function* (me, w) {
      yield be("dive", between(1.3, 2.4), 2.6);
      w.splash(me.x + me.dir * 4, me.y - 1, 3);
      yield be("swim", between(0.8, 2), 2);
    },
  ],
  // they are the only ones who have been waiting for this weather
  shower: [3, (me, w) => showering(me, w, "swim"), (me, w) => w.season.air === "rain"],
};
/** Water from above and from below: what more could one want? */
function* showering(me, w, pose) {
  for (let n = oneOf([1, 2, 3]); n > 0; n--) {
    yield be("flap", 0.6, 9, { hop: 36, dir: oneOf([1, -1]) });
    w.splash(me.x, me.y, 5);
  }
  yield be(pose, between(0.6, 1.4));
}

/** Ashore, or on the ice, where everything is a little more difficult. */
const DUCK_ON_FOOT = {
  stand: [
    5,
    function* () {
      yield* idle(a(3));
    },
  ],
  flap: [
    1,
    function* () {
      yield be("flap", 0.8, 8);
      yield be("stand", 0.6);
    },
  ],
  waddle: [
    4,
    function* (me, w) {
      const way = me.turf ? w.stroll(me, 10, 30) : w.paddle(me);
      if (!way) return;
      yield go(way, "waddle");
      if (w.v.white && chance(0.45)) yield* slipping(me, w);
    },
    (me, w) => w.mayGo(me),
  ],
  shower: [4, (me, w) => showering(me, w, "stand"), (me, w) => w.season.air === "rain"],
  sleep: [
    1,
    function* () {
      yield asleep(a(9));
    },
  ],
};
/** Down it goes, on and on, slower and slower, until there is somebody in the way. */
export function* slipping(me, w) {
  let v = 34;
  const glide = (_, __, dt) => {
    v *= Math.exp(-1.9 * dt);
    const x = me.x + me.dir * v * dt;
    // (behind the greenhouse nobody would see how it gets up again)
    const isSeen = w.places.holds(me, x, me.y, 6) && w.places.hidden(x, me.y, me.half, me.high) < 0.4;
    if (isSeen && !w.taken(me, x, me.y, 1.5)) me.x = x;
    else v = 0;
  };
  yield be("slide", between(1.2, 1.7), 0, { each: glide });
  yield be("slide", between(0.6, 1.1));
  yield be("flap", 0.6, 10);
  yield be("stand", a(1.4));
}

const DOG = {
  lie: [
    5,
    function* () {
      yield* idle(a(7), "lie", "doze", 0.3);
    },
  ],
  sleep: [
    5,
    function* (me, w) {
      yield be("lie", between(0.8, 1.6));
      yield* sleeping(me, w, a(13));
      yield be("lie", between(1, 2));
    },
  ],
  sit: [
    3,
    function* (me) {
      yield be("sit", a(3.4));
      if (chance(0.5)) yield be("sit", a(2), 0, { dir: -me.dir });
    },
  ],
  look: [
    1.6,
    function* () {
      yield be("look", a(1.8));
      if (chance(0.5)) yield be("wag", between(0.8, 1.8), 7);
    },
  ],
};

/** At night it only gets up if there is something to be heard. */
const DOG_AT_NIGHT = {
  sleep: [
    8,
    function* (me, w) {
      yield* sleeping(me, w, a(18));
      yield be("lie", between(1.5, 4));
    },
  ],
  listen: [
    1.5,
    function* (me) {
      yield be("lie", a(2));
      yield be("look", a(1.4));
      if (chance(0.5)) yield be("sit", a(1.6), 0, { dir: -me.dir });
    },
  ],
};

/** Whoever sleeps shows it with every breath. */
export function* sleeping(me, w, secs, pose) {
  for (let left = secs; left > 0; left -= BREATH) {
    yield asleep(Math.min(left, BREATH), undefined, pose);
    if (left > 2.4) w.snore(me);
  }
}

const CAT = {
  lie: [
    6,
    function* () {
      yield be("lie", a(9), 0.9);
    },
    (me) => me.depth != null, // the tail has to have something to hang down from
  ],
  sleep: [
    3,
    function* (me, w) {
      yield* sleeping(me, w, a(15));
    },
  ],
  wash: [
    3,
    function* () {
      yield be("sit", between(0.4, 1));
      yield be("wash", a(2.8), 2.3);
      yield be("sit", between(0.6, 1.6));
    },
  ],
  sit: [
    3,
    function* (me) {
      yield be("sit", a(3));
      yield be("blink", between(0.3, 1.2));
      if (chance(0.5)) yield be("look", a(1.8), 0, { dir: oneOf([1, -1]) * me.dir });
    },
  ],
  stroll: [
    1.6,
    function* (me, w) {
      yield be("stretch", between(0.8, 1.3));
      const way = me.depth == null ? w.stroll(me, 14, 40) : w.along(me, 10, 60);
      if (way) yield go(way, "walk");
      yield be("sit", between(0.8, 2));
    },
    (me, w) => w.mayGo(me),
  ],
};

const OWL = {
  sit: [
    5,
    function* () {
      yield be("sit", a(4));
      yield be("blink", between(0.15, 0.5));
    },
  ],
  turn: [
    3,
    function* (me) {
      yield be("turn", a(2.4), 0, chance(0.5) ? { dir: -me.dir } : undefined);
      yield be("sit", between(0.6, 1.4));
    },
  ],
};

const REPERTOIRE = {
  hen: HEN,
  henInRain: HEN_IN_RAIN,
  rooster: ROOSTER,
  cow: COW,
  cowAfar: COW,
  cowInside: COW_INSIDE,
  sheep: SHEEP,
  sheepAfar: SHEEP,
  sheepInFleece: SHEEP,
  sheepInWool: SHEEP,
  pig: PIG,
  duck: DUCK,
  duckOnFoot: DUCK_ON_FOOT,
  dog: DOG,
  dogAtNight: DOG_AT_NIGHT,
  cat: CAT,
  owl: OWL,
};
/** The pose somebody goes back to between two things. */
const AT_EASE = { duck: "swim", owl: "sit", cat: "sit", dog: "lie", dogAtNight: "lie", pig: "sit" };
/** When it is cold, one can see these breathe. */
const WARM_BLOOD = ["cow", "sheepInFleece", "dog"];

/** Whoever has a place of their own, and how they get there. */
const HOMING = { pig: ["walk", 1.8], dog: ["walk"], dogAtNight: ["walk"], henInRain: ["run"] };
/** Back there, from wherever a story has left them. */
function* homing(me, w, name = me.kind) {
  if (HOMING[name]) yield* w.goHome(me, ...HOMING[name]);
  if (name === "rooster" && !me.perch) yield* goUp(me, w);
  if (me.swims && !me.wet) yield* backIntoWater(me, w);
  const way = w.moveOver(me);
  if (way) yield go(way, me.kind === "duck" ? "waddle" : "walk", 1.4);
  if (me.layer !== "back" || w.isInSight(me)) return;
  // whatever it is that they do behind the house, it doesn't take long
  yield be("stand", between(4, 13));
  const back = w.errand(me);
  if (back) yield go(back, "walk");
}
/** A duck that swims isn't at home on the meadow. */
export function* backIntoWater(me, w) {
  const way = w.way(me, ...me.home);
  if (!way) return;
  const last = way.pop();
  yield go(way, "waddle", 1.6);
  w.splash(me.x, me.y, 5);
  yield go([last], "swim", 1.6);
}
/** Up to the ridge again, where a rooster belongs. */
export function* goUp(me, w) {
  const [x] = me.home;
  const y = me.seat.at(x);
  w.leave(me);
  yield fly(x, y, flight(me, x, y, 62), 16, { pose: "flap", rate: 12 });
  w.mount(me, me.seat);
}

/** What next? The more often it is done, the more likely; but not again already, and not just like the neighbour. */
function choose(me, w, list) {
  let sum = 0;
  const odds = Object.entries(list).map(([what, [often, , only]]) => {
    if (only && !only(me, w)) return [what, 0];
    let p = often;
    if (me.what === what) p *= 0.25;
    if (w.neighbours(me).some((other) => other.what === what)) p *= 0.2;
    sum += p;
    return [what, p];
  });
  let at = Math.random() * sum;
  for (const [what, p] of odds) if ((at -= p) <= 0 && p > 0) return what;
  return odds[0][0];
}

/**
 * The habit of a kind of animal, without end.
 * @param {string} name A key of the table above.
 * @param {object} w
 */
export const habitOf = (name, w) =>
  function* (me) {
    const list = REPERTOIRE[name];
    const ease = AT_EASE[name] || "stand";
    // nobody begins at the same moment as the others
    yield be(ease, between(0, 1.6), ease === "swim" ? 1.3 : 0);
    for (;;) {
      yield* homing(me, w, name);
      if (w.isFaceless(me)) yield be(ease, between(0.4, 1), 0, { dir: -me.dir });
      me.what = choose(me, w, list);
      yield* list[me.what][1](me, w);
      if (name !== "hen" && chance(0.4)) continue;
      if (w.v.white && WARM_BLOOD.includes(me.kind)) w.breathe(me);
      yield be(ease, clamp(a(0.8), 0.3, 2.4), ease === "swim" ? 1.3 : 0);
    }
  };

/** Asleep, from time to time turning over. */
export const nightOf = (w, pose) =>
  function* (me) {
    yield asleep(between(0, 4), undefined, pose);
    for (;;) {
      yield* homing(me, w);
      yield* sleeping(me, w, a(16), pose);
      yield asleep(a(8), chance(0.2) ? { dir: -me.dir } : undefined, pose);
    }
  };

/** A chick stays with its mother: `n` = its place in the line. */
export const chickHabit = (w, n) =>
  function* (me) {
    yield be("stand", between(0, 0.8));
    for (;;) {
      const step = w.stepOf(n);
      const [x, y] = w.trail[step] || me.home;
      const far = Math.hypot(x - me.x, (y - me.y) * 2);
      if (far > 7) {
        yield go(w.trailTo(me, step), "hop", clamp(far / 16, 0.8, 1.7));
        continue;
      }
      if (chance(0.5)) {
        yield be("peck", between(0.2, 0.5));
        yield be("stand", between(0.2, 0.7));
      } else if (chance(0.25)) yield be("stand", 0.4, 0, { dir: -me.dir });
      else yield be(chance(0.2) ? "blink" : "stand", between(0.3, 1.1));
    }
  };
