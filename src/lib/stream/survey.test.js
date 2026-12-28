import { describe, it, expect } from "vitest";
import { openSurvey, toRound } from "./survey.js";
import { loadNameFilter, ownWords } from "./names.js";
import { normalizeQuiz } from "../model.js";

let n = 0;
const says = (user, text) => ({ user, name: user, text, words: text, key: `k${++n}`, bot: false });
/** A survey in which this has been said already, one after the other: "anna: Salami". */
const asked = (lines, how) => {
  const survey = openSurvey(how);
  hear(survey, lines);
  return survey;
};
const hear = (survey, lines, from = 0) =>
  lines.map((line, i) => {
    const [user, text] = line.split(/: (.*)/s);
    return survey.take(says(user, text), from + i);
  });
/** So many made-up people say this. */
const crowd = (many, text, tag = text) => Array.from({ length: many }, (_, i) => `${tag}${i}: ${text}`);
/** The board as a list: "Salami 3". */
const board = (survey) =>
  survey
    .groups()
    .filter((g) => !g.hidden)
    .map((g) => `${g.said} ${g.people}`);
const keyOf = (survey, said) => survey.groups().find((g) => g.said === said).key;
const pairs = (survey) => survey.suggestions(99).map(({ from, into }) => `${from.said} > ${into.said}`);

