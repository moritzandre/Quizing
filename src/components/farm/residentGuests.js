/* ====================================================================
   RESIDENT GUESTS — nobody has invited them
   --------------------------------------------------------------------
   Framework-free. The mole, who throws up a heap where nobody expects it and
   looks out with something different every time. The crow, which isn't
   impressed by the scarecrow. Very rarely, at night, somebody from far away
   who wants to know what a cow is. And the herds on the hills, so far away
   that one only sees that they move.
   ==================================================================== */

import { between, clamp, oneOf, smooth } from "../scene/pixelTools.js";
import { POSES } from "./animals.js";
import { M } from "./farmBrush.js";
import { bit } from "./residentArt.js";
import { be, cast, createBody, fly, go, interrupt, isFree } from "./residentBody.js";
import { alert, chance } from "./residentHabits.js";

/* ---- the mole ---- */

/** Seen from the middle of his heap: right at his eye when he looks to the right, and on both of them. */
const TELESCOPE = { name: "telescope", dx: 9, dy: -4 };
const SHADES = { name: "shades", dx: 0, dy: -4 };
const FLOWER = { name: "flower", dx: 8, dy: -2 };
const LAMP = { name: "lamp", dx: 8, dy: -3 };
/** Shut and open: over his head, or it would be no use. */
const UMBRELLA = [0, 1].map((i) => ({ name: "umbrella", i, dx: 6, dy: -3 }));

/** His head goes up and down to a song that nobody else can hear. */
function* nodding(me, times) {
  for (let i = 0; i < times; i++) {
    me.prop = SHADES;
    yield be("look", 0.27, 0, { first: 1 });
    me.prop = { ...SHADES, dy: SHADES.dy + 1 };
    yield be("rise", 0.21, 0, { first: 2 });
  }
  me.prop = SHADES;
}

/** What he does up there, and with what (`me.prop`, seen from the middle of his heap). */
const TRICKS = {
  // is there land in sight?
  *telescope(me) {
    yield be("look", 0.6, 0, { first: 1 });
    me.prop = TELESCOPE;
    yield be("look", between(1.2, 1.8), 0, { first: 1 });
    yield be("look", between(1.2, 1.8), 0, { first: 1, dir: -me.dir });
    yield be("look", 0.7, 0, { first: 1, dir: -me.dir });
    me.prop = null;
    yield be("look", 0.5);
  },
  // a day like this
  *shades(me, w) {
    me.prop = SHADES;
    yield be("look", 0.9, 0, { first: 1 });
    w.notes(me.x + me.dir * 8, me.y - 12, me.dir);
    yield* nodding(me, 6);
    yield be("look", 0.9, 0, { first: 1 });
  },
  *umbrella(me) {
    [me.prop] = UMBRELLA;
    yield be("look", 0.8, 0, { first: 1 });
    [, me.prop] = UMBRELLA;
    yield be("look", 1.2, 0, { first: 1 });
    yield be("look", 1.1);
    yield be("look", 0.9, 0, { first: 1 });
  },
  // he has nothing in there. Really
  *carrot() {
    yield be("look", 0.7);
    yield be("look", 0.7, 0, { first: 1 });
    yield be("grab", 2);
  },
  *flower(me, w) {
    me.prop = FLOWER;
    yield be("look", 1.4, 0, { first: 1 });
    w.heart(me);
    yield be("look", 1.6, 0, { first: 1 });
  },
  // who switches on the light here?
  *lamp(me) {
    me.prop = LAMP;
    yield be("look", 1.3, 0, { first: 1 });
    yield be("look", 1.3, 0, { first: 1, dir: -me.dir });
    yield be("duck", 0.6);
    yield be("look", 0.8, 0, { first: 1 });
  },
};

