import { describe, expect, it } from "vitest";
import {
  beforeShow,
  bringsChat,
  chatsToPlay,
  farApart,
  guestNews,
  isSurely,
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
    partOf: (login) => ({ plays: login !== "mara" || ownChat(settings), rests: false }),
    rounds: 6,
    ...more,
  });
};
const keys = (list) => list.map(({ key }) => key);
const lamps = (channels, more) => ({ snapshot: { link: "on", rehearsal: false, channels, ...more } });
const HERE = { there: true, onAir: false, seen: 1 };
const NOW = Date.now();

describe("before a show", () => {
  it("has nothing to say when everything is there", () => {
    const fine = { missing: [], look: [], doubt: null };
    expect(all()).toEqual(fine);
    expect(all({}, { way: "host" })).toEqual(fine);
    expect(all({ guests: [guest("Tim", { channel: null })] }, { way: "guests" })).toEqual(fine);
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
    const alone = all({ picture: { there: false }, offline: true, ...lamps({}, { link: "lost" }) });
    expect(alone.missing).toEqual([]);
    expect(keys(alone.look)).toEqual(["offline", "lost"]); // (without a connection, nobody knows about the picture)
    expect(keys(all({ door: { state: "failed" } }).look)).toEqual(["failed"]);
  });

  it("asks once more when nobody could play along, or nobody would see anything", () => {
    const doubt = (more, given) => all(more, given).doubt?.key ?? null;
    for (const state of ["missing", "suspended"]) {
      expect(doubt(lamps({ mara: { state } }))).toBe(state);
      expect(doubt(lamps({ mara: { state } }), { way: "host" })).toBe(state);
    }
    for (const link of ["lost", "refused"]) expect(doubt(lamps({}, { link }))).toBe(link);
    expect(doubt(lamps({ mara: { state: "on", emotesOnly: true } }))).toBe("emotes");
    expect(doubt({ offline: true })).toBe("offline");
    expect(doubt({ door: { state: "failed" } })).toBe("failed");
    // some of them can, or will be able to in a moment, or it is only a rehearsal
    expect(doubt(lamps({ mara: { state: "on", subsOnly: true, followers: 10 } }))).toBe(null);
    expect(doubt(lamps({}, { link: "connecting" }))).toBe(null);
    expect(doubt(lamps({}, { rehearsal: true }))).toBe(null);
    expect(doubt({ picture: { there: false } })).toBe(null);

    // with guests it takes one of them, or a chat
    const alone = { players: [{ id: "host" }] };
    const [me, tim] = [{ way: "guests", hostPlays: true, channel: "" }, guest("Tim", { channel: "tim" })];
    expect(doubt(alone, me)).toBe("alone");
    expect(doubt(alone, { ...me, channel: "mara" })).toBe(null);
    expect(doubt({ ...alone, guests: [{ ...tim, standing: "waiting" }] }, me)).toBe("knocks");
    expect(doubt({ guests: [tim], players: [{ id: "host" }, { id: "Tim" }] }, me)).toBe(null);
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
      { key: "knocks", card: "guests", name: "Ben", id: "Ben" },
      { key: "silent", card: "guests", name: "Elif" },
      { key: "away", card: "guests", name: "Tim" },
      { key: "picture", card: "obs" },
    ]);
    // a duel has nothing to do with guests. But somebody stands there and waits
    expect(all({ guests }).look).toEqual([{ key: "knocks", card: "guests", name: "Ben" }]);
  });

  it("puts a picture first that is gone all of a sudden, and only then who knocks", () => {
    const guests = [guest("Ben", { standing: "waiting" }), guest("Nora", { role: "helper", standing: "waiting" })];
    const gone = { there: false, onAir: false, seen: NOW - 4 * 60_000 };
    expect(all({ guests, picture: gone }, { way: "guests" }).look.map(({ key, card }) => `${key} ${card}`)).toEqual([
      "gone obs",
      "knocks guests",
      "helps mods",
    ]);
    const before = { ...gone, seen: NOW - 86_400_000 };
    expect(all({ picture: before }).look).toEqual([{ key: "before", card: "obs" }]);
  });

  it("only counts those who knock if there are many of them", () => {
    const guests = ["Ben", "Zoe", "Ole"].map((name) => guest(name, { standing: "waiting" }));
    const mod = guest("Nora", { role: "helper", standing: "waiting" });
    expect(all({ guests: [mod, ...guests] }, { way: "guests" }).look).toEqual([
      { key: "crowd", card: "guests", n: 3 },
      { key: "helps", card: "mods", name: "Nora" },
    ]);
    expect(keys(all({ guests: [mod, ...guests.slice(1)] }, { way: "guests" }).look)).toEqual([
      "knocks",
      "knocks",
      "helps",
    ]);
  });

  it("only offers to let somebody in at once if there is nothing to ask them", () => {
    const [mia, again] = [guest("old", { name: "Mia" }), guest("new", { name: "mia", standing: "waiting" })];
    expect(all({ guests: [mia, again] }, { way: "guests" }).look).toEqual([
      { key: "knocks", card: "guests", name: "mia" },
    ]);
  });

  it("isn't ready as long as a guest is away, or their chat can't play", () => {
    const theirs = (lamp, more) => {
      const guests = [guest("Tim", { channel: "tim", ...more })];
      return keys(all({ guests, ...lamps({ mara: { state: "on" }, tim: lamp }) }, { way: "guests" }).look);
    };
    expect(theirs({ state: "on" })).toEqual([]);
    expect(theirs({ state: "on" }, { standing: "away" })).toEqual(["away"]);
    expect(theirs({ state: "missing" })).toEqual(["their.missing"]);
    expect(theirs({ state: "suspended" })).toEqual(["their.suspended"]);
    expect(theirs({ state: "on", subsOnly: true })).toEqual(["their.subs"]);
    expect(theirs({ state: "joining" })).toEqual(["their.joining"]);
    expect(theirs({ state: "on", followers: 10 })).toEqual([]); // (their viewers know that)
    // none of them can be read: that is said once
    const guests = [guest("Tim", { channel: "tim" }), guest("Elif", { channel: "elif" })];
    const lost = lamps({}, { link: "lost" });
    expect(all({ guests, ...lost }, { way: "guests" }).look).toEqual([{ key: "lost", card: "channel" }]);
    const watches = { way: "guests", myChat: false };
    expect(all({ guests, ...lost }, watches).look).toEqual([{ key: "lost", card: "guests" }]);
  });

  it("says whatever a card has against it", () => {
    const mara = { state: "on", followers: 0, slow: 60, unique: true };
    expect(all(lamps({ mara })).look).toEqual([
      { key: "followers", card: "channel" },
      { key: "slow", card: "channel" },
      { key: "unique", card: "channel" },
    ]);
    expect(all({ picture: { ...HERE, inObs: 2 }, muted: true }).look).toEqual([
      { key: "muted", card: "obs" },
      { key: "twice", card: "obs" },
    ]);
    expect(all({ muted: true }, { sound: "picture" }).look).toEqual([]);
    expect(all({ players: [{ id: "host" }] }, { way: "guests", hostPlays: true }).look).toEqual([
      { key: "alone", card: "guests" },
    ]);
    const guests = [guest("Tim", { channel: "tim" })];
    const channels = { mara: { state: "on", delay: 4, measured: 9 }, tim: { state: "on", delay: 12, measured: 9 } };
    const settings = { delays: {} };
    const apart = (races) => all({ guests, races, ...lamps(channels, { settings }) }, { way: "guests" }).look;
    expect([apart(true), apart(false)]).toEqual([[{ key: "apart", card: "guests" }], []]);
    const partOf = (login) => ({ plays: login !== "tim", rests: false });
    expect(all({ guests, partOf }, { way: "guests" }).look).toEqual([{ key: "full", card: "ways" }]);
  });

  it("asks whether the chat may play that somebody has brought along who came in by themselves", () => {
    const guests = [guest("Kim", { invited: false, channel: "kim", ready: false }), guest("Tim", { channel: "tim" })];
    const channels = { mara: { state: "on" }, tim: { state: "on" } };
    expect(all({ guests, ...lamps(channels) }, { way: "guests" }).look).toEqual([
      { key: "theirChat", card: "guests", name: "Kim" },
      { key: "notReady", card: "guests", name: "Kim" },
    ]);
  });

  it("warns of a chat in which nobody can answer, but not in a rehearsal or when it doesn't play", () => {
    const now = (rehearsal) => lamps({ mara: { state: "on", emotesOnly: true, slow: 60 } }, { rehearsal });
    expect(keys(all(now(false)).look)).toEqual(["emotes", "slow"]);
    expect(keys(all(now(true)).look)).toEqual([]);
    const watches = { guests: [guest("Tim", { channel: null })] };
    expect(keys(all({ ...now(false), ...watches }, { way: "guests", myChat: false }).look)).toEqual([]);
    expect(all(lamps({ mara: { state: "missing" } })).look).toEqual([{ key: "missing", card: "channel" }]);
  });

  it("says so when the chat sits out, and when that leaves nobody to play", () => {
    const partOf = () => ({ plays: true, rests: true });
    const rests = { key: "rests", card: "channel" };
    expect(all({ partOf })).toEqual({ missing: [], look: [rests], doubt: rests });
    expect(all({ partOf, players: [] }, { way: "host" }).missing).toEqual([rests]);
    expect(keys(all({ partOf, players: [] }, { way: "guests" }).missing)).toEqual(["nobody"]);
  });

  it("isn't ready while the chat is still being connected", () => {
    const now = { ...lamps({}, { link: "connecting" }), guests: [guest("Tim", { channel: null })] };
    expect(all(now).look).toEqual([{ key: "joining", card: "channel" }]);
    expect(all(now, { way: "guests", myChat: false }).look).toEqual([]);
  });
});

