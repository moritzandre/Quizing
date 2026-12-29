import { describe, expect, it } from "vitest";
import { COLUMNS, EDGE, floorOf, growth, numberSize, planPlot, plotScale, PRIZE, TOWER } from "./plotPlan.js";

/** Plots as they really occur: [screen, width, height in CSS pixels, pixels per CSS pixel, what its number may be like]. */
const HOST = { least: 16, most: 0.62 };
const TV = { least: 24, most: 0.78 };
const REMOTE = { least: 10, most: 0.78 };
const ROOMS = [
  ["host", 180, 80, 1, HOST],
  ["host", 137, 80, 1, HOST],
  ["host", 101, 80, 1.25, HOST],
  ["host on a phone", 53, 64, 3, HOST],
  ["TV", 1152, 144, 1, TV],
  ["TV", 279, 144, 1, TV],
  ["TV", 182, 134, 1, TV],
  ["TV", 133, 144, 1, TV],
  ["TV, seven rows", 182, 96, 1, TV],
  ["TV, small", 97, 52, 1, TV],
  ["TV, 4K", 279, 144, 2, TV],
  ["remote", 66, 48, 3, REMOTE],
  ["remote", 39, 48, 3, REMOTE],
  ["remote", 39, 48, 2.625, REMOTE],
];
/** The smallest and the largest pictures of crops there are, seedlings first. */
const PLANTS = [
  [{ w: 9, h: 6 }, { w: 11, h: 7 }], // prettier-ignore
  [{ w: 11, h: 8 }, { w: 17, h: 9 }, { w: 13, h: 16 }], // prettier-ignore
  [{ w: 11, h: 10 }, { w: 21, h: 12 }, { w: 17, h: 28 }], // prettier-ignore
  [{ w: 11, h: 11 }, { w: 21, h: 15 }, { w: 17, h: 34 }], // prettier-ignore
  [{ w: 11, h: 11 }, { w: 21, h: 15 }, { w: 17, h: 34 }], // prettier-ignore
];
const GIANTS = [{ w: 28, h: 25 }, { w: 40, h: 29 }, { w: 32, h: 41 }]; // prettier-ignore

/** Every plot in every room, in art pixels, with numbers of two to four digits. */
const plots = ROOMS.flatMap(([name, wide, high, dpr, number]) => {
  const zoom = plotScale(high * dpr) / dpr;
  const room = { w: Math.round(wide / zoom), h: Math.round(high / zoom) };
  return [2, 3, 4].flatMap((digits) => {
    const type = numberSize({ w: wide, h: high, zoom, dpr, ...number }, digits);
    return PLANTS.flatMap((kinds, level) =>
      kinds.map((plant, i) => ({
        name: `${name} ${room.w}x${room.h}, ${digits} digits, level ${level}, plant ${i}`,
        type,
        spec: {
          ...{ ...room, number: type / zoom, digits, level, seed: level * 7 + i, plant },
          prize: level === PRIZE ? { ...GIANTS[i], h: Math.min(GIANTS[i].h, floorOf(room.h) + TOWER) } : null,
        },
      })),
    );
  });
});
/** Those that don't keep a rule. */
const breaking = (rule) => plots.filter(({ spec, type }) => !rule(spec, planPlot(spec), type)).map(({ name }) => name);
/** How high a plant is above the ground: giants stand as deep in it as they have to. */
const tall = (spec, { y, prize }) => (prize ? Math.min(spec.prize.h, y + TOWER) : spec.plant.h);

describe("the plots of the board", () => {
  it("get riper from row to row, and the last one has the prize", () => {
    for (const rows of [2, 3, 5, 7]) {
      const levels = Array.from({ length: rows }, (_, qi) => growth(qi, rows));
      expect(levels[0]).toBe(0);
      expect(levels.at(-1)).toBe(PRIZE);
      expect(levels).toEqual([...levels].sort((a, b) => a - b));
    }
    expect(growth(0, 5) < growth(1, 5) && growth(3, 5) < growth(4, 5)).toBe(true);
    // a board with a single row has no giants
    expect(growth(0, 1)).toBeLessThan(PRIZE);
  });

  it("grow another crop in each of eight categories", () => {
    expect(new Set(COLUMNS).size).toBe(8);
  });

  it("have a sharp number that fits on its sign, and the sign into the plot", () => {
    for (const [name, w, h, dpr, number] of ROOMS)
      for (const digits of [1, 2, 3, 4]) {
        const zoom = plotScale(h * dpr) / dpr;
        const type = numberSize({ w, h, zoom, dpr, ...number }, digits);
        expect(Number.isInteger(Math.round(type * dpr * 1e6) / 8e6), `${name}: ${type}`).toBe(true);
      }
    expect(breaking((spec, { sign }, type) => type > 0 && sign.w >= spec.number * spec.digits)).toEqual([]);
    expect(breaking((spec, { sign }) => sign.x >= 0 && sign.x + sign.w <= spec.w && sign.y > 0)).toEqual([]);
  });

  it("have something growing in them that keeps inside of the boards and in sight", () => {
    const all = ({ front, back }) => [...front, ...back];
    expect(breaking((spec, plan) => all(plan).length > 0)).toEqual([]);
    expect(
      breaking((spec, plan) =>
        all(plan).every(
          ({ x, y }) => x > EDGE.side && x < spec.w - EDGE.side && y > EDGE.back && y <= floorOf(spec.h) + 1,
        ),
      ),
    ).toEqual([]);
    // what looks over the rear edge still leaves the plot behind it alone
    expect(breaking((spec, plan) => all(plan).every((plant) => plant.y - tall(spec, plant) >= -TOWER - 1))).toEqual([]);
  });

  it("show at least half of the giant one", () => {
    const seen = (spec, { sign, back }) => {
      const giant = back.find((plant) => plant.prize);
      const [w, h] = [spec.prize.w, tall(spec, giant)];
      const left = giant.x - w / 2;
      const wide = Math.max(0, Math.min(sign.x + sign.w, left + w) - Math.max(sign.x, left));
      const high = Math.max(0, giant.y - Math.max(sign.y, giant.y - h));
      return 1 - (wide * high) / (w * h);
    };
    expect(breaking((spec, plan) => spec.level < PRIZE || seen(spec, plan) >= 0.5)).toEqual([]);
  });
});
