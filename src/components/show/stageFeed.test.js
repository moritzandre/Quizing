import { describe, expect, it, vi } from "vitest";
import { createFeed, ownFeed, seenOf } from "./stageFeed.js";

const present = { stage: "question", qKey: "0-0" };
const roomOf = (more) => ({ present, live: { qKey: "0-0" }, out: [], misses: 0, sendAnswer() {}, ...more });
const shownOf = (more) => ({ room: seenOf(roomOf()), view: "seat", scale: 1, dark: true, ...more });
const silent = () => ({ cue: vi.fn(), ready: vi.fn(), rain: vi.fn() });

describe("the feed of the stage in a frame", () => {
  it("hands on what is to be seen of a room, and nothing else", () => {
    const seen = seenOf(roomOf({ deviceId: "d1", mine: "jonas", names: { first: [] }, me: { word: "KIWI 42" } }));
    expect(seen.present).toBe(present);
    expect(seen.mine).toBe("jonas");
    expect(seen).not.toHaveProperty("sendAnswer");
    expect(seen).not.toHaveProperty("names");
    expect(seen).not.toHaveProperty("me");
    expect(() => seenOf(null)).not.toThrow();
  });

  it("only speaks up when something is different", () => {
    const { live, out } = roomOf();
    const room = { present, live, out };
    const feed = createFeed(shownOf({ room: seenOf(room) }), silent());
    const changed = vi.fn();
    feed.subscribe(changed);
    const before = feed.get();
    // (whoever is drawn anew makes all of it anew)
    feed.set(shownOf({ room: seenOf({ ...room }) }));
    expect(changed).not.toHaveBeenCalled();
    expect(feed.get()).toBe(before);
    feed.set(shownOf({ room: seenOf({ ...room, misses: 1 }) }));
    expect(changed).toHaveBeenCalledTimes(1);
    expect(feed.get().room.misses).toBe(1);
    expect(feed.get().room.present).toBe(present);
    const { room: same } = feed.get();
    feed.set({ ...feed.get(), dark: false, room: seenOf({ ...room, misses: 1 }) });
    expect(changed).toHaveBeenCalledTimes(2);
    expect(feed.get().room).toBe(same);
  });

  it("forgets a page that is no longer there", () => {
    const feed = createFeed(shownOf(), silent());
    const [gone, here] = [
      vi.fn(() => {
        throw new Error("no window");
      }),
      vi.fn(),
    ];
    feed.subscribe(gone);
    feed.subscribe(here);
    feed.set(shownOf({ dark: false }));
    feed.set(shownOf({ dark: true }));
    expect(gone).toHaveBeenCalledTimes(1);
    expect(here).toHaveBeenCalledTimes(2);
  });

  it("tells the page around when the one inside goes", () => {
    const hear = silent();
    const feed = createFeed(shownOf(), hear);
    const changed = vi.fn();
    feed.subscribe(changed);
    feed.leave();
    feed.set(shownOf({ dark: false }));
    expect(changed).not.toHaveBeenCalled();
    expect(hear.ready).toHaveBeenLastCalledWith(false);
    expect(hear.rain).toHaveBeenLastCalledWith(0);
  });

  it("is found by the page in its own frame only", () => {
    const [one, other] = [{}, {}];
    const feed = createFeed(shownOf(), silent());
    const around = { qnStage: new WeakMap([[one, feed]]) };
    expect(ownFeed({ parent: around, frameElement: one })).toBe(feed);
    expect(ownFeed({ parent: around, frameElement: other })).toBe(null);
    expect(ownFeed({ parent: {}, frameElement: one })).toBe(null);
    const alone = { frameElement: null, qnStage: new WeakMap() };
    alone.parent = alone;
    expect(ownFeed(alone)).toBe(null);
    const stranger = {
      get qnStage() {
        throw new Error("Blocked a frame with origin …");
      },
    };
    expect(ownFeed({ parent: stranger, frameElement: null })).toBe(null);
  });
});
