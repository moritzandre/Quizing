/* ====================================================================
   RIDE CREW — everybody who waits at the station for the hay ride
   --------------------------------------------------------------------
   Framework-free. People look at them for minutes while they set everything
   up, so something is always going on: whoever joins comes running and says
   hello, whoever leaves waves goodbye. They stamp their feet in the cold,
   look out for the others, stretch, dance and clap hands with each other,
   and every now and then all of them do something together.

   What somebody does follows from a clock that always runs and from dice
   that always fall the same way. When the countdown begins, one after the
   other runs to the edge of the platform and jumps; where they are then
   depends on nothing but the seconds. From the jump on it is the wagon that
   draws them (wagonRig.js).

   Lengths are art pixels, times are seconds.
   ==================================================================== */

import { dice } from "../scene/journey.js";
import { TAU, clamp, smooth } from "../scene/pixelTools.js";
import { LAST_LEAP, leapAt, oneArm } from "./rideMoves.js";
import { FOOT, drawArms, drawLegs, elbowRoom } from "./riderArt.js";
import { surprise } from "./wagonPose.js";

/**
 * @typedef {object} Pose What somebody is doing. Whatever is left out is as if they just stood there.
 * @property {number} [x] How far they have moved aside, …
 * @property {number} [y] … and down (negative = up in the air).
 * @property {[number, number]} [nod] The same for their head alone.
 * @property {string} [legs] See LEGS in riderArt.js.
 * @property {boolean} [flip] They run to the left.
 * @property {Array<number|string>} [arms] See drawArms there.
 * @property {number} [hat] How high above their head their hat is.
 */

/** 0 … 1 … 0 within `long` seconds. */
const arc = (s, long = 1, from = 0) => (s > from && s < from + long ? Math.sin(((s - from) / long) * Math.PI) : 0);
/** Up, and shortly before the end down again. */
const hold = (s, long, a = 0.15, b = 0.2) => smooth(0, a, s) * (1 - smooth(long - b, long, s));
const bothArms = (arm) => [arm, arm];
/** One way, then the other way, so many times per second. */
const beat = (s, hz) => Math.floor(s * hz * 2) % 2 === 0;

/* ---- what everybody does by themselves ---- */

const waves = (s, long, side) => ({
  y: -2 * arc(s, 0.26),
  arms: oneArm(side, hold(s, long) * (0.86 + 0.14 * Math.sin(s * 17))),
});

/** Two hops for joy. */
const cheers = (s) => {
  const y = s > 0 && s < 1 ? -7 * Math.abs(Math.sin(s * TAU)) : 0;
  return { y, legs: y < -2 ? "tuck" : "stand", arms: bothArms(0.92 * hold(s, 1.5, 0.1, 0.3)) };
};

/** To one side and to the other one, with a hand above their eyes. */
const looksOut = (s, long, side) => ({
  y: -1.4,
  nod: [side * 1.4 * Math.sin((s / long) * TAU), 0],
  legs: "tiptoe",
  arms: oneArm(side, "shade"),
});

