/* ====================================================================
   A PRESS OF THE BUZZER
   --------------------------------------------------------------------
   When people play from home, a buzzer opens for all of them at the same
   moment (lib/stream/buzzer.js), and whoever hammers the key would always be
   the quickest. So a press before that moment costs something: their own
   buzzer stays dark for a second longer. For the guests (useOpening.js), and
   for a host who plays along (useOnAir.js).
   ==================================================================== */

import { useCallback, useEffect, useRef, useState } from "react";

/** So long (ms) the own buzzer stays dark after a press that came too early, … */
const TOO_EARLY = 1000;
/** … and after one that counts: by then it is known who was first. (A click follows its own touch within that time.) */
const SENT = 600;

/**
 * @param {boolean} closed the buzzer hasn't opened yet
 * @param {() => void} send somebody was quick
 * @returns {{dark: boolean, early: boolean, press: () => boolean}} `dark` = a press does nothing right now, `early` =
 *   because there has been one too early, `press` = here is one (true: it counts)
 */
export function usePress(closed, send) {
  const [last, setLast] = useState(null); // the last press, as long as it matters: {early}
  const now = useRef(null);
  now.current = { closed, last, send };
  useEffect(() => {
    if (!last) return;
    const over = setTimeout(() => setLast(null), last.early ? TOO_EARLY : SENT);
    return () => clearTimeout(over);
  }, [last]);

  const press = useCallback(() => {
    const it = now.current;
    if (it.last && !it.closed) return false;
    setLast((it.last = { early: it.closed }));
    if (it.closed) return false;
    it.send();
    return true;
  }, []);
  return { dark: closed || !!last, early: !!last?.early, press };
}
