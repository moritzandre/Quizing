/* ====================================================================
   THE CLOCK IN THE PICTURE
   --------------------------------------------------------------------
   It is a promise: whoever sees time on it can still vote. The host only
   says how much there is when something else happens, too, so in between
   this counts by itself, and by the time of day rather than by ticks: a
   source that OBS doesn't show has hardly any of those.
   ==================================================================== */

import { useLayoutEffect, useRef, useState } from "react";
import { ticking } from "../../../lib/ticker.js";

/** A message takes a while, so being up to a second ahead of it is no reason to jump. */
const CLOSE = 1000;

/**
 * @param {?{secs: number, left: number, run: boolean}} clock a new object whenever the host has said something
 * @returns {?number} whole seconds; null = there is no clock
 */
export function useSecondsLeft(clock) {
  const [left, setLeft] = useState(clock ? Math.ceil(clock.left) : null);
  const end = useRef(null);
  // (before anybody sees it: the last question's 0 would say that this one is over)
  useLayoutEffect(() => {
    if (!clock?.run) {
      end.current = null;
      setLeft(clock ? Math.ceil(clock.left) : null);
      return;
    }
    const said = performance.now() + clock.left * 1000;
    if (end.current === null || Math.abs(said - end.current) > CLOSE) end.current = said;
    const look = () => setLeft(Math.max(0, Math.ceil((end.current - performance.now()) / 1000)));
    look();
    return ticking(200, look);
  }, [clock]);
  return clock ? left : null;
}
