import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { emitCue } from "../../lib/cues.js";
import { alwaysMove } from "../../lib/still.js";
import { startFx } from "./fxStage.js";

/* The loop of the effects, on a screen that only writes down whether it is on. */

let frames = [];
/** The next picture. */
const draw = (now) => frames.splice(0).forEach((frame) => frame(now));
/** What stands at the right edge, and is not to be flown over. */
let panel = null;
let press = null;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  frames = [];
  panel = null;
  vi.stubGlobal("window", {
    innerWidth: 1280,
    innerHeight: 720,
    addEventListener: (kind, act) => (press = act),
    removeEventListener() {},
    matchMedia: () => ({ matches: false, addEventListener() {} }),
  });
  vi.stubGlobal("document", {
    querySelector: (selector) => (selector === "[data-no-fx]" ? panel : null),
    documentElement: { classList: { contains: () => false, remove() {} } },
  });
  vi.stubGlobal("requestAnimationFrame", (frame) => frames.push(frame));
  vi.stubGlobal("cancelAnimationFrame", () => (frames = []));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const nothing = () => {};
const canvas = () => ({
  style: {},
  getContext: () => ({ setTransform: nothing, clearRect: nothing, fillRect: nothing }),
});

describe("effects in front of the game", () => {
  it("go on when one of them fails, and the canvas is put away at the end", () => {
    const problem = vi.spyOn(console, "error").mockImplementation(nothing);
    const screen = canvas();
    const drawn = [];
    const stop = startFx(screen, {
      sources: {},
      tap: ["#fff"],
      react(kind, detail, fx) {
        fx.add(() => {
          throw new Error("the element is gone");
        });
        fx.add(() => drawn.push("a flower") < 3);
        fx.spark(10, 10, 0, 0, ["#fff"], {
          life: 0.09,
          look() {
            throw new Error("and so is the picture");
          },
        });
      },
    });
    emitCue("points");
    expect(screen.style.display).toBe("block");
    for (let i = 0; i < 6; i++) draw(performance.now() + i * 40);
    expect(drawn).toHaveLength(3);
    expect(problem).toHaveBeenCalledTimes(2);
    expect(screen.style.display).toBe("none");
    expect(frames).toEqual([]);
    stop();
  });

  it("end where the panel of a show begins", () => {
    const screen = canvas();
    const taps = [];
    const stop = startFx(screen, { sources: {}, tap: (x) => taps.push(x), react: (kind, detail, fx) => fx.wake() });
    const width = () => parseInt(screen.style.width);
    const tapAt = (clientX) => press({ clientX, clientY: 100, target: { closest: () => ({}) } });
    const wait = () => draw(performance.now()); // (until there is nothing left to be seen)

    emitCue("points");
    expect(width()).toBeGreaterThanOrEqual(1280);
    wait();
    tapAt(1200);
    expect(taps).toHaveLength(1);
    wait();

    panel = { getBoundingClientRect: () => ({ left: 928, width: 352 }) };
    emitCue("points");
    expect(width()).toBeLessThanOrEqual(928);
    expect(width()).toBeGreaterThan(920);
    wait();
    tapAt(1200); // (a button in there)
    wait();
    tapAt(900);
    expect(taps).toHaveLength(2);
    stop();
  });

  it("aren't saved up while OBS shows another scene", () => {
    const seen = [];
    const stop = startFx(canvas(), {
      sources: { reveal: [".qn-answer", 9, ["#fff"]] },
      tap: [],
      react: (kind) => seen.push(kind),
    });
    document.hidden = true;
    emitCue("points"); // (somebody's page, in the background)
    alwaysMove(); // a picture for others
    emitCue("points");
    emitCue("reveal");
    vi.runAllTimers();
    expect(frames).toEqual([]);
    document.hidden = false;
    emitCue("correct");
    expect(seen).toEqual(["points", "correct"]);
    stop();
  });
});
