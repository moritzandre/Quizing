import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SAMPLE } from "../../data/sampleQuiz.js";
import { translate } from "../../i18n/strings.js";
import { rundownOf } from "../../lib/stream/rundown.js";
import { asStarted, normalizeStudio } from "../../lib/stream/studio.js";
import { using } from "../noPage.js";
import ShowRoom from "./ShowRoom.jsx";
import { tableOf } from "./table.js";

/* What holds a show together, with a room and a conductor that only write down what they are told. */

vi.mock("../../i18n/I18nProvider.jsx", () => ({
  useI18n: () => ({ lang: "en", t: (...of) => translate("en", ...of) }),
}));
vi.mock("../EditionProvider.jsx", () => ({ useEdition: () => ({ edition: "classic" }) }));
vi.mock("../useNight.js", () => ({ useNight: () => true }));
/** What the app posts in the host's chat goes by this. */
const { watch } = vi.hoisted(() => ({ watch: vi.fn() }));
vi.mock("./useTwitchAccount.js", () => ({ useTwitchAccount: () => ({ watch }) }));

const person = (id, more) => ({
  ...{ id, row: id, name: id, role: "guest", standing: "in", invited: true, left: false, channel: id },
  ...{ color: "#10b981", emoji: "cat", cam: null, ...more },
});
const TOM = person("tom");
const EVA = person("eva", { channel: null });
const page = { t: (...of) => translate("en", ...of), edition: "classic" };
const START = { way: "guests", channel: "mira", name: "Mira", hostPlays: true };

/**
 * An evening at some moment: `change` goes on from there, `press` is what somebody does in the panel. `saved` = the page
 * has just been loaded, and finds this game.
 */
async function evening({ settings, game, saved = null, ...start } = {}) {
  let said = [];
  const notes = (names) =>
    Object.fromEntries(names.split(" ").map((name) => [name, (...args) => void said.push([name, ...args])]));
  let snapshot = {
    settings: normalizeStudio({ ...START, ...settings }),
    ...{ rehearsal: false, key: null, channels: {}, aux: { chats: [], link: "on" }, names: { picture: null } },
  };
  const ears = new Set();
  const tell = (more) => {
    snapshot = { ...snapshot, ...more };
    ears.forEach((hear) => hear());
  };
  const show = {
    ...notes("cast drop hide forget setDelay greet"),
    cover: (card) => void said.push(["covered", card]),
    rehearse(yes) {
      said.push(["rehearse", yes]);
      tell({ rehearsal: yes });
    },
    set: (patch) => tell({ settings: normalizeStudio({ ...snapshot.settings, ...patch }) }),
    get: () => snapshot,
    subscribe(hear) {
      ears.add(hear);
      return () => ears.delete(hear);
    },
  };
  let handle = null;
  let set;
  const patch = (more) => set((was) => ({ ...was, ...more(was) }));
  const setGame = (update) => patch((was) => ({ game: update(was.game) }));
  const room = {
    ...notes("openShow pushShow pushNames pushHostShow letEverybodyIn refuseAll resetBuzz"),
    ...notes("lobby pushScores setKnownDevices setRound pushPresent pushLive"),
    onPanel: (fn) => ((handle = fn), () => {}),
    setCover: (cover) => patch(() => ({ cover })),
    // (what the door makes of it, see lib/stream/door.js)
    admit(id, as) {
      said.push(["admit", id, as]);
      patch(({ guests }) => {
        const before = guests.find((one) => one.id === as && one.role === "guest" && one.standing !== "waiting");
        const next = guests.map((one) => (one.id === id ? { ...one, row: before?.row ?? one.row } : one));
        return { guests: next.filter((one) => one !== before) };
      });
    },
    dismiss(id) {
      said.push(["dismiss", id]);
      patch(({ guests }) => ({ guests: guests.filter((one) => one.id !== id) }));
    },
  };
  const it = await using(() => {
    const first = {
      page: "studio",
      sealed: true,
      guests: [TOM, EVA],
      picture: { there: true },
      cover: null,
      buzz: null,
    };
    const [now, setNow] = useState({ ...first, game: saved, ...start });
    set = setNow;
    const { page, game, last, ...rest } = now;
    // (what App.jsx does then)
    const onRehearsed = () => patch(({ game }) => ({ last: null, game: game?.show.rehearsal ? null : game }));
    ShowRoom({ show, setGame, onRehearsed, game, last, page, quizzes: [SAMPLE], room: { ...room, ...rest } });
    return now;
  });
  const begin = (id, more) => ({
    ...{ id, quiz: SAMPLE, mode: "solo", stage: "question", ri: 0, qi: 0, revealed: false, hintsShown: 1 },
    ...{ awarded: {}, used: {}, tile: null, guesses: {} },
    show: { id: "s", off: [], ...asStarted(snapshot.settings) },
    players: tableOf(snapshot.settings, it.now.guests, page).map((one) => ({ ...one, score: 10 })),
    ...more,
  });
  const change = (more) => it.act(() => patch(() => more));
  if (game) await change({ page: "play", game: begin(game === true ? "g" : game) });
  return {
    ...{ it, change, begin },
    /** Something is new with the conductor: `extra()` = the rounds of what the chat was asked, by their ids. */
    tell: (more) => it.act(() => tell(more)),
    settings: () => snapshot.settings,
    extra: () => snapshot.settings.extra.map(({ id }) => id),
    press: (action, args = {}, byHost = true) => it.act(() => void handle(action, args, { byHost })),
    rows: () => it.now.game.players.map(({ name }) => name),
    /** What the room and the conductor have heard since the last time. */
    heard(...names) {
      const now = said;
      said = [];
      return names.length ? now.filter(([name]) => names.includes(name)) : now;
    },
  };
}

