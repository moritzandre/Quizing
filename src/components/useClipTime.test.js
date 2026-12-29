import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LEAD } from "../lib/clipTime.js";
import NativeMediaPlayer from "./NativeMediaPlayer.jsx";
import YouTubePlayer from "./YouTubePlayer.jsx";
import { using } from "./noPage.js";
import useClipTime from "./useClipTime.js";
import { useDistantClip } from "./useSong.js";

/* What a player is told, and what it tells the page. (How it is kept to its time: lib/clipTime.test.js) */

const hushed = vi.hoisted(() => []);
vi.mock("./show/silence.js", () => ({ silence: (on) => hushed.push(on) }));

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
    says.moved(7); // with its own bar
    await wait(5000);
    expect(onHeard.mock.calls).toEqual([
      [40, 1.5],
      [40, 1.5],
      [40, 7],
    ]);
    expect(told).toEqual([]);
    expect(is()).toEqual(says); // (they can stand in an effect that builds a player)
  });

  it("says it again when the host's page has been loaded anew, and counts from one once more", async () => {
    const order = { n: 1, action: "restart", at: null, pos: 0, t: NOW };
    const { says, change, onHeard } = await player(order);
    says.heard();
    await change({ transport: { ...order, t: NOW - 500 } });
    says.heard();
    says.heard();
    expect(onHeard).toHaveBeenCalledTimes(2);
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

  it("is told to play while somebody clicks beside the stage: later some browsers don't let it", async () => {
    const clicked = new Map(); // what the page around the stage does then
    const says = {
      addEventListener: (what, act) => clicked.set(what, act),
      removeEventListener: (w) => clicked.delete(w),
    };
    const one = await player();
    vi.stubGlobal("window", { ...window, parent: { ...says, navigator: {} } });
    await one.change({ transport: { n: 1, action: "play", at: null, pos: 0, t: NOW } });
    await one.wait(700);
    clicked.get("pointerup")();
    expect(one.told).toEqual(["run 0"]); // (it is on its way, and nobody has said that anything is wrong)
    one.says.refused();
    expect(one.onFailed.mock.calls).toEqual([["click"]]);
    clicked.get("keydown")();
    expect(one.told).toEqual(["run 0", "run 0.7"]);
    one.says.heard();
    await one.wait(1000); // (something has stopped it again)
    expect(one.onFailed.mock.calls).toEqual([["click"], ["click"]]);
    clicked.get("click")();
    one.says.heard();
    expect([one.told.at(-1), one.onHeard.mock.calls.length]).toEqual(["run 1.7", 2]); // (so whoever asks for a click can stop)
    await one.change({ transport: null });
    expect([...clicked]).toEqual([]);
  });
});

it("a file sounds when it moves, and not when the browser says that it plays", async () => {
  const onHeard = vi.fn();
  const file = { currentTime: 0, duration: 30, play: async () => {}, pause: () => {} };
  let element;
  const { change, wait } = await page(
    (now) => {
      const { type: FilePlayer, props } = NativeMediaPlayer({ url: "a.mp3", cover: {}, onHeard, ...now });
      element = FilePlayer(props).props.children[0].props;
      element.ref.current = file;
    },
    { transport: { n: 1, action: "play", at: null, pos: 0, t: NOW } },
  );
  setTimeout(() => (element.onPlay(), element.onPlaying()));
  await wait(700); // (on a busy computer)
  expect(onHeard).not.toHaveBeenCalled();
  file.currentTime = 0.02;
  await wait(20);
  expect(onHeard.mock.calls).toEqual([[30, 0.72]]); // (and at once it is where the others are)

  setTimeout(() => element.onPause());
  await wait(1000);
  await change({ transport: { n: 2, action: "play", at: null } });
  element.onPlaying();
  expect(onHeard).toHaveBeenCalledTimes(2); // (in a living room it is as good as that)
});

describe("a clip of YouTube", () => {
  const about = { videoId: "x", start: 5, cover: {}, onFailed: vi.fn(), onHeard: vi.fn() };
  const here = { n: 1, action: "pause", at: null };
  const order = { ...here, pos: 3, t: NOW };
  const clip = (more) => page((now) => YouTubePlayer({ ...about, ...now }), more);
  beforeEach(() => {
    hushed.length = 0;
    // (YouTube's own script never comes)
    vi.stubGlobal("document", { createElement: () => ({}), head: { appendChild: () => {} } });
  });

  it("can be told where to be before YouTube's own script is there", async () => {
    const { change, wait } = await clip({ transport: order });
    await change({ transport: { ...order, n: 2, action: "play", t: NOW + LEAD } });
    await wait(5000);
    expect([about.onFailed, about.onHeard].map((one) => one.mock.calls)).toEqual([[], []]); // (it just waits)
  });

  it("has its title hidden from the browser where people play from home, and nothing is loaded for that elsewhere", async () => {
    const { change } = await clip({ transport: here });
    const isHidden = async (more) => {
      await change(more);
      await vi.dynamicImportSettled();
      return hushed.at(-1);
    };
    expect(await isHidden({ transport: { ...here, n: 2, action: "play" } })).toBe(undefined);
    expect(await isHidden({ transport: order, onTransport: () => {} })).toBe(undefined); // (the host knows it anyway)
    expect(await isHidden({ onTransport: null })).toBe(true);
    expect(await isHidden({ transport: here })).toBe(false);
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

it("the page that operates a clip somewhere else finds out how long it is, while somebody plays from home", async () => {
  const files = [];
  const lengthOf = (file) => setTimeout(() => file.onloadedmetadata(Object.assign(file, { duration: 30 })), 400);
  vi.stubGlobal(
    "Audio",
    class {
      set src(url) {
        files.push(url);
        lengthOf(this);
      }
    },
  );
  const onHeard = vi.fn();
  const start = { transport: { n: 1, action: "play", at: null }, start: 5, end: null, url: "a.mp3", onHeard };
  const { is, change, wait } = await page(useDistantClip, start);
  await wait(1000);
  expect([files, onHeard.mock.calls]).toEqual([[], [[Infinity, 0]]]); // (otherwise nothing is loaded for that)
  await change({ transport: { n: 2, action: "restart", at: null, pos: 0, t: NOW + 1000 } });
  await wait(400);
  expect([files, onHeard.mock.calls.slice(1)]).toEqual([["a.mp3"], [[Infinity, 0], [25, 0.4]]]); // prettier-ignore
  await wait(30_000);
  expect([is().playing, is().clock()]).toEqual([false, 25]);
});