/** Where he comes up next: on the meadow, on the path, right beside somebody, or in the last row of a bed. */
function digging(w, me) {
  const { v, left, right, mid, places } = w;
  const { low } = w.look();
  const spot = (x, y, layer) => ({ x: Math.round(x), y, layer });
  /** Everybody has to see him, or it would be no fun. (Between two games there is a list in the middle.) */
  const isOpen = (x) => !w.isIdle || Math.abs(x - mid) > v.W * 0.26;
  const seen = (at) => (at && isOpen(at[0]) && places.hidden(...at, 9, 12) < 0.08 ? spot(...at, "yard") : null);
  const inBed = () => {
    if (low > 2) return null; // there is something in front of it
    const lowest = Math.max(...v.beds.map((b) => b.y));
    const bed = oneOf(v.beds.filter((b) => b.y === lowest));
    const [x, y] = [between(bed.x + 9, bed.x + bed.w - 9), bed.y + 1];
    const taken = v.front.some((p) => p.picture && Math.abs(p.x - x) < p.picture.width / 2 + 9 && p.y > y - 12);
    return x > left + 12 && x < right - 12 && isOpen(x) && !taken ? spot(x, y, "air") : null;
  };
  const inYard = () => {
    const at = w.around({ ...me, layer: "yard" }, mid, v.yard + 16 * w.k, v.W * 0.46, 20 * w.k);
    return at && (Math.abs(at[0] - mid) > v.W * 0.14 || chance(0.4)) ? seen(at) : null;
  };
  const beside = () => {
    const one = oneOf([w.dog, ...w.hens].filter((o) => o && !o.away));
    return one ? seen(w.around({ ...me, layer: "yard" }, one.x + oneOf([-20, 20]), one.y + 2, 5, 3)) : null;
  };
  // in a bed there is always room for him, but nobody should know beforehand where to look
  const meadow = [inYard, inYard, beside];
  for (const wishes of chance(0.67) ? [meadow, [inBed]] : [[inBed], meadow])
    for (let tries = 0; tries < 30; tries++) {
      const found = oneOf(wishes)();
      if (found) return found;
    }
  return null;
}

/** A heap of earth stays behind for a while. */
function leaveHeap(w, me) {
  const { x, y, layer, looks } = me;
  const heap = createBody("mole", { x, y, layer, night: looks.night, tiny: true, guest: true, pose: "heap" });
  heap.glow = me.glow;
  cast(
    heap,
    (function* () {
      yield be("heap", between(12, 20));
      yield be("heap", 1.2, 0, { each: (_, t) => (heap.alpha = 1 - t / 1.2) });
      heap.over = true;
    })(),
  );
  w.everybody.push(heap);
}

/** Up, a look around, and down again. */
function* comingUp(w, me, spot, trick) {
  Object.assign(me, spot, { dir: spot.x < w.mid ? 1 : -1, prop: null, away: false });
  w.light(me);
  // first the earth moves
  const crumbs = (_, t, dt) => {
    me.alpha = clamp(t * 3, 0, 1);
    if (Math.floor(t * 6) !== Math.floor((t - dt) * 6)) w.spray("crumb", me.x, me.y - 5, 2);
  };
  yield be("rise", between(0.7, 1.2), 0, { each: crumbs });
  me.alpha = 1;
  yield be("rise", between(0.3, 0.7), 0, { first: 1 });
  yield be("rise", 0.12, 0, { first: 2 });
  // whoever stands beside him can't believe it
  for (const o of w.everybody)
    if (o !== me && !o.guest && isFree(o) && !o.perch && Math.hypot(o.x - me.x, (o.y - me.y) * 2) < 44)
      interrupt(o, between(0.3, 0.8), alert(o, between(1, 1.8), w.toward(o, me.x)));
  yield* TRICKS[trick](me, w);
  yield be("duck", between(0.4, 0.9));
  yield* goingDown(w, me);
}

function* goingDown(w, me) {
  me.prop = null;
  me.alpha = 1;
  yield be("rise", 0.14, 0, { first: 1 });
  w.spray("crumb", me.x, me.y - 5, 3);
  leaveHeap(w, me);
  me.away = true;
  me.alpha = 0;
}

