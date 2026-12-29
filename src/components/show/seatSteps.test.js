import { describe, expect, it } from "vitest";
import "../../i18n/show/seat.js";
import { translate } from "../../i18n/strings.js";
import { DEPARTURE } from "../../lib/launch.js";
import { ROUND_TYPES } from "../../lib/model.js";
import { counted } from "./counted.js";
import { HAND_ICONS } from "./handIcons.js";
import {
  chatIn,
  checkOf,
  handsOf,
  mineIn,
  pageOf,
  placeAfter,
  placeOf,
  readSeat,
  restOf,
  sceneOf,
} from "./seatSteps.js";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

describe("what a browser remembers of a guest", () => {
  it("is nothing at first, but their answers are covered from the beginning", () => {
    const nothing = {
      name: "",
      channel: "",
      color: null,
      emoji: null,
      hide: true,
      veil: true,
      gap: false,
      volume: 1,
      place: null,
      check: null,
    };
    for (const raw of [null, undefined, 7, "x", []]) expect(readSeat(raw)).toEqual(nothing);
  });

  it("comes back the way it was, and nobody can slip anything else in", () => {
    const stamp = { id: "me", at: 5 };
    const kept = { name: "Mira", channel: "mira_live", color: "#0ea5e9", emoji: "robot", hide: false, gap: true };
    const more = { veil: false, volume: 0.4 };
    const all = { ...kept, ...more, place: { ...stamp, was: "in" }, check: { ...stamp, sound: true } };
    expect(readSeat(JSON.parse(JSON.stringify(all)))).toEqual(all);
    expect(
      readSeat({
        ...{ name: ["x"], channel: "https://evil.example/x", color: "url(//evil.example)", emoji: "constructor" },
        ...{
          hide: 0,
          veil: 0,
          gap: 1,
          volume: 9,
          place: { ...stamp, was: "host" },
          check: { sound: "yes" },
          more: "x",
        },
      }),
    ).toEqual({
      ...{
        name: "",
        channel: "",
        color: null,
        emoji: null,
        hide: true,
        veil: true,
        gap: false,
        volume: 1,
        place: null,
      },
      check: { id: "", at: 0, sound: false },
    });
    expect(readSeat({ emoji: "chat" }).emoji).toBe(null); // (that is what a chat looks like, not a person)
  });

  it("counts for the same show and the same evening", () => {
    const kept = readSeat({ place: { id: "me", was: "in", at: 0 }, check: { id: "me", at: 0, sound: true } });
    expect(placeOf(kept, "me", 3 * HOUR)).toMatchObject({ was: "in" });
    expect(checkOf(kept, "me", 3 * HOUR)).toMatchObject({ sound: true });
    for (const [id, now] of [
      ["me", 13 * HOUR],
      ["somebody else", HOUR],
      [null, HOUR],
    ])
      expect([placeOf(kept, id, now), checkOf(kept, id, now)]).toEqual([null, null]);
  });

  it("isn't for hours that they were turned away", () => {
    for (const was of ["refused", "out"]) {
      const kept = readSeat({ place: { id: "me", was, at: 0 } });
      expect(placeOf(kept, "me", 9 * MINUTE)).toMatchObject({ was });
      expect(placeOf(kept, "me", 11 * MINUTE)).toBe(null);
    }
  });
});

describe("which page there is", () => {
  const room = (standing) => ({ status: "connected", me: { id: "me", standing } });

  it.each([
    // what the host's door says · how far they had got before the page was loaded again
    [null, null, "form"], // (nobody has to wait for an answer to fill that in)
    ["new", null, "form"],
    ["waiting", "asked", "waiting"],
    ["in", "asked", "in"],
    ["refused", "asked", "refused"],
    ["out", "in", "out"],
    ["old", "in", "old"],
    [null, "asked", "connecting"],
    ["new", "asked", "connecting"],
    [null, "in", "back"],
    ["in", "in", "in"],
    ["new", "in", "form"], // (another evening: they aren't known any more)
    ["refused", "in", "out"], // (the door says "no" to both, but somebody who was in is told something else)
    ["refused", "out", "out"],
    [null, "refused", "refused"],
    [null, "out", "out"],
    ["in", "refused", "in"], // (the host has thought better of it)
    ["in", "left", "left"], // (the host hasn't heard of it yet)
    ["new", "left", "left"],
    [null, "left", "left"],
  ])("%s, after %s: %s", (standing, was, page) => {
    expect(pageOf(room(standing), was)).toBe(page);
    expect(pageOf(room(standing), placeAfter(standing, was))).toBe(page); // (it stays the same once that is written down)
  });

  it("is about the link when that is no good", () => {
    expect(pageOf(null)).toBe("link");
    expect(pageOf({ status: "error", me: { id: null, standing: null } }, "in")).toBe("link");
  });

  it.each([
    [null, "in", "offline"],
    [null, "asked", "offline"],
    ["waiting", "asked", "offline"],
    ["in", "in", "in"], // (in the middle of the game: the pad says it)
    [null, null, "form"],
    ["refused", "asked", "refused"],
  ])("without the internet, %s, after %s: %s", (standing, was, page) => {
    expect(pageOf({ ...room(standing), status: "error" }, was)).toBe(page);
  });
});

