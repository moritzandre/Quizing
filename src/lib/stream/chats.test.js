import { describe, expect, it } from "vitest";
import { createConductor } from "./chats.js";
import { numberAt } from "./delay.js";
import { loadNameFilter } from "./names.js";
import { clockAt } from "./paperClock.js";
import { showHost, showLive, showNames, showState } from "./payload.js";

const MODES = { emotesOnly: false, subsOnly: false, followers: -1, slow: 0, unique: false };
let written = 0;

/**
 * A show whose clock, whose chats and whose table are ours. A stream is 6 seconds behind, as long as nobody says
 * otherwise: at a question with options its viewers vote from 4 s until 20.4 s after it was put.
 */
async function open({ chats = ["mia"], settings = {}, clock = clockAt(1_800_000_000_000), tab = { kept: null } } = {}) {
  const read = new Set();
  let on = null;
  const openChat = (logins, news) => {
    on = news;
    const add = (login) => {
      read.add(login);
      on.channel(login, { state: "on", id: `room-${login}`, ...MODES });
    };
    on.link("connecting");
    logins.forEach(add);
    on.link("on");
    return { add, drop: (login) => read.delete(login), close: () => read.clear() };
  };
  const table = { buzzes: [], free: true };
  const show = createConductor(
    {
      onBuzz: (press) => table.free && !!table.buzzes.push(press),
      memory: { read: () => JSON.parse(tab.kept), write: (value) => (tab.kept = value && JSON.stringify(value)) },
      settings: { names: "all", ...settings },
    },
    { openChat, now: clock.now, every: clock.every, random: () => 0.5 },
  );
  const cast = (...logins) =>
    show.cast(logins.map((login) => ({ id: `chat:${login}`, login, name: `${login}'s chat`, color: "#6366f1" })));
  if (chats.length) cast(...chats);
  await loadNameFilter();
  return {
    ...{ show, clock, tab, table, read, cast },
    pass: clock.pass,
    news: (what, ...about) => on[what](...about),
    /** Everybody says something: "anna:B ben:A". (Anna's id is anna, her name is ANNA.) */
    say(all, login = "mia", more = {}) {
      for (const [user, text] of all.split(" ").map((one) => one.split(":"))) {
        const [key, words] = [`m${++written}`, text.replaceAll("_", " ")];
        const who = { user, name: user.toUpperCase(), bot: false, known: false };
        on.message({ key, ...who, room: `room-${login}`, home: `room-${login}`, text: words, words, ...more });
      }
    },
  };
}

const city = { q: "Which one lies on the Rhine?", options: ["Berlin", "Munich", "Cologne"], correct: 2, points: 10 };
const river = { q: "And on the Danube?", options: ["Bonn", "Ulm", "Kiel"], correct: 1, points: 10 };
const choice = { type: "choice", questions: [city, river] };
const typed = { type: "typeit", questions: [{ q: "Capital of France?", answer: "Paris", points: 10 }] };
const song = { type: "classic", questions: [{ q: "Who sang that?", a: "Queen", points: 10 }] };
/** The game puts a question. */
const ask = (show, key, round, qi = 0) => {
  const q = round.questions[qi];
  show.ask(key, { round, q, qi, options: q.options, timer: 0, points: q.points, lang: "en" });
};
/** So many of them write the same. */
const crowd = (many, text, name = "v") => Array.from({ length: many }, (_, i) => `${name}${i}:${text}`).join(" ");

