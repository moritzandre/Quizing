import { describe, expect, it } from "vitest";
import { showHost, showLive, showNames, showSigns, showState, surveyCover } from "./payload.js";

const travel = (check, message) => check(JSON.parse(JSON.stringify(message)));

const STATE = {
  title: "Quiz Friday",
  lang: "de",
  dark: true,
  rehearsal: true,
  cover: { card: "break", until: 1_798_000_000_000 },
  sound: "picture",
  upright: true,
  cameras: "all",
  names: "asked",
  regulars: true,
  share: true,
  scenes: { game: "Quiz", cover: "Quiz break" },
  greets: [{ channel: "mira_plays", name: "Tom" }],
  cast: [
    {
      id: "host",
      name: "Mira",
      channel: "mira_plays",
      color: "#6366f1",
      emoji: "robot",
      host: true,
      asks: true,
      chat: false,
      together: false,
      off: false,
      cam: null,
      camOn: false,
      gap: false,
      missing: false,
    },
    {
      id: "chat:mira_plays",
      name: "Miras Chat",
      channel: "mira_plays",
      color: "#6366f1",
      emoji: "chat",
      host: true,
      asks: false,
      chat: true,
      together: false,
      off: true,
      cam: null,
      camOn: false,
      gap: false,
      missing: false,
    },
    {
      id: "k3v0",
      name: "Tom",
      channel: "tom",
      color: "#f43f5e",
      emoji: "cow",
      host: false,
      asks: false,
      chat: false,
      together: true,
      off: false,
      cam: "a8_Xk2",
      camOn: true,
      gap: true,
      missing: true,
    },
  ],
};

const LIVE = {
  ask: { phase: "choice", type: "choice", signs: ["1", "2", "3", "4"], unit: "km" },
  clock: { secs: 20, left: 12.5, run: true },
  chats: [
    {
      id: "chat:mira_plays",
      login: "mira_plays",
      name: "Miras Chat",
      color: "#6366f1",
      voters: 143,
      sits: false,
      gone: false,
      value: 2,
      share: 0.57,
      counts: [10, 20, 82, 31],
      right: true,
    },
    {
      id: "chat:tom",
      login: "tom",
      name: "Toms Chat",
      color: null,
      voters: 12,
      sits: true,
      gone: true,
      value: null,
      share: null,
      counts: null,
      right: null,
    },
  ],
  voters: 155,
  late: 7,
  struck: true,
  moment: { n: 3, kind: "overtakes", chat: "chat:mira_plays" },
};

const NAMES = {
  qKey: "2-0",
  first: [{ name: "Kaffeefuchs", chat: "chat:mira_plays" }],
  top: [{ place: 1, name: "Kaffeefuchs", chat: "chat:mira_plays", points: 120 }],
};

const HOST = {
  answer: "Eiffelturm",
  plays: true,
  away: true,
  link: "on",
  rehearsal: false,
  qKey: "2-0",
  struck: true,
  late: 7,
  chats: [
    {
      id: "chat:mira_plays",
      login: "mira_plays",
      name: "Miras Chat",
      color: "#6366f1",
      state: "on",
      emotesOnly: false,
      subsOnly: true,
      followers: 10,
      slow: 3,
      unique: true,
      delay: 6.5,
      byHand: true,
      measured: 41,
      here: 210,
      voters: 143,
      sits: false,
      left: 9000,
      top: [{ said: "Eiffelturm", votes: 90, right: true, struck: false }],
      raid: { name: "Tom", many: 214, counts: "right", greeting: "now", whose: "Eva" },
    },
  ],
  guests: [
    {
      id: "k3v0",
      row: "p2x9",
      name: "Tom",
      channel: "tom",
      color: "#f43f5e",
      emoji: "cow",
      role: "guest",
      standing: "in",
      invited: true,
      seated: true,
      brings: true,
      left: true,
      word: "KIWI 42",
      sound: true,
      ready: true,
      lag: 0.08,
    },
  ],
  cover: { card: "break", until: null, auto: true },
  picture: { there: true, onAir: true, inObs: 2, loud: 1, lacks: "rights", seen: 1_798_000_000_000 },
};

