/* ====================================================================
   WAGON DUST — what flies about when the hay wagon drives by
   --------------------------------------------------------------------
   Framework-free. A puff of smoke for every stroke of the engine, dust and
   whatever else lies on the road behind the wheels, stalks of hay, feathers.
   All of it goes into particles (scene/particles.js), those behind the wagon or
   those in front of it, and lives by itself from then on. Lengths are art
   pixels, times are seconds.
   ==================================================================== */

import { TAU, between, clamp, makeCanvas, oneOf, seeded } from "../scene/pixelTools.js";
import { SUN, byNight, once } from "./easel.js";
import { TRACTOR } from "./tractorArt.js";
import { AXLES, HAY } from "./wagonArt.js";
import { jolt, onto, seatedFor } from "./wagonPose.js";

/* ---- pictures ---- */

const CLOUDS = {
  steam: ["#ffffff", "#f3f4f0", "#dcdfda", "#bcc1bf"],
  soot: ["#a3978c", "#7d736b", "#5d5551", "#46403e"],
  dust: ["#f4e2bd", "#e6cb98", "#cfab78", "#b48c5c"],
  snow: ["#ffffff", "#f2f7fd", "#dbe7f4", "#bccfe4"],
  hay: HAY,
};
const SHAPES = [0, 1, 2];
/** A little cloud: a few round ones in one, lit from the upper left. */
const cloud = (r, shape, stuff, night) =>
  once(`cloud ${r} ${shape} ${stuff} ${night}`, () => {
    const c = Math.ceil(r);
    const canvas = makeCanvas(c * 2, c * 2);
    const ctx = canvas.getContext("2d");
    const any = seeded(shape * 31 + 7);
    const balls = [0, 1, 2, 3, 4].map((i) => {
      const a = (i / 4) * TAU + any() * 0.8;
      const off = i < 4 ? 0.4 + any() * 0.14 : 0;
      return { x: Math.cos(a) * off * r, y: Math.sin(a) * off * r, r: (i < 4 ? 0.38 + any() * 0.16 : 0.6) * r };
    });
    for (let y = -c; y < c; y++)
      for (let x = -c; x < c; x++) {
        let [top, light] = [-1, 0];
        for (const b of balls) {
          const [dx, dy] = [x + 0.5 - b.x, y + 0.5 - b.y];
          const height = b.r * b.r - dx * dx - dy * dy;
          if (height > top) [top, light] = [height, (dx * SUN[0] + dy * SUN[1]) / b.r];
        }
        if (top < 0) continue;
        const color = CLOUDS[stuff][clamp(Math.floor((0.42 - light * 0.52) * 4), 0, 3)];
        ctx.fillStyle = night ? byNight(color) : color;
        ctx.fillRect(x + c, y + c, 1, 1);
      }
    return canvas;
  });

/** It swells up to `size` and then gets smaller until it is gone. */
function drawCloud(ctx, x, y) {
  const f = this.age / this.life;
  const now = f < 0.35 ? Math.sqrt((f + 0.04) / 0.39) : 1 - Math.max(0, (f - 0.5) / 0.5) ** 1.7;
  const r = Math.round(this.size * now * 2) / 2;
  if (r < 0.5) return;
  const picture = cloud(r, this.shape, this.stuff, this.night);
  ctx.globalAlpha = this.thick;
  ctx.drawImage(picture, x - picture.width / 2, y - picture.height / 2);
  ctx.globalAlpha = 1;
}

/** A stalk of hay turns in the air. */
function drawStalk(ctx, x, y) {
  const a = this.turn + this.age * this.whirl;
  ctx.fillStyle = this.color;
  for (let i = -1; i <= 1; i += 0.5) ctx.fillRect(x + Math.cos(a) * i * 2, y + Math.sin(a) * i * 2, 1, 1);
}

