/* ====================================================================
   DAY OR NIGHT
   --------------------------------------------------------------------
   The theme of the page is a class on <html>, and whoever changes it (a
   button somewhere, the host of a show) tells nobody. This is for those who
   have to know.
   ==================================================================== */

import { useSyncExternalStore } from "react";

const isNight = () => document.documentElement.classList.contains("dark");
const watch = (changed) => {
  const eye = new MutationObserver(changed);
  eye.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  return () => eye.disconnect();
};

/** @returns {boolean} does the page wear its dark theme right now? */
export const useNight = () => useSyncExternalStore(watch, isNight);
