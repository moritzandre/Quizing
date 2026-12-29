import { describe, it, expect } from "vitest";
import { openBallot } from "./ballot.js";
import { beforeHearing, chatClock, seenAfter } from "./chatClock.js";
import { haversineKm } from "../model.js";

let n = 0;
const says = (user, text) => ({ user, name: user, text, words: text, key: `k${++n}` });
/** Everybody says something, one second after the other: "anna:B ben:A". */
const cast = (ballot, all, chat = "c") =>
  all.split(" ").map((one, i) => {
    const [user, text] = one.split(":");
    return ballot.take(says(user, text.replaceAll("_", " ")), chat, i * 1000);
  });

const cities = { phase: "choice", options: ["Berlin", "Munich", "Cologne"], correct: 1 };

describe("one of several options", () => {
  it("is what most have voted for, and everybody has one vote", () => {
    const ballot = openBallot(cities);
    expect(cast(ballot, "a:B b:A c:B a:B a:lol b:C")).toEqual(["new", "new", "new", "same", null, "changed"]);
    expect(ballot.tally("c")).toMatchObject({ voters: 3, value: 1, counts: [0, 2, 1], share: 2 / 3 });
  });

  it("goes to the one that was there first when there are as many votes", () => {
    const ballot = openBallot(cities);
    cast(ballot, "a:C b:A c:A d:C"); // A had two votes before C did
    expect(ballot.tally("c").value).toBe(0);
    // … and whoever changes their mind is counted from then on
    cast(ballot, "a:A d:B b:C c:C a:C");
    expect(ballot.tally("c")).toMatchObject({ value: 2, counts: [0, 1, 3] });
  });

  it("goes to the right one when there are as many votes for it, but never against more votes", () => {
    const ballot = openBallot(cities);
    cast(ballot, "a:A b:B");
    expect(ballot.tally("c").value).toBe(1);
    cast(ballot, "c:A");
    expect(ballot.tally("c").value).toBe(0);
  });

  it("is nothing without a vote", () => {
    const ballot = openBallot(cities);
    expect(ballot.tally("c")).toMatchObject({ voters: 0, value: null, counts: [0, 0, 0], share: null });
  });

  it("is counted for every chat by itself", () => {
    const ballot = openBallot(cities);
    cast(ballot, "a:B b:B", "anna");
    cast(ballot, "x:A", "ben");
    expect(ballot.tally("anna")).toMatchObject({ voters: 2, value: 1 });
    expect(ballot.tally("ben")).toMatchObject({ voters: 1, value: 0 });
  });

  it("forgets what moderators have taken back", () => {
    const ballot = openBallot(cities);
    const bad = says("troll", "A");
    ballot.take(bad, "c", 0);
    cast(ballot, "a:B b:C");
    ballot.remove({ key: bad.key });
    ballot.remove({ user: "b" });
    expect(ballot.tally("c")).toMatchObject({ voters: 1, counts: [0, 1, 0] });
    ballot.remove({ chat: "c" });
    expect(ballot.tally("c").voters).toBe(0);
  });
});

describe("guesses", () => {
  it("are the middle of the room, whatever the jokers say", () => {
    const ballot = openBallot({ phase: "number", unit: "" });
    cast(ballot, "a:1960 b:1969 c:999999999 d:1975 e:0");
    expect(ballot.tally("c").value).toBe(1969);
    cast(ballot, "f:1964"); // of an even number: something that somebody has said
    expect(ballot.tally("c").value).toBe(1964);
  });

  it("are the one of two that was there first, or two people would always guess too low", () => {
    for (const [said, value] of [
      ["a:88 b:52", 88],
      ["a:52 b:88", 52],
      ["a:10 b:88 c:52 d:90", 88],
    ]) {
      const ballot = openBallot({ phase: "number", unit: "" });
      cast(ballot, said);
      expect(ballot.tally("c").value).toBe(value);
    }
  });

  it("on the map are where the fingers are close together", () => {
    const ballot = openBallot({ phase: "map" });
    cast(ballot, "a:N2 b:M2 c:M3 d:N3 e:X9 f:A1");
    const { value } = ballot.tally("c");
    expect(haversineKm(value.lat, value.lng, 48.2, 16.4)).toBeLessThan(1200);
  });
});