describe("the chats of a show", () => {
  it("are read for as long as they play", async () => {
    const { show, cast, read, news } = await open();
    cast("mia", "tom");
    expect([...read]).toEqual(["mia", "tom"]);
    expect(show.get()).toMatchObject({
      link: "on",
      channels: { tom: { state: "on", slow: 0, delay: 6, measured: 0 } },
    });
    news("channel", "tom", { state: "on", slow: 30 });
    news("link", "lost");
    cast("tom");
    expect([...read]).toEqual(["tom"]);
    expect(show.get()).toMatchObject({ link: "lost", channels: { tom: { slow: 30 } } });
    expect(show.get().channels.mia).toBeUndefined();
    ask(show, "g/0-0", choice);
    cast(); // (nobody plays any more, not even in the middle of a question)
    expect([...read]).toEqual([]);
    expect(show.get()).toMatchObject({ link: "off", live: null });
  });

  it("play once, however often and whatever they are called", async () => {
    const { show, cast, pass, say } = await open();
    const odd = ["constructor", "__proto__"]; // (every object has something of its own under these)
    cast("mia", ...odd, "mia");
    const delays = () => Object.values(show.get().channels).map(({ delay }) => delay);
    expect(delays()).toEqual([6, 6, 6]);
    show.setDelay("__proto__", 3);
    expect(delays()).toEqual([6, 6, 3]);
    ask(show, "g/0-0", choice);
    pass(6);
    for (const login of ["mia", ...odd]) say(`${login}-fan:C`, login);
    pass(1);
    expect(show.get().live).toMatchObject({ voters: 3, chats: [{ voters: 1 }, { voters: 1 }, { voters: 1 }] });
  });

  it("don't count what streamers, bots and people from next door write", async () => {
    const { show, pass, say } = await open({ chats: ["mia", "tom"] });
    ask(show, "g/0-0", choice);
    pass(6);
    say("room-tom:A"); // (that is Tom himself)
    say("nightbot:A", "mia", { bot: true });
    say("kim:A", "mia", { home: "room-somebody_else" });
    say("anna:C");
    say("anna:A", "tom"); // (nobody plays for two chats)
    pass(5);
    expect(show.get().aux.chats.map((chat) => [chat.voters, chat.here])).toEqual([
      [1, 0],
      [0, 1], // (that is where she has written last)
    ]);
    show.over("g/0-0", { counts: true });
    expect(show.get().live.chats[0].counts).toEqual([0, 0, 1]);
  });

  it("show their streamer that they can be heard, without making a viewer of them", async () => {
    const { show, pass, say } = await open({ chats: ["mia", "tom"] });
    const heard = () => Object.values(show.get().channels).map(({ tried, here }) => `${tried} ${here}`);
    say("room-tom:hello"); // (Tom has dropped in at Mia's)
    pass(5);
    expect(heard()).toEqual(["false 0", "false 0"]);
    say("room-mia:testing,_testing");
    pass(0.25);
    expect(heard()).toEqual(["true 0", "false 0"]);
    pass(5);
    expect(heard()).toEqual(["true 0", "false 0"]);
  });

  it("can be asked to leave the game to those who were there before the start", async () => {
    const { show, pass, say } = await open({ settings: { regulars: true } });
    say("anna:hi");
    show.rehearse(true); // (trying it out is no start)
    show.begin();
    ask(show, "trial/0-0", choice);
    show.drop("trial/0-0");
    show.rehearse(false);
    pass(5);
    say("ben:good_evening");
    pass(5);
    show.begin();
    pass(1);
    say("cleo:hi"); // (that is too late)
    ask(show, "g/0-0", choice);
    pass(6);
    say("anna:C ben:C cleo:C");
    say("dora:C", "mia", { known: true }); // (a subscriber has been there for long)
    pass(1);
    expect(show.get().live.voters).toBe(3);
  });

  it("measure themselves how far they are behind, before the start", async () => {
    const { show, clock, pass, say, cast } = await open({ settings: { names: "asked" } });
    const seen = (behind) => String(numberAt(clock.now() - 2400 - behind * 1000));
    say(`x:${seen(9)} y:${seen(9)} z:${seen(9)}`); // (there is no number in the picture yet)
    show.cover("soon");
    say(`anna:${seen(4)}`);
    pass(1);
    expect(show.get().channels.mia).toMatchObject({ delay: 6, measured: 1 }); // (one alone may be wrong)
    say(`ben:${seen(4)} cleo:${seen(5)} dora:hi`);
    pass(1);
    const { delay, measured } = show.get().channels.mia;
    expect([Math.floor(delay), measured]).toEqual([4, 3]);
    show.setDelay("mia", 11);
    expect(show.get()).toMatchObject({ settings: { delays: { mia: 11 } }, channels: { mia: { delay: 11 } } });
    expect(show.get().aux.chats).toMatchObject([{ delay: 11, byHand: true }]); // (all the panels say so)
    show.setDelay("mia", null);
    expect(show.get()).toMatchObject({ settings: { delays: {} }, channels: { mia: { delay } } });
    expect(show.get().aux.chats).toMatchObject([{ delay, byHand: false }]);
    // when one of them wants to be forgotten, what they have found out stays, but nobody knows any more who it was
    say("ben:!out");
    pass(1);
    expect(show.get().channels.mia).toMatchObject({ delay, measured: 3 });
    say(`emil:${seen(9)} fred:${seen(9)} gina:${seen(9)}`);
    cast();
    cast("mia"); // (they were away for a moment)
    expect(Math.floor(show.get().channels.mia.delay)).toBe(9);
    // whoever has typed it may be named from now on
    show.cover(null);
    ask(show, "g/0-0", choice);
    pass(9);
    say("anna:C ben:C dora:C");
    show.over("g/0-0", { counts: true });
    expect(show.get().names.mine.map(({ name }) => name)).toEqual(["ANNA"]);
  });

  it("get more time if one or two of them say that they need it, although it takes three to be sure", async () => {
    const { show, clock, pass, say } = await open();
    const seen = (behind) => String(numberAt(clock.now() - 2400 - behind * 1000));
    const behind = (said) => {
      say(said);
      pass(1);
      const { delay, measured } = show.get().channels.mia;
      return [Math.floor(delay), measured];
    };
    show.cover("soon");
    expect(behind(`anna:${seen(50)}`)).toEqual([20, 1]); // (or she is joking)
    expect(behind(`ben:${seen(14)}`)).toEqual([14, 2]);
    expect(behind(`cleo:${seen(14)}`)).toEqual([14, 3]);
  });

  it("only name who has typed the number if it said so when they did", async () => {
    const { show, clock, pass, say } = await open({ settings: { names: "none" } });
    show.cover("soon");
    say(`anna:${numberAt(clock.now() - 6400)}`);
    show.set({ names: "asked" });
    say(`ben:${numberAt(clock.now() - 6400)}`);
    show.cover(null);
    ask(show, "g/0-0", choice);
    pass(9);
    say("anna:C ben:C");
    show.over("g/0-0", { counts: true });
    expect(show.get()).toMatchObject({ channels: { mia: { measured: 2 } }, names: { mine: [{ name: "BEN" }] } });
    expect(show.get().names.mine).toHaveLength(1);
  });

  it("don't take everything for the number that has one in it", async () => {
    const { show, clock, pass, say } = await open({ settings: { names: "asked" } });
    show.cover("soon");
    const number = numberAt(clock.now() - 6400);
    for (const said of ["min", "minuten?", "euro", "jahre", "%"]) say(`anna:${number}_${said}`);
    pass(1);
    expect(show.get().channels.mia).toMatchObject({ measured: 0 });
    say(`ben:${number}! cleo:#${number}`);
    pass(1);
    expect(show.get().channels.mia).toMatchObject({ measured: 2 });
  });

  it("believe the many who have measured it, not a few who come when one of those has left", async () => {
    const { show, clock, pass, say } = await open();
    const seen = (behind) => String(numberAt(clock.now() - 2400 - behind * 1000));
    show.cover("soon");
    for (const user of "abcdef") say(`${user}:${seen(4)}`);
    say(`a:!out x:${seen(50)} y:${seen(50)} z:${seen(50)} z:!out`);
    pass(1);
    const { delay, measured } = show.get().channels.mia;
    expect([Math.floor(delay), measured]).toEqual([4, 6]);
  });

  it("don't measure anything with what they answer, whatever lies over the question", async () => {
    const { show, clock, pass, say } = await open({ settings: { names: "asked" } });
    const answer = numberAt(clock.now() - 5000);
    ask(show, "g/0-0", { type: "number", questions: [{ q: "How many sheep?", answer, points: 10 }] });
    show.cover("soon");
    for (const user of ["anna", "ben", "cleo"]) say(`${user}:${answer}`);
    pass(6);
    expect(show.get()).toMatchObject({ channels: { mia: { delay: 6, measured: 0 } }, names: { mine: [], first: [] } });
  });
});

