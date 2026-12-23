/* ====================================================================
   CUES — "something just happened in the game", for the decorations
   --------------------------------------------------------------------
   A tiny framework-free pub/sub. playSound() announces every sound as a
   cue (even while muted), and views add the moments that make no sound
   (like "advance"), so scenery such as the Christmas lights can react to
   the game without the game knowing any scenery exists.

   Most cues are over in a moment. Two say where the quiz has got to, and
   stay true: `warp {n}` (it travels to round n, 0-based) and `here {n}`
   (it is there). A listener that comes later still gets to know.
   ==================================================================== */

const listeners = new Set();
let place = null; // the detail of the last `warp` or `here`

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
  if (place) tell(fn, "here", place);
  return () => listeners.delete(fn);
}

/** Announce a game moment. */
export function emitCue(kind, detail) {
  if (kind === "warp" || kind === "here") place = detail;
  for (const fn of [...listeners]) tell(fn, kind, detail);
}