/** A feather, a leaf or a petal sails down from side to side. */
function drawLight(ctx, x, y) {
  const sway = Math.sin(this.turn + this.age * this.whirl);
  ctx.fillStyle = this.color;
  ctx.fillRect(x + sway * 3, y, 2, 1);
  ctx.fillRect(x + sway * 3 + (sway > 0 ? -1 : 1), y - 1, 2, 1);
}

/** What lies on the road: which kind of cloud it makes, and single bits of it. */
const GROUNDS = {
  dust: { stuff: "dust", bits: ["#a87245", "#8a5a35", "#cfab78"] },
  mud: { stuff: null, bits: ["#77502f", "#5e3b22", "#8a5a35"] },
  petals: { stuff: "dust", bits: ["#ffd9e6", "#fff5f8", "#f7b6cd"], light: true },
  leaves: { stuff: "dust", bits: ["#ea7a2c", "#d3452c", "#f2b437", "#a85a24"], light: true },
  snow: { stuff: "snow", bits: ["#ffffff", "#dfeaf8", "#b5cdee"] },
};
const FEATHERS = ["#ffffff", "#f1e8d8", "#c67a3c"];

/* ---- when they are made ---- */

/** Everything that flies about around one hay wagon. */
export function createDust() {
  let last = null; // the moment before: a stroke of the engine, or the landing
  let seated = new Set(); // who has already come down in the hay

  return {
    /** It starts all over again. */
    reset() {
      last = null;
      seated = new Set();
    },

    /** Every cloud there can be, as a list of functions that paint one each. */
    pictures(night) {
      const list = [];
      for (const stuff of Object.keys(CLOUDS))
        for (const shape of SHAPES) for (let r = 0.5; r <= 7; r += 0.5) list.push(() => cloud(r, shape, stuff, night));
      return list;
    },

    /**
     * What there is to see since the last call.
     * @param {object} fx The particles behind the wagon, …
     * @param {object} near … and those in front of it.
     * @param {object} s The state, see `complete` in wagonPose.js.
     * @param {{cart: object, tractor: object}} vehicles See `place`.
     * @param {{list: Array<{i: number}>, plan: object}} crew
     * @param {number} dt
     */
    make(fx, near, s, { cart, tractor }, crew, dt) {
      const { night, ground } = s;
      const { long, rows, seats } = crew.plan;
      const before = last || { ...s, rows };
      last = { strokes: s.strokes, landed: s.landed, snow: s.snow, farmer: s.farmer, rows };
      const drift = -s.pan;
      const paint = (color) => (night ? byNight(color) : color);
      /** So many of them per second. */
      const several = (rate, make) => {
        for (let n = rate * dt; n > 0; n--) if (Math.random() < n) make();
      };
      /** Most things fly about behind the wagon, but this share of them in front of it. */
      const where = (share) => (Math.random() < share ? near : fx);
      const puff = (x, y, stuff, size, life, { front = 0, ...more }) =>
        where(front).add({ x, y, life, size, stuff, night, shape: oneOf(SHAPES), thick: 1, draw: drawCloud, ...more });
      const stalk = (x, y, vx, vy, front) =>
        where(front).add({
          ...{ x, y, vx, vy, g: 62, life: between(0.6, 1.3), color: paint(oneOf(HAY.slice(0, 4))) },
          ...{ turn: between(0, 3), whirl: between(-9, 9), draw: drawStalk },
        });
      const light = (x, y, vx, vy, color) =>
        where(0.35).add({
          ...{ x, y, vx, vy, g: 34, life: between(0.8, 1.6), color: paint(color) },
          ...{ turn: between(0, 6), whirl: between(4, 8), draw: drawLight },
        });

      // the engine: one puff for every stroke, every other one is bigger. (Not in the air: there the wagon falls faster
      // than its smoke, which would stay behind in the sky like a string of pearls)
      const stroke = Math.floor(s.strokes);
      if (stroke > Math.floor(before.strokes) && s.power > 0.05 && s.air < 0.3) {
        const [x, y] = onto(tractor, ...TRACTOR.exhaust);
        const coughs = s.speed < 5;
        for (let i = 0; i < (coughs ? 3 : 1); i++) {
          const size = between(3.4, 4.4) * (coughs ? 0.7 + s.power * 1.1 : 1) * (stroke % 2 ? 1.15 : 0.9);
          const life = between(0.8, 1.2) * (coughs ? 1.5 : 1);
          const rises = { vx: drift * 0.8 + between(-8, 5), vy: between(-34, -22) * (coughs ? 1.15 : 1), g: 8 };
          const more = { ...rises, age: -i * 0.03, thick: 0.95 };
          puff(x + between(-1, 1), y - i * 2, coughs && i < 2 ? "soot" : "steam", size, life, more);
        }
      }

      // behind the wheels, more of it when they are locked
      const { stuff, bits, light: sails } = GROUNDS[ground] || {};
      const touches = bits && !s.flight && s.lift < 1.5;
      const locked = Math.max(0, -s.lean) * s.gait;
      if (touches && s.speed > 25) {
        several(s.gait * 46 + locked * 60, () => {
          const [x, y] = Math.random() < 0.55 ? onto(tractor, between(-9, -3), 0) : onto(cart, AXLES.rear - 6, 0);
          const color = oneOf(bits);
          if (sails) light(x, y - 2, drift * between(0.55, 0.95), between(-52, -14), color);
          else
            where(0.4).add({
              ...{ x, y: y - 1, vx: drift * between(0.6, 1.25), vy: between(-62, -12), g: 170 },
              ...{ life: between(0.35, 0.8), size: oneOf([1, 1, 2]), color: paint(color) },
            });
        });
        if (stuff)
          several(s.gait * 20 + locked * 40, () => {
            const [x, y] = Math.random() < 0.5 ? onto(tractor, -8, 0) : onto(cart, AXLES.rear - 8, 0);
            const vx = drift * between(0.75, 1);
            const more = { vx, vy: between(-16, -4), thick: 0.75, front: 0.35 };
            puff(x, y - 2, stuff, between(2.5, 4.5), between(0.5, 0.9), more);
          });
      }

      // on ice the hind wheels turn without getting anywhere: whatever lies there is shot down the hill
      if (s.slip > 0.05) {
        const back = (speed, up) => {
          const [vx, vy] = onto({ x: 0, y: 0, a: tractor.a }, -speed, -up);
          return { vx: vx + drift, vy };
        };
        several(s.slip * 190, () => {
          const [x, y] = onto(tractor, between(-12, -4), 0);
          const spark = Math.random() < 0.3;
          where(0.5).add({
            ...{ x, y: y - 1, ...back(between(60, 190), between(8, 90)), g: 190, life: between(0.3, 0.8) },
            ...{ size: oneOf([1, 2, 2]), twinkle: spark },
            color: spark ? oneOf(["#ffe28a", "#ffb347"]) : paint(oneOf(["#ffffff", "#b5cdee", "#8fb0d8"])),
          });
        });
        several(s.slip * 55, () => {
          const [x, y] = onto(tractor, between(-14, -8), -2);
          const more = { ...back(between(40, 130), between(4, 50)), g: 50, front: 0.45 };
          puff(x, y, "snow", between(3, 6), between(0.4, 0.85), more);
        });
      }

      // hay blows off, more of it over stones and in the air
      several(s.gait * 7 + jolt(s.way - 60) * s.gait * 40 + s.air * 22, () => {
        const [x, y] = onto(cart, between(4, long - 6), between(-46, -30));
        stalk(x, y, drift * between(0.6, 0.95), between(-30, 4), 0.25);
      });
      // somebody has jumped into it
      for (const { i } of crew.list) {
        const since = seatedFor(s, i);
        if (since < 0) seated.delete(i);
        if (since < 0 || seated.has(i) || !seats[i]) continue;
        seated.add(i);
        if (since > 0.2) continue; // has been sitting there for some time
        const [x, y] = onto(cart, seats[i].x, seats[i].y + 6);
        for (let n = 0; n < 11; n++) stalk(x + between(-8, 8), y, between(-42, 42) + drift, between(-74, -20), 0.6);
      }
      // the fifth one needs a second row, and that needs more hay: nobody sees in its cloud how it has got there
      if (rows !== before.rows) {
        for (let n = 0; n < 44; n++) {
          const [x, y] = onto(cart, between(0, long), between(-60, -40));
          stalk(x, y, between(-44, 44) + drift, between(-96, -20), 0.7);
        }
        for (let n = 0; n < 36; n++) {
          const row = n % 3;
          const [x, y] = onto(cart, (long * (Math.floor(n / 3) + 0.25 + (row % 2) / 2)) / 12, -65 + row * 8);
          const more = { vx: between(-12, 12) + drift, vy: between(-16, -6), g: 14, age: 0.12, front: 1 };
          puff(x, y + between(-2, 2), "hay", between(5.5, 7), between(0.5, 0.8), more);
        }
      }

      // snow blows off, too, and then all of it falls down at once
      const flake = (vehicle, x, y, vx, vy) => {
        const [px, py] = onto(vehicle, x, y);
        const [color, size] = [paint(oneOf(["#ffffff", "#ffffff", "#c3d5e8"])), oneOf([1, 1, 2])];
        where(0.4).add({ x: px, y: py, vx, vy, g: 120, life: between(0.4, 1), size, color });
      };
      several(s.snow * s.gait * 26, () => {
        if (Math.random() < 0.7)
          flake(cart, between(4, long), between(-62, -50), drift * between(0.5, 0.9), between(-20, 6));
        else flake(tractor, between(8, 40), -36, drift * between(0.5, 0.9), between(-20, 6));
      });
      // the hat flies off, and what lay on it doesn't come along
      if (s.farmer === "hold" && before.farmer !== "hold")
        for (let n = 0; n < 24 * s.snow; n++)
          flake(tractor, between(-12, 12), between(-74, -64), drift * 0.4 + between(-34, 34), between(-50, 0));
      if (before.snow - s.snow > 0.2) {
        for (let n = 0; n < 70 * before.snow; n++)
          flake(cart, between(0, long), between(-66, -46), drift * 0.8 + between(-60, 60), between(-85, 10));
        for (let n = 0; n < 26 * before.snow; n++) {
          const [x, y] = n % 4 ? onto(cart, between(4, long), -52) : onto(tractor, between(8, 40), -38);
          const vx = drift * 0.85 + between(-40, 40);
          puff(x, y, "snow", between(3.5, 7), between(0.5, 1), { vx, vy: between(-55, -8), g: 60, front: 0.1 });
        }
      }

      // the hens lose a feather or two
      if (s.air > 0.3 || (s.landed >= 0 && s.landed < 0.9))
        several(7, () => {
          const [x, y] = onto(cart, Math.random() < 0.5 ? 10 : long - 4, -62);
          light(x, y, drift * 0.8 + between(-14, 14), between(-26, -8), oneOf(FEATHERS));
        });

      // everything has come down again
      if (s.landed >= 0 && before.landed < 0) {
        for (let n = 0; n < 34; n++) {
          const [x, y] = onto(cart, between(0, long), between(-44, -24));
          stalk(x, y, between(-46, 46) + drift * 0.8, between(-92, -20), 0.5);
        }
        // out from under each of the four wheels, to both sides
        const wheels = [onto(cart, AXLES.rear, 0), onto(cart, long - AXLES.front, 0), onto(tractor, 0, 0)];
        wheels.push(onto(tractor, TRACTOR.base, 0));
        for (let n = 0; n < 36; n++) {
          const [x, y] = wheels[n % 4];
          const side = n % 8 < 4 ? -1 : 1;
          const more = { vx: drift * 0.9 + side * between(15, 95), vy: between(-36, -5), g: 14, thick: 0.85 };
          const from = x + side * between(2, 9);
          puff(from, y - 2, stuff || "dust", between(3, 7), between(0.5, 1), { ...more, age: 0.07, front: 0.5 });
        }
      }
    },
  };
}
