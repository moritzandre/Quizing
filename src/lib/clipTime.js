/* ====================================================================
   CLIP TIME — the same second of a clip on every page
   --------------------------------------------------------------------
   When people play from home, the host doesn't just say "play", but also
   when: `transport` then has a `t` (ms since 1970, by the host's clock) and
   a `pos`, the seconds of the clip that are over by then (they count from
   where its part begins). So every page knows at any moment where the clip
   has to be, however long the way was.

   A pilot sees to it that the player of a page is there. It starts it when
   it is time, joins in where the others are when that is over, and stops at
   the same place as they do. YouTube and Spotify need a while until they
   play: they are told earlier, by as much as they needed the last time, and
   when they say that they play, the pilot looks once where they really are.
   It corrects them once at the most, because every jump can be heard.

   And it notices when a player stays silent that should sound: because the
   browser wants a click first, or because something else has stopped it, a
   call or the key of a headset. Then it says so, and with the next click it
   puts the player where the others are by then.

   In a living room there is no `t`, and no pilot either. Framework-free.
   ==================================================================== */

import { after, ticking } from "./ticker.js";

/** So long (ms) after the host's press a clip begins: by then everybody has heard of it. */
export const LEAD = 600;
/** Longer than this (ms) nobody waits: then it is our idea of the host's clock that is wrong. */
const PATIENCE = 1000;
/** A part as short as this (s) is played whole, also if we are late by up to as much: whoever joins in there, or jumps,
    has missed what it is about. */
const SHORT = 4;
/** By then (ms) a player that has been told to play does so, if it may. */
const SILENCE = 1500;
/** So near to its end (s) a player that is silent has simply come to it. */
const NEARLY = 0.3;
/** Whoever joins in the middle is looked at again so long (ms) after they have begun. Only then it shows how long that took:
    a file says that it plays before anything moves. (Whoever begins with all the others is as late as they are.) */
const JOINED = 300;

/** Whether everybody is to be at the same place at the same time. */
export const isTimed = (transport) => Number.isFinite(transport?.t);

/**
 * What the host's buttons mean for one of several hints, clues or tiles: when another one plays, it stops.
 * @param {?{n: number, action: string, at: ?number}} transport
 * @param {number} n its place among them
 */
export const transportOf = (transport, n) =>
  !transport || transport.at == null || transport.at === n
    ? transport
    : { n: transport.n, action: "pause", at: transport.at };

/**
 * Where a clip has to be, in seconds of its part. (One that has been played to its end begins again.)
 * @param {{action: string, pos: number, t: number}} order
 * @param {number} now by the host's clock
 * @param {number} [long] how long that part is, once that is known
 */
export function placeAt({ action, pos, t }, now, long = Infinity) {
  if (action === "pause") return Math.min(pos, long);
  return Math.min(long, (pos >= long - 0.05 ? 0 : pos) + Math.max(0, now - t) / 1000);
}

/**
 * @param {object} player What there is to know about it, and what it can do. Places are seconds of the clip's part.
 * @param {() => number} player.hostNow What the host's clock says.
 * @param {() => number} player.long How long the part is; Infinity = nobody knows yet.
 * @param {() => number} player.at Where the player is.
 * @param {() => boolean} player.sounds It plays, or is about to.
 * @param {(place: number) => ?number} player.stand Be there, and silent. It says where it is, if it rather stays where it
 *   has stopped, a little beside that place.
 * @param {(place: number, jump: boolean) => ?number|false} player.run Play from there. (`jump` = it plays already, but in the
 *   wrong place: so it has to move, however near that is.) It says from where, if it can't choose that; false = it can't play
 *   yet, and will `look` as soon as it can.
 * @param {{first: number, again: number, jump: number}} [player.needs] How long (ms) this kind of player took the last
 *   time to begin, to go on, and to be somewhere else. It is kept up to date. Without it: next to nothing.
 * @param {number} [player.behind] By so much (s) this kind of player is late on every page. So that is where the others are.
 * @param {number} [player.slack] Nobody notices when it is off by so much (s).
 * @param {number} [player.settle] So long (ms) after it has begun it knows where it is.
 * @param {() => boolean} [player.untouched] Nobody has clicked on this page yet, so it may not be allowed to sound.
 * @param {() => void} [player.onRefused] It doesn't sound, and a click would help (see `touched`).
 */
