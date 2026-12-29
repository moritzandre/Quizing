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

   In a closed room everything passes through our lock (seal.js), which only
   lets through what really comes from the host. The channel `door` says
   whether we have been let in.

   Besides, it knows what time it is at the host's (`hostNow`), whatever the
   clock of this computer says, and how long a message takes (`trip`).

   Framework-free.
   ==================================================================== */

import { allowance } from "./allowance.js";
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
/** So long (ms) an answer may be on its way before we ask again, although we have a new reason to. */
const UNDER_WAY = 1000;
/** So often (a second, and at once) we ask who it is that speaks up in a closed room: everybody with a link can. */
const WHO = [1, 1];
/** All waiting gets longer from one attempt to the next, up to this (ms). */
const LONGEST = 60000;
/** After this long (ms) without a tick the device must have been asleep. */
const NAP = 5000;
/** So much (ms) two clocks may drift apart by themselves while we remember what they said. */
const DRIFT = 20;

/** Adds something to a list that only knows the last so many. */
const keep = (list, one, most) => list.push(one) > most && list.shift();

/**
 * @param {object} room
 * @param {Record<string, string>} room.topics channel → topic
 * @param {string[]} room.listen The channels to follow.
 * @param {ReturnType<import("./link.js").openLink>[]} room.links The ways in.
 * @param {string} room.me A random name for this visit.
 * @param {ReturnType<import("./seal.js").createGuestLock>} [room.lock] Of a closed room.
 * @param {(channel: string, content: object | null) => void} room.onMessage How things stand on a
 *   channel now; null = nothing, or the host is gone.
 */
