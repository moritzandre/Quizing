/* ====================================================================
   IS EVERYTHING READY FOR THE SHOW?
   --------------------------------------------------------------------
   What the studio says beside its big button. Two minutes before going live
   nobody wants to look for what is missing, so it is named, with the card
   where it is put right, and "all ready" is only said if no card has
   anything against it. Few things keep a show from starting. If nobody
   could play along, or nobody would see anything, the streamer is asked
   once more; of everything else they are told, and decide.

   Pure and framework-free. What comes out are the last parts of text keys
   (src/i18n/show/studio.js).
   ==================================================================== */

import { HOST_DEVICE, isChat } from "../model.js";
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
 * … and is there no doubt about it? Anybody can type a name they have read somewhere. Whoever is still here would be
 * thrown out, so the host should ask first; and it isn't the same person who comes with the chat of another channel.
 * @param {object} other the one that `knownAs` has found
 */
export const isSurely = (other, one) => other.standing === "away" && other.channel === one.channel;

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

/** A picture that was there longer ago than this (ms) hasn't just gone: that was another evening. */
const THIS_EVENING = 90 * 60_000;

/**
 * How the picture in OBS is doing.
 * @param {{there: boolean, onAir: boolean, seen: ?number, inObs?: number, early?: boolean}} picture of the room. `inObs`
 *   = so many of them are sources in OBS; a picture can also be looked at in a window. `seen` = when one was there last,
 *   `early` = nobody can say yet that it isn't any more, because the room has only just been opened
 * @param {number} [now]
 * @returns {{key: "none"|"before"|"window"|"search"|"there"|"onAir"|"gone", mood: "good"|"busy"|"bad"|"idle"}} "before" =
 *   it has been in OBS with this very link, so it will be there again as soon as OBS is open
 */
