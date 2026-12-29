/* ====================================================================
   WHAT THE BROADCAST PICTURE SHOWS, AND WHEN
   --------------------------------------------------------------------
   Picture.jsx draws; what there is to draw is decided here: is it a card,
   the flight, or the game? What does the chat have to do right now, and
   what has come of it? Who is ahead, who has answered?

   The chat's line is what a viewer looks for who has just come in. So it
   goes by what the chats are asked (`live.show.ask`), never by the kind of
   round, and by their own clock: as long as there is time on it, a vote
   counts. Before the answer is out, it never says who or what is ahead.

   Pure: what comes out are the names of texts (i18n/show/picture.js), and
   what stands in them.
   ==================================================================== */

import { writeNumber } from "../../lib/guess.js";
import { HOST_DEVICE, HOST_RUN_TYPES, beforeStart, boardDone, leadersOf, rankStandings } from "../../lib/model.js";
import { partiesOf } from "../../lib/stream/layouts.js";

/** The host is cut off: so long (ms) the last question stays, then it looks like any other break. */
export const PATIENCE = 20_000;

/** What a chat says to these can only be close, not right. */
const GUESSES = ["number", "slider", "map"];

/* ---- the whole picture ---- */

/** Does the host hear the chat that reads along here? (A guest may stream this picture, and their chat sits out.) */
function isAskedHere({ show, mine }) {
  if (!mine || mine === HOST_DEVICE) return true;
  const own = show.cast.find(({ id }) => id === mine)?.channel;
  return !!own && chatsOf({ show }).some(({ channel }) => channel === own);
}

/**
 * What the picture is about.
 * @param {object} room what usePresenterRoom returns
 * @param {boolean} [lost] the host has been gone for longer than `PATIENCE`
 * @returns {"boarding"|"launch"|"game"|"break"|"ads"|"thanks"|"survey"} "boarding" = everybody is getting ready. As
 *   long as nothing is known at all, it looks like that, too. "survey" = the host asks the chat something
 */
export function sceneOf(room, lost = false) {
  const { present, live, launching, show } = room;
  const early = !present || !show || beforeStart(present.stage);
  let card = show?.cover?.card;
  if (card === "survey" && !isAskedHere(room)) card = early ? null : "break";
  if (card && card !== "soon") return card;
  if (early) {
    // (`live` may be the first to know that we have arrived)
    const flying = !!show && present?.stage === "start" && (launching || (!!live && !beforeStart(live.stage)));
    return flying ? "launch" : "boarding";
  }
  if (lost) return "break";
  return card === "soon" ? "boarding" : "game";
}

/**
 * What there is to tell somebody who has opened this page. No viewer ever reads it.
 * @param {object} at
 * @param {boolean} at.broken the link leads nowhere
 * @param {boolean} at.old there is a newer one
 * @param {boolean} at.inside this page is in OBS, and `at.onAir`: in a stream
 * @param {boolean} at.empty there has never been a show on it
 * @param {boolean} at.touched somebody sits in front of it (or it may be another program that shows it)
 * @returns {?("linkBroken"|"linkOld"|"waiting")} the name of a text, `show.picture.<…>`
 */
export function noteOf({ broken, old, inside, onAir, empty, touched }) {
  if (broken) return "linkBroken";
  if (old) return onAir ? null : "linkOld";
  return empty && touched && !inside ? "waiting" : null;
}

/** What `live` says about the question that is on. (It can be a moment behind `present`, or ahead of it.) */
const nowOf = ({ present, live }) => (!live?.qKey || live.qKey === present?.qKey ? live : null);

/** Is somebody still to answer? */
const isAsking = (room) => room.present?.stage === "question" && !!nowOf(room) && !nowOf(room).revealed;

/** Those in the cast whose chats play: a chat with a row of its own, or a streamer who shares one with it (`together`). */
export const chatsOf = ({ show }) => show?.cast.filter((one) => one.chat || one.together) ?? [];

/** Does any chat play in this show? */
export const chatsPlay = (room) => !!room.live?.show || chatsOf(room).length > 0;

/** The only chat there is (it may speak for itself), or null. */
export function onlyChat(room) {
  const asked = room.live?.show?.chats ?? [];
  const chats = asked.length ? asked : chatsOf(room);
  return chats.length === 1 ? chats[0] : null;
}

/**
 * The countdown to be seen: the chats' own if they are asked, else the table's.
 * @returns {?{secs: number, left: number, run: boolean}}
 */
export function clockOf(room) {
  if (!isAsking(room) || !room.alive) return null;
  const { show, clock } = nowOf(room);
  return show?.ask ? show.clock : clock;
}

/* ---- the chat's line ---- */

/**
 * @typedef {object} Said
 * @property {string} id the name of a text, `show.picture.<id>`
 * @property {object} vars what stands in it
 * @property {"good"|"bad"|"gold"} [tone] how it is to be taken
 * @property {string[]} [signs] what a chat may type, and `type` = the kind of round, for those with words of their own
 * @property {Array<{name: string, chat: string, points?: number}>} [names] viewers
 * @property {object} [who] the one it is about
 */
