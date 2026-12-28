/* ====================================================================
   STEP BY STEP, AND THE SAME WAY BACK
   ==================================================================== */

import { useEffect, useState } from "react";

/**
 * Something that is shown in steps, and hidden in the opposite order: first the hole for a camera, then its shutters.
 * What is to be shown instead has to wait until it is hidden.
 * @param {string|null} wanted what is to be shown; null = nothing
 * @param {number[]} up how long (ms) it takes until each of the steps is done
 * @param {number[]} down … and until it is undone. (Both have to be the same lists every time.)
 * @returns {{done: number, leaving: boolean}} how many steps are done; `leaving` = for something that isn't wanted any
 *   more, and they are being undone
 */
export function useSteps(wanted, up, down) {
  const [{ done, what }, set] = useState({ done: 0, what: null });
  const shown = done ? what : wanted; // (as long as nothing can be seen, it may still be anything)
  const on = shown !== null && shown === wanted;
  useEffect(() => {
    if (done === (on ? up.length : 0)) return;
    const id = setTimeout(set, on ? up[done] : down[done - 1], { done: done + (on ? 1 : -1), what: shown });
    return () => clearTimeout(id);
  }, [on, done, shown, up, down]);
  return { done, leaving: done > 0 && !on };
}
