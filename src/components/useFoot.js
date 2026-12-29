/* ====================================================================
   HOW MUCH OF A PAGE THE SCORES TAKE
   --------------------------------------------------------------------
   They lie over the lower edge of the host's page, where in some editions
   there is a lot going on. So the page knows how many pixels that are, and an
   edition may make room for them (farm.css does).
   ==================================================================== */

import { useLayoutEffect, useRef } from "react";

/**
 * Tells the page around a row how many pixels of its lower edge are taken by it and by the padding of its box, as
 * `--qn-foot`. Whatever else is in that box, like the line that comes and goes with every question, doesn't count.
 * @returns {object} The ref for the row.
 */
export function useFoot() {
  const rowRef = useRef(null);
  useLayoutEffect(() => {
    const row = rowRef.current;
    const page = row.closest(".qn-app-bg");
    if (!page) return undefined;
    const box = row.parentElement;
    const measure = () => {
      const { paddingTop, paddingBottom } = getComputedStyle(box);
      const foot = row.offsetHeight + parseFloat(paddingTop) + parseFloat(paddingBottom);
      page.style.setProperty("--qn-foot", `${Math.ceil(foot)}px`);
    };
    const watch = new ResizeObserver(measure);
    watch.observe(row);
    measure();
    return () => {
      watch.disconnect();
      page.style.removeProperty("--qn-foot");
    };
  }, []);
  return rowRef;
}
