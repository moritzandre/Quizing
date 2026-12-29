/* ====================================================================
   WHAT THE PANEL OF A SHOW HAS TO SAY
   --------------------------------------------------------------------
   Whoever runs a show looks at the panel out of the corner of an eye, for
   two hours, and has a hundred people waiting whenever something is wrong.
   So what is fine is a single word, what isn't comes with a sentence that
   says what helps, and the most pressing one is on top. Here is decided
   what that is; the words are in i18n/show/panel.js, how it all looks is up
   to components/show/ShowPanel.jsx.

   Everything is read from `host.show` (payload.js): the host's page, the
   pages of the helpers and the docks in OBS all have the same.
   Pure and framework-free.
   ==================================================================== */

import { beforeStart } from "../model.js";
import { answerKey } from "./votes.js";

/** For so many minutes a card can lie over the picture. (Ads on Twitch take three at the most.) */
export const MINUTES = { soon: [2, 5, 10, 15], break: [1, 3, 5, 10], ads: [1, 2, 3] };

/** From here on (s between two messages) a chat keeps people from changing their vote in time. */
const SLOW = 10;
/** From here on (ms) the way of a press is so long that others are faster. */
const LONG_WAY = 250;
/** So many of the most frequent answers are listed; where every chat has its own, so many of each. */
const LISTED = 6;
const LISTED_EACH = 2;

const isOff = ({ state }) => state === "off";
const isLost = ({ link }) => link === "lost" || link === "refused";
/** So many minutes somebody must have followed a channel to write there; 0 = just follow it, -1 = no such rule. */
const isForFollowers = ({ followers }) => followers >= 0;
const shutsOut = (chat) => chat.emotesOnly || chat.subsOnly || isForFollowers(chat);

/* ---- three lamps ---- */

const lamp = (tone, word) => ({ tone, word });

function chatLamp(data) {
  const chats = data.chats.filter((chat) => !isOff(chat));
  if (!chats.length) return lamp("off", "none");
  if (data.rehearsal) return lamp("made", "rehearsal");
  if (isLost(data)) return lamp("bad", data.link);
  if (data.link !== "on") return lamp("wait", "connecting");
  if (chats.some(({ state }) => state === "missing" || state === "suspended")) return lamp("warn", "missing");
  if (chats.some(({ state }) => state === "joining")) return lamp("wait", "connecting");
  return chats.some(shutsOut) ? lamp("warn", "limited") : lamp("good", "on");
}

function pictureLamp({ there, onAir, seen }) {
  if (there) return lamp("good", onAir ? "onAir" : "there");
  return seen ? lamp("bad", "gone") : lamp("warn", "never");
}

/**
 * How the three things are doing that a show can't do without.
 * @param {object} data `host.show`
 * @param {string} [status] of our own connection to the room: "connected", "connecting", "error", or "alone" = it is
 *   there, but the host isn't
 * @returns {Record<"room"|"chat"|"picture", {tone: "good"|"wait"|"warn"|"bad"|"off"|"made", word: string}>} `made` = it
 *   is only made up
 */
export function lampsOf(data, status = "connected") {
  return {
    room:
      { connecting: lamp("wait", "connecting"), error: lamp("bad", "gone"), alone: lamp("bad", "alone") }[status] ??
      lamp("good", "on"),
    chat: chatLamp(data),
    picture: pictureLamp(data.picture),
  };
}

/* ---- what is wrong, and what helps ---- */

/** What a streamer types in the chat to be rid of a rule. */
const COMMANDS = {
  emotesOnly: "/emoteonlyoff",
  subsOnly: "/subscribersoff",
  followersFor: "/followersoff",
  followers: "/followersoff",
  slow: "/slowoff",
  unique: "/uniquechatoff",
};

