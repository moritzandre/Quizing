/* ====================================================================
   REALTIME ROOMS
   --------------------------------------------------------------------
   How players' phones, the TV and the host remote reach the host screen
   with no backend of our own: over free public MQTT brokers. A short
   random room code in the topic is the only privacy boundary: fine for a
   living-room game, not for anything sensitive. Framework-free.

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

/**
 * The channels of a room. All but `up` belong to the host.
 * - state:   for the phones (lean: lobby, question phase, standings)
 * - present: for the TV (heavy: what the question shows)
 * - live:    for the TV (light and frequent: reveal, step, standings)
 * - host:    for the host remote ONLY (what the TV must never see, e.g. the full
 *            Who-Knows-More answer list). The TV never listens to it.
 * - beat:    the host's heartbeat (see roomHost.js)
 * - up:      everybody to the host (join, buzz, pin, answer, leave, commands of the remote)
 */
export function roomTopics(code) {
  const names = ["state", "present", "live", "host", "beat", "up"];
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

function connect({ code, side, listen, lastWord, onMessage, onStatus }) {
  const topics = roomTopics(code);
  const me = Math.random().toString(36).slice(2, 10);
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
  const talk = side({ topics, links, listen, me, onMessage: (name, msg) => closed || onMessage?.(name, msg) });

  for (const broker of BROKERS) {
    const link = openLink({
      broker,
      clientId: `qn_${code}_${me}`,
      topics: listen.map((name) => topics[name]),
      lastWord: lastWord && topics[lastWord],
      onUp() {
        report();
        talk.up(link);
      },
      onDown: report,
      onText: (topic, text) => closed || talk.hear(link, topic, text),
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
 * @param {{ code: string, onMessage?: (message: object) => void, onStatus?: (status: string) => void }} room
 *   onMessage gets what the guests send, every message once; onStatus "connecting", "connected" or "error".
 * @returns {{ say: (channel: string, content: object | null) => void, close: () => void }}
 *   `say` tells how things stand on a channel from now on. Contents in between may be skipped, but
 *   whoever is in the room or comes later ends up with the latest one.
 */
export function openRoom({ code, onMessage, onStatus }) {
  return connect({
    code,
    side: hostSide,
    listen: ["up"],
    lastWord: "state",
    onMessage: (_name, msg) => onMessage?.(msg),
    onStatus,
  });
}

/**
 * Enter a room as a phone, TV or host remote.
 * @param {{ code: string, listen: string[], onMessage?: (channel: string, content: object | null) => void,
 *   onStatus?: (status: string) => void }} room `listen`: the channels to follow. onMessage tells how
 *   things stand there now (null = nothing, or the host is gone).
 * @returns {{ say: (message: object, options?: { key?: string, life?: number, onArrived?: () => void }) => void,
 *   close: () => void }}
 *   `say` sends the host a message (see roomGuest.js for the options).
 */
export function enterRoom({ code, listen, onMessage, onStatus }) {
  return connect({ code, side: guestSide, listen: [...listen, "beat"], onMessage, onStatus });
}
