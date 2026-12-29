import { describe, expect, it } from "vitest";
import { translate } from "../../i18n/strings.js";
import "../../i18n/show/stage.js";
import { ROUND_TYPES } from "../../lib/model.js";
import {
  cardsOf,
  chatsPlay,
  contentOf,
  howTo,
  isFilm,
  isInvited,
  newsFor,
  nowOf,
  numbered,
  peoplePlay,
  percentages,
  streamerOf,
  voicesOf,
  votesFor,
} from "./onStage.js";

describe("how a round is played", () => {
  it.each(ROUND_TYPES)("has a sentence for %s in both languages", (roundType) => {
    for (const roundReveal of ["each", "end"])
      for (const chats of [true, false]) {
        const keys = howTo({ roundType, roundReveal }, chats);
        expect(keys.length).toBeLessThanOrEqual(chats ? 2 : 1);
        for (const key of keys)
          for (const lang of ["de", "en"]) {
            const said = translate(lang, key);
            expect(said).not.toBe(key);
            // viewers have neither phones nor buttons
            expect(said).not.toMatch(/phone|handy|\btap|tippt auf|buzzer/i);
          }
      }
  });

  it("only says what a chat does where one plays along", () => {
    expect(howTo({ roundType: "choice", roundReveal: "each" }, true)).toContain("show.stage.chat.choice");
    expect(howTo({ roundType: "choice", roundReveal: "each" }, false)).toEqual(["show.stage.how.choice"]);
    // (the words themselves are quicker to say than "what stands in front of them")
    expect(howTo({ roundType: "truefalse", roundReveal: "each" }, true)).toContain("show.stage.chat.truefalse");
    expect(howTo({ roundType: "higherlower", roundReveal: "end" }, true)).toContain("show.stage.chat.higherlower");
    // an auction is held out loud
    expect(howTo({ roundType: "whoknows", roundReveal: "each" }, true)).toEqual(["show.stage.how.whoknows"]);
  });

  it("knows that nobody races when the answers only come at the end", () => {
    expect(howTo({ roundType: "classic", roundReveal: "end" }, true)).toEqual([
      "show.stage.how.batch",
      "show.stage.chat.text",
    ]);
    expect(howTo({ roundType: "choice", roundReveal: "end" }, true)[0]).toBe("show.stage.how.choice");
  });
});

describe("a clip", () => {
  it("is a film unless there is only something to hear", () => {
    const [film, tube] = ["https://x.test/film.mp4", "https://youtu.be/dQw4w9WgXcQ"];
    expect([{ url: film }, { url: tube }, { url: tube, reverse: true }].map(isFilm)).toEqual([true, true, true]);
    for (const clip of [
      { url: film, audioOnly: true },
      { url: film, reverse: true },
      { url: "https://x.test/song.mp3" },
      { url: "https://open.spotify.com/track/abc123" },
    ])
      expect(isFilm(clip)).toBe(false);
  });
});

