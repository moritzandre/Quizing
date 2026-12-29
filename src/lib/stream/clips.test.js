import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LEAD, placeAt } from "../clipTime.js";
import { createClips } from "./clips.js";

const NOW = Date.UTC(2026, 11, 27, 20);
const idle = { n: 0, action: "idle", at: null };
const ladder = { start: 10, end: 26, steps: 3 }; // parts of 1, 4, 9 and 16 seconds
const sound = (start, end) => ({ type: "audio", url: "a.mp3", start, end });

let time, clips, is;
/** What PlayView does with it: `press` a button, `now` something else is the case. */
const now = (more = {}) => {
  is = { ...is, ...more };
  const news = clips.look(is);
  if (news) is.transport = news;
  return news;
};
const press = (action, at = null) => {
  is.transport = { n: is.transport.n + 1, action, at, ...clips.press(action, at) };
  now();
  return is.transport;
};
/** Where the clip is, for somebody who has only heard what was said last. */
const heard = (long) => placeAt(is.transport, time, long);
const pass = (secs) => {
  vi.advanceTimersByTime(secs * 1000);
  time = Date.now();
};

beforeEach(() => {
  vi.useFakeTimers({ now: (time = NOW) });
  clips = createClips();
  is = { key: "0-0", q: { start: 5, end: 15 }, step: 0, revealed: false, cards: [], shared: true, transport: idle };
  now();
});
afterEach(() => vi.useRealTimers());