describe("words", () => {
  const paris = { phase: "text", answers: ["Paris"] };

  it("are the right one if as many have said something else", () => {
    const ballot = openBallot(paris);
    cast(ballot, "a:Rome b:Madrid c:Paris d:Vienna");
    expect(ballot.tally("c")).toMatchObject({ value: "Paris", share: 1 / 4 });
    expect(ballot.tally("c").top[0]).toMatchObject({ said: "Paris", right: true });
    cast(ballot, "e:Rome");
    expect(ballot.tally("c").value).toBe("Rome");
  });

  it("are what most have said, however they have written it", () => {
    const ballot = openBallot(paris);
    expect(cast(ballot, "a:Rome b:rome! c:PARIS d:lol")).toEqual(["new", "new", "new", null]);
    expect(ballot.tally("c")).toMatchObject({
      voters: 3,
      value: "Rome",
      share: 1 / 3,
      top: [
        { said: "Rome", votes: 2, right: false },
        { said: "Paris", votes: 1, right: true },
      ],
    });
  });

  it("may be tried three times", () => {
    const ballot = openBallot(paris);
    expect(cast(ballot, "a:Rome a:Madrid a:rome a:Lisbon a:Paris")).toEqual([
      "new",
      "changed",
      "same",
      "changed",
      "same",
    ]);
    expect(ballot.tally("c")).toMatchObject({ voters: 1, share: 0 });
  });

  it("can be right after all", () => {
    const ballot = openBallot({ phase: "text", answers: ["New York City"] });
    cast(ballot, "a:NYC b:nyc c:New_York_City d:Boston");
    expect(ballot.tally("c")).toMatchObject({ value: "NYC", share: 1 / 4 });
    ballot.accept("NYC");
    expect(ballot.tally("c")).toMatchObject({ value: "New York City", share: 3 / 4 });
    cast(ballot, "e:nyc!");
    expect(ballot.tally("c").top[0]).toEqual({ said: "New York City", votes: 4, right: true, struck: false });
    // … also what looked like chatting until then, and nobody counts twice who has written it in both ways
    ballot.accept("KEKW");
    expect(cast(ballot, "f:kekw d:NYC d:kekw g:Gotham g:nyc")).toEqual(["new", "changed", "same", "new", "changed"]);
    ballot.accept("Gotham");
    expect(ballot.tally("c")).toMatchObject({ voters: 7, share: 1 });
  });

  it("have no right and wrong where nobody has said what is right", () => {
    const ballot = openBallot({ phase: "text" });
    cast(ballot, "a:Rome");
    expect(ballot.tally("c")).toMatchObject({ value: "Rome", share: null });
  });
});

