import { describe, expect, test } from "vitest";
import { podiumFor, scoreOnStep } from "./podium.js";
import { rowsFor } from "./rows.js";

/* What the picture has for the stage: with and without cameras, wide and upright. */
const WIDE = [
  [1728, 588],
  [1728, 476],
  [1408, 680],
  [1240, 712],
  [1176, 712],
  [1176, 588],
  [1176, 528],
];
const UPRIGHT = [
  [1000, 832],
  [1000, 712],
  [1000, 588],
];
/* (its edges, and the sign above the rows) */
const room = ([w, h]) => ({ w: w - 16, h: h - 16 - 88 });
const upTo = (n) => Array.from({ length: n }, (_, i) => i + 1);

describe("the standings", () => {
  test("ten names can be read on a phone, however small the stage is", () => {
    for (const box of [...WIDE, ...UPRIGHT])
      for (const n of upTo(10)) {
        expect(rowsFor(n, room(box), 2).name, `${n} in ${box}`).toBeGreaterThanOrEqual(32);
        expect(rowsFor(n, room(box), 4).name, `${n} in ${box}, thousands of points`).toBeGreaterThanOrEqual(30);
      }
  });

  test("everybody has a place of their own, and nobody is outside", () => {
    for (const box of [...WIDE, ...UPRIGHT])
      for (const n of upTo(14)) {
        const space = room(box);
        const { high, width, w, h, at } = rowsFor(n, space, 3);
        expect(w).toBeLessThanOrEqual(space.w);
        expect(h).toBeLessThanOrEqual(space.h);
        const places = upTo(n).map((i) => at(i - 1));
        expect(new Set(places.map(({ x, y }) => `${x} ${y}`)).size).toBe(n);
        for (const { x, y } of places) {
          expect(x + width).toBeLessThanOrEqual(w);
          expect(y + high).toBeLessThanOrEqual(h);
        }
      }
  });

  test("a second column comes when it makes the names larger, not before", () => {
    const columns = (n, box) => new Set(upTo(n).map((i) => rowsFor(n, room(box), 2).at(i - 1).x)).size;
    expect(columns(5, WIDE[0])).toBe(1);
    expect(columns(8, WIDE[0])).toBe(2);
    expect(columns(8, UPRIGHT[0])).toBe(1);
  });

  test("where there is no room at all, nothing breaks", () => {
    for (const h of [-120, 0, 40]) expect(rowsFor(8, { w: 380, h }, 2).name, `${h}`).toBeGreaterThan(0);
  });
});

describe("the podium", () => {
  const stand = (places, box, fine) => {
    const draw = places.length > 1 && places.every((place) => !place);
    const ranked = places.map((place) => ({ place }));
    return podiumFor(ranked, draw ? 0 : places.filter((place) => !place).length, room(box), fine);
  };

  test("the winner's trophy is a large one, and everybody else can be read", () => {
    for (const box of [...WIDE, ...UPRIGHT])
      for (const places of [[0], [0, 1], [0, 1, 2], [0, 0, 2], [0, 1, 2, 2], [0, 1, 2, 3, 4]]) {
        expect(stand(places, box).zoom, `${places} in ${box}`).toBeGreaterThanOrEqual(2);
      }
    for (const box of [...WIDE, ...UPRIGHT])
      for (const places of [upTo(10).map((n) => n - 1), [0, 0, 2, 2, 4, 5, 6, 7]]) {
        const { count, left } = stand(places, box);
        expect(rowsFor(places.length - count, left, 2).name, `${places} in ${box}`).toBeGreaterThanOrEqual(32);
      }
  });

  test("whoever shares a place stands together, on the podium or beside it", () => {
    expect(stand([0, 1, 2, 2, 2, 2], WIDE[0]).count).toBe(2);
    expect(stand([0, 1, 2, 2, 2], WIDE[0]).count).toBe(5);
    expect(stand([0, 1, 2, 2, 2], WIDE[5]).count).toBe(2);
  });

  test("where too many share the first place, there is no podium", () => {
    const { count, left } = stand([0, 0, 0, 0, 0, 0], WIDE[0]);
    expect(count).toBe(0);
    expect(left).toEqual(room(WIDE[0]));
  });

  test("a trophy is as large as it is drawn, however fine the screen is: it stays on its step, and below the sign", () => {
    const box = [1192, 740];
    // (viewers, and guests at desks and on phones)
    for (const fine of [1, 0.315, 0.61, 0.63, 0.83, 0.945, 1.22, 1.5, 3])
      for (const places of [[0], [0, 1, 2], [0, 1, 2, 3, 4, 5, 6], [0, 0, 0, 3, 4]]) {
        const { zoom, soft, heights, width } = stand(places, box, fine);
        const at = `${places} at ${fine}`;
        if (soft) expect(fine, at).not.toBe(1);
        else expect(zoom * fine, at).toBeCloseTo(Math.round(zoom * fine), 5);
        expect(zoom, at).toBeGreaterThanOrEqual(1.5);
        expect(80 * zoom + 76 + heights[0] + 24, at).toBeLessThanOrEqual(room(box).h);
        if (places[1] === 0) expect(84 * zoom, at).toBeLessThanOrEqual(width + 12);
      }
  });

  test("on a narrow step the score matters more than the place", () => {
    expect(scoreOnStep(45, 264, 104)).toEqual({ type: 48, numbered: true });
    expect(scoreOnStep(1200, 176, 104)).toEqual({ type: 32, numbered: false });
  });
});
