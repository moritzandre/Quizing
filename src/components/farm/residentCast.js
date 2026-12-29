/* ====================================================================
   RESIDENT CAST — who is out, where they are at home, and how they get there
   --------------------------------------------------------------------
   Framework-free. The season and the weather say who is to be seen: in the
   snow the cow only looks out of the barn, in the rain the hens stand under
   the hay wagon, at night most of them sleep. When the quiz moves on to
   another season, those who were there before stay, and the others come out
   one after the other.
   ==================================================================== */

import { between, clamp, oneOf } from "../scene/pixelTools.js";
import { be, cast, createBody, flight, fly, go } from "./residentBody.js";
import { chickHabit, habitOf, nightOf, slipping } from "./residentHabits.js";
import { batHabit, beeHabit, butterflyHabit, comingBack, sparrowHabit } from "./residentFliers.js";
import { letIn, poseMole } from "./residentGuests.js";

/**
 * Who is out: how many hens and chicks; the herd, each with its coat, and the first one is the one that comes closest to
 * us (on a phone there is only room for that); whether the pig has its mud; where the rooster and the cat like it best,
 * by day and by night, first choice first; the coats of the butterflies, how many bees and bats.
 */
// prettier-ignore
const OUT = {
  blossom: { hens: 3, chicks: 3, herd: [["cow", 0], ["sheep", 0], ["cow", 2]], rooster: ["roof"], cat: ["bale"], butterflies: [3, 2], bees: 3 },
  sunflower: { hens: 3, herd: [["sheep", 0], ["cow", 0], ["cow", 1], ["sheep", 1]], pig: 1, rooster: ["pickets", "roof"], cat: ["bale"], byNight: ["bench"], butterflies: [1, 0], bees: 4 },
  harvest: { hens: 3, herd: [["cow", 2], ["sheep", 0], ["cow", 0], ["sheep", 2]], pig: 1, rooster: ["roof"], cat: ["bench", "bale"], byNight: ["bale"], bats: 2 },
  snow: { hens: 2, herd: [["sheep", 0], ["sheep", 1], ["sheep", 0]], rooster: ["roof"], cat: ["sill2"], byNight: ["glasshouse", "sill2"] },
  rain: { hens: 3, chicks: 2, herd: [["cow", 1], ["sheep", 0], ["cow", 2]], pig: 1, cat: ["sill2"], byNight: ["sill2"] },
  wheat: { hens: 3, herd: [["sheep", 1], ["cow", 0], ["cow", 2]], pig: 1, rooster: ["barn"], cat: ["bale"], butterflies: [2, 0], bees: 2 },
  mist: { hens: 3, herd: [["cow", 0], ["sheep", 0], ["cow", 1]], pig: 1, rooster: ["roof"], cat: ["pickets", "bench", "bale"], byNight: ["well", "bale"], bats: 3 },
  frost: { hens: 2, herd: [["sheep", 1], ["sheep", 0], ["sheep", 2]], rooster: ["barn"], cat: ["glasshouse", "sill2"], byNight: ["sill2"] },
};

/** Where the ducks like it best, measured from the middle of the pond (1 = its rim). */
const ON_POND = [[-0.1, 0.55], [0.38, 0.1], [0.1, 0.3], [0.4, 0.5], [-0.55, 0.3], [-0.88, 0.2]]; // prettier-ignore

/** Dry places, the best one first, and which way one looks out from there. */
function shelters({ v, places, parked, thing }) {
  const { barn, parking } = v;
  const doorway = { x: barn.nests[2][0], y: barn.door.y + 1, dir: -1 };
  const dry = places.hidden(doorway.x, doorway.y, 5, 14) < 0.5 ? [doorway] : [];
  // under the hay wagon, between its wheels
  if (parked) dry.push(...[-28, -46].map((dx, i) => ({ x: parking.x + dx, y: parking.y - 2, dir: i ? 1 : -1 })));
  // and beside the open umbrella
  const dome = thing("umbrella");
  for (const dir of dome ? [-1, 1] : []) {
    const [x, y] = [Math.round(dome.x + dir * (dome.wide / 2 + 2)), dome.y - 2];
    if (places.fits(x, y, 2)) dry.push({ x, y, dir });
  }
  // (nobody who can't be seen, behind a mailbox or a bucket)
  const isOpen = ({ x, y }) => places.hidden(x, y, 5, 14) < 0.3;
  return [...dry.filter(isOpen), ...dry.filter((at) => !isOpen(at))];
}

