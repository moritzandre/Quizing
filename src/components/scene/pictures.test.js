import { describe, expect, it } from "vitest";
import { GRIDS, TALL, goneAt, lampsAround, leaveOrder } from "./pictures.js";

describe("leaveOrder", () => {
  it("lets every piece leave exactly once, in a shuffled order", () => {
    for (const [cols, rows] of Object.values(GRIDS)) {
      const n = cols * rows;
      const order = leaveOrder(n);
      expect([...order].sort((a, b) => a - b)).toEqual(Array.from({ length: n }, (_, i) => i));
      expect(order).not.toEqual(Array.from({ length: n }, (_, i) => i));
    }
  });

  it("is the same on every screen, so host and TV uncover the same pieces", () => {
    expect(leaveOrder(96)).toEqual(leaveOrder(96));
  });

  it("copes with a single piece and with none", () => {
    expect(leaveOrder(1)).toEqual([0]);
    expect(leaveOrder(0)).toEqual([]);
  });
});

describe("goneAt", () => {
  it("goes from nothing to everything and never back", () => {
    expect(goneAt(96, 0)).toBe(0);
    expect(goneAt(96, 1)).toBe(96);
    let before = 0;
    for (let p = 0; p <= 1; p += 0.01) {
      const now = goneAt(96, p);
      expect(now).toBeGreaterThanOrEqual(before);
      before = now;
    }
  });
});

describe("lampsAround", () => {
  const W = 199;
  const out = 6;
  const lamps = lampsAround(W, TALL, out, 11);

  it("starts at the bottom left and ends at the bottom right", () => {
    expect(lamps[0]).toEqual([-out, TALL]);
    expect(lamps.at(-1)).toEqual([W - 1 + out, TALL]);
  });

  it("keeps all of them on the frame, never on the picture", () => {
    for (const [x, y] of lamps) {
      const beside = x === -out || x === W - 1 + out;
      expect(beside || y === -out).toBe(true);
      expect(y).toBeLessThanOrEqual(TALL);
      expect(y).toBeGreaterThanOrEqual(-out);
    }
  });

  it("looks the same on both sides", () => {
    const mirrored = lamps.map(([x, y]) => [W - 1 - x, y]).reverse();
    lamps.forEach(([x, y], i) => {
      expect(Math.abs(x - mirrored[i][0])).toBeLessThanOrEqual(1);
      expect(Math.abs(y - mirrored[i][1])).toBeLessThanOrEqual(1);
    });
  });
});