/** [how long it takes, what it is]; `side` = 1 or -1, as they like it. */
const HABITS = [
  [1.7, waves],
  [2.4, looksOut],
  [1.5, cheers],
  // hands on hips, and one foot taps
  [
    2.8,
    (s, long, side) => ({
      legs: s > 0.5 && s < 2.4 && beat(s, 1.7) ? (side > 0 ? "right" : "left") : "stand",
      arms: bothArms("hip"),
    }),
  ],
  // it is cold: they stamp their feet, …
  [2, (s) => ({ y: -Math.abs(Math.sin(s * 11)), legs: beat(s, 1.75) ? "left" : "right", arms: ["hug", "rub"] })],
  // … and shiver
  [1.7, (s) => ({ x: Math.sin(s * 70) * 1.3, y: 0.6, nod: [0, 0.8], arms: bothArms("hug") })],
  // it has been a short night
  [
    2.3,
    (s, long) => {
      const up = hold(s, long, 0.8, 0.5);
      return { y: up > 0.75 ? -1.4 : 0, nod: [0, -0.8 * up], legs: up > 0.75 ? "tiptoe" : "stand", arms: bothArms(up) };
    },
  ],
  [1.5, (s) => ({ y: -0.6 * Math.abs(Math.sin(s * 15)), arms: bothArms(beat(s, 2.5) ? "clap" : "open") })],
  // good morning!
  [
    1.7,
    (s, long, side) => {
      const up = hold(s, long, 0.25, 0.3);
      return { nod: [0, up], arms: oneArm(side, "hat"), hat: 4.5 * up };
    },
  ],
  // a little dance
  [
    3.2,
    (s) => {
      const left = beat(s, 1.25);
      return {
        x: 2.2 * Math.sin(s * 1.25 * TAU),
        y: -1.4 * Math.abs(Math.sin(s * 1.25 * TAU)),
        legs: left ? "left" : "right",
        arms: left ? [0.6, 0.2] : [0.2, 0.6],
      };
    },
  ],
  // morning exercises: jumping jacks, and knee bends
  [
    2.4,
    (s) => {
      const open = Math.abs(Math.sin(s * 1.25 * Math.PI));
      return {
        y: -3.4 * Math.abs(Math.sin(s * 1.25 * TAU)),
        legs: open > 0.55 ? "kick1" : "stand",
        arms: bothArms(open),
      };
    },
  ],
  [
    2.4,
    (s) => {
      const down = Math.sin((s / 1.2) * Math.PI) ** 2;
      return { y: down > 0.5 ? 2.5 : 0, legs: down > 0.5 ? "squat" : "stand", arms: bothArms(0.36 * down) };
    },
  ],
  // yes, yes
  [1.3, (s) => ({ nod: [0, 1.1 * Math.abs(Math.sin(s * 7.5))] })],
];

/** How much of their time they just stand there: the more of them there are, the calmer everybody is. */
const restOf = (many) => clamp(0.16 + many * 0.036, 0, 0.58);

/** Then they look about: ahead, to one side, to the other one. */
function looksAbout({ seed, own }, clock) {
  const to = dice(Math.floor(clock / (1.4 + own) + own), seed + 0.3);
  return { nod: [to < 0.3 ? -1.3 : to > 0.7 ? 1.3 : 0, 0] };
}

/** What somebody does when nothing special is going on: from when, until when, and `act` = what (null = nothing). */
function habitOf({ seed }, clock, rest) {
  const every = 2.9 + dice(seed, 3) * 1.1;
  const phase = dice(seed, 4);
  const slot = Math.floor(clock / every + phase);
  const from = (slot - phase) * every;
  if (dice(slot, seed) < rest) return { from, to: from + every, act: null };
  const [long, act] = HABITS[Math.floor(dice(slot, seed + 0.5) * HABITS.length)];
  const side = dice(slot, seed + 0.7) < 0.5 ? -1 : 1;
  return { from, to: from + long, act: (s) => act(s, long, side) };
}

/* ---- what two of them do ---- */

/** [how long, what]; `side` = where the other one stands, `first` = this one has begun. */
const COUPLES = [
  // give me five!
  [
    1.9,
    (s, side) => {
      const slap = arc(s, 0.34, 0.5);
      return {
        x: side * 2.4 * slap,
        y: -4 * slap,
        legs: slap > 0.4 ? "tuck" : "stand",
        arms: s < 0.95 ? oneArm(side, 0.58 * hold(s, 0.95, 0.35, 0.12)) : bothArms(0.85 * hold(s - 0.95, 0.9)),
      };
    },
  ],
  // somebody has something to tell, and then both of them laugh
  [
    3,
    (s, side, first) => {
      const talks = first ? hold(s, 1.7) : 0;
      return {
        x: side * 1.4 * hold(s, 3),
        y: s > 1.9 ? -1.3 * hold(s - 1.9, 1.1) * Math.abs(Math.sin(s * 16)) : 0,
        nod: [side * 0.8, first ? 0 : 0.9 * Math.abs(Math.sin(s * 5))],
        arms: oneArm(side, (0.3 + 0.18 * Math.sin(s * 8)) * talks, 0.24 * talks),
      };
    },
  ],
  // a little push, and one back
  [
    2,
    (s, side, first) => {
      const [mine, theirs] = first ? [0.25, 1.05] : [1.05, 0.25];
      const hit = arc(s, 0.4, theirs + 0.1);
      return { x: side * (3 * arc(s, 0.3, mine) - 3.6 * hit), y: -2.4 * hit, arms: oneArm(side, 0, 0.5 * hit) };
    },
  ],
];

