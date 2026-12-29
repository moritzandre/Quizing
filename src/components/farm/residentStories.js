/* ====================================================================
   RESIDENT STORIES — what they get up to with each other
   --------------------------------------------------------------------
   Framework-free. Every now and then somebody has an idea: the dog goes on
   its round, a butterfly teases the cat, the whole flock moves to another
   corner of the yard, somebody small runs from one hiding place to the next.
   One story at a time, with a pause after each, and never the same one twice
   in a row.

   A story is a generator that hands out how long to wait: seconds, or
   `until(…)` something is the case. Whoever takes part is given a script of
   their own (`cast`) and goes back to their habits afterwards.
   ==================================================================== */

import { between, oneOf } from "../scene/pixelTools.js";
import { be, cast, createBody, flight, fly, go, interrupt, isFree, isLying } from "./residentBody.js";
import { asleep, chance, goUp, slipping } from "./residentHabits.js";

/** Wait until that is the case, but no longer than so many seconds. */
const until = (done, secs) => ({ done, secs });

/** What can be told: how often compared with the others, when it is possible, and how it goes. */
const STORIES = {
  /* ---- the dog ---- */

  /** Somebody has to look after everything here. */
  round: {
    often: 4,
    can: (w) => !w.night && isFree(w.dog),
    *tell(w) {
      const { dog } = w;
      // first something further away, or it wouldn't be worth getting up for
      const far = ({ x, y }) => (Math.hypot(x - dog.x, y - dog.y) > 70 * w.k ? 1 : 0);
      const stops = w.sights(dog).sort((a, b) => far(b) - far(a) || Math.random() - 0.5);
      if (!stops.length) return;
      stops.length = Math.min(stops.length, oneOf([1, 2, 3]));
      cast(
        dog,
        (function* () {
          yield be("look", between(0.5, 1));
          yield be("wag", 0.7, 7);
          for (const { x, y, dir } of stops) {
            const way = w.way(dog, x, y);
            if (!way) continue;
            yield go(way, "walk");
            yield be("sniff", between(1, 2), 3, { dir });
            yield be(oneOf(["look", "sit", "wag"]), between(0.9, 2), 7);
          }
          yield* w.goHome(dog);
        })(),
      );
      yield until(() => !dog.story, 50);
    },
  },

  /** It only wants to play. The hens see that differently. */
  chase: {
    often: 1.6,
    can: (w) =>
      !w.night &&
      w.season.air !== "rain" &&
      isFree(w.dog) &&
      w.hens.filter(isFree).length > 1 &&
      w.t - (w.chased ?? -30) > 100,
    *tell(w) {
      const { dog, haunt } = w;
      const flock = w.hens.filter(isFree);
      const side = dog.x < haunt.x ? -1 : 1;
      /** Room for a dog on one side of the flock, and there may be others who don't make way. */
      const beside = (s) => {
        for (const far of [36, 54, 76, 100]) {
          const spot = w.around(dog, haunt.x + s * far, haunt.y, 12, 7);
          if (spot) return spot;
        }
        return null;
      };
      const [from, beyond] = [beside(side), beside(-side)];
      const way = from && beyond && w.way(dog, ...from);
      if (!way) return;
      w.chased = w.t;
      let scene = "coming";
      cast(
        dog,
        (function* () {
          yield be("look", 0.6);
          yield go(way, "walk", 1.3);
          scene = "asking";
          yield be("bow", 1.5, 6, { dir: -side });
          scene = "playing";
          for (const [goal, dir] of [
            [beyond, side],
            [from, -side],
          ]) {
            const run = w.way(dog, ...goal);
            if (run) yield go(run, "run");
            yield be("bow", 0.6, 7, { dir });
          }
          scene = "over";
          yield be("wag", 2.2, 9);
          yield* w.goHome(dog);
        })(),
      );
      yield until(() => scene !== "coming", 20);
      for (const hen of flock)
        cast(
          hen,
          (function* () {
            yield be("look", 9, 0, { dir: w.toward(hen, dog.x), until: () => scene !== "asking" });
            yield* panic(hen, w, () => scene !== "playing");
          })(),
        );
      yield until(() => scene === "over", 9);
      yield until(() => !flock.some((hen) => hen.story), 8);
    },
  },

  /** There it was again! */
  tail: {
    often: 1.6,
    can: (w) => !w.night && isFree(w.dog),
    *tell(w) {
      const { dog, places } = w;
      let room = null;
      for (let tries = 0; tries < 6 && !room; tries++) {
        room = w.around(dog, dog.x, dog.y + 10, 46, 12);
        if (room && !places.fits(...room, 15)) room = null;
      }
      const way = room && w.way(dog, ...room);
      if (!way) return;
      cast(
        dog,
        (function* () {
          yield go(way, "walk");
          yield be("stand", 0.5, 0, { dir: -dog.dir });
          yield be("bow", 0.6, 8);
          const { x, y } = dog;
          for (let i = 0; i < 8; i++) yield go([[x + (i % 2 ? -7 : 7), y]], "run", 0.75);
          yield be("sit", 2.6, 0, { each: (_, t, dt) => dizzy(w, dog, t, dt) });
          yield be("look", 1);
          yield* w.goHome(dog);
        })(),
      );
      yield until(() => !dog.story, 30);
    },
  },

  /** A visitor, right on the nose. */
  nose: {
    often: 2,
    can: (w) => isFree(w.dog) && isLying(w.dog) && w.butterflies.some(isFree),
    *tell(w) {
      const { dog } = w;
      const guest = nearest(w.butterflies.filter(isFree), dog.x);
      const [x, y] = [dog.x + dog.dir * 10, dog.y - 4];
      let there = false;
      cast(dog, [asleep(9, { until: () => there }), asleep(1.5), be("lie", 1.6)].values());
      cast(
        guest,
        (function* () {
          yield* flutterTo(guest, x, y);
          there = true;
          yield be("sit", 1.5);
          // the nose has gone up
          yield fly(x, y - 5, 0.12, 0);
          yield be("sit", 1.4);
          w.puff(x, y - 3, 3);
          yield fly(x + dog.dir * 30, y - 34, 1.3, 0, { rate: 14, flutter: 2 });
        })(),
      );
      yield until(() => there && !dog.story, 12);
      if (there) cast(dog, [be("bark", 0.3, 0, { first: 1 }), be("look", 1.2), be("lie", 2)].values());
      yield until(() => !dog.story, 5);
    },
  },

  /* ---- the cat ---- */

  /** Nothing has happened. It has only been washing itself all the time. */
  tease: {
    often: 2,
    can: (w) => isFree(w.cat) && isLow(w.cat.perch) && w.butterflies.some(isFree),
    *tell(w) {
      const { cat } = w;
      const guest = nearest(w.butterflies.filter(isFree), cat.x);
      const side = w.toward(cat, guest.x);
      const [x, y] = [cat.x + side * 12, cat.y - 13];
      let scene = "coming";
      cast(
        guest,
        (function* () {
          yield* flutterTo(guest, x, y - 6);
          scene = "here";
          while (scene === "here")
            yield fly(x + between(-4, 6) * side, y - between(-2, 9), 0.6, 0, { rate: 11, flutter: 1.5 });
          yield fly(x + side * 34, y - 40, 1.4, 0, { rate: 14, flutter: 2 });
        })(),
      );
      yield until(() => scene === "here", 9);
      cast(
        cat,
        (function* () {
          yield be("look", 1.3, 0, { dir: side });
          for (let i = 0; i < 3; i++) {
            yield be("bat", 0.45, 5);
            yield be("look", between(0.3, 0.8));
          }
          scene = "over";
          yield be("look", 1.1);
          yield be("sit", 0.6);
          yield be("wash", 2.8, 2.3);
        })(),
      );
      yield until(() => !cat.story, 14);
    },
  },

  /** The other place is always the better one. */
  moving: {
    often: 1.6,
    can: ({ cat, places }) =>
      isFree(cat) && (!cat.perch || isLow(cat.perch)) && places.perches.some((p) => p !== cat.perch && isLow(p)),
    *tell(w) {
      const { cat, places } = w;
      const to = oneOf(places.perches.filter((p) => p !== cat.perch && isLow(p)));
      const x = Math.round((to.x + to.to) / 2);
      const isUp = !!cat.perch;
      const down = isUp ? below(w, cat.perch, cat.x) : [cat.x, cat.y];
      const up = below(w, to, x);
      if (!down || !up) return;
      const way = w.way({ ...cat, x: down[0], y: down[1] }, ...up);
      if (!way) return;
      cast(
        cat,
        (function* () {
          yield be("stretch", 1);
          if (isUp) {
            w.leave(cat);
            yield fly(...down, 0.45, 6, { pose: "leap", rate: 0 });
            cat.layer = "yard";
          }
          yield go(way, "walk");
          yield be("look", 0.9, 0, { dir: w.toward(cat, x) });
          w.leave(cat);
          yield fly(x, to.at(x), 0.5, 10, { pose: "leap", rate: 0 });
          w.mount(cat, to);
          yield be("sit", 1.4);
        })(),
      );
      yield until(() => !cat.story, 30);
    },
  },

  /* ---- everybody else ---- */

  /** The grass is greener over there. */
  flock: {
    often: 2.4,
    can: (w) => !w.night && w.season.air !== "rain" && w.haunts.length > 1 && w.hens.length > 0 && w.hens.every(isFree),
    *tell(w) {
      const next = oneOf(w.haunts.filter((h) => h !== w.haunt));
      if (!w.way(w.hens[0], next.x, next.y)) return;
      w.haunt = next;
      for (const [i, hen] of w.hens.entries())
        cast(
          hen,
          (function* () {
            yield be("look", 0.5 + i * 1.1);
            const goal = w.around(hen, next.x, next.y, 24, 6);
            const way = goal && w.way(hen, ...goal);
            if (way) yield go(way, "walk", 1.6);
            yield be("look", 0.7);
          })(),
        );
      yield until(() => !w.hens.some((hen) => hen.story), 45);
    },
  },

  /** In single file out of the water, and back. */
  outing: {
    often: 2,
    can: (w) => !w.night && w.ducks.length > 0 && w.ducks.every((duck) => duck.wet && isFree(duck)),
    *tell(w) {
      const [walker] = w.ducks;
      const bank = w.bank(-between(0.1, 0.5));
      if (!bank) return;
      const [x, y] = bank.shore;
      const goal = w.around(walker, x + oneOf([-1, 1]) * 34, y + 8, 24, 8);
      if (!goal || !w.way({ ...walker, x, y }, ...goal)) return;
      for (const [i, duck] of w.ducks.entries()) cast(duck, wadingOut(duck, w, i, bank, goal));
      yield until(() => !w.ducks.some((duck) => duck.story), 60);
    },
  },

  /** Whoever is ashore anyway may as well look around a little. */
  parade: {
    often: 2.4,
    can: (w) => !w.night && w.ducks.length > 0 && w.ducks.every((duck) => duck.turf && isFree(duck)),
    *tell(w) {
      const { shore } = w;
      const [first] = w.ducks;
      const goal = w.around(first, shore.x + oneOf([-1, 1]) * 54, shore.y, 14, 6);
      if (!goal || !w.way(first, ...goal)) return;
      for (const [i, duck] of w.ducks.entries()) cast(duck, parading(duck, w, i, goal));
      yield until(() => !w.ducks.some((duck) => duck.story), 45);
    },
  },

  /** What grows over there, by the way? */
  snout: {
    often: 1.6,
    can: (w) => !w.night && isFree(w.pig),
    *tell(w) {
      const { pig } = w;
      const side = oneOf([-1, 1]);
      const goal =
        w.around(pig, pig.x + side * 40, pig.y + 3, 16, 9) || w.around(pig, pig.x - side * 40, pig.y + 3, 16, 9);
      const way = goal && w.way(pig, ...goal);
      if (!way) return;
      cast(
        pig,
        (function* () {
          yield be("look", 0.8);
          yield go(way, "walk", 1.4);
          yield be("root", between(2, 3), 2.6);
          yield be("look", 0.9);
          yield be("root", between(1, 2), 2.6);
          yield* w.goHome(pig, "walk", 1.4);
          yield be("roll", 1.8, 2.2);
          w.spray("crumb", pig.x, pig.y - 5, 5);
        })(),
      );
      yield until(() => !pig.story, 40);
    },
  },

  /** Down from the ridge, to see that everything is in order. */
  inspection: {
    often: 1.4,
    can: (w) => !w.night && isFree(w.rooster) && w.rooster.perch?.on !== "nest" && w.hens.length > 0,
    *tell(w) {
      const { rooster, haunt } = w;
      const goal = w.around(rooster, haunt.x, haunt.y, 34, 8);
      if (!goal) return;
      cast(
        rooster,
        (function* () {
          yield be("flap", 0.5, 10);
          w.leave(rooster);
          yield fly(...goal, flight(rooster, ...goal, 70), 14, { pose: "flap", rate: 11 });
          rooster.layer = "yard";
          yield be("stand", 0.8);
          for (let i = 0; i < 2; i++) {
            const next = w.around(rooster, haunt.x, haunt.y, 30, 7);
            const way = next && w.way(rooster, ...next);
            if (way) yield go(way, "walk", 1.2);
            yield be("stand", between(0.8, 1.8));
            yield be("blink", 0.13);
          }
          yield* goUp(rooster, w);
          yield be("stand", 1);
        })(),
      );
      yield until(() => !rooster.story, 40);
    },
  },

  /** Without a sound, from one end of the farm to the other. */
  gliding: {
    often: 1.2,
    can: (w) => isFree(w.owl) && w.t > 20,
    *tell(w) {
      const { owl, places } = w;
      const homes = places.perches.filter((p) => (p.on === "tree" || p.on === "barn") && p !== owl.perch && p.x < w.right - 8); // prettier-ignore
      if (!homes.length) return;
      const to = oneOf(homes);
      cast(
        owl,
        (function* () {
          yield be("turn", 0.8, 0, { dir: w.toward(owl, to.x) });
          w.leave(owl);
          // low over the meadow: higher up there is something to be read
          yield fly(to.x, to.at(to.x), flight(owl, to.x, to.at(to.x), 74), -16 * w.k, { rate: 6, glide: 0.6 });
          w.mount(owl, to);
          yield be("sit", 2);
        })(),
      );
      yield until(() => !owl.story, 12);
    },
  },

  /** From one hiding place to the next, with something good on the way. */
  mouse: {
    often: 3,
    can: (w) => w.night && hidingPlaces(w).length > 1,
    *tell(w) {
      const [from, to] = hidingPlaces(w).sort(() => Math.random() - 0.5);
      const side = Math.sign(to.x - from.x) || 1;
      const mouse = join(w, "mouse", { x: from.x, y: from.y - 3, dir: side });
      const out = [Math.round(from.x + side * (from.wide / 2 + 6)), from.y + 1];
      const there = [Math.round(to.x - side * (to.wide / 2 + 5)), to.y + 1];
      const rest = w.around(mouse, (out[0] + there[0]) / 2, (out[1] + there[1]) / 2 + 4, 16, 6);
      const first = rest && w.way({ ...mouse, x: out[0], y: out[1] }, ...rest);
      const second = first && w.way({ ...mouse, x: rest[0], y: rest[1] }, ...there);
      cast(
        mouse,
        (function* () {
          if (second) {
            yield go([out], "run", 0.5);
            yield be("sit", between(0.6, 1.4));
            yield go(first, "run");
            yield be("nibble", between(1.4, 2.6), 5);
            yield be("blink", 0.15);
            yield go([...second, [to.x, to.y - 3]], "run");
          }
          mouse.over = true;
        })(),
      );
      if (second && isFree(w.cat)) interrupt(w.cat, 1, be("look", 3.4, 0, { dir: w.toward(w.cat, mouse.x) }));
      yield until(() => mouse.over, 20);
    },
  },

  /** Somebody has a good voice, and knows it. */
  frog: {
    often: 1.8,
    can: (w) => !!w.pool && ["blossom", "sunflower", "rain"].includes(w.season.key),
    *tell(w) {
      const bank = w.bank(between(-0.5, 0.6));
      if (!bank) return;
      const [x, y] = bank.wade;
      const frog = join(w, "frog", { x, y, dir: oneOf([1, -1]), layer: "air" });
      w.splash(x, y, 5);
      cast(
        frog,
        (function* () {
          yield fly(...bank.shore, 0.42, 9, { pose: "jump", rate: 0 });
          frog.layer = "yard";
          yield be("sit", between(0.8, 2));
          for (let i = oneOf([2, 3]); i > 0; i--) {
            yield be("croak", 0.5);
            w.notes(frog.x + frog.dir * 8, frog.y - 10, frog.dir, 1);
            yield be("sit", between(0.5, 1.2));
            yield be("blink", 0.13);
          }
          yield be("sit", between(1, 3));
          frog.layer = "air";
          yield fly(x, y, 0.45, 10, { pose: "jump", rate: 0 });
          w.splash(x, y, 6);
          frog.over = true;
        })(),
      );
      yield until(() => frog.over, 24);
    },
  },
};

