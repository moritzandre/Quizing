/* ====================================================================
   HOW LARGE SOMETHING IS
   --------------------------------------------------------------------
   Titles, names and clocks are as wide as they are: that depends on the
   quiz, the language and the edition. Whatever lies beside them asks here,
   instead of guessing. In the picture's own pixels, however large it is
   shown.
   ==================================================================== */

import { useCallback, useLayoutEffect, useRef, useState } from "react";

/**
 * @returns {[import("react").RefObject, {w: number, h: number}]} for the element, which has to be there all the time,
 *   and its size
 */
export function useSize() {
  const it = useRef(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const look = useCallback(() => {
    const { offsetWidth: w, offsetHeight: h } = it.current;
    setSize((last) => (last.w === w && last.h === h ? last : { w, h }));
  }, []);
  // Before anybody sees what has changed, …
  useLayoutEffect(look);
  // … and when it changes by itself: a typeface has arrived, a piece of the edition has been loaded.
  useLayoutEffect(() => {
    const watch = new ResizeObserver(look);
    watch.observe(it.current);
    return () => watch.disconnect();
  }, [look]);
  return [it, size];
}
