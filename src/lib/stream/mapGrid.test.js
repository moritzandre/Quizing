import { describe, expect, it } from "vitest";
import { GRID, cellAt, cellMiddle, crowdSpot, readCell } from "./mapGrid.js";
import { haversineKm } from "../model.js";

const PLACES = {
  Paris: [48.86, 2.35],
  "New York": [40.71, -74.01],
  Sydney: [-33.87, 151.21],
  "Cape Town": [-33.92, 18.42],
  Anadyr: [64.73, 177.51],
  Suva: [-18.14, 178.44],
};

describe("the fields of the map", () => {
  it("every one is a letter and a digit, and its middle lies in it", () => {
    for (const column of GRID.columns)
      for (let row = 1; row <= 9; row++) {
        const { lat, lng } = cellMiddle(`${column}${row}`);
        expect(cellAt(lat, lng)).toBe(`${column}${row}`);
      }
  });

  it("go from the date line eastwards and from the north down", () => {
    expect(cellAt(74, -179)).toBe("A1");
    expect(cellAt(-59, 179)).toBe("X9");
    expect(cellAt(...PLACES.Paris)).toBe("M2");
    expect(cellAt(...PLACES["New York"])).toBe("H3");
    expect(cellAt(...PLACES.Sydney)).toBe("W8");
  });

  it("the poles belong to the last ones, and a map that was turned around the world changes nothing", () => {
    expect(cellAt(89, 2)).toBe("M1");
    expect(cellAt(-80, 2)).toBe("M9");
    expect(cellAt(48.86, 362.35)).toBe("M2");
    expect(cellAt(10, 180)).toBe("A5");
  });
});

describe("reading a field", () => {
  it("however somebody writes it", () => {
    for (const text of ["K7", "k7", "k 7", "K-7", "7k", "7 K", " K7! ", "K7 K7", "ich sage K7", "K7 100%", "(k7)"])
      expect(readCell(text), text).toBe("K7");
  });

  it("only if there is exactly one", () => {
    for (const text of ["J7 or K7", "B2B", "7TV", "Z4", "K0", "K", "7", "K77", "Paris", "", "i have a 1 in maths"])
      expect(readCell(text), text).toBeNull();
  });
});

describe("where a crowd points", () => {
  it("nowhere without votes", () => {
    expect(crowdSpot({})).toBeNull();
    expect(crowdSpot({ K7: 0 })).toBeNull();
  });

  it("at the middle of a field, or between two that share the votes", () => {
    expect(crowdSpot({ K7: 5 })).toEqual({ ...cellMiddle("K7"), cell: "K7" });
    const between = crowdSpot({ K7: 5, L7: 5 });
    expect(between.lat).toBeCloseTo(cellMiddle("K7").lat);
    expect(between.lng).toBeCloseTo(cellMiddle("K7").lng + 7.5);
  });

  it("where most of them are close together, not at the one field that is ahead by a vote", () => {
    const { cell } = crowdSpot({ C3: 6, M2: 5, M3: 5, N2: 4, L2: 1 });
    expect(cell).toBe("M2");
  });

  it("also across the date line", () => {
    const { lat, lng } = crowdSpot({ X1: 3, A1: 3 });
    expect(lat).toBeCloseTo(67.5);
    expect(Math.abs(lng)).toBeCloseTo(180);
  });

  it("is closer to the place than the field that was named most", () => {
    // (a small generator of its own, so that it is the same crowd every time)
    let seed = 7;
    const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    const bell = () => (random() + random() + random() + random() - 2) * 1.7;
    let crowd = 0;
    let field = 0;
    for (let round = 0; round < 40; round++)
      for (const [lat, lng] of Object.values(PLACES)) {
        const votes = {};
        for (let i = 0; i < 60; i++) {
          // one in five has no idea, the others are about 1200 km off
          const lost = random() < 0.2;
          const cell = lost
            ? cellAt(75 - random() * 135, random() * 360 - 180)
            : cellAt(lat + bell() * 8, lng + (bell() * 8) / Math.cos((lat * Math.PI) / 180));
          votes[cell] = (votes[cell] || 0) + 1;
        }
        const most = Object.keys(votes).reduce((a, b) => (votes[b] > votes[a] ? b : a));
        const off = (spot) => haversineKm(lat, lng, spot.lat, spot.lng);
        crowd += off(crowdSpot(votes));
        field += off(cellMiddle(most));
      }
    expect(crowd).toBeLessThan(field * 0.7);
  });
});
