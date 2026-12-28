/* ====================================================================
   WHO COMES TO A SHOW
   --------------------------------------------------------------------
   The room of a show is closed: its links only let people knock. This is
   the host's list of them: who waits, who is in, who has gone for a moment.
   The browser remembers it, so that nobody has to knock again because
   somebody has loaded a page anew.

   What anybody may say is decided in gate.js, the locks are in seal.js.
   Framework-free.
   ==================================================================== */

import { toBytes, toText } from "../bytes.js";
import { numOrNull, str } from "../model.js";
import { SCREEN_LIFE } from "../screens.js";
import { isFresh } from "./leftover.js";
import { cleanName } from "./names.js";

/** More people than this don't wait at a door: somebody is playing tricks. */
const MOST_WAITING = 30;
/** Nor do more guests than this come in by themselves: the link has got around, and from now on the host decides. */
const MOST_BY_THEMSELVES = 20;
/** So long (ms) somebody who was turned away needn't knock again. */
const TURNED_AWAY = 60_000;
/** So often (ms) the browser is told that the room is still open. */
const STILL_OPEN = 60_000;

/** How long it takes somebody to be heard, as exactly (ms) as anybody needs it. (It is never the same twice.) */
const roughly = (ms) => (ms === null ? null : Math.round(ms / 50) * 50);

const KINDS = ["picture", "guest", "helper"];
const LOGIN = /^[a-z0-9_]{1,25}$/;
/** Under such an id somebody's camera can be found (at VDO.Ninja, which allows no hyphens in it). */
const CAMERA = /^[A-Za-z0-9_]{20}$/;
const like = (raw, pattern) => (pattern.test(str(raw)) ? raw : null);

