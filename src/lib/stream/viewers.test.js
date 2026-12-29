import { describe, it, expect } from "vitest";
import { KEPT } from "./leftover.js";
import { commandOf, createViewers } from "./viewers.js";
import { rateViewers } from "./ranking.js";
import { openBallot } from "./ballot.js";
import { createMeter, delayOf, numberAt } from "./delay.js";

const says = (user, text = "B", more) => ({
  user,
  name: user.toUpperCase(),
  text,
  words: text,
  key: user + text,
  bot: false,
  ...more,
});

describe("the viewers of a show", () => {
  it("belong to the chat they have voted in first", () => {
    const viewers = createViewers();
    expect(viewers.mayVote(says("a"), "anna")).toBe(true);
    expect(viewers.mayVote(says("a"), "ben")).toBe(false);
    expect(viewers.mayVote(says("a"), "anna")).toBe(true);
    // reading along somewhere else doesn't bind anybody
    viewers.hear(says("b", "hi"), "anna");
    expect(viewers.mayVote(says("b"), "ben")).toBe(true);
    expect(viewers.mayVote(says("bot", "B", { bot: true }), "anna")).toBe(false);
  });

  it("can leave, and come back", () => {
    const viewers = createViewers();
    viewers.mayVote(says("a"), "c");
    const brought = [{ user: "a", chat: "c", points: 10, right: true }];
    viewers.credit(brought);
    expect(viewers.hear(says("a", "!raus"), "c")).toBe("out");
    expect(viewers.top(5)).toEqual([]);
    expect(viewers.mayVote(says("a"), "c")).toBe(false);
    viewers.credit(brought);
    viewers.wish(says("a", "47"));
    expect(viewers.hear(says("a", "hello again"), "c")).toBe("hush");
    expect(viewers.top(5)).toEqual([]);
    // (nothing is left of them but their wish to be left alone)
    expect(viewers.here("c")).toBe(0);
    expect(viewers.dump()).toMatchObject({ people: [], out: ["a"], decided: [], regulars: [] });
    expect(viewers.hear(says("a", "!dabei"), "c")).toBe("in");
    expect(viewers.mayVote(says("a"), "c")).toBe(true);
    // … with nothing, and nobody owes anything for points that are gone
    viewers.takeBack(brought);
    viewers.credit(brought);
    expect(viewers.top(5)).toMatchObject([{ user: "a", points: 10 }]);
  });

  it("have a few words for the game itself", () => {
    const words = { "!out": "out", "!Raus ": "out", "!quizstop": "out", "!in": "in", "!dabei": "in", "!quiz": "info" };
    for (const [text, what] of Object.entries({ ...words, "!privacy": "info", "!song": null, out: null, "": null }))
      expect([text, commandOf(text)]).toEqual([text, what]);
    // (some programs put a sign behind a line that is sent twice: whoever wants to leave has to get out)
    expect(["!out \u034F", "!out \u{E0000}", "！out"].map(commandOf)).toEqual(["out", "out", "out"]);
    expect(commandOf(`!out${"\u034F".repeat(40)}`)).toBe(null); // (nobody looks through a whole line for one)
    // Whoever thinks that they are out has to be out. To be in, which may show a name, it has to be exactly that.
    for (const text of ["!out!", "! out", "!raus bitte", "!quizstop.", "!out pls"]) expect(commandOf(text)).toBe("out");
    for (const text of ["!outfit", "!outro", "!rausch", "!raus @spammer", "out!", "!in!", "!in my car", "!dabei?"])
      expect([text, commandOf(text)]).toEqual([text, null]);
  });

  it("can be asked to be known already", () => {
    let clock = 0;
    const viewers = createViewers({ now: () => (clock += 1000) });
    viewers.hear(says("old", "good evening"), "c");
    viewers.begin();
    const only = { regulars: true };
    expect(viewers.mayVote(says("old"), "c", only)).toBe(true);
    expect(viewers.mayVote(says("sub", "B", { known: true }), "c", only)).toBe(true);
    viewers.hear(says("new"), "c");
    expect(viewers.mayVote(says("new"), "c", only)).toBe(false);
    expect(viewers.mayVote(says("new"), "c")).toBe(true);
    viewers.begin(); // (the second game of the evening)
    expect(viewers.mayVote(says("new"), "c", only)).toBe(false);
  });

  it("are new if they have turned up only after a question was put", () => {
    let clock = 1000;
    const viewers = createViewers({ now: () => clock });
    viewers.hear(says("a", "hi"), "c");
    clock = 5000;
    viewers.hear(says("a", "Queen"), "c");
    viewers.hear(says("b", "Queen"), "c");
    expect(["a", "b"].map((user) => viewers.isNew(user, 3000))).toEqual([false, true]);
    // … which nobody can say who has come later themselves
    expect(viewers.isNew("b", 500)).toBe(false);
  });

  it("are listed by their points, and equal ones share a place", () => {
    const viewers = createViewers();
    const brought = [
      { user: "a", points: 10, right: true },
      { user: "b", points: 15, right: true },
      { user: "c", points: 10, right: true },
      { user: "d", points: 5, right: false },
    ];
    for (const { user } of brought) viewers.mayVote(says(user), user === "d" ? "ben" : "anna");
    viewers.credit(brought);
    const places = () => viewers.top(4).map((v) => `${v.place} ${v.name}${v.hidden ? " hidden" : ""}`);
    expect(places()).toEqual(["1 B", "2 A", "2 C", "4 D"]);
    expect(viewers.top(4).at(-1)).toMatchObject({ user: "d", chat: "ben", points: 5 });
    // a hidden one is still there for the host, and the others move up
    viewers.hide("b");
    expect(places()).toEqual(["1 B hidden", "1 A", "1 C", "3 D"]);
    // … until the question turns out to be nonsense
    viewers.takeBack(brought);
    expect(viewers.top(3)).toEqual([]);
  });

  it("are only named if they may be", () => {
    const viewers = createViewers({ unwanted: (name) => name === "RUDE" });
    const all = ["rude", "nice", "shy", "quick"];
    for (const user of all) viewers.mayVote(says(user), "c");
    viewers.credit(all.map((user) => ({ user, points: 10, right: true })));
    viewers.hear(says("nice", "!in"), "c");
    viewers.wish(says("quick", "47"));
    const named = (names) => all.filter((user) => viewers.nameOf(user, names));
    expect(named("all")).toEqual(["nice", "shy", "quick"]);
    expect(named("asked")).toEqual(["nice", "quick"]);
    expect(named("none")).toEqual([]);
    for (const names of ["all", "asked", "none"]) {
      const seen = viewers.top(9, names).filter((v) => !v.hidden);
      expect(seen.map((v) => v.user)).toEqual(named(names));
    }
    // the host has the last word, on a name from the list as well
    expect(viewers.top(1)).toMatchObject([{ user: "rude", hidden: true }]);
    viewers.hide("rude", false);
    viewers.hide("nice");
    expect(named("all")).toEqual(["rude", "shy", "quick"]);
    // … also if that person goes and comes back, until everything about them is to be forgotten
    for (const text of ["!out", "!in"]) viewers.hear(says("nice", text), "c");
    expect(named("all")).not.toContain("nice");
    viewers.hide("nice", null);
    expect(named("all")).toContain("nice");
  });

  it("can be asked for, and forgotten", () => {
    const viewers = createViewers();
    viewers.mayVote(says("anna_99"), "c");
    expect(viewers.find("ANNA")).toMatchObject([{ user: "anna_99", name: "ANNA_99", points: 0 }]);
    expect(viewers.find("")).toEqual([]);
    viewers.forget("anna_99");
    expect(viewers.find("anna")).toEqual([]);
    // whoever is called exactly that is found among all who have something behind it
    for (const user of [...Array.from({ length: 30 }, (_, i) => `ben_${i}`), "ben"]) viewers.mayVote(says(user), "c");
    expect(viewers.find("ben")[0].user).toBe("ben");
  });

  it("are counted while they write", () => {
    let clock = 0;
    const viewers = createViewers({ now: () => clock });
    viewers.hear(says("a", "hi"), "c");
    clock = 4 * 60_000;
    viewers.hear(says("b", "hi"), "c");
    viewers.hear(says("x", "hi"), "other");
    expect(viewers.here("c")).toBe(2);
    clock = 6 * 60_000;
    expect(viewers.here("c")).toBe(1);
  });

  it("survive a reload, but not the night", () => {
    let clock = 1000;
    const viewers = createViewers({ now: () => clock });
    viewers.hear(says("b", "hi"), "c");
    clock = 2000;
    viewers.begin();
    for (const user of ["a", "b", "gone"]) viewers.mayVote(says(user), "c");
    viewers.credit([{ user: "a", points: 10, right: true }]);
    clock = 3000;
    viewers.hear(says("late", "hi"), "c");
    viewers.hear(says("gone", "!out"), "c");
    viewers.hide("a");
    const written = JSON.parse(JSON.stringify(viewers.dump()));
    // the name of somebody without points isn't written down
    expect(JSON.stringify(written)).not.toContain("B");
    const next = createViewers({ now: () => clock });
    clock += 60_000;
    expect(next.restore(written)).toBe(true);
    expect(next.top(5)).toMatchObject([{ name: "A", chat: "c", points: 10, hidden: true }]);
    expect(next.mayVote(says("gone"), "c")).toBe(false);
    // … and nobody plays for another chat now, points or not
    for (const user of ["a", "b"]) expect(next.mayVote(says(user), "other")).toBe(false);
    // somebody who was there before the show still is a regular, and nobody is new who has only been there since the start
    const all = ["b", "late", "new"];
    for (const user of all) next.hear(says(user), "c");
    expect(all.map((user) => next.isNew(user, clock - 1000))).toEqual([false, false, true]);
    expect(all.map((user) => next.mayVote(says(user), "c", { regulars: true }))).toEqual([true, false, false]);
    // … and a vote from before may earn somebody their first points, though nobody knows their name any more
    const back = createViewers({ now: () => clock });
    back.restore(written);
    back.credit([{ user: "b", points: 20, right: true }]);
    expect(back.top(5)).toMatchObject([{ name: "A" }]);
    back.mayVote(says("b"), "c");
    expect(back.top(1)).toMatchObject([{ name: "B", chat: "c", points: 20 }]);
    clock += KEPT;
    expect(createViewers({ now: () => clock }).restore(written)).toBe(false);
    for (const rubbish of [null, 5, {}, { at: "x" }, { at: clock + KEPT }]) expect(next.restore(rubbish)).toBe(false);
    expect(next.restore({ at: clock, people: [1, ["x"], ["y", { points: "9", name: 7 }]], out: "no" })).toBe(true);
    expect(next.top(5)).toEqual([]);
  });
});