describe("the answers of a chat", () => {
  it("are counted by people, however often and however loud they are said", () => {
    const survey = openSurvey();
    expect(hear(survey, ["a: salami", "a: SALAMI!!", "b: Salami", "b: ham", "c: lol", "c: Saaaalami"])).toEqual([
      "new",
      "same",
      "new",
      "more",
      null,
      "new",
    ]);
    expect(survey.people).toBe(3);
    expect(board(survey)).toEqual(["Salami 3", "Ham 1"]);
  });

  it("are three at the most for everybody", () => {
    const survey = openSurvey();
    expect(hear(survey, ["a: salami", "a: ham", "a: corn", "a: tuna"]).at(-1)).toBe("same");
    expect(board(survey)).toEqual(["Salami 1", "Ham 1", "Corn 1"]);
  });

  it("may come in one message, with whatever people hang onto them", () => {
    expect(board(asked(["a: Pilze, Mais und extra Käse; und Lachs"]))).toEqual([
      "Pilze 1",
      "Mais und extra Käse 1",
      "Lachs 1",
    ]);
    for (const text of [
      "ham lol",
      "ham 🍕🍕",
      "KEKW ham xD",
      "ham Pog",
      "ham catJAM YEP",
      "ham ham HAM",
      "ham :D",
      '"ham"!',
      "maybe ham",
      "Ham hahaha 😂",
    ])
      expect([text, ...board(asked([`a: ${text}`]))]).toEqual([text, "Ham 1"]);
    // … without towers of accents, and nothing in it that can't be seen
    const [{ said }] = asked(["a: Z\u0301\u0302\u0303\u0316\u0317algo \u202Epizza"]).groups();
    expect(said).not.toMatch(/\p{M}\p{M}|\p{Cf}/u);
    expect(said).toMatch(/algo pizza$/);
    // … but these are what they are
    for (const text of [
      "Peperoni",
      "Keks",
      "Mac and cheese",
      "Counter-Strike 2",
      "C++",
      "Und täglich grüßt das Murmeltier",
    ])
      expect(board(asked([`a: ${text}`]))).toEqual([`${text} 1`]);
  });

  it("may be nothing but a figure: how many cats do you have?", () => {
    expect(board(asked(["a: 3", "b: 3!", "c: three", "d: i guess 3", "e: 3️⃣", "f: 12"]))).toEqual(["3 5", "12 1"]);
  });

  it("are no commands, links, sermons, code, telephone numbers, and nothing that a bot says", () => {
    const survey = openSurvey();
    const sermon = "salami, ".repeat(30);
    const lines = ["a: !song", "b: look at x.com", "c: @anna ham", `d: ${sermon}`, "e: <b>ham</b>", "f: 0171 555-0123"];
    expect(hear(survey, [...lines, ": ham"])).toEqual(Array(7).fill(null));
    expect(survey.take({ ...says("bot", "ham"), bot: true }, 0)).toBe(null);
    expect(survey.groups()).toEqual([]);
    expect(survey.suggestions()).toEqual([]);
  });

  it("are not the question, which a moderator may type into the chat, too", () => {
    const lines = ["a: What do you eat, on a pizza?", "b: Everybody: what do you eat on a pizza!!", "c: pizza"];
    expect(board(asked(lines, { question: "What do you eat on a pizza?" }))).toEqual(["Pizza 1"]);
    expect(board(asked(["a: ham", "b: ham 🍕"], { question: "🍕 ?" }))).toEqual(["Ham 2"]);
    expect(board(asked(["a: my snack is ham"], { question: "Snack?" }))).toEqual(["My snack is ham 1"]);
  });

  it("are never what the host keeps to themselves, not even among what is left out", () => {
    const survey = openSurvey({ secret: ownWords("Musterfrau\nBielefeld", { inside: 7 }) });
    const lines = ["a: Erika Musterfrau", "b: M.u.s.t.e.r.f.r.a.u", "c: ham, B1elefeld", "a: corn"];
    expect(hear(survey, lines)).toEqual([null, null, "new", "new"]);
    expect(survey.groups().map((g) => g.said)).toEqual(["Ham", "Corn"]);
    const short = ["a: Ulm", "b: Ul m", "c: Uuuuulm", "d: Ul🍕m", "e: Ulme"];
    expect(board(asked(short, { secret: ownWords("Ulm", { inside: 7 }) }))).toEqual(["Ulme 1"]);
  });

  it("stand on the board as the careful ones have written them", () => {
    expect(board(asked([...crowd(9, "red bull"), "x: Red Bull", "y: RED BULL"]))).toEqual(["Red Bull 11"]);
    expect(board(asked([...crowd(5, "gta", "a"), ...crowd(4, "GTA", "b")]))).toEqual(["GTA 9"]);
    expect(board(asked([...crowd(5, "iphone"), "x: iPhone"]))).toEqual(["iPhone 6"]);
    expect(board(asked([...crowd(5, "käse"), "x: KÄSE"]))).toEqual(["Käse 6"]);
    expect(board(asked(["a: ham", "b: HAM", "c: ham"]))).toEqual(["Ham 3"]);
  });

  it("are the same with and without umlauts, whoever comes first", () => {
    for (const lines of [
      ["a: Kaese", "b: Käse", "c: kase"],
      ["b: Käse", "c: kase", "a: Kaese"],
    ])
      expect(board(asked(lines))).toEqual(["Käse 3"]);
    expect(board(asked(["a: Kaese"]))).toEqual(["Kaese 1"]);
  });

  it("are sorted, and of two with as many friends, the one that had them first comes first", () => {
    expect(board(asked(["a: ham", "b: corn", "c: corn", "d: tuna", "e: tuna"]))).toEqual(["Corn 2", "Tuna 2", "Ham 1"]);
  });

  it("may come in late, because a chat sees the clock late, but not for ever", () => {
    const survey = openSurvey({ seconds: 30, late: 10 });
    expect(survey.take(says("a", "ham"), 39_000)).toBe("new");
    expect(survey.take(says("b", "ham"), 41_000)).toBe(null);
    const ended = openSurvey();
    ended.close();
    expect(ended.take(says("a", "ham"), 0)).toBe(null);
  });
});