/* ---- what several of them need ---- */

const nearest = (list, x) => list.reduce((best, one) => (Math.abs(one.x - x) < Math.abs(best.x - x) ? one : best));

/** Can a cat get up there from the ground? */
const LOW = ["bale", "bench", "sill2", "pickets", "deckchair"];
const isLow = (perch) => !!perch && LOW.includes(perch.on);
/** The ground in front of such a place. */
const below = (w, perch, x) => w.ashore(x, (perch.under?.y ?? w.v.yard + 5) + 2, 5);

/** Somebody who only comes by for this one story. */
function join(w, kind, where) {
  const me = createBody(kind, { night: w.night, tiny: true, guest: true, ...where });
  w.light(me);
  w.everybody.push(me);
  return me;
}

/** As a butterfly flies: over there somehow. */
function* flutterTo(me, x, y) {
  const wings = { rate: 11, flutter: 2.5, even: true };
  const secs = flight(me, x, y, 44) / 2;
  yield fly((me.x + x) / 2, Math.min(me.y, y) - between(6, 18), secs, 0, wings);
  yield fly(x, y, secs, 2, { ...wings, even: false });
}

/** Everybody into another direction, until somebody says that it is over. */
export function* panic(hen, w, isOver) {
  w.feathers(hen, 3);
  yield be("flap", 0.4, 14, { hop: 52 });
  for (let n = 0; n < 4 && !isOver(); n++) {
    const goal = w.around(hen, w.haunt.x, w.haunt.y, 44, 10);
    const way = goal && w.way(hen, ...goal);
    if (way) yield go(way, "run", between(0.85, 1.15));
    if (chance(0.4)) yield be("flap", 0.35, 14, { hop: 40 });
  }
  yield be("look", between(0.4, 1.1));
  yield be("flap", 0.5, 10);
  yield be("stand", between(0.3, 1));
}

