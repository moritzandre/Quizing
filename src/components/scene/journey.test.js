import { describe, expect, it, vi } from "vitest";
import { createCrew, dice, lazily, settleDown } from "./journey.js";

describe("lazily", () => {
  it("paints one picture at a time, and each only once", () => {
    const makers = { near: vi.fn(() => "near"), far: vi.fn(() => "far") };
    const pictures = lazily(makers);
    expect(makers.near).not.toHaveBeenCalled();
    pictures.work();
    expect(makers.near).toHaveBeenCalledTimes(1);
    expect(makers.far).not.toHaveBeenCalled();
    expect(pictures.get("far")).toBe("far"); // needed before its turn
    for (let i = 0; i < 5; i++) pictures.work();
    expect(pictures.get("near")).toBe("near");
    for (const make of Object.values(makers)) expect(make).toHaveBeenCalledTimes(1);
  });

  it("goes on with an unfinished picture bit by bit, or finishes it when it is needed", () => {
    // four strips; without a time limit it does all of them
    const big = () => {
      const picture = { strips: 0, limits: [] };
      picture.work = (until) => {
        picture.limits.push(until);
        do picture.strips++;
        while (picture.strips < 4 && until === undefined);
        return picture.strips >= 4;
      };
      return picture;
    };
    const slow = lazily({ big, next: () => "next" });
    slow.work();
    slow.work();
    const picture = slow.get("big");
    expect(picture.strips).toBe(4);
    expect(picture.limits).toEqual([expect.any(Number), expect.any(Number), undefined]);
    slow.get("big");
    expect(picture.limits).toHaveLength(3); // finished is finished
  });
});

describe("createCrew", () => {
  const face = vi.fn((color, emoji, i) => `${color}/${emoji}/${i}`);
  const crewWith = (...ids) => ids.map((id) => ({ id, color: `c${id}`, emoji: "cat" }));
  const place = (i) => ({ x: 100 - i * 10 });

  it("gives everybody a seat, and lets whoever is new come running", () => {
    const crew = createCrew(face, (n) => ({ seats: n }));
    expect(crew.plan).toEqual({ seats: 0 });
    crew.set(crewWith("a", "b"));
    crew.settle(place);
    expect(crew.plan).toEqual({ seats: 2 });
    expect(crew.list.map((one) => [one.id, one.i, one.x])).toEqual([
      ["a", 0, 100],
      ["b", 1, 90],
    ]);

    face.mockClear();
    crew.set(crewWith("b", "c")); // a has left, so b moves up, and c is new
    expect(face).toHaveBeenCalledTimes(1);
    expect(crew.list.map((one) => [one.id, one.i, one.x])).toEqual([
      ["b", 0, 90],
      ["c", 1, null],
    ]);
    const run = (secs) => {
      for (let t = 0; t < secs; t += 0.05) crew.gather(0.05, place, () => -20, 40, true);
    };
    run(0.3);
    expect(crew.list[1].x).toBeGreaterThan(-20);
    expect(crew.list[1].x).toBeLessThan(90);
    run(8);
    expect(crew.list.map((one) => one.x)).toEqual([100, 90]);
  });

  it("draws somebody anew who has changed their avatar, and copes with junk", () => {
    const crew = createCrew(face, () => ({}));
    crew.set([{ id: "a", color: "red", emoji: "cat" }]);
    crew.settle(place);
    crew.set([{ id: "a", color: "blue", emoji: "cat" }]);
    expect(crew.list[0]).toMatchObject({ face: "blue/cat/0", x: 100 });
    crew.set("junk");
    expect(crew.list).toEqual([]);
  });

  it("asks for the vehicle anew when that has become another one, and everybody stays where they are", () => {
    let wide = false;
    const crew = createCrew(face, (n) => ({ seats: n, wide }));
    crew.set(crewWith("a", "b"));
    crew.settle(place);
    const before = [...crew.list];
    wide = true;
    expect(crew.plan).toEqual({ seats: 2, wide: false });
    crew.replan();
    expect(crew.plan).toEqual({ seats: 2, wide: true });
    expect(crew.list).toEqual(before);
  });
});

describe("journey", () => {
  it("rolls the same dice on every screen", () => {
    for (let i = 0; i < 50; i++) {
      expect(dice(i, 3)).toBe(dice(i, 3));
      expect(dice(i, 3)).toBeGreaterThanOrEqual(0);
      expect(dice(i, 3)).toBeLessThan(1);
    }
  });

  it("comes to rest", () => {
    expect([-1, 0, 1, 2].map(settleDown)).toEqual([0, 0, 1, 1]);
    expect(settleDown(0.5)).toBeGreaterThan(0.5);
  });
});
