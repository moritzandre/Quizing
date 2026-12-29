import { describe, expect, it } from "vitest";
import { TRACTOR } from "./tractorArt.js";
import { AXLES, wagonPlan } from "./wagonArt.js";
import { GAP, LEAP, NOSE, complete, engine, jump, leap, onto, place, seatedFor } from "./wagonPose.js";

const { long } = wagonPlan(8, true);
const hills = (x) => 200 - Math.sin(x / 60) * 16 - x * 0.1;
/** The usual state, on the road, and something else about it. */
const at = (x, more) => ({ x, road: hills, way: 0, speed: 200, clock: 0, night: false, ...more });
const flat = (v) => [v.cart.x, v.cart.y, v.cart.a, v.tractor.x, v.tractor.y, v.tractor.a];

describe.each([
  ["on a wide screen", false],
  ["on a phone", true],
])("wagonPlan %s", (_, upright) => {
  it("has a seat for everybody, and nobody hides anybody else", () => {
    for (let n = 0; n <= 12; n++) {
      const { long, rows, seats } = wagonPlan(n, upright);
      expect(seats).toHaveLength(n);
      expect(rows).toBe(n > 4 ? 2 : 1);
      seats.forEach((a, i) => {
        expect(a.x).toBeGreaterThan(24); // there the dog sits
        expect(a.x).toBeLessThan(long - 16); // and there a hen
        for (const b of seats.slice(0, i)) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(15);
      });
    }
    expect(wagonPlan(40, upright)).toEqual(wagonPlan(12, upright));
  });

  it("knows how much room there is between two of them", () => {
    for (let n = 0; n <= 12; n++) {
      const { gap, seats } = wagonPlan(n, upright);
      const inFront = seats.filter(({ back }) => !back);
      for (let i = 1; i < inFront.length; i++)
        expect(Math.abs(inFront[i].x - inFront[i - 1].x - gap)).toBeLessThanOrEqual(1);
    }
  });

  it("gets longer with its passengers, but still fits on the screen", () => {
    const whole = Array.from({ length: 13 }, (_, n) => wagonPlan(n, upright).long + GAP + NOSE);
    expect(whole).toEqual([...whole].sort((a, b) => a - b));
    if (upright)
      expect(whole[8]).toBeLessThanOrEqual(195 - 13); // the lantern hangs out behind
    else expect(whole[12]).toBeLessThan(480 / 2);
  });
});

it("wagonPlan lets many of them sit farther apart where there is room for that", () => {
  for (let n = 6; n <= 12; n++) {
    expect(wagonPlan(n).gap).toBeGreaterThanOrEqual(18);
    expect(wagonPlan(n).gap).toBeGreaterThan(wagonPlan(n, true).gap);
  }
});

describe("place", () => {
  it("keeps every wheel on the road, uphill and downhill", () => {
    for (let x = 0; x < 400; x += 13) {
      const { cart, tractor } = place(at(x), long);
      for (const [vehicle, axle] of [
        [cart, AXLES.rear],
        [cart, long - AXLES.front],
        [tractor, 0],
        [tractor, TRACTOR.base],
      ]) {
        const [wx, wy] = onto(vehicle, axle, 0);
        expect(Math.abs(wy - hills(wx))).toBeLessThan(0.1);
      }
      expect(tractor.a).not.toBeCloseTo(cart.a, 3); // each of them lies on its own piece of it
    }
  });

  it("lets wheels that are past an edge go straight ahead", () => {
    const ramp = (x) => 200 - x * 0.2;
    const broken = (x) => (x < 180 ? ramp(x) : 900);
    const whole = flat(place(at(40, { road: ramp }), long));
    flat(place(at(40, { road: broken, edge: 180 }), long)).forEach((v, i) => expect(v).toBeCloseTo(whole[i], 6));
    expect(place(at(40, { road: broken }), long).tractor.a).toBeLessThan(-1); // it would fall down there
  });

  it("lifts both of them, and lets only the tractor rear up", () => {
    const [low, high] = [place(at(50), long), place(at(50, { lift: 7, rearing: 0.2 }), long)];
    expect(high.cart).toEqual({ ...low.cart, y: low.cart.y - 7 });
    expect(high.tractor).toEqual({ x: low.tractor.x, y: low.tractor.y - 7, a: low.tractor.a + 0.2 });
  });
});