/** The ways to get somebody into the valley. Each returns whoever it is, or null if there is no room. */
function hosts(w) {
  const { v, night, places } = w;
  const { barn } = v;
  const add = (kind, at, more) => {
    const me = createBody(kind, { night, places, ...at, ...more });
    me.home = [me.x, me.y];
    w.light(me);
    w.everybody.push(me);
    return me;
  };
  return {
    add,
    /** Somewhere in there; whoever doesn't find a place stays at home. `ok(x, y, dir, me)`: what it has to be like. */
    somewhere(kind, { x0, x1, y0, y1 }, more, ok = (x, y, dir, me) => w.isGood(me, x, y)) {
      const me = createBody(kind, { x: x0, y: y1, ...more });
      for (let tries = 0; tries < 60; tries++) {
        const [x, y, dir] = [Math.round(between(x0, x1)), Math.round(between(y0, y1)), oneOf([1, -1])];
        if (ok(x, y, dir, me)) return add(kind, { x, y, dir }, more);
      }
      return null;
    },
    /** On the first of these edges that this valley has, `onRidge` of the way along it if that is the roof. */
    upOn(kind, names, onRidge, more) {
      const near = (p) => p.under?.y || 0;
      for (const name of names) {
        // the nearest one, or else the longest
        const edges = places.perches.filter((p) => p.on === name);
        edges.sort((a, b) => near(b) - near(a) || b.to - b.x - (a.to - a.x));
        const middle = (p) => Math.round(p.x + (p.to - p.x) * (name === "roof" ? onRidge : 0.5));
        const isFree = (p) => !w.everybody.some((o) => o.perch === p && Math.abs(o.x - middle(p)) < 14);
        const p = edges.find((edge) => w.isShown(edge, middle(edge)) && isFree(edge));
        if (p) return w.mount(add(kind, { x: middle(p), y: p.at(middle(p)) }, more), p);
      }
      return null;
    },
    /** On the bales in the barn: 0 is right at the top, 2 in front of them. */
    inBarn(kind, i, more) {
      const [x, y] = barn.nests[i];
      return w.mount(add(kind, { x, y }, more), { on: "nest", x, to: x, at: () => y });
    },
    /** In the door of the barn, of which one only sees what that leaves open. */
    inDoor(kind, more) {
      const { x, y, w: wide, h } = barn.door;
      const [at, foot] = [Math.round(x + wide * 0.62), y - 1];
      const me = add(kind, { x: at, y: foot, dir: -1 }, { frame: [x, y - h, wide, h], ...more });
      return w.mount(me, { on: "door", x: at, to: at, at: () => foot });
    },
  };
}

/**
 * The herd: behind the fence and under the tree, wherever one can see something of them, and one in front of the tractor.
 * (Those who are further away are of a smaller kind. On a phone everything is a little further away.) Where there is only
 * room for a few, one more waits out of sight until it is its turn. Whoever is there already stays there.
 */
function putHerd(w) {
  const { add, somewhere } = hosts(w);
  const { v, night, lawn, places } = w;
  const { meadows } = places;
  const { herd } = OUT[v.season.key];
  const countIn = (key) => w.everybody.filter((me) => me.meadow === key).length;
  /** The meadows, and first of all the one with the fewest of them. */
  const roomy = () =>
    Object.keys(meadows)
      .filter((key) => countIn(key) < meadows[key].room + (w.isTight({ layer: "back", meadow: key }) ? 1 : 0))
      .sort((a, b) => countIn(a) - countIn(b));
  /** Beyond the end of a meadow, on the side where nobody else is waiting. */
  const outside = ({ ends, y1 }) => {
    const x = ends[0] - 13;
    return w.everybody.some((me) => me.layer === "back" && Math.abs(me.x - x) < 20)
      ? { x: ends[1] + 13, y: y1, dir: -1 }
      : { x, y: y1, dir: 1 };
  };
  for (const [i, [name, coat]] of (v.wide ? herd : herd.slice(0, 1)).entries()) {
    if (w.everybody.some((me) => me.member === i)) continue;
    const habit = night ? nightOf(w) : habitOf(name, w);
    const [near, far] = v.white && name === "sheep" ? ["sheepInFleece", "sheepInWool"] : [name, `${name}Afar`];
    const more = { coat, habit, member: i };
    if (lawn && !w.everybody.some((me) => me.turf === lawn))
      add(v.wide ? near : far, { ...lawn, dir: oneOf([1, -1]) }, { ...more, turf: lawn });
    else
      roomy().some((key) => {
        const [meadow, own] = [meadows[key], { ...more, layer: "back", meadow: key }];
        const isGood = (x, y, dir, me) => !w.crowded(me, x, y) && places.shows(meadow, x, dir, me.half);
        if (somewhere(far, meadow, own, isGood)) return true;
        return meadow.room > 0 && countIn(key) > 0 && add(far, outside(meadow), own);
      });
  }
}

