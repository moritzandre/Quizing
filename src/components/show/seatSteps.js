/* ====================================================================
   WHERE A GUEST IS, and what there is to say about it
   --------------------------------------------------------------------
   Whether they are in at all, what the host is showing right now, and what
   this browser remembers of the last time: out of these three comes which
   page there is to see (`pageOf`, `sceneOf`) and what a guest reads while
   there is nothing to answer (`restOf`). All of it is pure, so that every
   case can be tried without a room.
   ==================================================================== */

import { DEPARTURE } from "../../lib/launch.js";
import { BINARY_TYPES, HOST_RUN_TYPES, beforeStart, leadersOf, num, rankStandings, str } from "../../lib/model.js";
import { channelOf } from "../../lib/stream/irc.js";
import { MAX_NAME } from "../../lib/stream/names.js";
import { ALL_DRAWINGS } from "../pixelSprites.js";

/** So long (ms) an evening is: after that, what somebody has done in a show is history. */
const EVENING = 12 * 60 * 60_000;
/** And nobody has to read for longer than this (ms) that they were turned away. */
const TURNED_AWAY = 10 * 60_000;

/* ---- what this browser remembers ---- */

/** How far somebody has got at the door of a show. */
const PLACES = ["asked", "in", "left", "refused", "out"];

/**
 * How somebody has introduced themselves the last time, and how they like this page.
 * @param {unknown} raw as it was stored
 * @returns {{name: string, channel: string, color: ?string, emoji: ?string, hide: boolean, veil: boolean, gap: boolean,
 *   volume: number, place: ?{id: string, was: string, at: number}, check: ?{id: string, at: number, sound: boolean}}}
 *   `hide` = nobody is to see what they answer, `veil` = nor what they are typing, `gap` = the picture for their own
 *   stream leaves room for their camera, `volume` = of this page (0 to 1), `place` = how far they have got in which show
 *   (one of PLACES), `check` = that they have tried the buzzer there, and whether they heard it. The `id` is the one that
 *   this browser has in that show, `at` = when that was.
 */
export function readSeat(raw) {
  const it = raw && typeof raw === "object" ? raw : {};
  const { name, channel, color, emoji, hide, veil, gap, volume, place, check } = it;
  const stamp = (one) => ({ id: str(one.id), at: num(one.at, 0) });
  return {
    name: str(name).trim().slice(0, MAX_NAME),
    channel: channelOf(channel),
    color: /^#[0-9a-f]{6}$/i.test(str(color)) ? color : null,
    emoji: emoji !== "chat" && Object.hasOwn(ALL_DRAWINGS, str(emoji)) ? emoji : null,
    hide: hide !== false,
    veil: veil !== false,
    gap: gap === true,
    volume: Math.max(0, Math.min(1, num(volume, 1))),
    place: PLACES.includes(place?.was) ? { ...stamp(place), was: place.was } : null,
    check: check ? { ...stamp(check), sound: check.sound === true } : null,
  };
}

const recent = (one, id, now, life) => !!one && !!id && one.id === id && now - one.at < life;

/** The check of buzzer and sound that this browser has made in this show, if that wasn't on another evening. */
export const checkOf = (kept, id, now = Date.now()) => (recent(kept.check, id, now, EVENING) ? kept.check : null);

/** How far this browser has got in this show, if that wasn't on another evening: `{was, at}`, or null. */
export const placeOf = (kept, id, now = Date.now()) =>
  recent(kept.place, id, now, ["refused", "out"].includes(kept.place?.was) ? TURNED_AWAY : EVENING) ? kept.place : null;

/* ---- which page ---- */

/**
 * How far somebody has got, after what the host's door says now. (It forgets, and so does this page when it is loaded
 * again. Together they know.)
 * @param {?string} standing `me.standing` of useSeat
 * @param {?string} was one of PLACES, or null
 */
export function placeAfter(standing, was) {
  if (was === "left") return was; // (until they ask again, even if the host hasn't heard of it)
  if (standing === "in" || standing === "out") return standing;
  if (standing !== "refused") return was;
  return was === "in" || was === "out" ? "out" : "refused";
}

function pageAt(standing, was) {
  if (standing === "old") return "old";
  const now = placeAfter(standing, was);
  if (now === "left") return "left";
  if (standing === "in" || standing === "waiting") return standing;
  if (now === "refused" || now === "out") return now;
  if (now === "asked") return "connecting"; // (Seat.jsx asks once more)
  return now === "in" && standing !== "new" ? "back" : "form"; // (nobody has to wait for the host to fill that in)
}

/** On these pages, we wait for the host. */
const WAITS = ["connecting", "back", "waiting"];

/**
 * @param {?object} room what useSeat returns; null = the link has lost its last part
 * @param {?string} was how far we had got in this show (`placeOf`)
 * @returns {"link"|"connecting"|"back"|"form"|"waiting"|"refused"|"out"|"old"|"left"|"in"|"offline"} "back" = we were in
 *   before the page was loaded again, and wait for the host to say so; "connecting" = the same after we have asked;
 *   "offline" = that can take long, because our own line is down
 */
export function pageOf(room, was = null) {
  const isDead = room?.status === "error";
  if (!room || (isDead && !room.me.id)) return "link"; // (with a good link, we know at least who we are)
  const page = pageAt(room.me.standing, was);
  return isDead && WAITS.includes(page) ? "offline" : page;
}

/**
 * What somebody who is in gets to see.
 * @returns {"hello"|"lobby"|"flight"|"table"|"pause"|"thanks"} "hello" = we are in, and haven't heard yet how things
 *   stand
 */
