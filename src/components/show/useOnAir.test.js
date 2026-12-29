import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { using } from "../noPage.js";
import { useOnAir } from "./useOnAir.js";

/* What the host's page makes of a question that is still on its way to somebody. The conductor of the chats only writes
   down what it is told here, and the room says what a referee would (that one has its own test, buzzer.test.js). */
vi.mock("../../lib/stream/moments.js", () => ({ momentAfter: () => null }));

const KIM = { id: "kim", name: "Kim", role: "guest", standing: "in" };
const ROOM = {
  ...{ fair: false, covered: false, racing: false, seen: null, guests: [], has: {}, buzz: null, out: [], cover: null },
};
const PLAYERS = [
  { id: "host", deviceIds: ["host"] },
  { id: "kim", deviceIds: ["kim"] },
  { id: "chat:lou", chat: "lou", deviceIds: ["chat:lou"] },
];

/** An evening at some moment. `change` goes on from there, `frames` = what was drawn, one after the other. */
async function evening({ type = "classic", room, ...start }) {
  const told = [];
  const says = {
    ask: (key) => told.push(`ask ${key}`),
    buzzer: (key, { by, out }) => told.push(`buzzer ${key}: ${by ?? "free"}${out.length ? `, not ${out}` : ""}`),
    drop: (key) => told.push(`drop ${key}`),
  };
  const snapshot = { settings: {}, rehearsal: false, ready: {}, key: null, live: null };
  const show = { worth() {}, over() {}, left: () => 0, get: () => snapshot, subscribe: () => () => {}, ...says };
  const act = vi.fn();
  const frames = [];
  let setNow;
  const page = await using(() => {
    const [now, set] = useState({ qi: 0, room: { ...ROOM, status: "connected", ...room }, ...start });
    setNow = set;
    const { stage, qi } = now;
    const game = { id: "g", ri: 0, qi, stage, revealed: false, players: PLAYERS, show: { off: [] } };
    const onAir = useOnAir({
      ...{ show, room: { ...now.room, act }, game, round: { type }, q: { q: "?", answer: "!" }, qKey: `0-${qi}` },
      ...{ options: null, open: stage === "question", reviewing: false, timer: 0, value: 10, steps: 1, lang: "en" },
    });
    if (stage === "question") frames.push(`0-${qi} ${onAir.unseen ? "covered" : "there"}`);
    return onAir;
  });
  const change = ({ room: more, ...patch }) =>
    page.act(() => setNow((was) => ({ ...was, ...patch, room: { ...was.room, ...more } })));
  return { page, change, told, act, frames };
}

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => vi.useRealTimers());

