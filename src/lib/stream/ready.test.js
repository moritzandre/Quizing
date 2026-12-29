import { describe, expect, it } from "vitest";
import {
  beforeShow,
  bringsChat,
  chatsToPlay,
  farApart,
  guestNews,
  isUntouched,
  knownAs,
  pictureNews,
  sentenceFor,
} from "./ready.js";
import { normalizeStudio, ownChat } from "./studio.js";

const guest = (id, more) => ({
  id,
  name: id,
  role: "guest",
  standing: "in",
  invited: true,
  left: false,
  sound: true,
  ready: true,
  ...more,
});
const all = (more = {}, given = {}) => {
  const settings = normalizeStudio({ channel: "mara", ...given });
  return beforeShow({
    settings,
    snapshot: { link: "on", rehearsal: false, channels: { mara: { state: "on" } } },
    door: { state: "open" },
    offline: false,
    picture: { there: true },
    guests: [],
    players: [{ id: "host" }],
    part: { plays: ownChat(settings), rests: false },
    rounds: 6,
    ...more,
  });
};
const keys = (list) => list.map(({ key }) => key);

describe("before a show", () => {
  it("has nothing to say when everything is there", () => {
    expect(all()).toEqual({ missing: [], look: [] });
    expect(all({}, { way: "host" })).toEqual({ missing: [], look: [] });
  });

  it("is only kept from starting by what a show can't do without", () => {
    expect(all({}, { channel: "" }).missing).toEqual([{ key: "channel", card: "channel" }]);
    expect(keys(all({}, { channel: "", way: "host" }).missing)).toEqual(["channel"]);
    // with guests it works without a channel of one's own, but not without anybody
    expect(keys(all({}, { channel: "", way: "guests" }).missing)).toEqual([]);
    expect(all({ players: [] }, { way: "guests" }).missing).toEqual([{ key: "nobody", card: "guests" }]);
    expect(keys(all({ rounds: 0 }).missing)).toEqual(["quiz"]);
    expect(keys(all({ door: { state: "elsewhere" } }).missing)).toEqual(["elsewhere"]);
    // no picture, no connection, no chat: that is the streamer's decision
    const alone = all({
      picture: { there: false },
      offline: true,
      snapshot: { link: "lost", rehearsal: false, channels: {} },
    });
    expect(alone.missing).toEqual([]);
    expect(keys(alone.look)).toEqual(["offline", "lost", "picture"]);
  });

  it("names what is worth a look, the most urgent first", () => {
    const guests = [
      guest("Elif", { sound: false }),
      guest("Ben", { standing: "waiting", sound: false }),
      guest("Tim", { standing: "away", sound: false }),
      guest("Nora", { role: "helper", sound: false, ready: false }),
    ];
    const { look } = all({ guests, picture: { there: false } }, { way: "guests" });
    expect(look).toEqual([
      { key: "knocks", card: "guests", name: "Ben" },
      { key: "silent", card: "guests", name: "Elif" },
      { key: "picture", card: "obs" },
    ]);
    // guests of another evening are none of a duel's business
    expect(all({ guests }).look).toEqual([]);
  });

  it("asks whether the chat may play that somebody has brought along who came in by themselves", () => {
    const guests = [guest("Kim", { invited: false, channel: "kim", ready: false }), guest("Tim", { channel: "tim" })];
    expect(all({ guests }, { way: "guests" }).look).toEqual([
      { key: "theirChat", card: "guests", name: "Kim" },
      { key: "notReady", card: "guests", name: "Kim" },
    ]);
  });

  it("warns of a chat in which nobody can answer, but not in a rehearsal or when it doesn't play", () => {
    const channels = { mara: { state: "on", emotesOnly: true, slow: 60 } };
    const now = (rehearsal) => ({ snapshot: { link: "on", rehearsal, channels } });
    expect(keys(all(now(false)).look)).toEqual(["emotes"]);
    expect(keys(all(now(true)).look)).toEqual([]);
    expect(keys(all(now(false), { way: "guests", myChat: false }).look)).toEqual([]);
    const missing = { snapshot: { link: "on", rehearsal: false, channels: { mara: { state: "missing" } } } };
    expect(all(missing).look).toEqual([{ key: "missing", card: "channel" }]);
  });

  it("says so when the chat sits out, and when that leaves nobody to play", () => {
    const part = { plays: true, rests: true };
    const rests = { key: "rests", card: "channel" };
    expect(all({ part })).toEqual({ missing: [], look: [rests] });
    expect(all({ part, players: [] }, { way: "host" }).missing).toEqual([rests]);
    expect(keys(all({ part, players: [] }, { way: "guests" }).missing)).toEqual(["nobody"]);
  });

  it("isn't ready while the chat is still being connected", () => {
    const snapshot = { link: "connecting", rehearsal: false, channels: {} };
    expect(all({ snapshot }).look).toEqual([{ key: "joining", card: "channel" }]);
    expect(all({ snapshot }, { way: "guests", myChat: false }).look).toEqual([]);
  });
});

