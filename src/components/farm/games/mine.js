/* ====================================================================
   TREASURE DIG — down through the layers of the earth below the farm
   --------------------------------------------------------------------
   Everybody has a shaft of their own, as deep as their score. Trapdoors open
   in the meadow, everybody falls down to where they were before the round, and
   digs on from there: three strokes with the pickaxe, a stone breaks, and a
   gem flies into the cart. Whoever leads in the end breaks through the last
   rock, into a cave full of light.
   All there is to see is what the lanterns shine on. The earth is there twice
   (earthArt.js), lit and unlit: a mask made of everybody's light uncovers the
   one on top of the other.
   Who is where at which moment depends on the clock, the scores and the round
   alone (`planDig`), so every screen shows the same.
   ==================================================================== */

import { wearsHat } from "../../pixelSprites.js";
import { shatter } from "../../recap/arcade/machine.js";
import { glyphsForDelta, playTime } from "../../recap/recapShared.js";
import { dice } from "../../scene/journey.js";
import { between, box, clamp, makeCanvas, oneOf, smooth } from "../../scene/pixelTools.js";
import {
  BASE,
  CAVE,
  ROOF,
  TIMBER,
  bore,
  carve,
  createEarth,
  furnishEarth,
  heapOf,
  paintDragon,
  paintFish,
  paintFray,
  paintFrontGold,
  paintRiver,
  paintTail,
  strata,
  unlit,
} from "./earthArt.js";
import {
  DIGGER,
  POSE_NAMES,
  gemColor,
  nodOf,
  paintBat,
  paintCart,
  paintCracks,
  paintDigger,
  paintFlag,
  paintGems,
  paintHen,
  paintLamp,
  paintLight,
  paintLodgers,
  paintMole,
  paintMoleFace,
  paintOdds,
  paintRing,
  paintShine,
  paintSnores,
} from "./mineArt.js";
import { paintHatches, paintHill, paintTower } from "./meadowArt.js";
import { createAir, dayOf } from "./year.js";

// Moments in seconds; 0 is when the points begin to count.
const TITLE = 1.3; // for so long RecapShow's title card stands in front of the meadow (and maybe a blind)
const DIVE = 0.1; // when the camera follows them down …
const RUSH = 0.85; // … and how long that takes
const FIRST = 0.4; // nobody finds anything before that
const HANG = 0.13; // for so long somebody hangs in the air before they notice
const STROKE = 0.33; // one stroke with the pickaxe, about
const FLY = 0.4; // how long a gem is in the air
const TALL = 32; // from the feet to the bottom of the cart that hangs above
const CART = 17; // how high that is
const REACH = 41; // from the feet to the top of a raised pickaxe, and a bit of air

/** What flies about in which layer. */
const CHIPS = {
  soil: ["#b98350", "#7f512f", "#8fcf4d"],
  clay: ["#e2a06c", "#ad6940"],
  sand: ["#f0d59c", "#c29a5e"],
  slate: ["#c3d2d8", "#8da2ad", "#6f8593"],
  crystals: ["#cdb6e4", "#9a80bd", "#7a639d"],
  embers: ["#cf8a6e", "#985a4c", "#ffb04d"],
};

/** Work out who digs when, how deep it goes, and where the camera is. */
function planDig({ W, H, cast, round }) {
  const n = cast.length;
  const seconds = playTime(cast) / 1000;
  const idle = cast.every((a) => a.to === a.from);
  const seed = cast.reduce((sum, a) => (sum * 7 + a.from * 3 + a.to + 500) % 9973, round * 13 + n);
  const luck = (k) => dice(seed, k);
  const most = Math.max(1, ...cast.flatMap((a) => [a.from, a.to]));
  const level = (score) => clamp(score / most, -0.1, 1);

  const column = W / n;
  const wide = clamp(Math.round(column * 0.68) | 1, 19, 23);
  const miners = cast.map((a, i) => {
    const late = n > 1 ? (n - 1 - i) / (n - 1) : 0; // the leader comes last (as in machine.js)
    const begin = late * 0.4 * seconds;
    const long = (n > 1 ? 0.6 : 1) * seconds;
    const points = Math.round(a.to - a.from);
    // (fewer and bigger ones for those who dig first: they have to get down there before)
    const few = begin < FIRST ? 1 / (1 - (1 - (FIRST - begin) / long) ** 1.5) : Infinity;
    const steps =
      points < 0 ? Math.min(3, -points) : Math.min(glyphsForDelta(points, 8), Math.floor(Math.min(few, long / STROKE)));
    return {
      ...{ a, i, late, begin, long, steps },
      x: Math.round((i + 0.5) * column),
      lamp: wearsHat("farm", a.emoji) ? 11 : 9, // on their hat, or, if they have none, on their head
      sinks: points > 0,
      floats: points < 0,
      wins: !idle && a.to === cast[0].to,
      /** The moments when something happens: a stone breaks, or a gem is gone. */
      when: Array.from({ length: steps + 1 }, (_, k) => begin + long * (steps ? 1 - (1 - k / steps) ** (2 / 3) : 0)),
      /** How much of the way through this round is behind them. */
      way: (now) => 1 - (1 - clamp((now - begin) / long, 0, 1)) ** 1.5,
    };
  });

  // As deep as possible, but nobody may get out of sight on the way, and in the end the cave has to be in it as well.
  const levelAt = (m, now) => level(m.a.from) + (level(m.a.to) - level(m.a.from)) * m.way(now);
  let spread = 0.01;
  for (let k = 0; k <= 24; k++) {
    const all = miners.map((m) => levelAt(m, (k / 24) * seconds));
    spread = Math.max(spread, Math.max(...all) - Math.min(...all));
  }
  const lowest = Math.min(...cast.map((a) => level(a.to)));
  const deep = Math.round(
    clamp(Math.min((H - TALL - 30) / spread, (H - REACH - ROOF - CAVE) / Math.max(0.01, 1 - lowest)), 40, H * 2.2),
  );
  const at = strata(deep);
  const summit = miners[0].x;
  const heap = clamp(column * 0.8, 24, 46);
  const high = heapOf(W, summit, heap);
  for (const m of miners) {
    m.from = BASE + level(m.a.from) * deep;
    m.to = BASE + level(m.a.to) * deep;
    m.fall = 0.4 + (0.2 * m.from) / H;
    // they jump one after the other, the leader last (just when the camera goes down), but in time for their first stone
    const turn = m.late * Math.min(0.6, 0.05 + n * 0.15) - 0.35;
    m.jump = Math.min(turn, (m.steps ? m.when[1] : Infinity) - 0.1 - m.fall - HANG);
    m.gold = at.end - high(m.x) + 1;
  }

  /** The upper edge of the screen while they dig: everybody is in sight, and there is more room below than above. */
  const digging = (now) => {
    let [top, bottom] = [Infinity, -Infinity];
    for (const m of miners) {
      const y = BASE + levelAt(m, now) * deep;
      top = Math.min(top, y - TALL - CART + 5);
      bottom = Math.max(bottom, y + 16);
    }
    return Math.min(top - (H - bottom + top) * 0.34, at.end - H);
  };
  const cameraAt = (now) => {
    const rush = clamp((now - DIVE) / RUSH, 0, 1);
    const down = rush < 0.5 ? 4 * rush ** 3 : 1 - (2 - 2 * rush) ** 3 / 2;
    const dig = digging(clamp(now, 0, seconds));
    const last = idle ? 0 : smooth(seconds * 0.7, seconds, now) * 0.45 + smooth(seconds, seconds + 0.5, now) * 0.55;
    const y = dig + (at.end - H - dig) * last;
    return { down, y };
  };
  return { n, seconds, idle, luck, column, wide, miners, deep, at, summit, heap, high, cameraAt };
}