/** Minutes, in the largest unit that comes out even: 1440 → 1 day. */
function spanOf(minutes) {
  if (minutes >= 1440 && minutes % 1440 === 0) return { unit: "day", n: minutes / 1440 };
  return minutes >= 60 && minutes % 60 === 0 ? { unit: "hour", n: minutes / 60 } : { unit: "minute", n: minutes };
}

/**
 * Everything that keeps the show from being seen, or viewers from voting; the worst first.
 * @param {object} data `host.show`
 * @param {{status?: string, where?: "host"|"helper"|"dock"}} [at] `where` = who is told: a helper can't get at the OBS
 *   of the host. (That a helper's own page is cut off, it says itself: see Helper.jsx.)
 * @returns {Array<{id: string, tone: "bad"|"warn"|"note", text: string, span: ?{unit: string, n: number}, n: number,
 *   who: string[], all: boolean, command: ?string}>} `text` = the last part of its key; `who` = which chats it is
 *   about, `all` = there are no others; `command` = what ends it, typed in that chat; `id` stays the same until there
 *   is something new about it
 */
export function troublesOf(data, { status = "connected", where = "host" } = {}) {
  const { chats, rehearsal, picture } = data;
  const heard = rehearsal || isLost(data) ? [] : chats.filter((chat) => !isOff(chat));
  const list = [];
  const say = (tone, text, { about = [], n = 0, span = null } = {}) => {
    const who = about.map(({ login }) => login);
    const id = [text, n, span?.n, ...who].join(" ");
    list.push({ id, tone, text, span, n, who, all: chats.length <= 1, command: COMMANDS[text] ?? null });
  };
  const sayOf = (tone, text, isSo, more = () => ({})) => {
    const about = heard.filter(isSo);
    if (about.length) say(tone, text, { about, ...more(about) });
  };
  const forHelper = where === "helper" ? "Helper" : "";

  if (where === "host" && (status === "connecting" || status === "error")) say("bad", "cutOff");
  if (!picture.there && picture.seen) say("bad", `pictureGone${forHelper}`);
  if (chats.some((chat) => !isOff(chat)) && !rehearsal && isLost(data))
    say("bad", data.link === "lost" ? "chatLost" : "chatRefused");
  sayOf("bad", "emotesOnly", ({ emotesOnly }) => emotesOnly);
  sayOf("bad", "subsOnly", ({ subsOnly }) => subsOnly);
  if (!picture.there && !picture.seen) say("warn", `pictureNever${forHelper}`);
  sayOf("warn", "missing", ({ state }) => state === "missing");
  sayOf("warn", "suspended", ({ state }) => state === "suspended");
  // (each chat may have a time of its own for that. Then it isn't worth a number)
  const times = new Set(heard.filter(isForFollowers).map(({ followers }) => followers));
  const [minutes] = times.size === 1 ? times : [0];
  sayOf("warn", minutes ? "followersFor" : "followers", isForFollowers, () => ({
    span: minutes ? spanOf(minutes) : null,
  }));
  sayOf(
    "note",
    "slow",
    ({ slow }) => slow >= SLOW,
    (about) => ({ n: Math.max(...about.map(({ slow }) => slow)) }),
  );
  sayOf("note", "unique", ({ unique }) => unique);
  return list;
}

/* ---- people ---- */

const nameOf = ({ name }) => name.trim().toLowerCase();
const isWaiting = ({ standing }) => standing === "waiting";
/** Who else helps is the host's own business. */
const mayKnowOf = (where) => (one) => where === "host" || one.role === "guest";

/**
 * Somebody of the same name who is in already, or has been: "that's Mia again", with another device. (Rather the one
 * who is gone at the moment, if there are several. Whoever has got past the door by themselves has a place of their
 * own, so then the other one has to be gone.)
 */
function beforeOf(one, guests) {
  const same = guests.filter(
    (other) => other !== one && !isWaiting(other) && other.role === one.role && nameOf(other) === nameOf(one),
  );
  return same.find(({ standing }) => standing === "away") ?? (isWaiting(one) ? same[0] : null) ?? null;
}

