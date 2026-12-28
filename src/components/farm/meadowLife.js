/* ====================================================================
   MEADOW LIFE — what goes on in the little meadow while somebody waits
   --------------------------------------------------------------------
   Framework-free; part of the toy (meadowEngine.js). The hen goes for walks
   and lays an egg now and then. Tap it, and a chick hatches and follows her
   from then on, and so does the next one, until there are five of them, and
   one of the five is no chick at all. Whoever waits for longer finds out
   that sheep blush when they are patted, what becomes of a pig after three
   apples, and who lives in the pond.
   ==================================================================== */

import { TAU, between, clamp, smooth } from "../scene/pixelTools.js";
import { animal } from "./animals.js";
import { HILL, bit, duckling } from "./meadowPainter.js";
import { WATER } from "./palette.js";

/** Whoever only strolls or flutters doesn't need every frame: so many seconds until the next one is due. */
export const STROLL = 0.033;

const QUARTER = TAU / 4;
const RING = 0.92; // how far out the hen goes for her walks …
const WALK = [0.66, 1.9]; // … and from where to where (radians, a quarter turn = in front of us)
const PACE = 9; // pixels per second
const GAP = 7.4; // from one of her chicks to the next
/** Where she lays her eggs, to the left and to the right of the pond: nobody walks there. */
const NESTS = [[1.76, 0.79], [0.9, 0.8]]; // prettier-ignore
const FAMILY = 5;
const ODD_ONE = 3; // which of them is a duck …
const GROWN = 45; // … and after how many seconds everybody can see that
/** Seconds after the tap on an egg: it cracks; somebody looks out; stands there in half a shell; is out. */
const HATCHES = [0.45, 1.15, 1.85, 2.35];
const FLIGHT = 7; // seconds once around the hill, for a pig
const PINK = 24; // seconds until a sheep has forgotten it

const DOWN = ["#ffffff", "#f1e8d8"];
const SHELL = ["#fffaf0", "#ecd9ba", "#c9b08a"];
const JUICE = ["#ff7556", "#fff2d0", "#e53a2c"];

/** The family stays when the page goes from the lobby to the start: `chicks` = how old each of them is, in seconds. */
const kept = { chicks: [], golden: false };

/** So many pixels along the ring, as an angle. */
const along = (px) => px / (RING * HILL.r);

/**
 * @param {object} who Those it is about: cow, sheep, pig, hen, dog, the apple tree (`orchard`), and where the `pond` is
 *   (angle, how far out).
 * @param {object} world What the engine can do with them, and what can be thrown into the air (meadowAir.js).
 * @returns {{touch: (e: object) => number}} `touch` = somebody has been tapped; it returns how strongly the hill feels
 *   it (0 = it was nothing special).
 */
