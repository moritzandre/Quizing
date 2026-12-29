/* ====================================================================
   ARE THE VOTES IN? (for viewers)
   --------------------------------------------------------------------
   The chats' clock is a promise: as long as there is time on it, a vote
   counts, even if everybody at the table was done long before. So the stage
   only says that votes are being counted once that clock is at 0, at the
   same moment as the chat's line below it, which counts it down.
   ==================================================================== */

import { useRunOut } from "../useRunOut.js";

/**
 * @param {?object} now what `live` says about the question that is on
 * @param {boolean} alive is the host there? Otherwise nobody is counting
 * @returns {boolean} there are votes, no other one can come any more, and the answer isn't out yet
 */
export function useVotesIn(now, alive) {
  const open = alive && !!now?.show?.chats.some((one) => one.voters && !one.gone) && !now.revealed && !now.review;
  const clock = (open && now.show?.clock) || null;
  const over = useRunOut(clock);
  return open && (clock ? over : !!now.closing);
}
