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

   Framework-free; the other half of the conversation is roomGuest.js.
   ==================================================================== */

/** A heartbeat at least this often (ms) … */
export const BEAT = 5000;
/** … and this soon after the last one if there is something to confirm. */
const CONFIRM = 250;
/** How long (ms) every heartbeat repeats a confirmation. */
const REMEMBER = 4000;
/** Longer messages (uploaded pictures) only go one way by themselves, and the others when asked for. */
const HEAVY = 100_000;
/** After this long (ms) without a tick the computer must have been asleep. */
const NAP = 5000;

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

/**
 * @param {object} room
 * @param {Record<string, string>} room.topics channel → topic
 * @param {ReturnType<import("./link.js").openLink>[]} room.links The ways out, the best one first.
 * @param {(channel: "up", message: object) => void} room.onMessage Every message once.
 */
export function hostSide({ topics, links, onMessage }) {
  const latest = new Map(); // channel -> { n, raw }: how things stand
  const seen = new Set(); // ids of the messages that were passed on
  const arrived = new Map(); // id -> when: those to confirm
  let number = 0;
  let beatAt = 0;
  let soon = null;
  let tickedAt = Date.now();

  /** Rises, even from one visit of the page to the next. */
  const next = () => (number = Math.max(number + 1, Date.now()));

  const pulse = (to, more) => {
    const has = Object.fromEntries([...latest].map(([name, { n }]) => [name, n]));
    const text = JSON.stringify({ n: next(), has, got: [...arrived.keys()], ...more });
    to.forEach((link) => link.send(topics.beat, text, "beat"));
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

  const isHeavy = (name) => latest.get(name).raw.length > HEAVY;
  const give = (link, name) => {
    const { n, raw } = latest.get(name);
    link.send(topics[name], raw === "{}" ? `{"_n":${n}}` : `{"_n":${n},${raw.slice(1)}`, name);
  };
  const tell = (link, name) => {
    if (!isHeavy(name) || link === links.find((l) => l.up)) give(link, name);
  };
  const tellAll = (link) => {
    for (const name of latest.keys()) tell(link, name);
    pulse([link]);
  };

  return {
    up: tellAll,

    /** How things stand on a channel from now on (null = nothing). */
    say(name, content) {
      const raw = JSON.stringify(content ?? {});
      if (latest.get(name)?.raw === raw) return;
      latest.set(name, { n: next(), raw });
      links.forEach((link) => tell(link, name));
      if (isHeavy(name)) beat(); // those on the other ways learn that there is something to ask for
    },

    hear(link, _topic, text) {
      if (text === HELLO) return tellAll(link);
      const msg = parseMessage(text);
      if (!msg) return;
      if (msg.type === "hello" || msg.type === "again") {
        const wanted = Array.isArray(msg.want) ? msg.want.filter((name) => latest.has(name)) : [];
        wanted.forEach((name) => (msg.type === "again" ? give : tell)(link, name));
        return pulse([link]);
      }
      const { _id: id, ...message } = msg;
      if (typeof id === "string" && id.length < 40) {
        const now = Date.now();
        if (now - (arrived.get(id) ?? 0) < 1000) return; // the same one, over another way
        arrived.set(id, now);
        confirmSoon();
        if (seen.has(id)) return; // it was sent again, because the confirmation got lost
        seen.add(id);
        if (seen.size > 2000) seen.delete(seen.values().next().value);
      }
      onMessage("up", message);
    },

    tick() {
      const now = Date.now();
      if (now - tickedAt > NAP) links.forEach((link) => link.hurry());
      tickedAt = now;
      if (now - beatAt >= BEAT) beat();
    },

    /** The room closes: tell everybody. */
    close() {
      clearTimeout(soon);
      pulse(links, { bye: true });
      links.forEach((link) => link.send(topics.state, "", "state")); // (how older versions learn of it)
    },
  };
}
