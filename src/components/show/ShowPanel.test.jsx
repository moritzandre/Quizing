/* The panel, drawn in all three places and at every moment there is. There is no browser here, so nothing moves and
   nobody can press anything. It is about what stands there, and even more about what doesn't. */

import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../../i18n/I18nProvider.jsx";
import { LANGS } from "../../i18n/strings.js";
import { HOST_RUN_TYPES } from "../../lib/model.js";
import { showHost } from "../../lib/stream/payload.js";
import ShowPanel from "./ShowPanel.jsx";
import Chats from "./panel/Chats.jsx";

vi.mock("../pixelAvatar.jsx", () => ({ PixelSprite: () => null, Hat: () => null })); // (hundreds of little squares)
vi.setConfig({ testTimeout: 60_000 }); // (often there are other tests at the same time)
afterEach(() => vi.unstubAllGlobals());

const PLACES = ["host", "helper", "dock"];

/** The same evening twice, once with this answer and once with that one. The chats are right in one of them. */
const TRUTHS = [
  { answer: "Zitronenfalter", also: "Kohlweissling", first: true },
  { answer: "Quittengelee", also: "Pflaumenmus", first: false },
];

const chatOf = (login, { answer, also, first }) => ({
  ...{ id: `chat:${login}`, login, name: `${login}'s chat`, color: "#0ea5e9", state: "on", delay: 8, measured: 12 },
  ...{ here: 40, voters: 31, left: 9000 },
  top: first
    ? [
        { said: answer, votes: 20, right: true },
        { said: also, votes: 11 },
      ]
    : [{ said: also, votes: 26, struck: true }],
});
const person = (id, name, standing, more) => ({
  ...{ id, row: id, name, standing, role: "guest", channel: null, color: "#a855f7", emoji: "robot", word: "KIWI 42" },
  ...{ sound: true, ready: true, lag: 80, invited: true, seated: true },
  ...more,
});
const CROWD = [
  person("a", "Mira", "in", { channel: "mira_live" }),
  person("b", "Ole", "away"),
  person("c", "Tilda", "in", { sound: false, ready: false, lag: null }),
  person("d", "mira", "waiting"),
  person("e", "Kasimir", "waiting", { channel: "kasimir" }),
  person("f", "Ludo", "waiting"),
];
const HELPERS = [person("g", "Nora", "in", { role: "helper" }), person("h", "Paul", "waiting", { role: "helper" })];
/** More of them than there is room for. */
const CALLERS = ["Ida", "Jaro", "Kim", "Lotte", "Mats", "Nele"].map((name) => person(name, name, "waiting"));

/** What the host's page says to its panel and to all others, checked like everything that travels. */
function evening(truth = TRUTHS[0], more = {}) {
  const all = {
    ...{ answer: truth.answer, link: "on", qKey: "0-0", struck: false, guests: CROWD },
    chats: [chatOf("mara", truth), chatOf("mira_live", truth)],
    ...more,
    picture: { there: true, onAir: true, inObs: 1, seen: 1, ...more.picture },
  };
  const data = showHost(all);
  // (there is more in it than payload.js knows)
  const whole = (list, raw) => list.map((one, i) => ({ ...raw[i], ...one }));
  return {
    ...{ ...data, qKey: all.qKey, struck: all.struck, picture: { ...all.picture, ...data.picture } },
    ...{ chats: whole(data.chats, all.chats), guests: whole(data.guests, all.guests) },
  };
}
const badChats = ["joining", "missing", "suspended", "off", "on"].map((state, i) => ({
  ...{ ...chatOf(`chat${i}`, TRUTHS[0]), state, sits: i === 4 },
  ...{ emotesOnly: true, subsOnly: true, followers: 1440, slow: 60, unique: true },
}));
const until = (secs) => Date.now() + secs * 1000;
const RAID = { name: "Rübenkönig", many: 12140, counts: "right", greeting: "may", whose: null };
/** Two channels at once: the host's, and that of a guest. */
const RAIDED = [
  { ...chatOf("mara", TRUTHS[0]), raid: RAID },
  { ...chatOf("mira_live", TRUTHS[0]), raid: { ...RAID, many: 1, counts: "none", whose: "Mira" } },
];
const EVENINGS = {
  good: evening(),
  bad: evening(TRUTHS[0], { chats: badChats, picture: { onAir: false, inObs: 0 } }),
  lost: evening(TRUTHS[0], { link: "lost", picture: { there: false, onAir: false, inObs: 0, seen: null } }),
  refused: evening(TRUTHS[0], { link: "refused" }),
  break: evening(TRUTHS[0], { cover: { card: "break", until: until(90) } }),
  ads: evening(TRUTHS[0], { cover: { card: "ads", until: until(-5) } }),
  away: evening(TRUTHS[0], { cover: { card: "break", until: null, auto: true } }),
  over: evening(TRUTHS[0], { cover: { card: "thanks", until: null, auto: true } }),
  full: evening(TRUTHS[0], { guests: [person("a", "Mira", "in"), person("b", "Ole", "in", { seated: false })] }),
  soon: evening(TRUTHS[0], { cover: { card: "soon", until: null } }),
  thanks: evening(TRUTHS[0], { cover: { card: "thanks", until: null } }),
  survey: evening(TRUTHS[0], { cover: { card: "survey", question: "Which game?", until: until(40) } }),
  rehearsal: evening(TRUTHS[0], { rehearsal: true, link: "off" }),
  plays: evening(TRUTHS[0], { plays: true }),
  helped: evening(TRUTHS[0], { guests: HELPERS }),
  quiet: evening(TRUTHS[0], { answer: "", chats: [], guests: [], link: "off" }),
  struck: evening(TRUTHS[0], { struck: true }),
  crowd: evening(TRUTHS[0], { guests: [...CROWD, ...CALLERS] }),
  raid: evening(TRUTHS[0], { chats: RAIDED }),
  opening: null,
};

