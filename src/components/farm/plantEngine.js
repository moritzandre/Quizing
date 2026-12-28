/* ====================================================================
   PLANT ENGINE — every round grows out of the ground
   --------------------------------------------------------------------
   Framework-free; RoundPlant.jsx puts it on the page, plantArt.js and
   plantThemes.js painted it. A seed drops into a heap of earth, a watering
   can tips over it, the earth trembles, and up shoots a plant with a bud
   that gets fatter and fatter, holds its breath, and pops: out comes what
   the round is about. After that the plant lives on quietly. It sways, a
   bee looks in, a drop falls from a leaf, and what has grown on top does
   its little act.
   ==================================================================== */

import { playCanvas } from "../scene/playCanvas.js";
import { TAU, between, box, clamp, makeCanvas, oneOf, smooth } from "../scene/pixelTools.js";
import { wantsStill } from "../scene/stage.js";
import { LAMP, WATER, WET_SOIL, atNight } from "./palette.js";
import {
  BED,
  HEAP,
  bedOf,
  beeOf,
  canOf,
  glowOf,
  lanternOf,
  lazily,
  lookOf,
  plantOf,
  robinOf,
  seedOf,
  signOf,
} from "./plantArt.js";
import { EMBLEM, themeOf } from "./plantThemes.js";
import { seasonAt } from "./seasons.js";

/** The picture's size in art pixels. Only `room` of its height needs a place on the page: above that
    things just fly through the air, and `below` it is the underside of the clod of earth. */
export const PLANT = { W: 128, H: 120, room: 70, below: 5 };

const MID = PLANT.W / 2;
const BED_Y = PLANT.H - BED.h;
const HEAP_Y = 90;
const EARTH = 100; // where the stem comes out of the heap
const TALL = 22; // how high the stem is in the end
const FLOOR = 109; // where things that fall come to rest
const SIGN = { x: 24, y: 111 };
const REACH = 44; // how far a lamp shines at night
const SHIMMER = 36; // … and how much of the air around the blossom it fills
const CAN = { x: 110, y: 110, foot: [23, 31], spout: [-20, -22] }; // where it is put down; its foot in the picture; from there to the spout

/* The timetable, in seconds. */
const LANDS = 0.25; // the seed
const POURS = 0.5;
const POURED = 0.86;
const SPROUTS = 0.95;
const SWELLS = [SPROUTS, 1.13, 1.29]; // the bud becomes a size bigger
const HOLDS = 1.44; // … and holds its breath
const POPS = 1.55;
const SITS = POPS + 0.4; // what has jumped out comes down again and sits on the plant
const GUST = POPS + 0.25; // the season changes, and the wind goes through the leaves
const QUIET = POPS + 1.2; // from here on it just lives
const POSES_FROM = POPS + 1.6; // the first little act

/* ---- motion ---- */

/** Swings out from `size` to nothing, `since` seconds after a push. */
const swing = (since, size, speed, fade) => (since < 0 ? 0 : size * Math.exp(-fade * since) * Math.cos(speed * since));
/** Goes from 0 to 1, overshoots, and settles there. */
const spring = (since, speed, fade) => (since < 0 ? 0 : 1 - Math.exp(-fade * since) * Math.cos(speed * since));
const mix = (a, b, f) => a + (b - a) * f;

/** At night there is a light in the bud. It gets brighter, flashes when the bud pops, and goes on shining, unless what has
    come out is a light bulb that flickers. */
function budLight(t, theme) {
  if (t < POPS) return 0.5 * smooth(SWELLS[2], POPS, t);
  return (0.75 + 0.25 * Math.exp(-4 * (t - POPS))) * (theme.isOut(poseAt(t, theme)) ? 0.3 : 1);
}

/** The wind of the new season: 0 = calm, 1 = as strong as it gets. */
const windAt = (t) => smooth(GUST, GUST + 0.25, t) * (1 - smooth(GUST + 0.45, GUST + 1.5, t));

/** Which picture of its act the emblem shows. */
function poseAt(t, { seconds, pause, steps }) {
  const since = (t - POSES_FROM) % (seconds + pause);
  return since >= 0 && since < seconds ? Math.floor((since / seconds) * steps) : 0;
}