export function sceneOf({ state, present, live, show, launching }) {
  // (`state` comes first and knows whether the journey has begun. In the middle of it, everything has to be there.)
  const early = present ? beforeStart(present.stage) : state?.round === DEPARTURE;
  if (!state || (!early && !(present && live))) return "hello";
  if (launching) return "flight";
  const card = show?.cover?.card;
  if (card === "thanks") return "thanks";
  if (early) return "lobby"; // (whatever the viewers see, the guests get ready meanwhile)
  return card ? "pause" : "table";
}

/* ---- our place, and our chat's ---- */

/**
 * Our row in the standings.
 * @param {object} room
 * @returns {?{id: string, name: string, color: ?string, emoji: ?string, score: number, place: number, of: number, leads:
 *   boolean, above: ?object, below: ?object, level: ?object}} null = there is none, or not yet. `above` and `below` =
 *   the nearest ones with more and with fewer points, `level` = somebody who has as many
 */
export function mineIn({ me, deviceId, live, state }) {
  const row = me.row ?? state?.scores.find(({ deviceIds }) => deviceIds.includes(deviceId))?.id;
  const all = rankStandings(live?.standings);
  const mine = all.find(({ id }) => id === row);
  if (!mine) return null;
  return {
    ...mine,
    of: all.length,
    leads: leadersOf(all).includes(mine),
    above: all.findLast(({ score }) => score > mine.score) ?? null,
    below: all.find(({ score }) => score < mine.score) ?? null,
    level: all.find((one) => one !== mine && one.score === mine.score) ?? null,
  };
}

/**
 * How our own chat is doing at this question, if it plays along.
 * @param {object} room
 * @param {?string} row our place at the table
 * @returns {?{kind: "votes"|"sits"|"right"|"wrong", n?: number}} `n` = how many have voted, or how many of a hundred
 *   were right
 */
export function chatIn({ live, show }, row) {
  const channel = show?.cast.find(({ id }) => id === row)?.channel;
  const chat = live?.show?.chats.find(({ id, login }) => id === row || (channel && login === channel));
  if (!chat) return null;
  if (live.revealed) {
    if (chat.right === null) return null;
    return chat.right ? { kind: "right", n: Math.max(1, Math.round((chat.share ?? 0) * 100)) } : { kind: "wrong" };
  }
  if (chat.sits) return { kind: "sits" };
  return live.show.ask && chat.voters > 0 ? { kind: "votes", n: chat.voters } : null;
}

/* ---- what to read while there is nothing to answer ---- */

const OWN_HANDS = { number: "number", spectrum: "slider", typeit: "text", map: "map", crowdsays: "choice" };

/**
 * What somebody plays a round with.
 * @param {{roundType: ?string, roundReveal: "each"|"end"}} present
 * @returns {"buzz"|"choice"|"number"|"slider"|"text"|"map"|"talk"} "talk" = only with what they say
 */
export function handsOf({ roundType, roundReveal }) {
  if (HOST_RUN_TYPES.includes(roundType)) return "talk";
  if (BINARY_TYPES.includes(roundType)) return "choice";
  return OWN_HANDS[roundType] ?? (roundReveal === "end" ? "text" : "buzz");
}

/** Where we stand, for the standings and between two rounds. */
function rankOf({ place, score, leads, above, below, level }) {
  if (above) return { kind: "place", vars: { place: place + 1, name: above.name, n: above.score - score } };
  if (level) return { kind: "level", vars: { name: level.name } };
  return leads && below ? { kind: "lead", vars: { name: below.name, n: score - below.score } } : { kind: "even" };
}

/** We are in, but not at the table: it is full, or this isn't a game for guests. */
const watching = (show) => (show?.cast.some((one) => !one.host && !one.chat) ? "full" : "watch");

/** What this question has brought us. `earned` = by how much our score has changed since it was put. */
function resultOf(present, reveal, { mine, earned }) {
  const hands = handsOf(present);
  const row = reveal?.results.find(({ id }) => id === mine.id);
  const points = row?.pts ?? earned;
  const vars = { n: Math.abs(points) };
  if (points < 0) return { kind: "lost", vars };
  const together = !["buzz", "talk"].includes(hands);
  if (!together || present.roundType === "crowdsays") return points > 0 ? { kind: "gain", vars } : { kind: "after" };
  if (!row) return { kind: "nothing" };
  const guess = ["number", "slider", "map"].includes(hands);
  if (points > 0) return { kind: guess ? "close" : "right", vars };
  return { kind: guess ? "far" : "wrong" };
}

/**
 * @param {object} room
 * @param {{mine: ?object, earned?: number, offline?: boolean}} here `mine` = our row (`mineIn`), `earned` = by how much
 *   our score has changed since this question was put, `offline` = our own line is down
 * @returns {{kind: string, vars?: object}} the key of the text below "show.seat.rest."
 */
export function restOf({ present, live, alive, show }, { mine, earned = 0, offline = false }) {
  if (offline) return { kind: "offline" };
  if (!alive) return { kind: "gone" };
  if (!mine) return { kind: watching(show) };
  const { stage } = present;
  if (stage === "end") {
    if (mine.leads) return { kind: mine.level ? "wonToo" : "won", vars: { name: mine.level?.name } };
    return { kind: "end", vars: { place: mine.place + 1, of: mine.of } };
  }
  if (live?.showRecap || live?.showStandings) return rankOf(mine);
  if (stage === "intro") return { kind: `hands.${handsOf(present)}` };
  if (stage === "board") return { kind: "board" };
  const news = live?.qKey === present.qKey ? live : null; // (the two don't arrive at the same moment)
  if (news?.revealed) return resultOf(present, news.reveal, { mine, earned });
  if (news?.review) return { kind: "review" };
  if (news?.closing) return { kind: "closing" };
  return { kind: handsOf(present) === "talk" ? "talk" : "soon" };
}
