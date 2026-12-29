import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { onCue } from "../lib/cues.js";
import { DEPARTURE } from "../lib/launch.js";
import { using } from "./noPage.js";
import { useLiveCues } from "./useLiveCues.js";

/* What a screen that only gets to see snapshots makes of them. */

let stop = () => {};
afterEach(() => stop());

const STANDINGS = [
  { id: "a", name: "Mara", color: "#6366f1", emoji: "ghost", score: 0 },
  { id: "b", name: "Tom", color: "#10b981", emoji: "fox", score: 0 },
];
const at = (stage, ri = 0) => ({ stage, ri, qi: 0, qKey: `${ri}-0` });
const now = (stage, more) => ({ stage, revealed: false, standings: STANDINGS, ...more });
const scored = (score) => [{ ...STANDINGS[0], score }, STANDINGS[1]];

const inWords = (kind, detail) => {
  if (!detail) return kind;
  if (detail.id) return `${kind} ${detail.id} ${detail.delta}`;
  return `${kind} ${detail.n}${detail.over ? ", over" : ""}`;
};

/** A screen that has tuned in while everybody was gathering, or as `start` says. `opts` are the hook's. */
async function screen(start, opts) {
  const heard = [];
  stop = onCue((kind, detail) => void (kind !== "crew" && heard.push(inWords(kind, detail))));
  heard.length = 0; // (whoever comes later is told where the quiz was last, here in the test before this one)
  let set;
  const page = await using(() => {
    const [room, setRoom] = useState({
      ...{ present: at("lobby"), live: now("lobby"), launching: false, lockedBy: null, misses: 0 },
      ...start,
    });
    set = setRoom;
    useLiveCues(room, opts);
  });
  return {
    change: (patch) => page.act(() => set((was) => ({ ...was, ...patch }))),
    /** What has been announced since the last time. */
    heard: () => heard.splice(0).join("; "),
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

describe("the way through the rounds", () => {
  const asked = (ri) => ({ present: at("question", ri), live: now("question") });
  const intro = (ri) => ({ present: at("intro", ri), live: now("intro") });

  it("is left to the round's gate where there is one", async () => {
    const { change, heard, leave } = await screen(asked(0));
    expect(heard()).toBe("here 0");
    await change(intro(1));
    expect(heard()).toBe("");
    await change(asked(1));
    expect(heard()).toBe("here 1; advance"); // (the intro can be cut short)
    await leave();
  });

  it("is announced to the scenery of a screen without a gate, like the remote", async () => {
    const { change, heard, leave } = await screen(asked(0), { gate: false });
    heard();
    await change(intro(1));
    expect(heard()).toBe("warp 1");
    await change({ live: now("intro", { standings: scored(5) }) }); // (one more piece of news isn't one more flight)
    expect(heard()).toBe("");
    await change(asked(1));
    expect(heard()).toBe("here 1; advance");
    await leave();
  });

  it("needs no flight for whoever tunes in during an intro", async () => {
    const plain = await screen(intro(3), { gate: false });
    expect(plain.heard()).toBe("here 3");
    await plain.leave();
    const gated = await screen(intro(3));
    expect(gated.heard()).toBe(""); // (its gate says it)
    await gated.leave();
  });

  it("ends in a world that has been won", async () => {
    const { change, heard, leave } = await screen(asked(2));
    heard();
    await change({ present: at("end", 2), live: now("end") });
    expect(heard()).toBe("here 2, over; win");
    await leave();
  });

  it("is over for whoever tunes in at the end, and the fanfare has long been played", async () => {
    const { heard, leave } = await screen({ present: at("end", 2), live: now("end") });
    expect(heard()).toBe("here 2, over");
    await leave();
  });
});

describe("a question", () => {
  const inside = { present: at("question"), live: now("question") };

  it("says who has got something, and who has lost something", async () => {
    const { change, heard, leave } = await screen(inside);
    heard();
    await change({ live: now("question", { revealed: true, standings: scored(10) }) });
    expect(heard()).toBe("correct; points a 10");
    await change({ live: now("question", { revealed: true, standings: scored(5) }) });
    expect(heard()).toBe("wrong; lost a -5");
    await leave();
  });

  it("is only revealed when nobody has earned anything", async () => {
    const { change, heard, leave } = await screen(inside);
    heard();
    await change({ live: now("question", { revealed: true }) });
    expect(heard()).toBe("reveal");
    await leave();
  });

  it("hears the buzzer, and that an answer was wrong", async () => {
    const { change, heard, leave } = await screen(inside);
    heard();
    await change({ lockedBy: "phone-1" });
    expect(heard()).toBe("buzz");
    await change({ lockedBy: null, misses: 1 });
    expect(heard()).toBe("wrong");
    await leave();
  });

  it("knows that a bust is one, although the others gain", async () => {
    const { change, heard, leave } = await screen(inside);
    heard();
    await change({ live: now("question", { whoknows: { result: "bust" }, standings: scored(2) }) });
    expect(heard()).toBe("wrong; points a 2");
    await leave();
  });

  it("isn't mixed up with the one before", async () => {
    const { change, heard, leave } = await screen({ ...inside, live: now("question", { revealed: true }) });
    heard();
    await change({ present: { ...at("question"), qi: 1, qKey: "0-1" }, live: now("question") });
    expect(heard()).toBe("here 0; advance");
    await leave();
  });
});
