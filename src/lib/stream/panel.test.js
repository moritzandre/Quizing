import { describe, expect, it } from "vitest";
import {
  askedOf,
  isUnderWay,
  knocksOf,
  knowsAnswer,
  listsSayings,
  lampsOf,
  mayStrike,
  newsOf,
  peopleOf,
  revealWord,
  sayingsOf,
  steady,
  timeLeft,
  troublesOf,
  untilOf,
  votersOf,
} from "./panel.js";
import { showHost } from "./payload.js";

/* What the panel gets has gone through the list of fields in payload.js, so that is where these come from, too. */
const chat = (login, more) => ({ id: `chat:${login}`, login, name: login, state: "on", ...more });
const show = ({ chats = [chat("mara")], picture = { there: true, onAir: true, seen: 1 }, ...more } = {}) =>
  showHost({ link: "on", chats, picture, ...more });

const words = (data, status) => Object.values(lampsOf(data, status)).map(({ tone, word }) => `${tone} ${word}`);
const told = (data, at) => troublesOf(data, at).map(({ tone, text }) => `${tone} ${text}`);

describe("the three lamps", () => {
  it("are green while the show can be seen and the chat can vote", () => {
    expect(words(show())).toEqual(["good on", "good on", "good onAir"]);
    expect(words(show({ picture: { there: true, onAir: false, seen: 1 } }))[2]).toBe("good there");
  });

  it("say which of the three it is that is in trouble", () => {
    expect(words(show(), "connecting")[0]).toBe("wait connecting");
    expect(words(show(), "error")[0]).toBe("bad gone");
    expect(words(show(), "alone")[0]).toBe("bad alone");
    expect(words(show({ picture: { there: false, onAir: false, seen: 1 } }))[2]).toBe("bad gone");
    expect(words(show({ picture: { there: false, onAir: false, seen: null } }))[2]).toBe("warn never");
    const lampOf = (more, ...chats) => words(show({ chats: chats.length ? chats : [chat("mara")], ...more }))[1];
    expect(lampOf({ link: "connecting" })).toBe("wait connecting");
    expect(lampOf({ link: "lost" })).toBe("bad lost");
    expect(lampOf({ link: "refused" })).toBe("bad refused");
    expect(lampOf({}, chat("a"), chat("b", { state: "joining" }))).toBe("wait connecting");
    expect(lampOf({}, chat("a"), chat("b", { state: "missing" }))).toBe("warn missing");
    expect(lampOf({}, chat("a"), chat("b", { followers: 0 }))).toBe("warn limited");
  });

  it("don't light up for a chat that sits out, or for a made-up one", () => {
    const off = chat("mara", { state: "off", emotesOnly: true });
    expect(words(show({ chats: [off] }))[1]).toBe("off none");
    expect(words(show({ chats: [], link: "off" }))[1]).toBe("off none");
    expect(words(show({ rehearsal: true, link: "lost" }))[1]).toBe("made rehearsal");
    expect(told(show({ chats: [off] }))).toEqual([]);
    expect(told(show({ rehearsal: true, link: "lost", chats: [chat("mara", { subsOnly: true })] }))).toEqual([]);
  });
});