/** The dog has seen something. While it has its nose in the heap, he looks out right behind it. */
function* fooling(w, me) {
  const { dog } = w;
  const heap = { x: me.x, y: me.y };
  const side = dog.x < heap.x ? -1 : 1;
  const way = w.places.fits(heap.x + side * 15, heap.y + 1, 4) && w.way(dog, heap.x + side * 15, heap.y + 1);
  const spot = way && w.around(me, heap.x + side * 40, heap.y, 8, 4);
  if (!spot) return;
  let scene = "coming";
  cast(
    dog,
    (function* () {
      yield be("look", 0.5, 0, { dir: -side });
      yield go(way, "run", 0.7);
      scene = "sniffing";
      yield be("sniff", 9, 3, { dir: -side, until: () => scene !== "sniffing" });
      yield be("look", 0.5, 0, { dir: side });
      scene = "caught";
      yield be("stand", 0.9, 0, { dir: side });
      yield be("sit", 1.6);
      yield* w.goHome(dog);
    })(),
  );
  yield be("rise", 9, 0, { until: () => scene === "sniffing" });
  yield be("rise", 0.5);
  if (scene !== "sniffing") return;
  Object.assign(me, { x: spot[0], y: spot[1], layer: "yard", dir: -side, away: false, prop: null });
  yield be("rise", 0.6, 0, { each: (_, t) => (me.alpha = clamp(t * 4, 0, 1)) });
  yield be("rise", 0.3, 0, { first: 1 });
  yield be("look", 0.8);
  yield be("grab", 1.3);
  scene = "enough";
  yield be("grab", 1, 0, { until: () => scene === "caught" });
  yield* goingDown(w, me);
}

const moleHabit = (w) =>
  function* (me) {
    let pause = between(9, 18);
    let last = null;
    for (;;) {
      me.away = true;
      me.alpha = 0;
      yield be("rise", pause);
      pause = between(24, 58);
      const spot = digging(w, me);
      if (!spot) continue;
      const tricks = Object.keys(TRICKS).filter((trick) => trick !== last && (trick !== "lamp" || w.night));
      last = w.season.air === "rain" && last !== "umbrella" ? "umbrella" : w.night && chance(0.4) ? "lamp" : oneOf(tricks); // prettier-ignore
      yield* comingUp(w, me, spot, last);
      if (!w.night && isFree(w.dog) && me.layer === "yard" && chance(0.4)) yield* fooling(w, me);
    }
  };

/** He has to see that! @param {string} trick One of TRICKS: what he comes up with. */
export function peek(w, trick) {
  const { mole } = w;
  const spot = mole.away && digging(w, mole);
  if (spot) cast(mole, comingUp(w, mole, spot, trick));
}

/** Not now! */
export function hideMole(w) {
  const { mole } = w;
  if (mole.away || mole.pose === "rise") return;
  cast(
    mole,
    (function* () {
      yield be("duck", 0.5);
      yield* goingDown(w, mole);
    })(),
  );
}

/** For a picture that stands still: what he has got there, in every season something else. */
const STILL = {
  blossom: { prop: FLOWER },
  sunflower: { prop: SHADES },
  harvest: { pose: "grab", i: 0 },
  rain: { prop: UMBRELLA[1] },
  mist: { prop: LAMP },
};
/** @param {object} w @param {object} me The mole. */
export function poseMole(w, me) {
  const spot = digging(w, me);
  const holds = (w.night ? { prop: LAMP } : STILL[w.season.key]) || { prop: TELESCOPE };
  if (!spot) me.alpha = 0;
  else Object.assign(me, spot, { dir: spot.x < w.mid ? 1 : -1, pose: "look", i: 1, ...holds });
}

/** The best day of his life. */
export function moleParty(w, secs) {
  const { mole } = w;
  const spot = mole.away && digging(w, mole);
  if (!spot) return;
  cast(
    mole,
    (function* () {
      Object.assign(mole, spot, { dir: 1, prop: null, away: false, alpha: 1 });
      yield be("rise", 0.25, 0, { first: 1 });
      yield* nodding(mole, Math.round(secs / 0.48));
      mole.prop = null;
      yield be("duck", 0.6);
      yield* goingDown(w, mole);
    })(),
  );
}

/* ---- the crow ---- */

const crowHabit = (w) =>
  function* (me) {
    let pause = between(6, 20);
    for (;;) {
      me.away = true;
      me.alpha = 0;
      yield be("stand", pause);
      pause = between(22, 60);
      yield* visiting(me, w);
    }
  };