describe("a question in front of an audience", () => {
  it("is told from the first vote to the last, and gives nothing away before the answer is out", async () => {
    const { show, pass, say } = await open({ chats: ["mia", "tom"] });
    ask(show, "g/0-0", choice);
    expect(show.get()).toMatchObject({
      key: "g/0-0",
      live: { ask: { phase: "choice", signs: ["A", "B", "C"] }, clock: { secs: 12, left: 12, run: true }, voters: 0 },
    });
    pass(6);
    say("anna:C ben:C cleo:A");
    say("tim:B", "tom");
    pass(10);
    const { live, aux, ready } = show.get();
    expect(live).toMatchObject({ voters: 4, late: 0, chats: [{ voters: 3 }, { voters: 1 }] });
    for (const chat of live.chats) expect(chat).toMatchObject({ value: null, share: null, counts: null, right: null });
    expect(ready).toEqual({});
    // what is told passes the checks of the room as it is
    expect(showLive(live)).toEqual(live);
    expect(showHost(aux)).toMatchObject(aux);

    expect(show.left("g/0-0")).toBe(4400);
    pass(4.5);
    expect(show.left("g/0-0")).toBe(0);
    expect(show.get().ready["g/0-0"]).toMatchObject({ answers: { "chat:mia": 2, "chat:tom": 1 }, crowd: null });
    show.over("g/0-0", { counts: true });
    expect(show.get().live).toMatchObject({
      clock: null,
      chats: [
        { id: "chat:mia", value: 2, share: 2 / 3, counts: [1, 0, 2], right: true },
        { id: "chat:tom", value: 1, share: 0, counts: [0, 1, 0], right: false },
      ],
    });
    expect(showLive(show.get().live)).toEqual(show.get().live);
    // … and until the next one is put it is still there
    ask(show, "g/0-1", choice, 1);
    expect(show.get().live).toMatchObject({ ask: { signs: ["1", "2", "3"] }, voters: 0 });
    show.drop("g/0-1");
    expect(show.get()).toMatchObject({ key: null, live: null, ready: { "g/0-0": {} } });
  });

  it("tells nobody more than once a second while people vote", async () => {
    const { show, pass, say } = await open();
    ask(show, "g/0-0", choice);
    pass(5);
    let told = 0;
    const stop = show.subscribe(() => (told += 1));
    for (let i = 0; i < 40; i++) {
      say(`a${i}:C b${i}:A c${i}:lol`);
      pass(0.25);
    }
    expect(told).toBeLessThanOrEqual(10);
    expect(told).toBeGreaterThan(7);
    pass(6);
    const now = show.get();
    told = 0;
    // whatever is said twice, or changes nothing, isn't news
    pass(3);
    ask(show, "g/0-0", choice);
    show.set({ names: "all" });
    show.worth("g/0-0", 10);
    pass(3);
    expect(show.get()).toBe(now);
    stop(); // (that was enough)
    show.drop("g/0-0");
    expect(show.get().live).toBeNull();
    expect(told).toBe(0);
  });

  it("says how much time is left, also when nobody votes", async () => {
    const { show, pass } = await open();
    ask(show, "g/0-0", choice);
    for (const left of [9, 6, 3, 0]) {
      pass(3);
      const { live, aux } = show.get();
      expect(Math.abs(live.clock.left - left)).toBeLessThanOrEqual(1);
      expect(Math.abs(aux.chats[0].left - (left + 8.4) * 1000)).toBeLessThanOrEqual(1000);
    }
    pass(9);
    expect(show.get()).toMatchObject({ live: { clock: { left: 0, run: false } }, aux: { chats: [{ left: 0 }] } });
  });

  it("stays open while the next one is put, and waits for its answer", async () => {
    const { show, pass, say } = await open();
    ask(show, "g/0-0", typed);
    pass(16);
    show.worth("g/0-0", 10);
    ask(show, "g/0-1", choice, 1); // (a pub-quiz round goes on at once)
    pass(5);
    say("anna:Paris ben:2");
    pass(20);
    expect(show.get().ready).toMatchObject({
      "g/0-0": { answers: { "chat:mia": "Paris" } },
      "g/0-1": { answers: { "chat:mia": 1 } },
    });
    // then all of them are looked at once more, one by one, and nobody asks them again
    show.over("g/0-0", { counts: true });
    expect(show.get()).toMatchObject({ key: "g/0-0", names: { first: [{ name: "ANNA" }] } });
    show.over("g/0-1", { counts: true });
    expect(show.get()).toMatchObject({ key: "g/0-1", names: { first: [{ name: "BEN" }] } });
    // (what somebody has answered is only known until the next answer is out)
    expect(Object.keys(show.get().ready)).toEqual(["g/0-1"]);
  });

  it("begins once more if somebody goes back to it", async () => {
    const { show, pass, say } = await open();
    const askAnew = () => {
      ask(show, "g/0-0", choice);
      expect(show.get().live).toMatchObject({ clock: { left: 12, run: true }, voters: 0 });
      expect(show.get().ready["g/0-0"]).toBeUndefined();
    };
    for (const text of ["C", "A"]) {
      askAnew();
      pass(6);
      say(`anna:${text}`);
      pass(15);
      show.over("g/0-0", { counts: true });
      expect(show.get().live.chats[0]).toMatchObject({ voters: 1, right: text === "C" });
    }
    // … also if its answer has never come out, because a pub-quiz round was broken off
    for (const qi of [0, 1]) {
      if (qi) ask(show, "g/0-1", choice, qi);
      else askAnew();
      pass(21);
    }
    askAnew();
    pass(2);
    ask(show, "g/0-0", choice); // (said twice)
    expect(show.get().live.clock.left).toBe(10);
    // another game may come in the same show
    show.begin();
    expect(show.get()).toMatchObject({ key: null, live: null, names: { mine: [{ points: 15 }], first: [] } });
    expect(show.get().ready).toEqual({});
    pass(6);
    expect(show.get().names.picture).toMatchObject({ qKey: "", first: [] });
    show.rehearse(true);
    expect(show.get().live).toBeNull();
  });

  it("is forgotten if the game goes on without its answer", async () => {
    const { show, pass, say } = await open();
    ask(show, "g/0-0", song); // (at the buzzer nothing ends by itself)
    pass(6);
    ask(show, "g/0-1", typed);
    pass(6);
    say("anna:Rome ben:Paris");
    pass(18);
    expect(show.get().ready["g/0-1"].voters).toEqual({ "chat:mia": 2 });
    ask(show, "another/0-0", choice); // … and nobody has said that this is another game
    pass(21);
    expect(Object.keys(show.get().ready)).toEqual(["another/0-0"]);
  });

  it("is over when the computer wakes up again", async () => {
    const { show, clock, pass, say } = await open();
    ask(show, "g/0-0", choice);
    pass(6);
    say("anna:C");
    clock.skip(3600);
    expect([show.left("g/0-0") > 0, show.get().ready]).toEqual([true, {}]); // (nobody has counted the votes yet)
    pass(0.25);
    expect(show.get().ready["g/0-0"].answers).toEqual({ "chat:mia": 2 });
    ask(show, "g/0-1", choice, 1);
    clock.skip(-3600); // … and somebody puts its clock right
    pass(2);
    show.close("g/0-1");
    expect(show.get().ready["g/0-1"].answers).toEqual({});
    ask(show, "g/0-2", choice);
    pass(6);
    say("anna:C");
    pass(1);
    expect(show.get().live.voters).toBe(1);
  });

  it("doesn't wait for chats that nobody can read", async () => {
    const { show, pass, news } = await open({ chats: ["mia", "tom"] });
    ask(show, "g/0-0", choice);
    news("channel", "mia", { state: "suspended" });
    news("channel", "tom", { state: "missing" });
    pass(0.25);
    expect(show.left("g/0-0")).toBe(0);
    news("channel", "tom", { state: "on" });
    ask(show, "g/0-1", choice, 1);
    expect(show.left("g/0-1")).toBeGreaterThan(0);
    news("link", "refused");
    pass(0.25);
    expect(show.left("g/0-1")).toBe(0);
  });

  it("waits neither for a chat that has been cut off nor for one that has only just come", async () => {
    const { show, pass, say, news, cast } = await open({ chats: ["mia", "tom"] });
    ask(show, "g/0-0", choice);
    pass(6);
    say("anna:C");
    say("tim:C", "tom");
    cast("mia", "tom", "kim");
    say("kai:C", "kim");
    news("link", "lost");
    pass(3);
    news("link", "on"); // (nobody has noticed)
    expect(show.get().ready).toEqual({});
    pass(3);
    expect(show.left("g/0-0")).toBeGreaterThan(0);
    cast("mia", "kim"); // Tom's chat sits out from now on
    pass(9);
    expect(show.get().ready["g/0-0"].answers).toEqual({ "chat:mia": 2 });
    ask(show, "g/0-1", choice, 1);
    pass(1);
    cast("mia", "kim", "leo"); // (his viewers haven't missed anything)
    pass(5);
    say("kai:2", "kim");
    say("lea:1", "leo");
    news("link", "lost");
    pass(3);
    news("link", "lost"); // (once more in vain)
    pass(2.5);
    expect(show.get().ready["g/0-1"].answers).toEqual({}); // (and that isn't the same as being wrong)
    news("link", "on");
    pass(9);
    expect(show.get().ready["g/0-1"].answers).toEqual({ "chat:kim": 1, "chat:leo": 0 });
  });

  it("can turn out to have more than one right answer, or none", async () => {
    const { show, pass, say } = await open();
    ask(show, "g/0-0", typed);
    pass(8);
    say("anna:Lutetia ben:lutetia! cleo:paris");
    pass(20);
    const before = show.get().ready["g/0-0"];
    expect(before.answers).toEqual({});
    show.over("g/0-0", { counts: true });
    const points = () => show.get().names.mine.map((one) => `${one.name} ${one.points}`);
    expect(points()).toEqual(["CLEO 15"]);
    show.accept("g/0-0", " Lutetia ");
    expect(show.get().ready["g/0-0"]).not.toBe(before);
    expect(show.get().ready["g/0-0"]).toMatchObject({ answers: { "chat:mia": "Paris" }, right: { "chat:mia": 1 } });
    expect(points()).toEqual(["ANNA 15", "BEN 15", "CLEO 15"]);
    show.over("g/0-0", { counts: true }); // (said twice)
    expect(points()).toHaveLength(3);
    const told = () => {
      const { aux, live } = show.get(); // (every panel goes by the one, every picture by the other)
      return [aux.qKey, aux.struck, live.struck];
    };
    expect(told()).toEqual(["0-0", false, false]);
    show.over("g/0-0", { counts: false });
    show.over("g/0-0", { counts: true });
    expect(points()).toEqual([]);
    expect(told()).toEqual(["0-0", true, true]);
    ask(show, "g/0-1", choice);
    expect(told()).toEqual(["0-1", false, false]);
  });

  it("says how many came too late, to the panel as well", async () => {
    const { show, pass, say } = await open();
    ask(show, "g/0-0", choice);
    pass(6);
    say("anna:C");
    pass(20);
    show.over("g/0-0", { counts: true });
    say("ben:C cleo:A");
    pass(1);
    expect(show.get()).toMatchObject({ live: { voters: 1, late: 2 }, aux: { late: 2 } });
    ask(show, "g/0-1", choice, 1);
    expect(show.get().aux.late).toBe(0);
  });

  it("goes by the crowd where opinions are asked", async () => {
    const { show, pass, say } = await open({ chats: ["mia", "tom"] });
    ask(show, "g/0-0", { type: "crowdsays", questions: [{ q: "Tea or coffee?", options: ["Tea", "Coffee"] }] });
    pass(6);
    say("anna:coffee ben:B cleo:A");
    say("tim:2", "tom");
    pass(20);
    expect(show.get().ready["g/0-0"]).toMatchObject({ answers: {}, crowd: [1, 3] });
    show.over("g/0-0", { counts: true });
    expect(show.get()).toMatchObject({ live: { chats: [{ value: 1, right: null }, {}] }, names: { mine: [] } });
  });
});