export function createPilot(player) {
  const { hostNow, long, at, sounds, stand, run } = player;
  const { needs = null, behind = 0, slack = 0.1, settle = 0, untouched = () => false, onRefused } = player;
  let order = null; // what the host has said last
  let whole = null; // `t` of the start that a short part has been played for: it may be late
  let begun = false; // it has sounded before, and only has to go on
  let start = null; // what it was told last, until it is known how long that took: { how, from, when, late }
  let silent = null; // since when (by our own clock) it has been told to play, and doesn't sound yet
  let doubtful = false; // … on a page that nobody had clicked on by then
  let stopped = 0; // how often in a row it was found silent, although it had begun
  let stuck = false; // it has said that it needs a click
  let jumped = false;
  let ahead = 0; // by how much the host's clock was ahead of ours when it was placed
  /* What is still to come; each of them can be called off. */
  let toStart = null;
  let toCheck = null;
  let toWatch = null;

  const clock = () => hostNow() - Date.now();
  const need = (how) => needs?.[how] ?? 0;
  const isClose = (place) => Math.abs(at() + behind - place) <= slack;
  /** It plays a short part from its beginning, however late. (Not any more once the answer is out, and the part a song.) */
  const isWhole = () => whole === order.t && long() <= SHORT;
  const quiet = () => {
    toStart?.();
    toCheck?.();
    toStart = toCheck = null;
  };
  const needsClick = () => {
    if (stuck) return;
    stuck = true;
    onRefused?.();
  };

  const go = (how) => {
    toStart = null;
    const now = hostNow();
    const place = placeAt(order, isWhole() ? order.t : now + need(how), long());
    if (place >= long()) return stand(place);
    silent = performance.now();
    start = { how, from: place, when: silent, late: now - order.t > 100 };
    const from = run(place, how === "jump");
    doubtful = from !== false && untouched();
    if (from === false) {
      whole = null; // (it is placed anew as soon as it can, unless it is there by then)
    } else if (start) start.from = from ?? place;
  };

  /** Be where the others are. (`anew`: whatever it was told before has led to nothing.) */
  const place = (anew = false) => {
    const { action, t } = order;
    const from = placeAt(order, t, long());
    const now = hostNow();
    ahead = clock();
    // (it is there already, or on its way: then everything takes its course)
    const runs = action !== "pause" && sounds() && !anew;
    if (runs && (isWhole() || isClose(from + (now - t) / 1000))) return;
    quiet();
    start = silent = null;
    stuck = jumped = false;
    stopped = 0;
    if (action === "pause") return stand(from);
    const how = begun ? "again" : "first";
    whole = long() <= SHORT && now - t < SHORT * 1000 ? t : null;
    if (now >= t) return go(runs ? "jump" : how);
    // (one that has stopped a little farther than the others goes on a little later than they do)
    const beside = (stand(from) ?? from) - from;
    const wait = t - now - need(how) + beside * 1000;
    if (wait <= 0) return go(how);
    toStart = after(Math.min(wait, PATIENCE), () => go(how));
  };

  const watch = () => {
    // The longer we are here, the better we know what time it is at the host's: then it may turn out that we aren't where
    // the others are. (One that is just about to begin isn't told again for a little.)
    if (Math.abs(clock() - ahead) > (silent == null ? 50 : 100)) return place();
    if (whole === order.t && !isWhole() && sounds()) {
      whole = null; // (what was a short part is a whole song now, and there is no reason any more to be late)
      return place();
    }
    if (silent != null) {
      if (doubtful && !untouched()) return place(true); // (a click we haven't seen: it went into somebody else's frame)
      if (doubtful && performance.now() - silent >= SILENCE) needsClick();
      return;
    }
    // It has begun, and then something else has stopped it. (It doesn't go on by itself: somebody may be on the phone.)
    const isOver = Math.max(at(), placeAt(order, hostNow(), long())) > long() - NEARLY;
    stopped = order.action === "pause" || toStart || sounds() || isOver ? 0 : stopped + 1;
    if (stopped > 3) needsClick();
  };

  /** It has begun, and knows where it is: how long that took, and whether it is where it has to be. */
  const check = () => {
    if (!sounds()) return;
    if (needs && start) {
      const took = performance.now() - start.when - (at() - start.from) * 1000;
      needs[start.how] = Math.round(Math.max(0, Math.min(took, 2 * LEAD)));
    }
    start = null;
    if (jumped || isWhole() || isClose(placeAt(order, hostNow(), long()))) return;
    jumped = true;
    go("jump");
  };

  return {
    /** Do as the host says. @param {object} transport one that has a time (see `isTimed`) */
    obey(transport) {
      order = transport;
      jumped = false;
      toWatch ??= ticking(250, watch);
      place();
    },
    /** The player can play now, or knows now how long the clip is. */
    look() {
      if (order) place();
    },
    /**
     * The player has begun to sound.
     * @returns {boolean} false = not because of what the host has said last: it has been stopped again already
     */
    heard() {
      begun = true;
      if (toStart || order?.action === "pause") return false;
      silent = null;
      stuck = false;
      toCheck?.();
      const till = start?.late ? Math.max(settle, JOINED) : settle;
      const wait = order ? Math.max(0, order.t - hostNow()) + till : 0;
      if (wait) toCheck = after(wait, check);
      else if (order) check();
      return true;
    },
    /** The browser doesn't let the player sound. (Not every player finds that out.) */
    refused() {
      if (silent != null) needsClick();
    },
    /** Somebody clicks here, or presses a key: now it may sound. For some browsers only while that happens, so at once. */
    touched() {
      if (order && (stuck || (doubtful && silent != null))) place(true);
    },
    /** There is nobody to go by any more. (What plays goes on.) */
    rest() {
      quiet();
      toWatch?.();
      toWatch = order = null;
    },
  };
}
