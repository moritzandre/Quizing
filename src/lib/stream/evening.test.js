import { isDeepStrictEqual } from "node:util";
import { beforeAll, describe, expect, it } from "vitest";
import { ROUND_TEMPLATES } from "../../data/templates.js";
import { ROUND_TYPES, chatDevice, haversineKm, normalizeQuiz, scoreAnswers, spectrumScore } from "../model.js";
import { chatClock, closesAfter, seenAfter } from "./chatClock.js";
import { chatAsked, chatPart, rightAnswers } from "./chatRound.js";
import { createConductor } from "./chats.js";
import { loadNameFilter } from "./names.js";
import { clockAt, dice } from "./paperClock.js";
import { showHost, showLive, showNames } from "./payload.js";
import { knowledgeOf, openRehearsal } from "./rehearsal.js";
import { answerKey, isRight, readVote } from "./votes.js";

/** A quiz with a round of every kind, and with one whose answers all come at the end. */
function everything() {
  const rounds = ROUND_TEMPLATES.map(({ round }) => round);
  const quiz = normalizeQuiz({ title: "Everything", rounds: [...rounds, { ...rounds[0], reveal: "end" }] });
  // (the templates for pictures and clips leave the answer to whoever has the picture)
  for (const { questions = [] } of quiz.rounds)
    questions.forEach((q, i) => q.a === "" && Object.assign(q, { a: ["Eiffel Tower", "Big Ben"][i] }));
  return quiz;
}
const questionsOf = ({ questions, categories }) => questions ?? categories.flatMap((category) => category.questions);
const BINARY = { truefalse: ["True", "False"], higherlower: ["Higher", "Lower"] };

/** Two people sit at the table as well: the host knows everything at once, the guest is always wrong. */
const PEOPLE = ["host", "guest"];
const known = (q) => q.correct ?? q.target ?? q.answer ?? q.a ?? 0;
const wrong = (q, options) => (options ? +!known(q) : typeof known(q) === "number" ? known(q) + 1e6 : "no idea");

/**
 * Play all of it. The viewers are made up, but they are out there: they see a question some seconds after it was put,
 * whatever becomes of the page, which is loaded again in the middle of every third question.
 * @param {Record<string, number>} delays the chats that play, and how many seconds they are behind
 * @returns {Promise<{log: object[], told: object[], names: object}>} every question with what has come of it, everything
 *   the page has told the others, and who has won
 */