/** On the arm, on the hat, on the other arm; and now and then a straw. `hurry`: there is something to laugh about. */
function* visiting(me, w, hurry = false) {
  const posts = w.places.perches.filter((p) => p.on === "arm" || p.on === "hat");
  let post = oneOf(posts);
  [me.x, me.y] = [w.left - 18, post.at(post.x) - between(50, 90)];
  me.away = false;
  me.alpha = 1;
  w.leave(me);
  yield fly(post.x, post.at(post.x), hurry ? 1.5 : 2.8, -8, { rate: 8, glide: 0.74 });
  w.mount(me, post);
  if (hurry) for (const n of [1, 2]) yield* n === 1 ? cawing() : [be("stand", 0.4), ...cawing()];
  for (let n = oneOf(hurry ? [1, 2, 3] : [4, 5, 6, 8]); n > 0; n--) {
    yield be("stand", between(1, 3), 0, chance(0.4) ? { dir: -me.dir } : undefined);
    yield be("blink", 0.13);
    const what = Math.random();
    if (what < 0.45) {
      yield be("peck", 0.35);
      w.mark("straw", me.x + me.dir * 5, me.y - 2, { i: oneOf([0, 1]), vx: me.dir * 9, vy: -14, fall: 60, life: 1.1 }); // prettier-ignore
      yield be("peck", 0.3);
    } else if (what < 0.65) yield* cawing();
    else if (what < 0.9) {
      post = oneOf(posts.filter((p) => p !== me.perch));
      w.leave(me);
      yield fly(post.x, post.at(post.x), 0.5, 8, { rate: 11 });
      w.mount(me, post);
    }
  }
  w.leave(me);
  yield fly(w.left - 30, me.y - between(60, 100), 2.4, 0, { rate: 9 });
}
/** That was funny. */
export function* cawing() {
  for (let i = oneOf([2, 3]); i > 0; i--) {
    yield be("caw", 0.26);
    yield be("stand", 0.14);
  }
}
/** Somebody has got something wrong? It comes over just for that. */
export function mock(w) {
  const { crow } = w;
  if (crow.away) cast(crow, visiting(crow, w, true));
  else interrupt(crow, 0.15, ...cawing(), be("stand", 0.4), ...cawing(), be("stand", 0.6));
}

/* ---- the herds on the hills ---- */

