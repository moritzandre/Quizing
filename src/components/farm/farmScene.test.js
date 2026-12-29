import { setImmediate as breathe } from "node:timers/promises";
import { setFlagsFromString } from "node:v8";
import { runInNewContext } from "node:vm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FARM_SEQUENCES } from "../../lib/farmSounds.js";
import { DEPARTURE, LAUNCH } from "../../lib/launch.js";
import { SEASONS, seasonAt } from "./seasons.js";

const TV = { clientWidth: 1920, clientHeight: 1080 };
const PHONE = { clientWidth: 390, clientHeight: 844 };

let now; // ms on the simulated clock
let next; // what wants to be drawn next
let night;
let still;
let odd; // calls with a number that isn't one: a browser just draws nothing then, and nobody notices
let reads; // how often somebody wanted to know what is on a canvas: for that a browser has to wait for the graphics card
let html;
let dress; // tells the stage that <html> has other classes
let emitCue, gustAcross;

/** A canvas that puts up with everything and shows nothing. */
class BlankCanvas {
  width = 0;
  height = 0;
  style = {};
  getContext() {
    const empty = (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) });
    const known = {
      canvas: this,
      getImageData: (x, y, w, h) => (reads++, empty(w, h)),
      createImageData: empty,
      getTransform: () => ({ a: 4 }), // (the wagon wants to be painted as finely as the rest)
    };
    const call =
      (name) =>
      (...args) => {
        if (args.some((v) => typeof v === "number" && !Number.isFinite(v))) odd.push(`${name}(${args.join()})`);
      };
    return new Proxy(known, { get: (_, name) => (name in known ? known[name] : call(name)) });
  }
}

/** The valley behind a screen of this size, right after the page has been loaded. */
async function open(parentElement) {
  const { attachFarm } = await import("./farmScene.js");
  ({ emitCue } = await import("../../lib/cues.js"));
  ({ gustAcross } = await import("./farmWind.js"));
  return attachFarm(Object.assign(new BlankCanvas(), { parentElement }));
}

/**
 * Lets the clock run on for some seconds.
 * @returns {{worn: string[], since: number[], storm: number}} The seasons that <html> has worn, from which second on, and
 *   how hard a gust has blown in the middle of the screen.
 */
function play(seconds, fps = 30) {
  const from = now;
  const seen = { worn: [], since: [], storm: 0 };
  while (now < from + seconds * 1000 && next) {
    now += 1000 / fps;
    const draw = next;
    next = null;
    draw(now);
    seen.storm = Math.max(seen.storm, Math.abs(gustAcross(0.5)));
    const { season } = html.dataset;
    if (season === seen.worn.at(-1)) continue;
    seen.worn.push(season);
    seen.since.push((now - from) / 1000);
  }
  return seen;
}
const times = (...rounds) => rounds.map((n) => seasonAt(n).time);
/** Day becomes night, or night day. */
const turnLight = () => {
  night = !night;
  dress();
};
const crew = [{ id: "a", color: "#ef4444", emoji: "cow" }];

beforeEach(() => {
  vi.resetModules(); // (the valley remembers where the quiz is, and every test is another one)
  [now, next, night, still, odd, reads] = [1000, null, false, false, [], 0];
  html = { dataset: {}, classList: { contains: (name) => ({ dark: night, still })[name] ?? false } };
  class Watcher {
    observe() {}
    disconnect() {}
  }
  class ClassWatcher extends Watcher {
    constructor(act) {
      super();
      dress = act;
    }
  }
  vi.stubGlobal("ResizeObserver", Watcher);
  vi.stubGlobal("MutationObserver", ClassWatcher);
  vi.stubGlobal("HTMLCanvasElement", BlankCanvas);
  vi.stubGlobal("document", { createElement: () => new BlankCanvas(), documentElement: html });
  vi.stubGlobal("window", { matchMedia: () => ({ matches: still }) });
  vi.stubGlobal("performance", { now: () => now });
  vi.stubGlobal("requestAnimationFrame", (draw) => ((next = draw), 1));
  vi.stubGlobal("cancelAnimationFrame", () => (next = null));
});
afterEach(() => vi.unstubAllGlobals());