/** The ducks: on the pond where one can see them, in a puddle if there is one, or ashore. */
function putDucks(w) {
  const { add, somewhere } = hosts(w);
  const { v, night, pool, shore, places } = w;
  const onPool = ([fx, fy]) => {
    const [x, y] = [Math.round(pool.x + fx * pool.rx), Math.round(pool.y + fy * pool.ry)];
    const isAlone = w.ducks.every((duck) => Math.abs(duck.x - x) > 16);
    return isAlone && places.swims(x, y, 5) && places.hidden(x, y, 5, 13) < 0.3 ? { x, y } : null;
  };
  w.ducks = [];
  for (let i = 0; i < (v.wide ? 2 : 1); i++) {
    const at = pool && ON_POND.map(onPool).find(Boolean);
    const wet = !!at && !v.white;
    const more = { coat: i, wet, swims: wet, habit: night ? nightOf(w) : habitOf(wet ? "duck" : "duckOnFoot", w) };
    const { x, y } = shore || {};
    const duck = at
      ? add("duck", { ...at, dir: i ? -1 : 1 }, more)
      : shore && somewhere("duck", { x0: x - 24, x1: x + 24, y0: y - 4, y1: y }, { ...more, turf: shore });
    if (duck) w.ducks.push(duck);
  }
}

/** The hens: in the coop at night, somewhere dry when it rains. */
function putHens(w) {
  const { add, somewhere, upOn, inBarn } = hosts(w);
  const { v, night, k } = w;
  const { wide } = v;
  const out = OUT[v.season.key];
  const chicksOf = (mother, habit) => {
    if (!mother || !out.chicks) return;
    w.mother = mother;
    for (let i = 0; i < Math.min(out.chicks, wide ? 3 : 2); i++) {
      const [x, y] = night ? [mother.x + [8, -8, 12][i], mother.y + 1] : w.behind(mother, i);
      const chick = add("chick", { x, y, dir: mother.dir }, { coat: i === 1 ? 1 : 0, habit: habit(i), tiny: true });
      if (night) w.mount(chick, { on: "nest", x, to: x, at: () => y });
    }
  };
  if (night) {
    w.rooster = inBarn("rooster", 0, { dir: -1, habit: nightOf(w, "blink") });
    const hen = inBarn("hen", 2, { habit: nightOf(w) });
    if (wide) inBarn("hen", 1, { dir: -1, coat: 1, habit: nightOf(w) });
    chicksOf(hen, () => nightOf(w, "blink"));
    return;
  }
  if (v.season.air === "rain") {
    // (on a phone the tractor stands in front of the barn door)
    const habitat = { habit: habitOf("rooster", w) };
    w.rooster = wide ? inBarn("rooster", 0, { dir: -1, ...habitat }) : upOn("rooster", ["barn", "roof"], 0.12, habitat);
    const habit = habitOf("henInRain", w);
    w.hens = shelters(w).slice(0, out.hens).map((at, i) => add("hen", at, { coat: i, habit, sheltered: true })); // prettier-ignore
  } else {
    /** Near one of the places they like. */
    const near = ({ x, y }, wide) => ({ x0: x - 26 * k * wide, x1: x + 26 * k * wide, y0: y - 9 * k, y1: y + 4 * k });
    const patches = [
      ...[1, 1.7, 2.6].map((wide) => near(w.haunt, wide)),
      ...w.haunts.slice(1).map((h) => near(h, 1.4)),
    ];
    for (let i = 0; i < (wide ? out.hens : Math.min(2, out.hens)); i++) {
      // (nobody would see the white one in the snow)
      const more = { coat: v.white ? i + 1 : i, habit: habitOf("hen", w) };
      let hen = null;
      for (const patch of patches) hen ||= somewhere("hen", patch, more);
      if (hen) w.hens.push(hen);
    }
    // close to the chimney: further to the right it would stand in front of a long question (and on a phone the hay
    // wagon hides the ridge of the house)
    w.rooster = upOn("rooster", [...out.rooster, "barn"], 0.12, { habit: habitOf("rooster", w) });
  }
  const [mother] = w.hens;
  chicksOf(mother, (i) => chickHabit(w, i));
}

