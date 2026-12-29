/* ====================================================================
   REALTIME ROOMS
   --------------------------------------------------------------------
   How players' phones, the TV and the host remote reach the host screen
   with no backend of our own: over free public MQTT brokers. A short
   random room code in the topic is the only privacy boundary: fine for a
   living-room game, not for anything sensitive. For a show, which has an
   audience, there are closed rooms: everything in them is sealed and
   signed. They need a lock (seal.js), which only they load, and which
   has to be made before the room is opened or entered. Framework-free.

   Everybody is in the room over all of the brokers at the same time, and
   a message counts once, whichever way it comes. So it doesn't matter if
   one of them is down, or half deaf. (EMQX was, on 12/23/2026: two
   machines behind one address, and one of them never heard what was said
   on the other. Chance decides who ends up where, and in every third room
   somebody's screen stayed frozen.) How the host and the guests make sure
   that nothing gets lost is explained in roomHost.js and roomGuest.js.
   ==================================================================== */

import { openLink } from "./link.js";
import { ticking } from "./ticker.js";
import { hostSide } from "./roomHost.js";
import { guestSide } from "./roomGuest.js";

/**
 * Public brokers, the best one first. No account; uptime and privacy are best-effort.
 * `pace` (messages per 1.25 s) and `most` (characters) are what they were measured to take in 12/2026:
 * HiveMQ took 50 messages at once and 8 MB, EMQX drops the eleventh within a second and hangs up at 1 MB.
 */
export const BROKERS = [
  { url: "wss://broker.hivemq.com:8884/mqtt", pace: 30, most: 8_000_000 },
  { url: "wss://broker.emqx.io:8084/mqtt", pace: 8, most: 1_000_000 },
];
const TOPIC_ROOT = "quiznight";
/** What closed rooms are called: longer than any code that somebody could type. */
const CLOSED = /^s[a-z2-7]{20}$/;

/**
 * The channels of a room. All but `up` belong to the host.
 * - state:   for the phones (lean: lobby, question phase, standings)
 * - present: for the TV (heavy: what the question shows)
 * - live:    for the TV (light and frequent: reveal, step, standings)
 * - host:    for the host remote ONLY (what the TV must never see, e.g. the full
 *            Who-Knows-More answer list). The TV never listens to it.
 * - beat:    the host's heartbeat (see roomHost.js)
 * - up:      everybody to the host (join, buzz, pin, answer, leave, commands of the remote)
 * And in a closed room:
 * - names:   for the host's own picture in OBS ONLY: names of viewers
 * - door:    who is let in (said by the lock itself, see seal.js)
 */
export function roomTopics(code) {
  const names = ["state", "present", "live", "host", "beat", "up", ...(CLOSED.test(code) ? ["names", "door"] : [])];
  return Object.fromEntries(names.map((name) => [name, `${TOPIC_ROOT}/${code}/${name}`]));
}

/** Generate a short, unambiguous room code (no 0/O/1/I/L). */
export function newRoomCode() {
  const chars = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  let s = "";
  for (let i = 0; i < 4; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return s;
}

/** How often (ms) each side looks whether something is missing or due. */
const TICK = 500;

/** Some random letters and digits. */
const anyName = (length) =>
  Array.from(crypto.getRandomValues(new Uint8Array(length)), (byte) => (byte % 36).toString(36)).join("");

function connect({ code, lock, side, listen, onMessage, onStatus }) {
  const room = lock?.room ?? code;
  if (CLOSED.test(room) !== !!lock) throw new Error("This room is closed: it takes its lock to get in.");
  const topics = roomTopics(room);
  const links = [];
  let closed = false;
  let status = null;

  const report = () => {
    if (closed) return;
    const now = links.some((link) => link.up)
      ? "connected"
      : links.every((link) => link.failures > 1)
        ? "error"
        : "connecting";
    if (now !== status) onStatus?.((status = now));
  };
  const talk = side({
    topics,
    links,
    listen,
    lock,
    me: anyName(8),
    onMessage: (...news) => closed || onMessage?.(...news),
  });

  for (const broker of BROKERS) {
    const link = openLink({
      broker,
      clientId: `qn_${anyName(20)}`,
      topics: listen.map((name) => topics[name]),
      lastWord: talk.lastWord,
      onUp() {
        report();
        talk.up(link);
      },
      onDown: report,
      onMessage: (topic, payload) => closed || talk.hear(link, topic, payload),
    });
    links.push(link);
  }
  const stop = ticking(TICK, talk.tick);
  // The network is back, or somebody looks at this page again: not after the next pause, but now.
  const hurry = () => links.forEach((link) => link.hurry());
  globalThis.addEventListener?.("online", hurry);
  globalThis.document?.addEventListener("visibilitychange", hurry);

  return {
    say: talk.say,
    trip: talk.trip, // (these two only on a guest's side)
    hostNow: talk.hostNow,
    close() {
      if (closed) return;
      closed = true;
      stop();
      globalThis.removeEventListener?.("online", hurry);
      globalThis.document?.removeEventListener("visibilitychange", hurry);
      talk.close?.();
      links.forEach((link) => link.close());
    },
  };
}

/**
 * Open a room as its host.
 * @param {{ code?: string, lock?: ReturnType<import("./seal.js").createHostLock>,
 *   onMessage?: (message: object, from?: { id: string, kind: string, known: string | null, key: string }) => void,
 *   onStatus?: (status: string) => void }} room `lock`: this is a closed room, and it goes by the name on the lock.
 *   onMessage gets what the guests send, every message once, and in a closed room who has really sent it (`from`, see
 *   seal.js; what they may send is decided in stream/gate.js). onStatus: "connecting", "connected" or "error".
 * @returns {{ say: (channel: string, content: object | null, how?: { first?: boolean }) => void, close: () => void }}
 *   `say` tells how things stand on a channel from now on. Contents in between may be skipped, but
 *   whoever is in the room or comes later ends up with the latest one. `first`: everybody has to hear it in time, so it
 *   overtakes what is still waiting (a broker only takes so much in a second).
 */
export function openRoom({ code, lock, onMessage, onStatus }) {
  return connect({
    code,
    lock,
    side: hostSide,
    listen: ["up"],
    onMessage: (_name, msg, from) => onMessage?.(msg, from),
    onStatus,
  });
}

/**
 * Enter a room as a phone, TV or host remote.
 * @param {{ code?: string, lock?: ReturnType<import("./seal.js").createGuestLock>, listen: string[],
 *   onMessage?: (channel: string, content: object | null) => void, onStatus?: (status: string) => void }} room
 *   `lock`: this is a closed room, and it goes by the name on the lock. `listen`: the channels to follow. onMessage
 *   tells how things stand there now (null = nothing, or the host is gone). In a closed room there is one more, `door`:
 *   { in: true, role, name, row, word } (`row` = the place at the table that is ours, or whose picture we are; `word`,
 *   see `lock.word()`); { in: false } = turned away, or thrown out; the same with `old: true` = there is a new link
 *   instead of ours; null = nobody has decided yet (said once more as soon as there are words). It isn't told before
 *   the host has been heard.
 * @returns {{ say: (message: object, options?: { key?: string, life?: number, onArrived?: () => void }) => void,
 *   trip: () => number | null, hostNow: () => number, close: () => void }}
 *   `say` sends the host a message (see roomGuest.js for the options, and for the other two).
 */
export function enterRoom({ code, lock, listen, onMessage, onStatus }) {
  const channels = [...listen, ...(lock ? ["door"] : []), "beat"];
  return connect({ code, lock, side: guestSide, listen: channels, onMessage, onStatus });
}
