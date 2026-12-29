/* ====================================================================
   RESIDENT CUES — how they take what happens in the game
   --------------------------------------------------------------------
   Framework-free. Somebody has pressed the buzzer: the rooster crows, the dog
   barks once, all heads go up. The answer was right: they jump for joy. A new
   season: hold on tight! (lib/cues.js says what there is to hear.)

   Everybody does it in their own way and a moment later than the neighbour.
   Most of it only comes in between (`interrupt`), so that afterwards
   everybody goes on where they were, and a new moment softly replaces the
   last one. Whoever has lain down stays there if it isn't important.
   ==================================================================== */

import { between, clamp, oneOf } from "../scene/pixelTools.js";
import { be, cast, fly, go, interrupt, isFree, isLying } from "./residentBody.js";
import { comingBack, startle } from "./residentFliers.js";
import { cawing, hideMole, mock, moleParty, peek } from "./residentGuests.js";
import { chance } from "./residentHabits.js";
import { panic } from "./residentStories.js";
import { seasonAt } from "./seasons.js";

/** When the hay wagon comes into sight, in seconds since the start of the countdown (lib/launch.js, wagonRide.js). */
const IN_SIGHT = 9.7;
/** So long it rains on the scarecrow. */
export const SHOWER = 3.6;

/** Something that happens only once during an act. */
const once = (what) => {
  let done = false;
  return () => {
    if (!done) what();
    done = true;
  };
};

/** How somebody looks who has just been resting, and how somebody who was standing. */
const AWAKE = { hen: "sit", pig: "sit", duck: "stand", rooster: "stand", chick: "stand", cat: "look" };
const ALERT = { rooster: "stand", chick: "stand", duck: "stand", owl: "sit", crow: "stand", sparrow: "sit" };

/** Up with the head, and maybe in a certain direction. */
function alert(me, secs, dir) {
  if (me.wet) return be("swim", secs, 1.4, { dir });
  return be((isLying(me) ? AWAKE[me.kind] : ALERT[me.kind]) || (isLying(me) ? "lie" : "look"), secs, 0, { dir });
}

/** Everybody jumps for joy as well as they can. */
const JOY = {
  hen: (secs) => be("flap", secs, 11, { hop: 46 }),
  rooster: (secs) => be("flap", secs, 10, { hop: 34 }),
  chick: (secs) => be("hop", secs, 8, { hop: 36 }),
  duck: (secs) => be("flap", secs, 10, { hop: 38 }),
  dog: (secs) => be("wag", secs, 9, { hop: 42 }),
  owl: (secs) => be("blink", secs),
  // that is how a cat smiles
  cat: (secs) => be("blink", secs),
  crow: (secs) => be("stand", secs),
  sparrow: (secs) => be("sit", secs, 0, { hop: 24, air: "hop" }),
};
const joy = (me, secs) => (JOY[me.kind] || ((n) => be("stand", n, 0, { hop: 48, air: "jump" })))(secs);

/** Everybody dances in their own way: a list of acts that takes about so many seconds. */
function dance(me, w, secs) {
  const beat = 0.48;
  const steps = [];
  const times = (n, make) => {
    for (let i = 0; i < n; i++) steps.push(...make(i));
  };
  const bars = Math.round(secs / (beat * 4));
  const around = (i) => ({ dir: i % 2 ? 1 : -1 });
  if (me.kind === "hen")
    times(bars, (i) => [
      be("flap", beat, 12, { hop: 50, ...around(i) }),
      be("scratch", beat * 1.4, 8),
      be("flap", beat, 12, { hop: 50, ...around(i + 1) }),
      be("look", beat * 0.6),
    ]);
  else if (me.kind === "chick") times(bars * 2, (i) => [be("hop", beat * 2, 8, { hop: 34, ...around(i) })]);
  else if (me.kind === "duck")
    times(bars, (i) => [
      be(me.wet ? "swim" : "waddle", beat * 1.5, 7, around(i)),
      be("flap", beat, 11, { hop: 44 }),
      be(me.wet ? "swim" : "waddle", beat * 1.5, 7, around(i + 1)),
    ]);
  else if (me.kind === "dog")
    times(bars, (i) => [
      be("wag", beat * 2, 10, { hop: 40, ...around(i) }),
      be("bow", beat * 1.4, 9),
      be("sit", beat * 0.6),
    ]);
  else if (me.kind === "cat")
    // one step, when nobody is looking
    times(2, (i) => [be("look", beat * 5), be("bat", beat * 3, 4, around(i)), be("sit", beat * 2, 0)]);
  else if (me.kind === "rooster")
    times(bars, (i) => [
      be("flap", beat, 11, { hop: 32, ...around(i) }),
      ...(i % 2 ? [be("crow", beat * 1.4, 6, { hold: true }), be("crow", beat * 1.6, 0, { first: 2 })] : []),
      be("walk", beat * (i % 2 ? 1 : 3), 9),
    ]);
  else if (me.kind === "owl") times(bars * 2, (i) => [be("turn", beat, 0, around(i)), be("sit", beat)]);
  else if (me.kind === "crow") times(bars, (i) => [be("hop", beat * 2.4, 7, around(i)), ...cawing()]);
  else if (me.kind === "sparrow") times(1, () => [be("sit", secs, 0, { hop: 26, air: "hop" })]);
  else steps.push(be("dance", secs, between(4.4, 5.4), { first: oneOf([0, 1, 2, 3]) }));
  return steps;
}

