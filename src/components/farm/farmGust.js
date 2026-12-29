/* ====================================================================
   FARM GUST — the wind that brings another season
   --------------------------------------------------------------------
   Framework-free. First the wind rises. Then its front rolls through the
   valley from left to right: a bank of dust, as high as the picture and
   leaning forward, full of what the old season has torn loose and of what the
   new one brings. Before it lies the old valley, behind it the new one, both
   of them alive. In the end the last leaves sink to the ground, and the snow
   of a winter that is over slides off the roofs.

   When the season stays as it is (the first round begins where the ride has
   ended), only the wind blows, with some leaves in it.

   Everything depends on nothing but the time since it began, so every screen
   shows the same gust. The next valley, and what it gives to the wind
   (farmStorm.js), is painted beforehand; during the gust itself pictures are
   only laid on top of each other.

   Lengths are art pixels, times are seconds.
   ==================================================================== */

import { TAU, clamp, seeded, smooth } from "../scene/pixelTools.js";
import { gustAt } from "./farmWind.js";

/** The wind rises, and there is no front to be seen yet. */
const RISE = 0.35;
/**
 * How long the front takes from one edge of a television to the other one; on a phone it isn't that far. The sound,
 * `warp` in lib/farmSounds.js, goes along with it: whoever changes something here changes it there as well (a test
 * compares the two).
 */
const CROSS = [1.3, 1.75];
/** How long it takes after that until everything has come down, and how long the last leaves lie there before they fade. */
const CALM = 1.7;
const REST = 0.6;
/** How long a streak of dust hangs in the air at the most. */
const LINGER = 0.95;

/**
 * Where the rolls of the bank are, from back to front: how far behind its edge their heads are, how big they are (the
 * smallest number is the biggest), how far apart, whose dust it is, and how much they stray. The first ones cover the seam
 * between the two valleys without a gap; in front of them the old season's dust runs ahead, and both get mixed up.
 */
const BANK = [
  { behind: -9, size: 2, apart: 9, of: "to", strays: 0.15 },
  { behind: 52, size: 1, apart: 16, of: "to" },
  { behind: -2, size: 1, apart: 17, of: "from" },
  { behind: 24, size: 0, apart: 19, of: "to" },
  { behind: -12, size: 2, apart: 21, of: "from" },
  { behind: 44, size: 2, apart: 34, of: "to" },
];

/** Where the front is, and when. */
function frontOf({ W, H, k }, t0) {
  const lean = 48 * k;
  const enter = lean + 34 * k; // it comes from so far outside
  const cross = clamp(W / 270, ...CROSS);
  const speed = (W + enter + 60 * k) / cross;
  const start = t0 + RISE;
  const leans = (y) => lean * (1 - clamp(y / H, 0, 1)) ** 1.5;
  return {
    start,
    end: start + cross,
    speed,
    /** Its edge at a certain height: it leans forward, and it surges. */
    edge: (t, y) =>
      (t - start) * speed -
      enter +
      leans(y) +
      (Math.sin(y * 0.045 + t * 5.1) * 6 + Math.sin(y * 0.11 - t * 6.3) * 3.5) * k,
    /** When it gets to a place, more or less: on the ground, or at a certain height. */
    arrival: (x, y = H) => start + (x + enter - leans(y)) / speed,
  };
}

