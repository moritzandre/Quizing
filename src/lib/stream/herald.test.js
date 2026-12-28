import { describe, it, expect } from "vitest";
import {
  EXTRAS,
  MESSAGES,
  compose,
  createHerald,
  factsOf,
  isOn,
  marked,
  normalizeExtras,
  permissionsFor,
  playsAlong,
  troubleWith,
  usualText,
} from "./herald.js";
import { TROUBLES } from "./account.js";
import { STRINGS, translate } from "../../i18n/strings.js";
import "../../i18n/show/account.js";

const players = [
  { name: "Anna", score: 40 },
  { name: "Ben", score: 40 },
  { name: "Cara", score: 10 },
];
const facts = { quiz: "Friday Night", round: 2, rounds: 6, title: "Music", players };
const usual = (lang, key, who = players) => translate(lang, usualText(key, who));

describe("what can be switched on", () => {
  it("is off until somebody switches it on, and rubbish switches nothing on", () => {
    for (const raw of [
      undefined,
      null,
      7,
      "start",
      {},
      { on: "start", texts: [] },
      { on: [{}, "sudo"], texts: { ads: "x" } },
    ])
      expect(normalizeExtras(raw)).toEqual({ on: [], texts: {} });
    expect(
      normalizeExtras({ on: ["clip", "start"], texts: { start: "Hello", round: " ", clip: "x".repeat(300) } }),
    ).toEqual({
      on: ["start", "clip"],
      texts: { start: "Hello", clip: "x".repeat(100) },
    });
  });

  it("asks only for what is needed now", () => {
    const needed = (...on) => permissionsFor({ on, texts: {} });
    expect(needed()).toEqual([]);
    expect(needed("round", "end", "clip")).toEqual(["user:write:chat", "clips:edit"]);
    // nothing to pin, nothing to make louder
    expect(needed("pin", "loud", "ads")).toEqual(["channel:read:ads"]);
    expect(isOn({ on: ["pin"] }, "pin")).toBe(false);
    expect(needed("start", "pin")).toEqual(["user:write:chat", "moderator:manage:chat_messages"]);
  });

  it("can all be explained: what it does, what Twitch would have to allow, and what is wrong with it", () => {
    for (const [key, { needs, words = [] }] of Object.entries(EXTRAS)) {
      const texts = [
        `account.${key}`,
        ...needs.map((scope) => `account.may.${scope}`),
        ...words.map((word) => `account.word.${word}`),
        ...(words.length ? [`account.text.${key}`] : []),
        ...TROUBLES.map((reason) => troubleWith(key, reason)),
      ];
      for (const lang of ["en", "de"]) for (const text of texts) expect(STRINGS[lang]).toHaveProperty([text]);
    }
    expect(troubleWith("predict", "unavailable")).toBe("account.not.predict");
    expect(troubleWith("round", "unavailable")).toBe("account.trouble.unavailable");
  });
});

