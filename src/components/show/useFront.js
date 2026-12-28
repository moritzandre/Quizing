/* ====================================================================
   IS THIS WINDOW IN FRONT?
   --------------------------------------------------------------------
   Whoever streams has ten of them, and the space bar goes to the one that
   was clicked last. Then this page has to say so.
   ==================================================================== */

import { useSyncExternalStore } from "react";

const inFrame = () => document.activeElement?.tagName === "IFRAME";
const inFront = () => !document.hidden && document.hasFocus() && !inFrame();

function subscribe(changed) {
  // A clip in a frame takes the keys as soon as somebody clicks on it, and then nothing happens on this page any more.
  // There is nothing to type in any of our frames, so we take them back.
  const lost = () => {
    if (inFrame()) {
      document.activeElement.blur();
      window.focus();
    }
    changed();
  };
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

const MOUSE = "(pointer: fine)";
const onPointer = (changed) => {
  const wish = window.matchMedia(MOUSE);
  wish.addEventListener("change", changed);
  return () => wish.removeEventListener("change", changed);
};

/** @returns {boolean} true = somebody sits at a computer here, with a mouse and most likely with keys */
export const useDesk = () =>
  useSyncExternalStore(
    onPointer,
    () => window.matchMedia(MOUSE).matches,
    () => true,
  );
