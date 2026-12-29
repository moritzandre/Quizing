import { useEffect, useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { using } from "../noPage.js";
import { useOpening } from "./useOpening.js";

/* The page of a guest, or the picture of the stream: what of a question may be seen, and what a press says about it. */

const HOST = { id: "host", host: true, chat: false };
const KIM = { id: "kim", host: false, chat: false };
const LOU = { id: "chat:lou", host: false, chat: true };
const buzzes = { phase: "buzz" };
const question = (qKey, more) => ({ stage: "question", qKey, roundType: "classic", q: { q: "?" }, ...more });

/**
 * What useSeat returns, as far as it matters here. `change` = something new has arrived. `quick` = the stage has
 * everything as soon as it is drawn.
 */
async function seat({ seated = true, quick = true, ...start } = {}) {
  const [tell, buzz] = [vi.fn(), vi.fn()];
  const frames = [];
  let setNow;
  const page = await using(() => {
    const [now, set] = useState({
      ...{ state: buzzes, present: null, live: null, qKey: null, opened: "", opens: null, show: { cast: [HOST, KIM] } },
      ...start,
    });
    setNow = set;
    const opening = useOpening({ hostNow: Date.now, ...now, ...(seated ? { tell, buzz } : null) });
    frames.push(opening.covered);
    const { there } = opening;
    const key = now.present?.stage === "question" ? now.present.qKey : null;
    useEffect(() => {
      if (quick && key) there(key);
    }, [key, there]);
    return opening;
  });
  const change = (news) => page.act(() => setNow((was) => ({ ...was, ...news })));
  const wait = (ms) => page.act(() => vi.advanceTimersByTimeAsync(ms));
  const press = async () => {
    let counts;
    await page.act(() => (counts = page.now.buzzer.press()));
    return counts;
  };
  return { page, change, wait, press, tell, buzz, frames };
}

beforeEach(() => {
  vi.useFakeTimers({ now: 1_800_000_000_000 });
});
afterEach(() => vi.useRealTimers());

describe("a question", () => {
  it("is covered until it opens for everybody, and the host hears that we have it", async () => {
    const { page, change, wait, tell } = await seat();
    await change({ qKey: "0-0", opened: "a" });
    expect(tell).not.toHaveBeenCalled(); // (nothing of it is here yet)
    await change({ present: question("0-0") });
    expect(tell.mock.calls).toEqual([[{ ready: "0-0|a|0" }]]);
    expect(page.now).toMatchObject({ covered: true, open: true, buzzer: { dark: true, early: false } });
    await change({ opens: Date.now() + 250 });
    await wait(240);
    expect(page.now.covered).toBe(true);
    await wait(10);
    expect(page.now).toMatchObject({ covered: false, open: true, buzzer: { dark: false } });
    await page.leave();
  });

  it("isn't seen for an instant, whichever of its parts arrives first", async () => {
    const { page, change, wait, frames } = await seat();
    await change({ present: question("0-0") });
    await change({ qKey: "0-0", opened: "a" });
    await change({ opens: Date.now() + 100 });
    expect(frames.slice(1)).toEqual(frames.slice(1).map(() => true));
    await wait(100);
    expect(page.now.covered).toBe(false);
    frames.length = 0;
    await change({ present: question("0-1") });
    await change({ qKey: "0-1", opened: "b", opens: null });
    expect(new Set(frames)).toEqual(new Set([true]));
    await page.leave();
  });

  it("has arrived when the stage says so: its pictures and clips take a while", async () => {
    const { change, tell, page } = await seat({ quick: false });
    const said = () => tell.mock.calls.map(([{ ready }]) => ready);
    const has = (...what) => page.act(() => page.now.there(...what));
    await change({ present: question("0-0") });
    await has("0-0");
    expect(said()).toEqual([]); // (which opening it is, we don't know yet)
    await change({ qKey: "0-0", opened: "a" });
    await has("0-0");
    await has("0-0", 2); // (once more after every hint: a clip among them begins when everybody has it)
    await has("0-0", 2);
    await change({ opened: "b" });
    expect(said()).toEqual(["0-0|a|0", "0-0|a|2", "0-0|b|2"]);

    const tile = { qKey: "1-0:0", present: question("1-0:0", { roundType: "jeopardy" }) };
    await change({ ...tile, opened: "c" });
    expect(said()).toHaveLength(3);
    await has("1-0:0");
    expect(said().at(-1)).toBe("1-0:0|c|0");
    // (the same tile once more, after they were back at the board: it has to be drawn anew)
    await change({ present: { stage: "board" } });
    await change({ ...tile, opened: "d" });
    expect(said()).toHaveLength(4);
    await page.leave();
  });

  it("is never covered again: not when its buzzer opens once more, and not for whoever comes in the middle", async () => {
    const { page, change, wait, frames, tell } = await seat();
    const late = { state: buzzes, present: question("0-0"), qKey: "0-0", opened: "a", opens: Date.now() - 5000 };
    await change(late);
    await wait(0);
    expect(page.now.covered).toBe(false);
    frames.length = 0;
    await change({ opened: "b", opens: Date.now() + 300 });
    expect(tell).toHaveBeenLastCalledWith({ ready: "0-0|b|0" });
    expect(page.now).toMatchObject({ covered: false, open: true, buzzer: { dark: true } });
    await wait(300);
    expect(page.now.buzzer.dark).toBe(false);
    expect(new Set(frames)).toEqual(new Set([false]));

    // (a clock that is wrong by an hour isn't worth more than the usual notice)
    await change({ opened: "c", opens: Date.now() + 3_600_000 });
    await wait(400);
    expect(page.now.buzzer.dark).toBe(false);
    await page.leave();
  });

  it("is there from the first moment for whoever comes in the middle, but never before the others have it", async () => {
    const pick = { state: { phase: "choice" }, present: question("0-0", { roundType: "choice" }) };
    for (const [opens, covered] of [
      [Date.now() - 5000, false],
      [Date.now() + 200, true],
    ]) {
      const { page, frames } = await seat({ ...pick, qKey: "0-0", opened: "a", opens });
      expect(new Set(frames)).toEqual(new Set([covered]));
      expect(page.now.open).toBe(!covered);
      await page.leave();
    }
  });

  it("is there for the viewers when it is for the players, and at once if nobody plays from home", async () => {
    const { page, change, wait } = await seat({ seated: false });
    await change({ present: question("0-0") });
    expect(page.now.covered).toBe(true);
    await change({ qKey: "0-0", opened: "a", opens: Date.now() + 100 });
    await wait(100);
    expect(page.now.covered).toBe(false);
    await page.leave();

    const chats = await seat({ seated: false, show: { cast: [HOST, LOU] } });
    await chats.change({ present: question("0-0") });
    await chats.change({ qKey: "0-0" });
    expect(new Set(chats.frames)).toEqual(new Set([false]));
    await chats.page.leave();
  });

  it("can't be answered before it opens, nor after its answer is out", async () => {
    const { page, change, wait } = await seat({ state: { phase: "choice" } });
    await change({ present: question("0-0", { roundType: "choice" }), qKey: "0-0", opened: "a", opens: Date.now() });
    expect(page.now.open).toBe(false);
    await wait(0);
    expect(page.now.open).toBe(true);
    await change({ live: { qKey: "0-0", revealed: true } });
    expect(page.now).toMatchObject({ covered: false, open: false });
    await page.leave();
  });
});

describe("a press", () => {
  /** A question that has been open for a while. */
  const asked = async () => {
    const it = await seat({ present: question("0-0"), live: { qKey: "0-0", hintsShown: 1, step: 0 } });
    await it.change({ qKey: "0-0", opened: "a", opens: Date.now() + 200 });
    await it.wait(200);
    return it;
  };

  it("says how long it took since there was something new to go by", async () => {
    const { page, change, wait, press, buzz } = await asked();
    await wait(700);
    expect(await press()).toBe(true);
    expect(buzz).toHaveBeenLastCalledWith({ opened: "a", step: 2, ms: 700 });
    expect(await press()).toBe(false); // (a click after the same touch)
    await wait(1000);
    await change({ live: { qKey: "0-0", hintsShown: 2, step: 0 } });
    await wait(450);
    await press();
    expect(buzz).toHaveBeenLastCalledWith({ opened: "a", step: 3, ms: 450 });
    await change({ opened: "b", opens: Date.now() + 400 });
    await wait(400);
    await wait(600);
    await press();
    expect(buzz).toHaveBeenLastCalledWith({ opened: "b", step: 3, ms: 600 });
    // (a picture that clears up by itself, bit by bit)
    await change({ live: { qKey: "0-0", hintsShown: 2, step: 0, morphProgress: 0.02 } });
    await wait(600);
    await change({ live: { qKey: "0-0", hintsShown: 2, step: 0, morphProgress: 0.04 } });
    await wait(120);
    await press();
    expect(buzz).toHaveBeenLastCalledWith({ opened: "b", step: 5, ms: 120 });
    await page.leave();
  });

  it("knows nothing about a clip until it can be heard here", async () => {
    const { page, change, wait, press, buzz } = await asked();
    await change({ live: { qKey: "0-0", hintsShown: 1, step: 0, transport: { n: 1, action: "play" } } });
    await wait(300);
    await press();
    expect(buzz).toHaveBeenLastCalledWith({ opened: "a", step: 1, ms: 0 });
    await wait(1000);
    await page.act(() => page.now.heard());
    await wait(250);
    await press();
    expect(buzz).toHaveBeenLastCalledWith({ opened: "a", step: 2, ms: 250 });
    await page.leave();
  });

  it("that comes too early costs a second", async () => {
    const { page, change, wait, press, buzz } = await asked();
    await change({ opened: "b", opens: Date.now() + 400 });
    await wait(300);
    expect(await press()).toBe(false);
    await wait(100);
    expect(page.now.buzzer).toMatchObject({ dark: true, early: true });
    expect(await press()).toBe(false); // (and hammering doesn't make it longer)
    await wait(890);
    expect(await press()).toBe(false);
    await wait(10);
    expect(page.now.buzzer).toMatchObject({ dark: false, early: false });
    expect(await press()).toBe(true);
    expect(buzz).toHaveBeenCalledTimes(1);
    expect(buzz).toHaveBeenLastCalledWith({ opened: "b", step: 2, ms: 900 });
    await page.leave();
  });
});