describe("what is probably the same", () => {
  it("is suggested, and never done", () => {
    for (const [small, big] of [
      ["Tomate", "Tomaten"],
      ["Pilz", "Pilze"],
      ["Ei", "Eier"],
      ["Cherry", "Cherries"],
      ["Knife", "Knives"],
      ["Pizza", "Pizzen"],
      ["Peperoni", "Pepperoni"],
      ["Champingons", "Champignons"],
      ["Brokkoli", "Broccoli"],
      ["Mario Kart 8", "Mario Kart"],
      ["Handy checken", "Handy"],
      ["extra Käse", "Käse"],
    ]) {
      const survey = asked([...crowd(3, big), ...crowd(2, small)]);
      expect(pairs(survey)).toHaveLength(1);
      expect(survey.suggestions()[0]).toMatchObject({ from: { people: 2 }, into: { said: big, people: 3 } });
      expect(survey.groups()).toHaveLength(2);
    }
  });

  it("is not whatever looks a little alike", () => {
    const different = [
      "Ei",
      "Eis",
      "Halo 2",
      "Halo 3",
      "Hose",
      "Dose",
      "Red Bull",
      "Pilze",
      "Salat",
      "Salami",
      "Butter",
    ];
    expect(pairs(asked(different.map((text, i) => `p${i}: ${text}`)))).toEqual([]);
  });

  it("says when somebody has to look at it: that many slips are none", () => {
    const survey = asked([
      ...crowd(20, "Monkey"),
      ...crowd(7, "Donkey"),
      ...crowd(3, "Monkye"),
      ...crowd(9, "Mario Kart"),
      ...crowd(6, "Mario"),
      ...crowd(5, "Mario Kart 8"),
      ...crowd(5, "Pepperoni"),
      ...crowd(4, "Peperoni"),
      ...crowd(3, "Julia"),
      ...crowd(2, "Julian"),
    ]);
    const said = ({ from, into, sure }) => `${from.said} ${sure ? "=" : "?"} ${into.said}`;
    expect(survey.suggestions().map(said)).toEqual([
      "Mario Kart 8 = Mario Kart",
      "Peperoni = Pepperoni",
      "Monkye = Monkey",
      "Donkey ? Monkey",
      "Mario ? Mario Kart",
      "Julian ? Julia",
    ]);
    // … and one word more may make something else of it, unless only few say it like that
    const lost = asked([
      ...crowd(20, "Hair"),
      ...crowd(12, "Hair ties"),
      ...crowd(15, "Phone"),
      ...crowd(3, "Phone again"),
      ...crowd(8, "Keys"),
      ...crowd(7, "my keys"),
    ]);
    expect(lost.suggestions().map(said)).toEqual(["My keys = Keys", "Phone again = Phone", "Hair ties ? Hair"]);
  });

  it("comes with what makes the most difference first, and without crumbs", () => {
    const survey = asked([
      ...crowd(50, "Tomaten"),
      ...crowd(4, "Tomate"),
      ...crowd(20, "Oliven"),
      ...crowd(9, "Olive"),
      ...crowd(30, "Salami"),
      ...crowd(1, "Slaami"),
    ]);
    expect(pairs(survey)).toEqual(["Olive > Oliven", "Tomate > Tomaten"]);
    survey.mergeAll(survey.suggestions());
    expect(board(survey)).toEqual(["Tomaten 54", "Salami 30", "Oliven 29", "Slaami 1"]);
    survey.undo(); // all at once
    expect(survey.groups()).toHaveLength(6);
  });

  it("is only worth a tap if it changes the board, however many shout something that nobody will see", () => {
    const survey = asked(
      [
        ...crowd(40, "Salami"),
        ...crowd(30, "Oliven"),
        ...crowd(6, "Tomate"),
        ...crowd(5, "Tomaten"),
        ...crowd(4, "Zwiebeln"),
        ...crowd(3, "Zwiebel"),
        ...crowd(900, "Boo"),
      ],
      { unwanted: (said) => said === "boo" },
    );
    const about = (places) => survey.suggestions(places).map(({ from }) => from.said);
    expect(about(2)).toEqual([]);
    expect(about(3)).toEqual(["Tomaten", "Zwiebel"]); // (each of them might take the third place)
    survey.merge(keyOf(survey, "Tomate"), keyOf(survey, "Tomaten"));
    expect(about(3)).toEqual([]); // (it is taken, by more than all the onions there are)
    expect(about(4)).toEqual(["Zwiebel"]);
  });

  it("isn't suggested again once the host has said no", () => {
    const survey = asked(["a: Kirsche", "b: Kirsche", "c: Kirche"]);
    const [{ from, into }] = survey.suggestions();
    survey.keepApart(from.key, into.key);
    expect(survey.suggestions()).toEqual([]);
    survey.undo();
    expect(survey.suggestions()).toHaveLength(1);
  });
});

describe("what only one person has said", () => {
  it("is there to be read out, the latest last, without slips of the finger", () => {
    const lines = ["a: Kleber", "b: Slami", "c: Liebe", "d: gotta be salami", "e: Beton"];
    const survey = asked([...crowd(5, "Salami"), ...lines]);
    const once = (most) => survey.once(most).map((g) => g.said);
    expect(once()).toEqual(["Kleber", "Liebe", "Beton"]);
    expect(once(1)).toEqual(["Beton"]);
  });
});

