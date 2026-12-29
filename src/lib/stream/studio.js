/* ====================================================================
   HOW A SHOW IS SET UP
   --------------------------------------------------------------------
   What the studio asks a streamer, kept for the next evening, and what
   follows from it: who sits at the table, whose chat plays along, and which
   parts of the quiz can be played on a stream.

   Pure and framework-free.
   ==================================================================== */

import {
  HOST_DEVICE,
  answersTogether,
  chatDevice,
  isChat,
  num,
  roundsFromImport,
  str,
  strings,
  withoutPlayer,
} from "../model.js";
import { chatPart } from "./chatRound.js";
import { isDay } from "./days.js";
import { normalizeExtras } from "./herald.js";
import { cleanName } from "./names.js";
import { foreignMedia, withoutMedia } from "./rights.js";
import { MOST_PLAYERS } from "./payload.js";

const oneOf = (raw, words) => (words.includes(raw) ? raw : words[0]);
const like = (raw, pattern) => (pattern.test(str(raw)) ? raw : null);
const entriesOf = (raw) => Object.entries(raw && typeof raw === "object" ? raw : {});
/** Something about quizzes, by their ids. */
const byQuiz = (entries) => Object.fromEntries(entries.slice(-MOST_QUIZZES));
const LOGIN = /^[a-z0-9_]{1,25}$/;

/** Me against my chat, with other streamers, or I ask and the chat answers. */
export const WAYS = ["chat", "guests", "host"];
/** Seconds for a question where everybody answers at once and the quiz says nothing. 0 = the host decides. */
export const PACES = [30, 0, 15, 20, 45, 60];
/** So many rounds that a chat's answers have become are kept: the latest. */
export const MOST_EXTRA = 5;
/** Of so many quizzes the studio remembers something, like when they were played: the latest. */
export const MOST_QUIZZES = 100;

/** What a chat has answered, as rounds (`toRound` in survey.js), if there is something to guess in them. */
const extraRounds = (raw) =>
  (Array.isArray(raw) ? raw : [])
    .flatMap((one) => roundsFromImport(one).map((round) => (one.madeUp === true ? { ...round, madeUp: true } : round)))
    .filter(({ type, questions }) => type === "toplist" && questions.some(({ entries }) => entries.length > 1))
    .slice(-MOST_EXTRA);

/**
 * The settings of the studio (from the browser's storage, so they may be anything).
 * @returns {{way: "chat"|"guests"|"host", channel: string, name: string, color: ?string, emoji: ?string,
 *   hostPlays: boolean, myChat: boolean, guestChats: "own"|"team"|"off", quizId: string, played: Record<string, string>,
 *   ended: string, skip: Record<string, string[]>, rights: string[], seconds: number, auto: boolean, pay:
 *   "auto"|"full"|"share", names: "asked"|"none"|"all", top: number, words: string, regulars: boolean, cameras:
 *   "none"|"mine"|"all", cams: "obs"|"ninja", scenes: {on: boolean, game: string, cover: string}, sound:
 *   "host"|"picture", delays: Record<string, number>, open: boolean, renew: {guest: boolean, helper: boolean}, extra:
 *   object[], twitch: {on: string[], texts: Record<string, string>}}}
 *   `hostPlays` and `myChat` are only asked when there are guests, see `hostSits` and `ownChat`; a guest's chat is a row
 *   of its own, one with its streamer (`team`), or stays out; `played` = on which day this chat has played a quiz last, by
 *   its id (days.js); `ended` = the game that has reached its podium last, so that this counts only once; `skip` = the
 *   rounds of a quiz that are left out next time (`leaveOut` in rundown.js); `rights` = the clips the streamer may play,
 *   as keys of `foreignMedia`; `auto` = the answer comes by itself once everybody is done; `open` = whoever has the link
 *   is in; `renew` = who gets a new link when a show is ended, if somebody of them was there; `extra` = what the chat was
 *   asked tonight, as rounds that come after the quiz (`madeUp` = in a rehearsal, so that is where they stay); `twitch` =
 *   what happens in the host's own channel by itself, see herald.js
 */
