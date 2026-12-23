/* ====================================================================
   A GUEST'S SIDE OF A ROOM: phone, TV, host remote
   --------------------------------------------------------------------
   Follows the channels of the host (roomHost.js explains the conversation)
   and sends taps. It listens on every way at once and takes what is new.
   Whatever can go wrong is noticed here, because the host knows nothing of
   those who can't hear it:
   - something is missing (the heartbeat says so): ask for it,
   - a tap isn't confirmed: send it again, for as long as it makes sense,
   - silence, or nothing we say arrives: ask, and then dial again. Behind
     one address there are several machines, and not all of them hear each
     other (EMQX, measured 12/2026: every seventh screen stayed deaf),
   - a broker says that the host is gone: maybe only that one way is.

   Framework-free.
   ==================================================================== */

import { HELLO, parseMessage } from "./roomHost.js";

/** How long (ms) a tap is worth sending again. */
const LIFE = 20000;
/** Not confirmed after this long (ms): send it again … */
const RESEND = 1500;
/** … and after this long the way itself is in doubt. */
const UNHEARD = 3500;
/** The host may be silent for this long (ms) before we ask whether it is still there. */
const QUIET = 12000;
/** How long (ms) to wait for an answer to that, also after entering the room. */
const ANSWER = 3000;
/** Something is missing for this long (ms): it isn't just still on its way. */
const MISSING = 2000;
/** All waiting gets longer from one attempt to the next, up to this (ms). */
const LONGEST = 60000;
/** After this long (ms) without a tick the device must have been asleep. */
const NAP = 5000;

/**
 * @param {object} room
 * @param {Record<string, string>} room.topics channel → topic
 * @param {string[]} room.listen The channels to follow.
 * @param {ReturnType<import("./link.js").openLink>[]} room.links The ways in.
 * @param {string} room.me A random name for this visit.
 * @param {(channel: string, content: object | null) => void} room.onMessage How things stand on a
 *   channel now; null = nothing, or the host is gone.
 */
