/* ====================================================================
   THE STAGE MOVES
   --------------------------------------------------------------------
   Somebody joins, or a camera is switched on: the others make room, and the
   stage gets another place, too. But it is a window of its own, and with
   every new size everything in it is laid out anew, so it can't grow little
   by little like the tiles.

   If only its height changes, it has its new place at once and glides there
   from where it was. If it gets wider or narrower, the lines of the question
   break anew: then it goes for a moment, and comes back when that is done.
   ==================================================================== */

import { useLayoutEffect, useRef } from "react";
import { useSteps } from "./useSteps.js";

/** How long (ms) everything in it takes to find its place, and how long it takes to go. */
const COMING = [180];
const GOING = [200];
/** As fast as the tiles (`qn-air-tile`). They add up: if its place changes once more on the way, that only bends it. */
const GLIDE = { duration: 650, easing: "cubic-bezier(0.21, 1, 0.4, 1)", composite: "add" };

/**
 * @param {import("../../../lib/stream/layouts.js").Box} wanted where it belongs
 * @returns {{it: import("react").RefObject, box: import("../../../lib/stream/layouts.js").Box, away: boolean}} `it` = for
 *   its element, `box` = where that is now, `away` = it is not to be seen for a moment
 */
export function useNewPlace(wanted) {
  const it = useRef(null);
  const { done, leaving } = useSteps(`${wanted.x} ${wanted.w}`, COMING, GOING);
  const here = useRef(wanted);
  if (!leaving) here.current = wanted;
  const { y, w, h } = here.current;

  const middle = y + h / 2; // (where its contents are)
  const last = useRef({ w, middle });
  useLayoutEffect(() => {
    const down = last.current.middle - middle;
    const same = last.current.w === w;
    last.current = { w, middle };
    if (same && down) it.current.animate([{ transform: `translateY(${down}px)` }, { transform: "none" }], GLIDE);
  }, [w, middle]);
  return { it, box: here.current, away: !done || leaving };
}