/** Everything about the stem at a moment: how high it is, how far it leans, and where a point of it is. */
function stemAt(t, wave) {
  const wind = windAt(t);
  const crouch = smooth(HOLDS, POPS, t) * (t < POPS ? 1 : 0);
  const high =
    TALL * spring(t - SPROUTS, 16, 7) -
    crouch * 6 +
    (t < SITS ? swing(t - POPS, -6, 12, 6) : swing(t - SITS, -4, 16, 6));
  const alive = smooth(QUIET - 0.6, QUIET + 1, t);
  const lean =
    swing(t - SPROUTS - 0.1, 2.4, 11, 3.6) * (t < POPS ? 1 : 0) +
    wind * (6 + Math.sin(t * 13) * 1.2) +
    (Math.sin(t * 1.15) * 1.7 + Math.sin(t * 0.47) * 0.8) * alive;
  const up = clamp(high / TALL, 0, 1);
  return {
    high,
    wind,
    alive,
    crouch,
    y: EARTH - high,
    tilt: lean * 0.03,
    /** How far to the side the stem is, `d` pixels below its top. */
    x(d) {
      const f = clamp(1 - d / Math.max(1, high), 0, 1);
      return MID + lean * f ** 1.5 + Math.sin(f * Math.PI) * wave * up;
    },
  };
}

/** Draw something that is held at the point x/y of its picture, so that this point comes to lie at x/y. */
function put(ctx, { picture, x: ox, y: oy }, x, y, turn = 0, wide = 1, high = wide) {
  ctx.save();
  ctx.translate(x, y);
  if (turn) ctx.rotate(turn);
  if (wide !== 1 || high !== 1) ctx.scale(wide, high);
  ctx.drawImage(picture, -ox, -oy);
  ctx.restore();
}

/* ---- the watering can ---- */

/** Where the can's foot is, and how far it is tipped over. */
function canAt(t) {
  const come = smooth(0.14, 0.46, t);
  const go = smooth(POURED, POURED + 0.32, t);
  const tip = smooth(0.42, 0.55, t) - smooth(POURED - 0.02, POURED + 0.16, t);
  return {
    x: mix(101, CAN.x, go),
    y: mix(mix(-6, 64, come), CAN.y, go * go) - Math.sin(go * Math.PI) * 5,
    turn: -0.62 * tip + Math.sin(t * 26) * 0.03 * tip,
    flat: swing(t - POURED - 0.32, 0.16, 24, 9),
  };
}
/** The hole of its spout. */
function spoutAt({ x, y, turn }) {
  const [dx, dy] = CAN.spout;
  return [x + dx * Math.cos(turn) - dy * Math.sin(turn), y + dx * Math.sin(turn) + dy * Math.cos(turn)];
}

/* ---- the show ---- */

const POLLEN = ["#fff3c4", "#ffda54", "#ffffff", "#f4b02e"];

/** The emblem that has jumped out on this page, and where it is right now. The effects in front of the page ask for it. */
let ripe = null;

// Cracks in the heap, as steps from the place where it will break open.
const CRACKS = [
  [-4, 2, -8, 3, -13, 7],
  [3, 3, 2, 7, 5, 11],
  [6, 1, 10, 4, 16, 6],
  [-3, 5, -5, 9],
];

/**
 * Let a round grow in this canvas.
 * @param {HTMLCanvasElement} canvas
 * @param {object} plant
 * @param {string} plant.type Round type: what is in the bud.
 * @param {number} plant.n The round's number (1-based): it is on the sign, and says which of the plants it is.
 * @param {number} plant.sub Canvas pixels per art pixel.
 * @param {() => void} plant.onLand The seed has landed.
 * @param {() => void} plant.onPop The bud pops open.
 * @returns {() => void} stop
 */