beforeEach(() => {
  vi.stubGlobal("document", { title: "Quiz Night" });
  watch.mockClear();
});
afterEach(() => void vi.unstubAllGlobals());

describe("who is at the table", () => {
  it("gets a chair in a running game, too, and leaves with their chat when they are sent away", async () => {
    const e = await evening({ game: true });
    expect(e.rows()).toEqual(["Mira", "Mira's chat", "tom", "tom's chat", "eva"]);
    await e.change({ guests: [TOM, EVA, person("ben")] });
    expect(e.rows().slice(-2)).toEqual(["ben", "ben's chat"]);
    expect(
      e
        .heard("cast")
        .at(-1)[1]
        .map(({ login }) => login),
    ).toEqual(["mira", "tom", "ben"]);

    await e.change({ buzz: { deviceId: "tom" } });
    e.heard();
    await e.press("dismiss", { id: "tom" });
    expect(e.rows()).toEqual(["Mira", "Mira's chat", "eva", "ben", "ben's chat"]);
    expect(e.heard("dismiss", "resetBuzz")).toEqual([["resetBuzz"], ["dismiss", "tom"]]); // (it would stay theirs)
    await e.it.leave();
  });

  it("whoever has lost the page, or said goodbye, stays on the board", async () => {
    const e = await evening({ game: true });
    await e.change({
      guests: [
        { ...TOM, standing: "away", left: true },
        { ...EVA, standing: "away" },
      ],
    });
    expect(e.rows()).toEqual(["Mira", "Mira's chat", "tom", "tom's chat", "eva"]);
    const [, { guests }] = e.heard("pushHostShow").at(-1);
    expect(guests.map(({ name, left }) => [name, left])).toEqual([
      ["tom", true],
      ["eva", false],
    ]);
    await e.it.leave();
  });

  it("the row that somebody got with a second device goes when the host says who that is", async () => {
    const e = await evening({ game: true, guests: [{ ...TOM, standing: "away" }] });
    await e.change({ guests: [{ ...TOM, standing: "away" }, person("pc", { name: "Tom", channel: null })] });
    expect(e.rows()).toEqual(["Mira", "Mira's chat", "tom", "tom's chat", "Tom"]);
    await e.press("admit", { id: "pc", as: "tom" });
    expect(e.rows()).toEqual(["Mira", "Mira's chat", "Tom", "tom's chat"]); // (under the name they have given now)
    expect(e.it.now.game.players[2]).toMatchObject({ id: "tom", score: 10, deviceIds: ["pc"] });
    expect(e.heard("admit")).toEqual([["admit", "pc", "tom"]]);
    await e.it.leave();
  });

  it("nobody who has only named a chat takes it along when they go: it is somebody else's", async () => {
    const e = await evening({ game: true, guests: [TOM] });
    await e.change({ guests: [{ ...TOM, standing: "away", left: true }] });
    const thief = person("thief", { channel: "tom", invited: false, standing: "waiting" });
    await e.change({ guests: [{ ...TOM, standing: "away", left: true }, thief] });
    await e.press("refuse", { id: "thief" });
    expect(e.rows()).toEqual(["Mira", "Mira's chat", "tom", "tom's chat"]);
    // (the door was open, so they have come in)
    await e.change({
      guests: [
        { ...TOM, standing: "away", left: true },
        { ...thief, standing: "in" },
      ],
    });
    expect(e.rows()).toEqual(["Mira", "Mira's chat", "tom", "tom's chat", "thief"]);
    await e.press("dismiss", { id: "thief" });
    expect(e.rows()).toEqual(["Mira", "Mira's chat", "tom", "tom's chat"]);
    // … and once more, but the host has said yes: that makes it the chat of both
    const friend = person("friend", { channel: "tom" });
    await e.change({ guests: [{ ...TOM, standing: "away", left: true }, friend] });
    await e.press("dismiss", { id: "friend" });
    expect(e.it.now.game.players.map(({ chat }) => chat).filter(Boolean)).toEqual(["mira", "tom"]);
    await e.press("dismiss", { id: "tom" });
    expect(e.rows()).toEqual(["Mira", "Mira's chat"]);
    await e.it.leave();
  });

  it("a guest who has mistyped their channel comes back with the right chat, and the wrong one goes", async () => {
    const e = await evening({ game: true, guests: [person("tom", { channel: "tmo" }), EVA] });
    expect(e.rows()).toEqual(["Mira", "Mira's chat", "tom", "tom's chat", "eva"]);
    await e.tell({ channels: { tmo: { state: "missing" }, mira: { state: "on" } } });
    const cast = () => e.heard("pushShow").at(-1)[1].cast;
    expect(cast().map(({ missing }) => missing)).toEqual([false, false, true, true, false]);
    const others = (more) => [EVA, person("tom", { channel: "tom", ...more })];
    await e.change({ guests: others({ standing: "waiting", invited: false }) });
    expect(e.it.now.game.players.map(({ chat }) => chat)).toContain("tmo");
    await e.change({ guests: others({ invited: false }) }); // (the door is open)
    expect(e.rows()).toEqual(["Mira", "Mira's chat", "tom", "eva"]);
    await e.change({ guests: others() });
    expect(e.it.now.game.players.map(({ chat }) => chat).filter(Boolean)).toEqual(["mira", "tom"]);
    expect(cast().some(({ missing }) => missing)).toBe(false);
    // … or with none at all
    await e.change({ guests: others({ channel: null }) });
    expect(e.rows()).toEqual(["Mira", "Mira's chat", "tom", "eva"]);
    await e.it.leave();
  });

  it("whoever has the link is only in at once with a name that the host would let on screen", async () => {
    const e = await evening({ settings: { open: true, words: "Maria Weber" } });
    expect(e.heard("letEverybodyIn").at(-1)).toEqual(["letEverybodyIn", true, "Maria Weber"]);
    await e.tell({ settings: normalizeStudio({ ...START, open: true, words: "" }) });
    expect(e.heard("letEverybodyIn").at(-1)).toEqual(["letEverybodyIn", true, ""]);
    await e.it.leave();
  });

  it("the panel hears whose buzzer works, and not which question they have", async () => {
    const said = ["tried", "0-0|a", ""].map((ready, i) => person(`g${i}`, { ready }));
    const e = await evening({ game: true, guests: said });
    const [, { guests }] = e.heard("pushHostShow").at(-1);
    expect(guests.map(({ ready }) => ready)).toEqual([true, true, false]);
    await e.it.leave();
  });

  it("the panel hears who brings a chat along that nobody has said yes to", async () => {
    const own = { invited: false }; // (the door was open)
    const guests = [
      ...[person("ann", own), person("ben", { ...own, channel: null }), person("cem")],
      ...[person("dana", { ...own, channel: "mira" }), person("eli", { ...own, standing: "waiting" })],
    ];
    const bringing = async (settings) => {
      const e = await evening({ guests, settings });
      const [, now] = e.heard("pushHostShow").at(-1);
      await e.it.leave();
      return now.guests.filter(({ brings }) => brings).map(({ name }) => name);
    };
    expect(await bringing({})).toEqual(["ann"]);
    expect(await bringing({ guestChats: "team" })).toEqual(["ann"]);
    expect(await bringing({ guestChats: "off" })).toEqual([]); // (then there is nothing to ask)
  });

  it("was settled when the game started: what is changed in the studio is for the next one", async () => {
    const e = await evening({ game: "one", settings: { guestChats: "off" } });
    const channels = () =>
      e
        .heard("pushShow")
        .at(-1)[1]
        .cast.map(({ channel }) => channel);
    expect(e.rows()).toEqual(["Mira", "Mira's chat", "tom", "eva"]);
    e.heard();
    const change = { guestChats: "own", hostPlays: false, channel: "mara", name: "Mara" };
    await e.tell({ settings: normalizeStudio({ ...START, ...change }) });
    expect(e.rows()).toEqual(["Mara", "Mara's chat", "tom", "eva"]); // (a better name counts at once)
    expect(channels()).toEqual(["mira", "mira", "tom", null]);
    await e.change({ guests: [TOM, EVA, person("ben")] });
    expect(e.rows()).toEqual(["Mara", "Mara's chat", "tom", "eva", "ben"]);
    await e.press("dismiss", { id: "ben" });
    expect(e.rows()).toEqual(["Mara", "Mara's chat", "tom", "eva"]);

    await e.change({ game: e.begin("two") });
    expect(e.rows()).toEqual(["Mara's chat", "tom", "tom's chat", "eva"]);
    expect(channels()).toEqual(["mara", "mara", "tom", "tom", null]); // (the host only asks)
    await e.it.leave();
  });

  it("nobody loses their row to a helper, or to somebody who only waits", async () => {
    const mod = person("mod", { role: "helper" });
    const e = await evening({ game: true, guests: [TOM, mod, { ...EVA, standing: "waiting" }] });
    const before = e.rows();
    await e.press("admit", { id: "tom", as: "mod" });
    await e.press("admit", { id: "tom", as: "eva" });
    expect(e.rows()).toEqual(before);
    await e.it.leave();
  });
});

