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
 * @param {?{secs: number, left: number, run: boolean, t?: number}} clock a new object whenever the host has said something.
 *   `t` = when that was: a picture that was loaded anew hears what was said before
 * @param {() => number} hostNow what time it is at the host's
 * @returns {?number} whole seconds; null = there is no clock
 */
export function useSecondsLeft(clock, hostNow) {
  const [left, setLeft] = useState(clock ? Math.ceil(clock.left) : null);
  const end = useRef(null);
  // (before anybody sees it: the last question's 0 would say that this one is over)
  useLayoutEffect(() => {
    if (!clock?.run) {
      end.current = null;
      setLeft(clock ? Math.ceil(clock.left) : null);
      return;
    }
    const heard = performance.now();
    const look = () => {
      const now = performance.now();
      // (what time it is there may only turn out a moment later)
      const said = (clock.t == null ? heard : now - Math.max(0, hostNow() - clock.t)) + clock.left * 1000;
      if (end.current === null || Math.abs(said - end.current) > CLOSE) end.current = said;
      setLeft(Math.max(0, Math.ceil((end.current - now) / 1000)));
    };
    look();
    return ticking(200, look);
  }, [clock, hostNow]);
  return clock ? left : null;
}
