/* ====================================================================
   NOTHING IS PRESSED THAT HAS ONLY JUST COME UNDER THE FINGER
   --------------------------------------------------------------------
   In the panel, things come and go by themselves: somebody knocks, a viewer
   climbs, two answers change places. Whoever is about to press then hits
   what wasn't there a moment ago, and that may put a stranger's name in the
   picture. So a button only counts once it has been in its place for a
   while. What counts is the layout: things take their time to glide there,
   but it is where they are going to be.
   ==================================================================== */

import { useCallback, useEffect, useRef } from "react";

/** So long (ms) a button has to have been where it is. By then, whatever has moved has as good as arrived. */
const STILL = 600;
/** So far (px) it may have moved, and it is still the one that somebody was about to press. */
const NEAR = 8;

/**
 * Where something is within `root` (or on the whole page), wherever that has been scrolled to, or where it is going to
 * be if it is moving.
 */
export function placeOf(element, root = null) {
  let [x, y] = [0, 0];
  for (let at = element; at && at !== root; at = at.offsetParent) [x, y] = [x + at.offsetLeft, y + at.offsetTop];
  return { x, y };
}

/**
 * @returns {[React.RefObject<HTMLElement>, (e: React.MouseEvent) => void]} The ref is for what holds all that can move
 *   (it needs a `position`), and the other one for the `onClickCapture` of the part in which a button has to keep still
 */
export function useStill() {
  const root = useRef(null);
  const places = useRef(new WeakMap()); // button → {x, y, since}
  const look = useCallback((all, now) => {
    for (const button of all.querySelectorAll("button")) {
      const before = places.current.get(button);
      const { x, y } = placeOf(button, all);
      if (!before || Math.hypot(x - before.x, y - before.y) > NEAR) places.current.set(button, { x, y, since: now });
    }
  }, []);
  useEffect(() => {
    const all = root.current;
    look(all, -Infinity); // (nobody can have been after something else yet)
    const again = () => look(all, performance.now());
    const watchers = [new MutationObserver(again), new ResizeObserver(again)];
    watchers[0].observe(all, { childList: true, subtree: true });
    watchers[1].observe(all);
    return () => watchers.forEach((one) => one.disconnect());
  }, [look]);
  const guard = useCallback(
    (e) => {
      const button = e.target.closest?.("button");
      if (!button || !e.detail) return; // (a key goes to what has the focus, wherever that is by now)
      const now = performance.now();
      look(root.current, now);
      if (now - places.current.get(button).since >= STILL) return;
      e.preventDefault();
      e.stopPropagation();
    },
    [look],
  );
  return [root, guard];
}