describe("the guests' cameras", () => {
  it("are in the picture if the host gets them that way, and say whether they are on", async () => {
    const guests = [person("tom", { cam: "Tom1", camOn: true }), person("eva", { cam: "Eva1", camOn: false })];
    const cams = async (settings) => {
      const e = await evening({ guests, settings });
      const [, { cast }] = e.heard("pushShow").at(-1);
      await e.it.leave();
      return cast.filter(({ cam, camOn }) => cam || camOn).map(({ name, cam, camOn }) => [name, cam, camOn]);
    };
    const all = [
      ["tom", "Tom1", true],
      ["eva", "Eva1", false],
    ];
    expect(await cams({ cameras: "all", cams: "ninja" })).toEqual(all);
    expect(await cams({ cameras: "all", cams: "obs" })).toEqual([]);
    expect(await cams({ cameras: "mine", cams: "ninja" })).toEqual([]);
  });
});

describe("a chat that sits out", () => {
  it("does so until further notice: now, and in the next game", async () => {
    const e = await evening();
    await e.press("chatOff", { id: "tom", off: true });
    expect(
      e
        .heard("cast")
        .at(-1)[1]
        .map(({ login }) => login),
    ).toEqual(["mira"]);
    await e.change({ page: "play", game: e.begin("one", { stage: "start" }) });
    expect(e.it.now.game.show.off).toEqual(["tom"]);
    await e.press("chatOff", { id: "mira", off: true });
    await e.press("chatOff", { id: "tom", off: false });
    expect(e.it.now.game.show.off).toEqual(["mira"]);
    await e.change({ page: "studio", game: null });
    await e.change({ page: "play", game: e.begin("two", { stage: "start" }) });
    expect(e.it.now.game.show.off).toEqual(["mira"]);
    await e.press("chatOff", { id: "nobody", off: true });
    expect(e.it.now.game.show.off).toEqual(["mira"]);
    await e.it.leave();
  });

  it("is in the panel's list once at every moment, also before the conductor has heard of it", async () => {
    const e = await evening({ game: true });
    const chat = (login) => ({ id: `chat:${login}`, login, name: login, color: "#10b981", state: "on" });
    await e.tell({ aux: { link: "on", chats: [chat("mira"), chat("tom")] } });
    e.heard();
    await e.press("chatOff", { id: "tom", off: true });
    const lists = e.heard("pushHostShow").map(([, { chats }]) => chats.map(({ login, state }) => `${login} ${state}`));
    expect(lists.length).toBeGreaterThan(0);
    for (const list of lists) expect(list).toEqual(["mira on", "tom off"]);
    await e.it.leave();
  });

  it("comes back as soon as the host says so: between two games, and in one that began without it", async () => {
    const e = await evening();
    const playing = () =>
      e
        .heard("cast")
        .at(-1)[1]
        .map(({ login }) => login);
    await e.press("chatOff", { id: "tom", off: true });
    expect(playing()).toEqual(["mira"]);
    await e.press("chatOff", { id: "tom", off: false });
    expect(playing()).toEqual(["mira", "tom"]);
    await e.press("chatOff", { id: "tom", off: true });
    const { players, ...game } = e.begin("one", { stage: "start" });
    await e.change({ page: "play", game: { ...game, players: players.filter(({ chat }) => chat !== "tom") } });
    expect(e.rows()).toEqual(["Mira", "Mira's chat", "tom", "eva"]);
    await e.press("chatOff", { id: "tom", off: false });
    expect(e.rows()).toEqual(["Mira", "Mira's chat", "tom", "eva", "tom's chat"]);
    await e.it.leave();
  });
});

