/* ====================================================================
   HOW THE STAGE IN A FRAME LEARNS WHAT TO SHOW
   --------------------------------------------------------------------
   The stage of a show is a page of its own inside of another page of ours
   (StageFrame.jsx puts it there, StagePage.jsx is in there), because its type
   sizes and decorations go by the size of the window. It has no connection and
   no keys. The page around keeps a feed for each of its frames, and the one
   inside finds its own by looking which frame it is in, so several of them on
   one page never get in each other's way.

   Both are the same app from the same address and may simply hand each other
   objects. Where that isn't so (it was opened by itself, or somebody else's
   page has put it into a frame), there is no feed, and the stage stays empty.
   Framework-free.
   ==================================================================== */

/** What the stage has to know about the room. There is more in it, which is none of its business. */
const SEEN = [
  ...["present", "live", "launching", "alive", "buzzer", "lockedBy", "out", "misses", "show", "signs"],
  "hostNow", // (a clip starts everywhere at the same moment by the host's clock)
  "mine", // (whose picture it is: on a guest's stream, another chat reads along)
];

/** That part of what usePresenterRoom or useSeat returns. */
export const seenOf = (room) => Object.fromEntries(SEEN.map((key) => [key, room?.[key]]));

/** The old one, as long as nothing in it is different. */
const kept = (old, next) => (Object.keys(next).every((key) => Object.is(old[key], next[key])) ? old : next);

/**
 * @typedef {object} Shown What one frame shows.
 * @property {ReturnType<typeof seenOf>} room
 * @property {"picture"|"seat"} view
 * @property {number} scale how much larger than its own pixels it is on the screen
 * @property {boolean} loud it makes the sound of the clips
 * @property {boolean} covered nobody is to see the question yet: it is laid out, but invisible (useOpening.js)
 * @property {boolean} dark
 * @property {"en"|"de"} lang
 * @property {string} edition
 */

/**
 * The feed of one frame.
 * @param {Shown} first
 * @param {{cue: (kind: string, detail?: any) => void, ready: (yes: boolean) => void, rain: (pieces: number) => void,
 *   there: (qKey: string, open: number) => void, heard: () => void, failed: (what: string) => void}} hear
 *   What the page around is told: what happens in the game (lib/cues.js), whether there is something to see in there,
 *   how much confetti is falling, and what useThere.js says about the question.
 */
export function createFeed(first, hear) {
  let now = first;
  const listeners = new Set();
  return {
    ...hear,
    /** @returns {Shown} the same object until something has changed */
    get: () => now,
    subscribe(changed) {
      listeners.add(changed);
      return () => listeners.delete(changed);
    },
    /** @param {Shown} next what is the same as before is no news */
    set(next) {
      const news = kept(now, { ...next, room: kept(now.room, next.room) });
      if (news === now) return;
      now = news;
      for (const changed of [...listeners]) {
        try {
          changed();
        } catch {
          listeners.delete(changed); // (its page is no longer there)
        }
      }
    },
    /** The page in the frame is going away, and another one may come. */
    leave() {
      listeners.clear();
      hear.ready(false);
      hear.rain(0);
    },
  };
}

/**
 * Whoever is in this frame gets this feed.
 * @param {HTMLIFrameElement} frame
 * @param {ReturnType<typeof createFeed>} feed
 */
export function feedFrame(frame, feed) {
  // (on the window and not in this file, which may be loaded anew while somebody works on it)
  window.qnStage ??= new WeakMap();
  window.qnStage.set(frame, feed);
}

/** @returns {?ReturnType<typeof createFeed>} the feed of the frame this page is in; null = it isn't one of ours */
export function ownFeed(win = window) {
  try {
    return win.parent.qnStage?.get(win.frameElement) ?? null;
  } catch {
    return null; // (a stranger's page doesn't let us look)
  }
}
