import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { onCue } from "../lib/cues.js";
import { DEPARTURE } from "../lib/launch.js";
import { using } from "./noPage.js";
import { useLiveCues } from "./useLiveCues.js";

/* What a screen that only gets to see snapshots makes of them. */

let stop = () => {};
afterEach(() => stop());

const STANDINGS = [{ id: "a", name: "Mara", color: "#6366f1", emoji: "ghost", score: 0 }];
const at = (stage, ri = 0) => ({ stage, ri, qi: 0, qKey: `${ri}-0` });
const now = (stage, more) => ({ stage, revealed: false, standings: STANDINGS, ...more });

/** A screen that has tuned in while everybody was gathering. */
async function screen(start) {
  const heard = [];
  stop = onCue((kind, detail) => void (kind !== "crew" && heard.push(detail ? `${kind} ${detail.n}` : kind)));
  heard.length = 0; // (whoever comes later is told where the quiz was last, here in the test before this one)
  let set;
  const page = await using(() => {
    const [room, setRoom] = useState({
      ...{ present: at("lobby"), live: now("lobby"), launching: false, lockedBy: null, misses: 0 },
      ...start,
    });
    set = setRoom;
    useLiveCues(room);
  });
  return {
    change: (patch) => page.act(() => set((was) => ({ ...was, ...patch }))),
    /** What has been announced since the last time. */
    heard: () => heard.splice(0).join(", "),
    leave: page.leave,
  };
}

describe("the way to the first round", () => {
  it("begins where everybody waits, and leads to round 1", async () => {
    const { change, heard, leave } = await screen();
    expect(heard()).toBe(`here ${DEPARTURE}`);
    await change({ present: at("start"), live: now("start") });
    expect(heard()).toBe(`here ${DEPARTURE}`);
    await change({ live: now("start", { launch: true }), launching: true });
    expect(heard()).toBe("launch");
    await change({ present: at("intro"), live: now("intro"), launching: false });
    expect(heard()).toBe("here 0");
    await leave();
  });

  it("isn't called back when a show starts the game and the flight with one press", async () => {
    // (each piece of news is on its way by itself: the flight may be there before the game is)
    const { change, heard, leave } = await screen();
    heard();
    await change({ live: now("start", { launch: true }), launching: true });
    await change({ present: at("start") });
    expect(heard()).toBe("launch");
    await leave();

    const both = await screen();
    both.heard();
    await both.change({ present: at("start"), live: now("start", { launch: true }), launching: true });
    expect(both.heard()).toBe("launch");
    await both.leave();
  });

  it("is broken off when the host's page is loaded again, and everybody is back at the start", async () => {
    const { change, heard, leave } = await screen({ present: at("start"), live: now("start") });
    await change({ live: now("start", { launch: true }), launching: true });
    heard();
    await change({ live: now("start"), launching: false });
    expect(heard()).toBe(`here ${DEPARTURE}`);
    await leave();
  });

  it("is waited for by whoever tunes in on the way", async () => {
    const { heard, leave } = await screen({ present: at("start"), live: now("start", { launch: true }) });
    expect(heard()).toBe(`here ${DEPARTURE}`);
    await leave();
  });
});