describe("a chat at the buzzer", () => {
  const free = (out = [], fresh = 1) => ({ by: null, out, fresh });
  /** A question that so many of a chat type something to, and that is over after so many seconds more. */
  const typeIt = ({ show, pass, say }, key, many, secs = 30) => {
    ask(show, key, typed);
    pass(6);
    if (many) say(crowd(many, "Rome"));
    pass(secs);
    show.over(key, { counts: true });
  };
  /** A song that so many of them know. @returns {number} how often the chat has pressed */
  const sing = ({ show, pass, say, table }, key, many) => {
    table.buzzes = [];
    ask(show, key, song);
    show.buzzer(key, free());
    pass(6);
    say(crowd(many, "queen"));
    pass(1);
    show.over(key, { counts: true });
    return table.buzzes.length;
  };

  it("presses as soon as it has the answer, and again if that was too early", async () => {
    const { show, pass, say, table } = await open();
    say("anna:hi ben:hello");
    pass(1);
    ask(show, "g/0-0", song);
    show.buzzer("g/0-0", free());
    pass(6);
    table.free = false;
    say("anna:Abba ben:queen");
    pass(0.5);
    expect(table.buzzes).toEqual([]);
    table.free = true;
    pass(1);
    expect(table.buzzes).toEqual([{ id: "chat:mia", login: "mia", said: "Queen", worth: 10, delay: 6 }]);
    show.buzzer("g/0-0", { by: "chat:mia", out: [], fresh: 1 });
    pass(10);
    show.over("g/0-0", { counts: true });
    expect(show.get().live).toMatchObject({ clock: null, chats: [{ value: "Queen", right: true, share: 1 / 2 }] });
    expect(show.get().names.mine).toMatchObject([{ name: "BEN", place: 1 }]);
    expect(table.buzzes).toHaveLength(1);
  });

  it("counts everybody at the first question, whether they have written something before or not", async () => {
    for (const said of ["anna:Abba ben:queen cara:queen", `${crowd(28, "queen")} ${crowd(12, "Abba", "w")}`]) {
      const { show, pass, say, table } = await open();
      ask(show, "g/0-0", song);
      show.buzzer("g/0-0", free());
      pass(6);
      say(said);
      pass(1);
      expect(table.buzzes).toHaveLength(1);
    }
  });

  it("goes by how many usually answer", async () => {
    const before = await open();
    // before anybody has answered anything: a part of those who are there
    before.say(crowd(60, "hi"));
    before.pass(5);
    expect([sing(before, "g/0-0", 1), sing(before, "g/0-1", 2)]).toEqual([0, 1]);
    // (that hardly anybody has something to say to three of them doesn't make it a small chat)
    for (const [i, many] of [40, 40, 2, 2, 2].entries()) typeIt(before, `g/1-${i}`, many);
    before.show.close(); // (which is still known when the page has been loaded again)
    const at = await open({ ...before, chats: [] });
    expect([sing(at, "g/2-0", 3), sing(at, "g/2-1", 4)]).toEqual([0, 1]);
  });

  it("is as big after a question that was over quickly as after a long one", async () => {
    for (const [many, secs] of [
      [6, 9], // (the others were still typing)
      [8, 30],
    ]) {
      const at = await open();
      typeIt(at, "g/0-0", many, secs);
      expect([sing(at, "g/0-1", 1), sing(at, "g/0-2", 2)]).toEqual([0, 1]);
    }
  });

  it("isn't taken for a big one because a crowd has answered once", async () => {
    const at = await open();
    typeIt(at, "g/0-0", 3);
    at.say(crowd(40, "hi"));
    at.pass(5);
    typeIt(at, "g/0-1", 40);
    at.show.over("g/0-1", { counts: false }); // (the host takes that question back)
    ask(at.show, "g/0-2", choice);
    at.pass(6);
    at.say(crowd(40, "A")); // (many more can choose a letter than know a word)
    at.pass(20);
    at.show.over("g/0-2", { counts: true });
    typeIt(at, "g/0-3", 3);
    expect(sing(at, "g/0-4", 1)).toBe(1);
  });

  it("isn't taken for a small one because it had no time to answer, or couldn't be heard", async () => {
    const at = await open();
    const { show, pass, news } = at;
    typeIt(at, "g/0-0", 40);
    for (const i of [0, 1, 2, 3]) {
      ask(show, `g/1-${i}`, song);
      show.buzzer(`g/1-${i}`, free());
      pass(5);
      show.buzzer(`g/1-${i}`, { by: "tom", out: [], fresh: 1 }); // (somebody at the table is quick, and talks for long)
      pass(30);
      show.over(`g/1-${i}`, { counts: true });
    }
    news("link", "lost");
    for (const i of [0, 1, 2, 3]) typeIt(at, `g/2-${i}`, 0);
    news("link", "on");
    pass(1);
    expect([sing(at, "g/3-0", 3), sing(at, "g/3-1", 4)]).toEqual([0, 1]);
  });

  it("isn't a small one any more as soon as many have answered", async () => {
    const at = await open();
    typeIt(at, "g/0-0", 3);
    at.say(crowd(40, "hi")); // (more and more people come)
    at.pass(5);
    ask(at.show, "g/0-1", song);
    at.show.buzzer("g/0-1", free());
    at.pass(6);
    at.say("v1:queen");
    at.pass(1);
    expect(at.table.buzzes).toHaveLength(1); // (it had been three of them until now)
    at.say(crowd(40, "Abba"));
    at.pass(1);
    at.show.over("g/0-1", { counts: true });
    expect(sing(at, "g/0-2", 1)).toBe(0);
  });

  it("gets neither help nor harm from strangers who have only just dropped in", async () => {
    const at = await open();
    const { show, pass, say, table } = at;
    typeIt(at, "g/0-0", 40);
    ask(show, "g/0-1", song);
    show.buzzer("g/0-1", free());
    pass(6);
    say(crowd(9, "queen", "stranger"));
    say(crowd(3, "queen"));
    pass(1);
    expect(table.buzzes).toEqual([]);
    say(crowd(500, "ANNA_ARMY", "raider")); // (a whole channel, with its battle cry)
    pass(20);
    say(crowd(4, "queen"));
    pass(1);
    expect(table.buzzes).toHaveLength(1);
    show.over("g/0-1", { counts: true });
    expect([sing(at, "g/0-2", 3), sing(at, "g/0-3", 4)]).toEqual([0, 1]); // … also when they have gone again
  });

  it("… also when the page has been loaded again meanwhile", async () => {
    const before = await open();
    typeIt(before, "g/0-0", 12);
    before.show.close();
    const { show, pass, say, table } = await open({ ...before, chats: [] });
    pass(1);
    ask(show, "g/0-1", song);
    show.buzzer("g/0-1", free());
    pass(6);
    say(crowd(200, "queen", "raider"));
    pass(1);
    expect(table.buzzes).toEqual([]);
    say(crowd(12, "queen"));
    pass(1);
    expect(table.buzzes).toHaveLength(1);
  });

  it("goes to the chat that had the answer first on its own screens, if several had to wait", async () => {
    const { show, pass, say, table } = await open({ chats: ["mia", "tom"], settings: { delays: { mia: 2, tom: 8 } } });
    say("anna:hi");
    say("tim:hi", "tom");
    pass(1);
    ask(show, "g/0-0", song);
    show.buzzer("g/0-0", free());
    table.free = false;
    pass(8);
    say("anna:Queen");
    pass(0.5);
    say("tim:Queen", "tom"); // (half a second later, but Tom's viewers see everything six seconds after the others)
    pass(2);
    table.free = true;
    pass(1);
    expect(table.buzzes.map(({ login }) => login)).toEqual(["tom"]);
  });
});