describe("what a show says in its room", () => {
  it("arrives as it was sent, every field of it", () => {
    expect(travel(showState, STATE)).toEqual(STATE);
    const survey = { card: "survey", until: 1798000000000, question: "Which game?", seconds: 60, people: 12 };
    expect(travel(showState, { ...STATE, cover: { ...survey, top: ["rude"] } }).cover).toEqual(survey);
    expect(travel(showLive, LIVE)).toEqual(LIVE);
    expect(travel(showNames, NAMES)).toEqual(NAMES);
    expect(travel(showHost, HOST)).toEqual(HOST);
    expect(travel(showSigns, ["A", "B"])).toEqual(["A", "B"]);
  });

  it("says when a survey ends, and not every second how long that is", () => {
    const asked = { question: "Which game?", seconds: 60, left: 60, people: 0 };
    const first = surveyCover(null, asked, 5000);
    expect(first).toEqual({ card: "survey", question: "Which game?", seconds: 60, people: 0, until: 65_000 });
    expect(surveyCover(first, { ...asked, left: 41, people: 7 }, 24_900)).toEqual({ ...first, people: 7 });
    expect(surveyCover(first, { ...asked, left: 0 }, 30_000).until).toBe(30_000); // (that was enough)
    expect(surveyCover(first, { ...asked, left: 0 }, 66_000).until).toBe(65_000);
    expect(surveyCover(first, { ...asked, question: "Which film?" }, 90_000).until).toBe(150_000);
    expect(surveyCover(first, { question: null }, 70_000)).toBeNull();
  });

  it("carries nothing else along", () => {
    const secret = { answer: "Paris", key: "s3cret", user: "12345" };
    const { cast, ...state } = STATE;
    expect(showState({ ...state, ...secret, cast: cast.map((p) => ({ ...p, ...secret })) })).toEqual(STATE);
    const chats = LIVE.chats.map((c) => ({ ...c, ...secret, top: [{ said: "Paris" }] }));
    expect(showLive({ ...LIVE, ...secret, chats })).toEqual(LIVE);
    expect(showNames({ ...NAMES, ...secret, top: [{ ...NAMES.top[0], ...secret }] })).toEqual(NAMES);
    const raided = HOST.chats.map((c) => ({ ...c, raid: { ...c.raid, ...secret, login: "tom_live" } }));
    expect(showHost({ ...HOST, chats: raided })).toEqual(HOST);
  });

  it("is harmless, whatever somebody sends instead", () => {
    for (const check of [showState, showLive, showNames, showHost]) {
      for (const rubbish of [null, undefined, "show", 7, [], [{}]]) expect(check(rubbish)).toBeNull();
      const wild = Object.fromEntries(
        Object.keys(check({})).map((field, i) => [field, [{ a: 1 }, -1e308, "x".repeat(1e5), [[]]][i % 4]]),
      );
      expect(JSON.stringify(check(wild)).length).toBeLessThan(1000);
    }
    const [player] = showState({
      cast: [
        {
          id: 7,
          name: "\u202E\u200Bevil\u0000",
          color: "red;}",
          emoji: "<svg>",
          cam: "https://evil.example/?a",
        },
      ],
    }).cast;
    expect(player).toMatchObject({ id: "", name: "evil", color: null, emoji: null, cam: null });
    for (const check of [showState, showHost])
      expect(check({ cover: { card: "https://", auto: true } }).cover).toBeNull();
    // (who has put it up is only news for those who can take it away)
    const byItself = { card: "break", until: null, auto: true };
    expect(showState({ cover: byItself }).cover).toEqual({ card: "break", until: null });
    expect(showHost({ cover: { ...byItself, auto: "x" } }).cover).toEqual({ card: "break", until: null });
    expect(showLive({ clock: { secs: "x" }, moment: { n: "x" }, chats: Array(99).fill({}) })).toMatchObject({
      ask: null,
      clock: null,
      moment: null,
      chats: { length: 10 },
    });
  });
});