describe("the buzzer", () => {
  const asked = { phase: "buzz", answers: ["Queen"] };

  it("goes to a chat when enough of its viewers agree", () => {
    const ballot = openBallot(asked);
    cast(ballot, "a:Queen b:Abba c:queen");
    expect(ballot.agreement("c", 40)).toMatchObject({ said: "Queen", votes: 2, need: 4, agreed: false, right: true });
    expect(ballot.agreement("c", 8)).toMatchObject({ need: 2, agreed: true }); // (one alone never speaks for so many)
    cast(ballot, "d:QUEEN e:queen");
    expect(ballot.agreement("c", 40)).toMatchObject({ agreed: true, since: 2000 }); // (that was the last one it took)
    for (let i = 1; i <= 40; i++) cast(ballot, `v${i}:Band${i}`); // (more of them answer than usual)
    expect(ballot.agreement("c", 12)).toMatchObject({ votes: 4, need: 5, agreed: false });
  });

  it("doesn't go to a chat that is only guessing: one of its answers is always right", () => {
    const ballot = openBallot(asked);
    cast(ballot, "a:Abba b:Queen c:Genesis d:Toto e:Queen f:Toto g:Abba h:Genesis i:Queen");
    expect(ballot.agreement("c", 12)).toMatchObject({ said: "Queen", votes: 3, need: 2, agreed: false, right: true });
    cast(ballot, "k:Queen"); // (twice as many as for anything else)
    expect(ballot.agreement("c", 12).agreed).toBe(true);
  });

  it("may go to a wrong answer, but not twice", () => {
    const ballot = openBallot(asked);
    cast(ballot, "a:Abba b:ABBA! c:Queen");
    expect(ballot.agreement("c", 12)).toMatchObject({ said: "Abba", agreed: true, right: false });
    ballot.strike("c", "abba");
    expect(ballot.agreement("c", 12)).toMatchObject({ said: "Queen", votes: 1, need: 2 });
    expect(ballot.tally("c").top).toMatchObject([
      { said: "Abba", struck: true },
      { said: "Queen", struck: false },
    ]);
  });

  it("doesn't go to people who have dropped in only just now", () => {
    const ballot = openBallot(asked);
    for (const user of ["x", "y", "z"]) ballot.take(says(user, "Queen"), "c", 0, { newcomer: true });
    expect(ballot.agreement("c", 20)).toMatchObject({ votes: 0, agreed: false });
    // … though their votes count for what they earn themselves
    expect(ballot.tally("c")).toMatchObject({ voters: 3, share: 1 });
    cast(ballot, "a:Queen b:Queen");
    expect(ballot.agreement("c", 20)).toMatchObject({ votes: 2, agreed: true });
  });

  it("goes to a very small chat as soon as somebody is right", () => {
    const ballot = openBallot(asked);
    cast(ballot, "a:Abba b:Abba");
    expect(ballot.agreement("c", 5)).toMatchObject({ said: null, votes: 0, need: 1, agreed: false, right: false });
    cast(ballot, "c:queen");
    expect(ballot.agreement("c", 5)).toMatchObject({ said: "Queen", agreed: true, right: true });
  });
});

describe("viewers who have come with a raid, in the middle of the question", () => {
  /** So many people say the same. */
  const crowd = (ballot, many, text, name, how) => {
    for (let i = 0; i < many; i++) ballot.take(says(`${name}${i}`, text), "c", 1000 + i, how);
  };
  const RAIDER = { newcomer: true, raider: true };

  it("don't outvote those who were there, but whoever types what is right helps", () => {
    const ballot = openBallot({ phase: "text", answers: ["Paris"] });
    crowd(ballot, 31, "Paris", "v");
    crowd(ballot, 9, "Rome", "w");
    const before = ballot.tally("c");
    crowd(ballot, 250, "TOM ARMY", "r", RAIDER);
    expect(ballot.tally("c")).toEqual(before);
    expect(before).toMatchObject({ voters: 40, value: "Paris", share: 31 / 40 });
    crowd(ballot, 9, "paris", "clever", RAIDER);
    expect(ballot.take(says("r0", "Paris"), "c", 9000, RAIDER)).toBe("changed"); // (… and also after their battle cry)
    expect(ballot.tally("c")).toMatchObject({ voters: 50, share: 41 / 50 });
    expect(ballot.tally("c").top.map(({ said, votes }) => `${said} ${votes}`)).toEqual(["Paris 41", "Rome 9"]);
    // how many have said something, and how many of those are at home here
    expect([ballot.voters("c"), ballot.locals("c")]).toEqual([299, 40]);
  });

  it("change nothing where every fourth of them would be right by chance", () => {
    const ballot = openBallot(cities);
    cast(ballot, "a:A b:A c:B");
    for (const [text, many] of [
      ["A", 60],
      ["B", 80],
      ["C", 60],
    ])
      crowd(ballot, many, text, text, RAIDER);
    expect(ballot.tally("c")).toMatchObject({ voters: 3, value: 0, counts: [2, 1, 0], share: 1 / 3 });
  });

  it("don't move the guess in the middle either", () => {
    const ballot = openBallot({ phase: "number", unit: "" });
    cast(ballot, "a:1960 b:1969 c:1975");
    crowd(ballot, 50, "1", "r", RAIDER);
    expect(ballot.tally("c")).toMatchObject({ voters: 3, value: 1969 });
  });

  it("are the chat, if nobody else has said anything", () => {
    const ballot = openBallot(cities);
    crowd(ballot, 3, "C", "r", RAIDER);
    crowd(ballot, 2, "B", "s", RAIDER);
    expect(ballot.tally("c")).toMatchObject({ voters: 5, value: 2 });
    cast(ballot, "anna:B");
    expect(ballot.tally("c")).toMatchObject({ voters: 1, value: 1 });
  });

  it("get their own points for what is right, and take nobody's place with a guess", () => {
    const whose = (ballot) => ballot.people().map(({ user }) => user);
    const choice = openBallot(cities);
    cast(choice, "anna:A");
    crowd(choice, 1, "B", "right", RAIDER);
    crowd(choice, 1, "C", "wrong", RAIDER);
    expect(whose(choice)).toEqual(["anna", "right0"]);
    const guess = openBallot({ phase: "number", unit: "" });
    cast(guess, "anna:1960");
    crowd(guess, 5, "1961", "r", RAIDER);
    expect(whose(guess)).toEqual(["anna"]);
  });

  it("are still the ones who have just come when the page has been loaded again", () => {
    const ballot = openBallot({ phase: "text", answers: ["Paris"] });
    crowd(ballot, 4, "Paris", "v");
    crowd(ballot, 9, "TOM ARMY", "r", RAIDER);
    const { asked, saved } = JSON.parse(JSON.stringify({ asked: ballot.asked, saved: ballot.dump() }));
    const again = openBallot(asked, saved);
    expect(again.tally("c")).toEqual(ballot.tally("c"));
    expect(again.tally("c").value).toBe("Paris");
    // (what was written down before there were raids knows of none)
    const old = { ...saved, votes: saved.votes.map((row) => row.slice(0, 4)) };
    expect(openBallot(asked, old).tally("c")).toMatchObject({ voters: 13 });
  });
});

