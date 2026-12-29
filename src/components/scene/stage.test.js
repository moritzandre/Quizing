import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { emitCue } from "../../lib/cues.js";
import { alwaysMove } from "../../lib/still.js";
import { createStage } from "./stage.js";

let now; // ms on the simulated clock
let next; // what wants to be drawn next

/** A canvas that only has a size. */
function canvasIn(width, height) {
  const canvas = { width: 0, height: 0, style: {}, parentElement: { clientWidth: width, clientHeight: height } };
  return Object.assign(canvas, { getContext: () => ({ setTransform() {}, drawImage() {} }) });
}

const nothing = class {
  observe() {}
  disconnect() {}
};

beforeEach(() => {
  [now, next] = [0, null];
  vi.stubGlobal("document", {
    documentElement: { classList: { contains: () => false, remove() {} } },
    createElement: () => canvasIn(0, 0),
  });
  vi.stubGlobal("MutationObserver", nothing);
  vi.stubGlobal("ResizeObserver", nothing);
  vi.stubGlobal("performance", { now: () => now });
  vi.stubGlobal("requestAnimationFrame", (draw) => ((next = draw), 1));
  vi.stubGlobal("cancelAnimationFrame", () => (next = null));
});
afterEach(() => vi.unstubAllGlobals());

/** Plays for some seconds on a device that needs `pace(sub)` ms for a frame; returns how fine the canvas was, frame by frame. */
function play(stage, canvas, seconds, pace) {
  const W = Math.ceil(canvas.parentElement.clientWidth / 4);
  const seen = [];
  for (const end = now + seconds * 1000; now < end; ) {
    const sub = canvas.width / W;
    seen.push(sub);
    now += pace(sub);
    const draw = next;
    next = null;
    draw(now);
  }
  return seen;
}

describe("a stage on a slow device", () => {
  let canvas;
  let stage;
  beforeEach(() => {
    stage = createStage({ paint: (W, H, night) => ({ W, H, night }), step() {}, draw() {} });
    canvas = canvasIn(1920, 1080);
    stage.attach(canvas);
  });

  it("is as fine as the screen as long as it keeps up", () => {
    const seen = play(stage, canvas, 30, () => 1000 / 60);
    expect(new Set(seen)).toEqual(new Set([4]));
  });

  it("gets coarser where that makes it quicker", () => {
    const seen = play(stage, canvas, 30, (sub) => 9 + sub * sub * 2);
    expect(seen[0]).toBe(4);
    expect(new Set(seen.slice(-200))).toEqual(new Set([2]));
  });

  it("keeps its fine pixels where only the screen is slow", () => {
    // a television at 30 Hz, a stream with 30 frames a second
    const seen = play(stage, canvas, 120, () => 1000 / 30);
    expect(seen.filter((sub) => sub !== 4).length).toBeLessThan(40); // it has tried, once
    expect(new Set(seen.slice(200))).toEqual(new Set([4]));
  });

  it("still notices if such a device can't keep up any more", () => {
    play(stage, canvas, 20, () => 1000 / 30);
    const seen = play(stage, canvas, 30, (sub) => (sub > 2 ? 70 : 1000 / 30));
    expect(seen.at(-1)).toBe(2);
  });
});

describe("a scenery behind another scene of OBS", () => {
  let stop;
  let news; // what the show was told, and when it was painted anew
  const about = () => news.splice(0).join(", ");
  /** The picture is made for others, or this is a page like any other. */
  const open = () => {
    news = [];
    const show = {
      paint: (W, H, night) => (news.push("painted"), { W, H, night }),
      step() {},
      draw() {},
      react: (kind, detail) => news.push(detail?.n == null ? kind : `${kind} ${detail.n}`),
    };
    stop = createStage(show).attach(canvasIn(1920, 1080));
    emitCue("here", { n: 0 });
    about();
  };
  const look = (yes) => (document.hidden = !yes);
  afterEach(() => stop());

  it("plays it all as long as it is no picture for others", () => {
    open();
    look(false);
    emitCue("correct");
    emitCue("warp", { n: 1 });
    expect(about()).toBe("correct, warp 1");
  });

  it("is at the next round when it comes back, and plays nothing that nobody could see", () => {
    alwaysMove();
    open();
    emitCue("correct");
    expect(about()).toBe("correct");
    look(false);
    for (const kind of ["buzz", "correct", "points", "fanfare", "win"]) emitCue(kind);
    emitCue("here", { n: 0 });
    expect(about()).toBe("here 0"); // (as before: no reason to paint anything)
    emitCue("warp", { n: 1 });
    expect(about()).toBe("warp 1, painted");
    look(true);
    emitCue("here", { n: 2 });
    expect(about()).toBe("here 2"); // (on its way)
  });

  it("takes off with everybody else, because a flight goes by the clock", () => {
    open();
    look(false);
    emitCue("crew", [{ id: "a" }]);
    emitCue("launch");
    expect(about()).toBe("crew, launch");
  });
});