/** Sheep and cows on the slopes on the other side of the valley: a few pixels each, and one step every few seconds. */
function createHerds(w) {
  const { v, night, left, right } = w;
  if (v.white || v.fog) return { step() {}, draw() {} };
  const { hillside, farside, floor, slopes, things, k, H } = v;
  const isMeadow = (c) => c >= M.field1 && c < M.field2 + 6;
  const start = Math.round(Math.min(...slopes[0], ...slopes[1]) - 20 * k);
  /**
   * The hill at the back, and the two in front of it. `on`: which layer that is (farmLife.js); `half`: how much room each
   * of them needs to both sides.
   */
  const hills = [
    { on: "back", sheet: farside, hides: [hillside, floor], half: 2, names: ["sheepSpeck", "cowSpeck"] },
    { on: "hills", sheet: hillside, hides: [floor], half: 3, names: ["sheepDot", "cowDot"] },
  ];
  /** Meadow under somebody's feet, and nothing near them that is in front of the hill, wherever the camera is. */
  const isOpen = ({ sheet, hides, half }, x, y) => {
    let green = 0;
    for (let i = -half - 1; i <= half + 1; i++) {
      if (isMeadow(sheet.px[y * sheet.w + x + i])) green++;
      for (let j = -5; j <= 4; j += 3) for (const s of hides) if (s.px[(y + j) * s.w + x + i]) return false;
    }
    return green >= half * 2;
  };
  const isHidden = (x, y) => things.some((t) => Math.abs(t.x - x) < t.wide / 2 + 7 && y > t.y - t.high - 6);
  for (const hill of hills) {
    const { px, w: width } = hill.sheet;
    const open = [];
    for (let x = left + 9; x < right - 9; x += 3)
      for (let y = start; y < H * 0.8; y += 3)
        if (isMeadow(px[y * width + x]) && isOpen(hill, x, y) && !isHidden(x, y)) open.push([x, y]);
    // a herd is where there is room for one side by side, and some way from the next
    const reach = hill.half * 6;
    const around = ([x, y]) => open.filter(([ox, oy]) => Math.abs(ox - x) < reach && Math.abs(oy - y) < 6);
    const isWide = (spots) => spots.some(([x]) => x > spots[0][0] + reach);
    hill.dots = [];
    for (const name of hill.names) {
      const free = open.filter(([x]) => !hill.dots.some((d) => Math.abs(d.x - x) < 40 * k));
      if (!free.length) break;
      const found = Array.from({ length: 16 }, () => around(oneOf(free))).filter(isWide);
      const spots = found.sort((a, b) => b.length - a.length)[0] || [];
      for (let tries = 0, n = 4; tries < 40 && n > 0 && spots.length; tries++) {
        // (not in rank and file)
        const [x, y] = oneOf(spots).map((n) => n + oneOf([-2, -1, 0, 1, 2]));
        if (!isOpen(hill, x, y)) continue;
        if (hill.dots.some((d) => Math.abs(d.x - x) < hill.half * 3 && Math.abs(d.y - y) < 4)) continue;
        hill.dots.push({ name, x, y, i: 0, wait: between(1, 12) });
        n--;
      }
    }
    hill.dots.sort((a, b) => a.y - b.y);
  }
  return {
    step(dt) {
      if (night) return; // they sleep standing
      for (const hill of hills)
        for (const d of hill.dots) {
          if ((d.wait -= dt) > 0) continue;
          const to = d.x + oneOf([-1, 1]);
          if (isOpen(hill, to, d.y)) [d.x, d.i] = [to, 1 - d.i];
          // a few steps in a row, and then the grass is good here
          d.wait = chance(0.6) ? between(0.5, 0.9) : between(6, 18);
        }
    },
    /** @param {(on: string) => [number, number]} shift What has to be added to a place on that layer. */
    draw(ctx, shift) {
      for (const { on, dots } of hills) {
        const [ox, oy] = shift(on);
        for (const { name, x, y, i } of dots) {
          const picture = bit(name, i, night);
          ctx.drawImage(picture, x + ox - (picture.width >> 1), y + oy - picture.height + 1);
        }
      }
    },
  };
}

/* ---- somebody from very far away ---- */

const LIFTED = 17; // how high the cow is taken
const ABOVE = 50; // how high above the ground the saucer stands, unless it is a big cow

/** When it comes for the first time, in seconds of night: late enough that nobody believes whoever has seen it. */
export const firstVisit = () => ({ due: between(300, 900) });

