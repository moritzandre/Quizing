import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createMeadow } from "./meadowEngine.js";

vi.setConfig({ testTimeout: 60_000 }); // (they live for minutes, and often there are other tests at the same time)

let night;
let odd; // calls with a number that isn't one: a browser just draws nothing then, and nobody notices

/** A canvas that puts up with everything and shows nothing. It counts its pictures (each begins with a wipe) and strokes. */
function blankCanvas() {
  const empty = (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) });
  const canvas = { width: 0, height: 0, style: {}, pictures: 0, strokes: 0 };
  const known = {
    canvas,
    clearRect: () => canvas.pictures++,
    fillRect: () => canvas.strokes++,
    getImageData: (x, y, w, h) => empty(w, h),
    createImageData: empty,
  };
  const call =
    (name) =>
    (...args) => {
      if (args.some((v) => typeof v === "number" && !Number.isFinite(v))) odd.push(`${name}(${args.join()})`);
    };
  const ctx = new Proxy(known, { get: (_, name) => (name in known ? known[name] : call(name)) });
  return Object.assign(canvas, { getContext: () => ctx });
}

const TROPHY = { named: true, trophy: true };

function grow(how) {
  const [back, front] = [blankCanvas(), blankCanvas()];
  const meadow = createMeadow({ back, front, hero: { style: {} } }, { color: "#d3553a", zoom: 2, ...how });
  /** How many pictures a second these canvases get for a while, and with how many strokes each. */
  const watch = (seconds) => {
    const so = [back, front].map(({ pictures, strokes }) => ({ pictures, strokes }));
    vi.advanceTimersByTime(seconds * 1000);
    const [behind, inFront] = [back, front].map(({ pictures, strokes }, i) => {
      const n = pictures - so[i].pictures;
      return { pictures: n / seconds, strokes: n && (strokes - so[i].strokes) / n };
    });
    return { behind, inFront };
  };
  return { ...meadow, watch };
}

beforeEach(() => {
  [night, odd] = [false, []];
  let dice = 7;
  vi.spyOn(Math, "random").mockImplementation(() => (dice = (dice * 16807) % 2147483647) / 2147483647);
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "performance"] });
  vi.stubGlobal("window", { devicePixelRatio: 1 });
  vi.stubGlobal("document", {
    createElement: blankCanvas,
    documentElement: { classList: { contains: (name) => name === "dark" && night } },
  });
  vi.stubGlobal("requestAnimationFrame", (draw) => setTimeout(() => draw(performance.now()), 1000 / 60));
  vi.stubGlobal("cancelAnimationFrame", (id) => clearTimeout(id));
  vi.stubGlobal("MutationObserver", function () {
    return { observe() {}, disconnect() {} };
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("a meadow", () => {
  it.each([false, true])("lives on for minutes (night: %s)", (dark) => {
    night = dark;
    const meadows = [grow(), grow(TROPHY)];
    for (let i = 0; i < 10; i++) {
      for (const one of meadows) one.tap();
      vi.advanceTimersByTime(12_000);
    }
    expect(odd.slice(0, 3)).toEqual([]);
    for (const one of meadows) one.stop();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("rests while nobody moves, and at night only the canvas with the fireflies is painted then", () => {
    const day = grow(TROPHY).watch(20);
    expect(day.behind.pictures).toBeLessThan(20);
    expect(day.inFront.pictures).toBe(day.behind.pictures);
    night = true;
    const { behind, inFront } = grow(TROPHY).watch(20);
    expect(inFront.pictures).toBeGreaterThan(17);
    expect(behind.pictures).toBeLessThan(inFront.pictures * 0.8);
  });

  it("takes hundreds of strokes for its fence only while the ground moves", () => {
    const { watch, tap } = grow(TROPHY);
    expect(watch(10).behind.strokes).toBeLessThan(10);
    tap();
    expect(watch(1).behind.strokes).toBeGreaterThan(200);
    vi.advanceTimersByTime(10_000);
    expect(watch(10).behind.strokes).toBeLessThan(10);
  });
});
