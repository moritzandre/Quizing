import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LEAD, createPilot, isTimed, placeAt, transportOf } from "./clipTime.js";

const NOW = Date.UTC(2026, 11, 27, 20);
beforeEach(() => vi.useFakeTimers({ now: NOW }));
afterEach(() => vi.useRealTimers());
const pass = (ms) => vi.advanceTimersByTime(ms);

/** The host says something that counts from now on, or for a clip that begins: in a moment. */
const say = (action, pos = 0) => ({ n: 1, action, at: null, pos, t: Date.now() + (action === "pause" ? 0 : LEAD) });

/**
 * A page and its player.
 * @param {{wrong?: number, long?: number, takes?: object, lag?: number, ready?: boolean, rests?: number}} [how] `wrong` =
 *   how far off it is about the host's clock (ms), `takes` = how long (ms) the player needs to begin, to go on, and to
 *   jump, `lag` = how long (ms) it says that it plays before anything moves, `rests` = so near (s) to where it has to be it
 *   stays where it has stopped, or goes on
 */
function page({ wrong = 0, long = 20, takes = {}, lag = 0, ready = true, rests = 0, ...more } = {}) {
  let [from, since, told, timer, begun] = [0, null, false, 0, false];
  const at = () => Math.min(one.long, from + (since == null ? 0 : Math.max(0, performance.now() - since) / 1000));
  const one = {
    wrong,
    long,
    lag,
    ready,
    starts: [], // every place it was told to play from
    at: () => Math.round(at() * 1000) / 1000,
    sounds: () => since != null && at() < one.long,
    stops: () => void ([from, since, told] = [at(), null, false]), // … although nobody here has said so
  };
  const pilot = createPilot({
    hostNow: () => Date.now() + one.wrong,
    long: () => one.long,
    at,
    sounds: () => told && at() < one.long,
    stand(place) {
      clearTimeout(timer);
      [from, since, told] = [Math.abs(at() - place) <= rests ? at() : place, null, false];
      return from;
    },
    run(place, jump) {
      if (!one.ready) return false;
      if (since != null && !jump && Math.abs(at() - place) <= rests) return at();
      clearTimeout(timer);
      one.starts.push(Math.round(place * 1000) / 1000);
      const ms = takes[since != null ? "jump" : begun ? "again" : "first"] ?? 0;
      [from, since, told] = [place, null, true];
      const begin = () => {
        if (one.mute) return;
        [since, begun] = [performance.now() + one.lag, true];
        pilot.heard();
      };
      if (ms) timer = setTimeout(begin, ms);
      else begin();
    },
    ...more,
  });
  return Object.assign(one, pilot);
}
/** Everybody hears what the host says, each after a way of their own (ms). */
const spread = (order, pages, ways) => pages.forEach((one, i) => setTimeout(() => one.obey(order), ways[i] ?? 0));

describe("a clip with a time", () => {
  it("begins, goes on and stops at the same place for everybody, however long the way was", () => {
    const all = [page(), page({ wrong: 9 }), page({ wrong: -8 })];
    const far = [3, 110, 230];
    spread(say("play"), all, far);
    pass(LEAD - 10);
    expect(all.map((one) => one.sounds())).toEqual([false, false, false]);
    pass(2010);
    for (const one of all) expect(Math.abs(one.at() - 2)).toBeLessThan(0.01);

    spread(say("pause", 2), all, far);
    pass(500);
    expect(all.map((one) => [one.at(), one.sounds()])).toEqual(all.map(() => [2, false]));

    spread(say("play", 2), all, far);
    pass(LEAD + 1000);
    for (const one of all) expect(Math.abs(one.at() - 3)).toBeLessThan(0.01);
    expect(all.map((one) => one.starts.length)).toEqual([2, 2, 2]);
  });

  it("is joined where the others are by whoever comes later, or whose player does", () => {
    const [late, loading] = [page(), page({ ready: false })];
    const order = say("play", 1);
    loading.obey(order);
    pass(LEAD + 3000);
    late.obey(order);
    loading.ready = true;
    loading.look();
    pass(500);
    expect([late.at(), loading.at()]).toEqual([4.5, 4.5]);
  });

  it("is over for whoever comes when it is", () => {
    const one = page();
    const order = say("play");
    pass(60_000);
    one.obey(order);
    pass(1000);
    expect([one.at(), one.sounds(), one.starts]).toEqual([20, false, []]);
  });

  it("is heard whole when it is short, even if it begins a little late", () => {
    const needs = { first: 0, again: 0, jump: 0 };
    const [late, slow, much] = [page({ long: 2 }), page({ long: 2, takes: { first: 700 }, needs }), page({ long: 2 })];
    const order = say("play");
    slow.obey(order);
    pass(LEAD + 900);
    late.obey(order);
    pass(1800);
    expect([late.starts, late.sounds()]).toEqual([[0], true]);
    expect(slow.starts).toEqual([0]);
    pass(2500);
    much.obey(order); // (but then it was over long ago)
    expect(much.starts).toEqual([]);
  });

  it("is where the others are for whoever was late for a short part, as soon as the whole song plays", () => {
    const one = page({ long: 3 });
    const order = say("play");
    pass(LEAD + 900);
    one.obey(order);
    pass(1000);
    expect([one.starts, one.at()]).toEqual([[0], 1]);
    one.long = 30; // the answer is out
    pass(500);
    expect(Math.abs(one.at() - placeAt(order, Date.now()))).toBeLessThan(0.1);
  });

  it("isn't touched when the host presses play while it runs", () => {
    const [near, short] = [page(), page({ long: 3, takes: { first: 400 } })];
    const order = say("play");
    for (const one of [near, short]) one.obey(order);
    pass(LEAD + 1000);
    for (const one of [near, short]) one.obey({ ...order, n: 2 });
    near.obey({ ...say("play", 1 + LEAD / 1000), n: 3 }); // (the same, said in other words)
    pass(1000);
    expect([near.at(), near.starts, short.starts]).toEqual([2, [0], [0]]);
  });

  it("begins again when it was at its end, or anywhere when the host says so", () => {
    const one = page({ long: 8 });
    one.obey(say("play", 7.98));
    pass(LEAD + 1000);
    expect(one.at()).toBe(1);
    one.obey(say("restart"));
    expect([one.at(), one.sounds()]).toEqual([0, false]);
    pass(LEAD + 500);
    expect(one.at()).toBe(0.5);
  });
});