describe("what the viewers see", () => {
  it("is a break while the host is on another page, and what the host has put up stays", async () => {
    const e = await evening({ game: true });
    expect(e.heard("covered").at(-1)).toEqual(["covered", null]);
    await e.change({ page: "home" });
    expect(e.it.now.cover).toEqual({ card: "break", until: null, auto: true });
    expect(e.heard("covered")).toEqual([["covered", "break"]]);
    await e.change({ page: "play" });
    expect(e.it.now.cover).toBe(null);
    await e.press("cover", { card: "ads" });
    // (the helpers hear in any case that nobody is at the game)
    const isAway = () => e.heard("pushHostShow").at(-1)[1].away;
    expect(isAway()).toBe(false);
    await e.change({ page: "studio" });
    expect(isAway()).toBe(true);
    await e.change({ page: "play" });
    expect(isAway()).toBe(false);
    expect(e.it.now.cover).toEqual({ card: "ads", until: null });
    await e.press("cover", { card: "a picture of a cat" });
    expect(e.it.now.cover).toBe(null);
    await e.it.leave();
  });

  it("are thanks when a game is over, until another quiz is chosen or the host says something else", async () => {
    const e = await evening({ game: true, settings: { quizId: SAMPLE.id } });
    const ended = { ...e.it.now.game, stage: "end" };
    await e.change({ game: ended });
    expect(e.it.now.cover).toBe(null); // (the podium)
    await e.change({ page: "studio", game: null, last: ended });
    expect(e.it.now.cover).toEqual({ card: "thanks", until: null, auto: true });
    expect(e.heard("covered").at(-1)).toEqual(["covered", "thanks"]);
    await e.change({ last: { ...ended, quiz: { ...SAMPLE, id: "another one" } } });
    expect(e.it.now.cover).toBe(null);
    expect(e.heard("covered").at(-1)).toEqual(["covered", "soon"]);

    await e.change({ last: ended });
    await e.press("cover", { card: "soon", minutes: 5 });
    expect(e.it.now.cover).toMatchObject({ card: "soon" });
    await e.change({ page: "play", game: e.begin("two") });
    expect(e.it.now.cover).toMatchObject({ card: "soon" }); // (what the host has put up stays)
    await e.it.leave();
  });

  it("is what the chat is asked, on top of everything else, and nobody but the host asks it", async () => {
    const e = await evening({ game: true });
    await e.change({ page: "studio" });
    const asked = { question: "Which game?", seconds: 60, left: 60, people: 0 };
    e.heard();
    await e.press("ask", asked, false);
    expect(e.heard()).toEqual([]);
    const seen = () => e.heard().map(([name, said]) => (name === "covered" ? said : said.cover));
    await e.press("ask", asked);
    const survey = { card: "survey", question: "Which game?", seconds: 60, people: 0, until: expect.any(Number) };
    expect(seen()).toEqual([survey, "survey", survey]); // (all the others, the chats, and the helpers)
    expect(e.it.now.cover).toMatchObject({ card: "break" }); // (it is still there, below)
    await e.press("ask", { ...asked, left: 59, people: 3 });
    expect(seen()).toEqual([
      { ...survey, people: 3 },
      { ...survey, people: 3 },
    ]);
    await e.press("ask", { question: null });
    expect(seen()).toEqual([null, "break", { card: "break", until: null, auto: true }]);
    await e.it.leave();
  });

  it("is a break as soon as somebody wants one, also while the chat is asked something", async () => {
    const e = await evening({ game: true });
    const asked = { question: "Which game?", seconds: 60, left: 60, people: 0 };
    const cards = () => {
      const all = e.heard();
      const last = (name) => all.findLast(([one]) => one === name)?.[1];
      const [frame, helpers] = [last("pushShow"), last("pushHostShow")];
      return [frame && (frame.cover?.card ?? null), last("covered"), helpers?.cover?.card ?? null];
    };
    await e.press("cover", { card: "ads", minutes: 3 });
    await e.press("ask", asked);
    expect(cards()).toEqual(["survey", "survey", "survey"]); // (the card that lay there has nothing to say about it)

    await e.press("cover", { card: "break" }, false); // (a helper has seen something)
    expect(e.it.now.cover).toMatchObject({ card: "break" });
    expect(cards()).toEqual([null, "break", "break"]); // (the frame says nothing, so the card itself is to be seen)
    await e.press("ask", { ...asked, left: 40, people: 9 });
    expect(cards()).toEqual([undefined, undefined, null]); // (nobody is told what goes on below)
    await e.press("cover", { card: null });
    expect(cards()).toEqual(["survey", "survey", "survey"]);
    await e.press("ask", { question: null });
    expect(cards()).toEqual([null, null, null]);
    await e.it.leave();
  });

  it("before a game, whoever answers the chat's question doesn't type the number of the waiting room", async () => {
    const e = await evening();
    await e.press("ask", { question: "Which game?", seconds: 60, left: 60, people: 0 });
    await e.press("ask", { question: null });
    expect(e.heard("covered")).toEqual([
      ["covered", "soon"],
      ["covered", "survey"],
      ["covered", "soon"],
    ]);
    await e.it.leave();
  });

  it("on the start screen, whoever writes still says how far behind they are, or that they want to be named", async () => {
    const e = await evening();
    const card = () => e.heard("covered").at(-1)?.[1];
    expect(card()).toBe("soon");
    await e.change({ page: "play", game: e.begin("one", { stage: "start" }) });
    expect(card()).toBe(undefined); // (it is still the same one)
    await e.change({ game: { ...e.it.now.game, stage: "intro" } });
    expect(card()).toBe(null);
    await e.it.leave();
  });

  it("says whose names may be on screen, who counts, and what for", async () => {
    const e = await evening({ settings: { names: "none" } });
    const frame = () => e.heard("pushShow").at(-1)[1];
    expect(frame()).toMatchObject({ names: "none", cameras: "none", regulars: false, share: true });
    await e.press("chatOff", { id: "tom", off: true }); // (with one chat, it is what most of it says)
    expect(frame()).toMatchObject({ share: false });
    await e.tell({ settings: normalizeStudio({ ...START, regulars: true, pay: "share" }) });
    expect(frame()).toMatchObject({ regulars: true, share: true });
    await e.it.leave();
  });

  it("says whose chat plays along, for itself or together with its streamer", async () => {
    const cast = async (guestChats) => {
      const e = await evening({ settings: { guestChats } });
      const [, frame] = e.heard("pushShow").at(-1);
      await e.it.leave();
      return frame.cast.map(({ name, chat, together }) => name + (chat ? " (chat)" : "") + (together ? " + chat" : ""));
    };
    expect(await cast("own")).toEqual(["Mira", "Mira's chat (chat)", "tom", "tom's chat (chat)", "eva"]);
    expect(await cast("team")).toEqual(["Mira + chat", "tom + chat", "eva"]);
    expect(await cast("off")).toEqual(["Mira", "Mira's chat (chat)", "tom", "eva"]);
  });

  it("knows who wants room for their camera on their own stream, and whether there are only upright pictures", async () => {
    const e = await evening({ guests: [{ ...TOM, gap: true }, EVA] });
    const frame = () => e.heard("pushShow").at(-1)[1];
    const { cast, upright } = frame();
    expect(cast.filter(({ gap }) => gap).map(({ name }) => name)).toEqual(["tom"]);
    expect(upright).toBeFalsy();
    await e.change({ picture: { there: true, upright: true } });
    expect(frame().upright).toBe(true);
    await e.it.leave();
  });

  it("says whose chat sits out until further notice", async () => {
    const e = await evening({ game: true });
    const out = () => (e.heard("pushShow").at(-1)?.[1].cast ?? []).filter((one) => one.off).map(({ id }) => id);
    expect(out()).toEqual([]);
    await e.press("chatOff", { id: "chat:tom", off: true });
    expect(out()).toEqual(["chat:tom"]);
    await e.press("chatOff", { id: "chat:tom", off: false });
    expect(out()).toEqual([]);
    await e.it.leave();
  });

  it("is everybody who is there, before the game begins", async () => {
    const e = await evening();
    const [, lobby] = e.heard("pushPresent").at(-1);
    expect(lobby).toMatchObject({ stage: "lobby" });
    const [, frame] = e.heard("pushShow").at(-1) ?? [];
    expect(frame).toBe(undefined); // (heard with the one above)
    await e.change({ guests: [TOM, EVA, person("ben")] });
    const news = e.heard();
    const cast = news.findLast(([name]) => name === "pushShow")[1].cast.map(({ name }) => name);
    expect(cast).toEqual(["Mira", "Mira's chat", "tom", "tom's chat", "eva", "ben", "ben's chat"]);
    expect(news.findLast(([name]) => name === "pushLive")[1].standings).toHaveLength(7);
    expect(news.some(([name]) => name === "covered")).toBe(false); // (still "Starting soon")
    await e.it.leave();
  });

  it("isn't a question of a game that was left for another one", async () => {
    const e = await evening({ game: "one" });
    await e.tell({ key: "one/0-0" });
    await e.change({ game: { ...e.it.now.game, stage: "standings" } });
    expect(e.heard("drop")).toEqual([]);
    await e.change({ game: e.begin("two") });
    expect(e.heard("drop")).toEqual([["drop", "one/0-0"]]);
    await e.it.leave();
  });
});

