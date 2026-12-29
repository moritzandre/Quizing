/* ====================================================================
   RESIDENT WORLD — what the animals know about their valley
   --------------------------------------------------------------------
   Framework-free. Where the flock likes to be, where everybody is at home,
   who else is around, whether there is a way, where a flower is open:
   everything the habits, the stories and the cues ask for. It also keeps the
   small things that come out of them: hearts, notes, the Zs over somebody who
   sleeps, a cloud of dust.
   ==================================================================== */

import { TAU, between, clamp, oneOf } from "../scene/pixelTools.js";
import { cast, be, go, isFree, isMoving } from "./residentBody.js";
import { bit } from "./residentArt.js";
import { homesOf } from "./residentHomes.js";

/** This many can be on their way at the same time without anybody losing their line. */
const AT_ONCE = 2;
/** Where a small bird sits down. */
const EDGES = ["fence", "pickets", "roof", "barn", "tree", "sill", "bench", "well", "glasshouse"];
/** Where a butterfly sits down as long as nothing is in bloom. */
const WARM = ["pickets", "sill", "bench", "bale", "deckchair"];

/** How much lamplight there is at a place, 0 … 1. */
const lampAt = (lamps, x, y) => {
  let light = 0;
  for (const l of lamps) {
    const far = Math.hypot((x - l.x) / l.r, (y - l.y) / (l.r * (l.flat || 1)));
    if (far < 1) light = Math.max(light, l.power * (1 - far));
  }
  return light;
};

/**
 * @param {object} v A finished valley.
 * @param {object} places Where in it there is room, see createPlaces() in residentPlaces.js.
 */