describe("what is wrong", () => {
  it("is nothing on a good evening", () => {
    expect(told(show())).toEqual([]);
    expect(told(show({ chats: [chat("mara", { slow: 5 })] }))).toEqual([]); // (nobody notices that)
  });

  it("comes in the order in which somebody has to see to it", () => {
    const chats = [
      chat("ann", { followers: 10, slow: 30 }),
      chat("ben", { emotesOnly: true, unique: true }),
      chat("kim", { state: "missing" }),
    ];
    const nowhere = { there: false, onAir: false, seen: null };
    expect(told(show({ chats, picture: nowhere }), { status: "error" })).toEqual([
      "bad cutOff",
      "bad emotesOnly",
      "warn pictureNever",
      "warn missing",
      "warn followersFor",
      "note slow",
      "note unique",
    ]);
  });

  it("blames nobody's settings while no chat can be read at all", () => {
    const chats = [chat("ann", { followers: 0 })];
    expect(told(show({ chats, link: "lost" }))).toEqual(["bad chatLost"]);
    expect(told(show({ chats, link: "refused" }))).toEqual(["bad chatRefused"]);
  });

  it("is said once for all chats with the same rule, with their names and what ends it", () => {
    const [one] = troublesOf(
      show({ chats: [chat("ann", { followers: 0 }), chat("ben"), chat("kim", { followers: 0 })] }),
    );
    expect(one).toMatchObject({ text: "followers", who: ["ann", "kim"], all: false, command: "/followersoff" });
    expect(troublesOf(show({ chats: [chat("ann", { followers: 0 })] }))[0].all).toBe(true); // (there is only one)
    expect(troublesOf(show({ link: "lost" }))[0].command).toBe(null);
  });

  it("names the time that somebody must have followed, if it is the same everywhere", () => {
    const spans = (...minutes) => {
      const chats = minutes.map((followers, i) => chat(`chat${i}`, { followers }));
      return troublesOf(show({ chats })).map(({ text, span }) => [text, span && `${span.n} ${span.unit}`]);
    };
    expect(spans(10)).toEqual([["followersFor", "10 minute"]]);
    expect(spans(60, 60)).toEqual([["followersFor", "1 hour"]]);
    expect(spans(90)).toEqual([["followersFor", "90 minute"]]);
    expect(spans(10_080)).toEqual([["followersFor", "7 day"]]);
    expect(spans(10, 60)).toEqual([["followers", null]]);
  });

  it("is news again as soon as it has changed", () => {
    const idOf = (...chats) => troublesOf(show({ chats }))[0].id;
    const ann = chat("ann", { slow: 30 });
    expect(idOf(ann, chat("ben"))).toBe(idOf(ann, chat("ben", { here: 7 })));
    expect(idOf(ann, chat("ben", { slow: 30 }))).not.toBe(idOf(ann, chat("ben")));
    expect(idOf(chat("ann", { slow: 60 }), chat("ben"))).not.toBe(idOf(ann, chat("ben")));
  });

  it("is told to a helper in other words: the OBS isn't theirs", () => {
    const gone = show({ picture: { there: false, onAir: false, seen: 1 } });
    expect(told(gone, { where: "helper" })).toEqual(["bad pictureGoneHelper"]);
    expect(told(gone, { where: "dock" })).toEqual(["bad pictureGone"]);
  });

  it("is a lost room only on the host's page: the others say themselves that they are cut off", () => {
    const at = (where) => told(show(), { status: "error", where });
    expect([at("host"), at("helper"), at("dock")]).toEqual([["bad cutOff"], [], []]);
  });
});

describe("who is there", () => {
  const person = (id, name, standing, role = "guest") => ({ id, row: id, name, standing, role });
  const crowd = show({
    guests: [
      person("a", "Mia", "in"),
      person("b", "Nora", "in", "helper"),
      person("c", "Ben", "away"),
      person("d", "mia ", "waiting"),
      person("e", "Tom", "waiting"),
      person("f", "Nora", "waiting"),
      person("g", "Nora", "waiting", "helper"),
    ],
  });
  const seen = (where) => knocksOf(crowd, where).map(({ id, before }) => [id, before?.id ?? null]);

  it("recognises somebody who comes back with another device", () => {
    expect(seen("host")).toEqual([
      ["d", "a"],
      ["e", null],
      ["f", null], // (a guest isn't a helper of the same name)
      ["g", "b"],
    ]);
  });

  it("takes the one who has gone for the one who comes back", () => {
    const guests = [person("a", "Mia", "in"), person("b", "Mia", "away"), person("c", "Mia", "waiting")];
    expect(knocksOf({ guests }, "host")[0].before.id).toBe("b");
  });

  it("asks about whoever has come in by themselves: are they somebody we know, and is their chat to play?", () => {
    const alone = (id, name, more) => ({ ...person(id, name, "in"), invited: false, channel: name, ...more });
    const guests = [
      person("a", "Mia", "away"),
      person("b", "Ben", "in"),
      alone("c", "mia"),
      alone("d", "ben"), // (two of them are there: they are two people)
      alone("e", "kim"), // (plays already)
      alone("f", "tom", { channel: null }),
      { ...alone("g", "lou"), invited: true },
    ];
    const asks = peopleOf({ guests, chats: [chat("kim")] }, "host").map((one) => [
      one.id,
      one.before?.id,
      one.bringsChat,
    ]);
    expect(asks.filter(([, before, chat]) => before || chat)).toEqual([
      ["c", "a", false],
      ["d", undefined, true],
    ]);
  });

  it("tells helpers nothing about other helpers", () => {
    expect(seen("helper").map(([id]) => id)).toEqual(["d", "e", "f"]);
    expect(peopleOf(crowd, "dock").map(({ id }) => id)).toEqual(["a", "c"]);
    expect(peopleOf(crowd, "host").map(({ id }) => id)).toEqual(["a", "c", "b"]);
  });

  it("lists those at the end who have said goodbye", () => {
    const guests = [
      { ...person("a", "Mia", "away"), left: true },
      person("b", "Nora", "in", "helper"),
      person("c", "Ben", "in"),
    ];
    expect(peopleOf({ guests, chats: [] }, "host").map(({ id }) => id)).toEqual(["c", "b", "a"]);
  });

  it("says what is the matter with somebody, and only one thing", () => {
    const guest = { role: "guest", standing: "in", sound: true, ready: true, lag: 60 };
    const news = (more) => newsOf({ ...guest, ...more }).word;
    expect(news()).toBe("fine");
    expect(news({ lag: null })).toBe("fine");
    expect(news({ lag: 400 })).toBe("slow");
    expect(news({ lag: 400, ready: false })).toBe("notReady");
    expect(news({ sound: false, ready: false })).toBe("silent");
    expect(news({ sound: false, seated: false })).toBe("noPlace");
    expect(news({ sound: false, standing: "away" })).toBe("away");
    expect(news({ standing: "away", left: true })).toBe("left");
    expect(news({ role: "helper", sound: false, ready: false })).toBe("helps"); // (they need neither)
  });
});

