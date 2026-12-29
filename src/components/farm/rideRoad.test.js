import { describe, expect, it } from "vitest";
import { TIMES, VEHICLE, YEAR, layRoad } from "./rideRoad.js";

const SCREENS = {
  tv: { W: 480, H: 270 },
  laptop: { W: 456, H: 256 },
  low: { W: 427, H: 227 },
  huge: { W: 768, H: 432 },
  tablet: { W: 256, H: 341 },
  phone: { W: 195, H: 422 },
  smallPhone: { W: 180, H: 320 },
  lyingPhone: { W: 422, H: 195 },
};
/**
 * Shorter than usual, as usual, and the real one: with up to three players, with eight and with twelve on a phone, and
 * with twelve on a television.
 */
const LENGTHS = [134, VEHICLE, 162, 182, 207, 221];
const STEP = 1 / 120;
const seconds = (from, to) => Array.from({ length: Math.round((to - from) / STEP) + 1 }, (_, i) => from + i * STEP);
const slipping = (t) => TIMES.slips.some((at) => t > at - STEP && t < at + 0.2 + STEP);

describe.each(Object.entries(SCREENS))("the road on a %s", (_, home) => {
  const road = layRoad(home);

  it("reaches every season when the music does", () => {
    for (const season of YEAR.slice(1)) expect(Math.abs(road.wayAt(TIMES[season]) - road.at[season])).toBeLessThan(1);
    expect(road.at.station).toBeLessThan(road.at.spring);
    expect(road.at.spring).toBeLessThan(road.at.summer);
    expect(road.at.winter).toBeLessThan(road.at.lip);
  });

  it("stands still until the horn, and from then on never jumps", () => {
    expect(road.wayAt(0)).toBe(road.wayAt(TIMES.go));
    const times = seconds(TIMES.go, TIMES.jump + 1);
    for (const t of times.slice(1)) {
      const way = road.wayAt(t) - road.wayAt(t - STEP);
      expect(Math.abs(way)).toBeLessThan(road.v * STEP * 1.4 + 1.1);
    }
  });

  it("only ever slides back where the wheels slip, and only a little", () => {
    for (const t of seconds(TIMES.go, TIMES.jump + 1))
      if (!slipping(t)) expect(road.wayAt(t)).toBeGreaterThanOrEqual(road.wayAt(t - STEP) - 1e-6);
    for (const at of TIMES.slips) {
      const ways = seconds(at, at + 0.2).map(road.wayAt);
      let furthest = -Infinity;
      let back = 0;
      for (const way of ways) {
        furthest = Math.max(furthest, way);
        back = Math.max(back, furthest - way);
      }
      expect(back).toBeGreaterThan(3);
      expect(back).toBeLessThan(16);
    }
  });

  it("goes uphill in winter, steeper and steeper, up to an edge", () => {
    const { winter, lip } = road.at;
    const places = Array.from({ length: 9 }, (_, i) => winter + 20 + ((lip - winter - 22) * i) / 8);
    for (let i = 1; i < places.length; i++) {
      expect(road.height(places[i])).toBeGreaterThan(road.height(places[i - 1]));
      expect(road.slope(places[i])).toBeGreaterThan(road.slope(places[i - 1]) - 0.02);
    }
    expect(road.slope(lip)).toBeGreaterThan(0.45);
    expect(road.slope(lip)).toBeLessThan(0.95);
    expect(road.height(lip + 40)).toBeLessThan(road.height(lip) - 40);
  });

  it("has only gentle waves before that, and none at the station", () => {
    for (let x = 0; x < road.at.winter - 70; x++) {
      expect(Math.abs(road.height(x))).toBeLessThan(11);
      expect(Math.abs(road.height(x + 1) - road.height(x))).toBeLessThan(0.75);
    }
    for (let x = 0; x < road.at.spring - 10; x++) expect(road.height(x)).toBe(0);
  });

  it("follows the vehicle with a calm camera", () => {
    expect(road.cameraAt(0)).toEqual({ x: 0, y: 0, dip: 0 });
    let last = road.cameraAt(TIMES.go);
    for (const t of seconds(TIMES.go, TIMES.jump)) {
      const camera = road.cameraAt(t);
      expect(Math.abs(camera.x - last.x)).toBeLessThan(road.v * STEP * 1.4 + 1);
      expect(Math.abs(camera.y - last.y)).toBeLessThan(home.H * STEP * 1.2);
      expect(camera.x).toBeGreaterThanOrEqual(0); // to the left of the station there is no world
      last = camera;
    }
  });

  it("never lets a wheel sink below the lower edge of the screen, not even at the end of a long wagon uphill", () => {
    for (const long of LENGTHS)
      for (const t of seconds(0, TIMES.jump))
        for (const axle of [20, long / 2, long - 24]) {
          const x = Math.min(road.at.lip, road.wayAt(t, long) - long / 2 + axle);
          const foot = road.base - road.height(x) + road.cameraAt(t).y;
          if (foot > home.H) expect.fail(`a wheel at row ${foot} at ${t} s, ${long} px long`);
        }
  });

  it("shows the whole vehicle until it jumps, and at least the tractor of one that is too long", () => {
    // for a moment, a phone may lose sight of a bit: the nose leaps forward at the start, and slipping, it slides back
    const [leap, slide] = [10, 18];
    for (const long of LENGTHS) {
      const hidden = Math.max(0, long + 4 - home.W);
      for (const t of seconds(0, TIMES.jump)) {
        const rear = road.wayAt(t, long) - long / 2 - road.cameraAt(t).x;
        expect(rear).toBeGreaterThan(-hidden - slide);
        expect(rear + long).toBeLessThan(home.W + leap);
      }
      expect(road.wayAt(0, long) + long / 2).toBeLessThan(home.W);
    }
  });

  it("is the same road for a longer vehicle", () => {
    for (const long of LENGTHS) {
      const own = layRoad(home, long);
      expect(own.at).toEqual(road.at);
      for (const t of seconds(0, TIMES.jump + 1).filter((_, i) => i % 20 === 0)) {
        expect(own.cameraAt(t)).toEqual(road.cameraAt(t));
        expect(own.wayAt(t)).toBe(road.wayAt(t, long));
        expect(own.height(own.wayAt(t))).toBe(road.height(road.wayAt(t, long)));
      }
    }
  });

  it("never goes backwards with a longer vehicle either, except where the wheels slip", () => {
    for (const long of LENGTHS)
      for (const t of seconds(TIMES.go, TIMES.jump))
        if (!slipping(t)) expect(road.wayAt(t, long)).toBeGreaterThanOrEqual(road.wayAt(t - STEP, long) - 1e-6);
  });

  it("is over the edge with the same part of its nose, however long it is", () => {
    for (const long of LENGTHS)
      expect(Math.abs(road.wayAt(TIMES.jump, long) + long / 2 - road.at.lip - 45)).toBeLessThan(1);
  });

  it("knows how far it can be seen", () => {
    expect(road.cameraAt(TIMES.jump + 0.4).x + home.W).toBeLessThan(road.end + home.W * 0.2);
    expect(road.cameraAt(TIMES.jump + 0.9).y).toBeGreaterThan(home.H);
  });
});
