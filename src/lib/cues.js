/* ====================================================================
   CUES — "something just happened in the game", for the decorations
   --------------------------------------------------------------------
   A tiny framework-free pub/sub. playSound() announces every sound as a
   cue (even while muted), and views add the moments that make no sound
   (like "advance"), so scenery such as the Christmas lights can react to
   the game without the game knowing any scenery exists.
   ==================================================================== */

const listeners = new Set();

/**
 * Listen for cues.
 * @param {(kind:string, detail?:any) => void} fn
 * @returns {() => void} unsubscribe
 */
export function onCue(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Announce a game moment. A broken listener never disturbs the game. */
export function emitCue(kind, detail) {
  for (const fn of [...listeners]) {
    try {
      fn(kind, detail);
    } catch {
      /* decoration only */
    }
  }
}
