/* ====================================================================
   NO CLICK FOR WHAT HAS JUST APPEARED
   --------------------------------------------------------------------
   Where "Start round" was, there is "Reveal answer" a moment later. The
   second click of a double click, or one that was already on its way when
   somebody buzzed, is meant for the button that is gone.
   ==================================================================== */

import { useLayoutEffect, useRef } from "react";

const JUST_NOW = 400; // ms

/**
 * @param {string} scene What there is to click on. When it changes, clicks don't count for a moment.
 * @returns {(e: React.MouseEvent) => void} For the `onClickCapture` of the element around all of it.
 */
export function useClickGuard(scene) {
  const since = useRef(0);
  useLayoutEffect(() => {
    since.current = performance.now();
  }, [scene]);
  return (e) => {
    if (!e.detail || performance.now() - since.current > JUST_NOW) return; // (no detail: it came from the keyboard)
    e.preventDefault();
    e.stopPropagation();
  };
}
