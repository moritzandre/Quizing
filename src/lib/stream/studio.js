/* ====================================================================
   HOW A SHOW IS SET UP
   --------------------------------------------------------------------
   What the studio asks a streamer, kept for the next evening, and what
   follows from it: who sits at the table, whose chat plays along, and which
   parts of the quiz can be played on a stream.

   Pure and framework-free.
   ==================================================================== */

import { HOST_DEVICE, answersTogether, chatDevice, isChat, num, str, strings } from "../model.js";
import { chatPart } from "./chatRound.js";
import { cleanName } from "./names.js";
import { foreignMedia, withoutMedia } from "./rights.js";
import { MOST_PLAYERS } from "./payload.js";

const oneOf = (raw, words) => (words.includes(raw) ? raw : words[0]);
const like = (raw, pattern) => (pattern.test(str(raw)) ? raw : null);
const LOGIN = /^[a-z0-9_]{1,25}$/;

/** Me against my chat, with other streamers, or I ask and the chat answers. */
export const WAYS = ["chat", "guests", "host"];
/** Seconds for a question where everybody answers at once and the quiz says nothing. 0 = the host decides. */
export const PACES = [30, 0, 15, 20, 45, 60];

/**
 * The settings of the studio (from the browser's storage, so they may be anything).
 * @returns {{way: "chat"|"guests"|"host", channel: string, name: string, color: ?string, emoji: ?string,
 *   hostPlays: boolean, myChat: boolean, guestChats: "own"|"team"|"off", quizId: string, rights: string[],
 *   seconds: number, auto: boolean, pay: "auto"|"full"|"share", names: "asked"|"none"|"all", top: number, words: string,
 *   regulars: boolean, cameras: "none"|"mine"|"all", cams: "obs"|"ninja", scenes: {on: boolean, game: string, cover:
 *   string}, sound: "host"|"picture", delays: Record<string, number>, open: boolean}}
 *   `hostPlays` and `myChat` are only asked when there are guests, see `hostSits` and `ownChat`; a guest's chat is a row
 *   of its own, one with its streamer (`team`), or stays out; `rights` = the clips the streamer may play, as keys of
 *   `foreignMedia`; `auto` = the answer comes by itself once everybody is done; `open` = whoever has the link is in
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
      Object.entries(s.delays && typeof s.delays === "object" ? s.delays : {})
        .filter(([login, behind]) => LOGIN.test(login) && Number.isFinite(behind) && behind >= 0 && behind <= 60)
        .slice(0, 30),
    ),
    open: s.open === true,
  };
}

/** Does the host play along? Against the own chat, of course; whoever only asks, doesn't. */
export const hostSits = ({ way, hostPlays }) => way === "chat" || (way === "guests" && hostPlays);
/** Does the host's own chat play? */
export const ownChat = ({ way, myChat, channel }) => !!channel && (way !== "guests" || myChat);

/**
 * Everybody who scores, in the order they sit in: a streamer, then their chat. More than ten can't be read on a phone;
 * then the people come first, and the last chats only watch.
 * @param {ReturnType<typeof normalizeStudio>} settings
 * @param {Array<{id: string, row?: string, name: string, channel: ?string, color: ?string, emoji: ?string, role: string,
 *   standing: string}>} guests as the room lists them. `row` = their place, which they keep with another device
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
      .filter((guest) => guest.role === "guest" && guest.standing !== "waiting")
      .map((guest) => ({
        ...guest,
        id: guest.row || guest.id,
        device: guest.id,
        channel: guestChats === "off" ? null : guest.channel,
        sits: true,
        together: guestChats === "team",
      })),
  ];
  const channels = new Set(); // (two guests who name the same channel can't both have its chat)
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

/**
 * A running show with those who have come since: they start with nothing, and nobody loses anything. Whoever has gone
 * stays on the board, since they may come back, also with another device.
 * @param {object} game
 * @param {ReturnType<typeof castOf>} cast
 * @returns {object} the same object if there is nothing new
 */
export function withCast(game, cast) {
  const seated = new Set(game.players.map(({ id }) => id));
  const taken = new Map(game.players.flatMap(({ id, deviceIds }) => (deviceIds || []).map((device) => [device, id])));
  // (a chat never sits in two places, even if the streamer has changed their mind about that)
  const devicesOf = (one) => one.deviceIds.filter((device) => (taken.get(device) ?? one.id) === one.id);
  let news = false;
  const players = game.players.map((player) => {
    const one = cast.find(({ id }) => id === player.id);
    const devices = one && devicesOf(one);
    if (!devices?.length || devices.join() === (player.deviceIds || []).join()) return player;
    news = true;
    const chat = one.chat && devices.includes(chatDevice(one.chat)) ? { chat: one.chat } : {};
    return { ...player, ...chat, deviceIds: devices };
  });
  const joined = cast
    .filter((one) => !seated.has(one.id) && devicesOf(one).length === one.deviceIds.length)
    .slice(0, Math.max(0, MOST_PLAYERS - players.length))
    .map((one) => ({ ...one, score: 0 }));
  if (!news && !joined.length) return game;
  return {
    ...game,
    players: [...players, ...joined],
    roundStartScores: { ...game.roundStartScores, ...Object.fromEntries(joined.map(({ id }) => [id, 0])) },
  };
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