describe("the words", () => {
  it("say what happens, in both languages, and always who is writing", () => {
    const all = (lang) => MESSAGES.map((kind) => compose(kind, usual(lang, kind), facts, lang));
    expect(all("en")).toEqual([
      expect.stringMatching(/^\[Quiz-Bot\] .*“Friday Night”.*!out/),
      "[Quiz-Bot] Round 2 of 6: Music",
      "[Quiz-Bot] In the lead after round 2 of 6: Anna and Ben with 40 points",
      expect.stringMatching(/^\[Quiz-Bot\] That was “Friday Night”\. .*: Anna and Ben with 40 points/),
    ]);
    expect(all("de")).toEqual([
      expect.stringMatching(/^\[Quiz-Bot\] .*„Friday Night“.*!raus/),
      "[Quiz-Bot] Runde 2 von 6: Music",
      "[Quiz-Bot] In Führung nach Runde 2 von 6: Anna und Ben mit 40 Punkten",
      expect.stringMatching(/^\[Quiz-Bot\] Das war „Friday Night“\. .*: Anna und Ben mit 40 Punkten/),
    ]);
    for (const lang of ["en", "de"]) {
      expect(compose("predict", usual(lang, "predict"), facts, lang)).toMatch(/^\[Quiz-Bot\] W.* Quiz\?$/i);
      expect(compose("clip", usual(lang, "clip"), facts, lang)).toMatch(/^\w[^[]*Friday Night/); // (the host makes that)
    }
  });

  it("don't tell a chat that it leads when nobody plays against it", () => {
    const chat = { name: "Chat", chat: "nova_plays", score: 60 };
    const said = (lang, kind, who) => compose(kind, usual(lang, kind, who), { ...facts, players: who }, lang);
    expect(said("en", "result", [chat])).toBe("[Quiz-Bot] After round 2 of 6 you have 60 points");
    expect(said("en", "end", [chat])).toMatch(/That was “Friday Night”, and you've scored 60 points\./);
    expect(said("de", "result", [chat])).toBe("[Quiz-Bot] Nach Runde 2 von 6 habt ihr 60 Punkte");
    expect(said("de", "end", [chat])).toMatch(/Das war „Friday Night“, und ihr habt 60 Punkte geholt\./);
    expect(said("en", "result", [{ ...chat, score: 0 }])).toBe(null); // nothing to be proud of
    expect(said("en", "result", [chat, players[2]])).toMatch(/: Chat with 60 points$/);
    expect(said("en", "result", [players[0]])).toMatch(/: Anna with 40 points$/); // (that is no chat)
    expect(usualText("start", [chat])).toBe("account.text.start");
    expect([playsAlong([players[0], chat], "nova_plays"), playsAlong([chat], "ben_live")]).toEqual([true, false]);
  });

  it("only use what belongs there: {words} that don't are left out, a sentence with a gap isn't said", () => {
    expect(compose("start", "{quiz} {leader}{answer} now", facts)).toBe("[Quiz-Bot] Friday Night now");
    expect(compose("start", "Playing {quiz}", { ...facts, quiz: "" })).toBe(null);
    const draw = { ...facts, players: players.slice(0, 2) };
    expect(compose("end", "{winner} has won", draw)).toBe(null);
    expect(compose("end", "That was it", draw)).toBe("[Quiz-Bot] That was it");
    // a player who calls himself {quiz}, in two lines
    expect(compose("end", "{winner}", { players: [{ name: "{quiz}\n\u202Eevil", score: 1 }] })).toBe(
      "[Quiz-Bot] {quiz} evil",
    );
  });

  it("come out of the game, and out of a quiz that nobody plays yet", () => {
    const quiz = { title: "Friday Night", rounds: [{ title: "Music" }, { title: "", type: "map" }] };
    const label = (type) => `the ${type} round`;
    expect(factsOf({ id: "g1", quiz, ri: 1, players }, label)).toEqual({
      show: "g1",
      quiz: "Friday Night",
      round: 2,
      rounds: 2,
      title: "the map round",
      players,
    });
    expect(factsOf({ quiz, players }, label)).toMatchObject({ round: 1, title: "Music" });
  });

  it("fit into one line and into what Twitch takes", () => {
    expect(marked("  a\n b ")).toBe("[Quiz-Bot] a b");
    expect(marked("[Quiz-Bot] a")).toBe("[Quiz-Bot] a");
    for (const nothing of ["", "  ", null, "[Quiz-Bot] "]) expect(marked(nothing)).toBe("");
    for (const long of ["x".repeat(900), "😀".repeat(400), `x${"😀".repeat(400)}`]) {
      expect(marked(long).length).toBeLessThanOrEqual(500);
      expect(marked(long)).toMatch(/[x😀]…$/u);
    }
    for (const [key, most] of [
      ["predict", 45],
      ["clip", 100],
    ])
      expect(compose(key, "x".repeat(200), facts)).toHaveLength(most);
  });
});

describe("the herald", () => {
  let clock, herald;
  const start = () => {
    clock = 1_000_000;
    herald = createHerald({ now: () => clock });
  };
  /** What is posted within so many seconds, and when. */
  const hear = (seconds) => {
    const heard = [];
    for (let i = 0; i < seconds; i++, clock += 1000) {
      const said = herald.due();
      if (said) heard.push([i, said.kind]);
    }
    return heard;
  };
  const tell = (kind, more, how = { behind: 8 }) => herald.tell(kind, "It is {round}", { ...facts, ...more }, how);

  it("is never quicker than the picture of those who watch", () => {
    start();
    herald.tell("start", "Hello", facts, { behind: 8 });
    expect(hear(30)).toEqual([[0, "start"]]);
    tell("round");
    expect(hear(30)).toEqual([[8, "round"]]);
  });

  it("leaves twenty seconds between two messages, and keeps their order", () => {
    start();
    tell("start");
    tell("round");
    // the round is over before the chat has heard that it has begun, and the next one is there
    for (const [kind, round] of [
      ["result", 2],
      ["round", 3],
    ]) {
      clock += 1000;
      tell(kind, { round });
    }
    expect(hear(80)).toEqual([
      [0, "start"],
      [20, "result"],
      [40, "round"],
    ]);
  });

  it("says who leads before the next round, also when the host cuts the standings short", () => {
    start();
    tell("round");
    clock += 2000; // (a round that takes no time at all)
    tell("result", {}, { behind: 18 }); // they are to be seen when the minigame is over
    clock += 3000;
    tell("round", { round: 3 }, { behind: 8 }); // but the host doesn't wait for that
    expect(hear(60)).toEqual([
      [8, "result"],
      [28, "round"],
    ]);
  });

  it("says each thing once, whoever goes back and forth", () => {
    start();
    expect(tell("round")).toBe(true);
    expect(tell("round")).toBe(false);
    expect(hear(60)).toHaveLength(1);
    expect(tell("round")).toBe(false);
    expect(tell("round", { round: 3 })).toBe(true);
    expect(tell("round", { show: "the next one" })).toBe(true);
  });

  it("doesn't bring up what is old news", () => {
    start();
    // somebody clicks through the rounds
    for (const round of [2, 3, 4]) tell("round", { round });
    clock += 8000;
    expect(herald.due().text).toBe("[Quiz-Bot] It is 4");
    // the page wasn't there for a while
    tell("result", { round: 4 });
    clock += 60_000;
    expect(hear(30)).toEqual([]);
    // when it is over, it is over
    tell("round", { round: 5 });
    herald.tell("end", "Bye", facts, { behind: 8 });
    expect(hear(60)).toEqual([[8, "end"]]);
  });

  it("goes on after a reload where it has stopped, whatever it is given", () => {
    start();
    let kept;
    const memory = { read: () => kept, write: (value) => (kept = value) };
    const again = () => (herald = createHerald({ now: () => clock, memory }));
    again();
    tell("round", {}, { behind: 0 });
    tell("result");
    expect(hear(3)).toEqual([[0, "round"]]);
    again();
    expect(tell("round", {}, { behind: 0 })).toBe(false);
    expect(tell("result", {}, { behind: 0 })).toBe(true); // (it hadn't been said yet)
    expect(hear(30)).toEqual([[17, "result"]]);
    for (const rubbish of [null, 7, "round", { said: "|round|2", last: "soon" }]) {
      kept = rubbish;
      again();
      expect(tell("round")).toBe(true);
      expect(hear(30)).toHaveLength(1);
    }
  });

  it("has nothing to add when the show is ended before its time", () => {
    start();
    tell("result");
    expect(herald.busy()).toBe(true);
    herald.hush();
    expect(herald.busy()).toBe(false);
    expect(hear(30)).toEqual([]);
  });

  it("has nothing to say about questions, nor twice who has won", () => {
    start();
    expect(tell("question")).toBe(false);
    expect(tell("result", { round: 6 })).toBe(false);
    expect(hear(60)).toEqual([]);
  });
});