const PHASES = ["choice", "number", "slider", "text", "map", "buzz", null];
/** What is said about the question. (Shares and counts only travel with the answer, but it has to be safe anyway.) */
const question = (phase, revealed = false, { first } = TRUTHS[0]) => ({
  ...{ stage: "question", revealed, qKey: "0-0" },
  show: phase && {
    ...{ ask: { phase, type: "choice", signs: ["A", "B"], unit: "" }, clock: { secs: 20, left: 9, run: true } },
    ...{ voters: 62, late: 0, moment: null },
    chats: ["mara", "mira_live"].map((login) => ({
      ...{ id: `chat:${login}`, login, voters: 31, sits: false, value: first ? 0 : 1, share: first ? 0.9 : 0.2 },
      ...{ counts: first ? [28, 3] : [6, 25], right: first },
    })),
  },
});
const at = (stage) => ({ stage, revealed: false, show: null });
const MOMENTS = [
  null,
  ...["lobby", "start", "flight", "intro", "board", "end"].map(at),
  ...PHASES.flatMap((phase) => [question(phase), question(phase, true)]),
  { ...question("buzz"), taken: true },
  ...[question(null), question("text", true)].map((live) => ({ ...live, review: true })),
];

const NAMES = {
  mine: [
    { user: "u1", name: "Wackelpudding", chat: "chat:mara", points: 40, place: 1, hidden: false },
    { user: "u2", name: "Donnerkuchen", chat: "chat:mira_live", points: 30, place: 2, hidden: true },
  ],
  first: [{ user: "u4", name: "Pfannkuchenberg", chat: "chat:mara" }],
  picture: null,
  talk: [{ id: "m1", user: "u3", name: "Schneckenpost", chat: "chat:mara", text: "Hallihallo", at: 5 }],
};

const drawn = (page, lang = "en") => renderToStaticMarkup(<I18nProvider lang={lang}>{page}</I18nProvider>);
const draw = (where, data, live, { lang, ...more } = {}) =>
  drawn(<ShowPanel {...{ data, where, live, names: NAMES, act() {}, ...more }} />, lang);