describe("what the chat was asked", () => {
  const entries = [{ name: "Apple" }, { name: "Pear" }];
  const asked = (id, more) => ({ id, type: "toplist", questions: [{ q: "A fruit?", entries }], ...more });
  const total = (e) => e.heard("pushPresent").at(-1)?.[1].total;

  it("is one round more, and none that a stream can't play is counted", async () => {
    const e = await evening({ settings: { quizId: SAMPLE.id } });
    const change = (more) => e.tell({ settings: normalizeStudio({ ...START, quizId: SAMPLE.id, ...more }) });
    const all = total(e);
    expect(all).toBe(SAMPLE.rounds.length - 1); // (one has nothing but a song)
    await change({ extra: [asked("a"), asked("b")] });
    expect(total(e)).toBe(all + 2);
    await change({ way: "chat", extra: [asked("a")] }); // (it knows its own answers)
    expect(total(e)).toBe(rundownOf(SAMPLE, normalizeStudio({ way: "chat" })).many);
    await e.it.leave();
  });

  it("is played once: from then on everybody knows the answers", async () => {
    const e = await evening({ game: true, settings: { extra: [asked("a"), asked("b")] } });
    const at = (ri, stage) => ({ game: { ...e.it.now.game, ri, stage, quiz: { ...SAMPLE, rounds } } });
    const rounds = [...SAMPLE.rounds, asked("a"), asked("b")];
    const first = SAMPLE.rounds.length;
    await e.change(at(first - 1, "question"));
    await e.change(at(first, "intro"));
    expect(e.extra()).toEqual(["a", "b"]); // (who leaves the game now can still ask it in the next one)
    await e.change(at(first, "question"));
    expect(e.extra()).toEqual(["b"]);
    expect(e.it.now.game.quiz.rounds[first].id).toBe("a"); // (in the game it stays where it is)
    await e.it.leave();
  });

  it("comes at the end of the running game if it is asked in a break, and only the host has a say in it", async () => {
    const e = await evening({ game: true });
    const last = () => e.it.now.game.quiz.rounds.at(-1).id;
    const before = last();
    await e.press("addRound", { round: asked("a") }, false);
    expect([last(), e.extra()]).toEqual([before, []]);
    await e.press("addRound", { round: asked("a") });
    expect([last(), e.extra()]).toEqual(["a", ["a"]]);
    await e.press("addRound", { round: { id: "b", type: "toplist", questions: [] } }); // (nothing to guess in it)
    expect([last(), e.extra()]).toEqual(["a", ["a"]]);
    await e.press("dropRound", { id: "a" }, false);
    expect([last(), e.extra()]).toEqual(["a", ["a"]]);
    await e.press("dropRound", { id: "a" });
    expect([last(), e.extra()]).toEqual([before, []]);
    // when no game is running, it waits for the next one
    await e.change({ game: null, page: "studio" });
    await e.press("addRound", { round: asked("c") });
    expect(e.extra()).toEqual(["c"]);
    await e.it.leave();
  });

  it("isn't used up by a rehearsal, and what the made-up chat has said stays in there", async () => {
    const e = await evening({ settings: { extra: [asked("a")] } });
    await e.tell({ rehearsal: true });
    await e.press("addRound", { round: asked("b") });
    const quiz = { ...SAMPLE, rounds: [asked("a"), asked("b")] };
    await e.change({ page: "play", game: e.begin("one", { quiz }) });
    expect(e.extra()).toEqual(["a", "b"]);
    await e.change({ game: null });
    await e.tell({ rehearsal: false });
    expect(e.extra()).toEqual(["a"]);
    await e.it.leave();
  });
});