describe("a raid", () => {
  const TOM = { user: "id-tom", login: "tom_live", name: "Tom", many: 250 };
  /** Mia's chat has said something, and then somebody sends all their viewers over. */
  const raided = async (round, own, { key = "g/0-0", more, before, ...how } = {}) => {
    const at = await open(how);
    if (before) at.say(before);
    at.pass(1);
    ask(at.show, key, round);
    at.pass(6);
    at.say(own);
    at.pass(1);
    at.news("raid", "mia", { ...TOM, ...more });
    at.pass(0.25);
    return at;
  };
  const result = ({ show }, key = "g/0-0") => {
    show.over(key, { counts: true });
    return show.get().live.chats[0];
  };
  const inPanel = ({ show }) => show.get().aux.chats[0].raid;

  it("doesn't cost a chat the point that it has earned", async () => {
    const at = await raided(typed, `${crowd(31, "Paris")} ${crowd(9, "Rome", "w")}`);
    at.say(crowd(250, "TOM_ARMY", "r"));
    at.pass(1);
    expect(at.show.get().live.voters).toBe(290); // (whose words don't count is nobody's business yet)
    expect(result(at)).toMatchObject({ voters: 40, value: "Paris", right: true, share: 31 / 40 });
    expect(at.show.get().ready["g/0-0"]).toMatchObject({ answers: { "chat:mia": "Paris" } });
  });

  it("without one, whoever writes for the first time counts like everybody else", async () => {
    const at = await open();
    ask(at.show, "g/0-0", typed);
    at.pass(6);
    at.say(`${crowd(31, "Paris")} ${crowd(9, "Rome", "w")}`);
    at.pass(1);
    at.say(crowd(250, "TOM_ARMY", "r"));
    at.pass(1);
    expect(result(at)).toMatchObject({ voters: 290, right: false });
  });

  it("may bring somebody who knows it: that helps the chat, and brings them their own points", async () => {
    const at = await raided(typed, "anna:Paris ben:Rome cleo:Rome");
    at.say(`${crowd(9, "TOM_ARMY", "r")} clever:paris also:Paris`);
    expect(result(at)).toMatchObject({ voters: 5, value: "Paris", share: 3 / 5 });
    expect(at.show.get().names.mine.map(({ name }) => name)).toEqual(["ANNA", "CLEVER", "ALSO"]);
  });

  it("brings nobody a point by chance. But whoever was right gets their own", async () => {
    const at = await raided(choice, "anna:A ben:A cleo:C");
    at.say(`${crowd(80, "C", "c")} ${crowd(170, "B", "b")}`);
    at.pass(1);
    expect(result(at)).toMatchObject({ voters: 3, value: 0, counts: [2, 0, 1], right: false });
    expect(at.show.find("C7")[0]).toMatchObject({ points: 15 });
  });

  it("doesn't move what a chat has guessed", async () => {
    const sheep = { type: "number", questions: [{ q: "How many sheep?", answer: 40, points: 10 }] };
    const at = await raided(sheep, "anna:38 ben:41 cleo:60");
    at.say(crowd(250, "1", "r"));
    expect(result(at)).toMatchObject({ voters: 3, value: 41 });
  });

  it("only goes for the question that was open: from the next one on, all of them play", async () => {
    const at = await raided(choice, "anna:A");
    at.say(crowd(9, "B", "r"));
    expect(inPanel(at)).toEqual({ name: "Tom", many: 250, greeting: "may", counts: "none" });
    result(at);
    ask(at.show, "g/0-1", choice, 1);
    expect(inPanel(at)).toMatchObject({ name: "Tom", counts: null });
    at.pass(6);
    at.say(`anna:1 ${crowd(9, "2", "r")} ${crowd(9, "2", "more")}`);
    expect(result(at, "g/0-1")).toMatchObject({ voters: 19, value: 1, right: true });
  });

  it("between two questions is nothing but news", async () => {
    const at = await open();
    at.news("raid", "mia", TOM);
    ask(at.show, "g/0-0", choice);
    expect(inPanel(at)).toMatchObject({ name: "Tom", counts: null });
    at.pass(6);
    at.say(`anna:A ${crowd(9, "C", "r")}`);
    expect(result(at)).toMatchObject({ voters: 10, right: true });
  });

  it("changes nothing for those who were there, for subscribers, nor for the chat next door", async () => {
    const at = await raided(typed, "anna:Paris", { chats: ["mia", "tom"], before: "gina:good_evening" });
    at.say("anna:Rome ben:Rome", "tom"); // (Anna plays for Mia)
    at.say("sub:Rome sub2:Rome", "mia", { known: true });
    at.say("gina:Rome"); // (it is her first answer, but not her first word)
    at.pass(1);
    expect(result(at)).toMatchObject({ voters: 4, right: false, share: 1 / 4 });
    expect(at.show.get().live.chats[1]).toMatchObject({ voters: 1, share: 0 });
    expect(at.show.get().aux.chats[1].raid).toBe(null);
  });

  it("goes on being one when the page is loaded again", async () => {
    const before = await raided(typed, crowd(5, "Paris"));
    before.say(crowd(9, "TOM_ARMY", "r"));
    before.show.close();
    const at = await open({ ...before, chats: [] });
    ask(at.show, "g/0-0", typed);
    at.say(crowd(30, "TOM_ARMY", "s"));
    expect(result(at)).toMatchObject({ voters: 5, value: "Paris" });
  });

  it("is said to be one for two minutes, by either of two readers, and never again in the next show", async () => {
    const at = await raided(typed, "anna:Paris");
    const { show, pass, news } = at;
    show.greet("mia");
    pass(11);
    news("raid", "mia", TOM);
    pass(100);
    expect(inPanel(at)).toMatchObject({ greeting: "done" });
    pass(10);
    expect(inPanel(at)).toBe(null);
    news("raid", "mia", TOM); // (half an hour later, say)
    pass(0.25);
    expect(inPanel(at)).toMatchObject({ greeting: "may" });
    show.end();
    expect(show.get().greets).toEqual([]);
  });

  it("is greeted for ten seconds if somebody wants that, and never by itself", async () => {
    const at = await raided(typed, "anna:Paris");
    const { show, pass } = at;
    pass(3);
    expect(show.get().greets).toEqual([]);
    show.greet("ole");
    show.greet("mia");
    const { greets, aux } = show.get();
    expect(greets).toEqual([{ channel: "mia", name: "Tom" }]);
    expect(showState({ greets }).greets).toEqual(greets);
    expect(aux.chats[0].raid.greeting).toBe("now");
    expect(showHost(aux)).toMatchObject(aux);
    pass(9.75);
    expect(show.get().greets).toHaveLength(1);
    pass(0.25);
    expect(show.get().greets).toEqual([]);
    expect(inPanel(at).greeting).toBe("done");
  });

  it("isn't greeted under a name that viewers couldn't have either, nor once its streamer is thrown out", async () => {
    const at = await raided(typed, "anna:Paris", { more: { name: "SpamKing" }, settings: { words: "spam" } });
    at.show.greet("mia");
    expect([inPanel(at).greeting, at.show.get().greets]).toEqual(["no", []]);
    const { show, news, pass } = await raided(typed, "anna:Paris");
    show.greet("mia");
    news("removed", { user: "id-tom" });
    pass(0.25);
    expect([show.get().greets, show.get().aux.chats[0].raid]).toEqual([[], null]);
  });

  it("is no matter where only regulars count, and none for a made-up chat", async () => {
    const at = await raided(typed, "anna:Paris", { settings: { regulars: true } });
    expect(inPanel(at)).toMatchObject({ name: "Tom", counts: null });
    at.show.rehearse(true);
    expect(inPanel(at)).toBe(null);
  });
});

