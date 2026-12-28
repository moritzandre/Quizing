import { describe, expect, it, vi } from "vitest";
import { STRINGS } from "../i18n/strings.js";
import { emitCue, onCue } from "./cues.js";
import { EDITIONS } from "./edition.js";
import { COUNT, DEPARTURE, FLIGHT, LAUNCH, NO_SKIP, SEATS, crewOf } from "./launch.js";

describe("launch", () => {
  it("counts down, then flies; and the first press can't skip what it has just started", () => {
    expect(LAUNCH).toBe(COUNT + FLIGHT);
    expect(NO_SKIP).toBeLessThan(COUNT * 1000);
    expect(DEPARTURE).toBeLessThan(0); // it lies before every round
  });

  it("has words for it in every edition", () => {
    for (const edition of EDITIONS)
      for (const key of ["headline", "now", "board", "skip", "phone"])
        expect(STRINGS.en).toHaveProperty([`start.${key}.${edition}`]);
  });

  it("tells the scenery only what it needs to know about the players", () => {
    const ann = { id: "a", name: "Ann", score: 5, color: "#fff", emoji: "cat", deviceIds: ["d"] };
    expect(crewOf([ann, { id: "b" }])).toEqual([
      { id: "a", color: "#fff", emoji: "cat" },
      { id: "b", color: null, emoji: null },
    ]);
    expect(crewOf(undefined)).toEqual([]);
    expect(crewOf(Array.from({ length: 40 }, (_, i) => ({ id: `${i}` })))).toHaveLength(SEATS);
  });
});

describe("cues that stay true", () => {
  it("are told to a listener that comes later: where the quiz is, and who travels along", () => {
    const crew = crewOf([{ id: "a" }]);
    emitCue("here", { n: DEPARTURE });
    emitCue("crew", crew);
    emitCue("launch");
    const late = vi.fn();
    onCue(late)();
    expect(late.mock.calls).toEqual([
      ["here", { n: DEPARTURE }],
      ["crew", crew],
    ]); // (and nothing of the flight: whoever comes in the middle of it waits for the first round)

    emitCue("warp", { n: 2 });
    const later = vi.fn();
    onCue(later)();
    expect(later).toHaveBeenCalledWith("here", { n: 2 });
  });
});