const COUPLE_EVERY = 6.4;

/** What the couple of this moment does. @param {Array} couples Everybody who stands next to somebody. */
function coupleOf(slot, couples) {
  if (!couples.length || dice(slot, 81) < 0.3) return null;
  const from = slot * COUPLE_EVERY + 0.6 + dice(slot, 82) * 2;
  const [long, act] = COUPLES[Math.floor(dice(slot, 83) * COUPLES.length)];
  return { from, to: from + long, act, who: couples[Math.floor(dice(slot, 84) * couples.length)] };
}

/* ---- what all of them do ---- */

/** [how long, what]; `along` = 0 … 1 from left to right, `own` = a number of their own. */
const TOGETHER = [
  // a wave runs along the platform, there and back
  [
    3.6,
    (s, along) => {
      const up = arc(s, 0.6, 0.1 + along * 1.2) + arc(s, 0.6, 1.8 + (1 - along) * 1.2);
      return { y: -4.5 * up, legs: up > 0.5 ? "tuck" : "stand", arms: bothArms(0.96 * up) };
    },
  ],
  // left, right, clap, hey!
  [
    5.1,
    (s) => {
      const n = Math.floor(s / 0.42) % 4;
      const q = (s / 0.42) % 1;
      if (n === 3) return { y: -3 * arc(q), arms: bothArms(0.8) };
      if (n === 2) return { arms: bothArms(q < 0.6 ? "clap" : "open") };
      return { y: -0.8 * arc(q), legs: q > 0.55 ? "stand" : n ? "right" : "left", arms: bothArms(0.12) };
    },
  ],
  // is that somebody else coming?
  [2.8, (s, along, own) => (s < own * 0.5 ? {} : looksOut(s - own * 0.5, 4.4, 1))],
  // to a song that only they can hear
  [
    4.6,
    (s) => {
      const much = hold(s, 4.6, 0.3, 0.3);
      const sway = Math.sin((s / 1.15) * TAU);
      return { x: 2 * sway * much, arms: [(0.74 + 0.2 * sway) * much, (0.74 - 0.2 * sway) * much] };
    },
  ],
];

const TOGETHER_EVERY = 19;

/** What all of them do next, or have done last: each of these things once, before anything comes again. */
function togetherAt(clock) {
  const slot = Math.floor(clock / TOGETHER_EVERY);
  const from = slot * TOGETHER_EVERY + 4 + dice(slot, 71) * 8;
  const first = Math.floor(dice(Math.floor(slot / TOGETHER.length), 72) * TOGETHER.length);
  const [long, act] = TOGETHER[(slot + first) % TOGETHER.length];
  return { from, to: from + long, act };
}

/* ---- the crowd ---- */

/** On foot: how fast somebody can run, and how long a step is. */
const FAST = 165;
const STEP = 6;
/** So far outside of the picture they come from, and go to. */
const OUTSIDE = 15;
/** Whoever comes together comes one after the other. */
const APART = 0.3;
/** So long before they jump they bend their knees. */
const CROUCH = 0.09;

const runs = (x, way) => {
  const step = ((Math.floor(x / STEP) % 4) + 4) % 4;
  const swing = step % 2 ? 0.1 : 0.32;
  return {
    y: step % 2 ? 0 : -1.6,
    legs: `run${way < 0 ? 3 - step : step}`,
    flip: way < 0,
    arms: step < 2 ? [swing, 0.42 - swing] : [0.42 - swing, swing],
  };
};

/** How they stand there on a still picture: not all alike. */
const STANDS = [
  { arms: [0, 0.96] },
  { arms: ["hat", 0], hat: 3 },
  { arms: ["hip", "hip"] },
  { arms: ["hug", "rub"] },
  { arms: [0, 0] },
];

/** A number that belongs to somebody, the same on all screens. */
const seedOf = (id) => [...String(id)].reduce((sum, c) => (sum * 31 + c.charCodeAt(0)) % 997, 7);