/** Pushed along the ground, as far as there is ground, and as far as one can see it. */
const push = (speed, roll) => (me, t, dt) => {
  const x = me.x + speed * Math.max(0, 1 - t) * dt;
  const { holds, hidden } = me.places;
  if (holds(me, x + 4, me.y, 4) && hidden(x, me.y, me.half, me.high) < 0.5) me.x = x;
  if (roll) me.spin = t < 0.85 ? Math.floor(t * 9) % 4 : 0;
};
/** What the wind does to them. It comes from the left. */
function blown(me) {
  if (me.kind === "hen" || me.kind === "chick") {
    if (me.perch) return [be("sit", 1.4, 0, { dir: -1 })];
    const small = me.kind === "chick";
    return [
      be(small ? "hop" : "flap", 0.25, 14, { hop: small ? 60 : 48 }),
      be(small ? "stand" : "sit", 1, 0, { each: push(small ? 44 : 34, true) }),
      be(small ? "blink" : "look", between(0.5, 0.9)),
      ...(small ? [] : [be("flap", 0.5, 11)]),
    ];
  }
  if (me.kind === "dog") return [be("wind", 1.6, 8, { dir: -1 }), be("look", 0.9)];
  if (me.kind === "cat") return [be("stretch", 1.6, 0, { dir: -1 }), be("sit", 0.6), be("wash", 1.6, 2.3)];
  if (me.kind === "rooster") return [be("flap", 1.4, 13, { hop: 16, dir: -1 }), be("stand", 0.9)];
  if (me.kind === "duck")
    return me.wet
      ? [be("swim", 1.5, 4, { dir: -1, each: push(20) }), be("swim", 0.8, 1.4)]
      : [be("slide", 1.6, 0, { dir: 1, each: push(30) }), be("stand", 0.7)];
  if (me.kind === "owl") return [be("blink", 1.6)];
  return [be("blink", between(1.3, 1.7), 0, { dir: -1 }), be("look", between(0.6, 1))];
}

/** Off with the wind, over the edge of the picture. Whoever lives here comes back later. */
function* blownAway(me, w) {
  w.leave(me);
  const how = { rate: 14, flutter: 3 };
  yield fly(w.right + between(20, 40), me.y - between(10, 50), clamp((w.right - me.x) / 190, 0.7, 2.2), 8, how);
  const secs = between(2, 6);
  if (me.kind === "sparrow") yield* comingBack(me, w, secs);
  else yield be("fly", secs, 0, { each: () => (me.alpha = 0) });
  me.alpha = 1;
}
/** Can the wind carry them away? */
const isLight = (me) => ["butterfly", "bee", "bat", "sparrow", "crow"].includes(me.kind);
/** How somebody comes when they are called: gait, how fast, and how fast they go home again. */
const COMING = { hen: ["run", 1], dog: ["run", 1, 1], pig: ["walk", 3, 1.8], duck: ["waddle", 2.6, 1.3] };

/**
 * @param {object} w The world they live in.
 * @param {{stop: () => void}} teller See residentStories.js.
 */
