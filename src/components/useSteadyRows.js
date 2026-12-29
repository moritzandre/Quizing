/* ====================================================================
   ROWS THAT ONLY CHANGE THEIR PLACES (the standings)
   --------------------------------------------------------------------
   The rows are put where they belong with `transform`, so that they slide
   when somebody climbs. But a browser starts an arrival (.qn-arrive) anew as
   soon as its element stands somewhere else in the document or is given
   another delay, and until its turn has come it can't be seen: whoever was
   overtaken used to be gone for up to half a second. So the rows stay in the
   document in the order in which they came in, each with the turn it had.
   ==================================================================== */

import { useState } from "react";

/**
 * @template T
 * @param {T[]} rows from top to bottom, as they are to be seen now
 * @param {(row: T) => string} idOf what stays the same about a row
 * @returns {Array<{one: T, at: number, turn: number}>} in the order in which they are to be drawn: `at` = its place from the
 *   top (0 = the first), `turn` = how many came in before it. The one at the top comes in last.
 */
export function useSteadyRows(rows, idOf) {
  const [turns] = useState(() => new Map());
  rows.forEach((one, at) => turns.has(idOf(one)) || turns.set(idOf(one), rows.length - 1 - at));
  return rows
    .map((one, at) => ({ one, at, turn: turns.get(idOf(one)) }))
    .sort((a, b) => b.turn - a.turn || (idOf(a.one) < idOf(b.one) ? -1 : 1));
}