/**
 * Who knocks.
 * @param {object} data `host.show`
 * @param {string} where
 * @returns {object[]} `before` = who they may be, somebody whom the host knows already; null = nobody
 */
export const knocksOf = ({ guests }, where) =>
  guests
    .filter(isWaiting)
    .filter(mayKnowOf(where))
    .map((one) => ({ ...one, before: beforeOf(one, guests) }));

/**
 * Who has a place in the show: the guests first, then (only on the host's own page) those who help, and at the end
 * those who have said goodbye.
 * @param {object} data `host.show`
 * @param {string} where
 * @returns {object[]} Whoever has come in by themselves, because the door is open, has something to ask of the host:
 *   `before` as above, and `bringsChat` = the chat that they name doesn't play yet: anybody can name any channel
 */
export function peopleOf({ guests, chats }, where) {
  const inside = guests.filter((one) => !isWaiting(one)).filter(mayKnowOf(where));
  const place = ({ role, left }) => (left ? 2 : role === "guest" ? 0 : 1);
  return inside
    .map((one) => {
      const alone = one.standing === "in" && one.invited === false && one.role === "guest";
      const before = alone ? beforeOf(one, guests) : null;
      const plays = chats.some(({ login }) => login === one.channel);
      return { ...one, before, bringsChat: alone && !before && !!one.channel && !plays };
    })
    .sort((a, b) => place(a) - place(b));
}

/**
 * How somebody is doing who is in, the worst first.
 * @param {object} one of `peopleOf`; `seated` = they have a place at the table, where there is only room for so many,
 *   `left` = they have said goodbye, and their place is kept for them
 * @returns {{tone: "good"|"warn"|"note"|"off", word: string}}
 */
export function newsOf({ role, standing, sound, ready, lag, left = false, seated = true }) {
  if (left) return { tone: "off", word: "left" };
  if (standing === "away") return { tone: "warn", word: "away" };
  if (role === "helper") return { tone: "good", word: "helps" };
  if (!seated) return { tone: "warn", word: "noPlace" };
  if (!sound) return { tone: "warn", word: "silent" };
  if (!ready) return { tone: "warn", word: "notReady" };
  return lag >= LONG_WAY ? { tone: "note", word: "slow" } : { tone: "good", word: "fine" };
}

/* ---- what may be seen where ---- */

/**
 * May this page know the answer? Not if whoever looks at it is guessing: a host who plays along, on their own page or
 * with a dock in their own OBS. The pages of the helpers always have it: somebody has to judge.
 */
export const knowsAnswer = ({ plays }, where) => where === "helper" || !plays;

/**
 * @typedef {object} Asked
 * @property {?string} stage null = we don't know that, nor `phase`
 * @property {?string} phase how the chats answer; null = they aren't asked
 * @property {?string} usual how they answer in this round, as far as we have seen
 * @property {?boolean} out the answer has been given; null = we don't know that
 * @property {boolean} taken somebody has the buzzer
 * @property {boolean} put the chats have got this question. Until then, all that is known of them is about the last one
 */

/**
 * What is going on, as far as the panel has to know it.
 * @param {?{stage: string, revealed: boolean, show: ?object, taken?: boolean}} live the first three as in the `live`
 *   payload; null = this page hasn't been told
 * @param {?Asked} [before] what was going on a moment ago
 * @returns {Asked}
 */
export function askedOf(live, before = null) {
  if (!live) return { stage: null, phase: null, usual: null, out: null, taken: false, put: true };
  const { stage = null, revealed, show, taken } = live;
  // (at the end of the game, all that is known of the chats is still about its last question)
  const isAsking = stage === "question";
  const phase = (isAsking && show?.ask?.phase) || null;
  // (within a round, all questions are answered in the same way: that is known before the chats have got the next one)
  const usual = phase ?? (isAsking || stage === "board" ? (before?.usual ?? null) : null);
  return { stage, phase: isAsking ? usual : null, usual, out: !!revealed, taken: !!taken, put: phase !== null };
}

