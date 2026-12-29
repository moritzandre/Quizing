/* ====================================================================
   RESIDENT STORIES — what they get up to with each other
   --------------------------------------------------------------------
   Framework-free. Every now and then somebody has an idea: the dog goes on
   its round, a butterfly teases the cat, the whole flock moves to another
   corner of the yard, somebody small runs from one hiding place to the next.
   One story at a time, with a pause after each, and the same one again only
   when it has been forgotten a little.

   A story is a generator that hands out how long to wait: seconds, or
   `until(…)` something is the case. Whoever takes part is given a script of
   their own (`cast`) and goes back to their habits afterwards. If nothing has
   come of it (there was no way, or no room), it returns false.
   ==================================================================== */

import { between, clamp, oneOf } from "../scene/pixelTools.js";
import { SIZE, be, cast, createBody, flight, fly, go, interrupt, isFree, isLying } from "./residentBody.js";
import { asleep, backIntoWater, chance, goUp, slipping } from "./residentHabits.js";

/** Wait until that is the case, but no longer than so many seconds. */
const until = (done, secs) => ({ done, secs });

/**
 * What can be told: how `often` compared with the others (and `byNight`, if that makes a difference), when it is
 * possible, and how it goes.
 */
const STORIES = {
  /* ---- the dog ---- */

  /** Somebody has to look after everything here, also when there was a noise at night. */
  round: {
    often: 4,
    byNight: 0.9,
    can: (w) => isFree(w.dog),
    *tell(w) {
      const { dog, night } = w;
      // first something further away, or it wouldn't be worth getting up for
      const far = ({ x, y }) => (Math.hypot(x - dog.x, y - dog.y) > 70 * w.k ? 1 : 0);
      const stops = w.sights(dog).sort((a, b) => far(b) - far(a) || Math.random() - 0.5);
      if (!stops.length) return false;
      stops.length = Math.min(stops.length, oneOf(night ? [1, 2] : [1, 2, 3]));
      cast(
        dog,
        (function* () {
          yield be("look", between(0.5, 1));
          yield night ? be("sit", between(0.8, 1.8)) : be("wag", 0.7, 7);
          for (const { x, y, dir } of stops) {
            // (in the meantime somebody may have sat down there)
            const way = w.isGood(dog, x, y) && w.way(dog, x, y);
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
      const { dog, haunt, places } = w;
      const flock = w.hens.filter(isFree);
      /** Room for a dog on one side of the flock, and there may be others who don't make way. */
      const beside = (s) => {
        for (const far of [36, 54, 76, 100]) {
          const spot = w.around(dog, haunt.x + s * far, haunt.y, 12, 7);
          if (spot) return spot;
        }
        return null;
      };
      /** Right in the middle of them (they won't stay there). */
      const among = (s) => {
        for (let tries = 0; tries < 12; tries++) {
          const [x, y] = [haunt.x + s * between(2, 26), haunt.y + between(-4, 7)].map(Math.round);
          if (places.fits(x, y, dog.half) && places.hidden(x, y, dog.half, dog.high) < 0.35) return [x, y];
        }
        return null;
      };
      let side = dog.x < haunt.x ? -1 : 1;
      let from = beside(side);
      let way = from && w.way(dog, ...from);
      if (!way) {
        side = -side;
        from = beside(side);
        way = from && w.way(dog, ...from);
      }
      // through them to the other side; if there is no room there, at least into the middle
      const beyond = way && (beside(-side) || among(-side));
      if (!beyond) return false;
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
    often: 1.2,
    can: (w) => !w.night && isFree(w.dog),
    *tell(w) {
      const { dog, places } = w;
      /** Is there ground for the whole circle, and does one see it? (It lies on this side of the dog, see roundAndRound.) */
      const isWide = (x, y) => {
        const isGround = places.fits(x, y, 15) && places.fits(x - 5, y + 5, 9);
        return isGround && places.hidden(x - 5, y + 2, dog.half + 5, dog.high) < 0.35;
      };
      const room = w.around(dog, dog.x, dog.y + 10, 46, 12, isWide);
      const way = room && w.way(dog, ...room);
      if (!way) return false;
      cast(
        dog,
        (function* () {
          yield go(way, "walk");
          yield be("stand", 0.5, 0, { dir: -dog.dir });
          yield be("bow", 0.6, 8, { dir: 1 });
          yield* roundAndRound(dog, w);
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
          // (the cat may have been called away)
          for (let i = 0; i < 12 && scene === "here"; i++)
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
      if (!down || !up) return false;
      const way = w.way({ ...cat, x: down[0], y: down[1] }, ...up);
      if (!way) return false;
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

  /** On the roof, to the moon, with feeling. The dog has to get up early. */
  serenade: {
    often: 1.6,
    can: (w) => w.night && isFree(w.cat) && !!w.cat.perch && !isLow(w.cat.perch) && isFree(w.dog),
    *tell(w) {
      const { cat, dog } = w;
      const dir = w.toward(cat, w.v.discAt[0] + w.v.margin);
      /** Breathe in, and out it comes. */
      const line = function* (secs) {
        yield be("sing", between(0.35, 0.6), 0, { dir });
        w.notes(cat.x + dir * 8, cat.y - 15, dir, secs > 1 ? 2 : 1);
        yield be("sing", secs, 0, { first: 1 });
      };
      let scene = "singing";
      cast(
        cat,
        (function* () {
          yield be("look", 1, 0, { dir });
          for (const secs of [0.9, 0.9, 1.6]) yield* line(secs);
          scene = "annoying";
          yield be("sing", 0.5);
          yield be("look", 6, 0, { dir: w.toward(cat, dog.x), until: () => scene === "quiet" });
          yield be("look", 1.4);
          // it can't have meant that
          yield* line(0.4);
          yield be("look", 1, 0, { dir: w.toward(cat, dog.x) });
          yield be("wash", 2.6, 2.3);
        })(),
      );
      cast(
        dog,
        (function* () {
          yield asleep(9, { until: () => scene === "annoying" });
          yield be("lie", 0.5);
          yield be("bark", 0.38, 6, { dir: w.toward(dog, cat.x) });
          yield be("look", 0.7);
          scene = "quiet";
          yield be("sit", 1.5);
          yield be("lie", 1.2);
          yield be("doze", 0.6);
          yield be("lie", 1.6);
        })(),
      );
      yield until(() => !cat.story, 20);
    },
  },

  /* ---- everybody else ---- */

  /** The grass is greener over there. */
  flock: {
    often: 2.4,
    can: (w) => !w.night && w.season.air !== "rain" && w.haunts.length > 1 && w.hens.length > 0 && w.hens.every(isFree),
    *tell(w) {
      const next = oneOf(w.haunts.filter((h) => h !== w.haunt));
      if (!w.way(w.hens[0], next.x, next.y)) return false;
      w.haunt = next;
      for (const [i, hen] of inFile(w.hens, next).entries())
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

  /** Somebody down there doesn't want to be anybody's breakfast. */
  worm: {
    often: 1.8,
    can: (w) => !w.night && !w.v.white && w.hens.some((hen) => isPecking(w, hen)),
    *tell(w) {
      const { places } = w;
      const hen = oneOf(w.hens.filter((me) => isPecking(w, me)));
      /** Where it looks out: right in front of her beak, or behind her. */
      const hole = (x, y, dir) => [x + dir * 10, y + 1];
      const isOpen = ([x, y]) => places.fits(x, y, 3) && places.hidden(x, y, 4, 7) < 0.2 && !w.taken(hen, x, y, 0.8);
      /** In which direction she may look: on the hole behind her she is going to sit down, and not on somebody's lap. */
      const dirs = (x, y) => [1, -1].filter((dir) => !w.taken(hen, ...hole(x, y, -dir), 1));
      const isGood = (x, y) => [1, -1].every((dir) => isOpen(hole(x, y, dir))) && dirs(x, y).length > 0;
      const spot = w.around(hen, hen.x, hen.y, 26, 8, isGood);
      const way = spot && w.way(hen, ...spot);
      if (!way) return false;
      const dir = oneOf(dirs(...spot));
      const [front, back] = [hole(...spot, dir), hole(...spot, -dir)];
      let out = null; // the hole out of which it looks right now
      const search = (function* () {
        yield go(way, "walk");
        yield be("scratch", 1, 5.5, { dir });
        yield be("peck", 0.6, 4);
        out = front;
        yield be("look", 1.2);
        out = null;
        yield be("peck", 0.8, 4);
        yield be("look", 0.9);
        // behind you!
        out = back;
        yield be("look", 1.4);
        yield be("stand", 0.7, 0, { dir: -dir });
        out = null;
        yield be("peck", 0.9, 4);
        yield be("look", 0.7);
        // well, nobody will come out there any more
        yield go([[back[0], spot[1]]], "walk", 0.8);
        yield be("sit", 1.4);
        out = front;
        yield be("sit", 2.6);
        out = null;
        yield be("sit", 1);
      })();
      cast(hen, search, true, back);
      const worm = join(w, "worm", { x: front[0], y: front[1], away: true, alpha: 0 });
      // (she may have been called away)
      const isOn = () => hen.script === search;
      cast(
        worm,
        (function* () {
          while (isOn()) {
            yield be("peek", 20, 0, { until: () => out || !isOn() });
            if (!out) continue;
            const [x, y] = out;
            Object.assign(worm, { x, y, frame: [x - 7, y - 9, 14, 10], away: false, alpha: 1 });
            yield* poking(w, worm, true);
            yield be("peek", 20, 0, { until: () => !out || !isOn() });
            yield* poking(w, worm, false);
            Object.assign(worm, { away: true, alpha: 0 });
          }
          worm.over = true;
        })(),
        true,
        front,
      );
      yield until(() => worm.over, 40);
    },
  },

  /** In single file out of the water, and back. */
  outing: {
    often: 2,
    can: (w) => !w.night && w.ducks.length > 0 && w.ducks.every((duck) => duck.wet && isFree(duck)),
    *tell(w) {
      const [walker] = w.ducks;
      const bank = w.bank(-between(0.1, 0.5));
      if (!bank) return false;
      const [x, y] = bank.shore;
      const goal = w.around(walker, x + oneOf([-1, 1]) * 34, y + 8, 24, 8);
      if (!goal || !w.way({ ...walker, x, y }, ...goal)) return false;
      const file = inFile(w.ducks, { x: bank.wade[0] });
      for (const [i, duck] of file.entries()) cast(duck, wadingOut(duck, w, i, bank, goal));
      yield until(() => !w.ducks.some((duck) => duck.story), 60);
    },
  },

  /** Whoever is ashore anyway may as well look around a little. */
  parade: {
    often: 2.4,
    can: (w) => !w.night && w.ducks.length > 0 && w.ducks.every((duck) => duck.turf && isFree(duck)),
    *tell(w) {
      const x = w.shore.x + oneOf([-1, 1]) * 54;
      const file = inFile(w.ducks, { x });
      const goal = w.around(file[0], x, w.shore.y, 14, 6);
      if (!goal || !w.way(file[0], ...goal)) return false;
      for (const [i, duck] of file.entries()) cast(duck, parading(duck, w, i, goal));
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
      if (!way) return false;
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
      if (!goal) return false;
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
    often: 1.5,
    can: (w) => isFree(w.owl) && w.t > 20,
    *tell(w) {
      const { owl, places } = w;
      const homes = places.perches.filter((p) => (p.on === "tree" || p.on === "barn") && p !== owl.perch && p.x < w.right - 8); // prettier-ignore
      if (!homes.length) return false;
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
    often: 2,
    can: (w) => w.night && hidingPlaces(w).length > 1,
    *tell(w) {
      let plan = null;
      for (let tries = 0; tries < 6 && !plan; tries++) {
        plan = scurrying(w);
        // (it thinks that over for a moment, and nobody has to wait for it)
        if (!plan) yield 0.1;
      }
      if (!plan) return false;
      const { from, to, out, first, second } = plan;
      const mouse = join(w, "mouse", { x: from.x, y: from.y - 3, dir: w.toward(from, to.x) });
      cast(
        mouse,
        (function* () {
          yield go([out], "run", 0.5);
          yield be("sit", between(0.6, 1.4));
          yield go(first, "run");
          yield be("nibble", between(1.4, 2.6), 5);
          yield be("blink", 0.15);
          yield go([...second, [to.x, to.y - 3]], "run");
          mouse.over = true;
        })(),
      );
      // two of them can't take their eyes off it
      const [x] = first.at(-1);
      if (isFree(w.cat)) interrupt(w.cat, 1, be("look", 3.4, 0, { dir: w.toward(w.cat, x) }));
      if (isFree(w.owl)) interrupt(w.owl, 1.6, be("turn", 2.4, 0, { dir: w.toward(w.owl, x) }));
      yield until(() => mouse.over, 20);
    },
  },

  /** Somebody has a good voice, and knows it. */
  frog: {
    often: 1.8,
    can: (w) => !!w.pool && ["blossom", "sunflower", "rain"].includes(w.season.key),
    *tell(w) {
      // (not in anybody's lap)
      let bank = null;
      for (let tries = 0; tries < 14 && !bank; tries++) {
        bank = w.bank(between(-0.95, 0.95));
        if (bank && w.taken(someone("frog"), ...bank.shore, 1.6, 14)) bank = null;
      }
      if (!bank) return false;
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
/** One behind the other on the way over there: whoever is the nearest goes first, or they would walk side by side. */
const inFile = (list, { x }) => [...list].sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x));

/** Can a cat get up there from the ground? */
const LOW = ["bale", "bench", "sill2", "pickets", "deckchair", "glasshouse", "well"];
const isLow = (perch) => !!perch && LOW.includes(perch.on);
/** The ground in front of such a place. */
const below = (w, perch, x) => w.ashore(x, (perch.under?.y ?? w.v.yard + 5) + 2, 5);

/** Whoever is still looking for a place where there is nobody yet. */
const someone = (kind) => ({ half: SIZE[kind][0], high: SIZE[kind][1], layer: "yard" });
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

/** A hen in the open with nothing else to do (and nobody to look after). */
const isPecking = (w, hen) => isFree(hen) && !hen.perch && !hen.sheltered && hen !== w.mother;

/** Out of the ground as quick as a flash, or back into it. Of somebody with a `frame` one only sees what is in there. */
function* poking(w, me, isUp) {
  const deep = -me.high - 1;
  const each = (_, t) => (me.lift = deep * clamp(isUp ? 1 - t * 7 : t * 9, 0, 1));
  me.lift = isUp ? deep : 0;
  w.spray("crumb", me.x, me.y - 1, 3);
  yield be("peek", 0.15, 0, { each });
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

/**
 * After its own tail, faster and faster. It begins and ends where it stands: that is on the right of the circle and at
 * the back, where it is about to come towards us.
 */
function* roundAndRound(me, w) {
  const { x, y } = me;
  const [rx, ry] = [6.5, 2.5];
  const [cx, cy] = [x - rx * Math.SQRT1_2, y + ry * Math.SQRT1_2];
  for (const rate of [6, 9, 12, 14, 14, 15]) {
    const each = (_, t, dt) => {
      const n = (t * rate) / 4; // which part of this round is over
      const angle = (n - 0.125) * 2 * Math.PI;
      me.x = cx + rx * Math.cos(angle);
      me.y = cy + ry * Math.sin(angle);
      // on this side it runs to the left, on the other one to the right
      me.dir = n > 0.25 && n < 0.5 ? -1 : 1;
      if (rate > 9 && n >= 0.5 && n - (dt * rate) / 4 < 0.5) w.puff(me.x, me.y, 2);
    };
    yield be("spin", 4 / rate, rate, { each });
  }
  [me.x, me.y, me.dir] = [x, y, 1];
}

/** Stars go round over somebody's head. */
function dizzy(w, me, t, dt) {
  if (Math.floor(t * 5) === Math.floor((t - dt) * 5)) return;
  w.mark("star", me.x + Math.cos(t * 6) * 8, me.y - me.high - 3 + Math.sin(t * 6) * 2, { life: 0.42 });
}

/** Out of the water, over to a good place, and back again. */
function* wadingOut(duck, w, i, { wade, shore }, goal) {
  yield be("swim", 0.3 + i * 1.6, 1.4);
  yield go([wade], "swim", 1.9);
  yield go([shore], "waddle", 1.4);
  yield be("flap", 0.6, 10);
  w.splash(duck.x, duck.y, 4);
  const spot = i ? w.around(duck, goal[0], goal[1], 26, 6) : goal;
  const there = spot && w.way(duck, ...spot);
  if (there) yield go(there, "waddle", 1.6);
  yield be("stand", between(0.5, 1.2));
  if (w.season.air === "rain")
    for (let n = 0; n < 2; n++) {
      yield be("flap", 0.7, 9, { hop: 34 });
      w.splash(duck.x, duck.y, 5);
    }
  else yield be("blink", 0.2);
  yield be("stand", between(0.6, 1.6));
  yield* backIntoWater(duck, w);
}

/** Over to a place on the meadow, one behind the other, and home again. In the winter it is not as easy as it looks. */
function* parading(duck, w, i, goal) {
  const { x, y } = duck;
  const side = w.toward(duck, goal[0]);
  yield be("stand", 0.3 + i * 1.5);
  const spot = i ? w.around(duck, goal[0] - side * 16, goal[1] + 1, 8, 4) : goal;
  const there = spot && w.way(duck, ...spot);
  if (there) yield go(there, "waddle", 1.7);
  if (w.v.white && !i) yield* slipping(duck, w);
  // (whoever stands further away from home sets out later)
  else yield be("stand", between(1.2, 2.2) + (i ? 0 : 1.6), 0, { dir: side });
  yield be("flap", 0.7, 10);
  yield be("stand", between(0.6, 1.6));
  // (there may be a hen where it has been standing)
  const home = w.isGood(duck, x, y) ? [x, y] : w.around(duck, x, y, 18, 5);
  const back = home && w.way(duck, ...home);
  if (back) yield go(back, "waddle", 1.5);
}

/** Where the wheels of the hay wagon and of the tractor are, seen from the middle of the parking place. */
const WHEELS = [-65, -11, 31, 65];
/** Things one can disappear behind, on the ground of the yard. */
const hidingPlaces = ({ v, parked, left, right }) => {
  const { parking } = v;
  const things = v.things.filter((t) => !t.spot && !t.front && t.high > 11 && t.wide > 17 && t.wide < 50);
  const wheels = parked ? WHEELS.map((dx) => ({ x: parking.x + dx, y: parking.y - 1, wide: 16 })) : [];
  return [...things, ...wheels].filter(({ x }) => x > left + 14 && x < right - 14);
};
/** From where to where a mouse could run so that one gets to see it: that takes a good place at both ends and in between. */
function scurrying(w) {
  const mouse = someone("mouse");
  const [from, to] = hidingPlaces(w).sort(() => Math.random() - 0.5);
  if (Math.abs(to.x - from.x) < 40) return null;
  const side = w.toward(from, to.x);
  const out = w.ashore(from.x + side * (from.wide / 2 + 6), from.y + 1, 2, 5);
  const there = w.ashore(to.x - side * (to.wide / 2 + 5), to.y + 1, 2, 5);
  const rest = out && there && w.around(mouse, (out[0] + there[0]) / 2, (out[1] + there[1]) / 2 + 4, 16, 6);
  const first = rest && w.way({ ...mouse, x: out[0], y: out[1] }, ...rest);
  const second = first && w.way({ ...mouse, x: rest[0], y: rest[1] }, ...there);
  return second ? { from, to, out, first, second } : null;
}

/* ---- one after the other ---- */

/** How long nobody wants to hear the same story again, and how long it isn't tried again if nothing has come of it. */
const [FRESH, FAILED] = [45, 25];

/**
 * Sees to it that something happens now and then.
 * @param {object} w The world the stories are set in.
 */
export function createTeller(w) {
  let pause = between(5, 10);
  let tale = null;
  let wait = null;
  let t = 0;
  const resting = {}; // until when which story isn't told

  const goOn = () => {
    const { value, done } = tale.next();
    t = 0;
    wait = typeof value === "number" ? { secs: value } : value;
    if (!done) return;
    resting[w.telling] = w.t + (value === false ? FAILED : FRESH);
    // (if nothing has come of it, it won't be long until the next one)
    pause = value === false ? 2 : w.night ? between(8, 20) : between(6, 14);
    tale = w.telling = null;
  };
  const begin = (name) => {
    w.telling = name;
    tale = STORIES[name].tell(w);
    goOn();
  };
  const pick = () => {
    const possible = Object.entries(STORIES)
      .filter(([name, { can }]) => !(w.t < resting[name]) && can(w))
      .map(([name, { often, byNight = often }]) => [name, w.night ? byNight : often]);
    let at = Math.random() * possible.reduce((sum, [, odds]) => sum + odds, 0);
    return possible.find(([, odds]) => (at -= odds) <= 0)?.[0];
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
      if (w.telling) resting[w.telling] = w.t + FRESH;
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
