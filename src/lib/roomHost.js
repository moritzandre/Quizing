/* ====================================================================
   THE HOST'S SIDE OF A ROOM
   --------------------------------------------------------------------
   The host has a handful of channels, each of which always says how things
   stand right now (state, present, live, host), and listens to one (`up`),
   on which phones and remote send their taps.

   Nothing on the way is reliable: brokers drop messages, some of their
   machines don't pass on what the others say, phones fall asleep. So
   - everything goes out over every way at once, with a rising number, and
     a listener takes what is new to them, whichever way it came,
   - the heartbeat names the latest number of each channel, so that a
     listener who has missed something notices and asks for it,
   - it also confirms the taps that have arrived. Whoever waits for that in
     vain sends theirs again, and one that arrives twice counts once.
   Whoever asks all the time is only answered now and then, so that nobody
   can keep the host's line busy.

   In a closed room everything passes through its lock (seal.js). There are
   two channels more: `names`, and `door`, on which the lock itself says who
   is let in.

   Framework-free; the other half of the conversation is roomGuest.js.
   ==================================================================== */

import { allowance } from "./allowance.js";

/** A heartbeat at least this often (ms) … */
export const BEAT = 5000;
/** … and this soon after the last one if there is something to confirm. */
const CONFIRM = 250;
/** How long (ms) every heartbeat repeats a confirmation. */
const REMEMBER = 4000;
/** So much later (ms) a press of the buzzer is confirmed in a closed room. Everybody hears the heartbeat, and nobody else is
    to know that somebody has pressed before it is known who was first (that takes 0.6 s at most, see stream/buzzer.js). */
const HUSH = 650;
/** Longer messages (uploaded pictures) only go one way by themselves, and the others when asked for. */
const HEAVY = 100_000;
/** So often (a second, and at once) we say something again because somebody asks for it: a heartbeat, … */
const BEATS = [4, 4];
/** … how things stand on a channel (several pages may be loaded at the same time), … */
const AGAIN = [1, 5];
/** … and every single picture, or whatever else is heavy. */
const HEAVY_AGAIN = [0.1, 3];
/** After this long (ms) without a tick the computer must have been asleep. */
const NAP = 5000;
/** So many ids are remembered: more than anybody can send while others may still repeat theirs. */
const MOST_IDS = 50_000;
/** The heartbeat confirms so many of them, the latest ones. (Everybody hears it, whoever has tapped.) */
const MOST_CONFIRMED = 50;

/** What older versions of the app say when they enter a room: they want to hear everything. */
export const HELLO = '{"type":"hello"}';

/** An (untrusted) message: its JSON object, or null. */
export function parseMessage(text) {
  try {
    const msg = JSON.parse(text);
    return msg && typeof msg === "object" && !Array.isArray(msg) ? msg : null;
  } catch {
    return null;
  }
}

/** Whether this can be the id of a tap (see roomGuest.js): anything else would only make the heartbeat longer. */
const isTap = (raw) => typeof raw === "string" && /^[\w.-]{1,39}$/.test(raw);
/** … or that of a device. */
const isDevice = (raw) => typeof raw === "string" && raw.length > 0 && raw.length <= 64;

/**
 * @param {object} room
 * @param {Record<string, string>} room.topics channel → topic
 * @param {ReturnType<import("./link.js").openLink>[]} room.links The ways out, the best one first.
 * @param {ReturnType<import("./seal.js").createHostLock>} [room.lock] Of a closed room.
 * @param {(channel: "up", message: object, from?: object) => void} room.onMessage Every message once. In a closed room
 *   the lock says who it is `from`.
 */