const say = (id, vars = {}, more = {}) => ({ id, vars, ...more });

/** No chat has anything to do in this round: who does? */
const withoutChats = (people) =>
  people.length === 1 ? say("plays", { name: people[0].name }) : say(people.length ? "guests" : "more");

/** Did a chat know it? (Where everybody may try more than once, most may have had it, and something else even more often.) */
const knewIt = ({ right, share }) => !!right || share >= 0.5;

/** Best viewers, if anybody may be named. */
const bestOf = (names) => (names?.top.length ? [say("best", {}, { names: names.top, tone: "gold" })] : []);

/** Whoever asks for a year gets "e.g. 1900", not "e.g. 4000". */
const YEAR = /\b(which|what) year\b|\bwelche[ms] jahr\b/i;

/** What a chat has to type. */
function invitation({ phase, type, signs }, question = "") {
  if (phase === "choice") return say("typeSigns", {}, { type, signs: signs ?? [] });
  if (phase === "number" && YEAR.test(question)) return say("typeYear");
  return say({ number: "typeNumber", slider: "typeScale", map: "typeField" }[phase] ?? "typeWords");
}

/** What has come of a question, one thing after the other. */
function results({ present, live, names }, lang) {
  const { ask, chats, late, voters } = live.show;
  if (!voters) return [];
  const write = (n) => writeNumber(n, lang);
  const guessed = GUESSES.includes(ask?.phase);
  const only = chats.length === 1 ? chats[0].value : null;
  const measured = chats.filter((chat) => chat.share !== null);
  const right = measured.reduce((n, chat) => n + Math.round(chat.share * chat.voters), 0);

  const said = [];
  if (ask?.type === "crowdsays") said.push(say("voted", { n: write(voters) }));
  else if (guessed && only !== null) {
    const value = typeof only === "number" ? write(only) : only;
    said.push(say("said", { value: [value, ask.unit].filter(Boolean).join(" ") }));
  } else if (measured.length) {
    // (the most votes may be right although most votes were wrong)
    const few = right < voters / 2 && !chats.some(knewIt);
    if (!right) said.push(say("rightNone", {}, { tone: "bad" }));
    else if (right === 1) said.push(say("rightOne", {}, { tone: "good" }));
    else said.push(say(few ? "rightFew" : "right", { n: write(right) }, { tone: few ? "bad" : "good" }));
    const [best] = [...measured].sort((a, b) => b.share - a.share);
    if (measured.length > 1 && best.share > 0)
      said.push(say("bestChat", { name: best.name, share: String(Math.round(best.share * 100)) }, { tone: "good" }));
  }
  if (names?.qKey === present.qKey && names.first.length)
    said.push(say(guessed ? "closest" : "first", {}, { names: names.first, tone: "good" }));
  if (late) said.push(late === 1 ? say("lateOne") : say("late", { n: write(late) }));
  return said;
}

/**
 * What the chat's line says.
 * @param {object} room what usePresenterRoom returns; `present` and `show` have to be there
 * @param {{left?: ?number, lang?: string}} [more] `left` = seconds on the clock of `clockOf`, null = there is none
 * @returns {{mood: "ask"|"wait"|"buzz"|"news"|"quiet", says: Said[], voters: number}} `mood` = what it looks like;
 *   `says` = one after the other; `voters` = how many have voted, if that is to be seen
 */
export function lineOf(room, { left = null, lang = "en" } = {}) {
  const { alive, present, buzzer, names, show } = room;
  const line = (mood, says, voters = 0) => ({ mood, says, voters });
  if (!alive) return line("quiet", [say("moment")]);
  const live = nowOf(room);
  const best = bestOf(names);
  // What comes next for the chats, or something else if none seems to play. (Between two questions, news about them may
  // take a moment longer than the question itself.)
  const ahead = HOST_RUN_TYPES.includes(present.roundType)
    ? () => withoutChats(show.cast.filter((one) => !one.chat && !one.asks))
    : (otherwise) => say(chatsPlay(room) ? "upNext" : otherwise);

  if (present.stage === "end") return line("quiet", [say("thanksChat"), ...best]);
  if (live?.showRecap) return line("quiet", [say(live.recapRound < live.recapTotal ? "goesOn" : "whoWins"), ...best]);
  // (whether another question follows in this round, only a board says)
  if (live?.showStandings) return line("quiet", [say("more"), ...best]);
  if (present.stage === "board") return line("quiet", [say(boardDone(present.board) ? "more" : "next"), ...best]);
  if (present.stage !== "question") return line("quiet", [ahead("next"), ...best]);

  const chat = live?.show;
  if (live?.revealed) {
    const news = chat ? results({ present, live, names }, lang) : [];
    return line(news.length ? "news" : "quiet", [...news, ...best, say("more")]);
  }
  if (live?.review) return line("quiet", [say("answers"), ...best]); // (the same questions once more: all votes are in)
  if (buzzer) return line("buzz", [say("buzzed", { name: buzzer.name }, { who: buzzer })]);
  if (chat?.ask) {
    if (chat.chats.length && chat.chats.every((one) => one.sits)) return line("wait", [say("waits")]);
    const over = left === null ? live.closing : left <= 0;
    if (over) return line("wait", [say("counting")], chat.voters);
    return line("ask", [invitation(chat.ask, present.q?.q)], chat.voters);
  }
  return line("quiet", [ahead("guess")]);
}

