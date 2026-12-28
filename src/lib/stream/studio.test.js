import { describe, expect, it } from "vitest";
import { normalizeGame, normalizeQuiz } from "../model.js";
import { castOf, chatsIn, hostSits, normalizeStudio, ownChat, showQuiz, withCast } from "./studio.js";

const guest = (id, more = {}) => ({
  id,
  name: id.toUpperCase(),
  channel: id,
  color: "#10b981",
  emoji: "cow",
  role: "guest",
  standing: "in",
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
    for (const rubbish of ["x", 5, [], { rights: 1, delays: [], scenes: null, seconds: "30", words: {} }])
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
    };
    expect(normalizeStudio(JSON.parse(JSON.stringify(own)))).toEqual(own);
    expect(normalizeStudio({ channel: "https://twitch.tv/x", delays: { "a b": 1, tom: -1, eva: 9 } })).toMatchObject({
      channel: "",
      delays: { eva: 9 },
    });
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