describe("a host who plays along", () => {
  const plays = show({ plays: true });

  it("doesn't get to see the answer, neither on their own page nor in their OBS. Their helpers do", () => {
    expect(["host", "dock", "helper"].map((where) => knowsAnswer(plays, where))).toEqual([false, false, true]);
    expect(["host", "dock", "helper"].map((where) => knowsAnswer(show(), where))).toEqual([true, true, true]);
  });

  it("sees what the chats have typed as soon as the answer is out, and not as long as that isn't sure", () => {
    const seen = (out) => listsSayings(plays, "host", { phase: "text", out });
    expect([seen(false), seen(null), seen(true)]).toEqual([false, false, true]);
    expect(listsSayings(plays, "helper", { phase: "text", out: false })).toBe(true);
  });
});

describe("the question", () => {
  const live = (revealed, phase) => ({ stage: "question", revealed, show: phase ? { ask: { phase } } : null });

  it("is read from what everybody is told", () => {
    const asked = (...how) => askedOf(live(...how));
    expect(asked(false, "text")).toEqual({ stage: "question", phase: "text", out: false, taken: false });
    expect(asked(true, null)).toEqual({ stage: "question", phase: null, out: true, taken: false });
    expect(askedOf({ ...live(false, "buzz"), taken: true }).taken).toBe(true);
    expect(askedOf(undefined)).toEqual({ stage: null, phase: null, out: null, taken: false });
  });

  it("can have an answer from the first round to the last one", () => {
    const stages = ["lobby", "start", "intro", "question", "board", "end"];
    const seen = stages.filter((stage) => isUnderWay(askedOf({ stage, revealed: false, show: null })));
    expect(seen).toEqual(["intro", "question", "board"]);
    expect(isUnderWay(askedOf(null))).toBe(true); // (a page that hasn't been told rather shows it)
  });

  it("can only be taken out of the count once it is over, and where the chats have answered", () => {
    const may = (...how) => mayStrike(askedOf(live(...how)));
    expect([may(true, "choice"), may(false, "choice"), may(true, "buzz"), may(true, null)]).toEqual([
      true,
      false,
      true,
      false,
    ]);
    expect(mayStrike(askedOf(null))).toBe(true); // (the game knows, if this page doesn't)
  });

  it("waits for the chats before it is answered, unless somebody insists", () => {
    expect(revealWord({ closing: false, secs: 0 })).toBe("now");
    expect(revealWord({ closing: false, secs: 9 })).toBe("chatHas");
    expect(revealWord({ closing: true, secs: 7 })).toBe("press");
    expect(revealWord({ closing: true, secs: 0 })).toBe("counting");
  });
});