export function openPlant(canvas, { type, n, sub, onLand, onPop }) {
  const theme = themeOf(type);
  const { stem } = lookOf(n);
  const winter = seasonAt(n - 1).time === "winter";
  const views = {}; // by day, by night
  const view = () => {
    const night = document.documentElement.classList.contains("dark");
    return (views[night] ??= Object.assign(
      lazily({
        seed: () => seedOf(n, night),
        sign: () => signOf(n, night),
        can: () => canOf(night),
        lantern: () => lanternOf(night),
        glow: () => glowOf(REACH, "things"),
        shimmer: () => glowOf(SHIMMER, "air"),
        guest: () => (winter ? robinOf(night) : beeOf(night)),
      }),
      { night, plant: plantOf(n, night), ground: bedOf(n, night) },
    ));
  };
  // Everything is painted when somebody asks for it. So that nothing stutters when it is needed, we ask beforehand, for
  // one thing per frame: first for what grows, then for what comes out of it.
  const ahead = [
    ({ ground }) => ground.heaps,
    ...["stem", "bud0", "lower", "bud1", "upper", "bud2"].map((part) => (look) => look.plant[part]),
    ({ ground }) => ground.crumbs,
    (look) => look.night && look.shimmer,
    ...["calyx", "back", "front", "tendrils"].map((part) => (look) => look.plant[part]),
    () => theme.pose(0),
    () => theme.foot,
    () => theme.bits,
    (look) => look.guest,
  ];
  const poses = Array.from({ length: theme.steps }, (_, i) => () => theme.pose(i));
  const paintAhead = (t) => {
    const ask = ahead.shift() || (t > SITS + 0.3 ? poses.shift() : null);
    ask?.(view());
  };

  // four of the bits stay on the plant, as little fruits
  const fruits = [0, 1, 2, 3].map((i) => ({
    pair: i < 2 ? "upper" : "lower",
    side: i % 2,
    at: POPS + 0.05 + i * 0.05,
  }));
  const emblem = { picture: null, x: EMBLEM / 2, y: EMBLEM, at: null }; // `at` = the rest of what `put` wants to know
  let loose = []; // what flies around, or lies there for a while
  let landed = false;
  let popped = false;
  let nextWater = POURS;

  const lit = makeCanvas(REACH * 2 * sub, REACH * 2 * sub);
  /** At night a lamp shines on what has been painted so far, but not on the air. The light doesn't sway with the lamp:
      its pattern would crawl over things. */
  const shine = (ctx, look, x, y, strength) => {
    if (!look.night || !strength) return;
    const [left, top] = [Math.round(x) - REACH, Math.round(y) - REACH];
    const light = lit.getContext("2d");
    light.imageSmoothingEnabled = false;
    light.clearRect(0, 0, lit.width, lit.height);
    light.drawImage(canvas, -left * sub, -top * sub);
    light.globalCompositeOperation = "color-dodge";
    light.globalAlpha = clamp(strength, 0, 1);
    light.drawImage(look.glow, 0, 0, lit.width, lit.height);
    light.globalAlpha = 1;
    light.globalCompositeOperation = "destination-in";
    light.drawImage(canvas, -left * sub, -top * sub);
    light.globalCompositeOperation = "source-over";
    ctx.drawImage(lit, left, top, REACH * 2, REACH * 2);
  };

  const crumbs = (count, speed, tones) => {
    for (let i = 0; i < count; i++) {
      const a = between(-2.7, -0.44);
      const v = speed * between(0.5, 1.2);
      loose.push({
        color: oneOf(tones),
        size: oneOf([1, 2, 2, 3]),
        x: MID + between(-7, 7),
        y: EARTH - between(0, 3),
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        g: 260,
        floor: FLOOR - between(1, 7),
        age: 0,
        life: between(0.45, 0.9),
      });
    }
  };
  const water = (t) => {
    const can = canAt(t);
    for (; nextWater < Math.min(t, POURED); nextWater += 0.0045) {
      const [x, y] = spoutAt(can);
      loose.push({
        color: oneOf(WATER.slice(0, 3)),
        size: oneOf([1, 1, 2]),
        long: 3,
        x: x + between(-2.5, 2.5),
        y: y + between(0, 3),
        vx: between(-34, 14),
        vy: between(30, 60),
        g: 300,
        water: EARTH + between(-1, 8),
        age: 0,
        life: 1,
      });
    }
  };
  /** The petals that fly off, the bits that burst out like popcorn, and golden pollen. */
  const burst = ({ plant }, x, y) => {
    for (let i = 0; i < 8; i++) {
      const petal = oneOf(plant.front);
      const side = i % 2 ? 1 : -1;
      const a = -Math.PI * between(0.02, 0.3); // to the sides: nothing may cover what comes out now
      const v = between(80, 130);
      loose.push({
        picture: petal.picture,
        ox: petal.x,
        oy: petal.y,
        x: x + side * 8,
        y: y - 8,
        vx: side * Math.cos(a) * v,
        vy: Math.sin(a) * v,
        g: 52,
        drag: 2.1,
        flutter: between(5, 9),
        age: 0,
        life: between(1, 1.6),
        behind: 9,
      });
    }
    for (let i = 0; i < 9; i++) {
      const side = i % 2 ? 1 : -1;
      const floor = FLOOR + between(-3, 3);
      const vy = -between(60, 130);
      const flies = (Math.sqrt(vy * vy + 500 * (floor - y + 14)) - vy) / 250; // so many seconds, until it comes down
      loose.push({
        picture: theme.bits[i % theme.bits.length],
        x: x + side * 9,
        y: y - 14,
        vx: (MID + side * between(24, 42) - x - side * 9) / flies, // on the meadow, that is
        vy,
        g: 250,
        spin: between(5, 11),
        floor,
        age: -i * 0.012,
        life: between(1.5, 2.3),
        behind: 0.7,
      });
    }
    for (let i = 0; i < 26; i++) {
      const a = Math.random() * TAU;
      const v = between(20, 90);
      loose.push({
        color: oneOf(POLLEN),
        size: oneOf([1, 1, 2]),
        x,
        y: y - 12,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 20,
        g: 60,
        drag: 2.4,
        age: 0,
        life: between(0.4, 1.1),
      });
    }
  };

  const move = (dt, wind) => {
    loose = loose.filter((o) => {
      o.age += dt;
      if (o.age < 0) return true;
      const damp = o.drag ? Math.exp(-o.drag * dt) : 1;
      o.vx = o.vx * damp + (o.flutter ? wind * 130 * dt : 0);
      o.vy = o.vy * damp + o.g * dt;
      o.x += (o.vx + (o.flutter ? Math.sin(o.age * o.flutter) * 14 : 0)) * dt;
      o.y += o.vy * dt;
      if (o.water && o.y > o.water) {
        // it splashes, once
        if (!o.long || o.size < 2) return false;
        Object.assign(o, {
          size: 1,
          long: 0,
          y: o.water,
          vx: between(-34, 34),
          vy: -between(24, 60),
          water: o.water + 3,
        });
      }
      if (o.floor && o.y > o.floor) {
        o.y = o.floor;
        o.vy *= -0.38; // it bounces a little, then lies there
        o.vx *= 0.45;
        if (Math.abs(o.vy) < 16) o.vy = o.vx = o.spin = 0;
      }
      return o.age < o.life;
    });
  };
  /** What bursts out of the bud flies up behind the emblem, for `behind` seconds, and comes down in front of it. */
  const drawLoose = (ctx, behind) => {
    for (const o of loose) {
      if (o.age < 0 || behind !== o.age < (o.behind || 0)) continue;
      const left = o.life - o.age;
      if (!o.picture) {
        ctx.fillStyle = o.color;
        ctx.fillRect(o.x - o.size / 2, o.y - o.size / 2, o.size, o.long || o.size);
        continue;
      }
      if (left < 0.4 && Math.floor(left * 15) % 2) continue; // it blinks, then it's gone
      ctx.save();
      ctx.translate(o.x, o.y);
      if (o.flutter) {
        const size = clamp(Math.min(o.x, PLANT.W - o.x) / 18, 0, 1); // towards the edge it flies away into the distance
        ctx.rotate(Math.sin(o.age * o.flutter) * 0.9 + o.vx * 0.02);
        ctx.scale(size * (0.3 + 0.7 * Math.abs(Math.cos(o.age * o.flutter * 0.7))), size);
        ctx.drawImage(o.picture, -o.ox, -o.oy);
      } else {
        ctx.scale(o.spin ? Math.cos(o.age * o.spin) || 0.1 : 1, 1);
        ctx.drawImage(o.picture, -o.picture.width / 2, -o.picture.height);
      }
      ctx.restore();
    }
  };

  const drawBed = (ctx, t, { night, ground }) => {
    ctx.drawImage(ground.bed, 0, BED_Y);
    ctx.drawImage(ground.around, 0, BED_Y);
    const restless = smooth(0.7, 0.92, t) * (t < SPROUTS ? 1 : 0);
    const wet = Math.floor((t - POURS - 0.1) / 0.05);
    const high = 1 - swing(t - LANDS, 0.2, 24, 9) + restless * 0.14 + swing(t - SPROUTS, 0.12, 22, 8);
    ctx.save();
    ctx.translate(MID + Math.sin(t * 82) * 0.8 * restless, HEAP_Y + HEAP.h - 2);
    ctx.scale(1 + (1 - high) * 0.4, high);
    const heap = wet > 0 ? ground.heaps[Math.min(wet, ground.heaps.length - 1)] : ground.heap;
    ctx.drawImage(heap, -HEAP.w / 2, 2 - HEAP.h);
    if (restless) {
      // it breaks open
      ctx.fillStyle = night ? "#0f1a20" : "#22130a";
      for (const crack of CRACKS)
        for (let k = 0, x = 0, y = 0; k < crack.length * restless; k += 2) {
          const [to, down] = [crack[k], crack[k + 1]];
          for (let i = 0; i < 6; i++)
            ctx.fillRect(Math.round(mix(x, to, i / 6)), Math.round(mix(y, down, i / 6)) - 12, 1, 1);
          [x, y] = [to, down];
        }
    }
    ctx.restore();
  };

  const drawSeed = (ctx, t, { seed }) => {
    if (t > SPROUTS) return;
    const fallen = Math.min(1, t / LANDS);
    const sunk = smooth(0.62, 0.9, t) * 12;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, PLANT.W, EARTH + 0.5); // the rest of it is in the ground
    ctx.clip();
    ctx.translate(MID, mix(-14, EARTH - 4, fallen ** 1.7) + sunk);
    ctx.rotate((1 - fallen) * -5 + swing(t - LANDS, 0.5, 20, 8) + 0.25);
    ctx.drawImage(seed, -seed.width / 2, -seed.height / 2);
    ctx.restore();
  };

  const drawCan = (ctx, t, { can }) => {
    const { x, y, turn, flat } = canAt(t);
    put(ctx, { picture: can, x: CAN.foot[0], y: CAN.foot[1] }, x, y, turn, 1 + flat * 0.5, 1 - flat);
  };

  /** The sign, with the lantern that hangs on it. */
  const drawSign = (ctx, t, look, wind) => {
    const { sign, lantern } = look;
    const shake = swing(t - LANDS, 0.07, 26, 6) + swing(t - SPROUTS, 0.05, 24, 6) + wind * 0.035;
    ctx.save();
    ctx.translate(SIGN.x, SIGN.y);
    ctx.rotate(shake);
    ctx.drawImage(sign, -sign.width / 2, 1 - sign.height);
    ctx.restore();
    const [x, y] = [SIGN.x + sign.width / 2 - 8, SIGN.y - 13];
    shine(ctx, look, x, y + 7, 0.88 + Math.sin(t * 7) * Math.sin(t * 2.3) * 0.12);
    const sways = Math.sin(t * 1.6) * 0.09 - wind * 0.5 + swing(t - LANDS, 0.4, 13, 3);
    put(ctx, { picture: lantern, x: 4.5, y: 1 }, x, y, sways);
  };

  /** How a leaf is right now: how far it has unfolded, and how the wind moves it. */
  const leafAt = (t, s, leaf, below, since, phase) => {
    if (below > s.high - 1) return null; // still in the ground
    const open = spring(since, 13, 6);
    const size = 0.2 + 0.8 * open;
    const wind = s.wind * ((leaf.side < 0 ? 0.42 : -0.12) + Math.sin(t * 21 + phase) * 0.1);
    const turn =
      (open - 1) * 1.25 * leaf.side +
      wind +
      Math.sin(t * 1.6 + phase) * 0.045 * s.alive +
      swing(t - POPS, 0.16, 17, 5) * leaf.side;
    const [x, y] = [s.x(below) + leaf.side * stem.r * 0.6, s.y + below];
    const [tx, ty] = leaf.tip;
    const [c, d] = [Math.cos(turn) * size, Math.sin(turn) * size];
    return { x, y, turn, size, tip: [x + tx * c - ty * d, y + tx * d + ty * c] };
  };

  const drawFruit = (ctx, t, fruit, i, s, tip) => {
    const since = t - fruit.at;
    if (since < 0 || !tip) return;
    const f = Math.min(1, since / 0.45);
    const picture = theme.bits[i % theme.bits.length];
    const x = mix(s.x(0), tip[0], f);
    const y = mix(s.y - 16, tip[1], f) - Math.sin(f * Math.PI) * 15;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(f < 1 ? (1 - f) * 7 * (fruit.side ? 1 : -1) : swing(since - 0.45, 0.6, 9, 1.4) - s.wind * 0.7 + Math.sin(t * 1.9 + i * 1.7) * 0.07); // prettier-ignore
    if (f === 1) {
      ctx.fillStyle = stem.tones[3];
      ctx.fillRect(-0.5, -1, 1, 4);
    }
    ctx.drawImage(picture, -picture.width / 2, f < 1 ? -picture.height / 2 : 2);
    ctx.restore();
  };

  const drawPlant = (ctx, t, look) => {
    if (t < SPROUTS) return;
    const { plant } = look;
    const s = stemAt(t, stem.wave);
    if (s.high < 1) return;
    const snap = (v) => Math.round(v * sub) / sub;
    const leaves = ["lower", "upper"].map((pair, k) =>
      plant[pair].map((leaf, i) => leafAt(t, s, leaf, k ? 6 : 13 + i, t - SPROUTS - (k ? 0.17 : 0.08) - i * 0.04, k * 2 + i * 1.3)),
    ); // prettier-ignore

    // the stem, row by row, so that it can bend
    const top = snap(s.y);
    const rows = Math.min(plant.stem.picture.height, Math.ceil(EARTH + 1 - top));
    for (let i = 0; i < rows; i++)
      ctx.drawImage(plant.stem.picture, 0, i, 17, 1, snap(s.x(i) - plant.stem.x), top + i, 17, 1);
    plant.tendrils.forEach((tendril, i) => {
      const open = spring(t - SPROUTS - 0.3, 14, 6);
      if (open > 0) put(ctx, tendril, s.x(9), s.y + 9 + i, Math.sin(t * 1.4 + i) * 0.06 * s.alive, open);
    });
    ["lower", "upper"].forEach((pair, k) =>
      plant[pair].forEach((leaf, i) => {
        const at = leaves[k][i];
        if (at) put(ctx, leaf, at.x, at.y, at.turn, at.size);
      }),
    );

    const hang = (behind) =>
      fruits.forEach((fruit, i) => {
        if (behind === t - fruit.at < 0.36)
          drawFruit(ctx, t, fruit, i, s, leaves[fruit.pair === "upper" ? 1 : 0][fruit.side]?.tip);
      });
    drawLoose(ctx, true);
    hang(true);
    shine(ctx, look, MID, EARTH - TALL - 14, budLight(t, theme));
    if (t < POPS) drawBud(ctx, t, plant, s);
    else drawBlossom(ctx, t, plant, s);
    hang(false);
    drawDrop(ctx, t, look, leaves[1][1]);
    ctx.drawImage(look.ground.crumbs, MID - 10, EARTH - 4);
    return s;
  };

  const drawBud = (ctx, t, plant, s) => {
    const size = t < SWELLS[1] ? 0 : t < SWELLS[2] ? 1 : 2;
    const since = t - SWELLS[size];
    const swell = 1 - [0.6, 0.42, 0.32][size] * Math.exp(-13 * since) * Math.cos(24 * since);
    const restless = smooth(SWELLS[2], HOLDS, t) * (1 - s.crouch);
    const [wide, high] = [swell * (1 + s.crouch * 0.17), swell * (1 - s.crouch * 0.2)];
    const turn = s.tilt * 1.5 + Math.sin(t * 44) * 0.1 * restless;
    const bud = plant[`bud${size}`];
    const x = s.x(0) + (s.crouch > 0.3 ? Math.sin(t * 120) * 0.5 : 0);
    put(ctx, bud, x, s.y + 2, turn, wide, high);
    if (!bud.light) return;
    ctx.globalAlpha = smooth(SWELLS[2] + 0.02, POPS - 0.03, t) * (0.75 + 0.25 * Math.sin(t * 70));
    put(ctx, { ...bud, picture: bud.light }, x, s.y + 2, turn, wide, high);
    ctx.globalAlpha = 1;
  };

  const drawBlossom = (ctx, t, plant, s) => {
    const since = t - POPS;
    const [x, y] = [s.x(0), s.y];
    const open = spring(since, 13, 7);
    const grown = 0.6 + 0.4 * Math.min(1, since / 0.1);
    const ruffle = (i) => s.wind * Math.sin(t * 19 + i * 2) * 0.09 + Math.sin(t * 1.3 + i) * 0.02 * s.alive;

    plant.back.forEach((petal, i) => put(ctx, petal, x, y - 2, s.tilt + petal.lean * (open - 1) + ruffle(i), grown));

    // the emblem jumps out, a little too high, and comes down again
    const size = 1 - 0.7 * Math.exp(-9 * since) * Math.cos(13 * since);
    const jump = since < SITS - POPS ? Math.sin((since / (SITS - POPS)) * Math.PI) * 9 : 0;
    const flat = swing(t - SITS, 0.1, 19, 7);
    const bob = Math.sin(since * 1.9) * 0.9 * s.alive;
    const turn = s.tilt * 1.3 - swing(since, 0.32, 9, 4) + Math.sin(since * 1.3) * 0.03 * s.alive;
    emblem.picture = theme.pose(poseAt(t, theme));
    emblem.y = theme.foot;
    emblem.at = [x, y - 2 - bob - jump, turn, size * (1 + flat * 0.6), size * (1 - flat)];
    put(ctx, emblem, ...emblem.at);

    // the blossom is a bowl that we look into from above: its front rim is lower, so it doesn't hide the emblem
    plant.front.forEach((petal, i) =>
      put(ctx, petal, x, y + 4, s.tilt + petal.lean * (open - 1) * 0.8 + ruffle(i + 9), grown),
    );
    put(ctx, plant.calyx, x, y + 4, s.tilt, 0.5 + 0.5 * open);
  };

  /** Every few seconds something falls from the upper leaf on the right: a drop, in winter a little snow. */
  const drawDrop = (ctx, t, { night }, leaf) => {
    const since = (t - QUIET - 1) % 5.3;
    if (since < 0 || !leaf) return;
    const [x, y] = leaf.tip;
    const falls = since - 0.9;
    const color = winter ? "#ffffff" : night ? atNight(WATER[0]) : WATER[0];
    if (falls < 0) return box(ctx, x + 2, y - 1, 1, since > 0.5 ? 2 : 1, color);
    const at = y + (winter ? 26 * falls + 20 * falls * falls : 150 * falls * falls);
    ctx.fillStyle = color;
    if (at < FLOOR - 4) ctx.fillRect(x + 2 + (winter ? Math.sin(falls * 6) * 2 : 0), at, winter ? 2 : 1, 2);
    else if (!winter && at < FLOOR + 14)
      for (const d of [-3, 0, 3]) ctx.fillRect(x + 2 + d, FLOOR - 5 - (d ? 1 : 3), 1, 1);
  };

  /** A bee comes to look at the blossom; in winter a robin sits down on the sign. */
  const drawGuest = (ctx, t, look, s) => {
    const { guest, night } = look;
    if (night && !winter) return drawFireflies(ctx, t);
    const [round, stays] = [12, winter ? 4.4 : 1.8];
    const visit = Math.floor((t - QUIET - 0.4) / round);
    const since = (t - QUIET - 0.4) % round;
    if (visit < 0 || since > stays + 3.4) return;
    const side = winter || visit % 2 ? -1 : 1; // where it comes from
    const seat = winter ? [SIGN.x + 1, SIGN.y - 28] : [s.x(0) + 23 * side, s.y];
    const away = since < 1.7 ? 1 - smooth(0, 1.7, since) : smooth(stays + 1.7, stays + 3.4, since);
    const leaving = since > stays + 1.7;
    const from = [leaving && !winter ? -side : side, leaving ? -58 : -44];
    const x = seat[0] + from[0] * away * 78 + Math.sin(since * 5.2) * 7 * Math.min(1, away * 3);
    const y = seat[1] + from[1] * away + Math.sin(since * 7.4) * 5 * Math.min(1, away * 3);
    const flies = away > 0.001;
    const pose = flies ? Math.floor(t * (winter ? 14 : 30)) % 2 : Math.floor(since * 1.7) % 4 === 1 ? 1 : 0;
    const picture = guest[winter && flies ? 2 + pose : pose];
    const right = flies ? (leaving ? from[0] > 0 : from[0] < 0) : side < 0;
    put(ctx, { picture, x: picture.width / 2, y: picture.height - 1 }, x, y, 0, right ? -1 : 1, 1);
  };
  const drawFireflies = (ctx, t) => {
    for (let i = 0; i < 9; i++) {
      const glow = Math.sin(t * (1.1 + i * 0.13) + i * 2.1) * smooth(QUIET, QUIET + 1, t);
      if (glow < 0.1) continue;
      const x = Math.round(MID + Math.sin(t * 0.33 + i * 1.9) * (30 + i * 3));
      const y = Math.round(64 + Math.sin(t * 0.52 + i * 2.7) * 28);
      ctx.globalAlpha = glow * 0.5;
      ctx.fillStyle = "#c6ee6a";
      ctx.fillRect(x - 1, y, 3, 1);
      ctx.fillRect(x, y - 1, 1, 3);
      ctx.globalAlpha = glow;
      ctx.fillStyle = LAMP[0];
      ctx.fillRect(x, y, 1, 1);
    }
    ctx.globalAlpha = 1;
  };

  const draw = (ctx, t, dt) => {
    const look = view();
    if (dt) paintAhead(t);
    if (!landed && t >= LANDS) {
      landed = true;
      crumbs(12, 90, WET_SOIL);
      onLand();
    }
    if (dt && t > POURS) water(t);
    if (dt && t > 0.74 && t < SPROUTS && Math.random() < 0.5) crumbs(1, 60, WET_SOIL);
    if (dt && t >= SPROUTS && t - dt < SPROUTS) crumbs(18, 120, WET_SOIL);
    if (!popped && t >= POPS) {
      popped = true;
      ripe = emblem;
      const s = stemAt(t, stem.wave);
      burst(look, s.x(0), s.y);
      onPop();
    }
    move(dt, windAt(t));

    if (look.night && t > SWELLS[2]) {
      ctx.globalAlpha = budLight(t, theme);
      ctx.drawImage(look.shimmer, MID - SHIMMER, EARTH - TALL - 22 - SHIMMER);
      ctx.globalAlpha = 1;
    }
    drawBed(ctx, t, look);
    drawSeed(ctx, t, look);
    const s = drawPlant(ctx, t, look);
    drawLoose(ctx, false);
    drawCan(ctx, t, look);
    drawSign(ctx, t, look, windAt(t));
    if (s) drawGuest(ctx, t, look, s);
  };

  if (wantsStill()) {
    // it stands there in full bloom right away
    landed = popped = true;
    const id = setTimeout(onPop, 200);
    const stop = playCanvas(canvas, PLANT.W, PLANT.H, draw, { sub, still: QUIET + 2.6 });
    return () => {
      clearTimeout(id);
      stop();
    };
  }
  const stop = playCanvas(canvas, PLANT.W, PLANT.H, draw, { sub });
  return () => {
    if (ripe === emblem) ripe = null;
    stop();
  };
}

