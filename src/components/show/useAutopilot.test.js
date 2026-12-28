import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { using } from "../noPage.js";
import { useAutopilot } from "./useAutopilot.js";

/* When the answer comes by itself. (Whether the table is done, see table.test.js.) */

beforeEach(() => void vi.useFakeTimers({ now: 1_800_000_000_000 }));
afterEach(() => void vi.useRealTimers());

async function table(start) {
  const reveal = vi.fn();
  let set;
  const page = await using(() => {
    const [now, setNow] = useState({
      on: true,
      key: "0-0",
      busy: false,
      done: false,
      timeUp: false,
      said: "",
      ...start,
    });
    set = setNow;
    useAutopilot({ ...now, reveal });
  });
  return {
    change: (patch) => page.act(() => set((was) => ({ ...was, ...patch }))),
    wait: (ms) => page.act(() => vi.advanceTimersByTimeAsync(ms)),
    /** How often it has asked for the answer since the last time. */
    asked: () => reveal.mock.calls.splice(0).length,
    leave: page.leave,
  };
}

describe("the answer comes by itself", () => {
  it("a moment after the last one has answered, once", async () => {
    const { change, wait, asked, leave } = await table();
    await wait(5000);
    expect(asked()).toBe(0);
    await change({ done: true, said: "a" });
    await wait(1000);
    await change({ said: "b" }); // (somebody has changed their mind)
    await wait(1000);
    expect(asked()).toBe(0);
    await wait(800);
    expect(asked()).toBe(1);
    await wait(5000);
    expect(asked()).toBe(0);
    await leave();
  });

  it("at once when the time is up, and later where people may still push a pin around", async () => {
    const { change, wait, asked, leave } = await table({ grace: 4000 });
    await change({ done: true, timeUp: true });
    await wait(200);
    expect(asked()).toBe(1);
    await change({ key: "0-1", done: false, timeUp: false });
    await change({ done: true });
    await wait(3500);
    expect(asked()).toBe(0);
    await wait(700);
    expect(asked()).toBe(1);
    await leave();
  });

  it("not while somebody is busy with something, nor for a question that was done before anybody looked", async () => {
    const { change, wait, asked, leave } = await table({ done: true });
    await wait(5000);
    expect(asked()).toBe(0);
    await change({ key: "0-1", done: false });
    await change({ done: true, busy: true });
    await wait(5000);
    expect(asked()).toBe(0);
    await change({ busy: false });
    await wait(1700);
    expect(asked()).toBe(1);
    await leave();
  });

  it("not before somebody who has lost the page could come back, but they are only waited for once", async () => {
    const { change, wait, asked, leave } = await table();
    await change({ done: true, missing: "eva" });
    await wait(9000);
    expect(asked()).toBe(0);
    await change({ done: false, missing: "" }); // (there she is, and she thinks about it)
    await wait(5000);
    expect(asked()).toBe(0);
    await change({ done: true, said: "eva" });
    await wait(1700);
    expect(asked()).toBe(1);

    await change({ key: "0-1", done: false, said: "" });
    await change({ missing: "eva" });
    await wait(4000);
    await change({ done: true, said: "tom" }); // (since then, four seconds have passed)
    await wait(5500);
    expect(asked()).toBe(0);
    await wait(700);
    expect(asked()).toBe(1);

    await change({ key: "0-2", done: false, said: "" });
    await change({ done: true, said: "tom" }); // (she is still away: it goes on without her)
    await wait(1700);
    expect(asked()).toBe(1);
    await leave();
  });
});
