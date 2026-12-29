import { useState } from "react";
import { describe, expect, it } from "vitest";
import { emitCue } from "../../lib/cues.js";
import { askedOf, isUnderWay } from "../../lib/stream/panel.js";
import { using } from "../noPage.js";
import { useAbout } from "./useAbout.js";

const QUIZ = { rounds: [{ type: "choice" }, { type: "whoknows" }] };
const GAME = { id: "g", stage: "start", revealed: false, ri: 0, qi: 0, quiz: QUIZ };

/** The host's page during a show. `change` = the game goes on, `chats` = what the conductor says. */
async function page({ game = GAME, takeOff = false } = {}) {
  let chats = { key: null, live: null };
  const listeners = new Set();
  const show = { get: () => chats, subscribe: (fn) => (listeners.add(fn), () => listeners.delete(fn)) };
  let setNow;
  const it = await using(() => {
    const [now, set] = useState({ game, room: { buzz: null } });
    setNow = set;
    return useAbout({ show, takeOff, ...now });
  });
  return {
    it,
    change: (news) => it.act(() => setNow((was) => ({ ...was, game: { ...was.game, ...news } }))),
    buzz: (buzz) => it.act(() => setNow((was) => ({ ...was, room: { buzz } }))),
    chats: (now) =>
      it.act(() => {
        chats = now;
        listeners.forEach((fn) => fn());
      }),
  };
}

const asked = (key) => ({ key, live: { ask: { phase: "choice" } } });

describe("what the host's panel knows about the game", () => {
  it("goes with the question, and never with the one before it", async () => {
    const { it, change, chats, buzz } = await page({ game: { ...GAME, stage: "intro" } });
    expect(it.now).toMatchObject({ stage: "intro", type: "choice" });
    await change({ stage: "question" });
    await chats(asked("g/0-0"));
    expect(askedOf(it.now)).toMatchObject({ stage: "question", phase: "choice", out: false, taken: false });
    await buzz({ deviceId: "kim" });
    expect(it.now.taken).toBe(true);
    await buzz(null);
    await change({ revealed: true });
    expect(askedOf(it.now)).toMatchObject({ phase: "choice", out: true });
    await change({ revealed: false, qi: 1 });
    expect(it.now).toMatchObject({ qKey: "0-1", show: null });
    await change({ stage: "intro", ri: 1, qi: 0 });
    expect(it.now).toMatchObject({ stage: "intro", type: "whoknows", show: null });
    await it.leave();
  });

  it("knows that a round is only gone through once more", async () => {
    const { it, change } = await page({ game: { ...GAME, stage: "question" } });
    expect(it.now.review).toBe(false);
    await change({ reviewing: true });
    expect(it.now.review).toBe(true);
    await it.leave();
  });

  it("knows who is in the air, whoever has pressed the button", async () => {
    const start = await page();
    expect(isUnderWay(askedOf(start.it.now))).toBe(false);
    await start.it.act(() => emitCue("launch"));
    expect(start.it.now.stage).toBe("flight");
    expect(isUnderWay(askedOf(start.it.now))).toBe(true);
    await start.change({ stage: "intro" });
    expect(start.it.now.stage).toBe("intro");
    await start.change({ stage: "start" }); // (another game: nobody has taken off yet)
    expect(start.it.now.stage).toBe("start");
    await start.it.leave();
    const atOnce = await page({ takeOff: true });
    expect(atOnce.it.now.stage).toBe("flight");
    await atOnce.it.leave();
  });
});
