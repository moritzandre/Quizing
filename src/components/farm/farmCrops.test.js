import { describe, expect, it } from "vitest";
import { hearInBeds, isHarvested, newGarden, skipAhead, sow, tend } from "./farmCrops.js";

const RIPE = 4;
const MANY = 40;

/** A valley of which there is nothing but the beds. They get up between `late` = −0.6 and 0.35, like in the real one. */
const beds = () => ({
  margin: 0,
  crates: [
    { got: 0, last: -9 },
    { got: 0, last: -9 },
  ],
  plants: Array.from({ length: MANY }, (_, i) => ({
    x: i * 12,
    crate: i % 2,
    turn: i / MANY,
    late: (((i * 7) % MANY) / MANY) * 0.95 - 0.6,
  })),
});
/** The quiz has got there. (The valley's clock never begins at 0, see START in farmLife.js.) */
const arrived = (how, t = 60, outAt) => {
  const v = beds();
  sow(v, newGarden(how, t, outAt), { t });
  return v;
};
/** Time goes by. @returns {number} What time it is then. */
const wait = (v, from, seconds, dt = 1 / 30) => {
  let t = from;
  while (t < from + seconds) tend(v, { t: (t += dt) }, dt);
  return t;
};
const stages = (v) => v.plants.map((p) => p.stage);
const ripe = (v) => stages(v).filter((stage) => stage === RIPE).length / MANY;
const taken = (v) => v.crates.reduce((sum, crate) => sum + crate.got, 0);

/** A round with so many questions, from its beginning to right before the harvest. */
const round = (questions) => {
  const v = arrived("sown");
  const grown = [v.garden.grown];
  let t = 60;
  for (let i = 0; i < questions; i++) {
    hearInBeds(v, "advance", t);
    t = wait(v, t, 9);
    grown.push(v.garden.grown);
  }
  return { v, t, steps: grown.slice(1).map((g, i) => g - grown[i]) };
};

describe("what grows in the beds", () => {
  it("grows with every question, and a little less each time", () => {
    const { steps } = round(6);
    expect(steps.every((step) => step > 0)).toBe(true);
    expect(steps).toEqual([...steps].sort((a, b) => b - a));
  });

  it("is ripe or almost ripe at the end of a round, however many questions that has", () => {
    for (const questions of [3, 8, 20])
      expect(Math.min(...stages(round(questions).v))).toBeGreaterThanOrEqual(RIPE - 1);
    expect(ripe(round(20).v)).toBeGreaterThan(0.8);
  });

  it("gets ripe by itself as well, for those who never hear of a question, but not so soon", () => {
    const v = arrived("sown");
    const t = wait(v, 60, 60);
    expect(Math.max(...stages(v))).toBe(2);
    wait(v, t, 180);
    expect(Math.min(...stages(v))).toBeGreaterThanOrEqual(RIPE - 1);
    expect(ripe(v)).toBeGreaterThan(0.4);
  });

  it("gets a good part further with a question, however long everybody has thought about the one before", () => {
    for (const seconds of [10, 60, 120]) {
      const v = arrived("sown");
      hearInBeds(v, "advance", 60);
      const t = wait(v, 60, seconds);
      const { grown } = v.garden;
      hearInBeds(v, "advance", t);
      wait(v, t, 5);
      expect(v.garden.grown - grown).toBeGreaterThan((RIPE - grown) * 0.3);
    }
  });

  it("is in the middle of it for somebody who comes later, and doesn't jump out of the ground just then", () => {
    const v = arrived("midway", 100);
    for (const { stage, since } of v.plants) {
      expect([2, 3]).toContain(stage);
      expect(since).toBeLessThan(0);
    }
  });

  it("comes out of the ground where the wind has been, and until then there is what was there before", () => {
    const outAt = (x) => 70 + x / 240;
    const v = arrived("sown", 69.5, outAt);
    expect(new Set(stages(v))).toEqual(new Set([-1]));
    wait(v, 69.5, 1.5);
    for (const { x, stage } of v.plants) if (Math.abs(outAt(x) - 71) > 0.1) expect(stage >= 0).toBe(outAt(x) < 71);

    // the season has stayed the same: these beds were full
    const same = arrived("home");
    const before = stages(same);
    expect(Math.min(...before)).toBeGreaterThanOrEqual(RIPE - 1);
    sow(same, newGarden("sown", 69.5, outAt), { t: 69.5 });
    expect(stages(same)).toEqual(before);
    wait(same, 69.5, 4);
    expect(Math.max(...stages(same))).toBeLessThan(RIPE - 1);
  });

  it("is there already, and doesn't jump out of the ground, if it has always stood there", () => {
    for (const [how, outAt] of [["sown", () => 63], ["bare"]]) {
      const v = beds();
      const tall = v.plants.slice(0, 4);
      for (const p of tall) p.early = true;
      sow(v, newGarden(how, 60, outAt), { t: 60 });
      for (const seconds of [0, 2]) {
        wait(v, 60, seconds);
        for (const p of v.plants) expect(p.stage >= 0, how).toBe(tall.includes(p));
      }
      expect(Math.max(...tall.map((p) => p.since))).toBeLessThan(0);
      wait(v, 62, 3);
      expect(Math.min(...stages(v))).toBe(0);
    }
  });
});

describe("the harvest", () => {
  it("gets everything ripe first, and then one after the other into the crates", () => {
    const { v, t } = round(3);
    hearInBeds(v, "fanfare", t);
    let now = wait(v, t, 0.65);
    expect(ripe(v)).toBe(1);
    expect(taken(v)).toBe(0);
    now = wait(v, now, 2);
    expect(taken(v)).toBeGreaterThan(5);
    expect(taken(v)).toBeLessThan(MANY);
    expect(isHarvested(v, now)).toBe(false);
    hearInBeds(v, "fanfare", now); // (the same one, said twice)
    now = wait(v, now, 1.5);
    expect(isHarvested(v, now)).toBe(true);
    expect(taken(v)).toBe(MANY);
    expect(new Set(stages(v))).toEqual(new Set([-1]));
  });

  it("isn't the end, if the round goes on after all", () => {
    const { v, t } = round(4);
    hearInBeds(v, "fanfare", t);
    const now = wait(v, t, 5);
    hearInBeds(v, "advance", now);
    wait(v, now, 5);
    expect(isHarvested(v, now + 5)).toBe(false);
    expect(Math.min(...stages(v))).toBeGreaterThanOrEqual(RIPE - 2); // it catches up with what there was
    expect(taken(v)).toBe(0);
  });

  it("is over at once where nothing may move", () => {
    const v = arrived("midway");
    hearInBeds(v, "advance", 60);
    skipAhead(v, { t: 60 });
    expect(v.garden.grown).toBe(v.garden.goal);
    hearInBeds(v, "fanfare", 60);
    skipAhead(v, { t: 60 });
    expect(isHarvested(v, 60)).toBe(true);
    expect(taken(v)).toBe(MANY);
  });
});
