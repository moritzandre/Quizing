import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createOutbox, LIMIT, SPAN } from "./outbox.js";

/** An outbox whose deliveries are logged with their time. */
function setup({ open = true } = {}) {
  const sent = [];
  const box = createOutbox((message) => sent.push({ message, at: performance.now() }));
  if (open) box.open();
  return { box, sent, messages: () => sent.map((s) => s.message) };
}
const tick = (ms = 0) => vi.advanceTimersByTimeAsync(ms);

describe("createOutbox", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("holds everything back until the connection is up, then sends in order", async () => {
    const { box, messages } = setup({ open: false });
    ["a", "b", "c"].forEach((m) => box.add(m));
    await tick(5000);
    expect(messages()).toEqual([]);
    box.open();
    expect(messages()).toEqual(["a", "b", "c"]);
  });

  it("sends updates of the same tick once per key, with the newest content", async () => {
    const { box, messages } = setup();
    box.add("state 1", "state");
    box.add("live 1", "live");
    box.add("state 2", "state");
    await tick();
    expect(messages()).toEqual(["state 2", "live 1"]);
  });

  it("never exceeds the limit in any window and still delivers every keyless message", async () => {
    const { box, sent, messages } = setup();
    const all = Array.from({ length: 40 }, (_, i) => i);
    all.forEach((i) => box.add(i));
    await tick(SPAN * 6);
    expect(messages()).toEqual(all);
    for (let i = LIMIT; i < sent.length; i++) expect(sent[i].at - sent[i - LIMIT].at).toBeGreaterThanOrEqual(SPAN);
  });

  it("ends on the latest state after a long, fast series (a dragged slider)", async () => {
    const { box, sent, messages } = setup();
    for (let i = 1; i <= 100; i++) {
      box.add(i, "live");
      await tick(20);
    }
    await tick(SPAN);
    expect(messages().at(-1)).toBe(100);
    for (let i = LIMIT; i < sent.length; i++) expect(sent[i].at - sent[i - LIMIT].at).toBeGreaterThanOrEqual(SPAN);
  });

  it("collects while the connection is down and goes on afterwards", async () => {
    const { box, messages } = setup();
    box.pause();
    box.add("old", "state");
    box.add("new", "state");
    await tick(3000);
    expect(messages()).toEqual([]);
    box.open();
    expect(messages()).toEqual(["new"]);
  });

  it("drain reports back only when the queue is empty", async () => {
    const { box, messages } = setup();
    const done = vi.fn();
    for (let i = 0; i < LIMIT + 2; i++) box.add(i);
    box.drain(done);
    expect(messages()).toHaveLength(LIMIT);
    expect(done).not.toHaveBeenCalled();
    await tick(SPAN);
    expect(messages()).toHaveLength(LIMIT + 2);
    expect(done).toHaveBeenCalledOnce();
  });

  it("drain does not wait for a connection that is down", () => {
    const { box } = setup({ open: false });
    const done = vi.fn();
    box.add("a");
    box.drain(done);
    expect(done).toHaveBeenCalledOnce();
  });
});