describe("what the studio remembers of a show", () => {
  const evenings = (hour, minute = 0) => vi.setSystemTime(new Date(2026, 11, hour < 12 ? 30 : 29, hour, minute));
  beforeEach(() => evenings(21));
  afterEach(() => void vi.useRealTimers());
  const goOn = (e, more) => e.change({ game: { ...e.it.now.game, ...more } });

  it("is the day on which the chat has played a quiz, from its second round on", async () => {
    const before = { [SAMPLE.id]: "2026-12-01", another: "2026-12-05" };
    const e = await evening({ game: true, settings: { played: before } });
    const played = () => Object.entries(e.settings().played);
    await goOn(e, { revealed: true });
    expect(played()).toEqual(Object.entries(before)); // (one round, and the host tries another quiz)
    await goOn(e, { ri: 1, stage: "intro" });
    const now = [
      ["another", "2026-12-05"],
      [SAMPLE.id, "2026-12-29"],
    ];
    expect(played()).toEqual(now); // (the latest are kept)

    evenings(0, 30);
    await goOn(e, { ri: 2 });
    await goOn(e, { stage: "end" });
    expect(played()).toEqual(now);
    await e.it.leave();
    const again = await evening({ saved: e.it.now.game, page: "play", settings: { played: Object.fromEntries(now) } });
    expect(Object.entries(again.settings().played)).toEqual(now);
    await again.it.leave();
  });

  it("is that day even if there was only one round, and nothing of a rehearsal", async () => {
    const e = await evening({ game: true });
    await goOn(e, { stage: "end" });
    expect(e.settings().played).toEqual({ [SAMPLE.id]: "2026-12-29" });
    await e.it.leave();

    const tried = await evening({ game: true });
    await tried.tell({ rehearsal: true });
    await goOn(tried, { ri: 1, show: { ...tried.it.now.game.show, rehearsal: true } });
    await tried.tell({ rehearsal: false });
    expect(tried.settings().played).toEqual({});
    await tried.it.leave();
  });

  it("isn't what was left out this time, once it is over", async () => {
    const [first] = SAMPLE.rounds;
    const settings = { skip: { [SAMPLE.id]: [first.id], another: ["r1"] } };
    const e = await evening({ game: true, settings });
    await goOn(e, { ri: 2 });
    expect(e.settings().skip).toEqual(settings.skip);
    await goOn(e, { stage: "end" });
    expect(e.settings().skip).toEqual({ another: ["r1"] });
    // (somebody prepares the next one, and has another look at the podium of this one)
    await e.tell({ settings: { ...e.settings(), ...settings } });
    const podium = e.it.now.game;
    await e.change({ game: null, page: "studio" });
    await e.change({ game: podium, page: "play" });
    expect(e.settings().skip).toEqual(settings.skip);
    await e.it.leave();

    const tried = await evening({ game: true, settings });
    await tried.tell({ rehearsal: true });
    await goOn(tried, { stage: "end", show: { ...tried.it.now.game.show, rehearsal: true } });
    expect(tried.settings().skip).toEqual(settings.skip);
    await tried.it.leave();
  });
});