export function hostSide({ topics, links, lock, onMessage }) {
  const latest = new Map(); // channel -> { n, raw, first }: how things stand
  const seen = new Set(); // ids of the messages that were passed on
  const arrived = new Map(); // id -> when: those to confirm
  const hushed = new Map(); // id -> timer: … but not yet
  const again = new Map(); // way and channel, or picture -> how often we may still say it because somebody asks, …
  const due = new Map(); // … and { link, name } if somebody has asked in vain
  let number = 0;
  let beatAt = 0;
  let soon = null;
  let tickedAt = Date.now();

  /** Rises, even from one visit of the page to the next (as long as nobody puts the clock back in between). */
  const next = () => (number = Math.max(number + 1, Date.now()));
  const onThis = (link, name) => `${links.indexOf(link)} ${name}`;
  const send = (link, name, text, first) => {
    due.delete(onThis(link, name)); // (whoever has asked for it gets it now)
    link.send(topics[name], lock ? () => lock.seal(name, text) : text, name, first);
  };

  const pulse = (to, more) => {
    const has = Object.fromEntries([...latest].map(([name, { n }]) => [name, n]));
    const got = [...arrived.keys()].filter((id) => !hushed.has(id)).slice(-MOST_CONFIRMED);
    const n = next();
    const now = Date.now();
    // (Whoever wants to know how long the way is doesn't count the time that a tap has been lying here.)
    const lay = lock && got.map((id) => now - arrived.get(id));
    // (Its number is the time as well. But if the clock was put back, it takes a while until that is true again.)
    const text = JSON.stringify({ n, ...(n - now > 1000 && { at: now }), has, got, ...(lay && { lay }), ...more });
    to.forEach((link) => send(link, "beat", text));
  };
  const beat = () => {
    beatAt = Date.now();
    clearTimeout(soon);
    soon = null;
    for (const [id, at] of arrived) if (beatAt - at > REMEMBER) arrived.delete(id);
    pulse(links);
  };

  const confirmSoon = () => {
    const wait = beatAt + CONFIRM - Date.now();
    if (wait <= 0) beat();
    else soon ??= setTimeout(beat, wait);
  };
  const confirmLater = (id) => {
    const act = () => {
      hushed.delete(id);
      confirmSoon();
    };
    hushed.set(id, setTimeout(act, HUSH));
  };

  const isHeavy = (name) => latest.get(name)?.raw.length > HEAVY;
  const give = (link, name) => {
    const { n, raw, first } = latest.get(name);
    send(link, name, raw === "{}" ? `{"_n":${n}}` : `{"_n":${n},${raw.slice(1)}`, first);
  };
  const isFor = (link, name) => !isHeavy(name) || link === links.find((l) => l.up);
  const tell = (link, name) => isFor(link, name) && give(link, name);

  /** Somebody asks for a channel over this way. If that happens too often, they get their answer a bit later. */
  const answer = (link, name) => {
    const often = name === "beat" ? BEATS : isHeavy(name) ? HEAVY_AGAIN : AGAIN;
    const key = onThis(link, name);
    // (The next picture is another one: whoever asks for it hasn't asked for it before.)
    const limit = isHeavy(name) ? `${key} ${latest.get(name).n}` : key;
    if (!again.has(limit)) again.set(limit, allowance(...often));
    if (!again.get(limit)()) due.set(key, { link, name });
    else if (name === "beat") pulse([link]);
    else give(link, name);
  };

  const side = {
    /** What a broker says for us, and where, when we are suddenly gone. */
    lastWord: () => (lock ? { topic: topics.beat, payload: lock.will() } : { topic: topics.state, payload: "" }),

    up(link) {
      for (const name of latest.keys()) tell(link, name);
      pulse([link]);
    },

    /** How things stand on a channel from now on (null = nothing). `first` = everybody has to hear it in time. */
    say(name, content, { first = false } = {}) {
      const raw = JSON.stringify(content ?? {});
      if (latest.get(name)?.raw === raw) return;
      latest.set(name, { n: next(), raw, first });
      links.forEach((link) => tell(link, name));
      if (isHeavy(name)) beat(); // those on the other ways learn that there is something to ask for
    },

    hear(link, _topic, payload) {
      const letter = lock ? lock.open(payload) : { text: payload.toString() };
      if (!letter) return;
      const { text, from } = letter;
      const msg = parseMessage(text);
      if (!msg) return;
      if (msg.type === "hello" || msg.type === "again") {
        const wanted = text === HELLO ? latest.keys() : Array.isArray(msg.want) ? msg.want : [];
        for (const name of new Set(wanted))
          if (latest.has(name) && (msg.type === "again" || isFor(link, name))) answer(link, name);
        return answer(link, "beat");
      }
      if (lock && !from) return; // (they haven't said who they are)

      const { _id: id, ...message } = msg;
      const isNumbered = isTap(id);
      if (lock && !(isNumbered && id.startsWith(`${from.id}-`))) return;
      if ("deviceId" in message && !isDevice(message.deviceId)) return;
      if (isNumbered) {
        const now = Date.now();
        if (now - (arrived.get(id) ?? 0) < 1000) return; // the same one, over another way
        arrived.delete(id); // (the latest ones stand at the end)
        arrived.set(id, now);
        const isNew = !seen.has(id);
        if (lock && isNew && message.type === "buzz") confirmLater(id);
        else confirmSoon();
        if (!isNew) return; // it was sent again, because the confirmation got lost
        seen.add(id);
        if (seen.size > MOST_IDS) seen.delete(seen.values().next().value);
      }
      onMessage("up", message, from);
    },

    tick() {
      const now = Date.now();
      if (now - tickedAt > NAP) links.forEach((link) => link.wake(now - tickedAt));
      if (now < tickedAt) beatAt = 0; // (somebody has put the clock back)
      tickedAt = now;
      lock?.tick();
      if (now - beatAt >= BEAT) beat();
      for (const { link, name } of [...due.values()]) answer(link, name);
    },

    /** The room closes: tell everybody. */
    close() {
      clearTimeout(soon);
      hushed.forEach(clearTimeout);
      pulse(links, { bye: true });
      if (!lock) links.forEach((link) => link.send(topics.state, "", "state")); // (how older versions learn of it)
    },
  };
  lock?.watch((door) => side.say("door", door));
  return side;
}