export function guestSide({ topics, listen, links, me, lock, onMessage }) {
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
  const askedAt = new Map(); // channel -> when we have asked for it last
  const mayAskWho = allowance(...WHO);
  // Every heartbeat says what time it is, but it has been on its way for a while. One that confirms a tap shows for how
  // long: half of the time since the tap was sent, without what it has been lying at the host's (`lay`; open rooms don't
  // say that). The quickest one is the most exact. (Only the latest count: a clock may be put right in the middle of an
  // evening.)
  const trips = []; // how long the last taps took until they were confirmed (ms)
  let gaps = []; // our clock minus what the last heartbeats said
  lock?.lose(); // (it may have been in a room before)

  /** One of the ways that are open, another one every time (in a list, which may be empty). */
  const nextWay = () => {
    const open = links.filter((link) => link.up);
    return open.length ? [open[turn++ % open.length]] : [];
  };
  const longer = (step) => Math.min(ANSWER * 2 ** step, LONGEST);
  const question = (link, text, key) => link.send(topics.up, lock ? () => lock.ask(text) : text, key);
  const ask = (to, type, want) => {
    for (const name of want) askedAt.set(name, Date.now());
    to.forEach((link) => question(link, JSON.stringify({ type, want }), `ask ${type}`));
  };
  const isUnderWay = (name) => Date.now() - (askedAt.get(name) ?? 0) < UNDER_WAY;
  /** Whether a channel is for us. (Whoever waits at the door of a closed room couldn't read what the others can.) */
  const isOurs = (name) => !lock || lock.reads(name);
  /** We are here: how do things stand? */
  const greet = (to) => ask(to, "hello", listen.filter(isOurs));
  /** Somebody speaks up in a closed room: is that the host? (What we have asked before, a new page hasn't heard.) */
  const askWho = () => lock?.doubtful && mayAskWho() && ask(links, "again", []);

  const tap = (to, id, message) => {
    message.saidAt = Date.now();
    const words = lock ? () => lock.seal(message.text) : message.text;
    to.forEach((link) => link.send(topics.up, words, message.key ?? id));
  };
  /** Send what isn't confirmed yet, if it is still worth it. */
  const tapAgain = (to) => {
    const now = Date.now();
    for (const [id, message] of unconfirmed) if (now - message.since < message.life) tap(to, id, message);
  };

  /** Whether there is something on a channel that we haven't heard. */
  const lacks = (name) => (beat?.has[name] ?? 0) > (known.get(name)?.n ?? 0) && isOurs(name);

  const hearBeat = (msg) => {
    modern = true;
    const now = Date.now();
    const { n, at = n } = msg;
    if (Number.isFinite(at)) keep(gaps, now - at, 12);
    if (Array.isArray(msg.got))
      for (const [i, id] of msg.got.entries()) {
        const entry = unconfirmed.get(id);
        const lay = Number(msg.lay?.[i]) || 0;
        // (not one that was sent again: which of the two has arrived?)
        if (entry && entry.saidAt - entry.since < 50) {
          const trip = Math.max(0, now - entry.saidAt - lay);
          keep(trips, trip, 8);
          // This heartbeat can't have been on its way for longer than that. So if an earlier one seems to have been quicker by
          // more, a clock was put right in between, and what it said doesn't count any more.
          gaps = gaps.filter((gap) => !(gap < now - at - trip - DRIFT));
        }
        entry?.onArrived?.();
        unconfirmed.delete(id);
      }
    if (!(n > Math.max(beat?.n ?? 0, farewell))) return; // late, over the slower way
    if (msg.bye) {
      farewell = n;
      beat = null;
      doubts.clear();
      unconfirmed.clear();
      const channels = [...known.keys()].filter((name) => name !== "door"); // (we still have our place)
      channels.forEach((name) => known.delete(name));
      channels.forEach((name) => onMessage(name, null));
      return;
    }
    beat = { n, has: msg.has && typeof msg.has === "object" ? msg.has : {} };
    for (const name of doubts.keys()) if (beat.has[name]) doubts.delete(name);
  };

  /** What the host says on a channel. */
  const hear = (name, text) => {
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
    if (name === "door") return hearDoor(n, content, was);
    known.set(name, { n, text: n ? "" : text });
    onMessage(name, Object.keys(content).length ? content : null);
  };
  /** (There is another door whenever anybody comes or goes, but what it says to us stays the same.) */
  const hearDoor = (n, content, was) => {
    const text = JSON.stringify(content);
    known.set("door", { n, text });
    if (text !== was?.text) onMessage("door", "in" in content ? content : null);
  };

  /**
   * The host's page was loaded again, or we are new here. It hasn't heard our taps, and its numbers may be lower than
   * before: they go by its clock, which may have been put back.
   */
  const startOver = () => {
    beat = null;
    farewell = 0;
    for (const entry of known.values()) entry.n = 0;
    tapAgain(links);
  };
  /** An envelope of a closed room. */
  const open = (name, payload) => {
    const letters = lock.open(name, payload);
    for (const { channel, text, anew } of letters) {
      if (anew) startOver();
      hear(channel, text);
    }
    askWho();
    // We may have just been let in: then we don't wait until something has been missing for a while.
    if (!letters.some(({ channel, anew }) => anew || channel === "door")) return;
    const wanted = listen.filter((channel) => lacks(channel) && !isUnderWay(channel));
    if (wanted.length) ask(links, "hello", wanted);
  };

  return {
    up(link) {
      if (silence.until === Infinity) silence.until = Date.now() + ANSWER;
      if (heard && !modern) question(link, HELLO, "hello");
      else greet([link]);
      tapAgain([link]);
    },

    hear(_link, topic, payload) {
      const name = topic.slice(topic.lastIndexOf("/") + 1);
      if (lock) open(name, payload);
      else hear(name, payload.toString());
    },

    /**
     * Send a tap to the host. One with a `key` replaces an earlier one with the same key that is
     * still under way. It is sent again until it is confirmed (`onArrived`), or for `life` ms (0 = only once).
     */
    say(message, { key, life = LIFE, onArrived } = {}) {
      if (lock?.mute) return;
      const id = `${lock ? `${lock.id}-` : ""}${me}.${++count}`;
      if (key) for (const [other, before] of unconfirmed) if (before.key === key) unconfirmed.delete(other);
      const text = JSON.stringify({ ...message, _id: id });
      const entry = { text, key, life, onArrived, since: Date.now(), saidAt: 0 };
      if (life) unconfirmed.set(id, entry);
      tap(links, id, entry);
      if (heard && !modern) onArrived?.(); // (an older version of the host doesn't confirm anything)
    },

    /** How long a message there and back usually takes (ms), by the last taps; null = we don't know yet. */
    trip: () => [...trips].sort((a, b) => a - b)[trips.length >> 1] ?? null,

    /** What the host's clock says now (ms since 1970). Ours may be wrong by minutes. */
    hostNow() {
      const wayHere = trips.length ? Math.min(...trips) / 2 : 0;
      return Date.now() - (gaps.length ? Math.min(...gaps) - wayHere : 0);
    },

    tick() {
      const now = Date.now();
      if (now - tickedAt > NAP) links.forEach((link) => link.wake(now - tickedAt));
      tickedAt = now;
      if (!links.some((link) => link.up)) return;
      askWho();

      for (const [name, since] of doubts) {
        if (now - since < ANSWER) continue;
        doubts.delete(name); // nobody has objected
        known.delete(name);
        lock?.lose();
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
      else if (lock) greet(links);
      else links.forEach((link) => question(link, HELLO, "hello")); // (all versions understand this)
    },
  };
}