export function createLife({ cow, sheep, pig, hen, dog, orchard, pond }, world) {
  const { add, drop, settle, kick, play, heart, petals, crumbs, sparkle, now } = world;
  const splash = (e) => crumbs(e.x, e.sy - 1, 9, WATER.slice(0, 3), 1.1);
  const chicks = [];
  const eggs = [];

  /* ---- the hen and her row ---- */

  // Where she has been, every half pixel: whoever follows her goes the same way.
  const trail = new Float32Array(256);
  let end = trail.length - 1;
  for (let i = 0; i < trail.length; i++) trail[end - i] = hen.a + along(i / 2);
  const behindHer = (k) => trail[(end - Math.round(k * GAP * 2) + trail.length) % trail.length];

  let goal = hen.a;
  let off = now() + between(3, 5); // when she sets out again
  let lay = now() + between(3.5, 5); // when the next egg is due …
  let place = null; // … where that is going to be …
  let laying = 0; // … and until when she sits on it
  hen.f = RING;

  /** Past the pond, to the other side. */
  const setOut = () => {
    goal = hen.a > (WALK[0] + WALK[1]) / 2 ? between(WALK[0], WALK[0] + 0.12) : between(WALK[1] - 0.12, WALK[1]);
    off = now() + between(9, 15);
  };

  hen.live = (dt, t) => {
    if (hen.y) return t;
    if (laying) {
      if (t < laying) return laying;
      laying = 0;
      eggs.push(egg(place, chicks.length >= FAMILY));
      place = null;
      kick(hen, 0.9);
      crumbs(hen.x, hen.sy - 4, 4, DOWN, 0.8);
      setOut();
      return t;
    }
    // as soon as the five of them are there, there is one more egg, and it is a special one
    const young = chicks.length < FAMILY;
    const wanted = young ? eggs.length < Math.min(2, FAMILY - chicks.length) : !eggs.length && !kept.golden;
    if (wanted && !place && t > lay) {
      place = NESTS.find((nest) => eggs.every((e) => e.place !== nest));
      goal = place[0];
    }
    const way = goal - hen.a;
    // she doesn't walk through the pond: in to her place only when she is next to it, and out again before she leaves
    const lane = place && Math.abs(way) < 0.16 ? place[1] - 0.02 : RING;
    if (Math.abs(way) < 0.03 && Math.abs(lane - hen.f) < 0.01) {
      hen.walk = null;
      if (place) {
        play(hen, ["sit", 0.4, 4]);
        laying = t + 1.5;
        lay = t + between(11, 18);
        return laying;
      }
      if (t > off) setOut();
      return Math.min(off, wanted ? lay : Infinity);
    }
    if (hen.act) return Infinity; // first she finishes what she is doing
    const by = PACE * dt;
    hen.f += clamp(lane - hen.f, -by / HILL.r, by / HILL.r);
    hen.walk = (hen.walk ?? 0) + by;
    if (Math.abs(way) > 0.03 && (place || RING - hen.f < 0.03)) {
      hen.a += Math.sign(way) * along(by);
      hen.look = hen.a + Math.sign(way) * QUARTER;
    }
    settle(hen);
    while (Math.abs(hen.a - trail[end]) > along(0.5)) {
      const from = trail[end];
      end = (end + 1) % trail.length;
      trail[end] = from + Math.sign(way) * along(0.5);
    }
    return t + STROLL;
  };

  /** One of the row; `age` in seconds. */
  const chick = (a, f, age = 0) => {
    const k = chicks.length;
    const odd = k === ODD_ONE;
    const born = now() - age;
    const c = add(odd ? "duckling" : "chick", a, f, a - QUARTER, { stride: "hop", way: 0, bathes: 0 });
    if (odd) c.art = (dark, t) => duckling(c.bathes ? "swim" : c.walk != null || c.y ? "walk" : "stand", t * 7, dark);
    let bath = now() + between(6, 12);
    c.live = (dt, t) => {
      kept.chicks[k] = t - born;
      if (c.kind === "duckling" && t - born > GROWN && !c.y) {
        // so that is why
        Object.assign(c, { kind: "duck", art: null, wide: 11, high: 10, coat: 0 });
        crumbs(c.x, c.sy - 5, 8, ["#ffffff", "#ffe27a"]);
        heart(c);
      }
      if (c.y) return t;
      let to = behindHer(k + 1);
      let out = RING + 0.03;
      if (odd && (c.bathes || t > bath)) {
        if (!c.bathes && Math.abs(pond[0] - c.a) < along(15)) {
          c.bathes = t + between(6, 9);
          splash(c);
        }
        if (c.bathes > t) {
          to = pond[0] + Math.sin(t * 0.9) * 0.05;
          out = pond[1] + 0.03;
        } else if (c.bathes) {
          c.bathes = 0;
          bath = t + between(14, 22);
          kick(c, 0.8);
        }
      }
      if (c.kind === "duck") c.stride = c.bathes ? "swim" : "waddle";
      const px = (to - c.a) / along(1);
      const gap = out - c.f;
      if (!c.bathes && Math.abs(px) < 0.8 && Math.abs(gap) < 0.012) {
        c.walk = null;
        if (!odd) return Infinity;
        return Math.min(bath > t ? bath : Infinity, c.kind === "duckling" ? born + GROWN + 0.01 : Infinity);
      }
      const by = Math.min(Math.abs(px), clamp(Math.abs(px) * 2.4, 8, 32) * dt);
      c.a += Math.sign(px) * along(by);
      c.f += clamp(gap, -0.3 * dt, 0.3 * dt);
      if (Math.abs(px) > 0.8) c.look = c.a + Math.sign(px) * QUARTER;
      c.way += by;
      c.walk = c.way / (c.kind === "duck" ? 1 : 1.6);
      settle(c);
      return t + STROLL;
    };
    chicks.push(c);
    return c;
  };

  /* ---- eggs ---- */

  const egg = (at, golden) => {
    // (bright, because by night it has to be found, too)
    const e = add("egg", ...at, 0, { place: at, golden, tapped: 0, stage: 0, bright: 0.6 });
    if (golden) Object.assign(e, { wide: 9, high: 12 });
    e.art = (dark) => (golden ? bit("egg") : animal("chick", "egg", e.stage, { night: dark }));
    let stir = now() + between(2, 4); // when something stirs in it the next time, so that somebody has a look
    e.live = (dt, t) => {
      if (!e.tapped) {
        if (t < stir) return stir;
        const since = t - stir;
        if (golden) sparkle(e);
        else if (since < 0.7) {
          e.roll = Math.sin(since * 30) * 0.28 * (1 - since / 0.7);
          return t + STROLL;
        }
        e.roll = 0;
        stir = t + between(3, 6);
        return stir;
      }
      const age = t - e.tapped;
      const stage = HATCHES.findIndex((s) => age < s);
      if (stage < 0) {
        eggs.splice(eggs.indexOf(e), 1);
        drop(e);
        const c = chick(e.a, e.f);
        kick(c, 1);
        heart(c);
        crumbs(e.x, e.sy - 2, 7, SHELL);
        return t;
      }
      if (stage !== e.stage) {
        e.stage = stage;
        crumbs(e.x, e.sy - 4, 3, SHELL, 0.8);
      }
      // it knocks from inside
      const since = age - (HATCHES[stage - 1] || 0);
      e.roll = stage < 3 && since < 0.3 ? Math.sin(since * 42) * 0.24 : 0;
      return t;
    };
    return e;
  };

  /* ---- apples, and what becomes of a pig ---- */

  let apple = null;
  let eaten = 0;
  let full = 0; // until when the pig chews
  let takesOff = 0;
  const home = { a: pig.a, f: pig.f, look: pig.look };

  const shakeDown = () => {
    orchard.shake = 1;
    const i = orchard.apples.findLastIndex((from) => from <= now());
    if (apple || takesOff || i < 0) return;
    orchard.apples[i] = now() + 14; // by then there is a new one
    const e = add("apple", orchard.a + 0.16, orchard.f + 0.08, 0, {
      y: 15,
      free: true,
      art: (dark) => bit("apple", dark),
    });
    let fall = 0;
    let bounced = 0;
    apple = e;
    e.live = (dt, t) => {
      if (bounced < 2) {
        fall += 260 * dt;
        e.y = Math.max(0, e.y - fall * dt);
        if (!e.y) {
          fall *= -0.45;
          if (!bounced++) pig.look = 0; // that sounded like something to eat
        }
      } else e.y = 0;
      if (bounced) {
        // down along the edge, to the one who has been waiting for it
        const left = (home.a - 0.4 - e.a) / along(1);
        const by = Math.min(left, clamp(left * 2.4, 9, 40) * dt);
        e.a += along(by);
        e.f += (0.94 - e.f) * Math.min(1, dt * 4);
        e.roll -= by / 2.6;
        if (left < 0.5) {
          drop(e);
          apple = null;
          eaten++;
          play(pig, ["root", 0.14, 8]);
          full = t + 2.4;
          crumbs(e.x, e.sy - 2, 6, JUICE, 0.8);
          if (eaten % 3) heart(pig);
          else takesOff = t + 1.3;
        }
      }
      settle(e);
      return t;
    };
  };

  const wings = (ctx, stand, x, y, side) => {
    const up = Math.floor(now() * 9) % 2;
    stand(ctx, bit(up ? "wingUp" : "wingDown"), x - side * 2, y - (up ? 8 : 4), side);
  };
  pig.live = (dt, t) => {
    if (!takesOff) {
      if (full && t > full) [full, pig.look] = [0, home.look];
      return full || Infinity;
    }
    const p = (t - takesOff) / FLIGHT;
    if (p < 0) return takesOff;
    if (!pig.free) {
      Object.assign(pig, { free: true, act: null, due: [], vy: 0, roll: 0, rolls: 0, wears: wings });
      crumbs(pig.x, pig.sy, 6, DOWN);
    }
    const high = smooth(0, 0.14, p) * smooth(1, 0.86, p);
    pig.a = home.a + TAU * smooth(0.05, 0.95, p);
    pig.f = home.f + (1.02 - home.f) * high;
    pig.y = Math.max(0.7, high * 24 + Math.sin(t * 5) * 1.6 * high);
    pig.look = pig.a + QUARTER;
    if (Math.random() < dt * 3) heart(pig);
    if (p >= 1) {
      Object.assign(pig, { ...home, free: false, y: 0, flat: 1, wears: null });
      takesOff = full = 0;
      petals(pig.x, pig.sy - 8, 5);
    }
    settle(pig);
    return t;
  };

  /* ---- the pond ---- */

  const water = add("pond", ...pond, 0, { wide: 11, high: 5, unseen: true });
  let frog = null;
  let visits = 0;
  const surface = () => {
    const f = add("frog", ...pond, Math.PI, { sunk: 9 });
    let till = now() + between(5, 7);
    let croak = now() + 0.9;
    let leaves = false;
    if (++visits % 3 === 0) f.wears = (ctx, stand, x, y, side) => stand(ctx, bit("crown"), x + side * 1.5, y - 7);
    splash(water);
    f.live = (dt, t) => {
      f.sunk = Math.max(0, f.sunk - dt * 30);
      if (f.sunk) return t;
      if (t > croak && !f.y) {
        play(f, ["croak", 0.35, [0]]);
        croak = t + between(0.8, 1.6);
        if (f.wears) heart(f);
      }
      if (f.act && t > f.act.from + 0.35) f.act = null;
      if (t > till && !leaves) {
        kick(f, 0.9);
        leaves = true;
        return t;
      }
      if (leaves && !f.y && !f.vy) {
        splash(water);
        drop(f);
        frog = null;
        return t;
      }
      return Math.min(croak, till, f.act ? f.act.from + 0.35 : Infinity);
    };
    f.goes = () => (till = 0);
    frog = f;
  };

  /* ---- the sheep ---- */

  let patted = 0;
  sheep.live = (dt, t) => {
    if (!patted) return Infinity;
    const age = t - patted;
    sheep.blush = smooth(0, 0.7, age) * smooth(PINK, PINK - 1.2, age);
    if (age > PINK) patted = 0;
    return age < 0.7 || age > PINK - 1.2 ? t : patted + PINK - 1.2;
  };

  // who was here before
  for (const [k, age] of kept.chicks.entries()) chick(behindHer(k + 1), RING + 0.03, age);
  if (kept.golden) eggs.push(egg(NESTS[0], true));

  /** What happens when somebody is tapped, and how strongly the hill feels it. */
  const touched = {
    egg(e) {
      if (!e.golden) {
        e.tapped ||= now();
        return 0.12;
      }
      kept.golden = true;
      petals(e.x, e.sy - 6, 7);
      sparkle(e, 9);
      kick(e, 1);
      return 0.7;
    },
    chick(e) {
      kick(e, 1.1);
      heart(e);
      return 0.12;
    },
    sheep() {
      if (!patted || now() - patted > PINK - 4) patted = now();
      heart(sheep);
      heart(sheep);
      return 0.6;
    },
    pig() {
      if (pig.free) {
        petals(pig.x, pig.sy - pig.y, 3);
        return 0.3;
      }
      play(pig, ["roll", 0.24, 7]);
      heart(pig);
      return 0.4;
    },
    cow() {
      play(cow, ["moo", 0.9, 1]);
      heart(cow);
      return 0.6;
    },
    hen() {
      kick(hen, 1);
      crumbs(hen.x, hen.sy - 5, 4, DOWN);
      return 0.4;
    },
    tree() {
      shakeDown();
      return 0.35;
    },
    pond() {
      if (frog) frog.goes();
      else if (chicks.some((c) => c.bathes)) splash(water);
      else surface();
      return 0.25;
    },
    frog() {
      frog.goes();
      return 0.25;
    },
    dog() {
      heart(dog);
      return 0.5;
    },
  };
  touched.duckling = touched.duck = touched.chick;

  return { touch: (e) => touched[e.kind]?.(e) || 0 };
}