/** The cat, wherever it likes to be at this time of the year (and of the day), and where one can see it. */
function putCat(w) {
  const { cat, byNight = ["roof"] } = OUT[w.v.season.key];
  w.cat = hosts(w).upOn("cat", [...(w.night ? byNight : cat), "roof", "barn"], 0.8, { habit: habitOf("cat", w) });
}

/** Send everybody to where they belong. `visit`: see firstVisit() in residentGuests.js. */
export function gather(w, visit) {
  const { v, night, k, mid, left, right } = w;
  const { wide, white, barn } = v;
  const out = OUT[v.season.key];
  const { add, inDoor } = hosts(w);
  putHerd(w);
  putDucks(w);
  if (out.pig && w.mire) {
    w.mud = w.mire;
    w.pig = add("pig", w.mud, { habit: night ? nightOf(w) : habitOf("pig", w) });
  }
  putHens(w);
  if (white && wide && !night) inDoor("cow", { coat: 0, habit: habitOf("cowInside", w) });

  putCat(w);
  // (the black and white one rides on the hay wagon)
  w.dog = add("dog", w.doorstep, { coat: 2, habit: habitOf(night ? "dogAtNight" : "dog", w) });

  /* whoever flies */
  const air = { layer: "air", tiny: true, guest: true };
  if (night) {
    const post = oneOf(w.lookouts());
    w.owl = post && w.mount(add("owl", { x: post.x, y: post.at(post.x) }, { habit: habitOf("owl", w) }), post);
    for (let i = 0; i < (out.bats || 0); i++) add("bat", { x: barn.hoist[0], y: barn.hoist[1] }, { ...air, alpha: 0, habit: batHabit(w) }); // prettier-ignore
  } else {
    for (const [i, coat] of (out.butterflies || []).entries()) {
      const at = { x: i ? right + 9 : left - 9, y: v.yard - 20 * k };
      w.butterflies.push(add("butterfly", at, { ...air, coat, habit: butterflyHabit(w) }));
    }
    for (let i = 0; w.hive && i < (out.bees || 0); i++)
      add("bee", { x: w.hive[0], y: w.hive[1] }, { ...air, alpha: 0, habit: beeHabit(w) });
    for (let i = 0; v.season.air !== "rain" && i < (wide ? 3 : 2); i++) {
      const me = createBody("sparrow", { x: mid, y: 0, night, tiny: true, guest: true, habit: sparrowHabit(w) });
      const edge = w.edgeFor(me);
      if (!edge) break;
      [me.x, me.y, me.dir] = [edge[1], edge[0].at(edge[1]), i % 2 ? 1 : -1];
      w.everybody.push(w.mount(me, edge[0]));
      w.sparrows.push(me);
    }
  }
  letIn(w, visit);
}

/* ---- one picture ---- */

/** Good ways to sit still, one after the other, so that neighbours don't look the same. */
const STILL = {
  hen: [["peck"], ["look"], ["sit"]],
  chick: [["stand"], ["peck"], ["stand"]],
  rooster: [["crow", 2]],
  cow: [["look"]],
  sheep: [["look"]],
  sheepInFleece: [["look"]],
  cowAfar: [["look"], ["graze"]],
  sheepAfar: [["graze"], ["lie"]],
  sheepInWool: [["look"], ["graze"], ["lie"]],
  pig: [["roll"]],
  duck: [["swim"], ["dive"], ["swim", 1]],
  dog: [["lie"]],
  cat: [["lie", 1]],
  owl: [["turn"]],
  sparrow: [["sit"], ["peck"]],
  butterfly: [["sit"]],
};
/** At night they sleep, but for two of them. */
const AWAKE = ["cat", "owl"];

