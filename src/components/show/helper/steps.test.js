import { describe, expect, it } from "vitest";
import { isOver, pageOf, stepAfter } from "./steps.js";

/** What a helper's tab gets from its room, somewhere in the middle of a show. */
const room = (standing, more) => ({
  ...{ status: "connected", alive: true, live: { stage: "question" }, show: { cover: null } },
  me: { id: "me", standing },
  ...more,
});

describe("what a helper's tab remembers", () => {
  it("tells whoever was turned away at the door from whoever was sent out", () => {
    expect(stepAfter("refused", "asked")).toBe("refused");
    expect(stepAfter("refused", "in")).toBe("out");
    expect(stepAfter("refused", "out")).toBe("out"); // (after a reload, the door says it once more)
    expect(stepAfter("refused", "refused")).toBe("refused");
    expect(stepAfter("out", "in")).toBe("out");
  });

  it("knows that somebody has gone by themselves, until they knock again", () => {
    for (const standing of [null, "new", "refused", "out"]) expect(stepAfter(standing, "left")).toBe("left");
    expect(stepAfter("in", "left")).toBe("left"); // (the host hasn't heard of it yet)
    expect(stepAfter("in", "asked")).toBe("in");
  });

  it("doesn't change as long as the door has nothing to say", () => {
    for (const was of [null, "asked", "in", "left", "refused", "out"])
      for (const standing of [null, "new", "waiting", "old"]) expect(stepAfter(standing, was)).toBe(was);
  });
});

describe("which page there is to see", () => {
  const page = (standing, was = null, more) => pageOf(room(standing, more), was);

  it("goes by what the door says", () => {
    expect(page(null)).toBe("connecting");
    expect(page("new")).toBe("form");
    expect(page("waiting", "asked")).toBe("waiting");
    expect(page("in", "asked")).toBe("in");
    expect(page("old")).toBe("old");
  });

  it("only asks for a name when the host really doesn't know us", () => {
    expect(page(null, "in")).toBe("back"); // (we don't know anything yet)
    expect(page("new", "asked")).toBe("connecting"); // (we have asked, and knock once more by ourselves)
    expect(page("new", "in")).toBe("form"); // (it is another evening)
  });

  it("says what has happened to whoever isn't in", () => {
    expect(page("refused", "asked")).toBe("refused");
    expect(page("refused", "in")).toBe("out");
    for (const standing of ["refused", "new", "in"]) expect(page(standing, "left")).toBe("left");
    // a reload doesn't change that, nor does the door, which forgets it after a minute
    for (const was of ["refused", "out"]) expect([page(null, was), page("new", was)]).toEqual([was, was]);
    // … but knocking does
    for (const was of ["left", "refused", "out"]) expect(page("waiting", was)).toBe("waiting");
  });

  it("tells a link without its last part from a line that is down", () => {
    const down = { status: "error" };
    expect(pageOf(null, null)).toBe("link");
    expect(page(null, null, { ...down, me: { id: null, standing: null } })).toBe("link");
    expect(page(null, null, down)).toBe("offline");
    expect(page("waiting", "asked", down)).toBe("offline");
    expect(page(null, "in", down)).toBe("offline");
    // whoever is in keeps their page, and it says by itself that it is cut off
    expect(page("in", "in", down)).toBe("in");
    expect(page("refused", "asked", down)).toBe("refused");
  });

  it("knows the end of a show from a host who is only cut off", () => {
    const thanks = { cover: { card: "thanks", until: null } };
    const over = { alive: false, show: thanks, live: { stage: "lobby" } };
    expect(page("in", "in", over)).toBe("over");
    expect(page("in", "in", { ...over, live: null })).toBe("over");
    for (const more of [{ alive: true }, { live: { stage: "question" } }, { show: { cover: null } }, { show: null }])
      expect(page("in", "in", { ...over, ...more })).toBe("in");
    expect(isOver(room("in"))).toBe(false);
  });
});