/* ---- the tiles ---- */

/**
 * Everybody who takes part, a streamer and their chat together, and how they are doing.
 * @param {object} room
 * @returns {Array<{id: string, channel: ?string, person: ?object, chat: ?object, votes: ?object}>} `person` and `chat`
 *   are entries of `show.cast`, with `score` (null = doesn't score), `leads`, and as long as a question is open
 *   `answered`, `buzzes`, `waits` (was wrong, or sits out); `votes` = what their chat has said (`knew` = it did well),
 *   once the answer is out and until something else comes
 */
export function tilesOf(room) {
  const { live, show, buzzer, out } = room;
  const standings = live?.standings ?? [];
  const scores = new Map(standings.map((one) => [one.id, one.score]));
  const leaders = new Set(leadersOf(rankStandings(standings)).map((one) => one.id));
  const contested = standings.length > 1; // (nobody leads who is alone)
  const asking = isAsking(room);
  const now = nowOf(room);
  const chats = now?.show?.chats ?? [];
  const { phase, signs } = now?.show?.ask ?? {};
  const told = now?.revealed && !now.showStandings && !now.showRecap;
  const news = (one) =>
    one && {
      ...one,
      score: one.asks ? null : (scores.get(one.id) ?? null),
      leads: contested && leaders.has(one.id),
      answered: asking && now.answered.includes(one.id),
      buzzes: asking && buzzer?.id === one.id,
      waits: asking && (out.includes(one.id) || chats.some((chat) => chat.id === one.id && chat.sits)),
    };
  const votesOf = (channel) => {
    const votes = told && chats.find((chat) => chat.login === channel);
    if (!votes) return null;
    const value = phase === "choice" ? (signs?.[votes.value] ?? null) : votes.value; // (B, not the second one)
    return { ...votes, value, knew: knewIt(votes) };
  };
  return partiesOf(show.cast).map((party) => ({
    ...party,
    person: news(party.person),
    chat: news(party.chat),
    votes: votesOf(party.channel),
  }));
}

/**
 * Whose cameras are in the picture, the way `layoutOf` wants to know it.
 * @param {object} room `mine` = whose picture this is
 * @param {ReturnType<typeof tilesOf>} tiles
 * @returns {{cameras: "none"|"mine"|"all", mine: number}}
 */
export function camerasOf({ show, mine }, tiles) {
  if (show.cameras !== "mine") return { cameras: show.cameras, mine: 0 };
  const at = tiles.findIndex(({ person }) => (mine && mine !== "host" ? person?.id === mine : person?.host));
  return at < 0 ? { cameras: "none", mine: 0 } : { cameras: "mine", mine: at };
}

/* ---- big moments ---- */

/** Whose chat this is: an entry of its own, or that of the streamer it plays for. */
const chatIn = (cast, id) =>
  cast.find((one) => one.id === id) ?? cast.find((one) => one.channel && `chat:${one.channel}` === id) ?? null;

/**
 * What is to be told about a big moment (`live.show.moment`).
 * @returns {?{kind: string, n: number, id: string, vars: object, chat: object, other: ?object, score: ?[number, number]}}
 *   `chat` = the entry of `show.cast` it is about, `other` = whom it has left behind, `score` = theirs and the best of
 *   the others
 */
export function momentOf({ live, show }) {
  const { moment, chats } = live?.show ?? {};
  const chat = moment && chatIn(show?.cast ?? [], moment.chat);
  if (!chat) return null;
  const { name } = chat;
  const { standings } = live;
  const own = standings.find((one) => one.id === chat.id)?.score ?? 0;
  const people = rankStandings(standings.filter((one) => !one.chat && one.id !== chat.id));
  const told = (id, vars = { name }, more = {}) => ({ ...moment, id, vars, chat, other: null, score: null, ...more });
  switch (moment.kind) {
    case "buzzer":
      return told("chatBuzzed");
    case "wins":
      return told("wins");
    case "allWrong": {
      const share = chats.find((one) => one.id === moment.chat || one.id === chat.id)?.share;
      return share == null ? null : told("allWrong", { n: String(Math.round((1 - share) * 100)) });
    }
    case "overtakes": {
      const other = people.find((one) => one.score < own) ?? null; // the last one it has passed
      return other ? told("overtakes", { name, other: other.name }, { other }) : told("movesUp");
    }
    default: {
      const [first] = people;
      const ahead = first && own > first.score;
      return told(ahead ? "chatLeads" : "chatScores", { name }, first && { other: first, score: [own, first.score] });
    }
  }
}