describe("the picture", () => {
  const key = (picture) => pictureNews({ there: false, onAir: false, seen: null, ...picture }).key;

  it("is there or not, and a look at it in a window is no picture in OBS", () => {
    expect(key()).toBe("none");
    expect(key({ there: true, seen: 1 })).toBe("there");
    expect(key({ there: true, onAir: true, seen: 1 })).toBe("onAir");
    expect(key({ seen: 1 })).toBe("gone");
    expect(key({ there: true, seen: 1, inObs: 0 })).toBe("window");
    expect(key({ there: true, seen: 1, inObs: 2 })).toBe("there");
    const window = { there: true, onAir: false, seen: 1, inObs: 0 };
    expect(keys(all({ picture: window }).look)).toEqual(["picture"]);
  });

  it("may not be able to change the scenes of OBS, which only matters if it is to", () => {
    const picture = { there: true, onAir: false, seen: 1, inObs: 1, lacks: "rights" };
    const scenes = { on: true, game: "Quiz", cover: "Pause" };
    expect(all({ picture }, { scenes }).look).toEqual([{ key: "scenes", card: "more" }]);
    expect(all({ picture: { ...picture, lacks: null } }, { scenes }).look).toEqual([]);
    expect(all({ picture }).look).toEqual([]);
  });
});

describe("somebody who only has a look at the studio", () => {
  const settings = normalizeStudio({});
  const now = {
    settings,
    guests: [],
    picture: { there: false, onAir: false, seen: null },
    handedOut: false,
    game: null,
  };

  it("leaves nothing open behind them, unless somebody could be on their way", () => {
    expect(isUntouched(now)).toBe(true);
    expect(isUntouched({ ...now, settings: { ...settings, way: "host", name: "Mara" } })).toBe(true);
    for (const more of [
      { settings: { ...settings, channel: "mara" } },
      { settings: { ...settings, way: "guests" } },
      { guests: [guest("Mia", { standing: "waiting" })] },
      { picture: { there: false, onAir: false, seen: 5 } },
      { handedOut: true },
      { game: {} },
    ])
      expect(isUntouched({ ...now, ...more })).toBe(false);
  });
});