describe("what a viewer earns", () => {
  const vote = (ballot, all) => all.forEach(([user, text, at, chat = "c"]) => ballot.take(says(user, text), chat, at));
  const how = { worth: () => 10, seconds: 20, delayOf: () => 5 };
  const points = (rows) => Object.fromEntries(rows.map((r) => [r.user, r.points]));

  it("is the points for being right, and more for being quick on their own screen", () => {
    const ballot = openBallot({ phase: "choice", options: ["a", "b"], correct: 1 });
    vote(ballot, [
      ["late", "B", 25_000],
      ["quick", "B", 6500],
      ["wrong", "A", 6000],
      ["middle", "B", 16_000],
    ]);
    const rows = rateViewers(ballot.people(), { ...how, phase: "choice" });
    expect(rows.map((r) => r.user)).toEqual(["quick", "middle", "late", "wrong"]);
    expect(points(rows)).toEqual({ quick: 15, middle: 13, late: 10, wrong: 0 });
    // a channel that is further behind isn't slower
    expect(points(rateViewers(ballot.people(), { ...how, phase: "choice", delayOf: () => 15 })).middle).toBe(15);
  });

  it("counts the first of three tries that is right", () => {
    const ballot = openBallot({ phase: "text", answers: ["Paris"] });
    vote(ballot, [
      ["a", "Rome", 6000],
      ["a", "Paris", 7000],
      ["b", "Rome", 6000],
    ]);
    expect(points(rateViewers(ballot.people(), { ...how, phase: "text" }))).toEqual({ a: 15, b: 0 });
  });

  it("is less for a hint that came late", () => {
    const ballot = openBallot({ phase: "buzz", answers: ["Paris"] });
    vote(ballot, [
      ["a", "Paris", 30_000],
      ["b", "Paris", 90_000],
    ]);
    const worth = (ms) => (ms < 40_000 ? 40 : 10);
    expect(points(rateViewers(ballot.people(), { ...how, phase: "buzz", worth }))).toEqual({ a: 40, b: 10 });
  });

  it("goes by place where something is guessed", () => {
    const ballot = openBallot({ phase: "number" });
    vote(
      ballot,
      Array.from({ length: 20 }, (_, i) => [`v${i}`, String(100 + i), 25_000 + i]),
    );
    const pay = points(rateViewers(ballot.people(), { ...how, phase: "number", truth: { answer: 99 } }));
    expect(Array.from({ length: 11 }, (_, i) => pay[`v${i}`])).toEqual([10, 10, 5, 5, 5, 3, 3, 3, 3, 3, 0]);
  });

  it("is everything for a perfect guess, and the earlier one of two equal ones is ahead", () => {
    const ballot = openBallot({ phase: "number" });
    vote(ballot, [
      ["a", "1969", 25_000],
      ["b", "1969", 26_000],
      ["c", "1970", 27_000],
      ["d", "1970", 25_500],
      ["e", "1980", 25_000],
      ["f", "1980", 25_000],
    ]);
    const rows = rateViewers(ballot.people(), { ...how, phase: "number", truth: { answer: 1969 } });
    expect(rows.map((r) => r.user)).toEqual(["a", "b", "d", "c", "e", "f"]);
    expect(points(rows)).toMatchObject({ a: 10, b: 10, d: 3, c: 0 });
    expect(rows.filter((r) => r.right)).toHaveLength(2);
  });

  it("goes by distance on the map and on the scale", () => {
    const map = openBallot({ phase: "map" });
    vote(map, [
      ["near", "N2", 25_000],
      ["far", "A9", 25_000],
    ]);
    const vienna = { lat: 48.2, lng: 16.4 };
    expect(points(rateViewers(map.people(), { ...how, phase: "map", truth: vienna }))).toEqual({ near: 10, far: 0 });
    const scale = openBallot({ phase: "slider" });
    vote(scale, [
      ["in", "72", 25_000],
      ["near", "85", 25_000],
      ["off", "5", 25_000],
    ]);
    const rows = rateViewers(scale.people(), { ...how, phase: "slider", truth: { answer: 70, band: 10 } });
    expect(points(rows)).toEqual({ in: 10, near: 6, off: 0 });
    expect(rows.map((r) => r.right)).toEqual([true, false, false]);
  });
});

