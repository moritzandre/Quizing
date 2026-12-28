/* ====================================================================
   STEP BY STEP, AND THE SAME WAY BACK
   ==================================================================== */

import { useEffect, useState } from "react";

/**
 * Something that is done in steps, and undone in the opposite order: first the hole for a camera, then its shutters.
 * @param {boolean} on where it is to go
 * @param {number[]} up how long (ms) it takes until each of the steps is done
 * @param {number[]} down … and until it is undone. (Both have to be the same lists every time.)
 * @returns {number} how many steps are done
 */
export function useSteps(on, up, down) {
  const [done, setDone] = useState(0);
  useEffect(() => {
    if (done === (on ? up.length : 0)) return;
    const id = setTimeout(setDone, on ? up[done] : down[done - 1], done + (on ? 1 : -1));
    return () => clearTimeout(id);
  }, [on, done, up, down]);
  return done;
}
