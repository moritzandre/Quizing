/* ====================================================================
   THE TIME OF DAY
   --------------------------------------------------------------------
   For the countdown on a card and the number that viewers type: both are
   about a real moment, so they are read off the clock and never counted.
   ==================================================================== */

import { useEffect, useState } from "react";
import { ticking } from "../../../lib/ticker.js";

const read = (clock) => Math.floor(clock() / 1000) * 1000;

/**
 * @param {() => number} [clock] whose time counts: the host's (`hostNow` of a room), because this computer's clock may be
 *   wrong by minutes. (Always the same function.)
 * @returns {number} ms since 1970, in whole seconds
 */
export function useNow(clock = Date.now) {
  const [now, setNow] = useState(() => read(clock));
  useEffect(() => ticking(200, () => setNow(read(clock))), [clock]);
  return now;
}
