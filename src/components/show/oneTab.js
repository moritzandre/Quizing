/* ====================================================================
   ONE SEAT, ONE TAB
   --------------------------------------------------------------------
   Every click on an invitation opens another tab. Two of them would both
   play the song, and whoever turns one down still hears the other. So the
   one that was opened last has the seat, and those before it give it up.
   (With hosts it is the other way round, see lib/roomTab.js.)
   Framework-free.
   ==================================================================== */

/**
 * This tab has the seat from now on, and all others hear of it.
 * @param {string} id what this browser goes by in the show
 * @param {() => void} onTaken Another tab has it now.
 * @returns {() => void} This one doesn't need it any more.
 */
export function takeSeat(id, onTaken) {
  if (typeof BroadcastChannel === "undefined") return () => {};
  const line = new BroadcastChannel("quiznight-seat");
  line.onmessage = ({ data }) => data?.taken === id && onTaken();
  line.postMessage({ taken: id });
  return () => line.close();
}
