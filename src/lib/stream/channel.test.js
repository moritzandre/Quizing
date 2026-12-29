import { describe, expect, it } from "vitest";
import { behindOf, chatNews, chatRules, readChannel, timeSpan } from "./channel.js";

const login = (raw) => readChannel(raw).login;
const problem = (raw) => readChannel(raw).problem;

describe("the name of a channel", () => {
  it("is found in whatever has been pasted", () => {
    for (const raw of [
      "maraspielt",
      "  MaraSpielt ",
      "@MaraSpielt",
      "#maraspielt",
      "twitch.tv/maraspielt",
      "www.twitch.tv/MaraSpielt/",
      "https://www.twitch.tv/maraspielt?sr=a",
      "https://m.twitch.tv/maraspielt/about",
      "https://www.twitch.tv/popout/maraspielt/chat?popout=",
      "https://www.twitch.tv/moderator/maraspielt",
      "https://dashboard.twitch.tv/u/maraspielt/stream-manager",
      "https://player.twitch.tv/?channel=maraspielt&parent=example.org",
      "\u200bmaraspielt\u2060",
    ])
      expect(readChannel(raw), raw).toEqual({ login: "maraspielt", problem: null });
  });

  it("isn't made up when there is none", () => {
    expect(readChannel("")).toEqual({ login: "", problem: null });
    expect(readChannel(null)).toEqual({ login: "", problem: null });
    expect(login("@")).toBe("");
    // another website, one that only sounds like Twitch, or a place there that belongs to nobody
    for (const raw of [
      "https://youtube.com/@mara",
      "twitch.tv.example.org/mara",
      "https://www.twitch.tv/",
      "twitch.tv/videos/12",
    ])
      expect(problem(raw), raw).toBe("address");
    // the name on a profile may have all of this, the one in the address can't
    for (const raw of ["Mara Spielt", "mära", "мара", "mara!", "m".repeat(26)]) expect(problem(raw), raw).toBe("signs");
  });
});

describe("how a chat is doing", () => {
  const now = (state, link = "on", rehearsal = false) => ({
    link,
    rehearsal,
    channels: state ? { mara: { state } } : {},
  });
  const news = (...args) => chatNews("mara", now(...args)).key;

  it("is said in one word", () => {
    expect(chatNews("", now())).toEqual({ key: "none", mood: "idle" });
    expect(chatNews("mara", now("on"))).toEqual({ key: "on", mood: "good" });
    expect([news("joining"), news(null), news("on", "connecting"), news(null, "off")]).toEqual(
      Array(4).fill("joining"),
    );
    expect([news("missing"), news("suspended")]).toEqual(["missing", "suspended"]);
    // without a connection nobody knows whether the chat is still there …
    expect([news("on", "lost"), news("joining", "refused")]).toEqual(["lost", "refused"]);
    // … but a channel that doesn't exist won't exist later either
    expect(news("missing", "lost")).toBe("missing");
    expect(news("missing", "lost", true)).toBe("rehearsal");
  });

  it("is no riddle when nobody reads it", () => {
    const part = (more, ...args) => chatNews("mara", now(...args), more);
    expect(part({ plays: false })).toEqual({ key: "off", mood: "idle" });
    expect(part({ rests: true }, null, "lost")).toEqual({ key: "rests", mood: "idle" });
    // (it is read as soon as it plays)
    expect(part({ later: true }, null)).toEqual({ key: "later", mood: "idle" });
    expect(part({ later: true, rests: true }, null).key).toBe("rests");
    expect(chatNews("", now(), { later: true }).key).toBe("none");
    // (nobody is made up for it either, and whoever doesn't play can't sit out)
    expect(part({ plays: false, rests: true }, null, "on", true).key).toBe("off");
    expect(chatNews("", now(), { plays: false }).key).toBe("none");
  });

  it("names what keeps viewers from playing, and how to end it", () => {
    expect(chatRules()).toEqual([]);
    expect(chatRules({ emotesOnly: false, subsOnly: false, followers: -1, slow: 0, unique: false })).toEqual([]);
    const all = chatRules({ emotesOnly: true, subsOnly: true, followers: 10, slow: 30, unique: true });
    expect(all.map(({ key }) => key)).toEqual(["emotes", "subs", "followers", "verySlow", "unique"]);
    expect(all.filter(({ stops }) => stops)).toHaveLength(2);
    expect(all.every(({ command }) => /^\/[a-z]+off$/.test(command))).toBe(true);
    expect(chatRules({ followers: 0 })[0]).toMatchObject({ key: "anyFollower", command: "/followersoff" });
    // a few seconds between two messages are in nobody's way
    expect(chatRules({ slow: 5 })).toEqual([]);
    expect(chatRules({ slow: 10 })[0]).toMatchObject({ key: "slow", n: 10 });
  });

  it("tells a time the way people do", () => {
    expect([10, 60, 90, 1440, 10080].map((n) => Object.values(timeSpan(n)).join(" "))).toEqual([
      "minute 10",
      "hour 1",
      "minute 90",
      "day 1",
      "day 7",
    ]);
  });

  it("only claims to know how far it is behind when enough people have said so", () => {
    const at = (measured, delays = {}) =>
      behindOf("mara", { settings: { delays }, channels: { mara: { delay: 8.4, measured } } });
    expect(at(0)).toEqual({ how: "unknown", seconds: null });
    expect(at(2)).toEqual({ how: "few", seconds: null, many: 2 });
    expect(at(3)).toEqual({ how: "measured", seconds: 8 });
    expect(at(3, { mara: 0 })).toEqual({ how: "hand", seconds: 0 });
    for (const nobody of ["ben", "constructor", "__proto__"])
      expect(behindOf(nobody, { settings: { delays: {} }, channels: {} })).toEqual({ how: "unknown", seconds: null });
  });
});