export function createCues(w, teller) {
  let ring = 0; // how far the bell in the barn swings
  let rung = 0;
  let breeze = 0;
  let cloud = null; // {t, x, y}, the one over the scarecrow
  let pressed = -9;
  let crew = 0;
  let harvest = false; // are the crates there?
  let mocked = chance(0.5); // was it the crow last time when an answer was wrong?

  /** Everybody who can be seen, but not the small fry. */
  const all = (what) => {
    for (const me of w.everybody) if (!me.away && !me.guest && me.alpha === 1) what(me);
  };
  const quiet = (secs) => (w.hush = Math.max(w.hush, w.t + secs));
  /** One drop, onto the hat, onto its brim, or right past it. */
  const drip = ({ x, y }) => {
    const dx = between(-9, 9);
    const far = Math.abs(dx) < 4 ? 7 : Math.abs(dx) < 7 ? 12 : 28;
    w.mark("rain", x + dx, y + 5, { vy: 70, life: far / 70 });
    if (far < 28) w.mark("rain", x + dx, y + 5 + far, { i: 1, vx: dx * 4, vy: -30, fall: 170, life: 0.36, delay: far / 70 }); // prettier-ignore
  };
  const toll = (far) => {
    ring = Math.max(ring, far);
    rung = 0;
  };
  const crow = (delay) => {
    const { rooster } = w;
    if (!rooster || rooster.away) return;
    const sing = once(() => w.notes(rooster.x + rooster.dir * 12, rooster.y - 19, rooster.dir));
    interrupt(
      rooster,
      delay,
      be("crow", 0.34, 6, { hold: true }),
      be("crow", 0.95, 0, { first: 2, each: sing }),
      be("stand", 0.6),
    );
  };
  const cheer = (least, most, odds) =>
    all((me) => {
      if (!chance(odds)) return;
      const delay = between(0, 0.45);
      const secs = between(least, most);
      // whoever has been asleep is happy as well, but doesn't get up for that
      if (isLying(me) && w.night) interrupt(me, delay, alert(me, secs));
      else interrupt(me, delay, joy(me, secs), alert(me, between(0.3, 0.8)));
      if (me.kind !== "crow" && (!me.tiny || chance(0.4))) w.heart(me, delay + between(0.1, 0.5));
    });

  /** From now on one can't see any more (or can see again) who is behind the crates. */
  const bringCrates = (there) => {
    if (harvest === there) return;
    harvest = there;
    w.places.lookAgain(there);
  };
  /** A way to a place around there that nothing hides. `chosen`: the places that have been given away already. */
  const wayTo = (me, x, y, wide, deep, chosen) => {
    const isFine = (px, py) =>
      w.places.hidden(px, py, me.half, me.high) < 0.12 &&
      chosen.every(([cx, cy]) => Math.abs(cx - px) > 19 || Math.abs(cy - py) > 8);
    const spot = w.around(me, x, y, wide * w.k, deep * w.k, isFine);
    const way = spot && w.way(me, ...spot);
    if (way) chosen.push(spot);
    return way;
  };

  /** Somebody crosses the picture while the next question comes in. */
  const cross = () => {
    if (w.night) {
      if (chance(0.5)) teller.tell("gliding");
      return;
    }
    const hen = oneOf(w.hens.filter((me) => isFree(me) && me !== w.mother));
    const goal = hen && w.around(hen, hen.x + oneOf([-1, 1]) * between(50, 80), hen.y + 3, 18, 8);
    const way = goal && w.way(hen, ...goal);
    if (way) {
      cast(hen, [go(way, "run", 0.75), be("look", 0.9)].values());
      return;
    }
    const duck = w.ducks.find(isFree);
    const row = duck && (duck.turf ? w.stroll(duck, 18, 40) : w.paddle(duck));
    if (row) cast(duck, [go(row, duck.wet ? "swim" : "waddle", 2)].values());
  };

  /** They all come running, as far as they can: the tall ones at the back, and nobody on anybody's feet. */
  const gather = () => {
    const { k } = w;
    const [x, y] = w.ashore(w.mid, w.v.yard + 20 * k, 6) || [w.mid, w.v.yard + 20 * k];
    const coming = [];
    all((me) => {
      if (COMING[me.kind] && !me.perch && !me.wet) coming.push(me);
      else interrupt(me, between(0.2, 0.7), alert(me, 1.4, w.toward(me, x)), joy(me, 1.5), alert(me, 1));
    });
    const chosen = [];
    coming.sort((a, b) => b.high - a.high || Math.abs(a.x - x) - Math.abs(b.x - x));
    for (const me of coming) {
      // as near as possible, and rather on the side where somebody comes from
      const own = me.x < x ? -1 : 1;
      let way = null;
      for (let i = 0; i < 7 && !way; i++) {
        const side = own * (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 22 * k;
        way = wayTo(me, x + side, y + (me.kind === "hen" ? 5 : -4) * k, 14, 6, chosen);
      }
      if (!way) continue;
      const [gait, pace, back] = COMING[me.kind];
      cast(
        me,
        (function* () {
          yield alert(me, between(0.1, 0.4));
          yield go(way, gait, pace);
          yield alert(me, between(0.3, 0.7), w.toward(me, x));
          yield joy(me, between(1.2, 1.7));
          yield alert(me, between(0.6, 1.4));
          // (whoever lives where there are crates now stays where they are)
          const [hx, hy] = me.home;
          if (back && w.places.hidden(hx, hy, me.half, me.high) < 0.5)
            yield* w.goHome(me, gait === "run" ? "walk" : gait, back);
        })(),
      );
    }
  };

  /** There they are! Heads up, for joy; the hens weren't ready yet, and every dog runs to meet a wagon. */
  const meet = () => {
    quiet(6);
    const { dog, v, k } = w;
    const { x, y } = v.parking;
    const start = w.t;
    all((me) => {
      if (me === dog) return;
      const isLate = me.kind === "hen" && !me.perch && Math.hypot(me.x - w.haunt.x, me.y - w.haunt.y) > 40 * k;
      if (isLate)
        cast(
          me,
          panic(me, w, () => w.t > start + 1.2),
        );
      else interrupt(me, between(0, 0.4), alert(me, 0.5, w.toward(me, x)), joy(me, between(1.2, 1.9)));
    });
    for (const me of w.sparrows) startle(me, w, between(0, 0.2));
    crow(1);
    if (dog.away) return;
    const beside = (side) => w.around(dog, x + side * 40 * k, y + 8, 30 * k, 8);
    const near = dog.x < x ? -1 : 1;
    const spot = beside(near) || beside(-near);
    const way = spot && w.way(dog, ...spot);
    if (!way) return;
    cast(
      dog,
      (function* () {
        yield be("look", 0.3, 0, { dir: -near });
        yield go(way, "run");
        yield be("bark", 0.38, 6, { dir: w.toward(dog, x) });
        yield be("wag", 2.2, 10, { hop: 36 });
        yield be("sit", between(2, 4));
        yield* w.goHome(dog);
      })(),
    );
  };

  const MOMENTS = {
    buzz() {
      if (w.t - pressed < 1) return; // `first` comes right after `buzz`
      pressed = w.t;
      quiet(3);
      crow(0.04);
      hideMole(w);
      w.saucer.caught();
      const { dog, rooster } = w;
      all((me) => {
        if (me === dog) interrupt(me, 0.1, be("bark", 0.38, 6), alert(me, between(0.9, 1.4)));
        else if (me !== rooster && chance(0.8))
          interrupt(me, between(0.1, 0.5), alert(me, between(0.8, 1.6), rooster && w.toward(me, rooster.x)));
      });
      if (w.crow && !w.crow.away) interrupt(w.crow, 0.2, be("hop", 0.3, 8), be("stand", 0.7));
      for (const me of w.sparrows) startle(me, w, between(0, 0.25));
    },
    first: () => MOMENTS.buzz(),
    reveal() {
      toll(0.75);
      if (chance(0.3)) peek(w, "telescope");
      all((me) => chance(0.35) && interrupt(me, between(0.1, 0.5), alert(me, 1, w.toward(me, w.v.barn.bell[0]))));
    },
    correct() {
      quiet(2.5);
      cheer(1.1, 1.8, 0.85);
    },
    wrong() {
      quiet(2);
      mocked = !mocked;
      const { scarecrow } = w.v;
      if (w.crow && (mocked || !w.crow.away)) mock(w);
      else if (cloud) cloud.t = Math.min(cloud.t, 0.6);
      else if (scarecrow) cloud = { t: 0, x: scarecrow.x, y: scarecrow.y - scarecrow.high - 9 };
      else peek(w, "umbrella"); // he has seen it coming
      all((me) => chance(0.4) && interrupt(me, between(0.2, 0.7), alert(me, between(0.8, 1.3))));
    },
    timeup() {
      toll(1.3);
      const x = w.v.house.door.x + w.v.house.door.w / 2;
      all((me) => interrupt(me, between(0.05, 0.4), alert(me, between(1.4, 2), w.toward(me, x))));
    },
    advance() {
      breeze = 0.55;
      bringCrates(false);
      cross();
    },
    fanfare() {
      teller.stop();
      quiet(8);
      toll(0.9);
      crow(1.8);
      bringCrates(true);
      gather();
    },
    win() {
      teller.stop();
      quiet(12);
      hideMole(w);
      w.saucer.caught();
      for (let i = 0; i < 5; i++) w.later(i * 2, () => toll(1));
      bringCrates(true);
      const chosen = [];
      all((me) => {
        const steps = dance(me, w, between(8.6, 9.8));
        const isBehind = me.layer === "yard" && !me.perch && !me.wet && !me.tiny;
        // whoever stands behind the crates now comes forward first
        const way =
          isBehind && w.places.hidden(me.x, me.y, me.half, me.high) > 0.3 && wayTo(me, me.x, me.y, 46, 8, chosen);
        if (way) cast(me, [go(way, ...(COMING[me.kind] || ["walk", 2])), ...steps].values());
        else interrupt(me, between(0, 0.6), ...steps);
      });
      if (w.crow && !w.crow.away) interrupt(w.crow, 0.4, ...dance(w.crow, w, 8));
      w.later(1.2, () => moleParty(w, 7));
      for (let i = 0; i < 24; i++)
        w.later(0.4 + i * 0.38, () => {
          const me = oneOf(w.everybody.filter((o) => !o.away && !o.tiny));
          if (i % 3) w.notes(me.x + me.dir * 6, me.y - me.high, me.dir, 1);
          else w.heart(me);
        });
    },
    warp(detail) {
      // the first round begins where the quiz has been all the time
      if (seasonAt(Math.max(0, detail?.n ?? 0)).key === w.season.key) {
        breeze = 0.4;
        return;
      }
      teller.stop();
      quiet(7);
      hideMole(w);
      w.saucer.caught();
      // something is coming, from over there
      all((me) => chance(0.7) && interrupt(me, between(0, 0.3), alert(me, between(0.8, 1.4), -1)));
    },
    launch() {
      teller.stop();
      quiet(16);
      hideMole(w);
      w.saucer.caught();
      // for a while they are out of sight, and then they hear it before they see it
      w.later(IN_SIGHT, () =>
        all((me) => interrupt(me, between(0, 0.4), alert(me, 0.4, -1), joy(me, between(0.8, 1.2)))),
      );
    },
    crew(list) {
      const n = list?.length || 0;
      if (n > crew && isFree(w.dog)) interrupt(w.dog, 0.1, be("wag", 1.1, 9));
      crew = n;
    },
  };

  return {
    /** @param {string} kind See lib/cues.js. @param {any} [detail] */
    react(kind, detail) {
      MOMENTS[kind]?.(detail);
    },
    /** The hay wagon has stopped in the yard. */
    meet,
    /** The gust has got to somebody. */
    blow(me) {
      if (isLight(me)) cast(me, blownAway(me, w));
      else if (!me.guest) interrupt(me, 0, ...blown(me));
    },
    step(dt) {
      breeze = breeze > 0.01 ? breeze * Math.exp(-1.1 * dt) : 0;
      rung += dt;
      ring = ring > 0.05 ? ring * Math.exp(-0.75 * dt) : 0;
      if (!cloud) return;
      const was = cloud.t;
      cloud.t += dt;
      if (was > 0.6 && was < SHOWER - 0.7 && Math.floor(cloud.t * 20) !== Math.floor(was * 20)) drip(cloud);
      if (cloud.t > SHOWER) cloud = null;
    },
    /** How much wind there is because of them. */
    wind: () => breeze,
    /** Which way the bell hangs right now. */
    bell() {
      const swing = Math.sin(rung * 7.4) * ring;
      return swing > 0.3 ? "bellRight" : swing < -0.3 ? "bellLeft" : "bell";
    },
    /** Weather for one: `{x, y, t}`, or null. It lasts for SHOWER seconds. */
    cloud: () => cloud,
  };
}