describe("a rehearsal", () => {
  const REHEARSED = { rehearsal: true };
  const onAir = (e) => e.it.now.cover?.card ?? null;

  it("takes the game that was played in it along, wherever that has got to", async () => {
    const e = await evening({ settings: { quizId: SAMPLE.id } });
    const play = (stage, id = "one") => {
      const { show, ...game } = e.begin(id, { stage });
      return e.change({ page: "play", game: { ...game, show: { ...show, ...REHEARSED } } });
    };
    for (const stage of ["start", "question", "end"]) {
      await e.tell(REHEARSED);
      await play(stage);
      expect(e.it.now.game).toMatchObject({ stage });
      await e.tell({ rehearsal: false });
      expect(e.it.now.game).toBe(null);
    }
    // the host's chat doesn't hear a word of it, not even in the last moment
    const heard = watch.mock.calls.filter(([game]) => game);
    expect(heard.map(([{ stage }]) => stage)).toEqual(["start", "question", "end"]);
    expect(heard.every(([, how]) => how.rehearsal)).toBe(true);
    await e.it.leave();
  });

  it("thanks nobody once it is over", async () => {
    const e = await evening({ settings: { quizId: SAMPLE.id } });
    await e.tell(REHEARSED);
    const { show, ...game } = e.begin("one", { stage: "end" });
    await e.change({ last: { ...game, show: { ...show, ...REHEARSED } } });
    expect(onAir(e)).toBe("thanks"); // (that is how it would be)
    await e.tell({ rehearsal: false });
    expect(onAir(e)).toBe(null);
    await e.it.leave();
  });

  it("leaves a real game alone, and one that is rehearsed from its start on doesn't become a real one", async () => {
    const e = await evening();
    await e.change({ page: "play", game: e.begin("one", { stage: "start" }) });
    await e.tell({ settings: normalizeStudio(START) });
    expect(e.it.now.game.id).toBe("one");
    expect(watch.mock.calls.at(-1)[1].rehearsal).toBe(false);

    await e.press("rehearse", { on: true });
    expect(e.it.now.game).toMatchObject({ id: "one", show: REHEARSED });
    await e.press("rehearse", { on: false });
    expect(e.it.now.game).toBe(null);
    expect(e.heard("rehearse").map(([, yes]) => yes)).toEqual([true, false]);
    await e.it.leave();
  });
});