/** How long a fall of that many pixels takes. */
const dropTime = (d) => Math.max(0.1, Math.sqrt(Math.abs(d) / 620));

/** How deep somebody's feet are, once they have arrived below. */
function depthAt(m, now) {
  if (!m.steps || now < m.when[1]) return m.from;
  let k = m.steps;
  while (now < m.when[k]) k--;
  const step = (m.to - m.from) / m.steps;
  const f = clamp((now - m.when[k]) / (m.sinks ? dropTime(step) : 0.5), 0, 1);
  return m.from + step * (k - 1 + (m.sinks ? f * f : f * f * (3 - 2 * f)));
}

/** How long somebody falls from the last rock to the gold. */
const plunge = (m, seconds) => Math.sqrt((m.gold - depthAt(m, seconds + HANG)) / 420);

/** How deep their feet are from the first moment to the last. */
function feetAt(m, now, seconds) {
  const fell = now - m.jump - HANG;
  if (fell < 0) return 0;
  if (fell < m.fall) return m.from * (fell / m.fall) ** 1.9;
  if (!m.wins || now < seconds + HANG) return depthAt(m, now);
  // through the last rock, and a few bounces on the gold
  const from = depthAt(m, seconds + HANG);
  const since = now - seconds - HANG;
  const down = plunge(m, seconds);
  if (since < down) return from + (m.gold - from) * (since / down) ** 2;
  const hop = (since - down) / 0.3;
  return m.gold - Math.abs(Math.sin(Math.min(hop, 3) * Math.PI)) * (hop < 1 ? 9 : hop < 2 ? 4 : 1.5);
}

/** A picture that is painted when it is needed, or ahead of that while there is time. */
const lazy = (paint) => {
  let picture;
  return () => (picture ??= paint());
};

