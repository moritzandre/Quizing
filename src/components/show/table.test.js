import { describe, expect, it } from "vitest";
import { translate } from "../../i18n/strings.js";
import { ROUND_TYPES, makeQuestion, normalizeQuiz } from "../../lib/model.js";
import { normalizeStudio } from "../../lib/stream/studio.js";
import { ALL_SPRITES } from "../ui.jsx";
import { answerLine, hostOf, tableOf } from "./table.js";
import { tableDone } from "./useAutopilot.js";

const t = (key, vars) => translate("en", key, vars);
const page = { t, lang: "en", edition: "classic" };
const guest = (id, more) => {
  return { id, row: id, role: "guest", standing: "in", invited: true, name: id, channel: null, ...more };
};
const settings = (more) => normalizeStudio({ channel: "mira", name: "Mira", ...more });

describe("the table of a show", () => {
  it("has the host and the chat, when one plays against the other", () => {
    const [host, chat] = tableOf(settings({ way: "chat", hostPlays: true }), [], page);
    expect(host).toMatchObject({ id: "host", name: "Mira", deviceIds: ["host"] });
    expect(chat).toMatchObject({ id: "chat:mira", chat: "mira", name: "Chat" });
    expect(host.color && host.emoji && chat.color && chat.emoji).toBeTruthy();
  });

  it("says whose chat it is as soon as there are several", () => {
    const guests = [guest("tom", { channel: "tomtom" }), guest("eva")];
    const names = tableOf(settings({ way: "guests", guestChats: "own" }), guests, page).map(({ name }) => name);
    expect(names).toContain("Mira's chat");
    expect(names).toContain("tom's chat");
    expect(names).toEqual(expect.arrayContaining(["tom", "eva"]));
    expect(names).not.toContain("eva's chat"); // (she has no channel)
  });

  it("has a name and a face for everybody, whatever they send", () => {
    const odd = [guest("tom", { emoji: "constructor" }), guest("eva", { emoji: "nosuch" })];
    const rows = tableOf(settings({ way: "guests", hostPlays: true, name: "", channel: "" }), odd, page);
    expect(rows).toHaveLength(3);
    for (const { name, emoji } of rows) expect([!!name, ALL_SPRITES.includes(emoji)]).toEqual([true, true]);
  });

  it("shows a host who only asks as well", () => {
    expect(hostOf(settings({}), page)).toMatchObject({ id: "host", name: "Mira" });
    expect(hostOf(settings({ name: "" }), page).name).toBe("mira");
    expect(hostOf(settings({ name: "", channel: "" }), page).name).toBeTruthy();
  });
});

describe("what would be right, for those who help", () => {
  const line = (type, q, qi = 0) => {
    const [round] = normalizeQuiz({ title: "", rounds: [{ type, questions: [q] }] }).rounds;
    return answerLine(round, round.questions[0], qi, page);
  };

  it("is what the viewers would have to type", () => {
    const choice = { q: "?", options: ["ant", "bee"], correct: 1 };
    expect(line("choice", choice)).toMatch(/^\S+ · bee$/);
    expect(line("truefalse", { q: "?", correct: 0 })).toMatch(/^\S+ · True$/);
    expect(line("number", { q: "?", answer: 12000, unit: "km" })).toBe("12,000 km");
    expect(line("typeit", { q: "?", answer: "Elsa", accept: ["Queen Elsa"] })).toBe("Elsa");
    expect(line("classic", { q: "?", a: "Elsa" })).toBe("Elsa");
    expect(line("spectrum", { q: "?", left: "cold", right: "hot", target: 70 })).toContain("70");
  });

  it("is a text for every kind of round, and nothing where there is no right answer", () => {
    for (const type of ROUND_TYPES.filter((one) => one !== "jeopardy"))
      expect(typeof answerLine({ type }, makeQuestion(type), 0, page), type).toBe("string");
    expect(line("crowdsays", { q: "?", options: ["a", "b"] })).toBe("");
  });
});

describe("whether the table is done", () => {
  const table = { people: 3, answered: 1, timeUp: false, chatsDone: false };

  it("waits for everybody, or for the clock", () => {
    expect(tableDone(table)).toBe(false);
    expect(tableDone({ ...table, answered: 3 })).toBe(true);
    expect(tableDone({ ...table, timeUp: true })).toBe(true);
    // the chats are asked last: what they still need is waited for elsewhere
    expect(tableDone({ ...table, chatsDone: true })).toBe(false);
  });

  it("goes by the chats if there is nobody else", () => {
    const alone = { ...table, people: 0, answered: 0 };
    expect(tableDone(alone)).toBe(false);
    expect(tableDone({ ...alone, chatsDone: true })).toBe(true);
  });
});
