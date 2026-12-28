import { describe, it, expect } from "vitest";
import { openRehearsal } from "./rehearsal.js";
import { readVote } from "./votes.js";
import { cellMiddle } from "./mapGrid.js";
import { haversineKm } from "../model.js";

/** Always the same chance. */
const dice = (seed) => () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};
/** A clock that is turned by hand. */
function rehearse(viewers = 60) {
  let tick;
  let running = true;
  const messages = [];
  const channels = [];
  const chat = openRehearsal(
    ["anna", "ben"],
    { message: (m) => messages.push(m), channel: (login, c) => channels.push([login, c.state]) },
    { viewers, random: dice(7), every: (ms, act) => ((tick = () => act(ms)), () => (running = false)) },
  );
  const pass = (secs) => {
    for (let i = 0; i < secs * 4 && running; i++) tick();
  };
  return {
    chat,
    messages,
    channels,
    pass,
    votes: (asked) => messages.map((m) => readVote(m, asked)).filter((v) => v != null),
  };
}

describe("a chat that doesn't exist", () => {
  it("is there after a moment, and chats", () => {
    const { channels, messages, pass } = rehearse();
    pass(1);
    expect(channels).toEqual([
      ["anna", "on"],
      ["ben", "on"],
    ]);
    pass(60);
    expect(messages.length).toBeGreaterThan(5);
    expect(new Set(messages.map((m) => m.key)).size).toBe(messages.length);
  });

  it("votes some seconds late, mostly for the right option", () => {
    const { chat, votes, pass } = rehearse();
    const asked = { phase: "choice", options: ["Berlin", "Munich", "Cologne", "Bremen"] };
    chat.ask(asked, { correct: 2 });
    pass(2);
    expect(votes(asked).length).toBeLessThan(5);
    pass(25);
    const all = votes(asked);
    expect(all.length).toBeGreaterThan(50);
    const right = all.filter((v) => v === 2).length / all.length;
    expect(right).toBeGreaterThan(0.45);
    expect(right).toBeLessThan(0.95);
  });

  it("guesses numbers, places and words so that they can be read", () => {
    for (const [asked, truth, near] of [
      [{ phase: "number" }, { answer: 1984 }, (v) => Math.abs(v - 1984) < 90],
      [{ phase: "slider" }, { answer: 97 }, (v) => v >= 0 && v <= 100],
      [
        { phase: "map" },
        { lat: 48.2, lng: 16.4 },
        (v) => haversineKm(48.2, 16.4, ...Object.values(cellMiddle(v))) < 6000,
      ],
      [
        { phase: "text", answers: ["Vienna"] },
        { answers: ["Vienna"], wrong: ["Graz", "Linz"] },
        (v) => /vienna|graz|linz/i.test(v),
      ],
    ]) {
      const { chat, votes, pass } = rehearse();
      chat.ask(asked, truth);
      pass(25);
      const all = votes(asked);
      expect(all.length).toBeGreaterThan(40);
      // (the rest is chatting, which may look like an answer where words are asked)
      expect(all.filter(near).length / all.length).toBeGreaterThan(0.85);
    }
  });

  it("stops when the show is over", () => {
    const { chat, messages, pass } = rehearse();
    chat.ask({ phase: "choice", options: ["a", "b"] }, { correct: 0 });
    pass(8);
    chat.close();
    const before = messages.length;
    pass(60);
    expect(messages).toHaveLength(before);
  });
});