/** Everything that the chats have answered, to be compared. */
const answersIn = ({ chats }) => JSON.stringify(chats.map(({ voters, top }) => [voters, top]));
/** The same show, before any chat has answered. */
const unanswered = (data) => ({
  ...data,
  chats: data.chats.map((chat) => ({ ...chat, voters: 0, sits: false, left: 0, top: [] })),
});
/**
 * The same answers as to the last question: have they been given to this one, too? `live` says how many there are, and
 * with the answer also what a chat has typed, if that was right.
 */
const areToThis = (show, { chats }) =>
  chats.every(({ id, voters, top: [most] }) => {
    const chat = show?.chats.find((one) => one.id === id);
    return chat?.voters === voters && (!most || (most.right && chat.value === most.said));
  });

/**
 * Keeps what the chats say with the question that it is about. The table is at the next one some seconds before they
 * are, and until then all that is known of them is about the last one. And what is asked comes with another message
 * than what has been answered: either of them may be the first to arrive. So what they have said goes with its
 * question, and the same again isn't about the next one: whoever taps on "also right" means what is on their screen.
 * @param {?Step} before what came out of this a moment ago; null = the page has just been opened
 * @param {?object} live see `askedOf`; `qKey` = another question has another one, `review` = a pub-quiz round is gone
 *   through again: everybody has answered long ago, and with the answer we hear what they have said
 * @param {object} data `host.show`
 * @returns {Step}
 * @typedef {{asked: Asked, data: object, later: boolean, key: ?string, said: ?string, left: boolean}} Step `data` = as
 *   far as it is about this question, `later` = they have answered it, and we'll hear that with the answer, `said` =
 *   what the chats have answered the last time that they were asked (null = we haven't seen that), `left` = that was
 *   another question than this one
 */
export function follow(before, live, data) {
  const asked = askedOf(live, before?.asked);
  const isAsking = asked.stage === "question";
  const key = live?.qKey ?? null;
  const answers = answersIn(data);
  let { said = null, left = false } = before ?? {};
  if (before && live && !(isAsking && key === before.key)) left = true;
  // (some of it may have come late. But in a review all of it is there already: then it is about this question)
  if (said !== null && !asked.put && !live.review) said = answers;
  const isOurs = said === null ? asked.put : !left || (asked.put && (answers !== said || areToThis(live?.show, data)));
  if (isOurs) [said, left] = [answers, false];
  const later = isAsking && !!live.review && !isOurs;
  return { asked, data: isOurs ? data : unanswered(data), later, key, said, left };
}

/** Is there something to answer, or at any moment again? Not before the first round, and not when it's all over. */
export const isUnderWay = ({ stage }) => stage === null || !(beforeStart(stage) || stage === "end");

/**
 * Is there a list of what the chats have typed? Where words are asked for, from the start: then it doesn't have to open
 * with the first of them. (A page that hasn't been told goes by whether there are any.) But it shows the way to the
 * answer, so whoever guesses only gets to see it with the answer.
 */
export const listsSayings = (data, where, { stage, phase, out }) =>
  (knowsAnswer(data, where) || out === true) &&
  (stage === null ? data.chats.some(({ top }) => top.length > 0) : phase === "text" || phase === "buzz");

/** Can it be decided now that a question doesn't count? Only once it is over, and if the chats have had part in it. */
export const mayStrike = ({ phase, out }) => out === null || (out && phase !== null);

/* ---- what the chats say ---- */

/** The time (ms) until the last chat is done. Nobody waits for one that can't be heard. */
export const timeLeft = (data) =>
  isLost(data) ? 0 : Math.max(0, ...data.chats.map(({ state, left }) => (state === "on" ? left : 0)));