describe("the names of viewers", () => {
  /** Some of them have been right just now. */
  const winners = async (all, settings) => {
    const at = await open({ settings });
    ask(at.show, "g/0-0", choice);
    at.pass(6);
    at.say(all.map((name) => `${name}:C`).join(" "));
    at.show.over("g/0-0", { counts: true });
    return at;
  };
  const seen = ({ show }) => show.get().names.picture.top.map(({ name }) => name);

  it("are in the picture five seconds after the host has seen them", async () => {
    const at = await winners(["anna", "ben"]);
    const { names } = at.show.get();
    expect(names.mine).toMatchObject([{ user: "anna", name: "ANNA", chat: "chat:mia", points: 15, place: 1 }, {}]);
    expect(names.first).toEqual([
      { user: "anna", name: "ANNA", chat: "chat:mia" },
      { user: "ben", name: "BEN", chat: "chat:mia" },
    ]);
    at.pass(4.5);
    expect(at.show.get().names.picture).toEqual({ qKey: "", first: [], top: [] });
    at.show.hide("anna", true);
    at.pass(1);
    const { picture } = at.show.get().names;
    expect(picture).toEqual({
      qKey: "0-0",
      first: [{ name: "BEN", chat: "chat:mia" }],
      top: [{ place: 1, name: "BEN", chat: "chat:mia", points: 15 }],
    });
    expect(showNames(picture)).toEqual(picture);
    at.show.hide("anna", false);
    expect(seen(at)).toEqual(["ANNA", "BEN"]);
  });

  it("take their five seconds again when somebody calls themselves something else", async () => {
    const at = await winners(["anna", "ben"]);
    at.clock.skip(-3600); // (somebody puts the computer's clock right)
    at.pass(6);
    expect(seen(at)).toEqual(["ANNA", "BEN"]);
    ask(at.show, "g/0-1", choice, 1);
    at.pass(6);
    at.say("anna:2", "mia", { name: "Something Else" });
    at.pass(1);
    expect(at.show.get().names.mine).toMatchObject([{ name: "Something Else" }, { name: "BEN" }]);
    expect(seen(at)).toEqual(["BEN"]);
    at.pass(5);
    expect(seen(at)).toEqual(["Something Else", "BEN"]);
  });

  it("are gone at once when somebody leaves, is thrown out, or is to be forgotten", async () => {
    const at = await winners(["anna", "ben", "cleo", "dora"]);
    at.pass(6);
    expect(seen(at)).toEqual(["ANNA", "BEN", "CLEO", "DORA"]);
    ask(at.show, "g/0-1", choice, 1);
    at.pass(6);
    at.say("anna:2 ben:2 cleo:2 dora:2 emil:2");
    at.say("anna:!raus");
    at.news("removed", { user: "ben" });
    at.show.hide("cleo", true);
    at.show.forget("cleo");
    at.pass(0.5);
    expect(seen(at)).toEqual(["DORA"]);
    expect(at.show.get().aux.chats[0].voters).toBe(2);
    expect(at.show.find("an")).toEqual([]);
    expect(at.show.find("DOR")).toMatchObject([{ user: "dora", chat: "chat:mia", points: 15 }]);
    at.news("removed", { channel: "mia" });
    at.pass(6);
    expect(at.show.get().aux.chats[0].voters).toBe(0);
    expect(at.show.get().names.mine).toMatchObject([{ name: "DORA" }]); // (what was before, stands)
    // whoever comes back is somebody nobody has ever heard of
    at.say("cleo:!in");
    expect(at.show.find("cleo")).toMatchObject([{ points: 0, hidden: false }]);
  });

  it("don't come back when the host lets something else count", async () => {
    const { show, pass, say, news } = await open();
    ask(show, "g/0-0", typed);
    pass(6);
    say("anna:Lutetia ben:Lutetia cleo:Paris dora:Lutetia emil:Paris");
    show.over("g/0-0", { counts: true });
    say("anna:!out");
    news("removed", { user: "ben" });
    show.forget("emil");
    news("removed", { channel: "mia" }); // (a moderator tidies up, but what the others have answered stands)
    show.accept("g/0-0", "Lutetia");
    pass(6);
    const { mine, picture } = show.get().names;
    expect(mine.map(({ user }) => user)).toEqual(["cleo", "dora"]);
    expect(picture.first).toMatchObject([{ name: "CLEO" }, { name: "DORA" }]);
  });

  it("are only shown if the host wants to, and never with words the host doesn't like", async () => {
    const at = await winners(["anna", "xxblumenkohlxx", "ben"], { words: "Blumen Kohl, spam" });
    at.pass(6);
    expect(seen(at)).toEqual(["ANNA", "BEN"]);
    // … unless the host has nothing against this one
    expect(at.show.get().names.mine).toMatchObject([{}, { user: "xxblumenkohlxx", hidden: true }, {}]);
    at.show.hide("xxblumenkohlxx", false);
    expect(seen(at)).toHaveLength(3);
    at.show.set({ words: "anna" });
    expect(seen(at)).toEqual(["XXBLUMENKOHLXX", "BEN"]);
    at.show.set({ words: "", names: "asked" });
    expect(seen(at)).toEqual([]);
    at.say("ben:!in");
    at.pass(6);
    expect(seen(at)).toEqual(["BEN"]);
    at.show.set({ top: 0 }); // (no list of the best; who was right first is named all the same)
    expect(at.show.get().names).toMatchObject({
      mine: [{ name: "BEN" }],
      picture: { top: [], first: [{ name: "BEN" }] },
    });
    at.show.set({ names: "none" });
    expect(at.show.get().names).toMatchObject({ mine: [], first: [], picture: { top: [], first: [] } });
  });
});