describe("with people at home", () => {
  const home = { fair: true, guests: [KIM] };

  it("a question is put to the chats when everybody sees it, and a host who plays along never sees it before", async () => {
    const { page, change, told, frames } = await evening({ stage: "intro", room: home });
    await change({ stage: "question" }); // (a moment later the referee knows of it)
    await change({ room: { covered: true } });
    expect(page.now).toMatchObject({ unseen: true, dark: true, held: true, common: "way", missing: ["Kim"] });
    await change({ room: { has: { kim: 0 } } });
    expect(page.now).toMatchObject({ common: "way", missing: [], atHome: [KIM] });
    expect(new Set(frames)).toEqual(new Set(["0-0 covered"]));
    expect(told).toEqual([]);
    await change({ room: { covered: false, seen: "0-0" } });
    expect(page.now).toMatchObject({ unseen: false, dark: false, held: false, common: "seen", missing: [] });
    expect(told).toEqual(["ask g/0-0", "buzzer g/0-0: free"]);
    // (a click or a key that comes now was meant for something else)
    expect(page.now.justOpened()).toBe(true);
    await page.act(() => vi.advanceTimersByTimeAsync(400));
    expect(page.now.justOpened()).toBe(false);

    frames.length = 0;
    await change({ qi: 1 });
    await change({ room: { covered: true, seen: null } });
    expect(new Set(frames)).toEqual(new Set(["0-1 covered"]));
    expect(told.slice(2)).toEqual(["drop g/0-0"]);
    await page.leave();
  });

  it("after a wrong answer only the buzzer is dark, and whoever waits for it hears when it is free again", async () => {
    const { page, change, told, act } = await evening({ stage: "intro", room: home });
    await change({ stage: "question", room: { covered: true } });
    await change({ room: { covered: false, seen: "0-0" } });
    await change({ room: { racing: true } });
    expect(page.now).toMatchObject({ held: true, dark: false });
    await change({ room: { racing: false, buzz: { deviceId: "kim" } } });
    told.length = 0;
    await change({ room: { buzz: null, out: ["kim"], covered: true } });
    expect(page.now).toMatchObject({ unseen: false, dark: true, held: true, common: "seen" });
    expect(told).toEqual([]);

    // (a host who can't wait has to wait longer)
    await page.act(() => expect(page.now.buzzer.press()).toBe(false));
    await change({ room: { covered: false } });
    expect(told).toEqual(["buzzer g/0-0: free, not kim"]);
    expect(page.now.buzzer).toMatchObject({ dark: true, early: true });
    await page.act(() => vi.advanceTimersByTimeAsync(1000));
    await page.act(() => expect(page.now.buzzer.press()).toBe(true));
    expect(act).toHaveBeenCalledTimes(1);

    // It opens once more, or somebody has pressed who is gone by now, and nothing else is new: a chat that wasn't let
    // through hears of it all the same.
    for (const [before, after] of [
      [{ covered: true }, { covered: false }],
      [{ racing: true }, { racing: false }],
    ]) {
      told.length = 0;
      await change({ room: before });
      expect(told).toEqual([]);
      await change({ room: after });
      expect(told).toEqual(["buzzer g/0-0: free, not kim"]);
    }
    await page.leave();
  });

  it("what was to be seen before this page was loaded again stays in sight", async () => {
    const { page, change, told, frames } = await evening({ stage: "question", room: { guests: [] } });
    expect(page.now.again).toBe(true);
    await change({ room: { ...home, covered: true, seen: "0-0" } });
    await change({ room: { covered: false } });
    expect(new Set(frames)).toEqual(new Set(["0-0 there"]));
    expect(page.now.common).toBe(null); // (nobody has waited for anything)
    expect(told.filter((what) => what.startsWith("ask"))).toEqual(["ask g/0-0"]);
    await page.leave();
  });

  it("a round that is a conversation at the table is never covered", async () => {
    const { page, change, frames } = await evening({ type: "toplist", stage: "intro", room: home });
    await change({ stage: "question" });
    expect(page.now).toMatchObject({ unseen: false, dark: false, held: false, common: null });
    expect(frames.at(-1)).toBe("0-0 there");
    await page.leave();
  });
});

it("without anybody at home a question is there at once, and every press counts", async () => {
  const waits = { ...KIM, standing: "waiting" };
  const others = [waits, { ...KIM, standing: "away" }, { ...KIM, role: "helper" }, { ...KIM, id: "ben" }];
  const { page, change, told, act, frames } = await evening({ stage: "intro", room: { guests: others } });
  await change({ stage: "question" });
  expect(page.now).toMatchObject({ unseen: false, dark: false, held: false, common: null, missing: [], atHome: [] });
  expect(page.now.justOpened()).toBe(false);
  expect(new Set(frames)).toEqual(new Set(["0-0 there"]));
  expect(told).toEqual(["ask g/0-0", "buzzer g/0-0: free"]);
  await page.act(() => page.now.buzzer.press());
  await page.act(() => page.now.buzzer.press());
  expect(act.mock.calls).toEqual([[{ type: "buzz" }], [{ type: "buzz" }]]);
  await page.leave();
});