/** How many have voted, in all chats together. */
export const votersOf = ({ chats }) => chats.reduce((sum, { voters }) => sum + voters, 0);

/**
 * The most frequent answers, where words are typed.
 * @param {object[]} chats of `host.show`
 * @param {{phase: ?string, out: ?boolean}} asked see `askedOf`
 * @param {boolean} [covered] the answer is. Then nobody may read here which of them is right
 * @returns {Array<{chat: ?object, rows: Array<{key: string, said: string, votes: number, right: boolean, struck:
 *   boolean}>}>} `chat` = whose answers these are: while there is a buzzer to win, every chat has its own. Otherwise
 *   the same answer is the same for all of them
 */
export function sayingsOf(chats, { phase, out }, covered = false) {
  const toRow = ({ right, ...one }) => ({ ...one, right: right && !covered });
  if (phase === "buzz" && !out) {
    const most = chats.length > 1 ? LISTED_EACH : LISTED;
    return chats
      .map((chat) => ({
        chat,
        rows: chat.top.slice(0, most).map((one) => toRow({ ...one, key: answerKey(one.said) })),
      }))
      .filter(({ rows }) => rows.length);
  }
  const all = new Map();
  for (const { said, votes, right, struck } of chats.flatMap(({ top }) => top)) {
    const key = answerKey(said);
    const same = all.get(key);
    if (!same) all.set(key, { key, said, votes, right, struck });
    else Object.assign(same, { votes: same.votes + votes, right: same.right || right, struck: same.struck && struck });
  }
  const rows = [...all.values()].sort((a, b) => b.votes - a.votes).slice(0, LISTED);
  return rows.length ? [{ chat: null, rows: rows.map(toRow) }] : [];
}

/** So far (share, and votes on top) one answer has to be ahead of another before they change places. */
const AHEAD = 1.15;

/**
 * Puts answers in an order that somebody can read, and tap on: two that are neck and neck don't change places with
 * every vote. And as long as a hand is over them, everything stays where it is; what is new comes last, if there is
 * room.
 * @template {{key: string, votes: number}} Row
 * @param {Row[]} shown as they stand there now
 * @param {Row[]} rows the most frequent one first
 * @param {boolean} [held] there is a hand over them
 * @returns {Row[]}
 */
export function steady(shown, rows, held = false) {
  const placeOf = ({ key }) => {
    const at = shown.findIndex((row) => row.key === key);
    return at < 0 ? shown.length : at;
  };
  const isNew = (row) => placeOf(row) === shown.length;
  const list = [...rows].sort((a, b) => placeOf(a) - placeOf(b));
  // (nothing of it left: that's another question)
  if (held && !list.every(isNew)) {
    const kept = shown.map((old) => rows.find(({ key }) => key === old.key) ?? old);
    return [...kept, ...list.filter(isNew)].slice(0, Math.max(shown.length, rows.length));
  }
  for (let i = 1; i < list.length; i++)
    for (let k = i; k > 0 && list[k].votes > list[k - 1].votes * AHEAD + 1; k--)
      [list[k - 1], list[k]] = [list[k], list[k - 1]];
  return list;
}

/**
 * What the button says that brings the answer.
 * @param {{closing: boolean, secs: number}} now `closing` = it has been pressed, and the last votes are still coming
 *   in; `secs` = so long the chats have
 * @returns {"now"|"chatHas"|"press"|"counting"} "chatHas" = the first press waits for them, "press" = one more doesn't
 */
export function revealWord({ closing, secs }) {
  if (closing) return secs > 0 ? "press" : "counting";
  return secs > 0 ? "chatHas" : "now";
}

/* ---- what lies over the picture ---- */

/**
 * @param {?number} until when it is to be over (ms since 1970), null = open end
 * @param {number} now
 * @returns {?number} the seconds that are left
 */
export const untilOf = (until, now) => (until == null ? null : Math.max(0, Math.ceil((until - now) / 1000)));
