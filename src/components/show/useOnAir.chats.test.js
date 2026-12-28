import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { using } from "../noPage.js";
import { useOnAir } from "./useOnAir.js";

/* What the host's page makes of what the chats say. The conductor is a made-up one: it says what the test wants. */
vi.mock("../../lib/stream/moments.js", () => ({ momentAfter: () => null }));

const ROOM = { status: "connected", guests: [], buzz: null, out: [], misses: 0, cover: null, halt() {}, act() {} };
const LOU = { id: "chat:lou", name: "Lou's chat", chat: "lou", deviceIds: ["chat:lou"] };
const MAX = { id: "chat:max", name: "Max' chat", chat: "max", deviceIds: ["chat:max"] };
const on = { state: "on" };
/** A question that was put to the chats: what they are asked, and how many have said something. */
const about = (key, voters) => ({ key, live: { ask: { phase: "vote" }, voters } });
const votes = { answers: { "chat:lou": 1 }, pins: {}, shares: {}, crowd: null };

/** The first question of a round of a show, with the chats of Lou and Max. */
async function evening({ type = "choice", reveal, off = [], heard = {}, ...start } = {}) {
  let snapshot;
  const listeners = new Set();
  const hear = (news) => {
    snapshot = { settings: {}, rehearsal: false, link: "on", channels: { lou: on, max: on }, ready: {}, key: null, live: null, ...snapshot, ...news }; // prettier-ignore
    listeners.forEach((tell) => tell());
  };
  hear(heard);
  const told = [];
  const note =
    (what) =>
    (key, how = {}) =>
      void told.push(`${what} ${key}${how.counts === false ? " (doesn't count)" : ""}`);
  const show = {
    ...{ ask: note("ask"), drop: note("drop"), over: note("over"), worth() {}, buzzer() {}, left: () => 0 },
    get: () => snapshot,
    subscribe: (tell) => (listeners.add(tell), () => listeners.delete(tell)),
  };
  let setNow;
  const page = await using(() => {
    const [now, set] = useState({ qi: 0, stage: "question", revealed: false, reviewing: false, open: true, type, ...start }); // prettier-ignore
    setNow = set;
    const { qi, stage, revealed, reviewing, open } = now;
    const game = { id: "g", ri: 0, qi, stage, revealed, players: [LOU, MAX], show: { off } };
    return useOnAir({
      ...{
        show,
        room: { ...ROOM, ...now.room },
        game,
        round: { type: now.type, reveal },
        q: { q: "?" },
        qKey: `0-${qi}`,
      },
      ...{ options: ["a", "b"], open, reviewing, timer: 0, value: 10, steps: 1, lang: "en" },
    });
  });
  return {
    page,
    told,
    change: (patch) => page.act(() => setNow((was) => ({ ...was, ...patch }))),
    hear: (news) => page.act(() => hear(news)),
  };
}

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe("the chats are done", () => {
  it("when their votes are counted and one of them could be heard", async () => {
    const { page, hear } = await evening();
    expect(page.now).toMatchObject({ waits: true, done: false });
    await hear({ ready: { "g/0-0": votes } });
    expect(page.now).toMatchObject({ done: true, said: votes });
    await page.leave();
  });

  it("not when we are cut off from them: they are soon ready then, with nothing to say", async () => {
    const { page, hear } = await evening({ heard: { ready: { "g/0-0": votes }, link: "off" } });
    expect(page.now).toMatchObject({ ready: votes, done: false });
    await hear({ link: "on", channels: { lou: { state: "missing" }, max: { state: "missing" } } });
    expect(page.now.done).toBe(false);
    await hear({ channels: { lou: { state: "missing" }, max: on } });
    expect(page.now.done).toBe(true);
    await page.leave();
  });

  it("not when none of them plays along", async () => {
    const { page } = await evening({ off: ["lou", "max"], heard: { ready: { "g/0-0": votes } } });
    expect(page.now).toMatchObject({ waits: false, done: false });
    await page.leave();
  });
});

describe("what the picture hears about the chats", () => {
  it("is about the question on the screen", async () => {
    const { page, change, hear } = await evening({ heard: about("g/0-0", 7) });
    expect(page.now).toMatchObject({ voters: 7, live: { voters: 7 } });
    // (the next one is on, and the conductor hasn't heard of it yet)
    await change({ qi: 1 });
    expect(page.now).toMatchObject({ voters: 0, live: null });
    await hear(about("g/0-1", 2));
    expect(page.now).toMatchObject({ voters: 2, live: { voters: 2 } });
    await page.leave();
  });

  it("is nothing in a round that the chats only watch, and in the review of a pub-quiz round", async () => {
    const { page, change } = await evening({ heard: about("g/0-0", 7) });
    await change({ qi: 1, type: "toplist" });
    expect(page.now).toMatchObject({ part: "out", live: null });
    await page.leave();

    const pub = await evening({ reveal: "end", qi: 2, heard: about("g/0-2", 7) });
    await pub.change({ qi: 0, reviewing: true });
    expect(pub.page.now).toMatchObject({ voters: 0, live: null });
    await pub.page.leave();
  });
});

describe("the table is done", () => {
  it("is forgotten when the round goes through its questions once more", async () => {
    const finish = vi.fn();
    const { page, change } = await evening({ reveal: "end" });
    page.now.finish.current = finish;
    await page.act(() => page.now.conclude());
    expect(page.now).toMatchObject({ closing: true, concluding: true });
    await change({ reviewing: true });
    expect(page.now).toMatchObject({ closing: false, concluding: false });
    await page.act(() => vi.advanceTimersByTimeAsync(5000));
    expect(finish).not.toHaveBeenCalled();
    await page.leave();
  });

  it("is only the beginning: the answer comes when the chats are done, or a while after their time is over", async () => {
    for (const comes of [true, false]) {
      const finish = vi.fn();
      const { page, hear } = await evening();
      page.now.finish.current = finish;
      await page.act(() => page.now.conclude());
      await page.act(() => vi.advanceTimersByTimeAsync(1500));
      expect(finish).not.toHaveBeenCalled();
      if (comes) await hear({ ready: { "g/0-0": votes } });
      else await page.act(() => vi.advanceTimersByTimeAsync(1000));
      expect(finish).toHaveBeenCalled();
      await page.leave();
    }
  });
});

describe("a question that is left without an answer", () => {
  it("is dropped, also when it was the last one of its round, or of the quiz", async () => {
    for (const after of [{ open: false }, { open: false, stage: "end" }]) {
      const { page, change, told } = await evening();
      expect(told).toEqual(["ask g/0-0"]);
      await change(after);
      expect(told).toEqual(["ask g/0-0", "drop g/0-0"]);
      await page.leave();
    }
  });

  it("stays in the first pass of a pub-quiz round, where the answer is still to come", async () => {
    const { page, change, told } = await evening({ reveal: "end" });
    await change({ qi: 1 });
    expect(told).toEqual(["ask g/0-0", "ask g/0-1"]);
    await page.leave();
  });

  it("isn't one if the answer is out", async () => {
    const { page, change, told } = await evening();
    await change({ open: false, revealed: true });
    expect(told).toEqual(["ask g/0-0", "over g/0-0"]);
    await page.act(() => page.now.strike());
    expect(told.at(-1)).toBe("over g/0-0 (doesn't count)");
    await page.leave();
  });
});