describe("the guests", () => {
  it("are recognised when they come with another device", () => {
    const mia = guest("old", { name: "Mia", standing: "away" });
    const again = guest("new", { name: " mia", standing: "waiting" });
    expect(knownAs([mia, again], again)).toBe(mia);
    expect(knownAs([{ ...mia, role: "helper" }, again], again)).toBe(null);
    // two who knock with the same name are both unknown
    expect(knownAs([{ ...mia, standing: "waiting" }, again], again)).toBe(null);
  });

  it("may also be the same when they have come in by themselves, but not while the other one is here", () => {
    const mia = guest("old", { name: "Mia", standing: "away", left: true });
    const again = guest("new", { name: "Mia", invited: false });
    expect(knownAs([mia, again], again)).toBe(mia);
    expect(knownAs([{ ...mia, standing: "in", left: false }, again], again)).toBe(null);
    expect(knownAs([mia, again], mia)).toBe(null);
  });

  it("bring a chat along that waits for the host's yes if nobody has let them in", () => {
    const settings = normalizeStudio({ way: "guests", channel: "mara" });
    const brings = (more, others) => bringsChat(guest("Kim", { channel: "kim", ...more }), { ...settings, ...others });
    expect(brings({ invited: false })).toBe(true);
    expect(brings({ invited: true })).toBe(false);
    expect(brings({ invited: false, standing: "waiting" })).toBe(false);
    expect(brings({ invited: false, standing: "away", left: true })).toBe(false);
    expect(brings({ invited: false, channel: null })).toBe(false);
    expect(brings({ invited: false, channel: "mara" })).toBe(false);
    expect(brings({ invited: false }, { guestChats: "off" })).toBe(false);
  });

  it("are ready when they hear us and their buzzer works", () => {
    const key = (more) => guestNews(guest("a", more)).key;
    expect([key(), key({ ready: false }), key({ sound: false }), key({ standing: "away" })]).toEqual([
      "ready",
      "notReady",
      "silent",
      "away",
    ]);
    expect(key({ standing: "waiting" })).toBe("waiting");
    expect(key({ standing: "away", left: true })).toBe("left");
  });

  it("may be more than there are places, and then nothing else matters", () => {
    const eleventh = guest("Leo", { seated: false, sound: false, invited: false, channel: "leo" });
    expect(guestNews(eleventh)).toEqual({ key: "noPlace", mood: "busy" });
    expect(guestNews({ ...eleventh, standing: "waiting" }).key).toBe("waiting");
    expect(all({ guests: [eleventh] }, { way: "guests" }).look).toEqual([
      { key: "noPlace", card: "guests", name: "Leo" },
    ]);
  });
});

describe("the chats", () => {
  const guests = [
    guest("Jonas", { channel: "jonas" }),
    guest("Elif", { channel: "jonas" }),
    guest("Tim", { channel: "tim", standing: "away" }),
    guest("Ben", { channel: "ben", standing: "waiting" }),
    guest("Nora", { channel: "nora", role: "helper" }),
    guest("Kim", { channel: null }),
    guest("Pia", { channel: "pia", invited: false }),
    guest("Leo", { channel: "leo", standing: "away", left: true }),
    guest("Max", { channel: "mara" }),
  ];
  const names = (settings) => chatsToPlay(normalizeStudio({ channel: "mara", ...settings }), guests).map((c) => c.name);

  it("play if their streamers do, each of them once", () => {
    expect(names({ way: "guests", name: "Mara" })).toEqual(["Mara", "Jonas", "Tim"]);
    expect(names({ way: "guests", myChat: false })).toEqual(["Jonas", "Tim"]);
    expect(names({ way: "guests", guestChats: "off" })).toEqual(["mara"]);
    expect(names({ way: "chat" })).toEqual(["mara"]);
  });

  it("are told what fits them, if there is one that plays", () => {
    const said = (settings) => sentenceFor(normalizeStudio({ channel: "mara", ...settings }));
    expect([said({}), said({ way: "host", myChat: false }), said({ channel: "" })]).toEqual(["chat", "host", "chat"]);
    expect(said({ way: "guests" })).toBe("own");
    expect(said({ way: "guests", guestChats: "team", myChat: false })).toBe("team");
    // the guests' chats watch: then it is only about the host's own
    expect(said({ way: "guests", guestChats: "off", hostPlays: true })).toBe("chat");
    expect(said({ way: "guests", guestChats: "off" })).toBe("host");
    expect(said({ way: "guests", guestChats: "off", myChat: false })).toBe(null);
    expect(said({ way: "guests", guestChats: "off", channel: "" })).toBe(null);
  });

  it("have no fair race at the buzzer when one is much further behind", () => {
    const chats = ["mara", "jonas", "tim"].map((login) => ({ login, name: login.toUpperCase() }));
    const channels = {
      mara: { delay: 9.4, measured: 14 },
      jonas: { delay: 4, measured: 8 },
      tim: { delay: 30, measured: 0 },
    };
    expect(farApart(chats, { settings: { delays: {} }, channels })).toEqual(["JONAS", "MARA"]);
    expect(farApart(chats, { settings: { delays: { jonas: 7 } }, channels })).toBe(null);
    expect(farApart(chats.slice(0, 1), { settings: { delays: {} }, channels })).toBe(null);
  });
});