/**
 * When the bud pops, petals and bits fly over the whole page as well, and a moment later the wind of the new season
 * takes the petals along. The effects (farmFx.js) call this when they hear "bloom". Whatever they have added before is
 * treated like that, too: it all comes out from behind the emblem.
 * @param {import("../scene/fxStage.js").Fx} fx
 * @param {{type: string, n: number}} round What came with the cue.
 */
export function bloomFx(fx, { type, n }) {
  const place = () => fx.find(".qn-plant canvas");
  const start = place();
  if (!start) return;
  const petals = plantOf(n, document.documentElement.classList.contains("dark")).front;
  const { bits } = themeOf(type);
  const zoom = start.w / PLANT.W; // the plant's pixels are bigger than those of the effects
  const [x, y] = [start.x, start.y + (EARTH - TALL - 12 - PLANT.H / 2) * zoom];
  const flying = [];
  for (let i = 0; i < 18; i++) {
    const petal = oneOf(petals);
    const a = Math.PI * (0.03 + 0.34 * Math.random()); // to the sides: above it there is nothing but the emblem
    flying.push({
      picture: petal.picture,
      ox: petal.x,
      oy: petal.y,
      x: x + between(-6, 6) * zoom,
      y,
      vx: (i % 2 ? 1 : -1) * Math.cos(a) * fx.W * between(0.3, 0.66),
      vy: -Math.sin(a) * fx.H * between(0.6, 1.3),
      g: fx.H * 0.22,
      drag: 1.5,
      wind: fx.W * 0.9,
      turns: between(4, 7),
      flat: 0.3,
      left: between(1.6, 2.6),
    });
  }
  for (let i = 0; i < 18; i++) {
    const picture = bits[i % bits.length];
    flying.push({
      picture,
      ox: picture.width / 2,
      oy: picture.height / 2,
      x: x + between(-5, 5) * zoom,
      y,
      vx: (i % 2 ? 1 : -1) * fx.W * between(0.12, 0.42),
      vy: -fx.H * between(0.45, 1.05),
      g: fx.H * 1.5,
      drag: 0.2,
      wind: 0,
      turns: between(5, 11),
      flat: 0.12,
      left: 3,
    });
  }
  for (let i = 0; i < 26; i++)
    fx.spark(x, y, Math.random() * TAU, fx.H * between(0.12, 0.6), POLLEN, { g: fx.H * 0.25, drag: 2.2 });
  let age = 0;
  fx.add((ctx, dt) => {
    age += dt;
    const wind = windAt(POPS + age);
    for (const o of flying) {
      const damp = Math.exp(-o.drag * dt);
      o.vx = o.vx * damp + wind * o.wind * dt;
      o.vy = o.vy * damp + o.g * dt;
      o.x += o.vx * dt;
      o.y += o.vy * dt;
      o.left -= dt;
      if (o.left < 0 || (o.left < 0.4 && Math.floor(o.left * 15) % 2)) continue; // it blinks, then it's gone
      ctx.save();
      ctx.translate(o.x, o.y);
      ctx.rotate(Math.sin(age * o.turns * 0.8 + o.ox) * 0.8);
      ctx.scale(zoom * (o.flat + (1 - o.flat) * Math.abs(Math.cos(age * o.turns))), zoom);
      ctx.drawImage(o.picture, -o.ox, -o.oy);
      ctx.restore();
    }
    const now = ripe?.at && place();
    if (now) {
      // the emblem is on the page below: cut it out, and it stands in front
      ctx.save();
      ctx.globalCompositeOperation = "destination-out";
      ctx.translate(now.x - now.w / 2, now.y - now.h / 2);
      ctx.scale(zoom, zoom);
      put(ctx, ripe, ...ripe.at);
      ctx.restore();
    }
    return flying.some((o) => o.left > 0 && o.y < fx.H + 20);
  });
}