/** @param {object} w @param {{due: number}} visit From firstVisit(); the seasons may change, but that goes on. */
function createSaucer(w, visit) {
  const { k } = w;
  let scene = "away";
  let t = 0;
  let cow = null;
  let above = 0; // how high it stands over this one
  let up = 0; // how much of the way up the cow is, 0 … 1
  let light = 0; // the beam
  const at = { x: 0, y: 0 };
  const next = (name) => {
    scene = name;
    t = 0;
  };

  const arrive = () => {
    // the one that is furthest from the middle, or nobody could read any more; and if the hay wagon hides the pasture,
    // the one in front of the tractor (under the tree there are branches in the way)
    const herd = w.everybody.filter((o) => o.member != null && o.meadow !== "grove" && isFree(o) && w.isInSight(o));
    [cow] = herd.sort((a, b) => Math.abs(b.x - w.mid) - Math.abs(a.x - w.mid));
    if (!cow) {
      visit.due = 20;
      return;
    }
    above = Math.max(ABOVE * k, cow.high + LIFTED + 12);
    visit.due = between(1200, 2400);
    next("coming");
    const floats = POSES[cow.kind].float ? "float" : "jump";
    cast(
      cow,
      (function* () {
        yield be("look", 9, 0, { until: () => up > 0 || scene === "leaving" });
        cow.held = true;
        cow.soon = null;
        yield be(floats, 30, 1.6, {
          each: (_, __, dt) => {
            const goal = up * LIFTED + (up > 0.9 ? Math.sin(w.t * 2.2) * 1.2 : 0);
            cow.lift += clamp(goal - cow.lift, -40 * dt, 40 * dt);
            cow.up = 0;
          },
          until: () => up <= 0 && scene !== "lifting",
        });
        cow.lift = 0;
        cow.held = false;
        yield be("look", 1.6);
        yield be("blink", 0.2);
        yield be("look", 1.2);
      })(),
    );
    const watch = (o) => interrupt(o, between(2.4, 3.4), alert(o, 3, w.toward(o, cow.x)));
    for (const o of herd) if (o !== cow && Math.abs(o.x - cow.x) < 70) watch(o);
    if (isFree(w.dog)) watch(w.dog);
  };

  return {
    step(dt) {
      if (scene === "away") {
        if ((visit.due -= dt) <= 0 && w.t > w.hush) arrive();
        return;
      }
      t += dt;
      const high = cow.y - above;
      const side = cow.x < w.mid ? -1 : 1;
      if (scene === "coming") {
        const f = smooth(0, 2.6, t);
        at.x = cow.x + side * (1 - f) * 90;
        at.y = high - (1 - f) * 130 * k;
        if (t > 3.2) next("lifting");
      } else if (scene === "lifting") {
        light = Math.min(1, light + dt * 1.6);
        if (light === 1) up = Math.min(1, up + dt / 1.8);
        if (t > 11) next("caught");
      } else if (scene === "caught") {
        // carefully back to where it was, as if nothing had been the matter
        up = Math.max(0, up - dt / 0.9);
        if (up === 0) light = Math.max(0, light - dt * 3);
        if (light === 0 && t > 1.6) next("leaving");
      } else {
        const f = clamp(t / 1.5, 0, 1);
        at.x = cow.x + side * f * f * 120;
        at.y = high - f * f * f * 230 * k;
        if (f === 1) next("away");
      }
      cow.glow = Math.max(cow.glow, light * 0.55);
      if (scene === "leaving") w.light(cow);
    },
    /** Whom it has come for, as long as it is there. */
    guest: () => (scene === "away" ? null : cow),
    /** Somebody has pressed a button! */
    caught() {
      if (scene === "lifting" || (scene === "coming" && t > 1)) next("caught");
    },
    /** The light, behind the cow. */
    drawLight(ctx, ox, oy, snap) {
      if (light <= 0) return;
      const [x, top, foot] = [snap(at.x) + ox, snap(at.y) + oy, cow.y + oy + 1];
      ctx.fillStyle = `rgba(206,255,190,${0.2 * light})`;
      for (let y = top; y < foot; y += 3) {
        const half = Math.round(5 + ((y - top) / (foot - top)) * 9);
        ctx.fillRect(x - half, y, half * 2, 3);
        ctx.fillRect(x - half + 3, y, half * 2 - 6, 3);
      }
      ctx.fillRect(x - 17, foot - 1, 34, 1);
      ctx.fillRect(x - 15, foot, 30, 1);
    },
    draw(ctx, ox, oy, snap) {
      if (scene === "away") return;
      const wobble = Math.sin(w.t * (scene === "caught" ? 22 : 2.4)) * (scene === "caught" ? 0.7 : 1.4);
      const picture = bit(
        "saucer",
        (Math.floor(w.t * 5) % 3) + (scene === "caught" || scene === "leaving" ? 3 : 0),
        true,
      );
      ctx.drawImage(picture, snap(at.x) + ox - picture.width / 2, snap(at.y + wobble) + oy - picture.height);
    },
    /** For tests: come now. */
    call: () => (visit.due = 0),
  };
}

const NOBODY = { step() {}, caught() {}, drawLight() {}, draw() {}, call() {}, guest: () => null };

/** Let them in: `w.mole`, `w.crow`, `w.herds`, `w.saucer`. `visit`: see firstVisit(). */
export function letIn(w, visit) {
  const { v, night, everybody } = w;
  const guest = { x: w.left, y: v.yard, night, away: true, alpha: 0, tiny: true, guest: true };
  everybody.push((w.mole = createBody("mole", { ...guest, habit: moleHabit(w) })));
  if (v.scarecrow && !night) everybody.push((w.crow = createBody("crow", { ...guest, habit: crowHabit(w) })));
  w.herds = createHerds(w);
  // on a phone there is no pasture behind a fence, and no room above it
  w.saucer = night && v.wide ? createSaucer(w, visit) : NOBODY;
}
