import { describe, expect, it } from "vitest";
import {
  askedOf,
  follow,
  isUnderWay,
  knocksOf,
  knowsAnswer,
  listsSayings,
  lampsOf,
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
const ON_AIR = { there: true, onAir: true, inObs: 1, seen: 1 };
const show = ({ chats = [chat("mara")], picture = ON_AIR, qKey = null, ...more } = {}) => ({
  ...showHost({ link: "on", chats, ...more }),
  ...{ picture, qKey },
});

const words = (data, status) => Object.values(lampsOf(data, status)).map(({ tone, word }) => `${tone} ${word}`);
const told = (data, at) => troublesOf(data, at).map(({ tone, text }) => `${tone} ${text}`);

describe("the three lamps", () => {
  it("are green while the show can be seen and the chat can vote", () => {
    expect(words(show())).toEqual(["good on", "good on", "good onAir"]);
    expect(words(show({ picture: { ...ON_AIR, onAir: false } }))[2]).toBe("good there");
    // (some capture a tab instead of having it in OBS)
    expect(words(show({ picture: { ...ON_AIR, inObs: 0, seen: null } }))[2]).toBe("good onAir");
  });

  it("say which of the three it is that is in trouble", () => {
    expect(words(show(), "connecting")[0]).toBe("wait connecting");
    expect(words(show(), "error")[0]).toBe("bad gone");
    expect(words(show(), "alone")[0]).toBe("bad alone");
    expect(words(show({ picture: { there: false, onAir: false, inObs: 0, seen: 1 } }))[2]).toBe("bad gone");
    expect(words(show({ picture: { ...ON_AIR, inObs: 0 } }))[2]).toBe("bad gone"); // (it is still open in a tab)
    expect(words(show({ picture: { there: false, onAir: false, inObs: 0, seen: null } }))[2]).toBe("warn never");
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
    const nowhere = { there: false, onAir: false, inObs: 0, seen: null };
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
    const gone = { picture: { ...ON_AIR, inObs: 0 } };
    expect(told(show(gone), { where: "helper" })).toEqual(["bad pictureGoneHelper"]);
    expect(told(show(gone), { where: "dock" })).toEqual(["bad pictureGone"]);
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
    expect(knocksOf({ guests }, "host")[0].before).toMatchObject({ id: "b", sure: true });
  });

  it("isn't sure of it if somebody would lose their place, or it is another channel", () => {
    const again = { ...person("b", "Mia", "waiting"), channel: "mia_live" };
    const sure = (standing, channel) =>
      knocksOf({ guests: [{ ...person("a", "Mia", standing), channel }, again] }, "host")[0].before.sure;
    expect(sure("away", "mia_live")).toBe(true);
    expect(sure("away", "somebody_else")).toBe(false);
    expect(sure("in", "mia_live")).toBe(false);
  });

  it("asks about whoever has come in by themselves: are they somebody we know, and is their chat to play?", () => {
    const alone = (id, name, more) => ({
      ...{ ...person(id, name, "in"), invited: false, channel: name, brings: true },
      ...more,
    });
    const guests = [
      { ...person("a", "Mia", "away"), channel: "mia" },
      { ...person("h", "Zoe", "away"), channel: "zoe_live" },
      person("b", "Ben", "in"),
      alone("c", "mia"),
      alone("i", "zoe"), // (another channel: that may be somebody else)
      alone("d", "ben"), // (two of them are there: they are two people)
      alone("e", "kim"), // (plays already)
      alone("f", "tom", { channel: null, brings: false }),
      alone("g", "lou", { invited: true, brings: false }),
    ];
    const asks = peopleOf({ guests, chats: [chat("kim")] }, "host").map((one) => [
      one.id,
      one.before?.id,
      one.bringsChat,
    ]);
    expect(asks.filter(([, before, brings]) => before || brings)).toEqual([
      ["c", "a", false],
      ["i", "h", true],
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
    const question = { stage: "question", taken: false };
    expect(asked(false, "text")).toEqual({ ...question, phase: "text", usual: "text", out: false });
    expect(asked(true, null)).toEqual({ ...question, phase: null, usual: null, out: true });
    expect(askedOf({ ...live(false, "buzz"), taken: true }).taken).toBe(true);
    expect(askedOf(undefined)).toEqual({ stage: null, phase: null, usual: null, out: null, taken: false });
  });

  it("is answered like the one before it, as long as the chats haven't got it", () => {
    const next = (before, now) => askedOf(now, askedOf(before));
    const onItsWay = live(false, null);
    expect(next(live(true, "text"), onItsWay)).toMatchObject({ phase: "text", out: false });
    // (another round may be another kind of round)
    const intro = { stage: "intro", revealed: false, show: null };
    expect(next(live(true, "text"), intro).phase).toBe(null);
    expect(next(intro, onItsWay).phase).toBe(null);
    expect(next(live(false, null), onItsWay).phase).toBe(null);
  });

  it("is answered like the last one also if there was a board in between, where nobody is asked anything", () => {
    const stages = [live(true, "buzz"), { stage: "board", revealed: false, show: null }, live(false, null)];
    let asked = null;
    expect(stages.map((now) => (asked = askedOf(now, asked)).phase)).toEqual(["buzz", null, "buzz"]);
  });

  it("can have an answer from the first round to the last one", () => {
    const stages = ["lobby", "start", "intro", "question", "board", "end"];
    const seen = stages.filter((stage) => isUnderWay(askedOf({ stage, revealed: false, show: null })));
    expect(seen).toEqual(["intro", "question", "board"]);
    expect(isUnderWay(askedOf(null))).toBe(true); // (a page that hasn't been told rather shows it)
  });

  it("is over when the podium stands, although the last one is still all that is known", () => {
    const last = live(true, "text");
    const end = askedOf({ ...last, stage: "end" }, askedOf(last));
    expect([end.phase, isUnderWay(end), listsSayings(show(), "host", end)]).toEqual([null, false, false]);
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

  it("have typed something that is right, but as long as the answer is covered, nobody reads that here", () => {
    const top = [said("Paris", 5, { right: true }), said("Rome", 4, { struck: true })];
    const { chats } = show({ chats: [chat("ann", { top })] });
    for (const phase of ["text", "buzz"]) {
      const [{ rows }] = sayingsOf(chats, { phase, out: false }, true);
      expect(
        rows.map(({ said, votes, right, struck }) => [said, votes, right, struck]),
        phase,
      ).toEqual([
        ["Paris", 5, false, false],
        ["Rome", 4, false, true], // (what was wrong at the buzzer, everybody has heard)
      ]);
    }
  });

  it("have a list of what they have typed from the start, but only where there are words to type", () => {
    const some = [said("Paris", 3)];
    const lists = (top, asked) => listsSayings(show({ chats: [chat("ann", { top })] }), "host", asked);
    const at = (phase) => ({ stage: "question", phase, out: false });
    expect(["text", "buzz", "choice", null].map((phase) => lists([], at(phase)))).toEqual([true, true, false, false]);
    expect(lists(some, { ...at(null), stage: "intro" })).toBe(false); // (that was the last question)
    expect([lists([], askedOf(null)), lists(some, askedOf(null))]).toEqual([false, true]);
  });

  describe("have said it to one question, and not to the next", () => {
    /** What nine of them have said to this question. */
    const nine = (qKey) => {
      const raid = { name: "Tom", many: 214, counts: "right", greeting: "may" };
      const all = { voters: 9, top: [said("Paris", 9)], sits: true, left: 5000 };
      return show({ qKey, chats: [chat("ann", { ...all, delay: 8, raid }), chat("ben")] });
    };
    const at = (qKey, more) => ({
      stage: "question",
      qKey,
      revealed: false,
      show: { ask: { phase: "text" } },
      ...more,
    });
    const read = (...now) => {
      const { data, later } = follow(...now);
      return [votersOf(data), data.chats[0].top.length, later];
    };

    it("although the table is at the next one some seconds before they are", () => {
      expect(read(at("0-0", { revealed: true }), nine("0-0"))).toEqual([9, 1, false]);
      expect(read(at("0-1", { show: null }), nine("0-0"))).toEqual([0, 0, false]);
      expect(read(at("0-1"), nine("0-1"))).toEqual([9, 1, false]);
    });

    it("without forgetting how the chats themselves are doing", () => {
      const { data } = follow(at("0-1"), nine("0-0"));
      expect(data.chats[0]).toMatchObject({ login: "ann", delay: 8, sits: false });
      expect(timeLeft(data)).toBe(0);
    });

    it("nor who has come over, who from now on counts like everybody else", () => {
      const raidIn = (now) => follow(now, nine("0-0")).data.chats.map(({ raid }) => raid);
      expect(raidIn(at("0-0"))).toMatchObject([{ name: "Tom", counts: "right" }, null]);
      expect(raidIn(at("0-1"))).toMatchObject([{ name: "Tom", many: 214, counts: null, greeting: "may" }, null]);
    });

    it("and if the last one didn't count, the next one still does", () => {
      const isStruck = (now) => follow(now, { ...nine("0-0"), struck: true }).data.struck;
      expect([at("0-0", { revealed: true }), at("0-1"), null].map(isStruck)).toEqual([true, false, true]);
    });

    it("and in a pub-quiz round that is gone through again, that comes with each of the answers", () => {
      const again = (more) => at("0-0", { review: true, ...more });
      expect(read(again(), nine("0-4"))).toEqual([0, 0, true]);
      expect(read(again({ revealed: true }), nine("0-0"))).toEqual([9, 1, false]);
      expect(read(again({ stage: "end" }), nine("0-4"))).toEqual([0, 0, false]);
    });

    it("and a page that isn't told what is asked shows what there is", () => {
      expect(read(null, nine("0-0"))).toEqual([9, 1, false]);
      expect(read(at("0-0"), show())).toEqual([0, 0, false]); // (nobody has been asked anything yet)
    });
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