export function createWorld(v, places) {
  const { W, k, margin, night, season, wide, parking } = v;
  places.lookAgain(!!v.garden?.harvest);
  const mid = margin + W / 2;
  const [left, right] = [margin, margin + W]; // what of the near layer is on the screen
  const thing = (name) => v.things.find((t) => t.name === name && !t.spot);

  const [hive] = v.things.filter((t) => t.name === "hive").sort((a, b) => b.x - a.x); // the other one is at the edge
  const w = {
    v,
    places,
    night,
    season,
    k,
    mid,
    left,
    right,
    thing,
    t: 0,
    ...homesOf(v, places),
    hive: hive ? [hive.x, hive.y - 5] : null, // the way in
    everybody: [],
    hens: [],
    ducks: [],
    butterflies: [],
    sparrows: [],
    trail: [], // where the hen with the chicks has walked
    stir: 0, // how many are on their way
    hush: 0, // until then nobody sets out
    telling: null, // the story that is being told
  };
  /** The hay wagon has arrived: from now on some things can't be seen any more, and others are somewhere else. */
  w.park = () => {
    places.lookAgain();
    Object.assign(w, homesOf(v, places));
  };

  /* ---- who else is there ---- */

  const isMiddle = (x) => Math.abs((x - margin) / W - 0.5) < 0.2;
  w.neighbours = (me) =>
    w.everybody.filter((o) => o !== me && o.kind === me.kind && Math.abs(o.x - me.x) < 46 && Math.abs(o.y - me.y) < 24);
  w.mayGo = (me) =>
    w.t > w.hush && w.stir < (w.telling ? 1 : AT_ONCE) && (!wide || !isMiddle(me.x) || Math.random() < 0.4);
  w.count = () => {
    w.stir = 0;
    for (const me of w.everybody) if (isMoving(me) && !me.tiny && !me.away) w.stir++;
  };
  /** In which direction somebody has to look to see that place. */
  w.toward = (me, x) => (x < me.x ? -1 : 1);
  /**
   * Would somebody get in the way of others there? When two of them stand one behind the other, one still has to see who
   * the one at the back is: that takes `deep` pixels, or else as many as the one in front is high.
   */
  const taken = (me, x, y, far = 1.5, deep = 0) =>
    w.everybody.some((o) => {
      // (whoever is in the air is only in the way where they are going to come down)
      const isLanding = o.layer === "air" && !!o.bound;
      // (whoever is still to come has a place of their own already, but a guest only if they have said where)
      const isNowhere = o.away && o.guest && !o.bound;
      if (o === me || (o.layer !== me.layer && !isLanding) || o.depth != null || isNowhere) return false;
      const goal = o.bound || o.act?.way?.at(-1);
      const apart = (me.half + o.half) * far;
      const isClose = (ox, oy) => {
        const behind = deep || Math.max(7, (y > oy ? me : o).high * 0.75);
        return ((ox - x) / apart) ** 2 + ((oy - y) / behind) ** 2 < 1;
      };
      // (whoever has a bed of their own will be back there sooner or later)
      const isReserved = (o.kind === "pig" || o.kind === "dog") && isClose(...o.home);
      return isReserved || (!isLanding && isClose(o.x, o.y)) || (!!goal && isClose(...goal));
    });

  /* ---- ways ---- */

  /**
   * The nearest place with room for somebody's feet, for whoever comes from a doorstep or a puddle. `high`: how tall
   * somebody is who wants to be seen there.
   */
  w.ashore = (x, y, half, high) => {
    const isWading = places.swims(x, y, 1);
    /** Whoever has dry feet wants to keep them. */
    const isDry = (dx, dy) => {
      const n = Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)));
      for (let i = 1; i < n; i++) if (places.swims(x + (dx * i) / n, y + (dy * i) / n, 1)) return false;
      return true;
    };
    for (let r = 0; r < 26; r++)
      for (const [dx, dy] of [[0, r], [r, r * 0.4], [-r, r * 0.4], [r * 1.5, 0], [-r * 1.5, 0], [0, -r]]) // prettier-ignore
        if (places.fits(x + dx, y + dy, half) && (isWading || isDry(dx, dy))) {
          const isSeen = !high || places.hidden(x + dx, y + dy, half + 1, high) < 0.5;
          if (isSeen) return [Math.round(x + dx), Math.round(y + dy)];
        }
    return null;
  };
  /** The way for somebody to a place, or null. It may begin and end where there is no ground, such as on a doorstep. */
  w.way = (me, x, y) => {
    const half = Math.max(2, me.half - 2);
    const from = places.fits(me.x, me.y, half) ? [me.x, me.y] : w.ashore(me.x, me.y, half);
    const to = places.fits(x, y, half) ? [x, y] : w.ashore(x, y, half);
    if (!from || !to) return null;
    const way = places.way(...from, ...to, half);
    if (!way) return null;
    if (from[0] !== me.x || from[1] !== me.y) way.unshift(from);
    if (to[0] !== x || to[1] !== y) way.push([x, y]);
    return way;
  };
  /** Back to where one belongs. */
  w.goHome = function* (me, gait = "walk", pace = 1) {
    const [x, y] = me.home;
    if (Math.abs(me.x - x) + Math.abs(me.y - y) < 2) return;
    const way = w.way(me, x, y);
    if (way) yield go(way, gait, pace);
  };
  /**
   * Is that a good place to stand around? (Behind a mailbox there isn't much left to be seen of a duck.) `far`: how close
   * to the others, see `taken`.
   */
  const isGood = (me, x, y, far) =>
    x > left + 6 &&
    x < right - 6 &&
    places.fits(x, y, me.half) &&
    places.hidden(x, y, me.half, me.high) < (me.half < 7 ? 0.2 : 0.35) &&
    !taken(me, x, y, far);
  w.isGood = isGood;
  w.taken = taken;
  /** In a meadow there is only room side by side, or it would be a cow with eight legs. */
  w.crowded = (me, x, y) => taken(me, x, y, 1.6, 14);
  /** Can one see who that is? */
  w.isInSight = (me) =>
    me.layer === "back"
      ? places.shows(places.meadows[me.meadow], me.x, me.dir, me.half)
      : me.layer !== "yard" || !!me.perch || places.hidden(me.x, me.y, me.half, me.high) < 0.6;
  /** Has somebody stopped with their face behind the mailbox? Then they had better turn round. */
  w.isFaceless = (me) => {
    if (me.layer !== "yard" || me.depth != null) return false;
    const [at, half] = [Math.round(me.half * 0.6), Math.ceil(me.half * 0.4)];
    const isSeen = (dir) => places.hidden(me.x + dir * at, me.y, half, me.high) < 0.5;
    return !isSeen(me.dir) && isSeen(-me.dir);
  };
  /** A good place somewhere around another one, or null. `ok(x, y)`: what else it has to be like. */
  w.around = (me, x, y, wide, deep, ok) => {
    for (let tries = 0; tries < 24; tries++) {
      const [px, py] = [Math.round(x + between(-wide, wide)), Math.round(y + between(-deep, deep))];
      if (isGood(me, px, py) && (!ok || ok(px, py))) return [px, py];
    }
    return null;
  };
  /** All the places in the yard where somebody could stand right beside the others, the nearest first. */
  const gaps = (me) => {
    const found = [];
    for (let y = v.yard; y < v.H; y += 3)
      for (let x = left + 7; x < right - 6; x += 5) if (isGood(me, x, y, 1)) found.push([x, y]);
    const far = ([x, y]) => Math.hypot(x - me.x, (y - me.y) * 2);
    return found.sort((one, other) => far(one) - far(other));
  };
  /** Good places around somebody where hardly anything hides them, the nearest first. */
  w.clearings = function* (me) {
    // prettier-ignore
    for (const [wide, deep, most] of [[30, 8, 0.12], [46, 10, 0.12], [80, 14, 0.12], [130, 18, 0.12], [130, 18, 0.25]]) {
      const isOpen = (x, y) => places.hidden(x, y, me.half, me.high) < most;
      const spot = w.around(me, me.x, me.y, wide * k, deep * k, isOpen);
      if (spot) yield spot;
    }
    // (when everybody is out, and there are crates as well, nobody can be choosy)
    yield* gaps(me).slice(0, 8);
  };
  /** The way to the nearest of them that somebody can get to, or null. */
  w.wayOut = (me) => {
    for (const spot of w.clearings(me)) {
      const way = w.way(me, ...spot);
      if (way) return way;
    }
    return null;
  };

  /**
   * After a lot of running about, two of them may have stopped in the same place, or a crate has come down in front of
   * somebody. Hens and ducks don't mind moving over.
   * @returns {?Array<[number, number]>} the way to a better place, if somebody needs one
   */
  w.moveOver = (me) => {
    const isMovable = (me.kind === "hen" || me.kind === "duck") && me.layer === "yard" && !me.perch;
    if (!isMovable || me.wet || me.sheltered) return null;
    const isFine = !taken(me, me.x, me.y, 0.8, 6) && places.hidden(me.x, me.y, me.half, me.high) < 0.4;
    return isFine ? null : w.wayOut(me);
  };
  /** A few steps, just like that. */
  w.stroll = (me, least, most) => {
    for (let tries = 0; tries < 12; tries++) {
      const far = between(least, most) * oneOf([1, -1]);
      if (me.layer === "back") {
        const meadow = places.meadows[me.meadow];
        const x = Math.round(me.x + far);
        const y = Math.round(clamp(me.y + between(-3, 3), meadow.y0, meadow.y1));
        if (!places.shows(meadow, x, Math.sign(far), me.half) || w.crowded(me, x, y)) continue;
        return [[x, y]];
      }
      // hens stay where the flock is, and whoever has a patch of their own stays there
      const patch = me.kind === "hen" ? w.haunt : me.turf;
      const x = Math.round(patch ? patch.x + between(-26, 26) * k : me.x + far);
      const y = Math.round(patch ? patch.y + between(-9, 4) * k : me.y + between(-6, 6));
      if (Math.abs(x - me.x) < 5 || !isGood(me, x, y)) continue;
      const way = w.way(me, x, y);
      if (way && way.length < 4) return way;
    }
    return null;
  };
  /** Has somebody got so little room there that it would always be the same picture? */
  w.isTight = (me) => me.layer === "back" && places.meadows[me.meadow].room < 4;
  /** The next one comes, as soon as there is room. */
  const takingOver = function* (me) {
    for (let tries = 0; tries < 9; tries++) {
      yield be("stand", between(0.6, 1.8));
      const way = w.errand(me);
      if (!way) continue;
      yield go(way, "walk", 1.3);
      return;
    }
  };
  /**
   * Then they take a walk: to the other side of the trunk, or to where nobody sees them. In that case somebody else is
   * there, or comes. @returns {?Array<[number, number]>} the way
   */
  w.errand = (me) => {
    const meadow = places.meadows[me.meadow];
    const { ends, y0, y1 } = meadow;
    const others = w.everybody.filter((o) => o !== me && o.meadow === me.meadow && !o.away);
    const goalOf = (o) => o.act?.way?.at(-1)[0] ?? o.x;
    const [near, out] = [[], []];
    for (let tries = 0; tries < 16; tries++) {
      const [x, y] = [between(ends[0], ends[1]), between(y0, y1)].map(Math.round);
      const isShown = Math.abs(x - me.x) > 9 && places.shows(meadow, x, w.toward(me, x), me.half);
      if (isShown && !w.crowded(me, x, y)) near.push([x, y]);
    }
    const isManned = others.some((o) => places.shows(meadow, goalOf(o), o.dir, o.half));
    const next = others.find((o) => isFree(o) && !w.isInSight(o));
    if (w.isInSight(me) && (isManned || next))
      for (const x of [ends[0] - me.half - 5, ends[1] + me.half + 5])
        if (!others.some((o) => Math.abs(goalOf(o) - x) < 20)) out.push([x, Math.round(me.y)]);
    if (out.length && (!near.length || Math.random() < 0.6)) {
      if (!isManned) cast(next, takingOver(next), false);
      return [oneOf(out)];
    }
    return near.length ? [oneOf(near)] : null;
  };
  /** The same on a ridge or a rail. */
  w.along = (me, least, most) => {
    const { x, to, at } = me.perch;
    for (let tries = 0; tries < 8; tries++) {
      const goal = Math.round(me.x + between(least, most) * oneOf([1, -1]));
      if (goal < x + 4 || goal > to - 4) continue;
      if (w.everybody.some((o) => o !== me && o.perch === me.perch && Math.abs(o.x - goal) < 24)) continue;
      return [[goal, at(goal)]];
    }
    return null;
  };
  /** On the water, or on the ice. */
  w.paddle = (me) => {
    const { x, y, rx, ry } = w.pool;
    for (let tries = 0; tries < 12; tries++) {
      const goal = [Math.round(x + between(-0.9, 0.9) * rx), Math.round(y + between(-0.3, 0.95) * ry)];
      if (Math.abs(goal[0] - me.x) < 8 || taken(me, ...goal, 2.2, 20)) continue;
      if (places.hidden(...goal, me.half, me.high) > 0.4) continue;
      let wet = true;
      for (let i = 1; i <= 8 && wet; i++)
        wet = places.swims(me.x + ((goal[0] - me.x) * i) / 8, me.y + ((goal[1] - me.y) * i) / 8, 6);
      if (wet) return [goal];
    }
    return null;
  };
  /** Where one gets out of the pond, `f` of the way from its middle to its end: the last bit of water, the first of meadow. */
  w.bank = (f) => {
    if (!w.pool) return null;
    const { pool } = w;
    const x = Math.round(pool.x + f * pool.rx);
    let y = Math.round(pool.y + pool.ry + 6);
    while (y > pool.y && !places.swims(x, y, 4)) y--;
    if (y <= pool.y) return null;
    const shore = w.ashore(x, y + 3, 4);
    const isSeen = shore && Math.abs(shore[0] - x) < 18 && places.hidden(...shore, 5, 10) < 0.4;
    return isSeen ? { wade: [x, y], shore } : null;
  };
  /** Things worth having a look at (or a sniff), and where to stand for that: `[{x, y, dir}]`. */
  w.sights = (me) => {
    const beside = (x, y, wide) =>
      [1, -1].map((dir) => ({ x: Math.round(x - dir * (wide * 0.5 + me.half + 2)), y, dir }));
    const list = v.things
      .filter((t) => !t.spot && !t.front && t.y > v.yard)
      .flatMap((t) => beside(t.x, t.y + 1, t.wide));
    // (there is nothing as interesting as a wheel)
    if (w.parked) list.push(...beside(parking.x - 6, parking.y + 3, 4));
    return list.filter(({ x, y }) => isGood(me, x, y));
  };

  /* ---- up on something ---- */

  /** Can one see somebody up there, also when the hay wagon is in the yard? */
  w.isShown = (perch, x) => !places.isBehindWagon(x, perch.at(x), perch.under?.y);
  /** The same for somebody who sits there already. */
  w.isInView = ({ perch, x }) => !perch || w.isShown(perch, x);
  /** From up there an owl has everything in view. */
  w.lookouts = () =>
    places.perches.filter((p) => (p.on === "tree" || p.on === "barn") && p.x < right - 8 && w.isShown(p, p.x));
  /** Sit down on an edge. @returns {object} whoever does so */
  w.mount = (me, perch) => {
    me.perch = me.seat = perch;
    // whoever sits on a thing is right in front of it, on a roof behind everything that stands in the yard
    me.depth = perch.under ? perch.under.y + 0.5 : -1;
    // (the scarecrow stands in front of all of them)
    me.layer = perch.on === "arm" || perch.on === "hat" ? "air" : "yard";
    return me;
  };
  /** Leave it again, by air. */
  w.leave = (me) => {
    me.perch = me.depth = null;
    me.layer = "air";
  };
  /** Another edge with room for a small bird: `[perch, x]`, or null. */
  w.edgeFor = (me) => {
    for (let tries = 0; tries < 16; tries++) {
      const p = oneOf(places.perches);
      if (p === me.perch || !EDGES.includes(p.on)) continue;
      const x = Math.round(between(p.x, p.to));
      if (x < left + 5 || x > right - 5 || (wide && isMiddle(x) && Math.random() < 0.7)) continue;
      if (!w.isShown(p, x)) continue;
      if (!w.everybody.some((o) => o !== me && o.perch === p && Math.abs(o.x - x) < 14)) return [p, x];
    }
    return null;
  };

  /* ---- following each other ---- */

  /** Remember where the hen has been, for the chicks. */
  w.track = (hen) => {
    const last = w.trail.at(-1);
    if (last && Math.hypot(last[0] - hen.x, last[1] - hen.y) < 1) return;
    w.trail.push([hen.x, hen.y]);
    if (w.trail.length > 160) w.trail.shift();
  };
  /** The place of the n-th chick beside a hen who hasn't gone anywhere yet. */
  w.behind = (hen, n) => {
    const at = [Math.round(hen.x - (9 + n * 6) * hen.dir), hen.y];
    // (if she stands under the hay wagon, they do so as well)
    return (places.fits(hen.x, hen.y, 1) && w.ashore(...at, 1, 7)) || at;
  };
  /** The place of the n-th chick on that trail: which step of the hen it is, or -1 if she hasn't gone far enough yet. */
  w.stepOf = (n) => {
    const { trail } = w;
    const isSeen = (i) => places.hidden(...trail[i], 3, 7) < 0.5;
    // not too close, unless nobody would see it there
    const [far, near] = [trail.length - 9 - n * 7, trail.length - 3 - n * 4];
    return far < 0 ? -1 : !isSeen(far) && isSeen(near) ? near : far;
  };
  /** The way of a chick to such a place, around everything the hen has gone around. */
  w.trailTo = (me, last) => {
    const { trail } = w;
    if (last < 0) return w.way(me, ...me.home) || [me.home];
    let from = 0;
    let least = Infinity;
    for (let i = 0; i <= last; i++) {
      const far = Math.hypot(trail[i][0] - me.x, (trail[i][1] - me.y) * 2);
      if (far <= least) [from, least] = [i, far];
    }
    // (whoever has been left behind has to get to the trail first)
    const way = (least > 12 && w.way(me, ...trail[from])) || [];
    for (let i = from + 4; i < last; i += 4) way.push(trail[i]);
    way.push(trail[last]);
    return way;
  };
  /** Where one sheep goes, the others want to be as well. */
  w.follow = (first) => {
    for (const me of w.neighbours(first).slice(0, 2)) {
      if (!isFree(me) || Math.random() < 0.4) continue;
      const side = Math.sign(me.x - first.x) || 1;
      const x = Math.round(first.x + side * between(18, 26));
      const isFine = first.layer === "back" && places.shows(places.meadows[me.meadow], x, w.toward(me, x), me.half);
      if (!isFine || w.crowded(me, x, me.y)) continue;
      cast(
        me,
        (function* () {
          yield be("look", between(0.5, 1.4));
          yield go([[x, me.y]], "walk");
        })(),
        false,
      );
    }
  };

  /* ---- flowers ---- */

  // nobody flutters around in front of the question, and everybody stays on their side of the picture
  const isAside = (x) => x > left + 4 && x < right - 4 && Math.abs(x - mid) > W * (wide ? 0.16 : 0.1);
  const isOver = (me, { x, y }) => isAside(x) && x < mid === me.x < mid && Math.abs(x - me.x) + Math.abs(y - me.y) > 14;
  /** A plant that is big enough to sit on: `stands()` until it grows, or is picked. */
  const bloom = (p) => {
    const { stage } = p;
    return { x: p.x, y: p.y - p.stages[stage][0].height + 3, stands: () => p.stage === stage };
  };
  /** What is in bloom on the side where somebody is: `{x, y, stands()}`, or null. */
  w.flower = (me) => {
    const open = (v.feast || v).front.filter((p) => p.crop && p.stage > 1).map(bloom);
    const mine = open.filter((p) => isOver(me, p));
    return mine.length ? oneOf(mine) : null;
  };
  /** Somewhere in the sun, if nothing is in bloom yet. */
  w.sunny = (me) => {
    const list = places.perches.filter((p) => WARM.includes(p.on));
    const spots = list.map((p) => [p, Math.round(between(p.x, p.to))]).filter(([p, x]) => w.isShown(p, x));
    const mine = spots.map(([p, x]) => ({ x, y: p.at(x), stands: () => true })).filter((p) => isOver(me, p));
    return mine.length ? oneOf(mine) : null;
  };

  /* ---- lamplight ---- */

  w.light = (me) => {
    if (!night) return;
    // (there is one more lamp while the harvest is being brought in)
    const { lamps } = (places.isHarvest && v.crateLantern) || v;
    me.glow = Math.min(0.82, lampAt(lamps, me.x, me.y - me.high / 2) * 0.95);
  };

  /* ---- later ---- */

  let due = [];
  /** Do something in so many seconds. */
  w.later = (secs, what) => due.push({ at: w.t + secs, what });
  w.stepLater = () => {
    if (!due.some((d) => d.at <= w.t)) return;
    const now = due.filter((d) => d.at <= w.t);
    due = due.filter((d) => d.at > w.t);
    for (const { what } of now) what();
  };

  /* ---- small things in the air ---- */

  const marks = Array.from({ length: 56 }, () => ({ life: 0 }));
  let next = 0;
  /**
   * @param {string} name One of BITS in residentArt.js.
   * @param {number} x
   * @param {number} y
   * @param {object} how `i` which picture; `vx`, `vy` pixels per second; `fall` how much faster downwards every second;
   *   `sway` how far to the sides; `life` seconds; `delay`; `grow`: its pictures one after the other
   */
  w.mark = (name, x, y, how = {}) => {
    const m = marks[next++ % marks.length];
    m.name = name;
    m.x = x;
    m.y = y;
    m.i = how.i || 0;
    m.vx = how.vx || 0;
    m.vy = how.vy || 0;
    m.fall = how.fall || 0;
    m.sway = how.sway || 0;
    m.grow = how.grow || 0;
    m.phase = Math.random() * TAU;
    m.life = m.full = how.life || 1.6;
    m.delay = how.delay || 0;
  };
  w.stepMarks = (dt) => {
    for (const m of marks) {
      if (m.life <= 0) continue;
      if (m.delay > 0) {
        m.delay -= dt;
        continue;
      }
      m.life -= dt;
      m.vy += m.fall * dt;
      m.x += m.vx * dt;
      m.y += m.vy * dt;
    }
  };
  w.drawMarks = (ctx, ox, oy, snap) => {
    for (const m of marks) {
      if (m.life <= 0 || m.delay > 0) continue;
      const age = m.full - m.life;
      const picture = bit(m.name, m.grow ? Math.min(m.grow, Math.floor((age / m.full) * (m.grow + 1))) : m.i, night);
      const x = m.x + (m.sway ? Math.sin(age * 4 + m.phase) * m.sway : 0);
      if (m.life < 0.35) ctx.globalAlpha = m.life / 0.35;
      ctx.drawImage(picture, snap(x) + ox - Math.floor(picture.width / 2), snap(m.y) + oy - picture.height);
      ctx.globalAlpha = 1;
    }
  };

  w.notes = (x, y, dir, n = 2) => {
    for (let i = 0; i < n; i++)
      w.mark("note", x + dir * i * 7, y - i * 2, { i: i % 2, vx: dir * 7, vy: -9, sway: 1, life: 1.7, delay: i * 0.4 });
  };
  w.heart = (me, delay = 0) =>
    w.mark("heart", me.x + between(-3, 3), me.y - me.high - 1, {
      i: me.high > 13 ? 0 : 1,
      vy: -11,
      sway: 1.5,
      life: between(1.2, 1.7),
      delay,
    });
  let snored = -9;
  /** One of them at a time: a whole valley that snores in chorus is no quiet night. */
  w.snore = (me) => {
    if (w.t < snored + 2.6) return;
    snored = w.t;
    for (const i of [0, 1])
      w.mark("zzz", me.x + me.dir * (me.half + 2 + i * 6), me.y - me.high * 0.6 - 1 - i * 7, {
        i,
        vx: me.dir * 1.2,
        vy: -3.4,
        life: 2.1,
        delay: i * 0.6,
      });
  };
  /** In the cold one can see that they breathe. */
  w.breathe = (me) =>
    w.mark("breath", me.x + me.dir * (me.half + 5), me.y - me.high * 0.55, {
      grow: 2,
      vx: me.dir * 5,
      vy: -4,
      life: 1.1,
    });
  w.puff = (x, y, n = 2) => {
    for (let i = 0; i < n; i++)
      w.mark("puff", x + between(-5, 5), y + 1, { grow: 2, vx: between(-9, 9), vy: -5, life: between(0.35, 0.6) });
  };
  w.feathers = (me, n = 3) => {
    for (let i = 0; i < n; i++)
      w.mark("down", me.x + between(-5, 5), me.y - between(8, 14), {
        i: i % 2,
        vx: between(-12, 12),
        vy: between(-22, -10),
        fall: 22,
        sway: 2.5,
        life: between(1.2, 2),
      });
  };
  /** What sprays: water, earth. */
  w.spray = (name, x, y, n = 4) => {
    for (let i = 0; i < n; i++)
      w.mark(name, x + between(-4, 4), y, {
        i: name === "crumb" ? i % 2 : 0,
        vx: between(-16, 16),
        vy: between(-46, -26),
        fall: 150,
        life: 0.6,
      });
  };
  w.splash = (x, y, n = 4) => w.spray("drop", x, y - 5, n);

  return w;
}