describe("what somebody who is in gets to see", () => {
  const all = { state: {}, present: { stage: "question" }, live: {}, show: { cover: null } };
  const scene = (more) => sceneOf({ ...all, ...more });
  const under = (card, stage = "question") => scene({ present: { stage }, show: { cover: { card } } });

  it("is the game, unless there is something in front of it", () => {
    expect(scene()).toBe("table");
    expect(scene({ launching: true, present: { stage: "start" } })).toBe("flight");
    for (const card of ["break", "ads"]) expect(under(card)).toBe("pause");
    expect(under("thanks", "end")).toBe("thanks");
  });

  it("is everything there is to get ready with, whatever the viewers look at meanwhile", () => {
    for (const stage of ["lobby", "start"]) {
      expect(scene({ present: { stage } })).toBe("lobby");
      for (const card of ["soon", "break", "ads"]) expect(under(card, stage)).toBe("lobby");
      expect(under("thanks", stage)).toBe("thanks");
    }
  });

  it("isn't decided before enough is known: in the middle of a game that is everything, before it very little", () => {
    for (const channel of ["state", "present", "live"]) expect(scene({ [channel]: null }), channel).toBe("hello");
    expect(scene({ state: { round: 0 }, present: null })).toBe("hello");
    expect(scene({ state: { round: DEPARTURE }, present: null, live: null })).toBe("lobby");
    expect(scene({ present: { stage: "lobby" }, live: null })).toBe("lobby");
  });
});

const person = (id, score, more) => ({ id, name: id.toUpperCase(), score, color: null, emoji: null, ...more });

describe("a guest's own row", () => {
  const among = (...standings) => mineIn({ me: { row: "me" }, deviceId: "phone", live: { standings }, state: null });

  it("knows who is next to it", () => {
    const mine = among(person("a", 50), person("me", 20), person("b", 30), person("c", 10), person("d", 0));
    expect(mine).toMatchObject({ place: 2, of: 5, leads: false, level: null });
    expect([mine.above.id, mine.below.id]).toEqual(["b", "c"]); // (the nearest, not the first and the last)
  });

  it("shares its place with whoever has as many points, and in a draw nobody leads", () => {
    const top = among(person("a", 20), person("me", 20), person("b", 5));
    expect(top).toMatchObject({ place: 0, leads: true, above: null });
    expect([top.level.id, top.below.id]).toEqual(["a", "b"]);
    for (const score of [0, 20])
      expect(among(person("a", score), person("me", score))).toMatchObject({ place: 0, leads: false, below: null });
    expect(among(person("a", 0))).toBe(null);
  });

  it("is found by their device as long as nobody has said which one it is", () => {
    const state = { scores: [person("row 7", 5, { deviceIds: ["phone"] })] };
    const live = { standings: [person("row 7", 5)] };
    expect(mineIn({ me: { row: null }, deviceId: "phone", live, state })).toMatchObject({ id: "row 7" });
    expect(mineIn({ me: { row: null }, deviceId: "another", live, state })).toBe(null);
  });
});

describe("a guest's own chat", () => {
  const chat = { id: "chat:mira", login: "mira", voters: 12, sits: false, right: null, share: null };
  const show = { cast: [{ id: "me", channel: "mira" }] };
  const news = (more, live) =>
    chatIn({ show, live: { revealed: false, show: { ask: {}, chats: [{ ...chat, ...more }] }, ...live } }, "me");

  it("says how many have voted, and in the end only whether they were right", () => {
    expect(news()).toEqual({ kind: "votes", n: 12 });
    expect(news({ voters: 0 })).toBe(null);
    expect(news({ sits: true })).toEqual({ kind: "sits" });
    expect(news({}, { revealed: true })).toBe(null); // (nobody has said yet)
    expect(news({ right: true, share: 0.614 }, { revealed: true })).toEqual({ kind: "right", n: 61 });
    expect(news({ right: false, share: 0.2 }, { revealed: true })).toEqual({ kind: "wrong" });
  });

  it("is nobody else's", () => {
    expect(news({ id: "chat:tom", login: "tom" })).toBe(null);
    expect(chatIn({ show: { cast: [{ id: "me", channel: null }] }, live: { show: { chats: [chat] } } }, "me")).toBe(
      null,
    );
    expect(chatIn({ show: null, live: null }, "me")).toBe(null);
  });
});

