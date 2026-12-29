import { describe, expect, it } from "vitest";
import { normalizeGame, normalizeQuiz } from "../model.js";
import {
  MOST_EXTRA,
  MOST_QUIZZES,
  asStarted,
  castOf,
  chatsIn,
  hostSits,
  normalizeStudio,
  ownChat,
  paysByShare,
  rowsOf,
  showQuiz,
  withCast,
  withRound,
  withoutRound,
} from "./studio.js";
import { openSurvey, toRound } from "./survey.js";

const guest = (id, more = {}) => ({
  id,
  name: id.toUpperCase(),
  channel: id,
  color: "#10b981",
  emoji: "cow",
  role: "guest",
  standing: "in",
  invited: true,
  ...more,
});
const cast = (settings, guests = []) =>
  castOf(normalizeStudio({ channel: "mira", name: "Mira", ...settings }), guests, {
    chatName: (name) => `${name}'s chat`,
    look: (i) => ({ color: `#00000${i}`, emoji: "robot" }),
  });
const names = (rows) => rows.map((row) => row.name);

describe("the studio", () => {
  it("starts with something sensible, whatever is in the storage", () => {
    const fresh = normalizeStudio(null);
    expect(fresh).toMatchObject({ way: "chat", seconds: 30, auto: true, names: "asked", cameras: "none", open: false });
    expect(normalizeStudio(fresh)).toEqual(fresh);
    for (const rubbish of [
      "x",
      5,
      [],
      { rights: 1, delays: [], scenes: null, seconds: "30", words: {} },
      { twitch: { on: "start", texts: { start: 5, nonsense: "x" } } },
      { twitch: { on: ["everything"], texts: "x" } },
      { played: { a: "yesterday", b: "2026-02-30", c: 20261222, d: null } },
      { played: "2026-12-22" },
      { skip: { a: [], b: "r1", c: [5, null, ""] }, ended: 5 },
      { skip: ["r1"] },
      { renew: "never" },
      { renew: { guest: 0, helper: 1 } },
    ])
      expect(normalizeStudio(rubbish)).toEqual(fresh);
    const own = {
      ...fresh,
      way: "guests",
      channel: "mira_plays",
      name: "Mira",
      color: "#10b981",
      emoji: "cow",
      hostPlays: true,
      myChat: false,
      guestChats: "team",
      rights: ["1//0/url"],
      seconds: 0,
      auto: false,
      scenes: { on: true, game: "Quiz", cover: "Pause" },
      delays: { mira_plays: 4.5 },
      open: true,
      renew: { guest: false, helper: true },
      played: { st1: "2026-12-22", q7f: "2026-12-29" },
      ended: "g1",
      skip: { st1: ["r1", "r4"] },
      twitch: { on: ["start", "pin"], texts: { start: "Come and play!" } },
    };
    expect(normalizeStudio(JSON.parse(JSON.stringify(own)))).toEqual(own);
    expect(normalizeStudio({ channel: "https://twitch.tv/x", delays: { "a b": 1, tom: -1, eva: 9 } })).toMatchObject({
      channel: "",
      delays: { eva: 9 },
    });
  });

  it("remembers something about the latest quizzes, and not about every one there has ever been", () => {
    const about = (what) => Array.from({ length: MOST_QUIZZES + 2 }, (_, i) => [`q${i}`, what]);
    const latest = (entries) => Object.fromEntries(entries.slice(2));
    const [played, skip] = [about("2026-12-22"), about(["r1"])];
    const kept = normalizeStudio({ played: Object.fromEntries(played), skip: Object.fromEntries(skip) });
    expect([kept.played, kept.skip]).toEqual([latest(played), latest(skip)]);
  });

  it("keeps the rounds that a chat's answers have become, the latest ones, and nothing else", () => {
    const survey = openSurvey();
    ["Apfel", "apfel!", "Birne", "eine Kirsche"].forEach((text, i) =>
      survey.take({ user: `u${i}`, name: `Name${i}`, text, words: text, key: `k${i}`, bot: false }, i),
    );
    const how = { title: "Was hat mein Chat gesagt?", question: "Nenne eine Frucht", value: (n) => `${n}×` };
    const round = toRound(survey, how);
    const kept = (extra) => normalizeStudio(JSON.parse(JSON.stringify({ extra }))).extra;
    expect(kept([round])).toEqual([round]);
    expect(kept([{ ...round, madeUp: true, more: "x" }])).toEqual([{ ...round, madeUp: true }]); // (of a rehearsal)
    expect(JSON.stringify(kept([round]))).not.toMatch(/Name|"u\d"/); // (what was said, not by whom)

    const [entry] = round.questions[0].entries;
    const choice = { type: "choice", questions: [{ q: "?", options: ["a", "b"], correct: 0 }] };
    const nothing = { ...round, questions: [{ ...round.questions[0], entries: [entry] }] }; // (what is there to guess?)
    expect(kept([null, "x", 5, {}, choice, nothing, { ...round, questions: [] }, round])).toEqual([round]);
    for (const rubbish of [null, "x", 5, {}, { 0: round, length: 1 }]) expect(kept(rubbish)).toEqual([]);

    const many = Array.from({ length: MOST_EXTRA + 2 }, (_, i) => ({ ...round, id: `r${i}` }));
    expect(kept(many).map(({ id }) => id)).toEqual(many.slice(2).map(({ id }) => id));
  });

  it("takes one more round into a running game, and out again as long as it hasn't begun", () => {
    const rounds = ["a", "b"].map((id) => ({ id, type: "choice" }));
    const game = (ri, way = "guests") => ({ ri, quiz: { id: "q", rounds }, show: { way }, players: [] });
    const extra = { id: "x", type: "toplist" };
    const ids = ({ quiz }) => quiz.rounds.map(({ id }) => id).join("");
    const longer = withRound(game(1), extra);
    expect(ids(longer)).toBe("abx");
    expect(ids(withoutRound(longer, "x"))).toBe("ab");
    expect(ids(withoutRound({ ...longer, ri: 2 }, "x"))).toBe("abx");
    for (const same of [withRound(game(1, "chat"), extra), withRound(game(1), null), withoutRound(game(1), "x")])
      expect(ids(same)).toBe("ab");
  });

  it("knows who sits at the table", () => {
    expect(names(cast({ way: "chat" }))).toEqual(["Mira", "Mira's chat"]);
    expect(names(cast({ way: "host" }))).toEqual(["Mira's chat"]);
    expect(names(cast({ way: "guests" }, [guest("tom"), guest("eva")]))).toEqual([
      "Mira's chat",
      "TOM",
      "TOM's chat",
      "EVA",
      "EVA's chat",
    ]);
    expect(names(cast({ way: "guests", hostPlays: true, guestChats: "off" }, [guest("tom")]))).toEqual([
      "Mira",
      "Mira's chat",
      "TOM",
    ]);
    expect(names(cast({ way: "guests", myChat: false }, [guest("tom", { channel: null })]))).toEqual(["TOM"]);
    // those who still knock, helpers, and guests of another evening don't
    expect(cast({ way: "guests", myChat: false }, [guest("a", { standing: "waiting" })])).toEqual([]);
    expect(cast({ way: "guests", myChat: false }, [guest("a", { role: "helper" })])).toEqual([]);
    expect(names(cast({ way: "chat" }, [guest("tom")]))).toEqual(["Mira", "Mira's chat"]);
    expect([hostSits({ way: "host", hostPlays: true }), ownChat({ way: "chat", myChat: false, channel: "" })]).toEqual([
      false,
      false,
    ]);
  });

  it("settles who plays when a game starts, and the game remembers it", () => {
    const table = { way: "guests", channel: "mira", hostPlays: true, myChat: false, guestChats: "team" };
    const settings = normalizeStudio({ ...table, name: "Mira", pay: "share", rights: ["a"] });
    expect(asStarted(settings)).toEqual(table);
    expect(asStarted({ ...settings, way: "host" })).toMatchObject({ way: "host", hostPlays: false });
    const show = { id: "s", ...asStarted(settings) };
    const quiz = { id: "q", title: "x", rounds: [] };
    const game = normalizeGame({ id: "g", quiz, players: [{ name: "Mira" }], show });
    const later = normalizeStudio({ name: "Mara", channel: "mara", guestChats: "off" });
    expect(names(castOf({ ...later, ...game.show }, [guest("tom")]))).toEqual(["Mara", "TOM"]);
    expect(castOf({ ...later, ...game.show }, [guest("tom")])[1]).toMatchObject({ id: "tom", chat: "tom" });
  });

  it("pays several chats for every right answer, and a single one for what most of it says", () => {
    const pays = (pay) => [1, 2].map((chats) => paysByShare({ pay }, chats));
    expect(["auto", "full", "share"].map(pays)).toEqual([
      [false, true],
      [false, false],
      [true, true],
    ]);
  });

  it("puts a streamer and their chat into one row if they play as a team", () => {
    const rows = cast({ way: "guests", hostPlays: true, guestChats: "team" }, [guest("tom")]);
    expect(rows).toEqual([
      {
        id: "host",
        name: "Mira",
        color: "#000000",
        emoji: "robot",
        deviceIds: ["host", "chat:mira"],
        chat: "mira",
      },
      { id: "tom", name: "TOM", color: "#10b981", emoji: "cow", deviceIds: ["tom", "chat:tom"], chat: "tom" },
    ]);
    // a host who only asks has nobody to be a team with
    expect(names(cast({ way: "guests", guestChats: "team" }, [guest("tom")]))).toEqual(["Mira's chat", "TOM"]);
    expect(chatsIn(rows)).toEqual([
      { id: "chat:mira", login: "mira", name: "Mira", color: "#000000" },
      { id: "chat:tom", login: "tom", name: "TOM", color: "#10b981" },
    ]);
  });

  it("gives a chat the colour of its streamer, and reads no channel for two of them", () => {
    const [, chat] = cast({ way: "chat", color: "#f43f5e" });
    expect(chat).toEqual({
      id: "chat:mira",
      name: "Mira's chat",
      color: "#f43f5e",
      emoji: "chat",
      deviceIds: ["chat:mira"],
      chat: "mira",
    });
    const twins = [
      guest("tom", { channel: "mira" }),
      guest("eva", { channel: "eva" }),
      guest("ina", { channel: "eva" }),
    ];
    expect(names(cast({ way: "guests" }, twins))).toEqual(["Mira's chat", "TOM", "EVA", "EVA's chat", "INA"]);
    // the host's viewers are the host's, also when they only watch
    expect(names(cast({ way: "guests", myChat: false }, twins))).toEqual(["TOM", "EVA", "EVA's chat", "INA"]);
  });

  it("reads the chat of nobody whom the host hasn't let in in person, and seats nobody who has left", () => {
    const some = [guest("tom", { invited: false }), guest("eva"), guest("ina", { standing: "away", left: true })];
    expect(names(cast({ way: "guests", myChat: false }, some))).toEqual(["TOM", "EVA", "EVA's chat"]);
  });

  it("has ten places: people first, and then as many chats as there is room for", () => {
    const seven = "abcdefg".split("").map((id) => guest(id));
    expect(names(cast({ way: "guests" }, seven)).join(" ")).toBe("Mira's chat A A's chat B B's chat C D E F G");
    expect(cast({ way: "guests" }, [...seven, ..."hijklm".split("").map((id) => guest(id))])).toHaveLength(10);
  });

  it("lets somebody in while the show is running, and nobody out", () => {
    const quiz = {
      id: "q",
      title: "",
      rounds: [{ id: "r", type: "classic", title: "", questions: [{ q: "?", a: "!" }] }],
    };
    const seated = (rows) => rows.map((row) => ({ ...row, score: 40 }));
    const game = normalizeGame({ id: "g", quiz, players: seated(cast({ way: "guests" }, [guest("tom")])) });
    expect(withCast(game, cast({ way: "guests" }, [guest("tom")]))).toBe(game);
    const later = withCast(game, cast({ way: "guests" }, [guest("eva")]));
    expect(later.players.map((p) => [p.name, p.score])).toEqual([
      ["Mira's chat", 40],
      ["TOM", 40],
      ["TOM's chat", 40],
      ["EVA", 0],
      ["EVA's chat", 0],
    ]);
    expect(later.roundStartScores).toMatchObject({ eva: 0, "chat:eva": 0 });
    // a guest's chat comes along later
    const alone = normalizeGame({
      id: "g",
      quiz,
      players: seated(cast({ way: "guests", guestChats: "team", myChat: false }, [guest("tom", { channel: null })])),
    });
    const joined = withCast(alone, cast({ way: "guests", guestChats: "team", myChat: false }, [guest("tom")]));
    expect(joined.players).toMatchObject([{ id: "tom", score: 40, chat: "tom", deviceIds: ["tom", "chat:tom"] }]);
    // somebody comes back with another device: it is the same place, with the same points
    const phone = guest("toms_phone", { row: "tom", channel: "tom" });
    expect(cast({ way: "guests", myChat: false }, [phone])[0]).toMatchObject({ id: "tom", deviceIds: ["toms_phone"] });
    const back = withCast(game, cast({ way: "guests" }, [phone]));
    expect(back.players.map((p) => [p.id, p.score, p.deviceIds.join()])).toEqual([
      ["chat:mira", 40, "chat:mira"],
      ["tom", 40, "toms_phone"],
      ["chat:tom", 40, "chat:tom"],
    ]);
    // a chat that has a place of its own already keeps it
    const team = withCast(game, cast({ way: "guests", guestChats: "team" }, [guest("tom")]));
    expect(team).toBe(game);
  });

  describe("while it is running", () => {
    const quiz = { id: "q", title: "", rounds: [{ id: "r", type: "classic", questions: [{ q: "?", a: "!" }] }] };
    const start = (rows, more) => {
      const players = rows.map((row, i) => ({ ...row, score: i * 10 }));
      return normalizeGame({ id: "g", quiz, players, show: { id: "s", way: "guests", off: [] }, ...more });
    };
    const table = (settings, guests) => cast({ way: "guests", ...settings }, guests);
    const five = "abcde".split("").map((id) => guest(id));

    it("makes room for a person, and a chat only watches from then on", () => {
      const game = start(table({ hostPlays: true }, five.slice(0, 4)));
      expect(game.players).toHaveLength(10);
      const full = withCast(game, table({ hostPlays: true }, five));
      expect(full.players).toHaveLength(10);
      expect(names(full.players)).toContain("E");
      expect(names(full.players)).not.toContain("A's chat"); // (it had the fewest points …)
      expect(names(full.players)).toContain("Mira's chat"); // (… but for the host's)
      expect(withCast(full, table({ hostPlays: true }, five))).toBe(full); // (and it doesn't come back)
      const people = start(
        table(
          { myChat: false, guestChats: "off" },
          "abcdefghij".split("").map((id) => guest(id)),
        ),
      );
      expect(
        withCast(people, table({ myChat: false }, [...five, guest("z")])).players.map(({ id }) => id),
      ).not.toContain("z");
    });

    it("takes over a better name, for the person and for their chat", () => {
      const game = start(table({}, [guest("tom", { name: "Tmo" })]));
      const better = withCast(game, table({}, [guest("tom", { name: "Tom" })]));
      expect(names(better.players)).toEqual(["Mira's chat", "Tom", "Tom's chat"]);
      expect(better.players.map((p) => p.score)).toEqual([0, 10, 20]);
    });

    it("gives a chat a row of its own that doesn't play in a team any more", () => {
      const tom = [guest("tom")];
      const game = start(table({ guestChats: "team" }, tom));
      const own = withCast(game, table({ guestChats: "own" }, tom));
      expect(own.players.map(({ id, chat, deviceIds }) => [id, chat, deviceIds.join()])).toEqual([
        ["chat:mira", "mira", "chat:mira"],
        ["tom", undefined, "tom"],
        ["chat:tom", "tom", "chat:tom"],
      ]);
      const none = withCast(game, table({ guestChats: "team" }, [guest("tom", { channel: null })]));
      expect(none.players[1]).toMatchObject({ id: "tom", deviceIds: ["tom"] });
      expect(chatsIn(none.players).map(({ login }) => login)).toEqual(["mira"]);
    });

    it("knows which rows go with somebody who is sent away", () => {
      const others = table({}, [guest("eva")]);
      expect(rowsOf(others, guest("tom", { row: "t1" }), "mira")).toEqual(["t1", "chat:tom"]);
      expect(rowsOf(others, guest("tom", { row: "t1", channel: null }), "mira")).toEqual(["t1"]);
      // (the host's chat stays, whoever has named it, and one that somebody else has as well)
      expect(rowsOf(others, guest("tom", { row: "t1", channel: "mira" }), "mira")).toEqual(["t1"]);
      expect(rowsOf(others, guest("tom", { row: "t1", channel: "eva" }), "mira")).toEqual(["t1"]);
    });
  });

  it("leaves out what could cost a channel, and gives everybody time", () => {
    const quiz = normalizeQuiz({
      title: "Night",
      rounds: [
        { type: "choice", title: "A", questions: [{ q: "?", options: ["a", "b"], correct: 0 }] },
        { type: "number", title: "B", timer: 12, questions: [{ q: "?", answer: 4 }] },
        { type: "classic", title: "C", questions: [{ q: "?", a: "!" }] },
        { type: "video", title: "D", questions: [{ q: "?", url: "https://youtu.be/dQw4w9WgXcQ", a: "!" }] },
        { type: "toplist", title: "E", questions: [{ q: "?", entries: [{ name: "a" }, { name: "b" }] }] },
      ],
    });
    const played = (settings) =>
      showQuiz(quiz, normalizeStudio(settings)).rounds.map((round) => [round.title, round.timer ?? null]);
    expect(played({})).toEqual([
      ["A", 30],
      ["B", 12],
      ["C", null],
    ]);
    expect(played({ seconds: 0, rights: ["3//0/url"] })).toEqual([
      ["A", null],
      ["B", 12],
      ["C", null],
      ["D", null],
    ]);
    // a round for the table, where nobody else sits there
    expect(played({ way: "guests" }).map(([title]) => title)).toEqual(["A", "B", "C", "E"]);
  });
});