async function play(delays) {
  const clock = clockAt(1_800_000_000_000);
  const logins = Object.keys(delays);
  const log = [];
  const told = [];
  const written = []; // everything the viewers have written, and when
  const out = new Set(); // the questions whose answers are out
  let kept = null; // what the page writes down
  let page = null; // how the page hears the chats
  let show = null;
  let press = null;

  const viewers = openRehearsal(
    logins,
    { message: (message) => (written.push({ ...message, at: clock.now() }), page.message(message)) },
    { viewers: 40, delayOf: (login) => delays[login], every: clock.every, random: dice(7) },
  );
  const openChat = (_, on) => {
    page = on;
    on.link("on");
    logins.forEach((login) => on.channel(login, { state: "on", id: `room-${login}` }));
    return { close() {} };
  };
  const load = async () => {
    show?.close();
    show = createConductor(
      {
        onBuzz: (one) => !!(press = { ...one, at: clock.now() }),
        memory: { read: () => JSON.parse(kept), write: (value) => (kept = JSON.stringify(value)) },
        settings: { delays, names: "all" },
      },
      { openChat, now: clock.now, every: clock.every },
    );
    show.cast(logins.map((login) => ({ id: chatDevice(login), login, name: login, color: null })));
    show.subscribe(() => told.push({ ...show.get(), isOut: out.has(show.get().key) }));
    await loadNameFilter();
  };

  const put = async (round, ri, q, qi) => {
    const options = BINARY[round.type] ?? q.options;
    const what = { round, q, qi, options, timer: round.timer, points: q.points, lang: "en" };
    const one = { ...what, key: `evening/${ri}-${qi}`, asked: chatAsked(round, q, { options }), at: clock.now() };
    log.push(one);
    viewers.ask(one.asked, knowledgeOf(round, q));
    show.ask(one.key, what);
    clock.pass(2);
    if (log.length % 3) return one;
    clock.pass(6);
    await load();
    show.ask(one.key, what);
    return one;
  };
  /** Everybody races for the buzzer. The guest is there first, and the longer it takes, the less there is to win. */
  const race = (one) => {
    const table = { by: null, out: [], fresh: 0, misses: 0 };
    const tell = (news) => show.buzzer(one.key, Object.assign(table, news));
    press = null;
    one.prices = [[one.at, one.points]];
    tell({ by: "guest" });
    clock.pass(1);
    tell({ by: null, out: ["guest"], misses: 1 });
    one.freeAt = clock.now();
    for (let i = 1; !press && i < 60; i++) {
      clock.pass(1);
      one.prices.push([clock.now(), one.points - i]);
      show.worth(one.key, one.points - i);
    }
    one.press = press;
    one.said = show.get().aux.chats.map(({ top }) => top);
    if (press) tell({ by: press.id, said: press.said });
  };
  /** Everybody answers, and the game waits until all chats are done. */
  const wait = (one) => {
    for (let i = 0; i < 400 && show.left(one.key) > 0; i++) clock.pass(0.25);
    one.waited = clock.now() - one.at;
    one.ready = show.get().ready[one.key];
  };
  const reveal = (one) => {
    const { ready, round, q, options, key } = one;
    if (ready) {
      const answers = { host: known(q), guest: wrong(q, options), ...ready.answers };
      const pins = { host: q, guest: { lat: -48, lng: 178 }, ...ready.pins };
      const took = { host: 2500, guest: 2500 };
      const ids = [...PEOPLE, ...logins.map(chatDevice)];
      one.paid = scoreAnswers(round, q, { ...ready, ids, answers, pins, took });
    }
    out.add(key);
    show.over(key, { counts: true });
    viewers.ask(null);
    one.shown = show.get().live;
    one.first = show.get().names.first;
  };

  await load();
  clock.pass(240); // (people come in, and say hello)
  show.begin();
  for (const [ri, round] of everything().rounds.entries()) {
    const all = [];
    for (const [qi, q] of questionsOf(round).entries()) {
      const one = await put(round, ri, q, qi);
      all.push(one);
      if (round.reveal === "end") {
        clock.pass(13); // (the next one comes before the last vote for this one)
        continue;
      }
      if (chatPart(round) === "buzzer") race(one);
      else wait(one);
      reveal(one);
      clock.pass(20);
    }
    if (round.reveal !== "end") continue;
    all.forEach(wait);
    all.forEach(reveal);
  }
  clock.pass(6);
  for (const one of log) one.written = written.filter(({ at }) => at >= one.at && at < one.at + 60_000);
  return { log, told, names: show.get().names };
}

/** Once more by hand: what the viewers of a chat have answered as long as their time was running. */
function recount({ at, asked, timer, written }, login, delays) {
  const { seconds } = chatClock(asked.phase, { timer, delays: Object.values(delays) });
  const [opens, closes] = [seenAfter(delays[login]), closesAfter(seconds, delays[login])].map((ms) => at + ms);
  const words = asked.answers;
  const right = words ? "right" : asked.correct;
  const said = new Map(); // where words are typed, all that somebody has tried, otherwise only the last thing
  for (const message of written) {
    const inTime = message.home === `room-${login}` && message.at >= opens && message.at < closes;
    const value = inTime ? readVote(message, asked) : null;
    if (value == null) continue;
    const answer = !words ? value : isRight(value, words) ? right : answerKey(value);
    said.set(message.user, new Set([...(words ? (said.get(message.user) ?? []) : []), answer]));
  }
  const all = [...said.values()].map((mine) => [...mine]);
  const many = (answer) => all.filter((mine) => mine.includes(answer)).length;
  return {
    voters: all.length,
    share: many(right) / all.length,
    most: Math.max(...all.flat().map(many)) / all.length,
    middle: all.flat().sort((a, b) => a - b)[(all.length - 1) >> 1],
    votes: asked.options?.map((_, i) => many(i)),
  };
}

/** What the rules say a chat gets. (The host knows everything, so the best guess of all chats comes second.) */
function due({ round: { type }, q }, chats, { off, share, middle, isRight }) {
  if (type === "spectrum") return spectrumScore(middle, q.target, q.points, q.band);
  const isClosest = off === Math.min(...chats.map((chat) => chat.off));
  if (["number", "map"].includes(type)) return off === 0 ? q.points : isClosest ? Math.round(q.points / 2) : 0;
  return Math.round(q.points * (chats.length > 1 ? share : +isRight));
}