/** Dig. */
function openMine({ W, H, snap, fx, cast, round, sound }) {
  const night = document.documentElement.classList.contains("dark");
  const where = night ? "night" : "day";
  const day = dayOf(round, night);
  const plan = planDig({ W, H, cast, round });
  const { n, seconds, idle, luck, column, wide, miners, deep, at, summit, heap, high, cameraAt } = plan;
  const sky = Math.round(clamp(H * 0.36, 50, 130));
  const half = (wide - 1) / 2;

  // The meadow is painted right away, and the earth below it while everybody is still up there.
  let spots = [];
  const earth = createEarth({
    ...{ W, sky, deep, night },
    furnish: (ctx) => (spots = furnishEarth(ctx, { W, sky, deep, day, round, summit, wide: heap })),
  });
  earth.work(Math.ceil(sky / 16) + 1);
  const pictures = ["lit", "dark"].map((which) => [which, earth[which].getContext("2d")]);
  const veil = makeCanvas(W, H + 1);
  const vc = veil.getContext("2d");
  const reach = Math.round(clamp(column * 0.95, 27, 42));
  const lights = [paintLight(reach), paintLight(reach + 1.6)];
  const small = paintLight(17);
  const shine = paintShine(13);

  const river = paintRiver(W + 64, at.river[1] - at.river[0]);
  const waters = { lit: () => river, dark: lazy(() => unlit(river, where)) };
  const fish = paintFish();
  const size = clamp((W * 0.56) / 130, 0.62, 1.05);
  const dragon = { ...paintDragon(size), x: Math.round(W - 130 * size - Math.min(8, W * 0.02)), breath: 0 };
  dragon.y = at.end - dragon.body.height + 1;
  dragon.dark = [dragon.body, dragon.heads[0]].map((part) => lazy(() => unlit(part, "cave")));
  // the front of the light that floods the cave: to the left and to the right, and up into the rock
  const fray = paintFray(32, ROOF + CAVE, (x) => (x < 16 ? x + 0.5 : 31.5 - x) / 16);
  const roof = paintFray(W, ROOF, (x, y) => ((y + 0.5) / ROOF) ** 1.4);
  const front = paintFrontGold(W, 11);
  const frontDark = lazy(() => unlit(front, "cave"));
  const tail = layTail();
  const tower = paintTower(day);
  const hill = paintHill(day);
  const colors = miners.map((m) => m.a.color);
  const hatches = paintHatches(colors, wide, day, column < wide + 14);
  const air = createAir(day, { W, H: sky, snap });
  const props = { lamp: paintLamp(), gems: paintGems(), ring: paintRing(), bat: paintBat(), cracks: paintCracks() };
  const mole = { ...planMole(), dig: paintMole(), ...paintMoleFace(), at: W + 20, bored: W };
  const lodgers = moveIn();
  const snores = paintSnores();
  // what differs from evening to evening: who finds something odd, who has a hen in the cart, who sits on the gold
  const odd = { who: Math.floor(luck(11) * n), what: paintOdds()[Math.floor(luck(12) * 4)] };
  const hen = { who: Math.floor(luck(13) * n), poses: paintHen() };
  const king = mole.kings[luck(14) < 0.5 ? 0 : 1];
  const rope = makeCanvas(2, H + 8);
  for (let y = 0; y < rope.height; y++) {
    box(rope.getContext("2d"), 0, y, 2, 1, "#9a7648");
    box(rope.getContext("2d"), (y >> 1) % 2, y, 1, 1, "#ecd09a");
  }

  for (const m of miners) {
    const album = {};
    Object.assign(m, {
      cut: 0, // down to which row their shaft is there
      strokes: 0,
      shaft: { x: m.x - half, w: wide },

      cart: paintCart(m.a.color),
      flag: paintFlag(m.a.color),
      kind: Math.floor(luck(m.i * 5 + 2) * 5),
      odd: m.i === odd.who && m.sinks && m.steps > 1 ? 1 + Math.floor(luck(15) * (m.steps - 1)) : 0,
      shot: (pose) => (album[pose] ??= paintDigger(m.a.color, pose)),
    });
    m.a.steps = m.steps;
  }
  // painted ahead, one with every frame: first what is needed first
  const poses = (names) => names.flatMap((pose) => miners.map((m) => () => m.shot(pose)));
  const ahead = [...poses(["fall"]), waters.dark, ...tail.poses, ...dragon.dark, frontDark, ...poses(POSE_NAMES)];

  const show = { now: null, clock: 0, over: 0, broken: false, spoke: {}, cam: null, speed: 0, top: 0, far: 0 };

  /** A sound, but not again and again. */
  const speak = (kind, pause) => {
    if (show.clock - (show.spoke[kind] ?? -9) < pause) return;
    show.spoke[kind] = show.clock;
    sound(kind);
  };

  /** The tail comes down from the ceiling of the cave and winds through the warm stone, to where the leader digs. */
  function layTail() {
    const [x1, y1] = [dragon.x + dragon.root[0], at.end - 56 * size + 4];
    const x0 = summit + half + 8;
    const top = Math.round(at.embers - 6);
    const room = at.cave - ROOF - at.embers;
    const mid = at.embers + room * 0.5 - top;
    const w = Math.round(x1 - x0 + 34);
    const h = Math.round(y1 - top + 14);
    const swing = Math.min(room * 0.3, 16);
    return {
      ...{ x: x0 - 12, y: top },
      poses: [0, 1, -1].map((flick) =>
        lazy(() => {
          const points = [
            [w - 22, h + 2],
            [w - 18, mid + swing],
            [w - 34, mid - swing * 0.7],
            ...[0.66, 0.42, 0.24].map((f, k) => [w * f, mid + (k % 2 ? -swing : swing * 0.8)]),
            [24, mid + swing * 0.3 - flick * 3],
            [12, mid - flick * 7],
          ];
          const lit = paintTail(w, h, points, clamp(room * 0.17, 3.4, 7) * Math.max(0.8, size));
          return { lit, dark: unlit(lit, where) };
        }),
      ),
    };
  }

  /** The mole digs from one side to the other, over everybody's head, and stops on one of them to take a bow. */
  function planMole() {
    const [begin, end] = idle ? [0.25, 2] : [seconds * 0.3, seconds * 0.76];
    const bow = Math.floor(luck(4) * n);
    const pause = idle ? 0 : Math.min(0.6, seconds * 0.09);
    const speed = (W + 34) / (end - begin - pause);
    const reached = (x) => begin + (W + 17 - x) / speed + (x < miners[bow].x ? pause : 0);
    const stops = miners.map((m) => [m.x, depthAt(m, reached(m.x)) - DIGGER.face - m.lamp]);
    const heights = [[W + 20, stops[n - 1][1] - 5], ...stops.toReversed(), [-20, stops[0][1] + 9]];
    return {
      ...{ begin, end, bow },
      xAt(now) {
        const free = W + 17 - speed * (now - begin);
        const hold = miners[bow].x;
        return free > hold ? free : Math.min(hold, free + speed * pause);
      },
      /** Where its feet are at x. */
      yAt(x) {
        let k = 1;
        while (k < heights.length - 1 && x < heights[k][0]) k++;
        const [[x0, y0], [x1, y1]] = [heights[k - 1], heights[k]];
        return y0 + (y1 - y0) * smooth(0, 1, (x - x0) / (x1 - x0));
      },
    };
  }

  /** Little neighbours live between the shafts, where nothing gets in their way: river, crystals, mole, each other. */
  function moveIn() {
    const homes = paintLodgers().map(({ picture, eyes }) => ({ lit: picture, dark: unlit(picture, where), eyes }));
    const found = [];
    for (let k = 0; k < 24 && found.length < Math.min(6, n + 2); k++) {
      const [far, low] = [(k * 0.755 + luck(30)) % 1, (k * 0.57 + luck(31)) % 1]; // (steps that spread them well)
      const gap = n > 1 ? 1 + Math.floor(far * (n - 1)) : 0.25 + (k % 2) * 0.5;
      const x = Math.round(gap * column + (luck(40 + k) - 0.5) * Math.max(0, column - wide - 20));
      const y = Math.round(BASE + 12 + low * (at.embers - BASE - 26));
      if (y > at.river[0] - 14 && y < at.river[1] + 4) continue;
      if (Math.abs(y + 14 - mole.yAt(x)) < 16) continue;
      const taken = [...spots, ...found.map((one) => [one.x, one.y + 5])];
      if (taken.some(([sx, sy]) => Math.abs(sx - x) < 15 && Math.abs(sy - y - 5) < 15)) continue;
      found.push({ ...homes[(found.length + Math.floor(luck(32) * 3)) % 3], x, y });
    }
    return found;
  }

  /* ---- what flies about (it stays behind when the camera goes down) ---- */

  const layerOf = (y) =>
    CHIPS[
      y < 19 ? "soil" : y < 51 ? "clay" : y < BASE - 5 ? "sand" : y < at.crystals ? "slate" : y < at.embers ? "crystals" : "embers" // prettier-ignore
    ];
  /** Splinters fly from a pickaxe; x/y is on the screen, `row` in the earth. */
  const splinter = (x, y, row, count, power = 60) => {
    const colors = layerOf(row);
    for (let k = 0; k < count; k++)
      fx.add({
        x: x + between(-2, 2),
        y: y - 1,
        vx: between(-1, 1) * power * 0.7,
        vy: -power * between(0.5, 1.35) - show.speed,
        g: 260,
        life: between(0.25, 0.5),
        size: Math.random() < 0.45 ? 2 : 1,
        color: oneOf(colors),
      });
  };
  const puff = (x, y, color = "#c9b39a", wide = 7) =>
    fx.add({
      x: x + between(-wide, wide),
      y: y - 1,
      vx: between(-12, 12),
      vy: between(-9, -2) - show.speed,
      life: between(0.3, 0.7),
      size: 2,
      grow: 5,
      alpha: 0.4,
      color,
    });
  const drops = (x, y, count) => {
    for (let k = 0; k < count; k++)
      fx.add({
        x: x + between(-6, 6),
        y,
        vx: between(-24, 24),
        vy: -between(24, 62) - show.speed,
        g: 190,
        life: between(0.3, 0.6),
        size: 1,
        color: oneOf(["#c9f3f2", "#7fd3e0", "#46a6c9"]),
      });
  };

  const coins = (x, y) => {
    for (let k = 0; k < 22; k++)
      fx.add({
        x: x + between(-8, 8),
        y,
        vx: between(-46, 46),
        vy: -between(40, 118),
        g: 250,
        life: between(0.4, 0.95),
        size: Math.random() < 0.6 ? 2 : 1,
        color: oneOf(["#fff2a8", "#ffd34e", "#ffd34e", "#e8a733"]),
      });
  };

  /* ---- the earth and its light ---- */

  /** Shafts get deeper as their miners do, but only where there is something painted already. */
  const digShafts = (now) => {
    const ready = earth.ready();
    for (const m of miners) {
      const floor = m.floats || now < 0 ? m.from : depthAt(m, now);
      const to = Math.min(ready, Math.round(floor));
      if (to <= m.cut) continue;
      for (const [which, ctx] of pictures) carve(ctx, m.shaft, m.cut, to, which, at.river);
      m.cut = to;
    }
  };
  /** The last rock gives way. */
  const breakThrough = () => {
    for (const m of miners) {
      if (!m.wins) continue;
      for (const [which, ctx] of pictures) {
        carve(ctx, m.shaft, m.cut, at.cave - ROOF, which, at.river);
        for (let y = at.cave - ROOF; y < at.cave + 5; y++) {
          const ragged = ((y * 7) % 3) - 1;
          box(ctx, m.x - half - 1 + ragged, y, wide + 1 + (y % 2), 1, which === "lit" ? "#ffeeb4" : "#211a34");
        }
      }
      m.cut = at.cave;
    }
  };

  /** When the fish swims past behind the boards of a shaft, its lamp shines through the gaps between them. */
  const drawGaps = (ctx, m, h, y) => {
    ctx.fillStyle = "rgb(157 238 245 / 0.36)";
    for (let row = 4; row < h; row += 5)
      for (const reach of [15, 11, 7]) {
        const far = Math.sqrt(Math.max(0, reach * reach - (row - 5) ** 2));
        const from = Math.round(Math.max(m.x - half + 1, fish.x - far));
        const to = Math.round(Math.min(m.x + half, fish.x + far));
        if (to > from) ctx.fillRect(from, y + row, to - from, 1);
      }
  };
  /** The river goes through everything but the shafts, which are boarded up there. */
  const drawRiver = (ctx, which, now, top) => {
    const [r0, r1] = at.river;
    if (r0 - top > H || r1 < top) return;
    ctx.drawImage(waters[which](), -((((now + 2) * 13) % 64) | 0), r0 - top);
    const swum = (luck(6) * 0.6 + 0.7) * W - (now + 2) * 15;
    const x = Math.round((((swum + 30) % (W + 60)) + W + 60) % (W + 60)) - 30;
    fish.x = x + 2;
    fish.y = Math.round(r0 + 1 + Math.sin(now * 2) * 1.2);
    ctx.drawImage(fish[Math.floor(now * 5 + 20) & 1], x, fish.y - top);
    for (const m of miners) {
      const h = Math.min(r1, m.cut) - r0;
      if (h <= 0) continue;
      ctx.drawImage(earth[which], m.x - half, r0 + sky, wide, h, m.x - half, r0 - top, wide, h);
      if (which === "dark") drawGaps(ctx, m, h, r0 - top);
      // not all the way through yet: then there is a floor to stand on
      if (m.cut < r1) for (const k of [0, 1]) box(ctx, m.x - half, r0 + h + k - top, wide, 1, TIMBER[which][k ? 3 : 1]);
    }
  };
  const flinch = (now) => {
    // the tail doesn't like to be woken
    const near = miners[0];
    if (idle || now > seconds || depthAt(near, now) < at.embers) return Math.sin(now * 0.9) > 0.8 ? 1 : 0;
    return near.struck > now - 0.14 ? (near.strokes % 2 ? 1 : 2) : 0;
  };
  const drawTail = (ctx, which, now, top) => {
    if (tail.y - top < H) ctx.drawImage(tail.poses[flinch(now)]()[which], tail.x, tail.y - top);
  };
  const drawLodgers = (ctx, which, t, top) => {
    for (const one of lodgers) {
      const [x, y] = [one.x - 6, one.y - top];
      if (y < -10 || y > H) continue;
      ctx.drawImage(one[which], x, y);
      // all there is to see of them without a lamp are their eyes, which they close now and then
      if (which === "lit" || (t * 0.45 + one.x * 0.37) % 1 > 0.94) continue;
      const [left, right, row] = one.eyes;
      for (const eye of [left, right]) {
        box(ctx, x + eye, y + row, 2, 2, "#ffe9a8");
        box(ctx, x + eye + 1, y + row + 1, 1, 1, "#2b1a1c");
      }
    }
  };
  const drawCave = (ctx, which, now, top) => {
    if (at.cave - top > H) return;
    const lit = which === "lit";
    const rise = Math.sin(now * 1.9) > 0.2 ? 1 : 0; // breathing
    const since = now - seconds;
    const mood = idle || since < 0.42 ? 0 : since < 1 ? 1 : 2;
    ctx.drawImage(lit ? dragon.body : dragon.dark[0](), dragon.x, dragon.y - top - rise);
    ctx.drawImage(lit ? dragon.heads[mood] : dragon.dark[1](), dragon.x, dragon.y - top - (mood ? 1 : 0));
    ctx.drawImage(lit ? front : frontDark(), 0, at.end - 11 - top);
  };

  /** Everything the lamps shine on, on top of the earth in the dark. */
  const drawLit = (ctx, now, t, top) => {
    vc.globalCompositeOperation = "source-over";
    vc.clearRect(0, 0, W, H + 1);
    if (fish.y) {
      const y = fish.y - 14 - top;
      vc.drawImage(small, fish.x - 17, y);
      for (const m of miners) if (m.cut > at.river[0]) vc.clearRect(m.x - half, y, wide, 36);
    }
    for (const m of miners) {
      const mask = lights[Math.sin(t * 11 + m.i * 2.4) + Math.sin(t * 7.3 + m.i) > 0.6 ? 1 : 0];
      vc.drawImage(mask, Math.round(m.x - mask.width / 2), Math.round(m.y - 11 - mask.height / 2) - top);
    }
    if (mole.on) vc.drawImage(small, Math.round(mole.at) - 22, Math.round(mole.y) - 30 - top);
    // (that thin, the rock isn't: no lamp shines into the cave)
    const cave = at.cave - ROOF - top;
    if (cave < H) vc.clearRect(0, cave + ROOF - 1, W, H);
    const since = now - seconds;
    if (!idle && since > 0) {
      // light floods the cave, and some of it gets up into the shaft
      vc.fillStyle = "#fff";
      const far = 14 + W * 1.25 * smooth(0, 0.5, since) ** 1.4;
      show.far = far;
      for (let y = 0; y < ROOF + CAVE; y++) {
        const side = Math.round(Math.sqrt(Math.max(0, far * far - (y - 24) ** 2)));
        if (y < ROOF) {
          const [x0, x1] = [Math.max(0, summit - side), Math.min(W, summit + side)];
          vc.drawImage(roof, x0, y, x1 - x0, 1, x0, cave + y, x1 - x0, 1);
          continue;
        }
        vc.fillRect(summit - side, cave + y, side * 2, 1);
        if (since > 0.5) continue;
        vc.drawImage(fray, 0, y, 16, 1, summit - side - 16, cave + y, 16, 1);
        vc.drawImage(fray, 16, y, 16, 1, summit + side, cave + y, 16, 1);
      }
      for (const m of miners)
        if (m.wins)
          for (let k = 0; k < 5; k++) {
            vc.globalAlpha = clamp(since * 5, 0, 1) * (0.9 - k * 0.17);
            vc.fillRect(m.x - half, cave - 14 * (k + 1), wide, 14);
          }
      vc.globalAlpha = 1;
    }
    vc.globalCompositeOperation = "source-in";
    vc.drawImage(earth.lit, 0, -top - sky);
    vc.globalCompositeOperation = "source-atop";
    drawRiver(vc, "lit", now, top);
    drawTail(vc, "lit", now, top);
    drawLodgers(vc, "lit", t, top);
    // lamps make everything a little warmer
    vc.fillStyle = "rgb(255 170 60 / 0.15)";
    vc.fillRect(0, 0, W, since > 0 ? cave + ROOF : H + 1);
    drawCave(vc, "lit", now, top);
    ctx.drawImage(veil, 0, 0);
  };

  /** Something glitters here and there. */
  const drawGlints = (ctx, t, top) => {
    spots.forEach(([x, y, color], k) => {
      const row = Math.round(y - top);
      const s = Math.sin(t * 1.6 + k * 2.4);
      if (row < 0 || row > H || s < 0.78) return;
      const X = Math.round(x);
      ctx.fillStyle = color;
      ctx.fillRect(X, row, 1, 1);
      if (s < 0.93) return;
      ctx.fillRect(X - 1, row, 3, 1);
      ctx.fillRect(X, row - 1, 1, 3);
    });
  };

  /* ---- up on the meadow ---- */

  const drawMeadow = (ctx, now, t, top) => {
    if (top > 2) return;
    const x = Math.round(W * 0.3);
    ctx.drawImage(tower.tower, x, -53 - top);
    const turn = Math.floor(t * (now > -0.35 ? 22 : 8)) & 3;
    ctx.drawImage(tower.wheels[turn], x + tower.hub[0] - 9, -53 + tower.hub[1] - 9 - top);
    for (const m of miners) ctx.drawImage(hatches.frames[m.i], m.x - (hatches.frames[m.i].width >> 1), -31 - top);
    // the mole wants to see this: from its hill, or, if there is no room for one, from the top of two frames
    const spot = Math.round(miners[Math.floor((n - 1) / 2)].x + (n > 1 ? column / 2 : 34));
    const room = n < 2 || column - hatches.frames[0].width > 12;
    if (room) ctx.drawImage(hill, spot - 14, -12 - top);
    const foot = (room ? -7 : -27) - top;
    ctx.save();
    ctx.beginPath();
    ctx.rect(spot - 8, foot - 20, 17, 20);
    ctx.clip();
    ctx.drawImage(mole.plain[now > -0.05 ? 1 : 0], spot - 7, foot - Math.round(smooth(-0.6, -0.4, now) * 14));
    ctx.restore();
  };
  const drawDoors = (ctx, now, top) => {
    if (top > 14) return;
    for (const m of miners) ctx.drawImage(hatches.doors[now > m.jump ? 1 : 0], m.x - half - 2, -2 - top);
  };
  /** Blossoms, leaves or snow: it falls in front of everybody (mist stays behind them), but not into the earth. */
  const drawAir = (ctx, t, top) => {
    if (top > -3) return;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, -3 - top);
    ctx.clip();
    ctx.translate(0, -sky - top);
    air(ctx, t);
    ctx.restore();
  };

  /* ---- the miners ---- */

  /** What somebody does at this moment: a pose, turned around or not. */
  const act = { pose: "stand", flip: false };
  const actOf = (m, now, t) => {
    act.flip = false;
    const say = (pose) => {
      act.pose = pose;
      return act;
    };
    if (now < m.jump) return say("stand");
    if (now < m.jump + HANG + m.fall) return say("fall");
    const landed = m.jump + HANG + m.fall;
    if (now < landed + 0.12) return say("pull");
    if (now >= seconds && !idle) {
      if (m.floats && !m.wins) return say("float");
      if (m.wins && now < seconds + 0.55) return say("fall");
      if (m.sinks || m.wins) return say(Math.floor(t * 5 + m.i * 0.7) % 3 ? "cheer" : "fall");
      return say("stand");
    }
    if (m.floats && now > m.when[1]) return say("float");
    if (!m.sinks || now < m.begin) return say("stand");
    if (now >= m.when[m.steps]) return say(now < m.when[m.steps] + 0.7 ? "cheer" : "stand");
    let k = 0;
    while (now >= m.when[k + 1]) k++;
    const drop = k ? dropTime((m.to - m.from) / m.steps) : 0;
    const from = Math.max(m.when[k], landed + 0.12) + drop;
    if (now < from) return say(drop > 0.17 ? "fall" : "hit");
    // so many strokes until the stone breaks
    const long = m.when[k + 1] - from;
    const strokes = Math.max(1, Math.round(long / STROKE));
    const at = clamp((now - from) / long, 0, 0.9999) * strokes;
    const f = at % 1;
    const nth = Math.floor(at) + k;
    act.flip = (nth + (f < 0.24 ? 1 : 0)) % 2 === 1; // from the left and from the right in turns
    const stroke = k * 10 + Math.floor(at + 0.08);
    if (stroke !== m.stroke) {
      if (m.stroke !== undefined && stroke > m.stroke) strike(m, now, act.flip);
      m.stroke = stroke;
    }
    if (f < 0.12) return say("hit");
    if (f < 0.24) return say("pull");
    if (f < 0.4) return say("lift");
    if (f < 0.62) return say("up");
    if (f < 0.86) return say("high");
    return say(f < 0.92 ? "swing" : "hit");
  };
  /** The pickaxe hits the stone. */
  const strike = (m, now, flip) => {
    m.strokes++;
    m.struck = now;
    const y = m.y - show.top;
    if (y < 0 || y > H + 6) return;
    splinter(m.x + (flip ? 8 : -8), y, m.y, 4);
    if (Math.random() < 0.5) puff(m.x, y);
    speak("shatter", 0.42);
  };

  /** What the k-th stone (from 1 on) had in it. */
  const loot = (m, k) => (k === m.odd ? odd.what : props.gems[(m.kind + (k - 1) * 2) % 5]);

  /** From the frame in the meadow she flutters into the cart, and there she sits on the gems as if they were eggs. */
  const drawHen = (ctx, m, now, top, nest, startled) => {
    const f = smooth(m.jump + 0.25, m.jump + 0.6, now);
    const perch = -42 - top;
    const y = Math.round(perch + (nest - perch) * f - Math.sin(f * Math.PI) * 9);
    const flaps = startled || (f > 0 && f < 1);
    ctx.drawImage(hen.poses[flaps && Math.floor(now * 15) & 1 ? 1 : 0], m.x - 6, y);
    if (flaps && Math.random() < 0.2)
      fx.add({
        x: m.x + between(-7, 7),
        y: y + 8,
        vx: between(-14, 14),
        vy: between(-14, 6) - show.speed,
        g: 16,
        life: between(0.5, 1),
        size: Math.random() < 0.4 ? 2 : 1,
        color: "#fffaf0",
      });
  };

  const drawCart = (ctx, m, now, top) => {
    const last = m.when[m.steps];
    const lag = feetAt(m, Math.min(now, seconds) - 0.13, Infinity);
    let y = Math.max(-21, lag - TALL - CART);
    // room for the mole
    if (mole.on) y -= 17 * smooth(22, 9, Math.abs(mole.at - m.x));
    // full? then up with it
    const gone = m.sinks ? now - last - FLY - 0.35 : -1;
    if (gone > 0) y -= 34 * gone + 170 * gone * gone;
    const Y = Math.round(y - top);
    if (Y < -40) return;
    const X = m.x - 9;
    const long = Math.min(rope.height, Y + 1, Math.round(y + 24));
    if (long > 0) ctx.drawImage(rope, 0, 0, 2, long, m.x, Y + 1 - long, 2, long);
    ctx.drawImage(m.cart.back, X - 1, Y);
    let got = 0;
    while (got < m.steps && m.sinks && now > m.when[got + 1] + FLY) got++;
    if (m.floats) got = 3 - m.when.filter((moment, k) => k && now > moment).length;
    for (let k = 0; k < got; k++) {
      const thing = loot(m, k + 1);
      ctx.drawImage(thing, X + [0, 9, 5, 2, 8, 0, 9, 4][k], Y + [12, 12, 10, 8, 8, 6, 6, 4][k] - thing.height);
    }
    if (m.i === hen.who && !m.floats) {
      const startled = gone > 0 || (got && now - m.when[got] - FLY < 0.35) || (mole.on && Math.abs(mole.at - m.x) < 15);
      drawHen(ctx, m, now, top, Y - 4 - (got && Math.min(9, 3 + got)), startled);
    }
    ctx.drawImage(m.cart.front, X, Y + 8);
    m.mouth = y + 7;
  };

  /** The gem of the last stone is on its way up. */
  const drawGem = (ctx, m, now, top) => {
    if (!m.sinks || now < m.when[1]) return;
    let k = m.steps;
    while (now < m.when[k]) k--;
    const f = (now - m.when[k]) / FLY;
    if (f > 1) return;
    const from = m.from + ((m.to - m.from) * (k - 1)) / m.steps - 3;
    const side = k % 2 ? 1 : -1;
    const x = m.x + side * (3 + 8 * Math.sin(f * Math.PI));
    const y = from + (m.mouth - from) * f - Math.sin(f * Math.PI) * 13;
    const X = Math.round(x) - 4;
    const Y = Math.round(y - top) - 4;
    ctx.drawImage(loot(m, k), X, Y);
    if (f < 0.75) {
      const s = 1 + Math.round(2 * Math.sin((f / 0.75) * Math.PI));
      ctx.fillStyle = "#fffbe6";
      ctx.fillRect(X + 2 - s, Y + 2, s * 2 + 1, 1);
      ctx.fillRect(X + 2, Y + 2 - s, 1, s * 2 + 1);
    }
  };

  /** Water has run in: it lifts somebody up, and a bat has their gem. */
  const drawWater = (ctx, m, now, t, top) => {
    const since = now - m.when[1];
    if (since < 0) return;
    const y = Math.round(m.y - 7 - top);
    const foot = Math.round(m.from - top);
    if (m.wins && now > seconds) return;
    ctx.fillStyle = "rgb(58 150 196 / 0.62)";
    ctx.fillRect(m.x - half, y, wide, Math.max(0, foot - y));
    ctx.fillStyle = "#c9f3f2";
    for (let k = 0; k < wide; k++)
      if (Math.sin(k * 0.8 + t * 5) > -0.35)
        ctx.fillRect(m.x - half + k, y + (Math.sin(k * 0.55 - t * 4) > 0 ? 0 : 1), 1, 1);
    for (let k = 0; k < 3; k++) {
      const f = (t * 0.7 + k * 0.37) % 1;
      const by = foot - 2 - f * (foot - y - 4);
      if (foot - y > 9) box(ctx, m.x - half + 3 + ((k * 7 + m.i * 3) % (wide - 6)), by, 1, 1, "#a8e4ec");
    }
  };
  const drawBat = (ctx, m, now, t, top) => {
    for (let k = 1; k <= m.steps; k++) {
      const f = now - m.when[k];
      if (f < -0.55 || f > 1.1) continue;
      const far = Math.abs(f) ** 1.3;
      const x = Math.round(m.x + Math.sin(f * 8 + k) * Math.min(7, 2 + far * 12));
      const y = Math.round((m.mouth ?? 0) - 7 - far * 92 - top);
      ctx.drawImage(props.bat[[0, 1, 2, 1][Math.floor(t * 15 + k) & 3]], x - 6, y - 6);
      if (f > 0) ctx.drawImage(props.gems[(m.kind + (3 - k) * 2) % 5], x - 4, y + 4);
    }
  };

  const drawMiner = (ctx, m, now, t, top) => {
    const { pose, flip } = actOf(m, now, t);
    const picture = m.shot(pose);
    const bob =
      pose === "float"
        ? Math.round(Math.sin(t * 3 + m.i))
        : pose === "stand" && Math.sin(t * 4 + m.i * 2) > 0.5
          ? 1
          : 0;
    const pressed = mole.on && Math.abs(mole.at - m.x) < 6 ? 2 : 0;
    const foot = Math.round(m.y - top);
    if (foot < -4 || foot > H + 60) return;
    const y = foot - DIGGER.face + nodOf(pose) + bob + pressed;
    const [ox, oy] = [m.x - DIGGER.x, foot - DIGGER.foot + (pose === "float" ? bob : 0)];
    const turned = (part) => {
      if (!flip) return ctx.drawImage(part, ox, oy);
      ctx.save();
      ctx.translate(m.x * 2 + 1, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(part, ox, oy);
      ctx.restore();
    };
    ctx.drawImage(shine, m.x - 13, y - m.lamp - 10);
    if (pose === "float") ctx.drawImage(props.ring.back, m.x - 14, foot - 20 + bob);
    turned(picture.back);
    m.a.face(ctx, m.x + 0.5, y + 0.5, t);
    ctx.drawImage(props.lamp, m.x - 2, y - m.lamp);
    if (pose === "float") ctx.drawImage(props.ring.front, m.x - 14, foot - 20 + bob);
    turned(picture.front);
  };

  /** Dust that drifts through the light. */
  const drawDust = (ctx, m, t, top) => {
    ctx.fillStyle = "#ffeec0";
    for (let k = 0; k < 4; k++) {
      const f = (t * (0.1 + k * 0.03) + k * 0.31 + m.i * 0.17) % 1;
      ctx.globalAlpha = Math.sin(f * Math.PI) * 0.7;
      const x = m.x + Math.sin(k * 2.3 + m.i + f * 3) * (half - 2);
      ctx.fillRect(Math.round(x), Math.round(m.y - 4 - f * 34 - top), 1, 1);
    }
    ctx.globalAlpha = 1;
  };

  /** The mole on its way: through the rock, and over people's heads. */
  const drawMole = (ctx, now, t, top) => {
    mole.on = now > mole.begin && now < mole.end;
    if (!mole.on) return;
    mole.at = mole.xAt(now);
    mole.y = mole.yAt(mole.at);
    const x = Math.round(mole.at);
    const inShaft = miners.find((m) => Math.abs(m.x - x) <= half + 1);
    // the tunnel behind it
    for (const end = Math.max(0, x - 7); mole.bored > end; ) {
      const i = --mole.bored;
      if (miners.some((m) => Math.abs(m.x - i) <= half + 1)) continue;
      for (const [which, pc] of pictures) bore(pc, i, Math.round(mole.yAt(i)) - 9, 1, which);
    }
    const bows = mole.at === miners[mole.bow].x;
    const hop = inShaft && !bows ? Math.round(3 * Math.cos(((x - inShaft.x) / half) * 1.5)) : 0;
    const foot = Math.round(mole.y - top) - hop;
    if (bows) {
      const jig = Math.floor(t * 7) & 1;
      ctx.drawImage(mole.plain[1], x - 7, foot - 13 - jig * 2);
      speak("sparkle", 9);
      return;
    }
    ctx.drawImage(mole.dig[Math.floor(t * 18) & 3], x - 17, foot - 20);
    // (if the river is in the way, it swims)
    const swims = mole.y > at.river[0] + 3 && mole.y - 17 < at.river[1];
    if (!inShaft && Math.random() < 0.6) swims ? drops(x - 11, foot - 9, 1) : splinter(x - 13, foot - 4, mole.y, 1, 46);
  };

  /** What can be heard and guessed of somebody who sleeps farther down. */
  const drawSleep = (ctx, now, t, top) => {
    if (at.cave - top > H || (!idle && now > seconds)) return;
    for (let k = 0; k < 3; k++) {
      const f = (t * 0.42 + k / 3) % 1;
      ctx.globalAlpha = Math.sin(f * Math.PI);
      const x = dragon.x + dragon.nose[0] - 4 - f * 16 + Math.sin(f * 9) * 2;
      ctx.drawImage(snores[f > 0.45 ? 1 : 0], Math.round(x), Math.round(dragon.y + dragon.nose[1] - 8 - f * 26 - top));
    }
    ctx.globalAlpha = 1;
  };

  /** Light shines through the cracks before the last rock gives way. */
  const drawCracks = (ctx, now, top) => {
    if (idle || now > seconds + 0.05) return;
    for (const m of miners) {
      if (!m.wins) continue;
      const stage = Math.floor(smooth(seconds * 0.72, seconds * 0.98, now) * 5.4);
      if (stage) ctx.drawImage(props.cracks[Math.min(4, stage - 1)], m.x - 13, Math.round(at.cave - ROOF - top) - 2);
    }
  };

  /** Who sits on the treasure already? */
  const drawKing = (ctx, now, t, top) => {
    const since = now - seconds;
    // before the dragon's nose, unless somebody is about to land there
    const x = Math.round(dragon.x - 14 > summit + 24 ? dragon.x - 14 : summit - heap * 1.3);
    if (Math.abs(x - summit) > show.far) return;
    const jump = since > 0.5 ? Math.abs(Math.sin(t * 7)) * 4 : 0;
    ctx.drawImage(king, x - 7, Math.round(at.end - high(x) - 16 - jump - top));
  };

  return {
    /** A stone breaks and there is a gem in it; or one is gone. */
    step(a, k) {
      const m = miners[a.i];
      const y = m.y - show.top;
      if (m.sinks) {
        splinter(m.x, y, m.y, 9, 84);
        for (let j = 0; j < 3; j++) puff(m.x, y);
        shatter(fx, m.x, y - 6, gemColor(m.kind + k * 2), 5, 34);
        speak(k === m.steps - 1 ? "sparkle" : "coin", 0.24);
      } else {
        drops(m.x, y - 6, 12);
        speak("zap", 0.4);
      }
    },
    draw(ctx, { t, dt, p }) {
      // the time of the game, before it, and after it
      if (p >= 1) show.over += dt;
      const now = p <= 0 ? Math.min(0, t - TITLE) : p < 1 ? p * seconds : seconds + show.over;
      // the canvas may have come late: then the way down is a little faster, instead of a jump
      const behind = show.now === null ? 9 : now - show.clock;
      show.clock = behind > 1 ? now : Math.min(now, show.clock + dt * 2.4);
      // (whoever comes later still, because the window has another size now, gets everything at once)
      earth.work(show.now === null && now > DIVE ? 999 : earth.ready() < H ? 3 : 1);
      show.now = now;
      ahead.shift()?.();
      digShafts(now);

      const { down, y } = cameraAt(show.clock);
      const cam = snap(-sky + (y + sky) * down);
      const top = Math.floor(cam);
      show.speed = show.cam === null ? 0 : (cam - show.cam) / dt;
      show.cam = cam;
      show.top = top;
      for (const m of miners) {
        const was = m.landed;
        m.y = feetAt(m, show.clock, idle ? Infinity : seconds);
        m.landed = show.clock > m.jump + HANG + m.fall;
        if (was === false && m.landed) {
          for (let k = 0; k < 6; k++) puff(m.x, m.y - top);
          speak("thud", 0.12);
        }
        if (m.wins && !m.rich && now > seconds + HANG + plunge(m, seconds)) {
          m.rich = true;
          coins(m.x, m.gold - top);
          speak("coin", 0.12);
        }
      }
      if (!idle && p >= 1 && !show.broken) {
        show.broken = true;
        breakThrough();
        for (const m of miners) if (m.wins) splinter(m.x, m.y - top, m.y, 26, 110);
        for (const kind of ["shatter", "thud"]) sound(kind);
      }
      if (show.over > 0.5) speak("sparkle", 9);

      ctx.save();
      ctx.translate(0, top - cam);
      if (earth.ready() < top + H + 1) box(ctx, 0, 0, W, H + 1, "#140f26");
      ctx.drawImage(earth.dark, 0, -top - sky);
      drawRiver(ctx, "dark", now, top);
      drawTail(ctx, "dark", now, top);
      drawLodgers(ctx, "dark", t, top);
      drawCave(ctx, "dark", now, top);
      drawSleep(ctx, now, t, top);
      drawLit(ctx, now, t, top);
      drawGlints(ctx, t, top);
      drawCracks(ctx, now, top);
      drawKing(ctx, now, t, top);
      if (day.air === "mist") drawAir(ctx, t, top);
      drawMeadow(ctx, show.clock, t, top);
      for (const m of miners) {
        if (m.sinks && now > m.when[1] + 0.2 && m.y - m.from > 5)
          ctx.drawImage(m.flag, m.x - half, Math.round(m.from - top) - 12);
        drawCart(ctx, m, show.clock, top);
        drawDust(ctx, m, t, top);
        drawMiner(ctx, m, show.clock, t, top);
        if (m.floats) {
          drawWater(ctx, m, now, t, top);
          drawBat(ctx, m, now, t, top);
        }
        drawGem(ctx, m, now, top);
      }
      drawDoors(ctx, show.clock, top);
      if (day.air !== "mist") drawAir(ctx, t, top);
      drawMole(ctx, now, t, top);
      ctx.restore();
    },
  };
}

/** @see machine.js for what a game is. */
export const mine = {
  layout: "columns",
  needs: (n) => ({ w: Math.max(150, n * 27), h: 132 }),
  start: openMine,
};
