import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { emitCue } from "../../lib/cues.js";
import { startFx } from "./fxStage.js";

/* The loop of the effects, on a screen that only writes down whether it is on. */

let frames = [];
/** The next picture. */
const draw = (now) => frames.splice(0).forEach((frame) => frame(now));

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  frames = [];
  vi.stubGlobal("window", {
    innerWidth: 1280,
    innerHeight: 720,
    addEventListener() {},
    removeEventListener() {},
    matchMedia: () => ({ matches: false, addEventListener() {} }),
  });
  vi.stubGlobal("document", {
    querySelector: () => null,
    documentElement: { classList: { contains: () => false } },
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
});