describe("who plays", () => {
  const cast = [{ id: "a", chat: null, asks: false }];
  it("knows a chat as soon as there is one", () => {
    expect(chatsPlay({ show: { cast }, live: null })).toBe(false);
    expect(chatsPlay({ show: { cast: [...cast, { id: "b", chat: { login: "mara" } }] }, live: null })).toBe(true);
    // one that shares a row with its streamer
    expect(chatsPlay({ show: { cast: [{ ...cast[0], together: true }] }, live: null })).toBe(true);
    expect(chatsPlay({ show: { cast }, live: { show: { chats: [{ id: "chat:mara" }] } } })).toBe(true);
    expect(chatsPlay({ show: null, live: null })).toBe(false);
  });

  it("knows whether the chat that reads along is one of those that play", () => {
    const host = { id: "host", channel: "mara_plays", host: true, asks: true };
    const chat = { id: "chat:mara_plays", channel: "mara_plays", host: true, chat: true };
    const guests = [
      { id: "tom", channel: "tom_tv", together: true },
      { id: "ole", channel: "ole_live" },
      { id: "eva", channel: null },
    ];
    const invited = (mine, all) => isInvited({ show: { cast: all }, live: null, mine });
    const all = [host, chat, ...guests];
    expect([undefined, "host", null, "tom"].map((mine) => invited(mine, all))).toEqual([true, true, true, true]);
    expect(["ole", "eva", "gone"].map((mine) => invited(mine, all))).toEqual([false, false, false]);
    expect(invited("host", [host, ...guests])).toBe(false); // (the host's chat only watches, …)
    expect(invited("host", [host, { ...chat, off: true }, ...guests])).toBe(false); // (… or sits out for now)
    expect(isInvited({ show: null, live: null })).toBe(false);
  });

  it("knows when only a chat answers", () => {
    expect(peoplePlay({ show: { cast } })).toBe(true);
    expect(peoplePlay({ show: { cast: [{ id: "b", chat: { login: "mara" } }] } })).toBe(false);
    expect(peoplePlay({ show: { cast: [{ id: "a", chat: null, asks: true }] } })).toBe(false);
  });

  it("knows whose chat it is, if its name says so", () => {
    const mara = { id: "a", name: "Mara", channel: "mara_plays", chat: false };
    const show = { cast: [mara, { id: "chat:mara_plays", name: "Maras Chat", channel: "mara_plays", chat: true }] };
    const chat = (name) => ({ id: "chat:mara_plays", name });
    expect(streamerOf({ show }, chat("Maras Chat"))).toBe("Mara");
    expect(streamerOf({ show }, chat("Der Chat"))).toBe(null);
    expect(streamerOf({ show }, mara)).toBe(null);
    expect(streamerOf({ show: null }, chat("Maras Chat"))).toBe(null);
  });
});

describe("what is on right now", () => {
  it("is nothing as long as the news are about another question", () => {
    const present = { qKey: "0-1" };
    expect(nowOf({ present, live: { qKey: "0-0", revealed: true } })).toBe(null);
    expect(nowOf({ present, live: { qKey: "0-1" } })).toEqual({ qKey: "0-1" });
    expect(nowOf({ present, live: null })).toBe(null);
  });

  it("stays as it was until the next question is there", () => {
    const [old, next] = [
      { qKey: "0-0", revealed: true },
      { qKey: "0-1", revealed: false },
    ];
    expect(newsFor(null, { present: { qKey: "0-0" }, live: old })).toBe(old);
    expect(newsFor(old, { present: { qKey: "0-0" }, live: next })).toBe(old); // (it has a large picture)
    expect(newsFor(old, { present: { qKey: "0-1" }, live: next })).toBe(next);
    // the other way round, there is nothing to go by yet
    expect(newsFor(old, { present: { qKey: "0-1" }, live: old })).toBe(old);
    expect(newsFor(null, { present: { qKey: "0-0" }, live: next })).toBe(next);
  });

  const present = { roundType: "hints", q: { hints: ["red", "round", "…"] } };
  const now = { qKey: "0-0", revealed: false, hintsShown: 1, clock: { left: 9 } };

  it("changes with a hint and with the answer, but not with a clock", () => {
    const content = (news) => contentOf(present, { ...now, ...news });
    expect(content({ clock: { left: 8 } })).toBe(content());
    expect(content({ hintsShown: 2 })).not.toBe(content());
    expect(content({ revealed: true })).not.toBe(content());
    expect(contentOf(present, null)).toBe("");
  });

  it("is no hint that is open, but hasn't arrived yet", () => {
    expect(cardsOf(present, { ...now, hintsShown: 2 })).toEqual(["red", "round"]);
    expect(cardsOf(present, { ...now, hintsShown: 3 })).toEqual(["red", "round"]);
    expect(contentOf(present, { ...now, hintsShown: 3 })).toBe(contentOf(present, { ...now, hintsShown: 2 }));
    const all = { roundType: "hints", q: { hints: ["red", "round", "sour"] } };
    expect(contentOf(all, { ...now, hintsShown: 3 })).not.toBe(contentOf(present, { ...now, hintsShown: 3 }));
  });
});

