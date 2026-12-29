/* ====================================================================
   WHAT THE BROADCAST PICTURE SHOWS, AND WHEN
   --------------------------------------------------------------------
   Picture.jsx draws; what there is to draw is decided here: is it a card,
   the flight, or the game? What does the chat have to do right now, and
   what has come of it? Who is ahead, who has answered?

   The chat's line is what a viewer looks for who has just come in. So it
   goes by what the chat that reads it is asked (`live.show`), never by the
   kind of round, and by the chats' own clock: as long as there is time on it,
   a vote counts. Before the answer is out, it never says who or what is
   ahead. And whoever isn't heard is never asked to type anything.

   Pure: what comes out are the names of texts (i18n/show/picture.js), and
   what stands in them.
   ==================================================================== */

import { writeNumber } from "../../lib/guess.js";
import { HOST_RUN_TYPES, beforeStart, boardDone, leadersOf, rankStandings } from "../../lib/model.js";
import { partiesOf } from "../../lib/stream/layouts.js";
import { channelHere, chatsOf, isHosts, isInvited, nowOf, streamerOf } from "./onStage.js";

/** The host is cut off: so long (ms) the last question stays, then it looks like any other break. */
export const PATIENCE = 20_000;

/** What a chat says to these can only be close, not right. */
const GUESSES = ["number", "slider", "map"];

/* ---- the whole picture ---- */

/**
 * Does this picture make the sounds? A guest's never does: whoever watches them hears what they hear. And of the host's,
 * the wide one does. An upright one stays silent beside it, unless there is no other in OBS (`show.upright`).
 */
export const isLoud = (room, upright) =>
  isHosts(room) && room.show?.sound === "picture" && upright === !!room.show.upright;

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
  if (card === "survey" && !isInvited(room)) card = early ? null : "break";
  if (card && card !== "soon") return card;
  if (early) {
    // (`live` may be the first to know that we have arrived)
    const flying = !!show && present?.stage === "start" && (launching || (!!live && !beforeStart(live.stage)));
    return flying ? "launch" : "boarding";
  }
  // (the host may simply have closed everything after the last question)
  if (lost) return present.stage === "end" ? "thanks" : "break";
  return card === "soon" ? "boarding" : "game";
}

/**
 * What there is to tell somebody who has opened this page. No viewer ever reads it: on air, the studio has to say that
 * the picture isn't there.
 * @param {object} at
 * @param {boolean} at.broken the link leads nowhere
 * @param {boolean} at.old there is a newer one
 * @param {boolean} at.inside this page is in OBS, and `at.onAir`: in a stream
 * @param {boolean} at.empty there has never been a show on it
 * @param {boolean} at.touched somebody sits in front of it (or it may be another program that shows it)
 * @returns {?("linkBroken"|"linkOld"|"waiting")} the name of a text, `show.picture.<…>`
 */
export function noteOf({ broken, old, inside, onAir, empty, touched }) {
  if (broken || old) return onAir ? null : broken ? "linkBroken" : "linkOld";
  return empty && touched && !inside ? "waiting" : null;
}

/** Is somebody still to answer? */
const isAsking = (room) => room.present?.stage === "question" && !!nowOf(room) && !nowOf(room).revealed;

/** The only chat there is (it may speak for itself), or null. */
export function onlyChat(room) {
  const chats = isInvited(room) ? chatsOf(room) : [];
  return chats.length === 1 ? chats[0] : null;
}

/**
 * What the chat that reads along here has to do with the question that is on.
 * @returns {"asked"|"waits"|"unheard"|"sitsOut"|"soon"|null} asked = its answers count; waits = it was wrong, and others
 *   may try first; unheard = nothing arrives that is typed there; sitsOut = until further notice; soon = it plays, but
 *   isn't asked (yet); null = it only watches
 */
function partOf(room) {
  const own = channelHere(room);
  const asked = nowOf(room)?.show?.chats.find(({ login }) => login === own);
  if (asked) return asked.gone ? "unheard" : asked.sits ? "waits" : "asked";
  if (isInvited(room)) return "soon";
  return own && room.show.cast.some((one) => one.off && one.channel === own) ? "sitsOut" : null;
}

/**
 * The countdown to be seen: the chats' own, and at the buzzer, or for a chat that only watches, the table's. A chat that
 * waits for something else sees none: it would look as if it was meant for them.
 * @returns {?{secs: number, left: number, run: boolean}}
 */
