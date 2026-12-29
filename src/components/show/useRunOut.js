/* ====================================================================
   HAS A CLOCK RUN OUT?
   --------------------------------------------------------------------
   The host only says how much time there is when something else happens,
   too. In between, this goes by the time of day.
   ==================================================================== */

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { emitCue } from "../../lib/cues.js";
import { ticking } from "../../lib/ticker.js";

/** A message takes a while, so being up to a second (ms) ahead of it is no reason to go back. */
const CLOSE = 1000;

/**
 * @param {?{left: number, run: boolean}} clock a new object whenever the host has said something; null = there is none
 * @returns {boolean} it is at 0
 */
export function useRunOut(clock) {
  const [over, setOver] = useState(clock?.left === 0);
  const end = useRef(null);
  // (before anybody sees it, or what goes by it would come for a moment and go again)
  useLayoutEffect(() => {
    const said = clock?.run ? performance.now() + clock.left * 1000 : null;
    if (said === null || end.current === null || Math.abs(said - end.current) > CLOSE) end.current = said;
    setOver(said === null ? clock?.left === 0 : performance.now() >= end.current);
  }, [clock]);
  const runs = !!clock?.run && !over;
  useLayoutEffect(() => {
    if (runs) return ticking(200, () => setOver(performance.now() >= end.current));
  }, [runs]);
  return over;
}

/**
 * Says so (cue `timeup`) when the table's time is up. In a living room, LiveClock.jsx does that; but viewers don't see the
 * table's clock at all, and a guest's is gone as soon as only the chats have time left.
 * @param {?{left: number, run: boolean}} clock see useRunOut
 */
export function useAlarm(clock) {
  const over = useRunOut(clock);
  const had = useRef(false); // there was time on it (whoever comes later has missed the end)
  useEffect(() => {
    if (!clock) had.current = false;
    else if (!over) had.current ||= clock.left > 0;
    else if (had.current) {
      had.current = false;
      emitCue("timeup");
    }
  }, [clock, over]);
}
