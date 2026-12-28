import { describe, expect, it } from "vitest";
import { cropOfRound, FRONT, planBed } from "./bedPlan.js";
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
    // with grass at both ends
    expect(breaking(({ plan }) => plan.places.every(({ bed }) => bed.x > 1 && bed.x + bed.w < plan.W - 1))).toEqual([]);
  });

  it("leaves the rest of the host's page its room, on a laptop and on a phone", () => {
    const high = ({ H, zoom, build }) => (H - build.over) * zoom;
    const most = ({ w, h }) => (w > 640 ? h / 8 : 110);
    expect(breaking(({ plan, page, total }) => page.present || total > 20 || high(plan) < most(page))).toEqual([]);
  });

  it("is a single row on a TV and on a laptop, and two on a phone, up to twenty rounds", () => {
    expect(breaking(({ plan, page, total }) => total > 20 || plan.rows <= (page.w < 640 ? 2 : 1))).toEqual([]);
    expect(breaking(({ plan }) => new Set(plan.places.map(({ bed }) => bed)).size === plan.rows)).toEqual([]);
  });

  it("lets nothing stand in front of the numbers of the row behind", () => {
    const several = quizzes.filter(({ plan }) => plan.rows > 1);
    expect(several.length).toBeGreaterThan(0);
    for (const { name, plan } of several) {
      const [{ bed }] = plan.places;
      const inFront = plan.places.find((place) => place.bed !== bed);
      // the digits begin below the upper edge of the board, and are five pixels high
      const free = bed.y + bed.h - FRONT + 1 + 5;
      expect(inFront.foot - plan.build.others, name).toBeGreaterThanOrEqual(free);
    }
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
    expect(breaking(({ plan: { places, build } }) => places[0].foot > Math.max(build.tallest, build.over))).toEqual([]);
    expect(breaking(({ plan }) => plan.places.every(({ width }) => width >= 15))).toEqual([]);
  });

  it("grows what grows in the valley on that day", () => {
    for (let n = 0; n < 16; n++) expect(SEASONS[n % 8].crops).toContain(cropOfRound(n));
    expect(new Set(Array.from({ length: 16 }, (_, n) => cropOfRound(n))).size).toBe(16);
  });
});
