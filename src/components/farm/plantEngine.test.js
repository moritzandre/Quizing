import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ROUND_TYPES } from "../../lib/model.js";
import { PLANT, bloomFx, openPlant } from "./plantEngine.js";

const FRAME = 1000 / 60;

let now; // ms on the simulated clock
let next; // what wants to be drawn next
let night;
let still;
let odd; // calls with a number that isn't one: a browser just draws nothing then, and nobody notices

/** A canvas that puts up with everything and shows nothing. */
function blankCanvas() {
  const empty = (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) });
  const canvas = { width: 0, height: 0 };
  const known = { canvas, getImageData: (x, y, w, h) => empty(w, h), createImageData: empty };
  const call =
    (name) =>
    (...args) => {
      if (args.some((v) => typeof v === "number" && !Number.isFinite(v))) odd.push(`${name}(${args.join()})`);
    };
  const ctx = new Proxy(known, { get: (_, name) => (name in known ? known[name] : call(name)) });
  return Object.assign(canvas, { getContext: () => ctx });
}

/** Let the clock run on for some seconds. */
function play(seconds) {
  for (const end = now + seconds * 1000; now < end && next; ) {
    now += FRAME;
    const draw = next;
    next = null;
    draw(now);
  }
}

/** Open a round, and write down when something happens, in seconds. */
function open(type, n) {
  const seen = [];
  const canvas = blankCanvas();
  const say = (what) => () => seen.push([what, now / 1000]);
  const stop = openPlant(canvas, { type, n, sub: 3, onLand: say("land"), onPop: say("pop") });
  return { seen, canvas, stop };
}

beforeEach(() => {
  [now, next, night, still, odd] = [0, null, false, false, []];
  vi.stubGlobal("document", {
    createElement: blankCanvas,
    documentElement: { classList: { contains: (name) => name === "dark" && night } },
  });
  vi.stubGlobal("window", { matchMedia: () => ({ matches: still }) });
  vi.stubGlobal("performance", { now: () => now });
  vi.stubGlobal("requestAnimationFrame", (draw) => ((next = draw), 1));
  vi.stubGlobal("cancelAnimationFrame", () => (next = null));
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("a round grows out of the ground", () => {
  it.each([1, 2, 3, 4, 5, 6, 7, 8, 14])("round %i: the seed lands, the bud pops, and it lives on", (n) => {
    night = n % 2 === 0;
    const { seen, canvas, stop } = open(ROUND_TYPES[(n * 5) % ROUND_TYPES.length], n);
    expect([canvas.width, canvas.height]).toEqual([PLANT.W * 3, PLANT.H * 3]);
    play(16);
    // the sounds are made for exactly these moments
    expect(seen.map(([what]) => what)).toEqual(["land", "pop"]);
    expect(seen[0][1]).toBeCloseTo(0.25, 1);
    expect(seen[1][1]).toBeCloseTo(1.55, 1);
    expect(odd.slice(0, 3)).toEqual([]);
    stop();
    expect(next).toBeNull();
  });

  it("goes on if it gets dark in the middle of the show", () => {
    const { seen, stop } = open("hints", 2);
    play(1.2);
    night = true;
    play(4);
    expect(seen.length).toBe(2);
    expect(odd.slice(0, 3)).toEqual([]);
    stop();
  });

  it("stands there in full bloom when nothing should move", () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    still = true;
    const { seen, stop } = open("map", 5);
    expect(next).toBeNull();
    vi.advanceTimersByTime(1000);
    expect(seen.map(([what]) => what)).toEqual(["pop"]);
    stop();

    // whoever has left before that hears nothing any more
    const gone = open("map", 5);
    gone.stop();
    vi.advanceTimersByTime(1000);
    expect(gone.seen).toEqual([]);
  });
});

describe("what flies over the page when the bud pops", () => {
  const page = (plant) => {
    const actors = [];
    return { W: 480, H: 270, actors, find: () => plant, spark: () => {}, add: (actor) => actors.push(actor) };
  };

  it("comes to an end", () => {
    const { stop } = open("video", 2);
    play(1.7);
    const fx = page({ x: 240, y: 90, w: 160, h: 150 });
    bloomFx(fx, { type: "video", n: 2 });
    expect(fx.actors.length).toBe(1);
    const ctx = blankCanvas().getContext();
    let seconds = 0;
    while (seconds < 10 && fx.actors[0](ctx, FRAME / 1000)) seconds += FRAME / 1000;
    expect(seconds).toBeGreaterThan(1);
    expect(seconds).toBeLessThan(4);
    expect(odd.slice(0, 3)).toEqual([]);
    stop();
  });

  it("stays away where there is no plant", () => {
    const fx = page(null);
    bloomFx(fx, { type: "video", n: 2 });
    expect(fx.actors).toEqual([]);
  });
});
