/* ====================================================================
   CUES — "something just happened in the game", for the decorations
   --------------------------------------------------------------------
   A tiny framework-free pub/sub. playSound() announces every sound as a
   cue (even while muted), and views add the moments that make no sound
   (like "advance"), so scenery such as the Christmas lights can react to
   the game without the game knowing any scenery exists.

   Most cues are over in a moment. Some stay true, and a listener that
   comes later still gets to know them:
     warp {n}   the quiz travels to round n (0-based) …
     here {n}   … it is there. Before the first round, n is DEPARTURE:
                everybody waits for the start (lib/launch.js). From there,
                `launch` is the countdown and the flight to round 1. With
                `home: true` no quiz is running, n is 0 then. With
                `over: true` this one has been won (`win` is the moment
                itself), without it, it goes on, or goes on again.
     crew [..]  who travels along: [{id, color, emoji}]
   ==================================================================== */

const listeners = new Set();
const kept = {}; // what a later listener is told: kind → detail

/** Is that still true a moment later? */
export const lasts = (kind) => ["warp", "here", "launch", "crew"].includes(kind);

/** A broken listener never disturbs the game. */
function tell(fn, kind, detail) {
  try {
    fn(kind, detail);
  } catch {
    /* decoration only */
  }
}

/**
 * Listen for cues.
 * @param {(kind:string, detail?:any) => void} fn
 * @returns {() => void} unsubscribe
 */
export function onCue(fn) {
  listeners.add(fn);
  for (const [kind, detail] of Object.entries(kept)) tell(fn, kind, detail);
  return () => listeners.delete(fn);
}

/** Announce a game moment. */
export function emitCue(kind, detail) {
  if (kind === "warp" || kind === "here") kept.here = detail;
  if (kind === "crew") kept.crew = detail;
  for (const fn of [...listeners]) tell(fn, kind, detail);
}
