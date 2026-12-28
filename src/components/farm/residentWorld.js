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
import { createPlaces } from "./residentPlaces.js";

/** This many can be on their way at the same time without anybody losing their line. */
const AT_ONCE = 2;
/** Where a small bird sits down. */
const EDGES = ["fence", "pickets", "roof", "barn", "tree", "sill", "bench", "well"];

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
 */
export function createWorld(v) {
  const { W, H, k, margin, night, season, wide } = v;
  const places = createPlaces(v);
  const mid = margin + W / 2;
  const [left, right] = [margin, margin + W]; // what of the near layer is on the screen
  const thing = (name) => v.things.find((t) => t.name === name && !t.spot);

  /* ---- homes ---- */

  const { steps, door } = v.house;
  const doorstep = { x: Math.round(steps.x + steps.w * 0.62), y: Math.max(steps.y, door.y) + 1 };
  // the flock has a few places it likes, spread over the yard, but none right under the nose of the dog
  const haunts = [];
  const isNear = (h, x, y, far) => Math.abs(h.x - x) < far * k && Math.abs(h.y - y) < 26 * k;
  for (const f of wide ? [0.4, 0.88, 0.24, 0.62] : [0.7, 0.3]) {
    const x0 = left + W * f;
    const spot = places.roomFor(Math.round(38 * Math.max(0.8, k)), 7, 13, (x, y) =>
      isNear(doorstep, x, y, 46) || haunts.some((h) => isNear(h, x, y, 44))
        ? Infinity
        : Math.abs(x - x0) + Math.abs(y - v.yard - 14 * k) * 0.7,
    );
    if (spot && Math.abs(spot.x - x0) < W * 0.2) haunts.push(spot);
  }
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
    haunts,
    haunt: haunts[0] || { x: mid, y: H - 8 },
    doorstep,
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
  /** Would somebody get in the way of others there? Or hide them: whoever is `deep` pixels behind them can be seen. */
  const taken = (me, x, y, far = 1.5, deep = 7) =>
    w.everybody.some((o) => {
      if (o === me || o.layer !== me.layer || o.depth != null || o.away) return false;
      const goal = o.act?.way?.at(-1);
      const apart = (me.half + o.half) * far;
      const isClose = (ox, oy) => ((ox - x) / apart) ** 2 + ((oy - y) / deep) ** 2 < 1;
      return isClose(o.x, o.y) || (!!goal && isClose(...goal));
    });

  /* ---- ways ---- */

  /** The nearest place with room for somebody's feet, for whoever comes from a doorstep or a puddle. */
  w.ashore = (x, y, half) => {
    for (let r = 0; r < 26; r++)
      for (const [dx, dy] of [[0, r], [r, r * 0.4], [-r, r * 0.4], [r * 1.5, 0], [-r * 1.5, 0], [0, -r]]) // prettier-ignore
        if (places.fits(x + dx, y + dy, half)) return [Math.round(x + dx), Math.round(y + dy)];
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
  /** Is that a good place to stand around? */
  const isGood = (me, x, y) =>
    x > left + 6 &&
    x < right - 6 &&
    places.fits(x, y, me.half) &&
    places.hidden(x, y, me.half, me.high) < 0.35 &&
    !taken(me, x, y);
  w.isGood = isGood;
  w.crowded = (me, x, y) => taken(me, x, y, 1.6);
  /** A good place somewhere around another one, or null. `ok(x, y)`: what else it has to be like. */
  w.around = (me, x, y, wide, deep, ok) => {
    for (let tries = 0; tries < 24; tries++) {
      const [px, py] = [Math.round(x + between(-wide, wide)), Math.round(y + between(-deep, deep))];
      if (isGood(me, px, py) && (!ok || ok(px, py))) return [px, py];
    }
    return null;
  };

  /** A few steps, just like that. */
  w.stroll = (me, least, most) => {
    for (let tries = 0; tries < 12; tries++) {
      const far = between(least, most) * oneOf([1, -1]);
      if (me.layer === "back") {
        const { x0, x1, y0, y1 } = places.pasture;
        const x = Math.round(me.x + far);
        const y = Math.round(clamp(me.y + between(-3, 3), y0, y1));
        if (x < x0 + me.half + 2 || x > x1 - me.half - 2 || taken(me, x, y, 1.9)) continue;
        return [[x, y]];
      }
      // hens stay where the flock is
      const flock = me.kind === "hen" ? w.haunt : null;
      const x = Math.round(flock ? flock.x + between(-26, 26) * k : me.x + far);
      const y = Math.round(flock ? flock.y + between(-9, 4) * k : me.y + between(-6, 6));
      if (Math.abs(x - me.x) < 5 || !isGood(me, x, y)) continue;
      const way = w.way(me, x, y);
      if (way && way.length < 4) return way;
    }
    return null;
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
    const { x, y, rx, ry } = v.pond;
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
  /** Where one gets out of the pond next to column x: the last bit of water, and the first bit of meadow. */
  w.bank = (x) => {
    const { pond } = v;
    let y = Math.round(pond.y + pond.ry + 6);
    while (y > pond.y && !places.swims(x, y, 4)) y--;
    if (y <= pond.y) return null;
    const shore = w.ashore(x, y + 3, 4);
    const isSeen = shore && Math.abs(shore[0] - x) < 18 && places.hidden(...shore, 5, 10) < 0.4;
    return isSeen ? { wade: [x, y], shore } : null;
  };
  /** Things worth having a look at (or a sniff), and where to stand for that: `[{x, y, dir}]`. */
  w.sights = (me) =>
    v.things
      .filter((t) => !t.spot && !t.front && t.y > v.yard)
      .flatMap((t) =>
        [1, -1].map((dir) => ({ x: Math.round(t.x - dir * (t.wide * 0.5 + me.half + 2)), y: t.y + 1, dir })),
      )
      .filter(({ x, y }) => isGood(me, x, y));

  /* ---- up on something ---- */

  /** Sit down on an edge. @returns {object} whoever does so */
  w.mount = (me, perch) => {
    me.perch = perch;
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
    if (w.trail.length > 60) w.trail.shift();
  };
  w.behind = (hen, n) => w.trail[Math.max(0, w.trail.length - 9 - n * 7)] || [hen.x - (9 + n * 6) * hen.dir, hen.y];
  /** Where one sheep goes, the others want to be as well. */
  w.follow = (first) => {
    for (const me of w.neighbours(first).slice(0, 2)) {
      if (!isFree(me) || Math.random() < 0.4) continue;
      const side = Math.sign(me.x - first.x) || 1;
      const x = Math.round(first.x + side * between(18, 26));
      const { x0, x1 } = places.pasture;
      if (x < x0 + 8 || x > x1 - 8 || taken(me, x, me.y)) continue;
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

  // what stands in the beds, on both sides of the picture: nobody flutters around in front of the question
  const isAside = (x) => x > left + 4 && x < right - 4 && Math.abs(x - mid) > W * (wide ? 0.16 : 0.1);
  const flowers = v.front.filter((p) => p.sway && isAside(p.x)).map((p) => [p.x, p.top + 3]);
  /** A flower on the side of the picture where somebody is, or null. */
  w.flower = (me) => {
    const mine = flowers.filter(([x, y]) => x < mid === me.x < mid && Math.abs(x - me.x) + Math.abs(y - me.y) > 14);
    return mine.length ? oneOf(mine) : null;
  };

  /* ---- lamplight ---- */

  w.light = (me) => {
    if (night) me.glow = Math.min(0.82, lampAt(v.lamps, me.x, me.y - me.high / 2) * 0.95);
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
