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
import { MOST_PLAYERS } from "./payload.js";

/** More people than this don't wait at a door: somebody is playing tricks. */
const MOST_WAITING = 30;
/** Nor do more guests than this come in by themselves, for the table has no more chairs: then the host decides. */
const MOST_BY_THEMSELVES = MOST_PLAYERS - 1;
/** So long (ms) somebody who was turned away needn't knock again. */
const TURNED_AWAY = 60_000;
/** So many of them are remembered. */
const MOST_TURNED_AWAY = 100;
/** So often (ms) the browser is told that the room is still open. */
const STILL_OPEN = 60_000;

/** How long it takes somebody to be heard, as exactly (ms) as anybody needs it. (It is never the same twice.) */
const roughly = (ms) => (ms === null ? null : Math.round(ms / 50) * 50);

const KINDS = ["picture", "guest", "helper"];
const LOGIN = /^[a-z0-9_]{1,25}$/;
/** Under such an id somebody's camera can be found (at VDO.Ninja, which allows no hyphens in it). */
const CAMERA = /^[A-Za-z0-9_]{20}$/;
const like = (raw, pattern) => (pattern.test(str(raw)) ? raw : null);
const NO_NAME = "?";

/** What somebody says about themselves. */
const card = (raw) => ({
  name: cleanName(raw?.name) || NO_NAME,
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
    return {
      seed: toText(random(32)),
      counts: { picture: 0, guest: 0, helper: 0 },
      seen: null,
      seats: [],
      refused: [],
    };
  const recent = isFresh(raw.at, now());
  const list = (what) => (recent && Array.isArray(what) ? what : []);
  return {
    seed,
    counts: Object.fromEntries(KINDS.map((kind) => [kind, Math.max(0, Math.floor(+raw.counts?.[kind]) || 0)])),
    seen: numOrNull(raw.seen),
    refused: list(raw.refused).filter(str).slice(-MOST_TURNED_AWAY),
    seats: list(raw.seats)
      .filter((seat) => str(seat?.id) && str(seat.key))
      .slice(0, 50)
      .map((seat) => ({
        id: seat.id,
        key: seat.key,
        stage: like(seat.stage, /^[\w-]{22}$/),
        row: str(seat.row) || seat.id,
        cam: like(seat.cam, CAMERA) ?? camera(random),
        gap: seat.gap === true,
        role: seat.role === "helper" ? "helper" : "guest",
        invited: seat.invited === true,
        left: seat.left === true,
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
 *   id under which they may show their camera, `camOn` = their page says that they do, `gap` = the picture on their own
 *   stream leaves room for it, `invited` = the host has let them in in person, `left` = they have said goodbye (their
 *   place is kept: they may come back, with another device as well). `picture.upright` = there are only upright ones
 */
export function createDoor(
  { memory, onChange },
  { createHostLock, mayPass, now = Date.now, random = (n) => crypto.getRandomValues(new Uint8Array(n)) },
) {
  const kept = recall(memory.read(), { now, random });
  const lock = createHostLock({
    seed: toBytes(kept.seed),
    counts: kept.counts,
    seats: kept.seats.filter((seat) => !seat.left),
  });
  const gone = { sound: false, ready: "", lag: null, camOn: false, at: -Infinity };
  const people = new Map(kept.seats.map((seat) => [seat.id, { ...seat, ...gone, standing: "away" }]));
  const turnedAway = new Map(kept.refused.map((id) => [id, now()])); // id -> when
  // The pages with the picture: id -> { inside, onAir, upright, sound, lacks, at }. `inside` = in OBS, `sound` = it makes
  // the sounds, `lacks` = why it can't change scenes
  const pictures = new Map();
  let seen = kept.seen; // when one of those in OBS last spoke up, maybe in another show: its link is still the same
  let everybody = false; // whoever has the link comes in right away …
  let refuses = () => true; // … unless the host should have a look at the name first

  const waiting = () => [...people.values()].filter((one) => one.standing === "waiting");
  /** Somebody doesn't wait any more. (Whoever has had a place before keeps it.) */
  const giveUp = (one) =>
    one.had ? Object.assign(one, { standing: "away", left: true, had: false }) : people.delete(one.id);
  const isInside = (one) => !!one && one.standing !== "waiting" && !one.left;
  const isOpenTo = ({ id, role, name }) => {
    if (!everybody || role !== "guest") return false; // (never a helper: whoever has that link would see all answers)
    if (turnedAway.has(id) || name === NO_NAME || refuses(name)) return false;
    return [...people.values()].filter((one) => one.role === "guest" && isInside(one)).length < MOST_BY_THEMSELVES;
  };
  const about = (one) => {
    const { id, row, cam, gap, role, standing, name, channel, color, emoji, sound, ready, lag, invited, left } = one;
    const face = { name, channel, color, emoji };
    const camOn = one.camOn && standing === "in"; // (nobody speaks for it any more once their page is silent)
    const camera = { cam, camOn, gap };
    return { id, row, ...camera, role, standing, ...face, sound, ready, lag, invited, left, word: lock.word(id) };
  };
  const look = () => {
    const open = [...pictures.values()];
    const sources = open.filter((one) => one.inside);
    // (It is enough if one of them can. If not, the latest knows best: one before it may be gone without a goodbye.)
    const lacks = sources.every((one) => one.lacks) ? (sources.at(-1)?.lacks ?? null) : null;
    const shapes = sources.length ? sources : open;
    return {
      links: lock.links,
      guests: [...people.values()].map(about),
      picture: {
        there: open.length > 0,
        onAir: open.some((one) => one.onAir),
        inObs: sources.length,
        loud: sources.filter((one) => one.sound).length,
        upright: shapes.length > 0 && shapes.every((one) => one.upright),
        lacks,
        seen,
      },
    };
  };
  let snapshot = look();
  const changed = () => onChange((snapshot = look()));
  let written = 0; // when that was
  const remember = (over = false) =>
    memory.write({
      v: 1,
      at: (written = now()),
      ...(over && { over }), // (so whoever looks at it doesn't take the show for one that is still on: see forget.js)
      seed: kept.seed,
      counts: kept.counts,
      seen,
      // (who has a place and knocks again is remembered as they were before)
      seats: [...people.values()]
        .filter((one) => one.standing !== "waiting" || one.had)
        .map(({ id, key, stage, row, cam, gap, role, invited, left, had, name, channel, color, emoji }) => {
          return { id, key, stage, row, cam, gap, role, invited, left: left || !!had, name, channel, color, emoji };
        }),
      refused: [...turnedAway.keys()].slice(-MOST_TURNED_AWAY),
    });
  remember();

  /**
   * Whoever is in gets to know under which ids the cameras of all the others are. When somebody goes, they could still
   * look at them, or send something else in their place. So whenever the lock gets another key (seal.js), the cameras
   * get other ids, and every guest's page has to say anew that theirs is on.
   */
  const moveCameras = () => people.forEach((one) => Object.assign(one, { cam: camera(random), camOn: false }));

  const letIn = (one, byHost) => {
    Object.assign(one, { standing: "in", had: false, invited: one.invited || byHost });
    remember(); // (first: whoever is told that they are in stays in, whatever happens to this page)
    lock.admit(one.id, { role: one.role, name: one.name, row: one.row });
    changed();
  };
  const admit = (id, as = null) => {
    const one = people.get(id);
    if (!one || one.left) return;
    // The same person with another device: they get their place at the table back, and the old device loses it. (Nobody
    // gets the place of a helper that way, or of somebody who hasn't got one. The camera isn't part of it: what somebody
    // has said yes to on the old device doesn't count on the new one, nor the other way round.)
    const other = as === id ? null : people.get(as);
    const before = other?.role === one.role && other.standing !== "waiting" ? other : null;
    if (isInside(one) && !before && one.invited) return;
    if (before) {
      one.row = before.row;
      people.delete(as);
      if (isInside(before)) moveCameras();
      lock.dismiss(as);
    }
    turnedAway.delete(id);
    letIn(one, true);
  };

  const dismiss = (id) => {
    const wasInside = isInside(people.get(id));
    if (!people.delete(id)) return;
    if (wasInside) moveCameras();
    turnedAway.delete(id); // (so that it comes last in the list)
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
    // (their old place may be somebody else's by now: their own, with another device)
    const isTaken = [...people.values()].some((one) => one.row === id);
    const { row = isTaken ? toText(random(15)) : id, cam = camera(random), gap = false } = was ?? {};
    const says = card(msg);
    // (what the host has said yes to is this name with this channel, and no other)
    const invited = !!was?.invited && was.name === says.name && was.channel === says.channel;
    const place = { row, cam, gap, invited, left: false, had: !!(was?.left || was?.had) };
    const one = { id, key, stage: null, ...place, ...gone, ...says, role, standing: "waiting", at: now() };
    people.set(id, one);
    if (isOpenTo(one)) letIn(one, false);
    else if (!was || Object.keys(one).some((k) => k !== "at" && was[k] !== one[k])) changed();
  };

  /** Somebody goes home. What they had at the table is kept for them. */
  const leave = (one) => {
    const wasInside = isInside(one);
    if (wasInside || one.had) Object.assign(one, { ...gone, standing: "away", left: true, had: false, stage: null });
    else people.delete(one.id);
    if (wasInside) moveCameras();
    remember();
    if (wasInside) lock.dismiss(one.id, { goodbye: true });
    changed();
  };

  /** Somebody in the room says how they are doing. */
  const update = (one, news) => {
    one.at = news.standing === "away" ? -Infinity : now();
    if (Object.keys(news).every((k) => one[k] === news[k])) return;
    Object.assign(one, news);
    changed();
  };

  /** A page with the picture does. (It is meant for OBS, but any other browser can open it as well.) */
  const watch = (id, msg) => {
    const was = snapshot.picture;
    if (msg.gone) pictures.delete(id);
    else {
      const isFirst = msg.inside && !seen;
      if (msg.inside) seen = now();
      if (isFirst) remember();
      const { inside, onAir, upright, sound } = msg;
      const is = { inside: !!inside, onAir: !!onAir, upright: !!upright, sound: !!sound };
      pictures.set(id, { ...is, lacks: msg.lacks ?? null, at: now() });
    }
    const { seen: _, ...is } = look().picture; // (that is no news)
    if (Object.keys(is).some((what) => is[what] !== was[what])) changed();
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
      if (msg.type === "leave") {
        if (one && !one.left) leave(one);
        return null;
      }
      if (!isInside(one)) {
        if (msg.type === "knock") knock(from, msg);
        return null;
      }
      const standing = msg.gone ? "away" : "in";
      if (msg.type === "seat" && standing === "in") {
        const { gap } = one;
        const lag = roughly(numOrNull(msg.lag));
        const theirs = { gap: msg.gap ?? gap, camOn: !!msg.camOn };
        update(one, { standing, sound: !!msg.sound, ready: str(msg.ready), lag, ...theirs });
        if (one.gap !== gap) remember();
      } else update(one, { standing, camOn: one.camOn && !msg.gone }); // (after a goodbye it is another page that comes)
      if (msg.type === "stage" && one.stage !== msg.key) {
        one.stage = msg.key;
        remember();
        lock.stage(one.id, msg.key);
      }
      return ["seat", "stage", "knock", "join"].includes(msg.type)
        ? null
        : { ...msg, deviceId: one.id, name: one.name };
    },

    /**
     * The host lets somebody in, or says of somebody who has come in by themselves that they are welcome. `as` = the id
     * of somebody whose place they take, because they are the same person.
     */
    admit,
    /** Turn somebody away, or throw them out: from now on they are blind and mute. */
    dismiss,
    refuseAll: () => waiting().forEach((one) => dismiss(one.id)),

    /**
     * From now on, whoever has the guests' link comes in right away (or, again, only knocks). Not those that the host has
     * turned away before, and not under a name that the filter (names.js) `refuse`s: they wait until the host has looked.
     */
    letEverybodyIn(yes, refuse = () => true) {
      everybody = yes;
      refuses = refuse;
      waiting().forEach((one) => isOpenTo(one) && letIn(one, false));
    },

    /**
     * A new link of this kind: the old one is worth nothing any more. Whoever is in stays in, and whoever still waits with
     * the old one is off the list. (Or they would come in as soon as the door is open to everybody with the new one.)
     */
    renew(kind) {
      if (!KINDS.includes(kind)) return;
      kept.counts[kind] += 1;
      waiting()
        .filter(({ role }) => role === kind)
        .forEach(giveUp);
      if (kind === "picture") {
        pictures.clear();
        seen = null; // (with this link it hasn't been anywhere yet)
        moveCameras();
      }
      remember();
      lock.renew(kind);
      changed();
    },

    /** Every few seconds: whoever hasn't said anything for a while has gone without a goodbye. */
    tick() {
      const late = now() - SCREEN_LIFE;
      let news = false;
      for (const one of [...people.values()]) {
        if (one.at >= late || one.standing === "away") continue;
        if (one.standing === "waiting") giveUp(one);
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
      turnedAway.clear();
      remember(true);
    },
  };
}