export function guestSide({ topics, listen, links, me, onMessage }) {
  const known = new Map(); // channel -> { n, text }: how things stand, as far as we know
  const unconfirmed = new Map(); // id -> tap
  const doubts = new Map(); // channel -> since when a broker says that the host is gone
  let beat = null; // the latest heartbeat { n, has }
  let farewell = 0; // the number of the host's goodbye: what is older doesn't count
  let heard = false; // whether the host was ever heard …
  let modern = false; // … and has a heartbeat (older versions haven't)
  let count = 0; // of taps
  let turn = 0; // which way is next when only one is asked or dialled again
  let tickedAt = Date.now();
  let missing = { since: 0, patience: MISSING };
  let silence = { step: 0, until: Infinity }; // until when it is nothing to worry about
  let redialAt = 0;

  /** One of the ways that are open, another one every time (in a list, which may be empty). */
  const nextWay = () => {
    const open = links.filter((link) => link.up);
    return open.length ? [open[turn++ % open.length]] : [];
  };
  const longer = (step) => Math.min(ANSWER * 2 ** step, LONGEST);
  const ask = (to, type, want) =>
    to.forEach((link) => link.send(topics.up, JSON.stringify({ type, want }), `ask ${type}`));

  const tap = (to, id, message) => {
    message.saidAt = Date.now();
    to.forEach((link) => link.send(topics.up, message.text, message.key ?? id));
  };

  const hearBeat = (msg) => {
    modern = true;
    if (Array.isArray(msg.got))
      for (const id of msg.got) {
        unconfirmed.get(id)?.onArrived?.();
        unconfirmed.delete(id);
      }
    if (!(msg.n > Math.max(beat?.n ?? 0, farewell))) return; // late, over the slower way
    if (msg.bye) {
      farewell = msg.n;
      beat = null;
      doubts.clear();
      unconfirmed.clear();
      const channels = [...known.keys()];
      known.clear();
      channels.forEach((name) => onMessage(name, null));
      return;
    }
    beat = { n: msg.n, has: msg.has && typeof msg.has === "object" ? msg.has : {} };
    for (const name of doubts.keys()) if (beat.has[name]) doubts.delete(name);
  };

  return {
    up(link) {
      const now = Date.now();
      if (silence.until === Infinity) silence.until = now + ANSWER;
      if (heard && !modern) link.send(topics.up, HELLO, "hello");
      else ask([link], "hello", listen);
      for (const [id, message] of unconfirmed) if (now - message.since < message.life) tap([link], id, message);
    },

    hear(_link, topic, text) {
      const name = topic.slice(topic.lastIndexOf("/") + 1);
      if (!text) {
        // The host's connection to one of the brokers broke off, or it has left.
        if (!known.has(name) || doubts.has(name)) return;
        doubts.set(name, Date.now());
        return ask(links, "again", []);
      }
      const msg = parseMessage(text);
      if (!msg) return;
      heard = true;
      silence = { step: 0, until: Date.now() + QUIET };
      if (name === "beat") return hearBeat(msg);
      const { _n: n = 0, ...content } = msg;
      if (n) modern = true;
      const was = known.get(name);
      if (n < (was?.n ?? 0) || (n && n < farewell)) return; // late, over the slower way
      doubts.delete(name);
      if (was && (n ? n === was.n : text === was.text)) return;
      known.set(name, { n, text: n ? "" : text });
      onMessage(name, Object.keys(content).length ? content : null);
    },

    /**
     * Send a tap to the host. One with a `key` replaces an earlier one with the same key that is
     * still under way. It is sent again until it is confirmed (`onArrived`), or for `life` ms (0 = only once).
     */
    say(message, { key, life = LIFE, onArrived } = {}) {
      const id = `${me}.${++count}`;
      if (key) for (const [other, before] of unconfirmed) if (before.key === key) unconfirmed.delete(other);
      const text = JSON.stringify({ ...message, _id: id });
      const entry = { text, key, life, onArrived, since: Date.now(), saidAt: 0 };
      if (life) unconfirmed.set(id, entry);
      tap(links, id, entry);
      if (heard && !modern) onArrived?.(); // (an older version of the host doesn't confirm anything)
    },

    tick() {
      const now = Date.now();
      if (now - tickedAt > NAP) links.forEach((link) => link.hurry());
      tickedAt = now;
      if (!links.some((link) => link.up)) return;

      for (const [name, since] of doubts) {
        if (now - since < ANSWER) continue;
        doubts.delete(name); // nobody has objected
        known.delete(name);
        onMessage(name, null);
      }

      let unheard = false;
      for (const [id, message] of unconfirmed) {
        const age = now - message.since;
        if (age >= message.life) unconfirmed.delete(id);
        else if (modern && now - message.saidAt >= RESEND) tap(links, id, message);
        unheard ||= modern && age > UNHEARD;
      }
      if (unheard && now > redialAt) {
        redialAt = now + 3 * UNHEARD;
        nextWay().forEach((link) => link.again());
      }

      const lacks = (name) => (beat?.has[name] ?? 0) > (known.get(name)?.n ?? 0);
      if (!listen.some(lacks)) missing = { since: 0, patience: MISSING };
      else if (!missing.since) missing.since = now;
      else if (now - missing.since > missing.patience) {
        ask(nextWay(), "again", listen.filter(lacks));
        missing = { since: now, patience: Math.min(missing.patience * 2, LONGEST) };
      }

      if (now < silence.until || (heard && !modern)) return;
      const { step } = silence;
      silence = { step: step + 1, until: now + longer(step) };
      if (step) nextWay().forEach((link) => link.again());
      else if (heard) ask(links, "again", []);
      else links.forEach((link) => link.send(topics.up, HELLO, "hello")); // (all versions understand this)
    },
  };
}