/** The bank of dust, what it leaves behind and what runs ahead of it: a function that draws it. */
function bankOf(from, to, { edge, start, end, speed }, rnd) {
  const { W, H, k } = to;
  const pick = (list) => list[Math.floor(rnd() * list.length)];
  const rolls = BANK.flatMap(({ behind, size, apart, of, strays = 1 }) =>
    Array.from({ length: Math.ceil(H / (apart * k)) + 2 }, (_, j) => ({
      picture: pick((of === "to" ? to : from).storm.rolls[size + Math.floor(rnd() * 2)]),
      dx: ((rnd() + rnd() - 1) * 24 * strays - behind) * k,
      y: (j - 0.5 + rnd() * 0.7 * strays) * apart * k,
      turn: rnd() * TAU,
      spin: 4 + rnd() * 4,
      far: (3 + rnd() * 5) * k * strays,
    })),
  );
  // streaks of dust stay behind, and get thinner and thinner until they are gone …
  const behind = Array.from({ length: Math.round((130 * H) / 270) }, () => {
    const born = start + rnd() * (end - start + 0.1);
    const y = rnd() * (H + 10) - 5;
    return {
      born,
      x: edge(born, y) - (24 + rnd() * 40) * k,
      y,
      life: LINGER * (0.45 + rnd() * 0.55),
      stages: pick(to.storm.streaks),
      drift: speed * (0.15 + rnd() * 0.25),
    };
  });
  // … others run ahead, again and again …
  const ahead = Array.from({ length: Math.round((26 * H) / 270) }, () => ({
    y: rnd() * H,
    every: 0.45 + rnd() * 0.45,
    late: rnd(),
    stages: pick(from.storm.streaks),
    far: (40 + rnd() * 50) * k,
  }));
  // … and so do single specks, or threads that are drawn out by the wind
  const threads = Array.from({ length: Math.round((80 * H) / 270) }, (_, i) => ({
    y: rnd() * H,
    every: 0.5 + rnd() * 0.5,
    late: rnd(),
    long: i % 3 ? 1 : 3 + Math.floor(rnd() * 6),
    color: (i % 4 ? to : from).storm.dust[i % 3],
  }));

  return (ctx, t, snap) => {
    for (const p of behind) {
      const age = t - p.born;
      if (age < 0 || age >= p.life) continue;
      const picture = p.stages[Math.floor((age / p.life) * p.stages.length)];
      const x = p.x + (p.drift * (1 - Math.exp(-3 * age))) / 3;
      ctx.drawImage(picture, snap(x - picture.width / 2), snap(p.y - age * 10 * k - picture.height / 2));
    }
    for (const p of ahead) {
      const s = t / p.every + p.late;
      const f = s - Math.floor(s);
      const picture = p.stages[1 + Math.floor(f * (p.stages.length - 1))];
      const x = edge(t, p.y) + p.far * f - picture.width / 2;
      if (x < W && x > -picture.width) ctx.drawImage(picture, snap(x), snap(p.y - picture.height / 2));
    }
    for (const l of rolls) {
      const a = l.turn + t * l.spin;
      const { width, height } = l.picture;
      const x = edge(t, l.y) + l.dx + Math.cos(a) * l.far - width + height / 2; // (their heads are on the right)
      if (x < W && x > -width) ctx.drawImage(l.picture, snap(x), snap(l.y + Math.sin(a) * l.far - height / 2));
    }
    for (const d of threads) {
      const s = t / d.every + d.late;
      const age = (s - Math.floor(s)) * d.every;
      const x = edge(t - age, d.y) + age * speed * 0.35 + 8 * k;
      if (x < -10 || x > W) continue;
      ctx.globalAlpha = 1 - age / d.every;
      ctx.fillStyle = d.color;
      ctx.fillRect(snap(x), snap(d.y - age * 8), d.long, 1);
    }
    ctx.globalAlpha = 1;
  };
}