export function pictureNews({ there, onAir, seen, inObs, early }, now = Date.now()) {
  if (there && inObs !== 0) return { key: onAir ? "onAir" : "there", mood: "good" };
  if (early) return { key: "search", mood: "busy" };
  if (seen && now - seen < THIS_EVENING) return { key: "gone", mood: "bad" };
  if (there) return { key: "window", mood: "idle" };
  return { key: seen ? "before" : "none", mood: "idle" };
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

/** So many who knock at once are a crowd: nobody wants to read all their names two minutes before a show. */
export const CROWD = 3;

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

/** Some rules of a chat are the same thing to somebody who only wants to know that there is one. */
const IN_SHORT = { anyFollower: "followers", verySlow: "slow" };

/**
 * @param {object} now
 * @param {object} now.settings of the studio
 * @param {{link: string, rehearsal: boolean, channels: object}} now.snapshot what the conductor knows
 * @param {{state: string}} now.door the show's room: "opening", "open", "elsewhere", "failed"
 * @param {boolean} now.offline its connection is gone
 * @param {boolean} [now.muted] this page makes no sound
 * @param {object} now.picture see `pictureNews`
 * @param {object[]} now.guests
 * @param {object[]} now.players everybody who would score (table.js)
 * @param {(login: string) => {plays: boolean, rests: boolean}} now.partOf what a chat has to do with it, see `chatNews`
 * @param {number} now.rounds how many of the quiz are left
 * @param {boolean} [now.races] there is a round in it where the chats are at the buzzer
 * @returns {{missing: Point[], look: Point[], doubt: ?Point}} `missing` = without that there is no show; `look` = worth a
 *   look, the most urgent first; `doubt` = one of those: as things stand, nobody could play along, or see anything.
 *   Point = {key: string, card: string, name?: string, id?: string, n?: number}: `card` = where it is put right, `name` =
 *   whom it is about, or `n` = how many; `id` = somebody who knocks, and there is nothing against letting them in at once
 */
export function beforeShow(now) {
  const { settings, snapshot, door, offline, muted, picture, guests, players, partOf, rounds, races } = now;
  const withGuests = settings.way === "guests";
  const newsOf = (login) => chatNews(login, snapshot, partOf(login));
  const rulesOf = (login) => (newsOf(login).key === "on" ? chatRules(snapshot.channels[login]) : []);
  const own = newsOf(settings.channel);
  const isBad = ({ key, mood }) => mood === "bad" || key === "rests";

  const missing = [
    door.state === "elsewhere" && { key: "elsewhere", card: "top" },
    !withGuests && !settings.channel && { key: "channel", card: "channel" },
    !rounds && { key: "quiz", card: "quiz" },
    withGuests && !players.length && { key: "nobody", card: "guests" },
    !withGuests && !players.length && own.key === "rests" && { key: "rests", card: "channel" },
  ].filter(Boolean);

  // Who wants to come in (also to a show without guests: they stand there and wait), …
  const all = guests.filter(({ left }) => !left);
  const waiting = all.filter(({ standing }) => standing === "waiting");
  const atDoor = waiting.filter(({ role }) => role !== "helper");
  const knock = (one) => ({
    key: "knocks",
    card: "guests",
    name: one.name,
    ...(withGuests && !knownAs(guests, one) && { id: one.id }),
  });
  const knocks = [
    ...(atDoor.length < CROWD ? atDoor.map(knock) : [{ key: "crowd", card: "guests", n: atDoor.length }]),
    ...waiting.filter(({ role }) => role === "helper").map(({ name }) => ({ key: "helps", card: "mods", name })),
  ];
  // … who is there, …
  const theirs = all.filter(({ role }) => withGuests && role === "guest");
  const brings = theirs.filter((guest) => bringsChat(guest, settings)).map(({ name }) => ["theirChat", name]);
  const inside = theirs.map((guest) => [guestNews(guest).key, guest.name]);
  const being = (...keys) => inside.filter(([key]) => keys.includes(key));
  // … and what keeps their chats from playing. (When none can be read at all, that is said once.)
  const chats = chatsToPlay(settings, guests);
  const guestChats = chats.filter(({ login }) => login !== settings.channel);
  const lost = ["lost", "refused"].includes(snapshot.link) && !snapshot.rehearsal;
  const theirChats = guestChats.flatMap(({ login, name }) => {
    const news = newsOf(login);
    const key = isBad(news) || news.mood === "busy" ? news.key : rulesOf(login).find(({ stops }) => stops)?.key;
    return key && !lost ? [[`their.${key}`, name]] : [];
  });

  const cut = door.state === "failed" ? "failed" : offline && "offline";
  const news = pictureNews(picture);
  const notThere = { busy: "search", idle: news.key === "before" ? "before" : "picture" }[news.mood];
  const rules = rulesOf(settings.channel);
  const said = (keys, card) => keys.filter(Boolean).map((key) => ({ key, card }));
  const about = (list) => list.map(([key, name]) => ({ key, card: "guests", name }));
  const look = [
    ...said([cut], "top"),
    ...said([!cut && news.key === "gone" && "gone"], "obs"),
    ...said([isBad(own) && own.key], "channel"),
    ...said([lost && !isBad(own) && guestChats.length > 0 && snapshot.link], "guests"),
    ...said([rules.find(({ stops }) => stops)?.key], "channel"),
    ...knocks,
    ...about([...brings, ...being("noPlace", "silent", "notReady"), ...theirChats, ...being("away")]),
    ...said([withGuests && !theirs.length && players.length > 0 && "alone"], "guests"),
    ...said([chats.some(({ login }) => !partOf(login).plays) && "full"], "ways"),
    ...said([races && farApart(chats, snapshot) && "apart"], "guests"),
    ...said([muted && settings.sound === "host" && "muted", picture.inObs > 1 && "twice"], "obs"),
    ...said([...new Set(rules.filter(({ stops }) => !stops).map(({ key }) => IN_SHORT[key] ?? key))], "channel"),
    ...said([own.mood === "busy" && own.key], "channel"),
    ...said([!cut && notThere], "obs"),
  ];

  const canPlay = ({ login }) =>
    ["on", "joining", "rehearsal"].includes(newsOf(login).key) && !rulesOf(login).some(({ key }) => key === "emotes");
  const hasRivals = players.some((one) => !isChat(one) && one.id !== HOST_DEVICE) || chats.some(canPlay);
  const doubt = look.find(({ card }) => (cut ? card === "top" : !hasRivals && ["channel", "guests"].includes(card)));
  return { missing, look, doubt: doubt ?? null };
}