describe("a player that takes its time", () => {
  const slow = () => ({ takes: { first: 700, again: 130, jump: 220 }, slack: 0.25, settle: 300 });

  it("is corrected once, and told as much earlier the next time", () => {
    const needs = { first: 0, again: 0, jump: 0 };
    const off = (one, order) => Math.abs(one.at() - placeAt(order, Date.now()));
    const one = page({ ...slow(), needs });
    const first = say("play");
    one.obey(first);
    pass(LEAD + 2000);
    expect([one.starts.length, off(one, first) <= 0.25]).toEqual([2, true]); // (0.7 s behind, then a jump)
    expect(needs).toEqual({ first: 700, again: 0, jump: 220 });

    const again = [say("restart"), null];
    one.obey(again[0]);
    pass(LEAD + 2000); // 0.13 s behind: that can be left as it is
    expect([one.starts.length, needs.again]).toEqual([3, 130]);
    again[1] = say("restart");
    one.obey(again[1]);
    pass(LEAD + 2000);
    expect([one.starts.length, off(one, again[1])]).toEqual([4, 0]);

    // and so is the player of the next question: it needs longer than there is time, and begins where the others are by then
    const next = page({ ...slow(), needs });
    const order = say("play");
    next.obey(order);
    pass(LEAD + 2000);
    expect([next.starts, off(next, order)]).toEqual([[0.1], 0]);
  });

  it("is put right as well when it was quicker than that, however near it is by then", () => {
    const needs = { first: 500, again: 0, jump: 200 };
    const one = page({ ...slow(), takes: { first: 150, jump: 200 }, needs, rests: 0.25 });
    const order = say("play");
    one.obey(order);
    pass(LEAD + 200);
    expect(one.at()).toBe(0.55); // (0.35 s too early)
    pass(1800);
    expect([one.starts.length, one.at()]).toEqual([2, placeAt(order, Date.now())]);
  });

  it("may stay where it has stopped, and goes on as much earlier or later as it is off", () => {
    // (the second one needs more time than it has: it is told at once, and still counts on being farther)
    const all = [130, 450].map((again) =>
      page({ ...slow(), takes: { again }, needs: { first: 0, again, jump: 0 }, rests: 0.25 }),
    );
    const far = [40, 200];
    spread(say("play"), all, []);
    pass(LEAD + 2000);
    spread(say("pause", 2), all, far);
    pass(1000);
    expect(all.map((one) => one.at())).toEqual([2.04, 2.2]);
    const order = say("play", 2);
    spread(order, all, far);
    pass(LEAD + 1000);
    for (const one of all) expect(Math.abs(one.at() - placeAt(order, Date.now()))).toBeLessThan(0.01);
    expect(all.map((one) => one.starts)).toEqual([
      [0, 2.04],
      [0, 2.2],
    ]);
  });

  it("is left alone after that, even if it stays behind", () => {
    const one = page({
      ...slow(),
      takes: { first: 900, again: 900, jump: 900 },
      needs: { first: 0, again: 0, jump: 0 },
    });
    one.obey(say("play"));
    pass(8000);
    one.heard(); // (it had to load in between)
    pass(2000);
    expect(one.starts.length).toBe(2);
  });

  it("is looked at again when it has joined in the middle, but not when it has begun with all the others", () => {
    const [onTime, late, early] = [{ lag: 160 }, { lag: 190 }, { lag: 45, wrong: 120 }].map((how) =>
      page({ behind: 0.045, ...how }),
    );
    const order = say("play");
    onTime.obey(order);
    pass(LEAD + 1000);
    for (const one of [late, early]) one.obey(order);
    pass(50);
    late.look();
    late.lag = 45; // (the page had other things to do while it was loading)
    pass(1000);
    early.wrong = 0;
    pass(500);
    // (everybody is 45 ms late: 75 ms too early is 120 from the others)
    const all = [onTime, late, early];
    expect(all.map((one) => Math.round((one.at() - placeAt(order, Date.now())) * 1000))).toEqual([-160, -45, -45]);
    expect(all.map((one) => one.starts.length)).toEqual([1, 2, 2]);
  });

  it("doesn't mistake the last word about its stop for the start that is to come", () => {
    const one = page();
    one.obey(say("play"));
    pass(LEAD + 1000);
    one.obey(say("restart"));
    one.heard();
    pass(LEAD + 1000);
    expect([one.at(), one.sounds()]).toEqual([1, true]);
  });
});

