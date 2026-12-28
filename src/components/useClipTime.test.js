import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LEAD } from "../lib/clipTime.js";
import { using } from "./noPage.js";
import useClipTime from "./useClipTime.js";
import { useDistantClip } from "./useSong.js";

/* What a player is told, and what it tells the page. (How it is kept to its time: lib/clipTime.test.js) */

const NOW = 1_800_000_000_000;
beforeEach(() => void vi.useFakeTimers({ now: NOW }));
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** A page with something on it that follows the host. */
async function page(hook, start) {
  let set;
  const it = await using(() => {
    const [now, setNow] = useState(start);
    set = setNow;
    return hook(now);
  });
  return {
    says: it.now,
    is: () => it.now,
    change: (patch) => it.act(() => set((was) => ({ ...was, ...patch }))),
    wait: (ms) => it.act(() => vi.advanceTimersByTimeAsync(ms)),
  };
}

describe("a player", () => {
  const player = async (transport = null) => {
    const told = [];
    const about = { onThere: vi.fn(), onHeard: vi.fn(), onFailed: vi.fn() };
    const one = await page(
      (now) =>
        useClipTime({
          ...{ ...about, ...now },
          ...{ long: () => 10, whole: () => 40, at: () => 1.5, sounds: () => false },
          stand: (place) => void told.push(`stand ${place}`),
          run: (place) => void told.push(`run ${place}`),
        }),
      { transport },
    );
    return { ...one, ...about, told };
  };

  it("is told nothing as long as there is no time, and says once for every press that it sounds", async () => {
    const { says, is, change, onHeard, told, wait } = await player({ n: 1, action: "play", at: null });
    says.heard();
    says.heard(); // (it had to load in between)
    await change({ transport: { n: 2, action: "restart", at: null } });
    says.heard();
    await wait(5000);
    expect(onHeard.mock.calls).toEqual([
      [40, 1.5],
      [40, 1.5],
    ]);
    expect(told).toEqual([]);
    expect(is()).toEqual(says); // (they can stand in an effect that builds a player)
  });

  it("goes by the time as soon as there is one, also if nobody has pressed anything", async () => {
    const { change, told, wait } = await player({ n: 1, action: "play", at: null });
    await change({ transport: { n: 1, action: "play", at: null, pos: 0, t: NOW - 3000 } });
    expect(told).toEqual(["run 3"]);
    await change({ transport: { n: 2, action: "pause", at: null, pos: 4.2, t: NOW } });
    await change({ transport: { n: 3, action: "play", at: null, pos: 4.2, t: NOW + LEAD } });
    await wait(LEAD);
    expect(told).toEqual(["run 3", "stand 4.2", "stand 4.2", "run 4.2"]);
  });

  it("says that a click is missing, wherever on the page and around it that would have to be", async () => {
    const { onFailed, told, wait, change } = await player();
    const [inside, around] = [0, 1].map(() => ({ ...window, navigator: { userActivation: { hasBeenActive: false } } }));
    inside.parent = around;
    around.parent = around;
    vi.stubGlobal("window", inside);
    await change({ transport: { n: 1, action: "play", at: null, pos: 0, t: NOW } });
    await wait(5000);
    expect([told, onFailed.mock.calls]).toEqual([["run 0"], [["click"]]]);
    around.navigator.userActivation.hasBeenActive = true;
    await wait(250);
    expect(told).toEqual(["run 0", "run 5.25"]);
  });
});

it("a page that is silent knows where the clip is as well, and where it ends", async () => {
  const onHeard = vi.fn();
  const start = { transport: { n: 0, action: "idle", at: null }, start: 5, end: 11, onHeard };
  const { is, change, wait } = await page(useDistantClip, start);
  await change({ transport: { n: 1, action: "play", at: null, pos: 0, t: NOW + LEAD } });
  expect(is().playing).toBe(false);
  await wait(LEAD + 1000);
  expect([is().playing, is().clock(), onHeard.mock.calls.length]).toEqual([true, 1, 1]);
  await change({ transport: { n: 2, action: "pause", at: null, pos: 0.9, t: NOW + LEAD + 900 } });
  expect([is().playing, is().clock()]).toEqual([false, 0.9]);
  // (loaded anew in the middle, and it still ends when it ends for everybody)
  const late = await page(useDistantClip, { ...start, transport: { n: 3, action: "play", at: null, pos: 0, t: NOW } });
  expect([late.is().playing, late.is().clock()]).toEqual([true, 1.6]);
  await late.wait(4300);
  expect(late.is().playing).toBe(true);
  await late.wait(200);
  expect([late.is().playing, late.is().clock()]).toEqual([false, 6]);
});
