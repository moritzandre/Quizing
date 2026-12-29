import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { guestSide } from "./roomGuest.js";
import { hostSide } from "./roomHost.js";

/* Both sides of a room over a made-up line that takes its time. Every computer has a clock of its own, and hardly any
   of them is right. (How the two get along with bad brokers is in realtime.test.js.) */
let off = 0; // how far the clock that is being read is off
const at = (clock, act) => {
  const was = off;
  off = clock;
  try {
    return act();
  } finally {
    off = was;
  }
};

/** The locks of a closed room, made of glass: what matters here is only that there are some. */
const GLASS = {
  host: { open: (text) => ({ text: `${text}`, from: { id: "me" } }), seal: (_, text) => text, watch() {}, tick() {} },
  guest: {
    ...{ id: "me", mute: false, doubtful: false, lose() {}, reads: () => true },
    ...{ ask: (text) => text, seal: (text) => text, open: (channel, text) => [{ channel, text: `${text}` }] },
  },
};

/** A guest whose clock is wrong by `clock`, and to whom every message takes one of `ways` (ms), in turns. */
function meet({ clock, ways, isLost = () => false, locks = {} }) {
  const topics = Object.fromEntries(["state", "beat", "up"].map((name) => [name, `q/${name}`]));
  let turn = 0;
  const line = (hear) => ({
    up: true,
    failures: 0,
    wake() {},
    send: (topic, text) =>
      isLost(topic) || setTimeout(() => hear(topic, { toString: () => text }), ways[turn++ % ways.length]),
  });
  const toHost = line((...news) => host.hear(toGuest, ...news));
  const toGuest = line((...news) => at(clock, () => guest.hear(toHost, ...news)));
  // (what goes through a lock is sealed at the last moment)
  const last = (text) => (typeof text === "function" ? text() : text);
  for (const way of [toHost, toGuest]) {
    const { send } = way;
    way.send = (topic, text) => send(topic, last(text));
  }
  const host = hostSide({ topics, links: [toGuest], lock: locks.host, onMessage() {} });
  const guest = at(clock, () =>
    guestSide({ topics, links: [toHost], listen: ["state", "beat"], me: "me", lock: locks.guest, onMessage() {} }),
  );
  setInterval(() => {
    host.tick();
    at(clock, () => guest.tick());
  }, 500);
  host.say("state", { a: 1 });
  at(clock, () => guest.up(toHost));
  return {
    /** @returns {() => boolean} whether the guest knows by now that it has arrived */
    tap() {
      let arrived = false;
      at(clock, () => guest.say({ type: "seat" }, { key: "seat", onArrived: () => (arrived = true) }));
      return () => arrived;
    },
    trip: () => guest.trip(),
    /** Its clock is put right, or wrong … */
    turnClock: (by) => (clock += by),
    /** … or the host's is. */
    turnHostsClock(by) {
      vi.setSystemTime(Date.now() + by);
      clock -= by;
    },
    /** How far the guest is mistaken about the host's clock (ms). */
    wrong: () => Math.abs(at(clock, () => guest.hostNow()) - Date.now()),
  };
}

describe("what time it is at the host's", () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: 1.79e12 });
    const real = Date.now;
    vi.spyOn(Date, "now").mockImplementation(() => real() + off);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("is known within some milliseconds after a few taps, however wrong the own clock is and however long the way", () => {
    for (const [clock, ways] of [
      [0, [2]],
      [3700, [80, 95, 140, 90]],
      [-41_000, [240, 200, 220, 210]],
    ]) {
      const guest = meet({ clock, ways });
      expect(guest.trip()).toBeNull();
      for (let i = 0; i < 6; i++) {
        guest.tap();
        vi.advanceTimersByTime(1000);
      }
      expect(guest.wrong()).toBeLessThanOrEqual((Math.max(...ways) - Math.min(...ways)) / 2 + 1);
      expect(guest.trip()).toBeGreaterThanOrEqual(2 * Math.min(...ways));
      expect(guest.trip()).toBeLessThanOrEqual(2 * Math.max(...ways));
      vi.clearAllTimers();
    }
  });

  it("is a guess before, wrong by one way at the most", () => {
    const guest = meet({ clock: 9000, ways: [150] });
    vi.advanceTimersByTime(400);
    expect(guest.trip()).toBeNull();
    expect(guest.wrong()).toBeLessThanOrEqual(150);
  });

  it("is found again within a minute when a clock was put right in the middle, with and without taps", () => {
    for (const taps of [true, false])
      for (const by of [5000, -5000]) {
        const guest = meet({ clock: 0, ways: [20] });
        const minute = () => {
          for (let i = 0; i < 6; i++) {
            if (taps) guest.tap();
            vi.advanceTimersByTime(10_000);
          }
        };
        minute();
        expect(guest.wrong()).toBeLessThanOrEqual(20);
        guest.turnClock(by);
        minute();
        expect(guest.wrong()).toBeLessThanOrEqual(20);
        vi.clearAllTimers();
      }
  });

  it("is found again with the next tap, whoever's clock was put right and in whichever direction", () => {
    for (const whose of ["turnClock", "turnHostsClock"])
      for (const by of [1500, -1500]) {
        const guest = meet({ clock: 700, ways: [40, 55, 90, 45] });
        for (let i = 0; i < 6; i++) {
          guest.tap();
          vi.advanceTimersByTime(10_000);
        }
        guest[whose](by);
        vi.advanceTimersByTime(9000);
        guest.tap();
        vi.advanceTimersByTime(1000);
        expect(guest.wrong(), `${whose} ${by}`).toBeLessThanOrEqual(30);
        vi.clearAllTimers();
      }
  });

  it("isn't lost when the host's clock was hours ahead and is put right, and nobody waits longer than before", () => {
    const guest = meet({ clock: 0, ways: [20] });
    vi.advanceTimersByTime(10_000);
    guest.turnHostsClock(-7_200_000);
    vi.advanceTimersByTime(1000);
    for (let i = 0; i < 12; i++) {
      const hasArrived = guest.tap();
      vi.advanceTimersByTime(300);
      expect(hasArrived()).toBe(true);
      vi.advanceTimersByTime(4700);
    }
    expect(guest.wrong()).toBeLessThanOrEqual(20);
  });

  it("is known after the first tap in a closed room, although the host doesn't confirm everything at once", () => {
    for (const locks of [{}, GLASS]) {
      const guest = meet({ clock: 5000, ways: [150], locks });
      vi.advanceTimersByTime(1000);
      guest.tap();
      vi.advanceTimersByTime(100);
      guest.tap(); // (it takes the place of the first one, and lies there until the next heartbeat)
      vi.advanceTimersByTime(1000);
      expect([guest.trip(), guest.wrong()]).toEqual(locks === GLASS ? [300, 0] : [450, 75]);
      vi.clearAllTimers();
    }
  });

  it("isn't learnt from a tap that had to be said twice", () => {
    let lost = true;
    const guest = meet({ clock: 0, ways: [10], isLost: (topic) => lost && topic === "q/up" });
    guest.tap();
    vi.advanceTimersByTime(1000);
    lost = false;
    vi.advanceTimersByTime(3000); // (by now it has arrived)
    expect(guest.trip()).toBeNull();
    guest.tap();
    vi.advanceTimersByTime(1000);
    expect(guest.trip()).toBeLessThan(300);
  });
});