// (it takes a while to paint a whole year, and on a busy machine even longer)
describe("the valley", { timeout: 90000 }, () => {
  it.each([
    ["a television by day", TV, false],
    ["a phone by night", PHONE, true],
  ])("goes through the whole year on %s, and nothing in it is drawn wrongly", async (_, size, dark) => {
    night = dark;
    await open(size);
    emitCue("here", { n: 0 });
    emitCue("crew", crew);
    play(1);
    for (const [n, { key }] of SEASONS.entries()) {
      emitCue("advance");
      emitCue("correct");
      play(1, 12);
      emitCue("fanfare");
      play(3, 12);
      emitCue("warp", { n: n + 1 });
      expect(play(4.2, 12).worn).toEqual(times(n, n + 1).filter((time, i, all) => time !== all[i - 1]));
      expect([key, ...odd.slice(0, 3)]).toEqual([key]);
    }
    turnLight();
    play(2);
    expect(odd.slice(0, 3)).toEqual([]);
  });

  it("has no wind for a picture that OBS doesn't show: when it is back, the season is simply there", async () => {
    await open(TV);
    const { alwaysMove } = await import("../../lib/still.js");
    html.classList.remove = () => {};
    alwaysMove();
    emitCue("here", { n: 0 });
    play(1);
    document.hidden = true;
    emitCue("warp", { n: 1 });
    document.hidden = false;
    expect(play(4)).toMatchObject({ worn: times(1), storm: 0 });
    expect(odd.slice(0, 3)).toEqual([]);
  });

  it("is in the spring between two games, and tells the stylesheets for as long as it is there", async () => {
    const leave = await open(TV);
    expect(html.dataset.season).toBe(seasonAt(0).time);
    const leaveToo = await open(TV); // (screens lie on top of each other)
    leaveToo();
    expect(html.dataset.season).toBe(seasonAt(0).time);
    leave();
    expect(html.dataset).toEqual({});
  });
});

describe("another round", { timeout: 60000 }, () => {
  it("comes with a gust, and the stylesheets change when that is in the middle of the picture", async () => {
    await open(TV);
    emitCue("here", { n: 0 });
    play(1);
    emitCue("warp", { n: 1 });
    const { worn, since, storm } = play(2.2);
    expect(worn).toEqual(times(0, 1));
    expect(since[1]).toBeGreaterThan(0.6);
    expect(since[1]).toBeLessThan(1.8);
    expect(storm).toBeGreaterThan(1);
    play(2.5);
    expect(play(0.5).storm).toBe(0);
  });

  it("comes with a gust that is to be heard where it is to be seen", async () => {
    /** When each gust in the sound is at its strongest, and where it is then, from 0 (left) to 1 (right). */
    const heard = FARM_SEQUENCES.warp
      .filter(({ shape }) => shape.length < 10) // (the others are leaves)
      .map(({ start, swell, dur, shape, pan: [from, to] }) => {
        const since = swell + ((dur - swell) * shape.indexOf(1)) / shape.length;
        return { at: start + since, place: (1 + from + ((to - from) * since) / dur) / 2 };
      });
    expect(Math.min(...heard.map(({ place }) => place))).toBeLessThan(0.3);
    expect(Math.max(...heard.map(({ place }) => place))).toBeGreaterThan(0.7);
    await open(TV);
    emitCue("here", { n: 0 });
    play(1);
    emitCue("warp", { n: 1 });
    const seen = heard.map(() => ({ blows: 0, at: 0 }));
    for (let t = 0; t < 2.5; t += 1 / 30) {
      play(1 / 30);
      for (const [i, { place }] of heard.entries())
        if (gustAcross(place) > seen[i].blows) seen[i] = { blows: gustAcross(place), at: t };
    }
    for (const [i, { at, place }] of heard.entries())
      expect(Math.abs(seen[i].at - at), `at ${place} of the way`).toBeLessThan(0.12);
  });

  it("is simply there for somebody who tunes in", async () => {
    await open(TV);
    emitCue("here", { n: 2 });
    const { worn, storm } = play(1);
    expect(worn).toEqual(times(2));
    expect(storm).toBe(0);
  });

  it.each([
    ["in the middle of a quiz", {}],
    ["at its end", { over: true }],
  ])("is rehearsed after a page has been loaded %s: no snow has to be painted later", async (_, more) => {
    const { emitCue: tell } = await import("../../lib/cues.js");
    tell("crew", crew);
    tell("here", { n: SEASONS.findIndex(({ key }) => key === "snow"), ...more });
    await open(TV);
    play(1);
    const before = reads;
    play(60, 12);
    expect(reads).toBe(before);
  });

  it("waits for the end of the gust before it, and of several that wait only the last one comes", async () => {
    await open(TV);
    emitCue("here", { n: 0 });
    play(1);
    emitCue("warp", { n: 1 });
    play(0.4);
    emitCue("warp", { n: 2 });
    play(0.2);
    emitCue("warp", { n: 3 });
    const { worn, since } = play(8);
    expect(worn).toEqual(times(0, 1, 3));
    expect(since[2] - since[1]).toBeGreaterThan(2); // there is time to see the one in between
    expect(odd).toEqual([]);
  });

  it("lets go of the valley before it: a long evening doesn't need more and more memory", async () => {
    setFlagsFromString("--expose-gc");
    const collectGarbage = runInNewContext("gc");
    const valleys = [];
    vi.doMock("./farmPainter.js", async (load) => {
      const real = await load();
      const startValley = (...args) => {
        const job = real.startValley(...args);
        valleys.push(new WeakRef(job.valley));
        return job;
      };
      return { ...real, startValley };
    });
    await open(TV);
    emitCue("here", { n: 0 });
    play(1);
    for (const n of [1, 2, 3]) {
      emitCue("warp", { n });
      play(5, 12);
    }
    await breathe();
    collectGarbage();
    // what is left is where everybody is, and what is painted already for the round after it
    expect(valleys.map((one) => !!one.deref())).toEqual([false, false, false, true, true]);
    vi.doUnmock("./farmPainter.js");
  });

  it("comes in spite of nightfall, and night in spite of a gust", async () => {
    await open(TV);
    emitCue("here", { n: 0 });
    play(1);
    emitCue("warp", { n: 1 });
    play(0.8);
    turnLight();
    expect(play(4).worn.at(-1)).toBe(seasonAt(1).time);
    turnLight();
    emitCue("warp", { n: 2 });
    expect(play(5).worn.at(-1)).toBe(seasonAt(2).time);
    expect(odd).toEqual([]);
  });

  it("is another picture, and that is all, where nothing should move", async () => {
    still = true;
    await open(TV);
    emitCue("warp", { n: 2 });
    expect(html.dataset.season).toBe(seasonAt(2).time);
    turnLight();
    emitCue("win");
    emitCue("here", { n: 3 });
    expect(html.dataset.season).toBe(seasonAt(3).time);
    expect(next).toBeNull();
    expect(odd).toEqual([]);
  });
});