describe("the chats", () => {
  const said = (text, votes, more) => ({ said: text, votes, right: false, struck: false, ...more });

  it("are waited for until the last one is done, but not if they can't be heard", () => {
    const chats = [
      chat("ann", { left: 4000, voters: 10 }),
      chat("ben", { left: 9100, voters: 5 }),
      chat("kim", { left: 30_000, state: "joining" }),
    ];
    expect(timeLeft(show({ chats }))).toBe(9100);
    expect(timeLeft(show({ chats, link: "lost" }))).toBe(0);
    expect(timeLeft(show({ chats: [] }))).toBe(0);
    expect(votersOf(show({ chats }))).toBe(15);
  });

  it("have said the same thing if they mean the same thing", () => {
    const { chats } = show({
      chats: [
        chat("ann", { top: [said("Paris", 20, { right: true }), said("NYC", 9)] }),
        chat("ben", { top: [said("nyc!", 14), said("paris", 2, { right: true })] }),
      ],
    });
    const [{ chat: whose, rows }, ...more] = sayingsOf(chats, { phase: "text", out: false });
    expect([whose, more]).toEqual([null, []]);
    expect(rows.map(({ said, votes, right }) => [said, votes, right])).toEqual([
      ["NYC", 23, false],
      ["Paris", 22, true],
    ]);
    expect(sayingsOf(chats, { phase: "buzz", out: true })[0].rows).toEqual(rows); // (the race is over)
  });

  it("each have their own answers while there is a buzzer to win", () => {
    const { chats } = show({
      chats: [
        chat("ann", { top: [said("Rome", 5, { struck: true }), said("Paris", 4), said("Oslo", 1)] }),
        chat("ben", { top: [said("Paris", 3)] }),
        chat("kim"),
      ],
    });
    const race = { phase: "buzz", out: false };
    expect(sayingsOf(chats, race).map(({ chat, rows }) => [chat.login, ...rows.map(({ said }) => said)])).toEqual([
      ["ann", "Rome", "Paris"],
      ["ben", "Paris"],
    ]);
    expect(sayingsOf(chats.slice(0, 1), race)[0].rows).toHaveLength(3); // (a single one has room for more)
    expect(sayingsOf([], { phase: "text", out: false })).toEqual([]);
  });

  it("have a list of what they have typed from the start, but only where there are words to type", () => {
    const lists = (phase, top = []) =>
      listsSayings(show({ chats: [chat("ann", { top })] }), "host", { phase, out: false });
    expect([lists("text"), lists("buzz"), lists("choice"), lists(null)]).toEqual([true, true, false, false]);
    expect(lists(null, [said("Paris", 3)])).toBe(true); // (a page that hasn't been told goes by what there is)
  });

  const order = (before, votes, held) =>
    steady(
      before.map((key) => ({ key, votes: 0 })),
      Object.entries(votes).map(([key, n]) => ({ key, votes: n })),
      held,
    ).map(({ key }) => key);

  it("have answers that only change places when one is clearly ahead", () => {
    expect(order([], { a: 9, b: 5, c: 1 })).toEqual(["a", "b", "c"]);
    expect(order(["a", "b"], { b: 11, a: 10 })).toEqual(["a", "b"]);
    expect(order(["a", "b"], { b: 14, a: 10 })).toEqual(["b", "a"]);
    expect(order(["a", "b", "c"], { c: 40, b: 11, a: 10 })).toEqual(["c", "a", "b"]);
    expect(order(["a", "b"], { new: 7, a: 6, b: 6 })).toEqual(["a", "b", "new"]);
    expect(order(["a", "gone", "b"], { b: 3, a: 3 })).toEqual(["a", "b"]);
  });

  it("have answers that stay where they are as long as a hand is over them", () => {
    expect(order(["a", "b"], { b: 40, a: 10 }, true)).toEqual(["a", "b"]);
    expect(order(["a", "b"], { c: 50, b: 40, a: 10 }, true)).toEqual(["a", "b", "c"]);
    expect(order(["a", "gone"], { c: 50, a: 10 }, true)).toEqual(["a", "gone"]); // (there is only room for two)
    expect(order(["a", "b"], { x: 3, y: 2 }, true)).toEqual(["x", "y"]); // (another question)
    expect(order(["a", "b"], {}, true)).toEqual([]);
  });
});

it("counts a break down to nothing, and no further", () => {
  expect(untilOf(null, 5000)).toBe(null);
  expect([untilOf(65_000, 5000), untilOf(5001, 5000), untilOf(5000, 9000)]).toEqual([60, 1, 0]);
});
