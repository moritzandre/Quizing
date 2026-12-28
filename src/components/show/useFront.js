/* ====================================================================
   IS THIS WINDOW IN FRONT?
   --------------------------------------------------------------------
   Whoever streams has ten of them, and the space bar goes to the one that
   was clicked last. Then this page has to say so.
   ==================================================================== */

import { useCallback, useSyncExternalStore } from "react";

const inFrame = () => document.activeElement?.tagName === "IFRAME";
const inFront = () => !document.hidden && document.hasFocus() && !inFrame();

function subscribe(changed) {
  // A clip in a frame takes the keys as soon as somebody clicks on it, and then nothing happens on this page any more.
  // There is nothing to type in any of our frames, so we take them back; a moment later, because the click isn't over yet
  // and would give them to the frame once more.
  const takeBack = () => {
    if (inFrame()) {
      document.activeElement.blur();
      window.focus();
    }
    changed();
  };
  const lost = () => (inFrame() ? void setTimeout(takeBack) : changed());
  window.addEventListener("focus", changed);
  window.addEventListener("blur", lost);
  document.addEventListener("visibilitychange", changed);
  return () => {
    window.removeEventListener("focus", changed);
    window.removeEventListener("blur", lost);
    document.removeEventListener("visibilitychange", changed);
  };
}

/** @returns {boolean} true = whatever is typed now arrives here */
export const useFront = () => useSyncExternalStore(subscribe, inFront, () => true);

/**
 * @param {string} query as in a stylesheet
 * @returns {boolean} whether it is true of this window, now and after every change
 */
export function useMedia(query) {
  const subscribe = useCallback(
    (changed) => {
      const answer = window.matchMedia(query);
      answer.addEventListener("change", changed);
      return () => answer.removeEventListener("change", changed);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => true,
  );
}

/** @returns {boolean} true = somebody sits at a computer here, with a mouse and most likely with keys */
export const useDesk = () => useMedia("(pointer: fine)");
