/* ====================================================================
   ONE ROOM, ONE TAB
   --------------------------------------------------------------------
   Two hosts in the same room contradict each other, and every phone drops
   out of its question. All it takes is a second tab, because the browser
   remembers the room and the game for all of them. So a tab that wants to
   bring back a room asks the others first. Framework-free.
   ==================================================================== */

const NAME = "quiznight-room";
/** So long (ms) the other tabs have to answer. */
const PATIENCE = 400;

/** The line between the tabs of this browser (null: it has none). */
const dial = () => (typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel(NAME));

/**
 * This tab has the room open, and says so whenever another one asks.
 * @param {string} code
 * @returns {() => void} It hasn't any more.
 */
export function holdRoom(code) {
  const line = dial();
  if (!line) return () => {};
  line.onmessage = ({ data }) => data?.ask === code && line.postMessage({ held: code });
  return () => line.close();
}

/**
 * Whether another tab has the room open.
 * @param {string} code
 * @returns {Promise<boolean>}
 */
export async function isRoomHeld(code) {
  const line = dial();
  if (!line) return false;
  const held = await new Promise((resolve) => {
    line.onmessage = ({ data }) => data?.held === code && resolve(true);
    setTimeout(() => resolve(false), PATIENCE);
    line.postMessage({ ask: code });
  });
  line.close();
  return held;
}