describe("how far a stream is behind", () => {
  it("is told by the number somebody has seen", () => {
    expect(numberAt(0)).toBe(10);
    expect(numberAt(37_400)).toBe(47);
    expect(numberAt(90_000)).toBe(10);
    // seen at 37 s, five seconds late, typed in 2.4 s
    expect(delayOf(47, 37_000 + 5000 + 2400)).toBe(5);
    // … also when the numbers have started again, or have only just started
    expect(delayOf(98, 88_000 + 90_000 + 8000 + 2400)).toBe(8);
    expect(delayOf(10, 1200)).toBe(0);
    for (const other of [9, 100, 47.5, null]) expect(delayOf(other, 50_000)).toBe(null);
    expect(delayOf(47, 37_000 + 75_000)).toBe(null);
  });

  it("is the middle of what a few people say", () => {
    const meter = createMeter();
    const now = 200_000;
    const typed = (behind) => numberAt(now - 2400 - behind * 1000);
    expect(meter.take("a", typed(4), now)).toBe(true);
    meter.take("b", typed(5), now);
    expect(meter.delay).toBe(null);
    meter.take("c", typed(30), now);
    expect(meter.delay).toBeCloseTo(5.6, 0);
    expect(meter.take("d", 5, now)).toBe(false);
    expect(meter.many).toBe(3);
  });
});
