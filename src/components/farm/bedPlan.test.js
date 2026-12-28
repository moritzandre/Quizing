import { describe, expect, it } from "vitest";
import { cropOfRound, OVER, planBed, TALLEST } from "./bedPlan.js";
import { SEASONS } from "./seasons.js";

const SCREENS = {
  tv: { w: 1920, h: 1080, present: true },
  "a small TV": { w: 960, h: 540, present: true },
  "a TV in 4K": { w: 3840, h: 2160, present: true },
  host: { w: 1440, h: 900, present: false },
  "a low window": { w: 1366, h: 768, present: false },
  phone: { w: 390, h: 844, present: false },
  "a narrow phone": { w: 360, h: 640, present: false },
};
const quizzes = Object.entries(SCREENS).flatMap(([name, page]) =>
  [2, 3, 6, 12, 20, 33].flatMap((total) =>
    [0, Math.floor(total / 2), total - 1].map((current) => ({
      name: `${name}, round ${current + 1} of ${total}`,
      page,
      total,
      current,
      plan: planBed({ ...page, total, current }),
    })),
  ),
);
/** Those that don't keep a rule. */
const breaking = (rule) => quizzes.filter((quiz) => !rule(quiz)).map(({ name }) => name);

describe("the long bed of the quiz", () => {
  it("has a plot for every round, and fits on every screen", () => {
    expect(breaking(({ plan, total }) => plan.places.length === total)).toEqual([]);
    expect(breaking(({ plan, page }) => plan.W * plan.zoom <= page.w - 16)).toEqual([]);
  });

  it("leaves the picture of the round its room on a laptop", () => {
    const laptops = quizzes.filter(({ page, total }) => !page.present && page.w > 640 && total <= 20);
    expect(laptops.length).toBeGreaterThan(0);
    for (const { name, page, plan } of laptops) expect((plan.H - OVER) * plan.zoom, name).toBeLessThan(page.h / 8);
  });

  it("is a single row on a TV and on a laptop, and two on a phone, up to twenty rounds", () => {
    const rows = ({ plan }) => new Set(plan.places.map(({ bed }) => bed)).size;
    expect(breaking((quiz) => quiz.total > 20 || rows(quiz) <= (quiz.page.w < 640 ? 2 : 1))).toEqual([]);
  });

  it("lines its plots up inside of the boards, that of this round being the widest", () => {
    expect(
      breaking(({ plan: { places } }) =>
        places.every(({ left, width, bed }, i) => {
          const next = places[i + 1];
          return left > bed.x && left + width < bed.x + bed.w && (next?.bed !== bed || next.left === left + width);
        }),
      ),
    ).toEqual([]);
    expect(
      breaking(({ plan: { places }, current }) => places.every(({ width }) => width <= places[current].width)),
    ).toEqual([]);
  });

  it("has room for the tallest plant, and for a round number in every plot", () => {
    expect(breaking(({ plan }) => plan.places[0].foot - TALLEST > 0 && plan.places[0].foot > OVER)).toEqual([]);
    expect(breaking(({ plan }) => plan.places.every(({ width }) => width >= 15))).toEqual([]);
  });

  it("grows what grows in the valley on that day", () => {
    for (let n = 0; n < 16; n++) expect(SEASONS[n % 8].crops).toContain(cropOfRound(n));
    expect(new Set(Array.from({ length: 16 }, (_, n) => cropOfRound(n))).size).toBe(16);
  });
});