/**
 * There will only be one picture of them: everybody in a good place, and the mole has a look at it as well.
 * @returns {() => void} undo
 */
export function arrange(w) {
  const before = w.everybody.map((me) => [me, { ...me }]);
  const seen = {};
  const { places } = w;
  places.lookAgain(!!w.v.garden?.harvest);
  for (const me of w.everybody) {
    if (me.kind === "bee" || me.kind === "bat" || me.kind === "crow") continue;
    me.alpha = 1;
    // (the crates of the harvest may be in the way)
    const isOnFoot = me.layer === "yard" && !me.perch && !me.wet && !me.guest;
    if (isOnFoot && me.kind === "chick") [me.x, me.y] = w.behind(w.mother, seen.chick + 1 || 0);
    else if (isOnFoot && places.hidden(me.x, me.y, me.half, me.high) > 0.25) {
      const [spot = [me.x, me.y]] = w.clearings(me);
      [me.x, me.y] = spot;
    }
    w.light(me);
    if (me.kind === "mole") {
      poseMole(w, me);
      continue;
    }
    // (whoever has only come by for a story stays as they are)
    if (!STILL[me.kind]) continue;
    if (me.kind === "butterfly") {
      const { x, y } = w.flower(me) || w.sunny(me) || me;
      Object.assign(me, { x, y });
    }
    if (w.night && !AWAKE.includes(me.kind)) {
      [me.pose, me.i] = [me.kind === "rooster" || me.kind === "chick" ? "blink" : "sleep", 0];
      continue;
    }
    const n = (seen[me.kind] = (seen[me.kind] ?? -1) + 1);
    const ways = me.kind === "duck" && !me.wet ? [["stand"], ["sleep"]] : STILL[me.kind];
    [me.pose, me.i = 0] = ways[n % ways.length];
  }
  return () => before.forEach(([me, was]) => Object.assign(me, was));
}

/* ---- how they get there ---- */

const appear = (me, t) => (me.alpha = clamp(t * 2.4, 0, 1));

/** Where somebody comes from who walks: round the tractor, out of the barn, or in from the edge of the picture. */
function entrance(w, me) {
  const { v, left, right, parked, places } = w;
  const { barn, parking } = v;
  const { door } = barn;
  const ways = [
    ...(parked && v.wide ? [[parking.x + 66, parking.y - 9]] : []),
    [door.x + door.w * 0.3, door.y + 1],
    [left - me.half - 2, me.y],
    [right + me.half + 2, me.y],
    [v.path[0][0], v.H + me.high],
  ].map(([x, y]) => [x, y, Math.abs(x - me.x) + Math.abs(y - me.y)]);
  ways.sort((a, b) => a[2] - b[2]);
  // a cow can squeeze through where there is less room than it would like
  for (const half of [me.half, 5])
    for (const [x, y, far] of ways) {
      if (far < 24) continue;
      const from = places.fits(x, y, 2) ? [x, y] : w.ashore(x, y, 3);
      const way = from && w.way({ ...me, half, x: from[0], y: from[1] }, me.x, me.y);
      if (way)
        return [
          [x, y],
          [from, ...way],
        ];
    }
  return null;
}

/** A duck comes down where it is at home. Whoever flies does so in front of the hay wagon, not behind it. */
function* landing(w, me, act) {
  w.leave(me);
  yield { ...act, pose: "flap", rate: 11 };
  me.layer = "yard";
  me.alpha = 1;
  if (w.v.white) yield* slipping(me, w);
  else if (me.wet) w.splash(me.x, me.y, 7);
}
/** Its patch of meadow is on the other side of the hay wagon now, and on foot it would never get there. */
function* flyingOver(w, me, after) {
  yield be("stand", after);
  // (somebody who was there before may be asleep in that very place)
  if (w.taken(me, ...me.home, 1)) me.home = me.bound = w.around(me, ...me.home, 26 * w.k, 5) || me.home;
  const [x, y] = me.home;
  yield* landing(w, me, fly(x, y, flight(me, x, y, 80, 0.9, 2.4), 22 * w.k));
}

