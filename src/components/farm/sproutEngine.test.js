import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { beetle } from "./beetleArt.js";
import { H, W, createSprout } from "./sproutEngine.js";

/** A canvas that puts up with everything and shows nothing. */
const blankCanvas = () => {
  const canvas = { width: 0, height: 0 };
  return Object.assign(canvas, { getContext: () => ({ fillRect() {} }) });
};
/** Where the beetle is drawn: [left, top, right, bottom], and the picture of it. */
function watcher() {
  let at = [0, 0, 1];
  const seen = { box: null, picture: null };
  const ctx = {
    save() {},
    restore() {},
    fillRect() {},
    getTransform: () => ({ a: 3 }),
    translate: (x, y) => (at = [x, y, 1]),
    scale: (dir) => (at[2] = dir),
    drawImage(picture, x, y) {
      const [cx, cy, dir] = at;
      const sides = [cx + dir * x, cx + dir * (x + picture.width)].sort((a, b) => a - b);
      Object.assign(seen, { picture, box: [sides[0], cy + y, sides[1], cy + y + picture.height] });
    },
  };
  return { ctx, seen };
}
const flying = () => [beetle("fly", 0), beetle("fly", 1), beetle("fly", 0, 2), beetle("fly", 1, 2)];

beforeEach(() => vi.stubGlobal("document", { createElement: blankCanvas }));
afterEach(() => vi.unstubAllGlobals());

describe("the full stop of the title", () => {
  it.each([false, true])("has room for everything that happens on it (night: %s)", (night) => {
    const { ctx, seen } = watcher();
    const sprout = createSprout();
    const pictures = new Set();
    let [left, top, right, bottom] = [W, H, 0, 0];
    for (let t = 0; t < 300; t += 1 / 30) {
      sprout.draw(ctx, t, 1 / 30, night);
      pictures.add(seen.picture);
      const { box } = seen;
      [left, top] = [Math.min(left, box[0]), Math.min(top, box[1])];
      [right, bottom] = [Math.max(right, box[2]), Math.max(bottom, box[3])];
    }
    expect(left).toBeGreaterThanOrEqual(0);
    expect(top).toBeGreaterThanOrEqual(0);
    expect(right).toBeLessThanOrEqual(W);
    expect(bottom).toBeLessThanOrEqual(H);
    // it walks on the level, uphill and downhill, opens its shell and flies
    expect(pictures.size).toBeGreaterThanOrEqual(9);
  });

  it("whoever comes too close makes it fly off, and it comes back", () => {
    const { ctx, seen } = watcher();
    const sprout = createSprout();
    sprout.draw(ctx, 0, 0.1, false);
    expect(flying()).not.toContain(seen.picture);
    sprout.shoo();
    for (let s = 0; s < 0.5; s += 0.1) sprout.draw(ctx, s, 0.1, false);
    expect(flying()).toContain(seen.picture);
    for (let s = 0; s < 3; s += 0.1) sprout.draw(ctx, s, 0.1, false);
    expect(flying()).not.toContain(seen.picture);
  });
});
