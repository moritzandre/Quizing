import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createStage } from "./stage.js";

let now; // ms on the simulated clock
let next; // what wants to be drawn next
let busy;
let canvas;
let leave;

beforeEach(() => {
  [now, next, busy] = [0, null, false];
  class Watcher {
    observe() {}
    disconnect() {}
  }
  vi.stubGlobal("document", { documentElement: { classList: { contains: () => false } } });
  vi.stubGlobal("window", { matchMedia: () => ({ matches: false }) });
  vi.stubGlobal("performance", { now: () => now });
  vi.stubGlobal("requestAnimationFrame", (draw) => ((next = draw), 1));
  vi.stubGlobal("cancelAnimationFrame", () => (next = null));
  vi.stubGlobal("MutationObserver", Watcher);
  vi.stubGlobal("ResizeObserver", Watcher);
  canvas = {
    style: {},
    getContext: () => ({ setTransform() {} }),
    parentElement: { clientWidth: 1920, clientHeight: 1080 },
  };
  const paint = (W, H, night) => ({ W, H, night });
  leave = createStage({ paint, step() {}, draw() {}, isBusy: () => busy }).attach(canvas);
});
afterEach(() => {
  leave();
  vi.unstubAllGlobals();
});

/** How many canvas pixels there are per art pixel. */
const fineness = () => canvas.width / 480;

/**
 * Plays for some seconds on a device that needs `pace(sub)` ms for a frame.
 * @returns {number[]} How fine the canvas was, frame by frame.
 */
function play(seconds, pace) {
  const seen = [];
  for (const end = now + seconds * 1000; now < end; ) {
    seen.push(fineness());
    now += pace(fineness());
    const draw = next;
    next = null;
    draw(now);
  }
  return seen;
}
const all = (seen) => [...new Set(seen)];
/** How often it became coarser. */
const falls = (seen) => seen.filter((sub, i) => sub < seen[i - 1]).length;

/** One that is quick enough only with a coarser canvas, one where only the screen is slow, and one without any trouble. */
const WEAK = (sub) => 9 + sub * sub * 2;
const AT_30_HZ = () => 1000 / 30;
const QUICK = () => 1000 / 60;

describe("how fine the canvas is", () => {
  it("is as fine as the screen as long as the device can keep up, on a television in Europe as well", () => {
    expect(all(play(30, QUICK))).toEqual([4]);
    expect(all(play(30, () => 1000 / 50))).toEqual([4]);
  });

  it("gets coarser where that makes it quicker, and coarser still if that isn't enough", () => {
    expect(fineness()).toBe(4);
    expect(all(play(8, WEAK).slice(-200))).toEqual([2]);
    const seen = play(12, (sub) => ({ 4: 70, 2: 40, 1: 16 })[sub]);
    expect(seen.at(-1)).toBe(1);
  });

  it("keeps its fine pixels where only the screen is slow", () => {
    // a television at 30 Hz, a stream with 30 frames a second
    const seen = play(120, AT_30_HZ);
    expect(seen.filter((sub) => sub !== 4).length).toBeLessThan(40); // it has tried, once
    expect(all(seen.slice(200))).toEqual([4]);
  });

  it("still notices if such a device can't keep up any more", () => {
    play(20, AT_30_HZ);
    expect(play(30, (sub) => (sub > 2 ? 70 : 1000 / 30)).at(-1)).toBe(2);
  });

  it("gets finer again if the device was only busy for a while, however often that happens", () => {
    let load;
    const machine = (sub) => 1000 / 60 + load * (sub / 4);
    for (let i = 0; i < 9; i++) {
      load = 14;
      play(8, machine);
      expect(fineness()).toBe(2);
      load = 0;
      const seen = play(60, machine);
      expect(seen.indexOf(4)).toBeGreaterThan(300); // (a few good moments don't mean anything yet)
      expect(all(seen.slice(800))).toEqual([4]);
    }
  });

  it("gets finer again as well if it was very busy, while the page was loading, say", () => {
    play(6, (sub) => 20 + 15 * sub);
    expect(fineness()).toBe(1);
    expect(play(30, QUICK).at(-1)).toBe(4);
  });

  it.each([
    ["a weak device", WEAK],
    ["one that is nowhere near", (sub) => (sub > 2 ? 70 : 16)],
  ])("asks %s less and less often whether it can do better after all", (_, pace) => {
    const seen = play(20 * 60, pace);
    expect(falls(seen)).toBeLessThan(7);
    expect(seen.filter((sub) => sub === 4).length / seen.length).toBeLessThan(0.01);
  });

  it("puts up with a missed frame here and there while the show has something else to do", () => {
    busy = true;
    expect(all(play(20, AT_30_HZ))).toEqual([4]);
    expect(play(10, (sub) => 20 + sub * 8).at(-1)).toBeLessThan(4);
  });

  it("doesn't judge a coarser canvas by what else there is to do", () => {
    // only the screen is slow, and in the middle of the trial the show begins to paint
    expect(all(play(2.1, AT_30_HZ))).toEqual([4, 2]);
    busy = true;
    play(3, AT_30_HZ);
    busy = false;
    expect(all(play(60, AT_30_HZ).slice(40))).toEqual([4]);
  });

  it("doesn't mind if the page was asleep", () => {
    for (let i = 0; i < 20; i++) {
      play(0.2, QUICK);
      expect(play(60, () => 60000)).toEqual([4]);
    }
  });
});