describe("a reload of the page", () => {
  it("costs nobody their vote, and writes no names down", () => {
    const ballot = openBallot({ phase: "buzz", answers: ["Queen"] });
    cast(ballot, "anna:Abba ben:Genesis anna:queen cleo:Abba", "mira");
    ballot.take(says("newbie", "queen"), "mira", 5000, { newcomer: true });
    ballot.strike("mira", "Abba");
    ballot.accept("Genesis");
    const written = JSON.stringify({ asked: ballot.asked, saved: ballot.dump() });
    const { asked, saved } = JSON.parse(written);
    const again = openBallot(asked, saved);
    expect(again.tally("mira")).toEqual(ballot.tally("mira"));
    expect(again.agreement("mira", 20)).toEqual(ballot.agreement("mira", 20));
    expect(again.agreement("mira", 20)).toMatchObject({ said: "Queen", votes: 2 });
    expect(again.take(says("anna", "ABBA"), "mira", 9000)).toBe("same");
    ballot.take({ ...says("id-7", "queen"), name: "Kaffeefuchs" }, "mira", 0);
    expect(JSON.stringify(ballot.dump())).not.toContain("Kaffee");
  });
});

describe("the chat's clock", () => {
  it("gives the viewers a time of their own", () => {
    const clock = chatClock("choice", { delays: [5] });
    expect(clock.seconds).toBe(12);
    expect(clock.opens(5)).toBe(3500);
    expect(clock.closes(5)).toBe(19_000);
    expect(clock.ends).toBe(19_000);
  });

  it("ends together with the table's timer, if that is long enough", () => {
    const clock = chatClock("choice", { timer: 30, delays: [5] });
    expect(clock.seconds).toBe(23);
    expect(clock.ends).toBe(30_000);
    expect(chatClock("text", { timer: 10, delays: [5] }).seconds).toBe(15);
    expect(chatClock("text", { timer: 3600, delays: [5] }).seconds).toBe(600); // (no picture counts down from more)
  });

  it("waits for the slowest chat, and closes every one in its own time", () => {
    const clock = chatClock("choice", { delays: [2, 10] });
    expect(clock.closes(2)).toBeCloseTo(14_800);
    expect(clock.closes(10)).toBe(26_000);
    expect(clock.ends).toBe(26_000);
  });

  it("knows what nobody can have seen or heard yet", () => {
    expect(seenAfter(6)).toBe(4000);
    expect(beforeHearing(8000, 6)).toBe(13_000);
  });
});