describe("jump", () => {
  const from = at(40);
  const to = at(60, { road: (x) => hills(x + 500) + 30 });
  const where = jump(from, to, long, { high: 50 });
  const during = (f) => place(at(40 + 20 * f, { flight: where(f) }), long);

  it("leaves the road and comes back to it without a jolt", () => {
    flat(place(from, long)).forEach((v, i) => expect(flat(during(0))[i]).toBeCloseTo(v, 6));
    flat(place(to, long)).forEach((v, i) => expect(flat(during(1))[i]).toBeCloseTo(v, 6));
    for (let f = 0; f < 0.999; f += 0.01) {
      const [now, next] = [flat(during(f)), flat(during(f + 0.01))];
      now.forEach((v, i) => expect(Math.abs(next[i] - v)).toBeLessThan(3.5));
    }
  });

  it("carries both of them up, nose first, and they don't lose each other", () => {
    const level = at(0, { road: () => 200 });
    const early = jump(level, level, long)(0.2);
    expect(early.cart.a).toBeGreaterThan(0);
    expect(early.tractor.a).toBeGreaterThan(early.cart.a);
    expect(during(0.5).tractor.y).toBeLessThan(Math.min(during(0).tractor.y, during(1).tractor.y) - 35);
    const bar = (f) => {
      const { cart, tractor } = during(f);
      const [[x0, y0], [x1, y1]] = [onto(cart, long, -14), onto(tractor, ...TRACTOR.hitch)];
      return Math.hypot(x1 - x0, y1 - y0);
    };
    for (let f = 0; f <= 1; f += 0.05) expect(bar(f)).toBeLessThan(9);
  });

  it("makes everybody weightless until they are down again", () => {
    expect([0, 0.5, 1].map((f) => where(f).air)).toEqual([0, 1, 1]);
    expect(complete(at(40, { flight: where(0.5) })).air).toBe(1);
    expect(complete(at(40, { landed: 0.05 })).air).toBeCloseTo(0.5);
    expect(complete(at(40, { landed: 0.4 })).air).toBe(0);
  });
});

describe("engine", () => {
  const strokes = engine([0.5, 0.6, 1.4]);

  it("has counted one more at every beat", () => {
    expect([0, 0.5, 0.6, 1.4].map((t) => Math.floor(strokes(t)))).toEqual([0, 1, 2, 3]);
    let before = 0;
    for (let t = 0; t < 3; t += 0.01) {
      expect(strokes(t)).toBeGreaterThanOrEqual(before);
      before = strokes(t);
    }
  });

  it("comes to rest between two coughs", () => {
    expect(strokes(1)).toBe(strokes(1.3));
    expect(strokes(1.39)).toBeLessThan(3);
    expect(strokes(9)).toBeLessThan(4);
  });
});

describe("leap", () => {
  it("goes over the side of the wagon and head over heels", () => {
    const [from, to] = [
      [10, 180],
      [70, 150],
    ];
    expect(leap(from, to, 0)).toEqual({ x: 10, y: 180, turn: 0 });
    expect(leap(from, to, 1)).toMatchObject({ x: 70, y: 150 });
    expect(leap(from, to, 1).turn).toBeCloseTo(Math.PI * 2);
    expect(leap(from, to, 0.6).y).toBeLessThan(140);
  });
});

describe("complete", () => {
  it("fills in what was left out, and nothing more", () => {
    const s = complete(at(0, { lean: 0.4 }));
    expect(s).toMatchObject({
      pan: 200,
      lean: 0.4,
      gait: 1,
      air: 0,
      farmer: "drive",
      dog: null,
      going: { what: null },
    });
    expect(seatedFor(s, 3)).toBeGreaterThan(10); // everybody sits
    expect(seatedFor(complete(at(0, { jumped: () => LEAP })), 3)).toBe(0);
  });

  it("only has surprises in store while they wait, all of them in turn", () => {
    const seen = new Set();
    for (let clock = 0; clock < 60; clock += 0.5) {
      expect(complete(at(0, { clock })).going.what).toBeNull();
      const { going, power } = complete(at(0, { clock, speed: 0, waiting: true }));
      expect(going.f).toBeGreaterThanOrEqual(0);
      expect(going.f).toBeLessThan(1);
      if (going.what !== "hiccup") expect(power).toBe(0);
      seen.add(going.what);
    }
    expect(seen.size).toBe(8); // seven, and nothing at all in between
  });

  it("has them less often where it is told to, but they don't take longer there", () => {
    const busy = (more) => {
      let n = 0;
      for (let clock = 0; clock < 72; clock += 0.1)
        n += +!!complete(at(0, { clock, speed: 0, waiting: true, ...more })).going.what;
      return n;
    };
    expect(busy({}) / 720).toBeCloseTo(1 / 2, 1);
    expect(busy({ every: 9 }) / 720).toBeCloseTo(1 / 5, 1);
  });
});