/** Stars go round over somebody's head. */
function dizzy(w, me, t, dt) {
  if (Math.floor(t * 5) === Math.floor((t - dt) * 5)) return;
  w.mark("star", me.x + Math.cos(t * 6) * 8, me.y - me.high - 3 + Math.sin(t * 6) * 2, { life: 0.42 });
}

/** Out of the water, over to a good place, and back again. */
function* wadingOut(duck, w, i, { wade, shore }, goal) {
  const { x, y } = duck;
  const row = [goal[0] + (i % 2 ? 12 : 0), goal[1] + i];
  yield be("swim", 0.3 + i * 1.6, 1.4);
  yield go([wade], "swim", 1.9);
  duck.wet = false;
  yield go([shore], "waddle", 1.4);
  yield be("flap", 0.6, 10);
  w.splash(duck.x, duck.y, 4);
  const there = w.way(duck, ...row);
  if (there) yield go(there, "waddle", 1.6);
  yield be("stand", between(0.5, 1.2));
  if (w.season.air === "rain")
    for (let n = 0; n < 2; n++) {
      yield be("flap", 0.7, 9, { hop: 34 });
      w.splash(duck.x, duck.y, 5);
    }
  else yield be("blink", 0.2);
  yield be("stand", between(0.6, 1.6));
  const back = w.way(duck, ...shore);
  if (back) yield go(back, "waddle", 1.6);
  yield go([wade], "waddle", 1.4);
  duck.wet = true;
  w.splash(duck.x, duck.y, 5);
  yield go([[x, y]], "swim", 1.6);
}