/** An arm gets from where it is to where it is wanted; if a hand has something to do, by way of the hip. */
const follow = (is, wants, f) => {
  if (typeof wants === "string") return typeof is === "string" || is < 0.3 ? wants : is + (0.1 - is) * f;
  const from = typeof is === "string" ? 0.15 : is;
  return from + (wants - from) * f;
};

/** Gets somebody from the pose they are in to another one, in a few frames. */
function strike(p, { x = 0, y = 0, nod = [0, 0], legs = "stand", flip = false, arms = [0, 0], hat = 0 }, dt) {
  const f = 1 - Math.exp(-dt * 28);
  p.dx += (x - p.dx) * f;
  p.dy += (y - p.dy) * f;
  p.nx += (nod[0] - p.nx) * f;
  p.ny += (nod[1] - p.ny) * f;
  p.hat += (hat - p.hat) * f;
  p.left = follow(p.left, arms[0], f);
  p.right = follow(p.right, arms[1], f);
  p.legs = legs;
  p.flip = flip;
}

/**
 * Everybody on the platform.
 * @param {ReturnType<import("../scene/journey.js").createCrew>} crew Their faces are from `riderOf` in riderArt.js.
 */
export function createCrowd(crew) {
  const people = new Map(); // by their id: everybody who belongs to the crew
  let gone = []; // … and those who don't any more, on their way out
  let station = null; // `station` of the country, and `upright` = it is one for a phone
  let running = false; // the countdown is
  let gate = 0; // when the next one may come
  let joy = -9; // when there was something to be happy about
  let couple = { slot: null };

  const placeOf = (p) => station.crewAt(p.i, crew.list.length);
  /** Where somebody comes from and goes to: a phone has a door on either side. */
  const doorOf = (x) => {
    const { x0, x1 } = station.platform;
    return station.upright && x > (x0 + x1) / 2 + 1 ? x1 + OUTSIDE : x0 - OUTSIDE;
  };

  const arrives = ({ id }, clock) => {
    gate = Math.max(gate, clock) + APART;
    const seed = seedOf(id);
    return {
      ...{ seed, own: dice(seed, 5), x: null, y: 0, starts: gate - APART, came: null, leap: null },
      ...{ dx: 0, dy: 0, nx: 0, ny: 0, hat: 0, legs: "stand", flip: false, left: 0, right: 0 },
    };
  };

  /** Who is new, and who has gone. */
  const notice = (clock) => {
    for (const one of crew.list) {
      let p = people.get(one.id);
      if (!p) people.set(one.id, (p = arrives(one, clock)));
      p.i = one.i;
      p.face = one.face;
      if (p.x === null) {
        const { x, y } = placeOf(p);
        Object.assign(p, { x: doorOf(x), y });
      }
    }
    if (people.size === crew.list.length) return;
    for (const [id, p] of people)
      if (!crew.list.some((one) => one.id === id)) {
        people.delete(id);
        if (p.leap === null && p.came !== null) gone.push(Object.assign(p, { bye: clock }));
      }
  };

  /** Everybody who stands next to somebody else in the same row: [the one on the left, the one on the right]. */
  const neighbours = () => {
    const list = [...people.values()].filter((p) => p.came !== null).sort((a, b) => a.x - b.x);
    return list.flatMap((a, k) => {
      const b = list.slice(k + 1).find((other) => Math.abs(other.y - a.y) < 3);
      return b && b.x - a.x < 27 ? [[a, b]] : [];
    });
  };

  /** One step closer to x. @returns {number} how far it is, negative = to the left, 0 = they are there. */
  const walk = (p, x, dt) => {
    const way = x - p.x;
    if (Math.abs(way) < 0.4) {
      p.x = x;
      return 0;
    }
    p.x += Math.sign(way) * Math.min(Math.abs(way), Math.min(FAST, 44 + Math.abs(way) * 2.6) * dt);
    return way;
  };

  /** Hello, and goodbye: somebody close by has just come, or is about to leave. */
  const greets = (p, clock) => {
    const near = (q, since, far) => q !== p && clock - since < 1.4 && Math.abs(q.x - p.x) < far;
    const other = gone.find((q) => near(q, q.bye, 90));
    if (other) return waves(clock - other.bye, 1.4, Math.sign(other.x - p.x));
    for (const q of people.values())
      if (q.came !== null && near(q, q.came, 56)) return waves(clock - q.came, 1.4, Math.sign(q.x - p.x));
    return null;
  };

  /** What somebody on the platform does right now. `going` = what is going on around them. */
  const wish = (p, clock, going) => {
    if (clock - joy < 1.8) return cheers(clock - joy - p.own * 0.25);
    if (clock - p.came < 1.3) return waves(clock - p.came, 1.3, p.own < 0.5 ? -1 : 1);
    const hello = greets(p, clock);
    if (hello) return hello;
    // the tractor hiccups, or the farmer waves
    if (going.what === "hiccup" && going.f < 0.3) return { y: -3 * arc(going.f, 0.3), arms: bothArms(0.34) };
    if (going.what === "wave" && p.i < 2) return waves(going.f * 1.8 - 0.2, 1.6, 1);

    const { all, two } = going;
    if (clock > all.from && clock < all.to) {
      const { x0, x1 } = station.platform;
      return all.act(clock - all.from, (p.x - x0) / (x1 - x0), p.own);
    }
    const mine = two?.who.includes(p) ? two : null;
    if (mine && clock > two.from && clock < two.to) {
      const first = two.who[0] === p;
      return two.act(clock - two.from, first ? 1 : -1, first);
    }
    // something of their own, unless it would be interrupted
    const habit = habitOf(p, clock, restOf(people.size));
    if (!habit.act || clock > habit.to) return looksAbout(p, clock);
    const crossed = [all, mine].some((other) => other && other.from < habit.to && other.to > habit.from);
    return crossed ? looksAbout(p, clock) : habit.act(clock - habit.from);
  };

  /** While the countdown runs they can hardly wait. Then they run to the edge of the platform, and crouch to jump. */
  const rush = (p, t) => {
    const ready = p.leap - CROUCH;
    const long = clamp(Math.abs(p.to - p.at) / 150, 0.01, Math.max(0.05, ready - p.since));
    const f = clamp((t - ready + long) / long, 0, 1);
    p.x = p.at + (p.to - p.at) * f;
    if (f === 1) return { y: 2.5 * arc(t, CROUCH, ready), legs: "squat", arms: bothArms(0.12) };
    if (f > 0) return runs(p.x, p.to - p.at);
    const y = -2.6 * Math.abs(Math.sin(t * 8.5 + p.seed));
    return { y, legs: y < -1.4 ? "tuck" : "stand", arms: bothArms(0.62 + 0.2 * Math.sin(t * 13 + p.seed)) };
  };

  /** From here on somebody only goes by the countdown. @param {number} t Now. @param {number} leap When they jump. */
  const plan = (p, t, leap) => {
    const { x, y } = placeOf(p);
    Object.assign(p, { leap, since: t, at: p.x, to: station.upright ? x : station.platform.x1 - 6, y });
  };

  /** Where the middle of somebody's face is on the screen. */
  const placed = (p, snap) => [snap(p.x + p.dx), snap(p.y - FOOT + p.dy)];

  const drawBody = (ctx, p, snap, night) => {
    const [x, y] = placed(p, snap);
    // the light comes from the left, and in the air their shadow gets smaller
    const wide = Math.round(13 - clamp(-p.dy, 0, 8) * 0.8);
    const left = x - (wide >> 1) + 1;
    ctx.globalAlpha = night ? 0.55 : 0.5;
    ctx.fillStyle = night ? "#0b1a24" : "#43291d";
    ctx.fillRect(left, p.y - 1, wide, 1);
    ctx.fillRect(left + 1, p.y, wide - 2, 1);
    ctx.fillRect(left + 2, p.y + 1, wide - 5, 1);
    ctx.globalAlpha = 1;
    drawLegs(ctx, p.face, x, y, p.legs, night, p.flip);
    drawArms(ctx, p.face, x, y, [p.left, p.right], night);
  };

  const drawFace = (ctx, p, snap, clock, night, reach) => {
    const [x, y] = placed(p, snap);
    const breath = p.legs === "stand" ? Math.sin(clock * 1.9 + p.seed) * 0.4 : 0;
    p.face(ctx, x + 0.5 + snap(p.nx), y + 0.5 + snap(p.ny + breath), clock, snap(p.hat));
    drawArms(ctx, p.face, x, y, [p.left, p.right], night, reach);
  };

  /** One row: everybody's bodies, and then all faces, so nobody's hand lies on a neighbour's face (as on the wagon). */
  const drawRow = (ctx, row, snap, clock, night) => {
    for (const p of row) drawBody(ctx, p, snap, night);
    for (const p of row) drawFace(ctx, p, snap, clock, night, elbowRoom(placeOf(p).gap));
  };

  /** Everybody is where they belong, at once, and in a pose that is worth a picture. */
  const settle = () => {
    notice(0);
    gone = [];
    gate = 0;
    for (const p of people.values()) {
      Object.assign(p, placeOf(p), { came: -99, starts: 0, leap: null });
      strike(p, STANDS[p.i % STANDS.length], 9);
    }
  };

  return {
    settle,

    /**
     * This is where they are.
     * @param {object} place `station` of the country.
     * @param {boolean} upright It is one for a phone.
     */
    at(place, upright) {
      const moved = station !== null;
      station = { ...place, upright };
      if (!moved) return;
      if (!running) return settle();
      for (const p of people.values()) {
        const { x, y } = placeOf(p);
        Object.assign(p, { at: x, to: upright ? x : place.platform.x1 - 6, y });
      }
    },

    /** There is something to be happy about. */
    cheer(clock) {
      if (clock - joy > 2) joy = clock;
    },

    /**
     * Once per frame.
     * @param {number} dt
     * @param {number} clock One that always runs.
     * @param {?number} t Seconds since the countdown began; null = they are waiting.
     */
    step(dt, clock, t) {
      notice(clock);
      if (t !== null && !running) for (const p of people.values()) plan(p, 0, leapAt(p.i, people.size));
      if (t === null && running) settle();
      running = t !== null;

      for (const p of people.values()) {
        if (!running) break;
        // whoever comes now has to hurry, and whoever comes too late for that simply sits there
        if (p.leap === null) plan(p, t, t > LAST_LEAP - 0.3 ? -99 : Math.min(t + 0.95, LAST_LEAP));
        strike(p, rush(p, t), dt);
      }
      if (!running) {
        const slot = Math.floor(clock / COUPLE_EVERY);
        if (couple.slot !== slot) couple = { slot, two: coupleOf(slot, neighbours()) };
        const all = togetherAt(clock);
        const { two } = couple;
        const going = { ...surprise(clock), all, two: two && (two.to < all.from || two.from > all.to) ? two : null };
        for (const p of people.values()) {
          if (clock < p.starts) continue;
          const place = placeOf(p);
          const way = walk(p, place.x, dt);
          p.y = Math.abs(place.y - p.y) < 0.3 ? place.y : p.y + clamp(place.y - p.y, -14 * dt, 14 * dt);
          if (!way) p.came ??= clock;
          strike(p, way ? runs(p.x, way) : wish(p, clock, going), dt);
        }
      }
      gone = gone.filter((p) => {
        const s = clock - p.bye;
        const way = s < 0.6 ? 1 : walk(p, doorOf(p.x), dt);
        strike(p, s < 0.6 ? waves(s + 0.15, 1.2, 1) : runs(p.x, way), dt);
        return way !== 0;
      });
    },

    /**
     * Draw everybody who isn't on the wagon yet.
     * @param {CanvasRenderingContext2D} ctx
     * @param {{t: number, clock: number, night: boolean, snap: (n: number) => number}} view
     */
    draw(ctx, { t, clock, night, snap }) {
      const middle = (station.rows.front + station.rows.back) / 2;
      const here = [...people.values()].filter((p) => p.leap === null || t < p.leap);
      for (const behind of [true, false])
        drawRow(
          ctx,
          here.filter((p) => p.y < middle === behind),
          snap,
          clock,
          night,
        );
      drawRow(ctx, gone, snap, clock, night);
    },

    /** Seconds since passenger i has jumped off the platform (`jumped` in RideState). */
    jumped(i, t) {
      const p = people.get(crew.list[i]?.id);
      if (!p) return 99;
      return p.leap === null ? -1 : t - p.leap;
    },

    /** Where the middle of their face was then (`from` in RideState). */
    from(i) {
      const p = people.get(crew.list[i]?.id);
      return p ? [p.to, p.y - FOOT] : [0, 0];
    },
  };
}
