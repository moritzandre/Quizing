import { describe, expect, it } from "vitest";
import { momentAfter } from "./moments.js";

const KEY = "g1/0-0";
const mia = (score) => ({ id: "host", score });
const chat = (score, login = "mia") => ({ id: `chat:${login}`, chat: login, score });
/** So many of Mia's chat have voted, and this share of them was right. */
const said = (voters, right) => ({ [KEY]: { voters: { "chat:mia": voters }, right: { "chat:mia": right } } });
const answered = (before, after, more = {}) => momentAfter({ before, after, revealedKey: KEY, ...more });

describe("moments that deserve the whole picture", () => {
  it("tells when a chat overtakes its streamer", () => {
    expect(answered([mia(20), chat(10)], [mia(20), chat(30)])).toEqual({ kind: "overtakes", chat: "chat:mia" });
    expect(answered([mia(20), chat(10)], [mia(20), chat(20)])).toBeNull();
    expect(answered([mia(20), chat(20)], [mia(20), chat(30)])).toEqual({ kind: "lead", chat: "chat:mia" });
  });

  it("says once that a chat leads, not after every question", () => {
    expect(answered([mia(0), chat(0)], [mia(0), chat(10)])).toEqual({ kind: "lead", chat: "chat:mia" });
    expect(answered([mia(0), chat(10)], [mia(0), chat(20)])).toBeNull();
    const tom = chat(0, "tom");
    expect(answered([chat(0), mia(0), tom], [chat(10), mia(10), tom])).toBeNull(); // (a draw at the top)
    expect(answered([mia(0), chat(0)], [mia(10), chat(0)])).toBeNull(); // (that is a streamer's own business)
  });

  it("names the better one of two chats", () => {
    const before = [mia(20), chat(10), chat(0, "tom")];
    expect(answered(before, [mia(20), chat(25), chat(40, "tom")])).toEqual({ kind: "overtakes", chat: "chat:tom" });
  });

  it("likes it when nearly everybody was wrong, but not when three people were", () => {
    const same = [mia(20), chat(10)];
    expect(answered(same, same, { ready: said(10, 0.1) })).toEqual({ kind: "allWrong", chat: "chat:mia" });
    expect(answered(same, same, { ready: said(3, 0) })).toBeNull();
    expect(answered(same, same, { ready: said(100, 0.11) })).toBeNull();
    // an estimate or an opinion isn't wrong
    expect(answered(same, same, { ready: { [KEY]: { voters: { "chat:mia": 80 }, right: {} } } })).toBeNull();
    // and what a chat does to its streamer is worth more
    const overtaken = [mia(20), chat(30)];
    expect(answered(same, overtaken, { ready: said(50, 0) })).toMatchObject({ kind: "overtakes" });
  });

  it("lets a chat win in the end, if it does", () => {
    const end = (...players) => momentAfter({ before: players, after: players, ended: true });
    expect(end(mia(20), chat(30))).toEqual({ kind: "wins", chat: "chat:mia" });
    expect(end(mia(30), chat(20))).toBeNull();
    expect(end(mia(30), chat(30))).toBeNull(); // (a draw)
  });

  it("takes a streamer whose chat plays in the same row for a person", () => {
    const both = (score) => ({ id: "guest-1", chat: "tom", score });
    expect(answered([both(0), mia(0)], [both(10), mia(0)])).toBeNull();
    expect(answered([both(20), chat(10)], [both(20), chat(30)])).toEqual({ kind: "overtakes", chat: "chat:mia" });
  });
});