describe("the picture", () => {
  const key = (picture) => pictureNews({ there: false, onAir: false, seen: null, ...picture }).key;

  it("is there or not, and a look at it in a window is no picture in OBS", () => {
    expect(key()).toBe("none");
    expect(key({ there: true, seen: 1 })).toBe("there");
    expect(key({ there: true, onAir: true, seen: 1 })).toBe("onAir");
    expect(key({ there: true, inObs: 0 })).toBe("window");
    expect(key({ there: true, seen: 1, inObs: 2 })).toBe("there");
    const window = { there: true, onAir: false, seen: null, inObs: 0 };
    expect(keys(all({ picture: window }).look)).toEqual(["picture"]);
  });

  it("is gone if it was there just now, and comes back by itself if that was another evening", () => {
    const ago = (minutes, more) => key({ seen: NOW - minutes * 60_000, ...more });
    expect([ago(0), ago(4), ago(80)]).toEqual(["gone", "gone", "gone"]);
    expect([ago(100), ago(3 * 1440)]).toEqual(["before", "before"]);
    // … whether somebody has a look at it in a window, or not
    expect([ago(4, { there: true, inObs: 0 }), ago(1440, { there: true, inObs: 0 })]).toEqual(["gone", "window"]);
  });

  it("is still being looked for when the room has only just been opened", () => {
    const early = { there: false, onAir: false, seen: NOW - 1000, early: true };
    expect(key(early)).toBe("search");
    expect(key({ ...early, there: true, inObs: 1 })).toBe("there");
    expect(keys(all({ picture: early }).look)).toEqual(["search"]);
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

  it("are only taken for the same without a doubt if nobody would lose their place, and it is the same channel", () => {
    const mia = guest("old", { name: "Mia", standing: "away", channel: "mia_live" });
    const again = guest("new", { name: "Mia", standing: "waiting", channel: "mia_live" });
    expect(isSurely(mia, again)).toBe(true);
    expect(isSurely({ ...mia, left: true }, again)).toBe(true);
    expect(isSurely({ ...mia, channel: null }, { ...again, channel: null })).toBe(true);
    expect(isSurely({ ...mia, standing: "in" }, again)).toBe(false);
    expect(isSurely(mia, { ...again, channel: "somebody_else" })).toBe(false);
    expect(isSurely(mia, { ...again, channel: null })).toBe(false);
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
    const now = { guests: [eleventh], players: [{ id: "host" }, { id: "Tim" }] };
    expect(all(now, { way: "guests" }).look).toEqual([{ key: "noPlace", card: "guests", name: "Leo" }]);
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