/** Everything light that flies through the picture: a function that draws it. */
function thingsOf(from, to, { edge, arrival, speed, end }, t0, rnd) {
  const { W, H, k } = to;
  const pick = (list) => list[Math.floor(rnd() * list.length)];
  const flying = []; // `at(s)` = where it is s seconds after it has set out, null = gone
  const crowd = (n, make) => {
    for (let i = 0; i < Math.round((n * W * H) / 129600); i++) flying.push(make(i));
  };
  const some = (storm, far, more) => ({
    turns: pick(rnd() < 0.45 ? storm.near : storm.far),
    far: (far + rnd() * more) * k,
    turn: rnd() * TAU,
    spin: 6 + rnd() * 6,
    beat: 9 + rnd() * 9,
  });
  const whirl = (s, one) => [Math.cos(one.turn + s * one.spin) * one.far, Math.sin(one.turn + s * one.spin) * one.far];

  // torn from the old tree and off the ground, a moment before the front gets there
  const { crown } = from.tree;
  crowd(90, (i) => {
    const high = i % 2 === 0;
    const x0 = high ? crown.x - from.margin + (rnd() * 1.7 - 0.8) * crown.rx : rnd() * W;
    const y0 = high ? crown.y + (rnd() * 1.7 - 0.85) * crown.ry : H * (0.78 + rnd() * 0.2);
    const fast = speed * (0.8 + rnd() * 0.5);
    const rise = (high ? rnd() * 90 - 45 : 30 + rnd() * 190) * k;
    const one = some(from.storm, 3, 7);
    return {
      ...one,
      since: arrival(x0) - 0.12 - rnd() * 0.5,
      at(s) {
        const x = x0 + fast * (s - (1 - Math.exp(-4 * s)) / 4);
        if (x > W + 16) return null;
        const [dx, dy] = whirl(s, one);
        const free = Math.min(1, s * 4);
        return [x + dx * free, y0 - rise * (1 - Math.exp(-1.8 * s)) + dy * free];
      },
    };
  });
  // in the bank, all the way
  if (from !== to)
    crowd(66, (i) => {
      const y0 = rnd() * (H + 20) - 10;
      const dx0 = (rnd() * 56 - 34) * k;
      const one = some(i % 3 ? to.storm : from.storm, 8, 15);
      return {
        ...one,
        since: t0,
        at(s) {
          const [dx, dy] = whirl(s, one);
          return [edge(t0 + s, y0) + dx0 + dx, y0 + dy * 0.8];
        },
      };
    });
  // the front lets go of them, they sink to the ground of the new valley, lie there for a moment and fade
  crowd(from === to ? 50 : 96, () => {
    const y0 = H * (0.4 + 0.52 * rnd() ** 0.8);
    const ground = H * (0.87 + 0.11 * rnd());
    const behind = (6 + rnd() * 34) * k;
    const freed = arrival(rnd() * (W + 20) - 20 + behind, y0); // when it does
    const x0 = edge(freed, y0) - behind;
    const one = some(to.storm, 6, 12);
    const before = 0.5;
    const life = Math.min(0.9 + rnd() * 0.8, end + CALM - REST - freed); // it is in the air for so long
    const fall = Math.max(6 * k, (ground - y0) / life);
    return {
      ...one,
      since: freed - before,
      lands: before + life,
      leaves: before + life + REST,
      at(s) {
        const [dx, dy] = whirl(Math.min(s, before + life), one);
        const free = Math.min(s - before, life);
        if (free < 0) return [edge(freed + free, y0) - behind + dx, y0 + dy];
        const loose = Math.exp(-2.2 * free);
        const x = x0 + (speed * 0.85 * (1 - Math.exp(-3.4 * free))) / 3.4;
        return [x + dx * loose + Math.sin(free * 4 + one.turn) * 5 * k * (1 - loose), y0 + fall * free + dy * loose];
      },
    };
  });

  return (ctx, t, snap) => {
    for (const one of flying) {
      const s = t - one.since;
      if (s < 0 || s > one.leaves) continue;
      const at = one.at(s);
      if (!at || at[0] < -14 || at[0] > W + 14) continue;
      const tumbled = one.lands ? Math.min(s, one.lands) : s;
      const picture = one.turns[Math.floor(one.turn + tumbled * one.beat) % one.turns.length];
      if (one.leaves) ctx.globalAlpha = Math.min(1, (one.leaves - s) / 0.35);
      ctx.drawImage(picture, snap(at[0] - picture.width / 2), snap(at[1] - picture.height / 2));
      ctx.globalAlpha = 1;
    }
  };
}

/** How fast the snow gets faster and faster on its way down. */
const SLIDE = 230;

/**
 * The snow slides off the roofs, in strips that break off one after the other. It comes down in front of the houses, and
 * what is left of it are heaps that melt. A function that draws it: see `thaw` in farmLife.js.
 */