describe("what else a chat says", () => {
  const texts = (show) => show.get().names.talk.map(({ text }) => text);

  it("is there for the host to read, and nowhere else", async () => {
    const { show, clock, pass, say, news, tab } = await open();
    say("anna:hello_from_Vienna ben:!song cleo:nice_stream dora:what_a_hat");
    pass(1);
    const [first, second] = show.get().names.talk;
    expect(first).toMatchObject({ user: "anna", name: "ANNA", chat: "chat:mia", text: "hello from Vienna" });
    expect(texts(show)).toHaveLength(3);
    show.save();
    expect(tab.kept).not.toContain("Vienna");
    // whoever leaves, and whatever a moderator doesn't like, is gone from here as well
    say("anna:!out");
    news("removed", { key: second.id });
    say("anna:can_you_hear_me");
    pass(0.25);
    expect(texts(show)).toEqual(["what a hat"]);
    say(Array.from({ length: 50 }, (_, i) => `v${i}:hello_number_${i}`).join(" "));
    pass(1);
    expect(texts(show)).toHaveLength(40);
    expect(texts(show).at(-1)).toBe("hello number 49");
    clock.skip(-3600); // (somebody puts the computer's clock right)
    say("emil:good_evening");
    pass(1);
    expect(texts(show).at(-1)).toBe("good evening");
    news("removed", { channel: "mia" });
    pass(0.25);
    expect(texts(show)).toEqual([]);
  });

  it("is made fit to be read only once, however long it stands there", async () => {
    const { show, pass, say } = await open();
    say("anna:hello");
    pass(1);
    const [first] = show.get().names.talk;
    say("ben:hi");
    pass(1);
    expect(texts(show)).toEqual(["hello", "hi"]);
    expect(show.get().names.talk[0]).toBe(first); // (some lines are written to keep the page busy with that)
  });

  it("isn't shown to a host who plays along before the answer is out", async () => {
    const { show, pass, say } = await open();
    ask(show, "g/0-0", typed);
    say("anna:good_luck_everybody_and_have_a_very_nice_evening");
    pass(6);
    say("anna:Paris ben:the_one_with_that_very_big_tower_made_of_iron");
    pass(1);
    expect(texts(show)).toEqual([]);
    show.set({ way: "host" }); // (whoever only asks knows it anyway)
    expect(texts(show)).toHaveLength(2);
    show.set({ way: "chat" });
    pass(20);
    // once the time is up, a few words are no answer any more, unless they are right
    say("ben:that_was_hard cleo:Paris");
    pass(1);
    expect(show.get()).toMatchObject({ live: { voters: 1, late: 1 }, names: { talk: [] } });
    show.over("g/0-0", { counts: true });
    expect(texts(show).slice(1)).toEqual(["the one with that very big tower made of iron", "that was hard"]);
  });
});

describe("somebody who asks a chat something beside the game", () => {
  it("hears everybody, but nobody who doesn't want to be part of the show", async () => {
    const { show, pass, say, news } = await open();
    const heard = [];
    const gone = [];
    const listen = () => show.listen(({ user, text }) => heard.push(`${user}: ${text}`));
    const enough = listen();
    show.removed((what) => gone.push(what));
    say("anna:Salami ben:pineapple!!");
    say("bot:Salami", "mia", { bot: true });
    say("kim:Salami", "mia", { home: "room-somebody_else" });
    say("anna:!out");
    say("anna:Ham");
    news("removed", { user: "ben" });
    expect(heard).toEqual(["anna: Salami", "ben: pineapple!!"]);
    expect(gone).toEqual([{ user: "anna" }, { user: "ben" }]);
    enough();
    say("cleo:Olives");
    expect(heard).toHaveLength(2);
    // (made-up viewers have to be told what they are asked)
    listen();
    show.rehearse(true);
    show.explain({ phase: "text" }, { answers: ["Salami", "Ham"] });
    pass(20);
    expect(heard.filter((one) => /: (?:salami|ham)\b/i.test(one)).length).toBeGreaterThan(9);
  });
});