/** Over to a place on the meadow, one behind the other, and home again. In the winter it is not as easy as it looks. */
function* parading(duck, w, i, goal) {
  const { x, y } = duck;
  const side = w.toward(duck, goal[0]);
  yield be("stand", 0.3 + i * 1.5);
  const spot = w.ashore(goal[0] - side * i * 15, goal[1] + i, 4);
  const there = spot && w.way(duck, ...spot);
  if (there) yield go(there, "waddle", 1.7);
  if (w.v.white && !i) yield* slipping(duck, w);
  else yield be("stand", between(1.2, 2.2), 0, { dir: side });
  yield be("flap", 0.7, 10);
  yield be("stand", between(0.6, 1.6));
  // (there may be a hen where it has been standing)
  const home = w.isGood(duck, x, y) ? [x, y] : w.around(duck, x, y, 18, 5);
  const back = home && w.way(duck, ...home);
  if (back) yield go(back, "waddle", 1.5);
}

/** Things one can disappear behind, on the ground of the yard. */
const hidingPlaces = (w) =>
  w.v.things.filter(
    (t) => !t.spot && !t.front && t.high > 11 && t.wide > 17 && t.wide < 50 && t.x > w.left + 14 && t.x < w.right - 14,
  );

/* ---- one after the other ---- */

