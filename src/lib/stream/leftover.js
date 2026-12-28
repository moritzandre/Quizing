/* ====================================================================
   WHAT IS LEFT OF A SHOW THAT NOBODY HAS ENDED
   --------------------------------------------------------------------
   A browser remembers who sat at the table and which viewers have points,
   so that loading the page again costs nobody anything. The day after, that
   is nobody's business any more. So half a day after the last sign of life
   it goes: here, as soon as the app is opened again, and in useShow.js while
   a page has been left open. The keys of the room stay, because its links
   are to work next time as well.

   App.jsx loads this for everybody, so it stays small. Framework-free.
   ==================================================================== */

import { memory } from "../memory.js";
import { loadJSON, saveJSON } from "../storage.js";

/** So long (ms) a show is remembered that nobody has ended. */
export const KEPT = 12 * 60 * 60_000;

/**
 * Whether something that was written down `at` (ms) may still be remembered. (If the clock was put right in the
 * meantime, that may lie ahead of us: no reason to throw everybody out in the middle of a show.)
 */
export const isFresh = (at, now = Date.now()) => Math.abs(now - at) < KEPT;

/**
 * Forget who was in the last show if that is too long ago.
 * @returns {boolean} It was, so its game has to go as well.
 */
export function clearLeftovers(now = Date.now()) {
  const room = memory("localStorage", "quiznight.show"); // (written by door.js, once a minute while it is open)
  const kept = room.read();
  if (!kept || isFresh(kept.at, now)) return false;
  if (kept.seats?.length || kept.refused?.length) room.write({ ...kept, seats: [], refused: [] });
  for (const key of ["viewers", "cover", "showHere"]) memory("sessionStorage", `quiznight.${key}`).write(null);
  return true;
}

/**
 * What the studio may still know after a show of how far the chats were behind: only the host's own is the same next
 * time, all others were those of guests.
 * @param {{channel: string, delays: Record<string, number>}} settings see normalizeStudio
 * @returns {Record<string, number>}
 */
export const ownDelays = ({ channel, delays }) =>
  Object.fromEntries(Object.entries(delays).filter(([login]) => login === channel));

/** The same for a show that nobody has ended. */
export async function forgetGuests() {
  const studio = await loadJSON("studio", null);
  if (!studio?.delays || typeof studio.delays !== "object") return;
  const delays = ownDelays(studio);
  if (Object.keys(delays).length < Object.keys(studio.delays).length) saveJSON("studio", { ...studio, delays });
}