export function normalizeStudio(raw) {
  const s = raw && typeof raw === "object" ? raw : {};
  return {
    way: oneOf(s.way, WAYS),
    channel: like(s.channel, LOGIN) ?? "",
    name: cleanName(s.name),
    color: like(s.color, /^#[0-9a-f]{6}$/i),
    emoji: like(s.emoji, /^[a-z]{1,20}$/),
    hostPlays: s.hostPlays === true,
    myChat: s.myChat !== false,
    guestChats: oneOf(s.guestChats, ["own", "team", "off"]),
    quizId: str(s.quizId),
    played: byQuiz(entriesOf(s.played).filter(([, day]) => isDay(day))),
    ended: str(s.ended),
    skip: byQuiz(
      entriesOf(s.skip)
        .map(([quiz, rounds]) => [quiz, strings(rounds).filter(Boolean).slice(0, 100)])
        .filter(([, rounds]) => rounds.length),
    ),
    rights: strings(s.rights).filter(Boolean).slice(0, 500),
    seconds: oneOf(s.seconds, PACES),
    auto: s.auto !== false,
    pay: oneOf(s.pay, ["auto", "full", "share"]),
    names: oneOf(s.names, ["asked", "none", "all"]),
    top: oneOf(s.top, [5, 0, 3, 10]),
    words: str(s.words).slice(0, 2000),
    regulars: s.regulars === true,
    cameras: oneOf(s.cameras, ["none", "mine", "all"]),
    cams: oneOf(s.cams, ["obs", "ninja"]),
    scenes: {
      on: s.scenes?.on === true,
      game: str(s.scenes?.game).slice(0, 80),
      cover: str(s.scenes?.cover).slice(0, 80),
    },
    sound: oneOf(s.sound, ["host", "picture"]),
    delays: Object.fromEntries(
      entriesOf(s.delays)
        .filter(([login, behind]) => LOGIN.test(login) && Number.isFinite(behind) && behind >= 0 && behind <= 60)
        .slice(0, 30),
    ),
    open: s.open === true,
    renew: { guest: s.renew?.guest !== false, helper: s.renew?.helper === true },
    extra: extraRounds(s.extra),
    twitch: normalizeExtras(s.twitch),
  };
}

/** Does the host play along? Against the own chat, of course; whoever only asks, doesn't. */
export const hostSits = ({ way, hostPlays }) => way === "chat" || (way === "guests" && hostPlays);
/** Does the host's own chat play? */
export const ownChat = ({ way, myChat, channel }) => !!channel && (way !== "guests" || myChat);
/**
 * What is settled when a game starts, and goes for all of it: what kind of show it is, and whose chats play. Whatever is
 * changed in the studio meanwhile is for the next one, or people would lose their chairs in the middle of a round.
 * @param {ReturnType<typeof normalizeStudio>} settings
 */
export const asStarted = (settings) => {
  const { way, myChat, guestChats, channel } = settings;
  return { way, hostPlays: hostSits(settings), myChat, guestChats, channel };
};
/**
 * Does every right answer in a chat count, and not only the one that is given most often?
 * @param {{pay: "auto"|"full"|"share"}} settings
 * @param {number} chats how many of them play
 */
export const paysByShare = ({ pay }, chats) => pay === "share" || (pay === "auto" && chats > 1);

/**
 * Everybody who scores, in the order they sit in: a streamer, then their chat. More than ten can't be read on a phone;
 * then the people come first, and the last chats only watch.
 * @param {ReturnType<typeof normalizeStudio>} settings
 * @param {Array<{id: string, row?: string, name: string, channel: ?string, color: ?string, emoji: ?string, role: string,
 *   standing: string, invited: boolean, left?: boolean}>} guests as the room lists them. `row` = their place, which they
 *   keep with another device. The chat of somebody whom the host hasn't let in in person doesn't play: anybody can name
 *   a channel with thousands of viewers
 * @param {{chatName?: (name: string) => string, look?: (i: number) => {color?: string, emoji?: string}}} [how] what a
 *   chat is called, and what the i-th streamer looks like who hasn't picked anything
 * @returns {Array<{id: string, name: string, color: ?string, emoji: ?string, deviceIds: string[], chat?: string}>}
 */
export function castOf(settings, guests, { chatName = (name) => name, look = () => ({}) } = {}) {
  const { guestChats } = settings;
  const parties = [
    {
      id: HOST_DEVICE,
      device: HOST_DEVICE,
      name: settings.name || settings.channel,
      color: settings.color,
      emoji: settings.emoji,
      channel: ownChat(settings) ? settings.channel : null,
      sits: hostSits(settings),
      together: guestChats === "team" && settings.way === "guests",
    },
    ...(settings.way === "guests" ? guests : [])
      .filter((guest) => guest.role === "guest" && guest.standing !== "waiting" && !guest.left)
      .map((guest) => ({
        ...guest,
        id: guest.row || guest.id,
        device: guest.id,
        channel: guestChats === "off" || !guest.invited ? null : guest.channel,
        sits: true,
        together: guestChats === "team",
      })),
  ];
  // Two guests who name the same channel can't both have its chat, and the host's is the host's, also if it doesn't play.
  const channels = new Set(ownChat(settings) ? [] : [settings.channel]);
  const rows = parties.flatMap(({ id, device, name, color, emoji, channel, sits, together }, i) => {
    const chat = channel && !channels.has(channel) && channels.add(channel) ? channel : null;
    const own = look(i);
    const face = { color: color || own.color || null, emoji: emoji || own.emoji || null };
    const joined = sits && together && chat;
    return [
      sits && {
        id,
        name,
        ...face,
        deviceIds: joined ? [device, chatDevice(chat)] : [device],
        ...(joined ? { chat } : {}),
      },
      chat &&
        !joined && {
          id: chatDevice(chat),
          name: chatName(name || chat),
          color: face.color,
          emoji: "chat",
          deviceIds: [chatDevice(chat)],
          chat,
        },
    ].filter(Boolean);
  });
  const people = rows.filter((row) => !isChat(row)).slice(0, MOST_PLAYERS);
  const seated = new Set([...people, ...rows.filter(isChat).slice(0, MOST_PLAYERS - people.length)]);
  return rows.filter((row) => seated.has(row));
}

/**
 * Whose chats play, the way the conductor wants to know it (chats.js).
 * @param {Array<{chat?: string, name: string, color: ?string}>} players of a game, or a cast
 */
export const chatsIn = (players) =>
  players
    .filter((player) => player.chat)
    .map(({ chat, name, color }) => ({ id: chatDevice(chat), login: chat, name, color: color || null }));

/** Which row of a table has which device. */
const seats = (rows) => new Map(rows.flatMap(({ id, deviceIds }) => (deviceIds || []).map((device) => [device, id])));

/**
 * The chat that makes room for a person: the one with the fewest points, the last of those. The host's comes first in
 * the list, and only goes if there is no other.
 */
function chatToGo(players) {
  const chats = players.filter(isChat);
  return (chats.length > 1 ? chats.slice(1) : chats).reduce(
    (last, one) => (!last || one.score <= last.score ? one : last),
    null,
  );
}

/**
 * A running show with those who have come since: they start with nothing. Whoever has gone stays on the board, since they
 * may come back, also with another device or under a better name. Nobody loses anything, but for a chat if a person needs
 * its chair: from then on its viewers only watch, as they would if that person had been there from the start.
 * @param {object} game
 * @param {ReturnType<typeof castOf>} cast
 * @returns {object} the same object if there is nothing new
 */
export function withCast(game, cast) {
  const before = seats(game.players);
  let news = false;
  const known = game.players.map((player) => {
    const one = cast.find(({ id }) => id === player.id);
    if (!one) return player;
    // (a chat never sits in two places, even if the streamer has changed their mind about that)
    const own = one.deviceIds.filter((device) => (before.get(device) ?? one.id) === one.id);
    const deviceIds = own.length ? own : player.deviceIds || [];
    const chat = one.chat && deviceIds.includes(chatDevice(one.chat)) ? one.chat : undefined;
    const isSame = deviceIds.join() === (player.deviceIds || []).join() && chat === (player.chat || undefined);
    if (isSame && one.name === player.name) return player;
    news = true;
    const { chat: _, ...rest } = player;
    return { ...rest, name: one.name, deviceIds, ...(chat ? { chat } : {}) };
  });

  const taken = seats(known);
  const isThere = ({ id }) => known.some((player) => player.id === id);
  const comers = cast
    .filter((one) => !isThere(one) && !one.deviceIds.some((device) => taken.has(device)))
    .map((one) => ({ ...one, score: 0 }));
  let next = game;
  let players = known;
  for (const one of [...comers.filter((row) => !isChat(row)), ...comers.filter(isChat)]) {
    if (players.length >= MOST_PLAYERS) {
      const chat = isChat(one) ? null : chatToGo(players);
      if (!chat) continue;
      players = players.filter((player) => player !== chat);
      next = withoutPlayer(next, chat.id);
    }
    players = [...players, one];
    news = true;
  }
  if (!news) return game;
  const joined = players.filter((player) => !known.includes(player));
  return {
    ...next,
    players,
    roundStartScores: { ...next.roundStartScores, ...Object.fromEntries(joined.map(({ id }) => [id, 0])) },
  };
}

/**
 * A running game with one more round at the end: what the chat was asked in a break. (It knows the answers, so without
 * guests nobody could play it.)
 * @param {object} game
 * @param {?object} round one of `extra`
 */
export const withRound = (game, round) =>
  round && game.show?.way === "guests"
    ? { ...game, quiz: { ...game.quiz, rounds: [...game.quiz.rounds, round] } }
    : game;

/** The same without a round, unless it has begun: somebody may have points from it. */
export function withoutRound(game, id) {
  const { rounds } = game.quiz;
  const at = rounds.findIndex((round) => round.id === id);
  return at > game.ri ? { ...game, quiz: { ...game.quiz, rounds: rounds.filter((_, ri) => ri !== at) } } : game;
}

/**
 * Whom the table loses together with a guest: their own row, and that of their chat, unless it is somebody else's as well.
 * @param {ReturnType<typeof castOf>} cast the table without them
 * @param {{row: string, channel: ?string}} guest
 * @param {string} own the host's own channel, whose chat stays whoever has named it
 * @returns {string[]} the ids of the rows
 */
export function rowsOf(cast, { row, channel }, own) {
  const chat = channel && channel !== own && !cast.some((one) => one.chat === channel) ? [chatDevice(channel)] : [];
  return [row, ...chat];
}

/**
 * The quiz as it is played on a stream: without recorded music and other people's films, unless the streamer has said
 * that they may, and with some time for every question where everybody answers at once. Without guests, the rounds that
 * are a conversation at the table are left out as well: a chat can't play them.
 * @param {object} quiz a valid one
 * @param {ReturnType<typeof normalizeStudio>} settings
 */
export function showQuiz(quiz, { way, rights, seconds }) {
  const cleared = new Set(rights);
  const off = foreignMedia(quiz).filter(({ key, risky }) => risky && !cleared.has(key));
  const { rounds, ...rest } = withoutMedia(
    quiz,
    off.map(({ key }) => key),
  );
  return {
    ...rest,
    rounds: rounds
      .filter((round) => way === "guests" || chatPart(round) !== "out")
      .map((round) =>
        seconds && answersTogether(round) && !(num(round.timer, 0) > 0) ? { ...round, timer: seconds } : round,
      ),
  };
}