describe("a quiz", { timeout: 60000 }, () => {
  it("begins in the spring, wherever everybody has been before, and there is no gust when they arrive", async () => {
    await open(TV);
    emitCue("here", { n: 3 });
    play(1);
    emitCue("here", { n: DEPARTURE });
    emitCue("crew", crew);
    play(2);
    emitCue("launch");
    expect(play(LAUNCH + 0.5).worn).toEqual(times(0));
    emitCue("warp", { n: 0 }); // the intro of the first round
    expect(play(3).worn).toEqual(times(0));
    emitCue("warp", { n: 1 });
    expect(play(4).worn).toEqual(times(0, 1));
    expect(odd).toEqual([]);
  });

  const here = ["here", { n: 1 }];
  const over = ["here", { n: 1, over: true }];
  it.each([
    ["sees it happen", [here, ["win"]], false],
    ["is told so", [here, over], false],
    ["only gets there then", [over], true],
  ])(
    "ends with a feast for somebody who %s, and that goes on by night, but not with the quiz",
    async (_, cues, late) => {
      const opened = []; // when a feast has begun in a valley, and whether it was in full swing right away
      vi.doMock("./farmFeast.js", async (load) => {
        const real = await load();
        return { ...real, openFeast: (...args) => (opened.push([now, !!args[3]]), real.openFeast(...args)) };
      });
      await open(TV);
      for (const [kind, detail] of cues) {
        play(1);
        emitCue(kind, detail);
      }
      const last = now;
      expect(play(8, 15)).toMatchObject({ worn: times(1), storm: 0 });
      expect(opened).toEqual([[expect.any(Number), late]]);
      if (!late) expect(opened[0][0] - last).toBeGreaterThan(3000); // first of all there is the harvest
      turnLight();
      play(2, 15);
      expect(opened).toHaveLength(2);
      expect(opened[1][1]).toBe(true);
      emitCue(...here);
      play(2, 15);
      turnLight();
      play(2, 15);
      expect(opened).toHaveLength(2);
      expect(odd.slice(0, 3)).toEqual([]);
      vi.doUnmock("./farmFeast.js");
    },
  );
});