/** What somebody says about themselves. */
const card = (raw) => ({
  name: cleanName(raw?.name) || "?",
  channel: like(raw?.channel, LOGIN),
  color: like(raw?.color, /^#[0-9a-f]{6}$/i),
  emoji: raw?.emoji === "chat" ? null : like(raw?.emoji, /^[a-z]{1,20}$/), // (nobody looks like a chat but a chat)
});

const camera = (random) => toText(random(15)).replaceAll("-", "_");

/**
 * The memory as it was written, or as somebody has changed it. A new seed means new links and an empty room; who had a
 * place in a show that nobody has ended is forgotten after half a day.
 */
function recall(raw, { now, random }) {
  const seed = like(raw?.seed, /^[A-Za-z0-9_-]{43}$/);
  if (raw?.v !== 1 || !seed)
    return { seed: toText(random(32)), counts: { picture: 0, guest: 0, helper: 0 }, seats: [] };
  const recent = isFresh(raw.at, now());
  return {
    seed,
    counts: Object.fromEntries(KINDS.map((kind) => [kind, Math.max(0, Math.floor(+raw.counts?.[kind]) || 0)])),
    seats: (recent && Array.isArray(raw.seats) ? raw.seats : [])
      .filter((seat) => str(seat?.id) && str(seat.key))
      .slice(0, 50)
      .map((seat) => ({
        id: seat.id,
        key: seat.key,
        stage: str(seat.stage) || null,
        row: str(seat.row) || seat.id,
        cam: like(seat.cam, CAMERA) ?? camera(random),
        role: seat.role === "helper" ? "helper" : "guest",
        ...card(seat),
      })),
  };
}

/**
 * @param {{memory: {read: () => any, write: (value: object) => void}, onChange: (now: object) => void}} host `memory`
 *   is the browser's, `onChange` gets what `get()` says now
 * @param {{createHostLock: Function, mayPass: Function, now?: () => number, random?: (n: number) => Uint8Array}} parts
 * @returns what is explained below; `lock` = what the room is opened with, `get()` = {links, guests, picture}, see
 *   `host.show` in payload.js. A guest's `row` is their place at the table, whichever device they come with, `cam` the
 *   id under which they may show their camera.
 */
export function createDoor(
  { memory, onChange },
  { createHostLock, mayPass, now = Date.now, random = (n) => crypto.getRandomValues(new Uint8Array(n)) },
) {
  const kept = recall(memory.read(), { now, random });
  const lock = createHostLock({ seed: toBytes(kept.seed), counts: kept.counts, seats: kept.seats });
  const gone = { sound: false, ready: false, lag: null, at: -Infinity };
  const people = new Map(kept.seats.map((seat) => [seat.id, { ...seat, ...gone, standing: "away" }]));
  const turnedAway = new Map(); // id -> when
  const pictures = new Map(); // the pages in OBS: id -> { onAir, at }
  let seen = null; // when one of them last spoke up
  let everybody = false; // whoever has the link comes in right away

  const waiting = () => [...people.values()].filter((one) => one.standing === "waiting");
  const isOpenTo = ({ role }) => {
    if (!everybody || role !== "guest") return false; // (never a helper: whoever has that link would see all answers)
    return (
      [...people.values()].filter((one) => one.role === "guest" && one.standing !== "waiting").length <
      MOST_BY_THEMSELVES
    );
  };
  const about = ({ id, row, cam, role, standing, name, channel, color, emoji, sound, ready, lag }) => {
    return { id, row, cam, role, standing, name, channel, color, emoji, sound, ready, lag, word: lock.word(id) };
  };
  const look = () => ({
    links: lock.links,
    guests: [...people.values()].map(about),
    picture: { there: pictures.size > 0, onAir: [...pictures.values()].some((one) => one.onAir), seen },
  });
  let snapshot = look();
  const changed = () => onChange((snapshot = look()));
  let written = 0; // when that was
  const remember = () =>
    memory.write({
      v: 1,
      at: (written = now()),
      seed: kept.seed,
      counts: kept.counts,
      seats: [...people.values()]
        .filter((one) => one.standing !== "waiting")
        .map(({ id, key, stage, row, cam, role, name, channel, color, emoji }) => {
          return { id, key, stage, row, cam, role, name, channel, color, emoji };
        }),
    });
  remember();

  const admit = (id, as = null) => {
    const one = people.get(id);
    if (one?.standing !== "waiting") return;
    // The same person with another device: they get their place at the table back, and the old device loses it.
    const before = as !== id && people.get(as);
    if (before) {
      one.row = before.row;
      one.cam = before.cam;
      people.delete(as);
      lock.dismiss(as);
    }
    one.standing = "in";
    remember(); // (first: whoever is told that they are in stays in, whatever happens to this page)
    lock.admit(id, { role: one.role, name: one.name, row: one.row });
    changed();
  };

  const dismiss = (id) => {
    if (!people.delete(id)) return;
    turnedAway.set(id, now());
    remember();
    lock.dismiss(id);
    changed();
  };

  const knock = ({ id, kind, key }, msg) => {
    if (now() - (turnedAway.get(id) ?? -Infinity) < TURNED_AWAY) return;
    const was = people.get(id);
    if (!was && waiting().length >= MOST_WAITING) return;
    const role = kind === "helper" ? "helper" : "guest";
    const cam = was?.cam ?? camera(random);
    const one = { id, key, stage: null, row: id, cam, ...gone, ...card(msg), role, standing: "waiting", at: now() };
    people.set(id, one);
    if (isOpenTo(one)) admit(id);
    else if (!was || Object.keys(one).some((k) => k !== "at" && was[k] !== one[k])) changed();
  };

  /** Somebody in the room says how they are doing. */
  const update = (one, news) => {
    one.at = news.standing === "away" ? -Infinity : now();
    if (Object.keys(news).every((k) => one[k] === news[k])) return;
    Object.assign(one, news);
    changed();
  };

  /** A page in OBS does. */
  const watch = (id, msg) => {
    const { there, onAir } = snapshot.picture;
    if (msg.gone) pictures.delete(id);
    else pictures.set(id, { onAir: !!msg.onAir, at: (seen = now()) });
    const { picture } = look();
    if (picture.there !== there || picture.onAir !== onAir) changed();
  };

  return {
    lock,
    get: () => snapshot,

    /**
     * A message of the room. What concerns the door stays here.
     * @param {object} message
     * @param {{id: string, kind: string}} from as the lock has recognised them
     * @returns {?object} what is meant for the game, with the `deviceId` of whoever has really sent it
     */
    hear(message, from) {
      const msg = from && mayPass(from, message);
      if (!msg) return null;
      if (from.kind === "picture") watch(from.id, msg);
      if (from.kind !== "guest" && from.kind !== "helper") return null;

      const one = people.get(from.id);
      const inside = !!one && one.standing !== "waiting";
      if (msg.type === "leave") {
        if (inside) dismiss(from.id);
        else if (people.delete(from.id)) changed();
        turnedAway.delete(from.id); // (they have gone of their own accord)
        return null;
      }
      if (!inside) {
        if (msg.type === "knock") knock(from, msg);
        return null;
      }
      const standing = msg.gone ? "away" : "in";
      if (msg.type === "seat" && standing === "in")
        update(one, { standing, sound: !!msg.sound, ready: !!msg.ready, lag: roughly(numOrNull(msg.lag)) });
      else update(one, { standing });
      if (msg.type === "stage" && one.stage !== msg.key) {
        one.stage = msg.key;
        remember();
        lock.stage(one.id, msg.key);
      }
      return ["seat", "stage", "knock", "join"].includes(msg.type)
        ? null
        : { ...msg, deviceId: one.id, name: one.name };
    },

    /** Let somebody in who waits. `as` = the id of somebody whose place they take, because they are the same person. */
    admit,
    /** Turn somebody away, or throw them out: from now on they are blind and mute. */
    dismiss,
    refuseAll: () => waiting().forEach((one) => dismiss(one.id)),

    /** From now on, whoever has the guests' link comes in right away (or, again, only knocks). */
    letEverybodyIn(yes) {
      everybody = yes;
      waiting().forEach((one) => isOpenTo(one) && admit(one.id));
    },

    /** A new link of this kind: the old one is worth nothing any more. Whoever is in stays in. */
    renew(kind) {
      if (!KINDS.includes(kind)) return;
      kept.counts[kind] += 1;
      remember();
      lock.renew(kind);
      changed();
    },

    /** Every few seconds: whoever hasn't said anything for a while has gone without a goodbye. */
    tick() {
      const late = now() - SCREEN_LIFE;
      let news = false;
      for (const [id, one] of people) {
        if (one.at >= late || one.standing === "away") continue;
        if (one.standing === "waiting") people.delete(id);
        else one.standing = "away";
        news = true;
      }
      for (const [id, { at }] of pictures) if (at < late) news = pictures.delete(id);
      if (news) changed();
      if (now() - written >= STILL_OPEN) remember();
    },

    /** The show is over: nobody has a place any more. The links stay the same, for the next time. */
    forget() {
      people.clear();
      remember();
    },
  };
}