describe("what the host does to it", () => {
  it("counts nobody twice who has said both", () => {
    const survey = asked(["a: Pilze", "a: Champignons", "b: Pilze", "c: Champignons", "d: Pilze"]);
    survey.merge(keyOf(survey, "Pilze"), keyOf(survey, "Champignons"));
    expect(survey.groups()).toMatchObject([{ said: "Pilze", people: 4, spellings: ["Champignons"], merged: true }]);
  });

  it("also holds for what comes in later", () => {
    const survey = asked(["a: Tomaten", "b: Tomate", "c: Tomaten"]);
    survey.merge(keyOf(survey, "Tomate"), keyOf(survey, "Tomaten"));
    survey.rename(keyOf(survey, "Tomaten"), "  Rote   Tomaten ");
    hear(survey, crowd(5, "tomate"), 5000);
    expect(survey.groups()).toMatchObject([{ said: "Rote Tomaten", people: 8, spellings: ["Tomate", "Tomaten"] }]);
    // … even if an answer only gets its umlaut then
    const cheese = asked(["a: Kaese"]);
    cheese.rename(keyOf(cheese, "Kaese"), "Cheese");
    hear(cheese, ["b: Käse"], 5000);
    expect(board(cheese)).toEqual(["Cheese 2"]);
  });

  it("can be taken apart again, and undone step by step", () => {
    const survey = asked(["a: ham", "b: ham", "c: bacon", "d: corn"]);
    survey.merge(keyOf(survey, "Ham"), keyOf(survey, "Bacon"));
    survey.rename(keyOf(survey, "Ham"), "Pig");
    survey.hide(keyOf(survey, "Corn"));
    expect(board(survey)).toEqual(["Pig 3"]);
    survey.split(keyOf(survey, "Pig"));
    expect(board(survey)).toEqual(["Ham 2", "Bacon 1"]);
    expect(survey.edits).toBe(4);
    const seen = [];
    while (survey.edits) {
      survey.undo();
      seen.push(board(survey).join(", "));
    }
    expect(seen).toEqual(["Pig 3", "Pig 3, Corn 1", "Ham 3, Corn 1", "Ham 2, Bacon 1, Corn 1"]);
    survey.undo(); // there is nothing left to undo
    expect(survey.edits).toBe(0);
  });

  it("puts two together if one gets the name of the other", () => {
    const survey = asked(["a: Hackfleisch", "a: Hack", "b: Hackfleisch", "c: Hack"]);
    survey.rename(keyOf(survey, "Hack"), "Hackfleisch");
    expect(board(survey)).toEqual(["Hackfleisch 3"]);
    survey.undo();
    expect(board(survey)).toEqual(["Hackfleisch 2", "Hack 2"]);
    survey.rename(keyOf(survey, "Hackfleisch"), "hack");
    expect(board(survey)).toEqual(["Hack 3"]);
  });

  it("isn't a step to undo if it changes nothing", () => {
    const survey = asked(["a: ham"]);
    const key = keyOf(survey, "Ham");
    survey.rename(key, "Ham");
    survey.rename(key, "  ");
    survey.restore(key);
    survey.split(key);
    survey.merge(key, key);
    survey.merge(key, "nothing");
    survey.mergeAll([]);
    survey.hide("nothing");
    expect(survey.edits).toBe(0);
  });
});

