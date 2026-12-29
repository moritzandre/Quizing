/* ====================================================================
   HOW FAR A STREAM IS BEHIND
   --------------------------------------------------------------------
   Nobody knows their own delay, and everything depends on it. So the
   viewers measure it while they climb aboard: the picture shows a number
   that goes up by one every second, and they type the one they see. The
   number itself says when somebody saw it. It doesn't matter if a slow
   starter types after a minute, only how long the typing takes, and that is
   about the same for everybody.

   (To show one word and wait for it measures how long people need to notice
   that something is asked of them: 5 seconds too much, in a simulation.)

   Pure. Moments are ms on one and the same clock.
   ==================================================================== */

/** Two digits, so that nobody types an answer to something else by accident; after 90 seconds they start again. */
const FIRST = 10;
const MANY = 90;
/** How long it takes to read a number, type it and send it. */
const TYPING = 2400;
/** A stream that is further behind than this isn't live. */
const MOST = 60_000;
/** So many people make a delay. */
export const ENOUGH = 3;

/** The number on the picture at a moment. */
export const numberAt = (now) => FIRST + (Math.floor(now / 1000) % MANY);

/**
 * How far somebody is behind who has typed this number.
 * @param {number} number
 * @param {number} now when it arrived
 * @returns {number|null} seconds; null: that can't have been on their screen
 */
export function delayOf(number, now) {
  if (!Number.isInteger(number) || number < FIRST || number >= FIRST + MANY) return null;
  const lap = MANY * 1000;
  const ago = (((now - TYPING - (number - FIRST) * 1000) % lap) + lap) % lap;
  // (somebody who is quicker than we think isn't 90 seconds behind)
  const behind = ago >= lap - TYPING ? 0 : ago;
  return behind <= MOST ? behind / 1000 : null;
}

/** Collects what the viewers of one channel have typed. */
export function createMeter() {
  const seen = new Map(); // user → seconds
  return {
    /** @returns {boolean} true = this was one of our numbers */
    take(user, number, now) {
      const behind = delayOf(number, now);
      if (behind == null) return false;
      seen.set(user, behind);
      return true;
    },
    get many() {
      return seen.size;
    },
    /** What the first ones say, as long as there are too few to believe them: the smaller one. null = nobody has said anything. */
    get hint() {
      return seen.size ? Math.round(Math.min(...seen.values()) * 10) / 10 : null;
    },
    /** The middle of the channel, in seconds; null as long as there are too few. */
    get delay() {
      if (seen.size < ENOUGH) return null;
      const all = [...seen.values()].sort((a, b) => a - b);
      return Math.round(all[(all.length - 1) >> 1] * 10) / 10;
    },
  };
}