function slidesOf({ storm }, { k, margin }, { arrival }, rnd) {
  const strips = storm.roofs.flatMap(({ picture, left, top, foot, low, much }) => {
    const all = [];
    for (let x = 0, wide; x < picture.width; x += wide) {
      wide = Math.min(3 + Math.floor(rnd() * 5), picture.width - x);
      const middle = x + (wide >> 1);
      if (!much[middle]) continue;
      const goes = arrival(left + x - margin) + 0.32 + Math.sin(x * 0.13) * 0.16 + rnd() * 0.1;
      all.push({
        ...{ picture, x, wide, goes, top, foot },
        left: left + x,
        lands: goes + Math.sqrt((foot - top - low[middle]) / (SLIDE * k)),
        heap: Math.min(8, much[middle] / 5) * (0.45 + 0.35 * Math.sin(x * 0.17 + 2) + rnd() * 0.25) * k,
        sits: foot + Math.floor(rnd() * 3), // the heap's lower edge
      });
    }
    return all;
  });
  const [light, mid, dark] = storm.melting;
  return (ctx, { t, snap }, ox, oy) => {
    for (const { picture, x, wide, goes, left, top, foot, lands, heap, sits } of strips) {
      const age = Math.max(0, t - goes);
      const down = SLIDE * k * age * age;
      const high = Math.min(picture.height, Math.ceil(foot - top - down));
      if (high > 0) ctx.drawImage(picture, x, 0, wide, high, left + ox, snap(top + down) + oy, wide, high);
      const since = t - lands;
      if (since < 0) continue;
      const lies = Math.round(heap * smooth(0, 0.25, since) * (1 - smooth(0.6, 1.9, since)));
      if (lies > 0) {
        ctx.fillStyle = dark;
        ctx.fillRect(left + ox, sits + oy, wide, 1);
        ctx.fillStyle = mid;
        ctx.fillRect(left + ox, foot + oy - lies + 1, wide, sits - foot + lies - 1);
        ctx.fillStyle = light;
        ctx.fillRect(left + ox, foot + oy - lies, wide, 1);
      }
      if (since > 0.4) continue;
      ctx.fillStyle = light;
      for (const side of [-1, 1])
        ctx.fillRect(
          snap(left + wide / 2 + side * since * (18 + wide * 5) * k) + ox,
          snap(foot - (60 + wide * 9) * since * k + 230 * since * since * k) + oy,
          wide > 5 ? 2 : 1,
          wide > 5 ? 2 : 1,
        );
    }
  };
}

/** The front is as ragged as rows of so many pixels make it. */
const ROW = 6;

/**
 * A gust begins.
 * @param {object} from The valley that goes. @param {object} to The one that comes, of the same size. The same one twice =
 *   the season stays as it is.
 * @param {number} t0 When.
 * @param {number} [seed] So that no two rounds have the same gust.
 */
export function startGust(from, to, t0, seed = 0) {
  const { W, H } = to;
  const stays = from === to;
  const front = frontOf(to, t0);
  const { edge, arrival, end } = front;
  const drawBank = !stays && bankOf(from, to, front, seeded(77 + seed));
  const drawThings = thingsOf(from, to, front, t0, seeded(78 + seed));
  const thaws = !stays && from.weather.snow && !to.weather.snow;
  const drawSlides = thaws && slidesOf(from, to, front, seeded(79 + seed));

  return {
    from,
    to,
    /** How much harder it blows at a place on the screen than a breeze would, see farmWind.js. */
    blows: (t, x) => gustAt(t - arrival(x)),
    /** When it gets to a place on the ground (x = on the screen). */
    arrival,
    /** Most of the screen shows the new season. */
    turned: (t) => edge(t, H / 2) > W / 2,
    over: (t) => t > end + CALM,

    /**
     * The whole picture.
     * @param {CanvasRenderingContext2D} ctx
     * @param {import("./farmLife.js").Now} now
     * @param {(ctx: CanvasRenderingContext2D, v: object) => void} paint Draws a valley with all that moves in it.
     */
    draw(ctx, now, paint) {
      const { t, snap } = now;
      if (stays) {
        paint(ctx, to);
        return drawThings(ctx, t, snap);
      }
      const at = Array.from({ length: Math.ceil(H / ROW) }, (_, j) => Math.round(edge(t, (j + 0.5) * ROW)));
      const [first, last] = [Math.min(...at), Math.max(...at)];
      /** One of the two valleys, as much of it as there is to be seen. */
      const show = (v, seen, mask) => {
        ctx.save();
        ctx.beginPath();
        mask();
        ctx.clip();
        now.seen = seen;
        paint(ctx, v);
        now.seen = null;
        ctx.restore();
      };
      if (last < W) show(from, [first, W], () => ctx.rect(Math.max(0, first), 0, W, H));
      if (last > 0) {
        if (thaws) now.thaw = drawSlides;
        show(to, [0, last], () => {
          if (first >= W) ctx.rect(0, 0, W, H);
          else for (const [j, x] of at.entries()) if (x > 0) ctx.rect(0, j * ROW, x, ROW);
        });
        now.thaw = null;
      }
      if (t < end + 0.1 + LINGER) drawBank(ctx, t, snap);
      drawThings(ctx, t, snap);
    },
  };
}
