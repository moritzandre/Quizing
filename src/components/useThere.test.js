import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { using } from "./noPage.js";
import useThere from "./useThere.js";

/* When a page says that it has everything a question shows. */

/** A question on a page. `parts` = what of it takes a while to load, `open` = how many hints are open. */
async function question(start) {
  const on = { there: vi.fn(), heard: vi.fn(), failed: vi.fn() };
  let set;
  const page = await using(() => {
    const [now, setNow] = useState({ on, qKey: "0-0", parts: [], open: 0, ...start });
    set = setNow;
    return useThere(now.on, now.qKey, now.parts, now.open);
  });
  return {
    on,
    part: (which) => page.now(which),
    change: (patch) => page.act(() => set((was) => ({ ...was, ...patch }))),
    /** The questions that we have said to have since the last time. */
    said: () => on.there.mock.calls.splice(0).map(([qKey]) => qKey),
  };
}

describe("a page has a question", () => {
  it("as soon as it is drawn, if it is only words, and says so once", async () => {
    const { change, said } = await question();
    expect(said()).toEqual(["0-0"]);
    await change({ parts: [] });
    expect(said()).toEqual([]);
    await change({ qKey: "0-1" });
    expect(said()).toEqual(["0-1"]);
  });

  it("when everything has loaded, or never will", async () => {
    const { on, part, said } = await question({ parts: [0, 2], open: 3 });
    part(0).onThere();
    part(2).onFailed("click"); // (there it is, but the browser wants a click first)
    expect(said()).toEqual([]);
    part(2).onFailed("clip");
    expect(said()).toEqual(["0-0"]);
    expect(on.failed.mock.calls).toEqual([["click"], ["clip"]]);
    part(0).onHeard(60, 0);
    expect(on.heard.mock.calls).toEqual([[]]);
  });

  it("again with every new hint, and says how many of them it has", async () => {
    const { on, change, part } = await question({ open: 1 });
    const { calls } = on.there.mock;
    expect(calls).toEqual([["0-0", 1]]);
    await change({ open: 2, parts: [1] });
    expect(calls.length).toBe(1);
    part(1).onThere();
    part(1).onThere();
    expect(calls.slice(1)).toEqual([["0-0", 2]]);
    await change({ open: 3 });
    expect(calls.slice(2)).toEqual([["0-0", 3]]);
  });

  it("not because the picture of the last one is there at last", async () => {
    const { change, part, said } = await question({ parts: ["picture"] });
    const late = part("picture");
    await change({ qKey: "0-1" });
    late.onThere();
    expect(said()).toEqual([]);
    part("picture").onThere();
    expect(said()).toEqual(["0-1"]);
  });
});

it("nothing is asked of a picture or a clip where nobody wants to know", async () => {
  const { part } = await question({ on: null, parts: [0] });
  expect(part(0)).toBeNull();
});

it("a page may leave it at having the question, and not care what has failed", async () => {
  const on = { there: vi.fn(), heard: vi.fn() };
  const { part } = await question({ on, parts: [0] });
  part(0).onFailed("clip");
  expect(on.there).toHaveBeenCalledTimes(1);
});
