import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createStage } from "./stage.js";

let now; // ms on the simulated clock
let next; // what wants to be drawn next
let busy;
let canvas;
let leave;

/** So many frames, each of them so long (ms). @returns {number} How many canvas pixels there are per art pixel then. */
function frames(n, ms) {
  for (let i = 0; i < n; i++) {
    now += ms;
    const draw = next;
    next = null;
    draw(now);
  }
  return canvas.width / 480;
}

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

describe("how fine the canvas is", () => {
  it("is as fine as the screen as long as the device can keep up, on a television in Europe as well", () => {
    expect(frames(400, 16)).toBe(4);
    expect(frames(400, 20)).toBe(4);
  });

  it("gets coarser where frames come too late, and coarser still if that isn't enough", () => {
    expect(frames(60, 40)).toBe(2);
    expect(frames(60, 40)).toBe(1);
    expect(frames(400, 40)).toBe(1);
  });

  it("gets finer again if the device was only busy for a while, but the next time that takes longer", () => {
    /** After how many frames it is as fine as it was. */
    const recovers = () => {
      let n = 0;
      while (frames(1, 16) < 4 && n < 9999) n++;
      return n;
    };
    expect(frames(60, 40)).toBe(2);
    const first = recovers();
    expect(first).toBeGreaterThan(300); // (a few good moments don't mean anything yet)
    expect(first).toBeLessThan(1000);
    expect(frames(60, 40)).toBe(2);
    expect(recovers()).toBeGreaterThan(first * 2);
  });

  it("stays coarse on a device that is nowhere near fast enough", () => {
    expect(frames(40, 70)).toBe(2);
    expect(frames(5000, 16)).toBe(2);
  });

  it("puts up with a missed frame here and there while the show has something else to do", () => {
    busy = true;
    expect(frames(400, 33)).toBe(4);
    expect(frames(100, 50)).toBe(2);
  });

  it("doesn't mind if the page was asleep", () => {
    for (let i = 0; i < 20; i++) {
      frames(10, 16);
      expect(frames(1, 60000)).toBe(4);
    }
  });
});