describe.each([
  ["two chats", { mia: 3, tom: 9 }],
  ["a single chat", { mia: 6 }],
])("a whole evening with %s", (_, delays) => {
  const logins = Object.keys(delays);
  let log, told, names;
  beforeAll(async () => ({ log, told, names } = await play(delays)));
  const all = (...parts) => log.filter(({ round }) => parts.includes(chatPart(round)));

  it("has every kind of round in it, and every question comes to its end", () => {
    expect(new Set(log.map(({ round }) => round.type))).toEqual(new Set(ROUND_TYPES));
    for (const { round, timer, asked, waited, ready } of all("votes", "crowd")) {
      const { ends } = chatClock(asked.phase, { timer, delays: Object.values(delays) });
      if (round.reveal !== "end") expect(waited).toBeLessThanOrEqual(ends + 250);
      expect(Object.keys(ready.voters)).toEqual(logins.map(chatDevice));
    }
    const isShown = ({ shown }) => !!shown?.chats.some(({ value }) => value != null);
    expect(log.filter(isShown)).toEqual(all("votes", "crowd", "buzzer"));
  });

  it("pays every chat what the rules say", () => {
    for (const one of all("votes").filter(({ round }) => round.reveal !== "end")) {
      const { round, q, ready, paid } = one;
      const chats = logins.map((login) => {
        const id = chatDevice(login);
        const [said, pin] = [ready.answers[id], ready.pins[id]];
        const off = pin ? haversineKm(pin.lat, pin.lng, q.lat, q.lng) : Math.abs(said - q.answer);
        return { ...recount(one, login, delays), id, said, off, isRight: said === (q.correct ?? q.answer) };
      });
      for (const chat of chats) {
        const { id, said, voters, share, most, middle } = chat;
        expect(ready.voters[id]).toBe(voters);
        if (["number", "spectrum"].includes(round.type)) expect(said).toBe(middle);
        else if (round.type === "map") expect(said).toBeUndefined();
        else expect(chat.isRight ? share === most : share <= 0.5).toBe(true);
        expect(paid[id] ?? 0).toBe(due(one, chats, chat));
      }
    }
  });

  it("takes the chats for the crowd whose opinion is asked", () => {
    for (const one of all("crowd")) {
      const votes = logins.map((login) => recount(one, login, delays).votes);
      expect(one.ready.crowd).toEqual(votes[0].map((_, i) => votes.reduce((sum, chat) => sum + chat[i], 0)));
      expect(Object.keys(one.paid).every((id) => PEOPLE.includes(id))).toBe(true);
    }
  });

  it("gives the buzzer to a chat that has the answer, for what it was worth on its viewers' screens", () => {
    const [clear, unclear] = [true, false].map((yes) => all("buzzer").filter(({ press }) => !!press === yes));
    expect(clear.length).toBeGreaterThan(8 * unclear.length);
    // (in a chat that doesn't get it, there are too many who say something else)
    const isQuarrel = ([first, second]) => first.votes < 2 * (second?.votes ?? 0) || !first.right;
    expect(unclear.every(({ said }) => said.every(isQuarrel))).toBe(true);
    for (const { press, freeAt, prices, round, q } of clear) {
      expect(rightAnswers(round.type, q)).toContain(press.said);
      expect(press.at - freeAt).toBeGreaterThanOrEqual(seenAfter(delays[press.login]));
      const typedAt = press.at - delays[press.login] * 1000;
      expect(press.worth).toBe(prices.findLast(([since]) => since <= typedAt)?.[1] ?? q.points);
    }
  });

  it("lets nothing out before the answer is", () => {
    // whatever is told passes the checks of the room as it is
    const isKept = (check, what) => isDeepStrictEqual({ ...check(what), ...what }, check(what));
    const isTold = ({ live, aux, names }) =>
      isKept(showHost, aux) && isKept(showNames, names.picture) && (!live || isKept(showLive, live));
    expect(told.filter((one) => !isTold(one))).toEqual([]);

    const answers = Object.fromEntries(log.map(({ key, asked }) => [key, asked?.answers ?? []]));
    const secrets = told.filter(({ live, isOut }) => live && !isOut);
    expect(new Set(secrets.map(({ key }) => key)).size).toBe(all("votes", "crowd", "buzzer").length);
    const isLeak = ({ key, live, names }) =>
      live.chats.some(({ value, share, counts, right }) => [value, share, counts, right].some((it) => it !== null)) ||
      answers[key].some((answer) => JSON.stringify(live).includes(answer)) ||
      key === `evening/${names.picture.qKey}`;
    expect(secrets.filter(isLeak)).toEqual([]);
  });

  it("knows which viewers were best, at every question and in the end", () => {
    // (in the end they may all be from one chat: at the buzzer the one that is less far behind is mostly first)
    const first = all("votes").flatMap((one) => one.first);
    expect(new Set(first.map(({ chat }) => chat))).toEqual(new Set(logins.map(chatDevice)));
    expect(names.mine).toHaveLength(15);
    expect(names.picture.top.map(({ place }) => place)).toEqual([1, 2, 3, 4, 5]);
  });
});