describe("a raid", () => {
  const raid = { name: "Tim", many: 214, counts: "right", greeting: "may" };
  const come = (...logins) => {
    const chats = logins.map((login) => ({ id: `chat:${login}`, login, name: login, state: "on", raid }));
    return { aux: { link: "on", chats } };
  };
  /** What the panel says about it, for each of the chats: may they be greeted, and in whose picture? */
  const seen = (e) => {
    const [, { chats }] = e.heard("pushHostShow").at(-1);
    return chats.map(({ raid }) => raid && `${raid.greeting} ${raid.whose}`);
  };

  it("can be greeted where those who have come are looking, by helpers as well", async () => {
    const e = await evening({ game: true });
    await e.tell(come("mira", "tom"));
    expect(seen(e)).toEqual(["may null", "may tom"]);
    await e.press("greet", { id: "chat:tom" }, false);
    await e.press("greet", { id: "chat:mira" });
    expect(e.heard("greet")).toEqual([
      ["greet", "tom"],
      ["greet", "mira"],
    ]);
    await e.tell({ greets: [{ channel: "mira", name: "Tim" }] });
    expect(e.heard("pushShow").at(-1)[1].greets).toEqual([{ channel: "mira", name: "Tim" }]);
    await e.it.leave();
  });

  it("can't be, as long as something else is in the picture than the game", async () => {
    const e = await evening({ game: true });
    await e.tell(come("mira"));
    const { game } = e.it.now;
    const at = (stage) => e.change({ game: { ...game, stage } });
    for (const [where, change, back] of [
      ["a break", () => e.press("cover", { card: "break" }), () => e.press("cover", { card: null })],
      ["the start", () => at("start"), () => at("intro")],
      ["another page", () => e.change({ page: "home" }), () => e.change({ page: "play" })],
      ["the studio", () => e.change({ game: null, page: "studio" }), () => e.change({ game, page: "play" })],
    ]) {
      await change();
      expect(seen(e), where).toEqual(["null null"]);
      await e.press("greet", { id: "chat:mira" });
      expect(e.heard("greet"), where).toEqual([]);
      await back();
      expect(seen(e), where).toEqual(["may null"]);
    }
    await e.it.leave();
  });

  it("isn't offered for a chat that somebody has only named: nobody knows whose picture that would be", async () => {
    const own = person("ann", { invited: false });
    const e = await evening({ game: true, guests: [TOM, own] });
    await e.tell(come("tom", "ann"));
    expect(seen(e)).toEqual(["may tom", "null null"]);
    await e.it.leave();
  });
});

describe("a helper", () => {
  it("can do what helps, but nothing to other helpers, and hears no names of viewers", async () => {
    const mods = [person("mod", { role: "helper" }), person("mod2", { role: "helper", standing: "waiting" })];
    const knocks = { ...EVA, standing: "waiting" };
    const e = await evening({ game: true, guests: [TOM, knocks, ...mods] });
    e.heard();
    await e.press("dismiss", { id: "mod" }, false);
    await e.press("admit", { id: "mod2" }, false);
    await e.press("hideName", { user: "u1", yes: true }, false);
    await e.press("forgetName", { user: "u1" }, false);
    await e.press("rehearse", { on: true }, false);
    expect(e.heard("dismiss", "admit", "hide", "forget", "rehearse")).toEqual([]);
    await e.press("refuseAll", {}, false);
    expect(e.heard("dismiss", "refuseAll")).toEqual([["dismiss", "eva"]]);
    await e.press("chatDelay", { login: "tom", seconds: 12 }, false);
    expect(e.heard("setDelay")).toEqual([["setDelay", "tom", 12]]);
    await e.press("hideName", { user: "u1", yes: true });
    await e.press("refuseAll");
    expect(e.heard("hide", "refuseAll")).toEqual([["hide", "u1", true], ["refuseAll"]]);
    await e.it.leave();
  });
});
