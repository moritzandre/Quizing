import { describe, it, expect } from "vitest";
import { knowledgeOf, openRehearsal } from "./rehearsal.js";
import { readVote } from "./votes.js";
import { cellMiddle } from "./mapGrid.js";
import { clockAt, dice } from "./paperClock.js";
import { haversineKm } from "../model.js";

function rehearse(viewers = 60, more = {}) {
  const clock = clockAt(0);
  const messages = [];
  const channels = [];
  const chat = openRehearsal(
    ["anna", "ben"],
    { message: (m) => messages.push(m), channel: (login, c) => channels.push([login, c.state]) },
    { viewers, random: dice(7), every: clock.every, ...more },
  );
  return {
    chat,
    messages,
    channels,
    pass: clock.pass,
    votes: (asked) => messages.map((m) => readVote(m, asked)).filter((v) => v != null),
  };
}

describe("a chat that doesn't exist", () => {
  it("is there after a moment, says hello, and chats", () => {
    const { channels, messages, pass } = rehearse();
    pass(1);
    expect(channels).toEqual([
      ["anna", "on"],
      ["ben", "on"],
    ]);
    pass(60);
    expect(new Set(messages.map((m) => m.user)).size).toBeGreaterThan(60);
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

  it("is as far behind as its channel", () => {
    const { chat, messages, pass } = rehearse(60, { delayOf: (login) => (login === "ben" ? 30 : 2) });
    const asked = { phase: "slider" };
    chat.ask(asked, { answer: 50 });
    pass(14);
    const from = (login) => messages.filter((m) => m.home === `room-${login}` && readVote(m, asked) != null).length;
    expect(from("anna")).toBeGreaterThan(25);
    expect(from("ben")).toBe(0);
  });

  it("takes the other answers of a round for right, if it doesn't know better", () => {
    const category = (...answers) => ({ questions: answers.map((answer) => ({ answer })) });
    const round = { type: "jeopardy", categories: [category("Au", "Fe"), category("Mars")] };
    const [gold] = round.categories[0].questions;
    expect(knowledgeOf(round, gold)).toMatchObject({ answers: ["Au"], wrong: ["Fe", "Mars"] });
  });

  it("keeps quiet rather than be wrong, but everybody has an opinion", () => {
    const answers = ["Salami", "Ham"];
    const many = (truth) => {
      const { chat, messages, pass } = rehearse(200);
      chat.ask({ phase: "text" }, truth);
      pass(25);
      return messages.filter(({ text }) => /salami|ham|olives/i.test(text)).length;
    };
    expect(many({ answers })).toBeGreaterThan(1.2 * many({ answers, wrong: ["Olives"] }));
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
      // (the rest are trolls, and chatting that looks like an answer where words are asked)
      expect(all.filter(near).length / all.length).toBeGreaterThan(0.75);
    }
  });

  it("has people in it who don't want to help, and moments when everybody shouts", () => {
    const { chat, messages, votes, pass } = rehearse(400);
    const asked = { phase: "number" };
    for (let i = 0; i < 12; i++) {
      chat.ask(asked, { answer: 1500 });
      pass(20);
    }
    const all = votes(asked);
    const silly = all.filter((v) => v === 69 || /^9{3,}$/.test(String(v))).length / all.length;
    expect(silly).toBeGreaterThan(0.04);
    expect(silly).toBeLessThan(0.2);
    // the loudest word is a shout, not somebody's small talk
    const often = {};
    for (const { text } of messages) if (/[^\d]/.test(text)) often[text] = (often[text] ?? 0) + 1;
    expect(Math.max(...Object.values(often))).toBeGreaterThan(80);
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
