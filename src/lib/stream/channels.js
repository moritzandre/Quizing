/* ====================================================================
   THE CHANNELS OF A SHOW
   --------------------------------------------------------------------
   Whose chats are read, how they are set, whether they can be heard at the
   moment, and how far each stream is behind. In a rehearsal it is the same
   channels, with made-up viewers in their chats.

   A connection that breaks is dialled again at once (chatLink.js), and
   mostly nobody notices. Only after some seconds a chat counts as gone:
   then nobody waits for it, and it hasn't answered. That isn't the same as
   being wrong.

   How far a stream is behind its viewers measure themselves, before the
   start (delay.js).

   Framework-free.
   ==================================================================== */

import { ticking } from "../ticker.js";
import { openChat as readChats } from "./chatLink.js";
import { createMeter } from "./delay.js";
import { openRehearsal as pretendChats } from "./rehearsal.js";
import { readVote, tidy } from "./votes.js";

/** So many seconds a stream is behind as long as nobody has measured it: that is enough for most viewers. */
const BEHIND = 6;
/** … and what is further behind than this isn't live. */
const FURTHEST = 60;
/** One or two alone may be wrong, or joking. But if they say that it is more, it is so much at the most. */
const HARDLY = 20;
/** A connection that is back within this time (ms) was never gone. */
const HICCUP = 5000;
/** Two digits, and no word or unit beside them. */
const ALONE = /^[^\p{L}\d%€$]*\d\d[^\p{L}\d%€$]*$/u;
/**
 * A chat that hasn't said anything about itself yet, see `chatModes`. `tried` = its streamer has written something there,
 * and it has arrived: that is how they find out whether their viewers can be heard.
 */
const UNKNOWN = {
  ...{ state: "joining", tried: false },
  ...{ emotesOnly: false, subsOnly: false, followers: -1, slow: 0, unique: false },
};

/**
 * @param {object} on
 * @param {(message: object, login: string) => void} on.message a viewer has written something in this chat
 * @param {(what: {user?: string, key?: string, channel?: string}) => void} on.removed see `openChat`
 * @param {(login: string, raid: object) => void} on.raid somebody has sent their viewers into this chat, see `openChat`
 * @param {() => void} on.change a lamp looks different now
 * @param {object} [parts] for tests
 */
export function openChannels(
  on,
  { openChat = readChats, openRehearsal = pretendChats, now = Date.now, every = ticking, random = Math.random } = {},
) {
  const lamps = new Map(); // login → how this chat is set. These are the ones that are read
  const rooms = new Map(); // id of a room → login. (It is the id of its streamer as well.)
  const meters = new Map(); // login → { meter, users }: what its viewers are measuring, and who of them
  const measured = new Map(); // login → { delay, many }: what they had measured before
  let feed = null; // see `openChat`
  let link = "off";
  let lostAt = null; // since when we don't hear anything

  /** What more of its viewers have said counts: a few who come late mustn't overrule a whole chat. */
  function knownOf(login) {
    const before = measured.get(login);
    const { delay = null, many } = meters.get(login)?.meter ?? {};
    return delay == null || before?.many > many ? before : { delay, many };
  }
  /** What has been measured stays, who has done it is forgotten. (A meter can't lose a single one of them.) */
  function putAway(login) {
    const known = knownOf(login);
    if (known) measured.set(login, known);
    meters.delete(login);
  }

  const heard = {
    message(message) {
      const login = rooms.get(message.home);
      if (!lamps.has(login)) return;
      // (streamers have the quiz before them, so they don't play. But they may want to see whether their own chat is read)
      if (!rooms.has(message.user)) on.message(message, login);
      else if (rooms.get(message.user) === login) heard.channel(login, { tried: true });
    },
    removed: on.removed,
    raid: (login, raid) => lamps.has(login) && on.raid(login, raid),
    channel(login, { id, ...lamp }) {
      if (id) rooms.set(id, login);
      if (lamps.has(login)) lamps.set(login, { ...lamps.get(login), ...lamp });
      on.change();
    },
    link(state) {
      link = state;
      if (state === "on") lostAt = null;
      if (state === "lost" || state === "refused") lostAt ??= now();
      on.change();
    },
  };

  const channels = {
    /**
     * Read these chats, and no others.
     * @param {string[]} logins
     * @param {?{delayOf: (login: string) => number, langOf: () => string}} [madeUp] in a rehearsal, see rehearsal.js
     */
    read(logins, madeUp = null) {
      if (!logins.length) return channels.close();
      for (const login of [...lamps.keys()].filter((one) => !logins.includes(one))) {
        lamps.delete(login);
        feed.drop(login);
      }
      const others = logins.filter((login) => !lamps.has(login));
      others.forEach((login) => lamps.set(login, UNKNOWN));
      if (feed) others.forEach((login) => feed.add(login));
      else if (madeUp) feed = openRehearsal(logins, heard, { ...madeUp, every, random });
      else feed = openChat(logins, heard, { every, random });
    },
    /** What is on the screens now. Only made-up viewers have to be told, see `ask` in rehearsal.js. */
    show: (asked, knowledge) => feed?.ask?.(asked, knowledge),
    /** Leave them all. */
    close() {
      feed?.close();
      feed = null;
      link = "off";
      lostAt = null;
      lamps.clear();
      rooms.clear();
      [...meters.keys()].forEach(putAway);
    },

    get link() {
      return link;
    },
    lampOf: (login) => lamps.get(login) ?? UNKNOWN,
    /** Can't this chat be heard? (While it is being connected for the first time, nobody has missed anything yet.) */
    isGone: (login) =>
      !lamps.has(login) ||
      ["missing", "suspended"].includes(lamps.get(login).state) ||
      link === "refused" ||
      (lostAt != null && now() - lostAt > HICCUP),

    /**
     * How far a stream is behind.
     * @returns {{delay: number, many: number}} in seconds, and how many of its viewers say so
     */
    behind(login) {
      const { hint, many } = meters.get(login)?.meter ?? { hint: null, many: 0 };
      return knownOf(login) ?? { delay: Math.max(BEHIND, Math.min(HARDLY, hint ?? 0)), many };
    },
    /** @param {Array<[string, {delay: number, many: number}]>} all what `behind` has said before a reload */
    remember(all) {
      for (const [login, { delay, many }] of all)
        if (delay >= 0 && delay <= FURTHEST && many >= 0) measured.set(login, { delay, many });
    },
    /** Has somebody typed the number that is in the picture before the start? */
    measure(message, login) {
      // (only that. "15 min" and "20 Euro" are things that people write to each other while they wait)
      if (!ALONE.test(tidy(message.words ?? message.text))) return false;
      const number = readVote(message, { phase: "number" });
      if (number == null) return false;
      if (!meters.has(login)) meters.set(login, { meter: createMeter(), users: new Set() });
      const { meter, users } = meters.get(login);
      const isOurs = meter.take(message.user, number, now());
      if (isOurs) users.add(message.user);
      return isOurs;
    },
    /** This person doesn't want to be part of it, or mustn't: nobody knows any more that they have measured anything. */
    forget: (user) => meters.forEach(({ users }, login) => users.has(user) && putAway(login)),
  };
  return channels;
}
