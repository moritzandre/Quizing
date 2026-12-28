import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { after, everySecond, ticking } from "./ticker.js";

describe("ticks", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("come from the page itself where there are no workers, until they are stopped", () => {
    const act = vi.fn();
    const stop = ticking(200, act);
    vi.advanceTimersByTime(1000);
    expect(act.mock.calls).toEqual([[200], [200], [200], [200], [200]]);
    stop();
    vi.advanceTimersByTime(1000);
    expect(act).toHaveBeenCalledTimes(5);
  });

  it("make sure that something happens once, on time, unless it is called off", () => {
    const [act, never] = [vi.fn(), vi.fn()];
    after(590, act);
    const callOff = after(590, never);
    vi.advanceTimersByTime(589);
    expect(act).not.toHaveBeenCalled();
    callOff();
    vi.advanceTimersByTime(1);
    expect(act).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(2000);
    expect([act.mock.calls.length, never.mock.calls.length]).toEqual([1, 0]);
  });

  describe("of a worker", () => {
    let worker;
    let clock;
    beforeEach(() => {
      clock = 0;
      vi.spyOn(performance, "now").mockImplementation(() => clock);
      vi.stubGlobal(
        "Worker",
        class {
          constructor() {
            worker = this;
          }
          postMessage(ms) {
            this.ms = ms;
          }
          terminate() {
            this.gone = true;
          }
        },
      );
    });
    afterEach(() => {
      vi.unstubAllGlobals();
      vi.restoreAllMocks();
    });
    const tickAt = (ms) => {
      clock = ms;
      worker.onmessage?.();
    };

    it("tell how much time has really passed", () => {
      const act = vi.fn();
      const stop = ticking(200, act);
      expect(worker.ms).toBe(200);
      [200, 410, 600].forEach(tickAt);
      expect(act.mock.calls).toEqual([[200], [210], [190]]);
      stop();
      tickAt(800);
      expect(act).toHaveBeenCalledTimes(3);
      expect(worker.gone).toBe(true);
    });

    it("do in time what a timer of a page in the background would do a second late", () => {
      const act = vi.fn();
      after(100, act);
      [40, 80, 105, 120].forEach(tickAt);
      expect(act).toHaveBeenCalledTimes(1);
      expect(worker.gone).toBe(true);
      vi.advanceTimersByTime(1000); // (and here comes the timer)
      expect(act).toHaveBeenCalledTimes(1);
    });

    it("don't count the time a computer has slept", () => {
      const act = vi.fn();
      ticking(200, act);
      tickAt(3_600_000);
      expect(act.mock.calls[0][0]).toBeLessThan(10_000);
    });

    it("are replaced by the page's own if the worker isn't allowed", () => {
      const act = vi.fn();
      const stop = ticking(200, act);
      worker.onerror();
      vi.advanceTimersByTime(400);
      expect(act).toHaveBeenCalledTimes(2);
      stop();
      vi.advanceTimersByTime(400);
      expect(act).toHaveBeenCalledTimes(2);
    });

    it("count every second once, however late they come", () => {
      const said = [];
      everySecond((secs) => said.push(secs));
      const total = () => said.reduce((sum, n) => sum + n, 0);
      let at = 0;
      for (const step of [999, 1001, 1000, 1800, 1200, 990, 1010, 3000, 1000]) {
        at += step;
        tickAt(at);
        expect(Math.abs(total() - at / 1000)).toBeLessThanOrEqual(0.5);
      }
      expect(said.slice(0, 3)).toEqual([1, 1, 1]);
      expect(total()).toBe(12);
    });
  });
});
