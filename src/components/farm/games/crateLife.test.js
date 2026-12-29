import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FARM_SEQUENCES } from "../../../lib/farmSounds.js";
import { roosterOf } from "./crateLife.js";

const FRAME = 1 / 60;

/** A canvas that puts up with everything and shows nothing. */
function blankCanvas() {
  const empty = (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) });
  const canvas = { width: 0, height: 0 };
  const known = { canvas, getImageData: (x, y, w, h) => empty(w, h), createImageData: empty };
  const ctx = new Proxy(known, { get: (_, name) => (name in known ? known[name] : () => {}) });
  return Object.assign(canvas, { getContext: () => ctx });
}

beforeEach(() => vi.stubGlobal("document", { createElement: blankCanvas }));
afterEach(() => vi.unstubAllGlobals());

/**
 * A game of two seconds, and what follows: when the rooster is to be heard, and from when to when his beak is open.
 * Times are seconds after the end of the game.
 */
function watch({ won = true, head = 99 } = {}) {
  let now = 0;
  const heard = [];
  const say = (kind) => heard.push([kind, now - 2]);
  const rooster = roosterOf(false, () => Math.min(1, now / 2), won, head, say);
  const frames = [];
  for (let i = 0; i < 300; i++, now += FRAME) {
    const drawn = [];
    const ctx = { ...blankCanvas().getContext(), drawImage: (picture) => drawn.push(picture), fillRect: () => {} };
    rooster.draw(ctx, now, FRAME);
    if (drawn.length) frames.push([drawn[0], now - 2]); // (he himself comes first, and then his wing)
  }
  const calm = frames[0][0];
  const open = frames.filter(([picture]) => picture !== calm).map(([, at]) => at);
  return { heard, open: open.length ? [open[0], open.at(-1)] : null };
}

describe("the rooster behind the crate", () => {
  it("is to be heard when the game is over, for as long as his beak is open", () => {
    const { heard, open } = watch();
    expect(heard.map(([kind]) => kind)).toEqual(["cockcrow"]);
    expect(open[0]).toBeGreaterThan(0.1);
    expect(heard[0][1]).toBeCloseTo(open[0], 5);
    const long = Math.max(...FARM_SEQUENCES.cockcrow.map((step) => step.start + step.dur));
    expect(Math.abs(heard[0][1] + long - open[1])).toBeLessThan(0.05);
  });

  it("has nothing to say when nobody has won anything, or when there is no room for his neck", () => {
    for (const how of [{ won: false }, { head: 12 }]) expect(watch(how)).toEqual({ heard: [], open: null });
  });

  it("crows without a sound where others make them", () => {
    const rooster = roosterOf(false, () => 1, true, 99, null);
    const ctx = { ...blankCanvas().getContext(), drawImage: () => {}, fillRect: () => {} };
    for (let i = 0; i < 90; i++) expect(() => rooster.draw(ctx, i * FRAME, FRAME)).not.toThrow();
  });
});
