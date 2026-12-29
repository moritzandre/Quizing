import { describe, expect, it } from "vitest";
import { SEATS } from "../../lib/launch.js";
import { layRoad } from "./rideRoad.js";
import { layStation } from "./rideStation.js";

const SCREENS = {
  tv: { W: 480, H: 270 },
  low: { W: 427, H: 227 },
  huge: { W: 768, H: 432 },
  tablet: { W: 256, H: 341 },
  phone: { W: 195, H: 422 },
  smallPhone: { W: 180, H: 320 },
  lyingPhone: { W: 422, H: 195 },
};
const stationOf = (home) => layStation(home, layRoad(home));
const crewOf = (station, n) => Array.from({ length: n }, (_, i) => station.crewAt(i, n));

describe.each(Object.entries(SCREENS))("the platform on a %s", (_, home) => {
  const station = stationOf(home);
  const { platform, rows } = station;

  it("has a place for everybody, on its boards and not beside them", () => {
    expect(platform.back).toBeLessThan(rows.back);
    expect(rows.back).toBeLessThan(rows.front);
    expect(rows.front).toBeLessThan(platform.front);
    for (let n = 1; n <= SEATS; n++)
      for (const { x, y, back } of crewOf(station, n)) {
        expect(y).toBe(back ? rows.back : rows.front);
        expect(x - 7).toBeGreaterThanOrEqual(platform.x0);
        expect(x + 7).toBeLessThanOrEqual(platform.x1);
      }
  });

  it("lets nobody disappear behind anybody else", () => {
    for (let n = 2; n <= SEATS; n++) {
      const crew = crewOf(station, n);
      crew.forEach((a, i) => {
        for (const b of crew.slice(0, i))
          // (a face is 15 wide; whoever stands in the second row looks over two shoulders)
          expect(Math.abs(a.x - b.x)).toBeGreaterThanOrEqual(a.back === b.back ? 14 : 7);
      });
      const next = (a) => Math.min(...crew.filter((b) => b.back === a.back && b.x > a.x).map((b) => b.x - a.x));
      for (const a of crew) if (next(a) < Infinity) expect(Math.abs(next(a) - a.gap)).toBeLessThanOrEqual(1);
    }
  });
});

describe("the station on a television", () => {
  const { platform, rows, crewAt, vane, house } = stationOf(SCREENS.tv);

  it("has room for eight people side by side", () => {
    expect(crewOf({ crewAt }, 8).some(({ back }) => back)).toBe(false);
    expect(crewOf({ crewAt }, 9).some(({ back }) => back)).toBe(true);
    expect(rows.front - rows.back).toBeGreaterThanOrEqual(10);
  });

  it("only reaches far up at its edge, where no card is", () => {
    expect(vane.x + 13).toBeLessThan(SCREENS.tv.W * 0.12);
    expect(house.x).toBeLessThan(platform.x1);
  });
});