const words = (html) => html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ");
/** What nobody should ever read: a text that isn't there, or one that has got no name to put in. */
const NONSENSE = /\b(?:show|play|round|host)\.[a-z]\w*|\{\w+\}|undefined|\bNaN\b|\[object/;
/** What the buttons are called, for somebody who can't see them, nor what they stand beside. */
const buttons = (html) =>
  [...html.matchAll(/<button([^>]*)>(.*?)<\/button>/gs)].map(([, about, inside]) => {
    const says = (name) => new RegExp(`${name}="([^"]*)"`).exec(about)?.[1];
    return [says("aria-label") ?? words(inside).trim(), says("aria-describedby")].filter(Boolean).join(", see ");
  });
/** Where two pages differ, with a little of what is around it; null = they don't. */
function differ(one, another) {
  if (one === another) return null;
  const from = [...one].findIndex((letter, i) => letter !== another[i]);
  return [one, another].map((html) => html.slice(Math.max(0, from - 60), from + 60));
}

describe("the panel of a show", () => {
  const isFine = (where, data, live, lang) => {
    const html = draw(where, data, live, { lang });
    const about = `${where}, ${lang}, ${JSON.stringify(live)}`;
    expect(words(html), about).not.toMatch(NONSENSE);
    // (what is folded away can't be reached, and says whose it is: it is in a group with a name)
    const all = buttons(html.replace(/<div role="group".*?<\/div><\/div>/gs, ""));
    expect(
      all.filter((name, i) => !name || all.indexOf(name) !== i),
      about,
    ).toEqual([]);
  };

  it("can be drawn in all three places at every moment", () => {
    for (const where of PLACES) for (const live of MOMENTS) isFine(where, EVENINGS.good, live, "en");
  });

  it("can be drawn whatever goes wrong, before the game and in the middle of it, in both languages", () => {
    for (const lang of LANGS)
      for (const where of PLACES)
        for (const data of Object.values(EVENINGS))
          for (const live of [at("start"), question("text")]) isFine(where, data, live, lang);
  });

  it("has done with the last question when the podium stands, although the page still hears about it", () => {
    for (const where of PLACES) {
      const page = draw(where, EVENINGS.good, { ...question("text", true), stage: "end" });
      expect(differ(page, draw(where, EVENINGS.good, { ...at("end"), qKey: "0-0" })), where).toBe(null);
    }
  });

  it("only offers to go on where that helps: a card that nobody has put up would be back at once", () => {
    for (const where of PLACES) {
      const read = (evening) => words(draw(where, EVENINGS[evening], question(null)));
      expect(read("break"), where).toContain("Go on");
      expect(read("away"), where).toMatch(/As soon as it is, the quiz goes on by itself\..*3 min/);
      expect(read("away"), where).not.toContain("Go on");
      expect(read("thanks"), where).toContain("Take the card away");
      expect(read("over"), where).toContain("until another quiz has been chosen");
      expect(read("over"), where).not.toContain("Take the card away");
    }
  });

  it("says how somebody gets a place at a full table", () => {
    const read = (evening) => words(draw("host", EVENINGS[evening], question(null)));
    expect(read("full")).toMatch(/has no place at the table.*When you send somebody away/);
    expect(read("good")).not.toContain("When you send somebody away");
  });

  it("only says “not yet” as long as somebody can still answer", () => {
    const data = evening(TRUTHS[0], { chats: [{ ...chatOf("mara", TRUTHS[0]), voters: 0, top: [] }] });
    const read = (revealed) => words(draw("helper", data, question("text", revealed)));
    expect(read(false)).toMatch(/No votes yet.*No answers typed yet/);
    expect(read(true)).toMatch(/0 votes.*Nobody typed anything/);
    // (a pub-quiz round is gone through again: they have answered, and that comes with the answer)
    const asked = { stage: "question", phase: "text", out: false, taken: false };
    const later = drawn(<Chats {...{ data, asked, later: true, where: "helper", question: "0-0", act() {} }} />);
    expect(words(later)).toMatch(/Votes are in.*Comes with the answer/);
  });

  it("says that it is still being connected, whoever looks at it", () => {
    for (const where of PLACES) expect(words(draw(where, null, null))).toContain("connecting…");
  });

  it("has a place for what else is on a page, also while there are no chats", () => {
    const slots = {
      question: <i key="q">QUESTION</i>,
      controls: <i key="c">BUTTONS</i>,
      points: <i key="p">SCORES</i>,
    };
    const read = (data) => words(draw("helper", data, null, slots));
    expect(read(EVENINGS.quiet)).toMatch(/QUESTION.*BUTTONS.*SCORES/);
    expect(read(EVENINGS.good)).toMatch(/QUESTION.*Answer.*BUTTONS.*Chats.*SCORES.*Guests/);
  });
});

describe("a raid", () => {
  const read = (more, live = question("text"), { where = "host", lang = "en" } = {}) => {
    const chats = [{ ...RAIDED[0], raid: { ...RAID, ...more } }];
    return words(draw(where, evening(TRUTHS[0], { chats }), live, { lang }));
  };

  it("stands with the chat it has come into, with what it means for the question, in all three places", () => {
    for (const where of PLACES)
      expect(words(draw(where, EVENINGS.raid, question("text"))), where).toMatch(
        /mara.{6}s chat.*Raid: Rübenkönig, 12,140 people\. In this question, only right answers of newcomers count\. Greet them in the picture .*mira_live.{6}s chat.*Raid: Rübenkönig, 1 person\. In this question, newcomers don.{6}t count yet\. Greet them in Mira.{6}s picture/,
      );
    expect(read({}, question("text"), { lang: "de" })).toMatch(
      /Raid: Rübenkönig, 12\.140 Leute\. Bei dieser Frage zählen von Neuen nur richtige Antworten\. Im Bild begrüßen/,
    );
    expect(read({ many: 2 }, question("text"), { lang: "de" })).toContain("Raid: Rübenkönig, 2 Leute.");
  });

  it("is only about the question while there is one", () => {
    for (const live of [at("board"), at("intro")]) {
      expect(read({}, live)).toMatch(/Raid: Rübenkönig.*Greet them/);
      expect(read({}, live)).not.toContain("In this question");
    }
    expect(read({ counts: null })).not.toContain("In this question");
    // (the table is at the next one already, and there everybody counts)
    expect(read({}, { ...question(null), qKey: "0-1" })).not.toContain("In this question");
  });

  it("can be greeted once, and not at all under some names, or without a picture", () => {
    const button = (greeting) => {
      const html = draw("host", evening(TRUTHS[0], { chats: [{ ...RAIDED[0], raid: { ...RAID, greeting } }] }), null);
      return /<button(?:(?!<button).)*?(Greet them in the picture|Your hello is in the picture|Greeted)<\/button>/s.exec(
        html.replace(/<svg.*?<\/svg>/gs, ""),
      );
    };
    expect(button("may")[1]).toBe("Greet them in the picture");
    expect(button("may")[0]).not.toContain('disabled=""');
    for (const [greeting, says] of [
      ["now", "Your hello is in the picture"],
      ["done", "Greeted"],
    ]) {
      expect(button(greeting)[1], greeting).toBe(says);
      expect(button(greeting)[0], greeting).toContain('disabled=""');
    }
    expect([button("no"), button(null)]).toEqual([null, null]);
    expect(read({ greeting: "no" })).toContain("That name stays out of the picture.");
    expect(read({ greeting: null })).not.toContain("That name stays out of the picture.");
  });
});

describe("somebody who knocks with the name of a guest who is still in", () => {
  it("can be let in as somebody else with one press. For the other one's place, the panel asks back, and says why", () => {
    const both = /mira is knocking.*Mira \(mira_live\) is in already\..*Let in.*Mira again.*Throw Mira out\?.*Kasimir/;
    for (const where of PLACES) expect(words(draw(where, EVENINGS.good, at("start"))), where).toMatch(both);
  });
});

describe("somebody who has been sent away", () => {
  it("may knock again. Then the host is told how to be rid of them for good", () => {
    const data = evening(TRUTHS[0], { guests: [person("f", "Ludo", "waiting")] });
    const told = () =>
      PLACES.map((where) => words(draw(where, data, at("start"))).includes("Has your link got around?"));
    expect(told()).toEqual([false, false, false]);
    vi.stubGlobal("sessionStorage", { getItem: () => JSON.stringify({ sentAway: ["f"] }) });
    expect(told()).toEqual([true, false, false]);
  });
});

describe("a whole crowd at the door", () => {
  const seen = (where) => words(draw(where, EVENINGS.crowd, at("start")));

  it("takes little room: a line for the first of them, and only the names of the others", () => {
    for (const where of PLACES) {
      expect(seen(where), where).toMatch(/9 are knocking.*Kasimir.*Ludo.*Ida.*Jaro.*Kim.*And Lotte, Mats, and Nele\./);
      const letIn = buttons(draw(where, EVENINGS.crowd, at("start"))).filter((name) => /^Let in /.test(name));
      expect(letIn).toEqual(["mira", "Kasimir", "Ludo", "Ida", "Jaro", "Kim"].map((name) => `Let in ${name}`));
    }
  });

  it("can be sent away at once. Only the host is told how to be rid of it for good: helpers can't make new links", () => {
    for (const where of PLACES) expect(seen(where).split("Turn them all away"), where).toHaveLength(2);
    expect(PLACES.map((where) => seen(where).includes("Has your link got around?"))).toEqual([true, false, false]);
  });
});

describe("whoever was right first", () => {
  const read = (data, ...how) => words(draw("host", data, question(...how)));

  it("is named where the answer was, as soon as that is out", () => {
    expect(read(EVENINGS.good, "text")).toMatch(/ Answer .*Hold to look/);
    expect(read(EVENINGS.good, "text")).not.toContain("First with the right answer");
    expect(read(EVENINGS.good, "text", true)).toMatch(
      /First with the right answer.*in a moment.*Pfannkuchenberg.*Chats/,
    );
    expect(read(EVENINGS.good, "text", true)).not.toMatch(/ Answer | Hold to look/);
  });

  it("was only closer than the others where people have guessed", () => {
    for (const phase of ["number", "slider", "map"])
      expect(read(EVENINGS.good, phase, true), phase).toContain("Closest");
  });

  it("stays while a host who plays along is asked the next one: the answer isn't there anyway", () => {
    expect(read(EVENINGS.plays, "text")).toMatch(/First with the right answer.*Pfannkuchenberg/);
    expect(read(EVENINGS.plays, "text")).not.toContain("You're playing along");
  });
});

describe("a question that isn't to count", () => {
  const strike = /<button[^>]*>(?:(?!<\/button>).)*This question doesn&#x27;t count/;
  const seen = (where, data, ...how) => draw(where, data, question(...how)).match(strike)?.[0];

  it("is struck with the same button everywhere, also without a chat, once it is over", () => {
    for (const where of PLACES)
      for (const data of [EVENINGS.good, EVENINGS.quiet]) {
        expect(seen(where, data, "choice"), where).toContain('disabled=""');
        expect(seen(where, data, "choice", true), where).not.toContain('disabled=""');
      }
  });

  it("says so on every page from then on, and nothing more is accepted", () => {
    const told = PLACES.map((where) => draw(where, EVENINGS.struck, question("text", true)));
    expect(told.map((html) => strike.test(html))).toEqual([false, false, false]);
    for (const html of told) expect(words(html)).toMatch(/This question doesn&#x27;t count\./);
    for (const html of told) expect(words(html)).not.toContain("Counts, too");
  });

  it("isn't mixed up with the next one, and there is none where the host goes through a list", () => {
    const next = { ...question("text"), qKey: "0-1" }; // (the chats haven't got it yet)
    for (const where of PLACES) {
      expect(draw(where, EVENINGS.struck, next).match(strike)?.[0], where).toContain('disabled=""');
      for (const type of HOST_RUN_TYPES)
        expect(draw(where, EVENINGS.good, { ...question(null, true), type }), type).not.toMatch(strike);
    }
  });
});

describe("a guest who has come in by themselves", () => {
  it("brings a chat only if somebody says yes to it. There is a no as well", () => {
    const guests = [person("x", "Kasimir", "in", { channel: "kasimir", invited: false, brings: true })];
    for (const where of PLACES)
      expect(buttons(draw(where, evening(TRUTHS[0], { guests }), at("start"))), where).toEqual(
        expect.arrayContaining(["Yes, let it play: kasimir", "No: Kasimir"]),
      );
  });
});

describe("a host who plays along", () => {
  /** The same moment, once with this answer and once with that one. */
  const both = (where, phase, plays, revealed = false) =>
    TRUTHS.map((truth) => draw(where, evening(truth, { plays }), question(phase, revealed, truth)));

  it("finds the same panel whatever is right and whatever the chats say, until the answer is out", () => {
    for (const phase of PHASES)
      for (const where of ["host", "dock"]) {
        const [one, another] = both(where, phase, true);
        expect(differ(one, another), `${where}, ${phase}`).toBe(null);
        for (const { answer, also } of TRUTHS)
          expect([one.includes(answer), one.includes(also)], phase).toEqual([false, false]);
      }
  });

  it("doesn't find it either when their page hasn't been told where the quiz is", () => {
    for (const where of ["host", "dock"]) {
      const [one, another] = TRUTHS.map((truth) => draw(where, evening(truth, { plays: true }), null));
      expect(differ(one, another), where).toBe(null);
    }
  });

  it("sees what the chats have typed as soon as the answer is out", () => {
    const [one] = both("host", "text", true, true);
    expect(words(one)).toContain(TRUTHS[0].also);
  });

  it("still has helpers who see all of it", () => {
    for (const phase of ["choice", "text", "buzz"]) {
      const [one, another] = both("helper", phase, true);
      expect(words(one), phase).toContain(TRUTHS[0].answer);
      expect(differ(one, another), phase).not.toBe(null);
    }
  });

  it("isn't mixed up with one who only asks", () => {
    for (const phase of ["text", "buzz"]) {
      const [one, another] = both("host", phase, false);
      expect(words(one), phase).toContain(TRUTHS[0].also);
      expect(differ(one, another), phase).not.toBe(null);
    }
  });
});

describe("a host who only asks", () => {
  /**
   * The chats have typed the same both times, but another one of these answers is right.
   * @param {string} where
   * @param {?string} phase null = the page isn't told
   * @param {boolean} [revealed]
   */
  const both = (where, phase, revealed) =>
    ["Hagebutte", "Sanddorn"].map((answer, _i, all) => {
      const top = all.map((said, i) => ({ said, votes: 20 - i, right: said === answer }));
      const chats = ["mara", "mira_live"].map((login) => ({ ...chatOf(login, TRUTHS[0]), top }));
      return draw(where, evening({ answer }, { chats }), phase && question(phase, revealed));
    });

  it("doesn't find it in the list either, as long as the answer is covered: many show their whole desktop", () => {
    for (const where of ["host", "dock"])
      for (const phase of ["text", "buzz", null]) {
        const [one, another] = both(where, phase);
        expect(differ(one, another), `${where}, ${phase}`).toBe(null);
        expect(words(one), phase).toMatch(/Hagebutte.*Sanddorn/);
      }
  });

  it("can accept another answer once it is out, and take one for a press at any time. Helpers can do both", () => {
    const offers = (text, ...at) => words(both(...at)[0]).includes(text);
    const accepts = (...at) => offers("Counts, too", ...at);
    expect([accepts("host", "text"), accepts("host", "text", true), accepts("host", null)]).toEqual([
      false,
      true,
      true,
    ]);
    expect([accepts("helper", "text"), accepts("helper", "text", true)]).toEqual([true, true]);
    for (const where of PLACES) expect(offers("Take it", where, "buzz"), where).toBe(true);
  });
});

describe("what a helper doesn't get to see", () => {
  const evenings = [EVENINGS.good, EVENINGS.helped, EVENINGS.rehearsal];
  const moments = [null, at("start"), question("text"), question("text", true)];
  /** All that somebody reads in the course of a show. */
  const [atHost, atHelper, inDock] = PLACES.map((where) =>
    evenings.flatMap((data) => moments.map((live) => words(draw(where, data, live)))).join("\n"),
  );
  const seen = (text) => [atHost, atHelper, inDock].map((all) => all.includes(text));

  it("is the names of viewers, and what they have written", () => {
    for (const text of [
      "Wackelpudding",
      "Donnerkuchen",
      "Pfannkuchenberg",
      "Schneckenpost",
      "Hallihallo",
      "Top viewers",
    ])
      expect(seen(text), text).toEqual([true, false, false]);
    // (the host can also look for those who aren't in any list)
    const looks = (where, more) => draw(where, EVENINGS.good, at("board"), more).includes('type="search"');
    expect(PLACES.map((where) => looks(where, { find: () => [] }))).toEqual([true, false, false]);
    expect(looks("host")).toBe(false);
  });

  it("is who else helps, or would like to", () => {
    for (const text of ["Nora", "Paul wants to help"]) expect(seen(text), text).toEqual([true, false, false]);
  });

  it("is what only the host can do", () => {
    for (const text of ["Rehearse with a made-up chat", "End the rehearsal"])
      expect(seen(text), text).toEqual([true, false, false]);
    expect(seen("Rehearsal: this chat is made up.")).toEqual([true, true, true]);
  });
});
