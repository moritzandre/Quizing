/* ====================================================================
   A CLOCK OF PAPER, AND LOADED DICE (for tests only)
   --------------------------------------------------------------------
   With chats, everything depends on what happens when. In a test somebody
   turns the clock by hand, so a whole evening is over in no time, and what
   is left to chance comes out the same every time.
   ==================================================================== */

/** @param {number} now what the clock says at first (ms) */
export function clockAt(now) {
  const timers = new Set();
  return {
    now: () => now,
    /** Tell me every so many ms, like `ticking` (lib/ticker.js). @returns {() => void} no more, thanks */
    every(ms, act) {
      const timer = { ms, act, next: now + ms };
      timers.add(timer);
      return () => timers.delete(timer);
    },
    /** So many seconds go by, a quarter of one at a time. */
    pass(secs) {
      for (const end = now + secs * 1000; now < end; ) {
        now += 250;
        for (const timer of timers)
          if (now >= timer.next) {
            timer.next += timer.ms;
            timer.act(timer.ms);
          }
      }
    },
    /** The computer was asleep, or somebody has set its clock. (The timers don't notice: they go on where they were.) */
    skip(secs) {
      now += secs * 1000;
      for (const timer of timers) timer.next += secs * 1000;
    },
  };
}

/** Like Math.random, but always the same for the same seed. */
export const dice = (seed) => () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};