describe("the votes of the chats", () => {
  it("come to a hundred percent, however they are rounded", () => {
    expect(percentages([1, 1, 1])).toEqual([34, 33, 33]);
    expect(percentages([2, 1])).toEqual([67, 33]);
    expect(percentages([0, 5])).toEqual([0, 100]);
    expect(percentages([0, 0])).toBe(null);
  });

  it("are counted together", () => {
    const chats = [{ counts: [30, 10] }, { counts: [0, 60] }, { counts: null }];
    expect(votesFor({ chats }, 2)).toEqual([30, 70]);
    // before the answer is out, nobody may know
    expect(votesFor({ chats: [{ counts: null }] }, 2)).toBe(null);
    expect(votesFor(null, 2)).toBe(null);
  });
});

it("writes numbers at the ends of a scale that has none", () => {
  expect(numbered("kalt", "heiß")).toEqual(["0 · kalt", "heiß · 100"]);
  expect(numbered("0 %", "100 %")).toEqual(["0 %", "100 %"]);
  expect(numbered("", "")).toEqual(["0 ·", "· 100"]);
});

describe("who said what", () => {
  const standings = [
    { id: "a", name: "Mia", color: "#1", emoji: "cat", score: 0 },
    { id: "b", name: "Lou", color: "#2", emoji: "dog", score: 0 },
    { id: "chat:mara", name: "Chat von Mara", color: "#3", emoji: "chat", score: 0 },
  ];
  const mara = { id: "chat:mara", name: "Chat von Mara", color: "#3", value: 1980, share: null };
  const results = [
    { id: "b", said: 1984, pts: 10, off: 0 },
    { id: "chat:mara", said: 1980, pts: 5, off: 4 },
    { id: "a", said: 1950, pts: 0, off: 34 },
  ];
  const now = { revealed: true, standings, reveal: { results }, show: { chats: [mara] } };

  it("puts the best first, chats among them", () => {
    const voices = voicesOf(now);
    expect(voices.map((one) => one.name)).toEqual(["Lou", "Chat von Mara", "Mia"]);
    expect(voices.map((one) => one.place)).toEqual([0, 1, 2]);
    expect(voices[1].chat).toBe(mara);
  });

  it("doesn't forget a chat without a row of its own, nor counts one that said nothing", () => {
    const jonas = { id: "chat:jonas", name: "Chat von Jonas", color: "#4", value: 1990 };
    const silent = { id: "chat:lea", name: "Chat von Lea", color: "#5", value: null };
    const voices = voicesOf({ ...now, show: { chats: [mara, jonas, silent] } });
    expect(voices.at(-1)).toMatchObject({ name: "Chat von Jonas", said: 1990, pts: 0, emoji: "chat" });
    expect(voices).toHaveLength(4);
  });

  it("nor one in which only a few knew it, while another word came more often", () => {
    const few = { id: "chat:jonas", name: "Chat von Jonas", color: "#4", value: null, share: 0.37 };
    const none = { id: "chat:lea", name: "Chat von Lea", color: "#5", value: null, share: 0 };
    const voices = voicesOf({ ...now, show: { chats: [mara, few, none] } });
    expect(voices).toHaveLength(4);
    // (and it isn't taken for a guess: nothing is no number)
    expect(voices.at(-1)).toMatchObject({ name: "Chat von Jonas", said: "", pts: 0, chat: few });
  });

  it("says nothing before the answer is out", () => {
    expect(voicesOf({ ...now, revealed: false })).toEqual([]);
    expect(voicesOf(null)).toEqual([]);
  });
});