/** Comes out after a while, and then goes to where it belongs. */
function* comingOut(w, me, after) {
  const { x, y } = me;
  const { mid, left, right } = w;
  const side = x < mid ? -1 : 1;
  yield be(me.pose, after);
  if (me.kind === "duck") {
    [me.x, me.y] = [side < 0 ? left - 20 : right + 20, y - 110];
    me.away = false;
    yield* landing(w, me, fly(x, y, 1.9, -10, { each: appear }));
    return;
  }
  let arrival;
  if (me.frame) {
    // out of the dark of the barn
    me.x = x + me.half * 2;
    arrival = go([[x, y]], "walk", 1.2);
  } else if (me.layer === "back") {
    const [from, to] = w.places.meadows[me.meadow].ends;
    me.x = x - from < to - x ? from - me.half - 4 : to + me.half + 4;
    arrival = go([[x, y]], "walk", 1.7);
  } else if (me.perch) {
    const [pose, rate] = me.kind === "cat" ? ["leap", 0] : me.kind === "owl" ? ["fly", 7] : ["flap", 11];
    [me.x, me.y] = [x - side * 24, y + 20];
    arrival = fly(x, y, 0.8, 12, { pose, rate });
  } else {
    const from = entrance(w, me);
    if (from) [me.x, me.y] = from[0];
    const isQuick = me.kind === "dog" || me.kind === "hen";
    arrival = go(from ? from[1] : [], isQuick ? "run" : "walk", isQuick ? 0.7 : 2);
    if (me === w.mother) w.trail.length = 0;
  }
  me.away = false;
  yield { ...arrival, each: appear };
  me.alpha = 1;
}

/** A chick is there as soon as its mother is. */
function* following(w, me, n) {
  yield be("stand", 20, 0, { until: () => !w.mother.away && w.mother.alpha === 1 });
  yield be("stand", 0.3 + n * 0.35);
  [me.x, me.y] = [...(w.trail[0] || [w.mother.x, w.mother.y])];
  me.away = false;
  yield be("stand", 0.3, 0, { each: appear });
  me.alpha = 1;
}

/** They aren't there yet, and come out one after the other. */
function letCome(w, late, after) {
  let [turn, small] = [0, 0];
  for (const me of late) {
    me.away = true;
    me.alpha = 0;
    if (me.kind === "chick") cast(me, following(w, me, small++));
    else cast(me, comingOut(w, me, after + turn++ * 0.6), true, [me.x, me.y]);
  }
}

/* ---- the hay wagon ---- */

/**
 * The hay wagon has stopped in the yard, and most of what is behind it can't be seen any more. So one of the herd comes
 * round to this side, the ducks fly over, and whoever was right behind it runs around the tractor.
 */
export function makeWay(w) {
  w.park();
  const { v, places, dog, doorstep, haunt, mother, k } = w;
  dog.home = [doorstep.x, doorstep.y];
  /** Is there nothing to be seen of somebody any more? (On a phone the pasture is in front of the wagon.) */
  const isGone = ({ meadow, x, half }) => !places.meadows[meadow].seen.some(([l, r]) => x + half > l - 3 && x - half < r + 3); // prettier-ignore
  const isHidden = (me) =>
    v.wide && (me.kind === "duck" || (me.layer === "back" && isGone(me)) || (me === w.cat && !w.isInView(me)));
  const there = w.everybody.filter((me) => !isHidden(me));
  // Whoever is shut in there is somewhere else all of a sudden, and nobody sees it. (Chicks are where their mother is.)
  const shutIn = there.filter((me) => {
    const { kind, layer, perch, guest, x, y } = me;
    if (kind === "chick" || layer !== "yard" || perch || guest || !places.isBehindWagon(x, y)) return false;
    const goal = kind === "hen" ? w.around(me, haunt.x, haunt.y, 26 * k, 8 * k) || [haunt.x, haunt.y] : me.home;
    if (w.way(me, ...goal)) return false;
    [me.x, me.y] = me.home = goal;
    return true;
  });
  if (shutIn.includes(mother)) shutIn.push(...there.filter((me) => me.kind === "chick"));
  w.everybody = [...there];
  if (v.wide) {
    putHerd(w);
    putDucks(w);
    if (!there.includes(w.cat)) putCat(w);
  }
  letCome(w, [...shutIn, ...w.everybody.slice(there.length)], 0.4);
}

