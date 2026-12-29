import { useState } from "react";
import { describe, expect, it } from "vitest";
import { using } from "../../noPage.js";
import { Fold } from "./pieces.jsx";

/** A fold that is opened and closed. `seen()` = what is in it, and which piece of the page that is. */
async function fold(first) {
  const page = await using(() => {
    const [props, change] = useState(first);
    return { drawn: Fold(props), change };
  });
  const content = () => page.now.drawn.props.children.props.children;
  return {
    seen: () => content().props.children,
    piece: () => content().key,
    isShut: () => page.now.drawn.props.inert,
    set: (props) => page.act(() => page.now.change({ ...first, ...props })),
    leave: page.leave,
  };
}

describe("a fold", () => {
  it("still shows what was in it while it closes", async () => {
    const it = await fold({ open: true, children: "Orion" });
    expect(it.isShut()).toBe(false);
    await it.set({ open: false, children: null });
    expect(it.seen()).toBe("Orion");
    expect(it.isShut()).toBe(true);
    await it.leave();
  });

  it("goes on with what it had when it opens again: a search that somebody has typed, for example", async () => {
    const it = await fold({ open: true, children: "Orion" });
    const before = it.piece();
    await it.set({ open: false });
    await it.set({ open: true, children: "Andromeda" });
    expect(it.seen()).toBe("Andromeda");
    expect(it.piece()).toBe(before);
    await it.leave();
  });

  it("forgets it if that belongs to another question, but only when it opens", async () => {
    const it = await fold({ open: true, anew: true, children: "Orion" });
    const before = it.piece();
    await it.set({ open: true, children: "Orion, Milky Way" });
    expect(it.piece()).toBe(before);
    await it.set({ open: false, children: null });
    expect(it.piece()).toBe(before);
    await it.set({ open: true, children: "Ben" });
    expect(it.piece()).not.toBe(before);
    const after = it.piece();
    await it.set({ open: true, children: "Ben, Eva" });
    expect(it.piece()).toBe(after);
    await it.leave();
  });
});