describe("a page", () => {
  it("doesn't wait for ever when its clock is wrong, and joins the others when it knows better", () => {
    const [behind, ahead] = [page({ wrong: -41_000 }), page({ wrong: 41_000 })];
    for (const one of [behind, ahead]) one.obey(say("play"));
    pass(1500);
    expect([behind.sounds(), ahead.sounds()]).toEqual([true, false]);
    behind.wrong = ahead.wrong = 4;
    pass(1000 + LEAD);
    for (const one of [behind, ahead]) expect(Math.abs(one.at() - 2.5)).toBeLessThan(0.1);
  });

  it("goes to where the others are as soon as it knows the time better, unless it is off by next to nothing", () => {
    const all = [-90, -55, 90].map((wrong) => page({ wrong, takes: { first: 40, jump: 40 } }));
    const slow = page({ wrong: -80, takes: { first: 1500 } });
    const order = say("play");
    for (const one of [...all, slow]) one.obey(order);
    const off = () => all.map((one) => Math.round((one.at() - placeAt(order, Date.now())) * 1000));
    pass(LEAD + 1000);
    expect(off()).toEqual([-130, -95, 50]);
    for (const one of [...all, slow]) one.wrong = 0;
    pass(500);
    expect(off()).toEqual([-40, -95, 50]);
    expect(slow.starts).toEqual([0]); // (it hasn't even begun yet)
  });

  it("says so when it isn't allowed to sound, and is where the others are after a click", () => {
    let untouched = true;
    const onRefused = vi.fn();
    const one = page({ untouched: () => untouched, onRefused });
    one.mute = true;
    one.obey(say("play"));
    pass(LEAD + 1000);
    expect(onRefused).not.toHaveBeenCalled();
    pass(2000);
    expect(onRefused).toHaveBeenCalledTimes(1);
    one.mute = untouched = false;
    pass(500);
    expect([one.sounds(), Math.abs(one.at() - 3.5) < 0.1]).toEqual([true, true]);
  });

  it("sounds with the very next click when the browser has refused, or when nobody had clicked here before", () => {
    let untouched = true;
    const onRefused = vi.fn();
    const [refused, first] = [page({ onRefused }), page({ onRefused, untouched: () => untouched })];
    refused.mute = first.mute = true;
    for (const one of [refused, first]) one.obey(say("play"));
    pass(LEAD);
    refused.refused();
    refused.refused();
    expect(onRefused).toHaveBeenCalledTimes(1);
    pass(700);
    refused.mute = first.mute = untouched = false;
    for (const one of [refused, first]) one.touched();
    pass(300);
    for (const one of [refused, first]) one.touched(); // (all other clicks mean something else)
    expect([refused, first].map((one) => [one.at(), one.starts])).toEqual(Array(2).fill([1, [0, 0.7]]));
    pass(3000);
    expect(onRefused).toHaveBeenCalledTimes(1);
  });

  it("asks for a click when something else has stopped the clip, and is with the others again after that", () => {
    const onRefused = vi.fn();
    const one = page({ onRefused });
    one.obey(say("play"));
    pass(LEAD + 3000);
    one.stops(); // (a call, or the key of a headset)
    pass(1500);
    expect([one.at(), onRefused.mock.calls.length]).toEqual([3, 1]);
    one.touched();
    expect([one.at(), one.sounds()]).toEqual([4.5, true]);
    one.obey(say("pause", 5));
    pass(3000);
    one.obey(say("play", 5));
    pass(60_000); // (it has come to its end long ago)
    expect(onRefused).toHaveBeenCalledTimes(1);
  });

  it("only stops what it plays when another clip begins", () => {
    const order = { ...say("play"), at: 1 };
    expect(transportOf(order, 1)).toBe(order);
    const other = transportOf(order, 0);
    expect(other).toEqual({ n: 1, action: "pause", at: 1 });
    expect([isTimed(order), isTimed(other), isTimed(null)]).toEqual([true, false, false]);
    for (const all of [null, { n: 1, action: "pause", at: null }]) expect(transportOf(all, 0)).toBe(all);
  });
});