describe("a reload of the page", () => {
  it("costs nobody anything", async () => {
    const before = await open({ chats: ["mia", "tom"] });
    ask(before.show, "g/0-0", choice);
    before.pass(6);
    before.say("anna:C ben:A");
    before.show.over("g/0-0", { counts: true });
    ask(before.show, "g/0-1", choice, 1);
    before.pass(8);
    before.say("anna:2 ben:2");
    before.say("tim:1", "tom");
    before.show.close(); // (writes everything down)
    expect([...before.read]).toEqual([]);
    expect(before.tab.kept).toContain("ANNA");
    expect(before.tab.kept).not.toContain("BEN"); // (he has no points yet)

    // the page is there again: the chats are read before anybody has said which
    const { show, pass, say, cast, read } = await open({ ...before, chats: [] });
    pass(0.25);
    expect([...read]).toEqual(["mia", "tom"]);
    expect(show.get()).toMatchObject({ key: "g/0-1", live: { voters: 3 }, names: { mine: [{ name: "ANNA" }] } });
    cast("mia", "tom");
    ask(show, "g/0-1", choice, 1);
    say("cleo:1 ben:3");
    pass(13);
    expect(show.get().ready["g/0-1"]).toMatchObject({ answers: { "chat:mia": 1, "chat:tom": 0 } });
    expect(show.get().ready["g/0-1"].voters).toEqual({ "chat:mia": 3, "chat:tom": 1 });
    show.over("g/0-0", { counts: true }); // (the game says so again, and nobody gets anything twice)
    expect(show.get().names.mine).toMatchObject([{ name: "ANNA", points: 15 }]);
    show.over("g/0-1", { counts: true });
    expect(show.get().names.mine).toMatchObject([{ name: "ANNA", points: 30 }]);
  });

  it("changes nothing about a question that is over", async () => {
    const before = await open();
    ask(before.show, "g/0-0", typed);
    before.pass(6);
    before.say("anna:Paris ben:Lutetia");
    before.pass(20);
    before.show.over("g/0-0", { counts: true });
    before.show.close();
    // what the chats have said is there at the first look, or the game would take it for news and pay it once more
    const after = await open({ ...before, chats: [] });
    expect(after.show.get().ready).toEqual(before.show.get().ready);
    after.show.over("g/0-0", { counts: true });
    expect(after.show.get().names.mine).toMatchObject([{ name: "ANNA", points: 15 }]);
    after.show.accept("g/0-0", "Lutetia");
    expect(after.show.get().ready["g/0-0"].right).toEqual({ "chat:mia": 1 });
    // a question that doesn't count stays one
    after.show.over("g/0-0", { counts: false });
    after.show.close();
    const { show, pass } = await open({ ...after, chats: [] });
    show.over("g/0-0", { counts: true });
    pass(6);
    expect(show.get()).toMatchObject({
      names: { mine: [], picture: { first: [] } },
      ready: { "g/0-0": { right: { "chat:mia": 1 } } }, // (that was accepted all the same)
      aux: { qKey: "0-0", struck: true },
      live: { struck: true },
    });
  });

  it("isn't told of another evening, or of anything that makes no sense", async () => {
    const first = await open();
    ask(first.show, "g/0-0", choice);
    first.pass(6);
    first.say("anna:C");
    first.pass(3); // (it is written down every two seconds)
    const { kept } = first.tab;
    expect(kept).toContain("g/0-0");
    const late = clockAt(first.clock.now() + 12 * 3600_000);
    expect((await open({ chats: [], tab: { kept }, clock: late })).show.get()).toMatchObject({ key: null, live: null });
    for (const rubbish of ['{"v":1,"at":1800000000000}', '{"v":0}', "7", kept.replace('"votes"', '"wotes"')]) {
      const { show, pass } = await open({ tab: { kept: rubbish } });
      expect(show.get()).toMatchObject({ key: null, link: "on", names: { mine: [] } });
      pass(3);
    }
    for (const [told, delay] of [
      [4.2, 4.2],
      [600, 6], // (that isn't live)
    ]) {
      const other = JSON.stringify({ ...JSON.parse(kept), behind: [["mia", { delay: told, many: 5 }]] });
      expect((await open({ tab: { kept: other } })).show.get().channels.mia).toMatchObject({ delay });
    }
    first.show.end();
    expect(first.tab.kept).toBeNull();
    expect(first.show.get()).toMatchObject({ link: "off", live: null, channels: {}, names: { mine: [] } });
    first.show.save();
    expect(first.tab.kept).toBeNull();
  });
});

describe("a rehearsal", () => {
  it("is played by people who don't exist, and leaves nothing behind", async () => {
    const { show, pass, say, read } = await open();
    ask(show, "g/0-0", choice);
    pass(6);
    say("anna:C ben:A");
    show.rehearse(true);
    expect([...read]).toEqual([]);
    expect(show.get()).toMatchObject({ rehearsal: true, aux: { rehearsal: true }, live: { voters: 0 } });
    pass(12);
    expect(show.get().link).toBe("on");
    expect(show.get().live.voters).toBeGreaterThan(5);
    show.rehearse(false);
    expect(show.get()).toMatchObject({ rehearsal: false, live: { voters: 2 } });
    pass(5);
    show.over("g/0-0", { counts: true });
    expect(show.get().names.mine).toMatchObject([{ name: "ANNA" }]);
    show.rehearse(true);
    expect(show.get().live).toBeNull(); // (that question is over)
    ask(show, "g/0-1", choice, 1);
    pass(25);
    show.over("g/0-1", { counts: true });
    expect(show.get().names.mine.length).toBeGreaterThan(3);
    show.rehearse(false);
    expect(show.get().names.mine).toMatchObject([{ name: "ANNA" }]);
    expect(show.get().live.chats[0].voters).toBe(2); // the last thing that was really asked
  });

  it("finds the table as it is, and so do the real chats afterwards", async () => {
    const { show, pass, say, table } = await open();
    say("anna:hi");
    ask(show, "g/0-0", choice);
    show.rehearse(true);
    show.cover("break");
    show.rehearse(false);
    expect(show.get().live.clock).toEqual({ secs: 12, left: 12, run: false });
    show.cover(null);
    show.rehearse(true);
    ask(show, "g/0-1", song);
    show.worth("g/0-1", 5);
    show.buzzer("g/0-1", { by: null, out: ["chat:mia"], fresh: 1 });
    show.rehearse(false);
    expect(show.get().live.chats[0].sits).toBe(true);
    show.buzzer("g/0-1", { by: null, out: [], fresh: 1 });
    pass(6);
    say("anna:Queen");
    pass(0.5);
    expect(table.buzzes).toMatchObject([{ worth: 5 }]);
    show.drop("g/0-1");
    show.rehearse(true);
    expect(show.get()).toMatchObject({ key: null, live: null }); // (what was skipped isn't asked again)
  });

  it("doesn't say how far the real stream is behind", async () => {
    const { show, clock, pass } = await open();
    show.rehearse(true);
    const answer = numberAt(clock.now() + 5000); // (they type what could just as well be the number on the card)
    ask(show, "g/0-0", { type: "number", questions: [{ q: "How many sheep?", answer, points: 10 }] });
    pass(8);
    show.drop("g/0-0");
    show.cover("soon"); // (the host tries out all the buttons, while the viewers are still typing)
    pass(30);
    expect(show.get().channels.mia).toMatchObject({ delay: 6, measured: 0 });
    show.rehearse(false);
    expect(show.get().channels.mia).toMatchObject({ delay: 6, measured: 0 });
  });

  it("is told when there is something new to go by", async () => {
    const { show, pass } = await open();
    let many = 0;
    show.listen(({ text }) => (many += /queen/i.test(text)));
    show.rehearse(true);
    ask(show, "g/0-0", song);
    for (const fresh of [1, 2]) {
      show.buzzer("g/0-0", { by: null, out: [], fresh });
      pass(15);
      expect(many).toBe(30 * fresh); // (everybody says it once more)
    }
  });

  it("goes on after a reload, with the same question", async () => {
    const before = await open();
    ask(before.show, "g/0-0", choice);
    before.show.rehearse(true);
    before.show.cover("break");
    before.pass(3);
    before.show.close();
    const { show, pass } = await open({ ...before, chats: [] });
    expect(show.get()).toMatchObject({ rehearsal: true, live: null });
    show.cover("break");
    ask(show, "g/0-0", choice);
    pass(20);
    expect(show.get().live).toMatchObject({ clock: { left: 12, run: false } });
    show.cover(null);
    pass(30);
    expect(show.get()).toMatchObject({ rehearsal: true, ready: { "g/0-0": {} } });
    show.rehearse(false); // (the real chat had the question on its screens for no more than a moment)
    expect(show.get()).toMatchObject({ rehearsal: false, live: { voters: 0 } });
  });
});
