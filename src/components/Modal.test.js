import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Overlay } from "./Modal.jsx";

/** A page of three parts, and something laid over it. */
function page(props) {
  const [head, question, scores, root] = [{}, {}, { inert: true }, {}];
  const parentNode = { children: [head, question, scores, root] };
  Object.assign(root, { parentNode });
  const overlay = new Overlay(props);
  overlay.root.current = root;
  const reachable = () => [head, question, scores, root].map((el) => !el.inert);
  return { overlay, reachable };
}

describe("a whole screen on top of the page", () => {
  beforeEach(() => {
    vi.stubGlobal("window", { addEventListener() {}, removeEventListener() {} });
    vi.stubGlobal("document", { documentElement: { classList: { contains: () => true } } }); // (as little motion as possible)
  });
  afterEach(() => vi.unstubAllGlobals());

  it("keeps the keys away from whatever it covers, if it is there alone", () => {
    const { overlay, reachable } = page({ alone: true });
    overlay.componentDidMount();
    expect(reachable()).toEqual([false, false, false, true]);
    // (what could not be reached before still can't)
    overlay.componentWillUnmount();
    expect(reachable()).toEqual([true, true, false, true]);
  });

  it("leaves the page alone otherwise: a dialog's opener gets the focus back by keeping it", () => {
    const { overlay, reachable } = page({});
    overlay.componentDidMount();
    expect(reachable()).toEqual([true, true, false, true]);
  });
});