/** Somebody has climbed up to the others, and the hay wagon is longer now. If it hides the cat, that goes somewhere else. */
export function makeMoreWay(w) {
  const { places, everybody } = w;
  places.lookAgain();
  if (!w.cat || w.cat.away || w.isInView(w.cat)) return;
  w.everybody = everybody.filter((me) => me !== w.cat);
  putCat(w);
  if (w.cat) letCome(w, [w.cat], 0.4);
}

/* ---- another season ---- */

const isNear = (me, [x, y], far = 3) => Math.abs(me.x - x) + Math.abs(me.y - y) < far;

/** The old one goes on living as the new one, if that place is still a good one. */
function stays(w, old, me) {
  // the pig's mud may be somewhere else now, and in the rain the hens want to get to somewhere dry
  const isBound = ["dog", "pig", "hen"].includes(me.kind) && !me.perch;
  let isAstray = false;
  if (me.perch || old.perch) {
    if (me.perch?.on !== old.perch?.on) return false;
    me.x = clamp(old.x, me.perch.x, me.perch.to);
    me.y = me.perch.at(me.x);
  } else if (old.home && isNear(old, old.home) && isNear(old, me.home, 8)) {
    // whoever was at home is at home
  } else if (me.layer === "back") {
    const { meadows, shows } = w.places;
    if (old.meadow !== me.meadow || !shows(meadows[me.meadow], old.x, old.dir, me.half)) return false;
    if (w.taken(me, old.x, me.y, 1, 14)) return false;
    me.x = old.x;
  } else {
    const { x, y } = old;
    const isGood = w.places.holds(me, x, y, me.half - 2) && w.places.hidden(x, y, me.half, me.high) < 0.4;
    if (!isGood || old.act?.to || (isBound && !w.way({ ...me, x, y }, ...me.home))) return false;
    // Every other season the cow and the ducks change places. The ducks fly over, a cow would take too long.
    isAstray = !!me.turf && (w.taken(me, x, y) || !isNear(old, me.home, 50 * w.k));
    if (isAstray && me.kind !== "duck") return false;
    [me.x, me.y] = [x, y];
  }
  for (const key of ["dir", "lift", "up", "spin", "pose", "i"]) me[key] = old[key];
  // for a moment both of them are there, and each goes on for itself
  me.aside = old.aside && { ...old.aside };
  me.soon = old.soon && { ...old.soon };
  if (isAstray) cast(me, flyingOver(w, me, between(1.8, 3)), true, me.home);
  else if (isBound && !isNear(me, me.home))
    cast(
      me,
      (function* () {
        yield be("look", between(1.8, 2.6));
        yield* w.goHome(me, me.kind === "hen" ? "run" : "walk", me.kind === "hen" ? 0.6 : 1.3);
      })(),
    );
  return true;
}

/**
 * Another season has come. Whoever was there before stays; the others come out one after the other.
 * @param {object} w The new valley, with everybody already where they belong.
 * @param {object} before The old one.
 * @param {number} after How long the wind still blows.
 */
export function welcome(w, before, after) {
  w.hush = after + 2;
  for (const me of w.sparrows) cast(me, comingBack(me, w, after + between(1, 7)));
  // (they wait beyond the edge of the picture)
  for (const me of w.butterflies) cast(me, [be("fly", after + between(0, 4))].values(), false);
  const there = before.everybody.filter((me) => !me.away && me.alpha > 0);
  const late = [];
  for (const me of w.everybody) {
    if (me.guest) continue;
    const i = there.findIndex((old) => old.kind === me.kind && old.looks.coat === me.looks.coat);
    if (i >= 0 && stays(w, there[i], me)) there.splice(i, 1);
    else late.push(me);
  }
  letCome(w, late, after);
}
