/* ====================================================================
   WHERE THE CLIPS ARE
   --------------------------------------------------------------------
   While somebody plays from home, all are to hear the same second of a clip
   at the same time (see ../clipTime.js). So with every press of a button the
   host has to say where the clip is, and when that counts. This keeps book
   of it: how far the round's own clip is, or the one of every hint, clue or
   tile, and where the part ends that is played.

   As long as nobody is at home it only keeps book, in case that somebody
   comes in while a clip runs, and nothing of it goes out: a living room
   hears a clip when the button is pressed.

   It goes by the clock and asks no player, except how long a song is that is
   played to its end. And a clip that has only just been opened, with a hint
   or clue, begins when everybody has it: until then nobody could load it.
   Framework-free.
   ==================================================================== */

import { LEAD, isTimed } from "../clipTime.js";
import { clipEnd, isClip } from "../model.js";
import { after } from "../ticker.js";

/** Longer than this (ms) nobody is waited for who doesn't have a clip yet. */
const PATIENCE = 3000;

/** How long a part is (s). Without a last second it goes on for as long as there is something. */
const lengthOf = (start, end) => (end > (start || 0) ? end - (start || 0) : Infinity);

/** @param {{now?: () => number}} [clock] ms since 1970 */
export function createClips({ now = Date.now } = {}) {
  let key = null; // the question that all of this is about
  let shared = false; // somebody plays from home …
  let everybody = false; // … and all of them have what is open
  let last = null; // the clip that was operated last: its place among the cards, or null = the round's own
  let clips = new Map(); // place → { pos, since, part, whole }: `pos` seconds heard at `since`, or for good if it's null
  let fresh = null; // one that waits for its players: { at, begin, here (the host's own has it), stop }

  const clip = (at) => {
    if (!clips.has(at)) clips.set(at, { pos: 0, since: null, part: Infinity, whole: Infinity });
    return clips.get(at);
  };
  const end = (c) => Math.min(c.part, c.whole);
  const heard = (c) => Math.min(end(c), c.pos + (c.since == null ? 0 : Math.max(0, now() - c.since) / 1000));
  const isOver = (c) => heard(c) >= end(c) - 0.05;
  const halt = (c) => Object.assign(c, { pos: heard(c), since: null });
  const said = (c) => ({ at: last, pos: Math.round(c.pos * 1000) / 1000, t: c.since ?? now() });
  const wait = (next) => {
    fresh?.stop();
    fresh = next;
  };

  return {
    /**
     * A button is pressed.
     * @param {"play"|"pause"|"restart"} action
     * @param {?number} at the hint, clue or tile it is for. null = the round's own clip, or whatever plays, if it is to stop
     * @returns {?{at: ?number, pos: number, t: number}} what goes into `transport` besides; null = nobody is at home
     */
    press(action, at = null) {
      wait(null);
      const which = action === "pause" ? (at ?? last) : at;
      if (which !== last) halt(clip(last)); // (when one begins, the other one stops)
      last = which;
      const c = clip(which);
      const lead = shared ? LEAD : 0;
      const from = now() + lead;
      if (action === "pause") halt(c);
      else if (action === "restart" || isOver(c)) Object.assign(c, { pos: 0, since: from });
      else if (c.since == null) c.since = from;
      // It runs, and goes on like that. But as long as we don't know where it ends, it may be over, and has to begin
      // again: said in other words, so that every player sees by itself which of the two it is.
      else if (end(c) === Infinity && now() > c.since) Object.assign(c, { pos: heard(c) + lead / 1000, since: from });
      return shared ? said(c) : null;
    },

    /**
     * A hint or clue with a clip has been opened. It begins as soon as everybody has it, unless a button is pressed before.
     * @param {number} at
     * @param {() => void} begin presses "restart"
     */
    opens(at, begin) {
      everybody = false; // (until we hear otherwise: this one is new)
      wait({ at, begin, here: false, stop: after(PATIENCE, begin) });
    },

    /** The host's own player can play that one now. @param {?number} [at] */
    there(at = null) {
      if (!fresh || fresh.at !== at) return;
      fresh.here = true;
      if (everybody) fresh.begin();
    },

    /**
     * The host's own player has begun to sound, or has been moved to another place.
     * @param {?number} at
     * @param {number} [whole] how long (s) the clip is if nothing stops it, from where its part begins
     * @param {number} [place] where it is
     */
    sounds(at, whole, place = 0) {
      const c = clip(at);
      if (whole > 0) c.whole = whole;
      // (without a common start it has begun when it could)
      if (!shared) Object.assign(c, { pos: place, since: c.since == null ? null : now() });
    },

    /**
     * How things are: to be said whenever something of it has changed.
     * @param {object} is
     * @param {string} is.key the question
     * @param {?object} is.q
     * @param {number} is.step how far the clip ladder is
     * @param {boolean} is.revealed
     * @param {object[]} is.cards the open hints or clues, or what comes with a tile (`openCards`)
     * @param {boolean} is.shared somebody plays from home
     * @param {boolean} is.everybody … and all of them have what the question shows
     * @param {{n: number, action: string, at: ?number}} is.transport what was said last
     * @returns {?object} what has to be said instead, although nobody has pressed anything
     */
    look({ transport, ...is }) {
      if (is.key !== key || is.revealed) wait(null);
      if (is.key !== key) {
        key = is.key;
        last = null;
        clips = new Map();
      }
      shared = is.shared;
      everybody = is.everybody;
      // What is over by now ended where its part did. If the part gets longer, it doesn't go on by itself.
      for (const c of clips.values()) if (isOver(c)) halt(c);
      const { q } = is;
      clip(null).part = lengthOf(q?.start, is.revealed ? q?.end : clipEnd(q, is.step));
      is.cards.forEach((card, i) => isClip(card) && (clip(i).part = lengthOf(card.start, card.end)));

      if (fresh?.here && everybody) fresh.begin();
      if (!shared || !transport.n) return null;
      const c = clip(last);
      const ended = c.since == null && transport.action !== "pause";
      if (isTimed(transport) && !ended) return null;
      // (a clip that was paused may have gone on by itself, forwards, when the answer came)
      const goesOn = transport.action === "pause" ? "play" : transport.action;
      return { ...transport, action: c.since == null ? "pause" : goesOn, ...said(c) };
    },
  };
}
