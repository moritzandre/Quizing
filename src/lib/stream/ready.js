/* ====================================================================
   IS EVERYTHING READY FOR THE SHOW?
   --------------------------------------------------------------------
   What the studio says beside its big button. Two minutes before going live
   nobody wants to look for what is missing, so it is named, with the card
   where it is put right. Only four things keep a show from starting; of
   everything else the streamer is told, and decides.

   Pure and framework-free. What comes out are the last parts of text keys
   (src/i18n/show/studio.js).
   ==================================================================== */

import { behindOf, chatNews, chatRules } from "./channel.js";
import { ownChat } from "./studio.js";

/* A guest here is what the show's room knows of them, and whether they have a place at the table (`seated`): there are
   ten, and more people may have come in. */

/** Do two people go by the same name? (Capitals are a matter of taste.) */
const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Does somebody belong to the show? (Whoever has said goodbye doesn't, although their place is kept for them.) */
const isInside = ({ standing, left }) => standing !== "waiting" && !left;

/**
 * Somebody has a place already, or has had one, and is back: probably with another device.
 * @param {object[]} guests of the room, as in `host.show` (payload.js)
 * @param {object} one of them, who knocks, or has come in by themselves (then the other one has to be away)
 * @returns {?object} the one they may be
 */
export const knownAs = (guests, one) =>
  guests.find(
    ({ id, role, standing, name }) =>
      id !== one.id &&
      role === one.role &&
      (one.standing === "waiting" ? standing !== "waiting" : standing === "away") &&
      same(name, one.name),
  ) ?? null;

/**
 * Somebody who has come in by themselves brings a chat along. It doesn't play until the host says so, because anybody
 * can name any channel.
 * @param {object} guest
 * @param {object} settings of the studio
 */
export const bringsChat = ({ role, standing, left, seated = true, invited, channel }, settings) =>
  role === "guest" &&
  isInside({ standing, left }) &&
  seated &&
  !invited &&
  !!channel &&
  channel !== settings.channel &&
  settings.guestChats !== "off";

/**
 * How a guest is doing.
 * @param {{standing: string, left?: boolean, seated?: boolean, sound: boolean, ready: boolean}} guest
 * @returns {{key: "waiting"|"away"|"left"|"noPlace"|"silent"|"notReady"|"ready", mood: "good"|"busy"|"idle"}}
 */
export function guestNews({ standing, left, seated = true, sound, ready }) {
  if (left) return { key: "left", mood: "idle" };
  if (standing === "waiting") return { key: "waiting", mood: "busy" };
  if (standing === "away") return { key: "away", mood: "idle" };
  if (!seated) return { key: "noPlace", mood: "busy" };
  if (!sound) return { key: "silent", mood: "busy" };
  return ready ? { key: "ready", mood: "good" } : { key: "notReady", mood: "busy" };
}

/**
 * How the picture in OBS is doing.
 * @param {{there: boolean, onAir: boolean, seen: ?number, inObs?: number}} picture of the room. `inObs` = so many of
 *   them are sources in OBS; a picture can also be looked at in a window
 * @returns {{key: "none"|"window"|"there"|"onAir"|"gone", mood: "good"|"bad"|"idle"}}
 */
export function pictureNews({ there, onAir, seen, inObs }) {
  if (there && inObs === 0) return { key: "window", mood: "idle" };
  if (there) return { key: onAir ? "onAir" : "there", mood: "good" };
  return seen ? { key: "gone", mood: "bad" } : { key: "none", mood: "idle" };
}

/**
 * Has somebody only had a look at the studio? Then nobody has a link of this show, and there is nothing to end.
 * @param {object} now
 * @param {object} now.settings of the studio
 * @param {object[]} now.guests
 * @param {{seen: ?number}} now.picture
 * @param {boolean} now.handedOut one of the links has been copied or dragged somewhere
 * @param {?object} now.game a show that is running
 */
export const isUntouched = ({ settings, guests, picture, handedOut, game }) =>
  !handedOut && !game && !guests.length && !picture.seen && !settings.channel && settings.way !== "guests";

/**
 * Whose chats are to play, the host's first. (Two who name the same channel have one chat, and the host's own is never
 * a guest's.)
 * @param {object} settings of the studio
 * @param {object[]} guests
 * @returns {{login: string, name: string}[]} `name` = the streamer's
 */
export function chatsToPlay(settings, guests) {
  const own = ownChat(settings);
  const theirs = settings.way === "guests" && settings.guestChats !== "off" ? guests : [];
  const all = [
    own && { login: settings.channel, name: settings.name || settings.channel },
    ...theirs
      .filter((one) => one.role === "guest" && isInside(one) && one.invited && one.channel)
      .filter(({ channel }) => own || channel !== settings.channel)
      .map(({ channel, name }) => ({ login: channel, name })),
  ].filter(Boolean);
  return all.filter(({ login }, i) => all.findIndex((one) => one.login === login) === i);
}

/**
 * What the streamer says aloud, so that the chats know what to do.
 * @param {object} settings of the studio
 * @returns {?("chat"|"host"|"own"|"team")} a chat plays against the host, or is asked by them; several chats play against
 *   each other, or in a team with their streamers. null = none of them plays
 */
export function sentenceFor(settings) {
  const { way, guestChats, hostPlays } = settings;
  if (way !== "guests") return way;
  if (guestChats !== "off") return guestChats;
  if (!ownChat(settings)) return null;
  return hostPlays ? "chat" : "host";
}

/** Two chats that are further apart than this (seconds) have no fair race for the buzzer: the slower one never wins it. */
const FAR_APART = 3;

/**
 * The quickest and the slowest chat, if they are too far apart for a buzzer.
 * @param {{login: string, name: string}[]} chats
 * @param {object} now see `behindOf`
 * @returns {?string[]} the names of their streamers
 */
export function farApart(chats, now) {
  const known = chats
    .map((chat) => ({ ...chat, ...behindOf(chat.login, now) }))
    .filter(({ seconds }) => seconds !== null)
    .sort((a, b) => a.seconds - b.seconds);
  const [quick, slow] = [known[0], known.at(-1)];
  return known.length > 1 && slow.seconds - quick.seconds > FAR_APART ? [quick.name, slow.name] : null;
}

/**
 * @param {object} now
 * @param {object} now.settings of the studio
 * @param {{link: string, rehearsal: boolean, channels: object}} now.snapshot what the conductor knows
 * @param {{state: string}} now.door the show's room: "opening", "open", "elsewhere", "failed"
 * @param {boolean} now.offline its connection is gone
 * @param {object} now.picture see `pictureNews`
 * @param {object[]} now.guests
 * @param {object[]} now.players everybody who would score (table.js)
 * @param {{plays: boolean, rests: boolean}} now.part what the host's own chat has to do with it, see `chatNews`
 * @param {number} now.rounds how many of the quiz are left
 * @returns {{missing: {key: string, card: string}[], look: {key: string, card: string, name?: string}[]}} `missing` =
 *   without that there is no show; `look` = worth a look, the most urgent first
 */
export function beforeShow({ settings, snapshot, door, offline, picture, guests, players, part, rounds }) {
  const withGuests = settings.way === "guests";
  const chat = chatNews(settings.channel, snapshot, part);
  const missing = [
    door.state === "elsewhere" && { key: "elsewhere", card: "top" },
    !withGuests && !settings.channel && { key: "channel", card: "channel" },
    !rounds && { key: "quiz", card: "quiz" },
    withGuests && !players.length && { key: "nobody", card: "guests" },
    !withGuests && !players.length && chat.key === "rests" && { key: "rests", card: "channel" },
  ].filter(Boolean);

  const stops = chat.key === "on" && chatRules(snapshot.channels[settings.channel]).find((one) => one.stops);
  const inside = withGuests ? guests.filter(({ role, standing }) => role === "guest" && standing !== "away") : [];
  const about = (key) => inside.find((guest) => guestNews(guest).key === key);
  const knocks = about("waiting");
  const brings = inside.find((guest) => bringsChat(guest, settings));
  const stuck = about("noPlace") ?? about("silent") ?? about("notReady");
  const look = [
    (door.state === "failed" || offline) && { key: "offline", card: "top" },
    (chat.mood === "bad" || chat.key === "rests") && { key: chat.key, card: "channel" },
    stops && { key: stops.key, card: "channel" },
    knocks && { key: "knocks", card: "guests", name: knocks.name },
    brings && { key: "theirChat", card: "guests", name: brings.name },
    stuck && { key: guestNews(stuck).key, card: "guests", name: stuck.name },
    chat.mood === "busy" && { key: chat.key, card: "channel" },
    pictureNews(picture).mood !== "good" && { key: "picture", card: "obs" },
    settings.scenes.on && picture.lacks && { key: "scenes", card: "more" },
  ].filter(Boolean);
  return { missing, look };
}