/**
 * Sees to it that something happens now and then.
 * @param {object} w The world the stories are set in.
 */
export function createTeller(w) {
  let pause = between(5, 10);
  let last = null;
  let tale = null;
  let wait = null;
  let t = 0;

  const goOn = () => {
    const { value, done } = tale.next();
    t = 0;
    wait = typeof value === "number" ? { secs: value } : value;
    if (!done) return;
    tale = w.telling = null;
    pause = between(6, 14);
  };
  const begin = (name) => {
    last = w.telling = name;
    tale = STORIES[name].tell(w);
    goOn();
  };
  const pick = () => {
    const possible = Object.entries(STORIES).filter(([name, { can }]) => name !== last && can(w));
    let at = Math.random() * possible.reduce((sum, [, { often }]) => sum + often, 0);
    return possible.find(([, { often }]) => (at -= often) <= 0)?.[0];
  };

  return {
    step(dt) {
      t += dt;
      if (tale) {
        if (t >= wait.secs || wait.done?.()) goOn();
        return;
      }
      if (w.t < w.hush || (pause -= dt) > 0) return;
      const name = pick();
      if (name) begin(name);
      else pause = 3;
    },
    /** Something more important has happened; whoever was in the middle of it goes on for themselves. */
    stop() {
      tale = w.telling = null;
      pause = between(7, 12);
    },
    /** For tests: this one, now. */
    tell(name) {
      if (STORIES[name].can(w)) begin(name);
      return w.telling === name;
    },
    names: Object.keys(STORIES),
  };
}