describe("the clips of a show", () => {
  it("say with every press where they are, and when that is", () => {
    expect(press("play")).toEqual({ n: 1, action: "play", at: null, pos: 0, t: NOW + LEAD });
    pass(LEAD / 1000 + 2);
    expect(press("pause")).toEqual({ n: 2, action: "pause", at: null, pos: 2, t: time });
    pass(30);
    expect(press("play")).toEqual({ n: 3, action: "play", at: null, pos: 2, t: time + LEAD });
    pass(0.2);
    expect(press("pause").pos).toBe(2); // (it hasn't even gone on yet)
    expect(press("restart")).toMatchObject({ pos: 0, t: time + LEAD });
  });

  it("are heard when the button is pressed as long as nobody plays from home, and nothing more is said", () => {
    now({ shared: false });
    for (const action of ["play", "pause", "play", "restart", "pause"]) {
      const { n } = is.transport;
      expect(press(action)).toEqual({ n: n + 1, action, at: null });
      expect(Object.keys(is.transport)).toEqual(["n", "action", "at"]);
      pass(3);
      expect(now({ step: n, revealed: n > 3 })).toBeNull();
    }
  });

  it("can be joined by a guest who comes while one runs, or after it has stopped", () => {
    now({ shared: false });
    press("play");
    pass(0.4);
    clips.sounds(null, 60, 0); // (the host's player needed a moment)
    pass(3);
    expect(now({ shared: true })).toEqual({ n: 1, action: "play", at: null, pos: 0, t: time - 3000 });
    expect(now()).toBeNull();
    now({ shared: false });
    press("pause");
    expect(now({ shared: true })).toEqual({ n: 2, action: "pause", at: null, pos: 3, t: time });
  });

  it("… and are found where the host has moved them to with their own bar, or where they are after the answer", () => {
    now({ shared: false, q: { start: 5, end: 35 } });
    press("play");
    clips.sounds(null, 60, 25);
    pass(1);
    expect(now({ shared: true })).toMatchObject({ action: "play", pos: 25, t: time - 1000 });
    now({ shared: false });
    press("pause");
    clips.sounds(null, 60, 4);
    expect(now({ shared: true })).toMatchObject({ action: "pause", pos: 4 });
    // (what was heard backwards goes on by itself, from the start and forwards: nobody has to be told as long as they are few)
    now({ shared: false });
    is.transport = { n: 3, action: "pause", at: null };
    clips.press("restart");
    now({ revealed: true });
    pass(4.4);
    expect(now({ shared: true })).toEqual({ n: 3, action: "play", at: null, pos: 0, t: time - 4400 });
  });

  it("begin with their hint as soon as everybody has it, and not much later if somebody never does", () => {
    const begin = vi.fn(() => press("restart", 1));
    now({ q: {}, cards: ["A word"], everybody: true });
    const opens = () => {
      press("pause", 1);
      clips.opens(1, begin);
      now({ cards: ["A word", sound(1, 9)], everybody: false });
    };
    opens();
    expect(is.transport).toMatchObject({ action: "pause", at: 1, pos: 0 });
    pass(0.4);
    clips.there(1); // (that's the host's own player, and now a guest is missing)
    pass(0.5);
    expect(begin).not.toHaveBeenCalled();
    now({ everybody: true });
    expect(is.transport).toEqual({ n: 2, action: "restart", at: 1, pos: 0, t: time + LEAD });
    opens();
    now({ everybody: true }); // (and now it's the host's)
    pass(2.9);
    expect(begin).toHaveBeenCalledTimes(1);
    pass(0.1);
    expect(is.transport).toMatchObject({ n: 4, action: "restart", at: 1 });
    pass(60);
    expect(begin).toHaveBeenCalledTimes(2);
  });

  it("… unless somebody has the buzzer by then, or the question is over", () => {
    const begin = vi.fn();
    for (const stop of [() => press("pause"), () => now({ revealed: true }), () => now({ key: "0-1" })]) {
      now({ key: "0-0", revealed: false, q: {}, cards: [sound(1, 9)] });
      clips.there(); // (the round's own clip has nobody to wait for: that one is there with its question)
      press("pause", 0);
      clips.opens(0, begin);
      stop();
      clips.there(0);
      now({ everybody: true });
      pass(10);
    }
    expect(begin).not.toHaveBeenCalled();
  });

  it("end where their part does, and begin again from there", () => {
    now({ q: ladder });
    press("play");
    pass(10);
    expect(press("pause").pos).toBe(1);
    expect(press("play").pos).toBe(0);
    pass(10);
    now({ step: 1 }); // the next step: a longer part, from the start
    press("restart");
    pass(LEAD / 1000 + 3);
    expect(press("pause").pos).toBe(3);
    expect(press("play").pos).toBe(3);
  });

  it("go on to the end once the answer is out, and only when the host says so", () => {
    now({ q: ladder, step: 1 });
    press("play");
    pass(20);
    // (whoever loads the page now would find a longer part, and shouldn't be the only one who hears it)
    expect(now({ revealed: true })).toEqual({ n: 1, action: "pause", at: null, pos: 4, t: time });
    pass(1);
    expect(press("play")).toMatchObject({ pos: 4, t: time + LEAD });
    pass(5);
    expect(now()).toBeNull();
    pass(20);
    expect(press("pause").pos).toBe(16);
  });

  it("run on when the answer comes while they play", () => {
    now({ q: ladder, step: 1 });
    const { t } = press("play");
    pass(LEAD / 1000 + 3);
    expect(now({ revealed: true })).toBeNull();
    expect(press("play")).toEqual({ n: 2, action: "play", at: null, pos: 0, t });
    pass(7);
    expect(heard(16)).toBe(10);
  });

  it("have an end of their own as hints, clues and tiles, and stop each other", () => {
    now({ q: {}, cards: ["A word", sound(1, 3)] });
    expect(press("restart", 1)).toMatchObject({ at: 1, pos: 0 });
    pass(LEAD / 1000 + 1.5);
    now({ cards: ["A word", sound(1, 3), sound(null, null)] });
    expect(press("restart", 2)).toMatchObject({ at: 2, pos: 0 });
    pass(LEAD / 1000 + 40);
    // (at the buzzer nobody says which one is to stop)
    expect(press("pause")).toMatchObject({ at: 2, pos: 40 });
    expect(press("play", 1)).toMatchObject({ at: 1, pos: 1.5 });
    pass(10);
    expect(press("pause", 1).pos).toBe(2);
    expect(press("play", 2).pos).toBe(40);
  });

  it("begin again when they are over, also if only the players know how long they are", () => {
    now({ q: { start: 5, end: null } });
    press("play");
    pass(70);
    const again = press("play");
    expect(placeAt(again, again.t + 1000, 55)).toBe(1); // for a player whose song is over
    expect(placeAt(again, again.t + 1000, 90)).toBe(71); // … and for one whose song still runs
    clips.sounds(null, 55);
    pass(100);
    expect(press("pause").pos).toBe(55);
    expect(press("play").pos).toBe(0);
  });

  it("are forgotten with their question", () => {
    press("play");
    pass(3);
    expect(now({ key: "0-1", transport: idle })).toBeNull();
    expect(press("play").pos).toBe(0);
  });
});