export function clockOf(room) {
  if (!isAsking(room) || !room.alive) return null;
  const { show, clock } = nowOf(room);
  const part = partOf(room);
  if (part === "asked") return show.clock ?? clock;
  return part && !HOST_RUN_TYPES.includes(room.present.roundType) ? null : clock;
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

/** Whoever asks for a year gets an example of one. ("When" may be in the middle of anything, "wann" is always a question.) */
const YEAR = /\b(which|what) year\b|\bwhen (did|was|were)\b|\bwelche[ms] jahr\b|\bwann\b/i;

/** What a chat has to type. */
function invitation({ phase, type, signs, unit }, question = "") {
  if (phase === "choice") return say("typeSigns", {}, { type, signs: signs ?? [] });
  if (phase === "number" && !unit && YEAR.test(question)) return say("typeYear"); // (a time of day would have a unit)
  return say({ number: "typeNumber", slider: "typeScale", map: "typeField" }[phase] ?? "typeWords");
}

/**
 * Which of several chats knew it best, if that can be measured and one of them did. (At the buzzer it is the first one that
 * counts: whoever reads that another one was the best would think that the points have gone to the wrong chat.)
 */
function bestChat({ ask, chats }) {
  if (ask?.phase === "buzz") return [];
  const [best, second] = chats
    .filter((chat) => chat.share !== null)
    .map(({ name, share }) => ({ name, share: Math.round(share * 100) }))
    .sort((a, b) => b.share - a.share);
  if (!second || best.share === second.share) return [];
  return [say("bestChat", { name: best.name, share: String(best.share) }, { tone: "good" })];
}

/** … or which one came closest. (A chat that shares a row with its streamer hasn't guessed for itself.) */
function closestChat(room, write) {
  const { reveal, show } = room.live;
  const { ask, chats } = show;
  const guesses = (reveal?.results ?? []).filter(({ id, off }) => off !== null && chats.some((chat) => chat.id === id));
  if (guesses.length < 2) return [];
  const off = Math.min(...guesses.map((one) => one.off));
  const [best, ...level] = guesses.filter((one) => one.off === off);
  if (level.length) return [say("closestChats", { n: String(level.length + 1) }, { tone: "good" })];
  const chat = chats.find((one) => one.id === best.id);
  const name = streamerOf(room, chat) ?? chat.name; // ("Best chat: Mara's chat" would be one too many)
  const value = ask.phase === "map" ? write(Math.round(off), "km") : write(best.said, ask.unit);
  return [say("closestChat", { name, value }, { tone: "good" })];
}

/** What has come of a question, one thing after the other. */
function results(room, lang) {
  const { present, live, names } = room;
  const { ask, chats, late, voters, struck } = live.show;
  if (struck) return [say("struck")];
  const write = (n, unit) => [writeNumber(n, lang), unit].filter(Boolean).join(" ");
  const tooLate = !late ? [] : [late === 1 ? say("lateOne") : say("late", { n: write(late) })];
  const isOurs = chats.some(({ login }) => login === channelHere(room));
  if (!voters) return isOurs ? tooLate : [];
  const guessed = GUESSES.includes(ask?.phase);
  const best = guessed ? closestChat(room, write) : bestChat(live.show);
  if (!isOurs) return best; // (all the rest is said to those who have voted)
  const only = chats.length === 1 ? chats[0].value : null;
  const measured = chats.filter((chat) => chat.share !== null);
  const right = measured.reduce((n, chat) => n + Math.round(chat.share * chat.voters), 0);

  const said = [];
  if (ask?.type === "crowdsays") said.push(say("voted", { n: write(voters) }));
  else if (guessed && only !== null)
    said.push(say("said", { value: typeof only === "number" ? write(only, ask.unit) : only }));
  else if (measured.length) {
    // (the most votes may be right although most votes were wrong)
    const few = right < voters / 2 && !chats.some(knewIt);
    if (!right) said.push(say("rightNone", {}, { tone: "bad" }));
    else if (right === 1) said.push(say("rightOne", {}, { tone: "good" }));
    else said.push(say(few ? "rightFew" : "right", { n: write(right) }, { tone: few ? "bad" : "good" }));
  }
  said.push(...best);
  if (names?.qKey === present.qKey && names.first.length) {
    // (nobody is called the first who may not be it: somebody quicker may not want to be named)
    const id = guessed ? "closest" : "first";
    const some = room.show.names === "asked" ? "Named" : "";
    said.push(say(`${id}${some}`, {}, { names: names.first, tone: "good" }));
  }
  return [...said, ...tooLate];
}

/**
 * Whoever has come over with a raid is greeted, for a moment, if the host wants that. They haven't seen the show yet: so
 * it also says that they may play, if they may.
 * @returns {?Said} null = nobody has come, or into another chat than the one that reads along here
 */
function greetingOf(room, part) {
  const { show, present } = room;
  const come = show.greets.findLast(({ channel }) => channel === channelHere(room));
  if (!come) return null;
  const mayPlay = ["asked", "soon"].includes(part) && !show.regulars && !HOST_RUN_TYPES.includes(present.roundType);
  return say(mayPlay && present.stage !== "end" ? "greet" : "greetOnly", { name: come.name }, { tone: "good" });
}

/**
 * What the chat's line says. It speaks to the viewers of one channel, so it only ever invites those whose chat plays.
 * @param {object} room what usePresenterRoom returns; `present` and `show` have to be there
 * @param {{left?: ?number, lang?: string}} [more] `left` = seconds on the clock of `clockOf`, null = there is none
 * @returns {{mood: "ask"|"wait"|"buzz"|"news"|"quiet", says: Said[], voters: number}} `mood` = what it looks like;
 *   `says` = one after the other; `voters` = how many have voted, if that is to be seen
 */
export function lineOf(room, { left = null, lang = "en" } = {}) {
  const { alive, present, buzzer, names, show } = room;
  const line = (mood, says, voters = 0) => ({ mood, says, voters });
  const live = nowOf(room);
  const best = bestOf(names);
  // (whoever has come in after the start hasn't read how to be named)
  const invites = isHosts(room) && show.names === "asked" && isInvited(room) ? [say("askName")] : [];
  const part = partOf(room);
  const over = left === null ? live?.closing : left <= 0;
  const asks = part === "asked" && isAsking(room) && !live.review && !buzzer && !over;
  const greeting = alive ? greetingOf(room, part) : null;
  // (whoever has just come in may answer right away: then the clock and the votes stay beside it)
  if (greeting) return asks ? line("ask", [greeting], live.show.voters) : line("news", [greeting]);
  // (nobody has to wait for a host who has gone after the end)
  if (present.stage === "end") return line("quiet", [say(part ? "thanksChat" : "thanksAll"), ...best]);
  if (!alive) return line("quiet", [say("moment")]);
  // What comes next for this chat, or something else if it only watches. (Between two questions, news about the chats may
  // take a moment longer than the question itself.)
  const ahead = HOST_RUN_TYPES.includes(present.roundType)
    ? () => withoutChats(show.cast.filter((one) => !one.chat && !one.asks))
    : (otherwise) => say(part === "sitsOut" ? part : part ? "upNext" : otherwise);

  if (live?.showRecap) {
    if (live.recapRound < live.recapTotal) return line("quiet", [say("goesOn"), ...invites, ...best]);
    return line("quiet", [say(live.standings.length > 1 ? "whoWins" : "yourResult"), ...best]);
  }
  // (whether another question follows in this round, only a board says)
  if (live?.showStandings) return line("quiet", [say("more"), ...best]);
  if (present.stage === "board") return line("quiet", [say(boardDone(present.board) ? "more" : "next"), ...best]);
  if (present.stage !== "question") return line("quiet", [ahead("next"), ...invites, ...best]);

  const chat = live?.show;
  if (live?.revealed) {
    const news = chat ? results(room, lang) : [];
    return line(news.length ? "news" : "quiet", [...news, ...best, say("more")]);
  }
  if (live?.review) return line("quiet", [say("answers"), ...best]); // (the same questions once more: all votes are in)
  if (buzzer) return line("buzz", [say("buzzed", { name: buzzer.name }, { who: buzzer })]);
  if (part === "unheard") return line("quiet", [say(part, {}, { tone: "bad" })]);
  if (part === "waits") return line("wait", [say(part)]);
  if (part !== "asked") return line("quiet", [ahead("guess")]);
  if (asks) return line("ask", [invitation(chat.ask, present.q?.q)], chat.voters);
  // (at the buzzer, there is nothing to count)
  return line("wait", [say(chat.voters && chat.ask.phase !== "buzz" ? "counting" : "timeUp")], chat.voters);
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
  const { present, live, show, mine, buzzer, out } = room;
  const standings = live?.standings ?? [];
  const scores = new Map(standings.map((one) => [one.id, one.score]));
  const leaders = new Set(leadersOf(rankStandings(standings)).map((one) => one.id));
  const contested = standings.length > 1; // (nobody leads who is alone)
  const asking = isAsking(room);
  const now = nowOf(room);
  const chats = now?.show?.chats ?? [];
  const { phase, signs } = now?.show?.ask ?? {};
  const told = present?.stage === "question" && now?.revealed && !now.showStandings && !now.showRecap;
  const sits = ({ id, chat, off }) =>
    out.includes(id) || (chat && off) || chats.some((other) => other.id === id && other.sits);
  const news = (one) =>
    one && {
      ...one,
      score: one.asks ? null : (scores.get(one.id) ?? null),
      leads: contested && leaders.has(one.id),
      answered: asking && now.answered.includes(one.id),
      buzzes: asking && buzzer?.id === one.id,
      waits: asking && sits(one),
    };
  const votesOf = (channel) => {
    const votes = told && chats.find((chat) => chat.login === channel);
    if (!votes) return null;
    const value = phase === "choice" ? (signs?.[votes.value] ?? null) : votes.value; // (B, not the second one)
    return { ...votes, value, knew: knewIt(votes) };
  };
  // (Whoever has their own camera below their own picture needn't get it back from the net.)
  const cast = show.cast.map((one) => (one.gap && one.id === mine ? { ...one, cam: null } : one));
  return partiesOf(cast).map((party) => ({
    ...party,
    person: news(party.person),
    chat: news(party.chat),
    votes: votesOf(party.channel),
  }));
}

/** The camera on a tile that somebody sends by themselves: its id. null = there is none, or it lies under the page. */
export const camOf = ({ person, chat }) => (person ?? chat)?.cam ?? null;

/** May a camera lie under the page here? The host has everybody's in OBS, a guest only their own. */
export const liesBelow = (room, tile) => !camOf(tile) && (isHosts(room) || tile.person?.id === room.mine);

/**
 * Whose cameras are in the picture, the way `layoutOf` wants to know it. In the host's, the host has said so in the
 * studio. In a guest's there is their own if they have left a place for it (`gap`), else those that others send.
 * @param {object} room `mine` = whose picture this is
 * @param {ReturnType<typeof tilesOf>} tiles
 * @returns {{cameras: "none"|"mine"|"all", mine: number}}
 */
export function camerasOf(room, tiles) {
  const { show, mine } = room;
  const at = tiles.findIndex(({ person }) => (isHosts(room) ? person?.host : person?.id === mine));
  const theirs = () => (tiles[at]?.person.gap ? "mine" : tiles.some(camOf) ? "all" : "none");
  const cameras = isHosts(room) ? show.cameras : theirs();
  if (cameras !== "mine") return { cameras, mine: 0 };
  return at < 0 ? { cameras: "none", mine: 0 } : { cameras, mine: at };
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
export function momentOf(room) {
  const { live, show } = room;
  const { moment, chats } = live?.show ?? {};
  const chat = moment && chatIn(show?.cast ?? [], moment.chat);
  if (!chat) return null;
  const { name } = chat;
  const { standings } = live;
  const own = standings.find((one) => one.id === chat.id)?.score ?? 0;
  const others = rankStandings(standings.filter((one) => one.id !== chat.id));
  const told = (id, vars = { name }, more = {}) => ({ ...moment, id, vars, chat, other: null, score: null, ...more });
  switch (moment.kind) {
    case "buzzer":
      return told("chatBuzzed");
    case "wins":
      return told("wins");
    case "allWrong": {
      const votes = chats.find(({ login }) => login === chat.channel);
      if (votes?.share == null) return null;
      const n = String(Math.round((1 - votes.share) * 100));
      return chat.channel === channelHere(room) ? told("allWrong", { n }) : told("allWrongThere", { name, n });
    }
    case "overtakes": {
      const other = others.find((one) => !one.chat && one.score < own) ?? null; // the last one it has passed
      return other ? told("overtakes", { name, other: other.name }, { other }) : told("movesUp");
    }
    default: {
      const [next] = others;
      const ahead = next && own > next.score;
      return told(ahead ? "chatLeads" : "chatScores", { name }, next && { other: next, score: [own, next.score] });
    }
  }
}
