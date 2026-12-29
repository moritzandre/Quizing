import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import HarvestRain from "./HarvestRain.jsx";

vi.mock("react-dom", async (load) => ({ ...(await load()), createPortal: (children) => children })); // (there is no page here)

/** A canvas that puts up with everything and shows nothing. */
function blankCanvas() {
  const empty = (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) });
  const known = { getImageData: (x, y, w, h) => empty(w, h), createImageData: empty };
  const ctx = new Proxy(known, { get: (_, name) => (name in known ? known[name] : () => {}) });
  return { width: 9, height: 9, getContext: () => ctx, toDataURL: () => "data:," };
}

beforeEach(() => {
  vi.stubGlobal("window", { innerWidth: 1920, innerHeight: 1080 });
  vi.stubGlobal("document", {
    body: {},
    createElement: blankCanvas,
    documentElement: { classList: { contains: () => false }, dataset: {} },
  });
});
afterEach(() => vi.unstubAllGlobals());

describe("the farm's confetti", () => {
  it("sways and turns until it is down, and not for ever", () => {
    const pieces = renderToStaticMarkup(<HarvestRain count={150} />).match(/<span[^>]*>/g);
    expect(pieces.length).toBe(150);
    for (const piece of pieces) {
      const list = (what) => new RegExp(`animation-${what}:([^;"]+)`).exec(piece)[1].split(",").map(parseFloat);
      const [seconds, late, times] = ["duration", "delay", "iteration-count"].map(list);
      expect(times[0]).toBe(1);
      const down = late[0] + seconds[0];
      for (const k of [1, 2]) {
        const end = late[k] + seconds[k] * times[k];
        expect(end).toBeGreaterThan(down - 0.1);
        expect(end).toBeLessThan(down + seconds[k] + 0.1);
      }
    }
  });

  it("comes down straight, however much it turns on the way", () => {
    const css = readFileSync(new URL("../../farm.css", import.meta.url), "utf8");
    const rule = (start) => css.slice(css.indexOf(start), css.indexOf("\n}", css.indexOf(start)));
    // (`rotate` turns whatever a `transform` does, but not a `translate`)
    expect(rule("@keyframes qn-farm-falls")).toContain("translate: 0 112vh;");
    expect(rule("@keyframes qn-farm-falls")).not.toContain("transform");
    expect(rule(".farm .qn-confetti-piece")).toContain("animation-composition: replace, add, replace;");
  });
});