describe("rude words", () => {
  it("are left out from the start, and the host can take them in", async () => {
    const unwanted = await loadNameFilter();
    const survey = asked([...crowd(3, "shit"), ...crowd(2, "ham"), "x: arschloch"], { unwanted });
    expect(board(survey)).toEqual(["Ham 2"]);
    expect(survey.groups()[0]).toMatchObject({ said: "Shit", people: 3, hidden: true, filtered: true });
    survey.restore(keyOf(survey, "Shit"));
    expect(board(survey)).toEqual(["Shit 3", "Ham 2"]);
    survey.hide(keyOf(survey, "Shit"));
    expect(survey.groups()[0]).toMatchObject({ said: "Shit", hidden: true, filtered: false }); // (now the host has said so)
  });

  it("are found in pieces as well, or with a letter left out", async () => {
    const survey = asked(["a: sh it", "b: shiiiiit", "c: Sh🍕it", "d: Sh*t", "e: Sh*t", "f: ham"], {
      unwanted: await loadNameFilter(),
    });
    expect(board(survey)).toEqual(["Ham 1"]);
  });

  it("are what most people have written: nobody can smuggle one in, or lock out an answer, for all others", async () => {
    const unwanted = await loadNameFilter();
    for (const [troll, text, isLeftOut] of [
      ["sh it", "shit", true],
      ["kl ass e", "klasse", false],
      ["cock tail", "cocktail", false],
    ]) {
      const survey = asked([`troll: ${troll}`], { unwanted });
      survey.groups(); // (the host's page is drawn)
      hear(survey, crowd(5, text));
      expect(survey.groups()).toMatchObject([{ people: 6, hidden: isLeftOut }]);
    }
  });

  it("don't get onto the board as another spelling of something", async () => {
    const survey = asked(["a: ham", "b: ham", "c: ham shit"], { unwanted: await loadNameFilter() });
    survey.restore(keyOf(survey, "Ham shit"));
    survey.merge(keyOf(survey, "Ham"), keyOf(survey, "Ham shit"));
    expect(survey.groups()).toMatchObject([{ said: "Ham", people: 3, spellings: [], hidden: false }]);
  });

  it("are not what is in a fridge, on a farm or in a tool box", async () => {
    const unwanted = await loadNameFilter();
    const harmless = [
      "Eier",
      "zwei Eier",
      "Hunde",
      "Hühner",
      "Nüsse",
      "Schraubenzieher",
      "Metzgerei",
      "Knochenjob",
      "Mist",
    ];
    const survey = asked(
      harmless.map((text, i) => `p${i}: ${text}`),
      { unwanted },
    );
    expect(survey.groups().filter((g) => g.hidden)).toEqual([]);
  });
});

describe("what a moderator takes back", () => {
  it("is gone: a person, one message, or everything", () => {
    const survey = asked(["a: ham", "a: corn", "b: ham", "c: corn"]);
    survey.remove({ user: "a" });
    expect(board(survey)).toEqual(["Ham 1", "Corn 1"]);
    const bad = says("d", "tuna, ham");
    survey.take(bad, 9000);
    survey.take({ ...bad, key: "again", text: "ham", words: "ham" }, 9500);
    survey.remove({ key: bad.key });
    expect(board(survey)).toEqual(["Ham 2", "Corn 1"]); // (ham was said once more)
    expect(survey.people).toBe(3);
    survey.remove({ channel: "somebody" });
    expect(survey.people).toBe(0);
    expect(survey.groups()).toEqual([]);
  });
});

describe("a round made of it", () => {
  const how = { title: "What did my chat say?", question: "Name a pizza topping", places: 5, points: 20 };
  const survey = asked([
    ...crowd(4, "Salami"),
    ...crowd(3, "Tomaten"),
    ...crowd(1, "Tomate"),
    ...crowd(2, "Ham"),
    ...crowd(1, "Corn"),
    ...crowd(2, "Glue"),
  ]);
  survey.merge(keyOf(survey, "Tomaten"), keyOf(survey, "Tomate"));
  survey.hide(keyOf(survey, "Glue"));

  it("is a board as the app knows it, unchanged by its own check", () => {
    const round = toRound(survey, { ...how, value: (people) => `${people} viewers` });
    expect(round).toMatchObject({ type: "toplist", title: how.title });
    expect(round.questions[0]).toMatchObject({
      q: how.question,
      points: 20,
      entries: [
        { name: "Salami", aliases: [], value: "4 viewers" },
        { name: "Tomaten", aliases: ["Tomate"], value: "4 viewers" },
        { name: "Ham", aliases: [], value: "2 viewers" },
        { name: "Corn", aliases: [], value: "1 viewers" },
      ],
    });
    expect(normalizeQuiz({ title: "x", rounds: [round] }).rounds[0]).toEqual(round);
  });

  it("has as many places as wanted, and none without two answers", () => {
    expect(toRound(survey, { ...how, places: 2 }).questions[0].entries.map((e) => e.name)).toEqual([
      "Salami",
      "Tomaten",
    ]);
    expect(toRound(asked(crowd(9, "ham")), how)).toBe(null);
  });
});