/* ---- while there is nothing to answer ---- */

const me = person("me", 20);
const mine = { ...me, place: 1, of: 3, leads: false, above: person("a", 21), below: person("c", 5), level: null };
const first = { ...mine, place: 0, leads: true, above: null };
const said = (pts) => ({ reveal: { results: [{ id: "me", pts, said: 1, off: null, ms: null }] }, revealed: true });
const ASKED = { stage: "question", qKey: "0-0", roundType: "choice", roundReveal: "each" };
const buzz = { roundType: "classic" };
const guess = { roundType: "number" };

/** What there is to read · what is on (of the question) · how things are · whose page it is. */
const SITUATIONS = [
  ["offline", {}, {}, { offline: true }],
  ["gone", {}, { alive: false }],
  ["watch", {}, {}, { mine: null }],
  ["watch", {}, { show: { cast: [person("h", 0, { host: true }), person("x", 0, { chat: true })] } }, { mine: null }],
  ["full", {}, { show: { cast: [person("h", 0, { host: true }), person("a", 0)] } }, { mine: null }],
  ...ROUND_TYPES.map((roundType) => [`hands.${handsOf({ roundType })}`, { stage: "intro", roundType }]),
  ["board", { stage: "board", roundType: "jeopardy" }],
  ["talk", { roundType: "whoknows" }],
  ["soon"],
  ["review", {}, { live: { review: true } }],
  ["closing", {}, { live: { closing: true } }],
  ["right", {}, { live: said(12) }],
  ["wrong", {}, { live: said(0) }],
  ["close", guess, { live: said(5) }],
  ["far", guess, { live: said(0) }],
  ["nothing", {}, { live: { revealed: true, reveal: { results: [] } } }],
  ["gain", buzz, { live: { revealed: true, reveal: { results: [] } } }, { earned: 10 }],
  ["lost", buzz, { live: { revealed: true, reveal: { results: [] } } }, { earned: -1 }],
  ["after", buzz, { live: { revealed: true, reveal: { results: [] } } }],
  ["after", { roundType: "crowdsays" }, { live: said(0) }], // (an opinion is never wrong)
  ["place", {}, { live: { showStandings: true } }],
  ["lead", {}, { live: { showRecap: true } }, { mine: first }],
  ["level", {}, { live: { showStandings: true } }, { mine: { ...first, level: person("b", 20) } }],
  ["even", {}, { live: { showStandings: true } }, { mine: { ...first, leads: false, below: null } }],
  ["won", { stage: "end" }, {}, { mine: first }],
  ["wonToo", { stage: "end" }, {}, { mine: { ...first, level: person("b", 20) } }],
  ["end", { stage: "end" }],
];
const told = ([, present, { live, ...room } = {}, here]) =>
  restOf(
    { alive: true, present: { ...ASKED, ...present }, live: { qKey: "0-0", ...live }, ...room },
    { mine, earned: 0, ...here },
  );

describe("what there is to read while nothing is asked", () => {
  it("depends on what is on, how it went, and where they stand", () => {
    for (const situation of SITUATIONS) expect(told(situation).kind).toBe(situation[0]);
  });

  it("is said in both languages, with a reason, and never with a gap in it", () => {
    for (const lang of ["de", "en"])
      for (const situation of SITUATIONS) {
        const { kind, vars } = told(situation);
        const t = (...of) => translate(lang, ...of);
        for (const text of [t(`show.seat.rest.${kind}`, vars), counted(t, `show.seat.rest.${kind}.why`, vars?.n, vars)])
          expect(text, `${lang} ${kind}`).not.toMatch(/show\.seat|[{}]|undefined|\b1 (?:Punkte|points)/);
      }
  });

  it("isn't about the question before, whose answer may still be there", () => {
    expect(told(["", {}, { live: { ...said(12), qKey: "0-9" } }]).kind).toBe("soon");
  });

  it("says in advance what every kind of round is played with, and has a sign for it", () => {
    for (const roundType of ROUND_TYPES) expect(HAND_ICONS).toHaveProperty(handsOf({ roundType }));
    expect(handsOf({ roundType: "classic", roundReveal: "end" })).toBe("text"); // (a pub quiz is written down)
  });
});
