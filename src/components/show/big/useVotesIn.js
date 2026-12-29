/* ====================================================================
   ARE THE VOTES IN? (for viewers)
   --------------------------------------------------------------------
   The chats' clock is a promise: as long as there is time on it, a vote
   counts, even if everybody at the table was done long before. So the stage
   only says that votes are being counted once that clock is at 0, at the
   same moment as the chat's line below it, which counts it down.

   The host only says how much time there is when something else happens,
   too. In between, this goes by the time of day.
   ==================================================================== */

import { useLayoutEffect, useRef, useState } from "react";
import { ticking } from "../../../lib/ticker.js";

/** A message takes a while, so being up to a second (ms) ahead of it is no reason to go back. */
const CLOSE = 1000;

/**
 * @param {?object} now what `live` says about the question that is on
 * @param {boolean} alive is the host there? Otherwise nobody is counting
 * @returns {boolean} there are votes, no other one can come any more, and the answer isn't out yet
 */
export function useVotesIn(now, alive) {
  const open = alive && !!now?.show?.chats.some((one) => one.voters && !one.gone) && !now.revealed && !now.review;
  const clock = (open && now.show?.clock) || null;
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
  return open && (clock ? over : !!now.closing);
}
