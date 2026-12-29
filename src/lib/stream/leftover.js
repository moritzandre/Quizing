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
 * What this very tab knows of a show: who has which points, what covers the picture, that it is open here, and what is
 * folded away in its panel (where the chats stand under their names).
 */
export function clearTab() {
  for (const key of ["viewers", "cover", "showHere", "panel"]) memory("sessionStorage", `quiznight.${key}`).write(null);
}

/**
 * Forget who was in the last show if that is too long ago.
 * @returns {boolean} It was, so its game has to go as well.
 */
export function clearLeftovers(now = Date.now()) {
  const room = memory("localStorage", "quiznight.show"); // (written by door.js, once a minute while it is open)
  const kept = room.read();
  if (!kept || isFresh(kept.at, now)) return false;
  if (kept.seats?.length || kept.refused?.length) room.write({ ...kept, seats: [], refused: [] });
  clearTab();
  return true;
}

/**
 * What the end of a show changes in the settings of the studio, for they are kept: how far a chat is behind stays only
 * for the host's own (the others belong to guests), next time everybody has to knock again, because the links are still
 * the same, and what the chat has answered was for this evening.
 * @param {{channel: string, delays: Record<string, number>}} settings see normalizeStudio
 * @returns {{delays: Record<string, number>, open: boolean, extra: object[]}}
 */
export const afterShow = ({ channel, delays }) => ({
  delays: Object.fromEntries(Object.entries(delays ?? {}).filter(([login]) => login === channel)),
  open: false,
  extra: [],
});

/** The same for a show that nobody has ended. */
export async function forgetGuests() {
  const studio = await loadJSON("studio", null);
  if (!studio) return;
  const next = { ...studio, ...afterShow(studio) };
  if (JSON.stringify(next) !== JSON.stringify(studio)) saveJSON("studio", next);
}
