/* ====================================================================
   A SCREEN THAT STAYS ON
   --------------------------------------------------------------------
   For minutes nobody touches the laptop, the TV page or the phone on the
   table. Without this they would go dark in the middle of a question.
   ==================================================================== */

import { useEffect } from "react";

/** Keep this device's screen on for as long as `on` holds (where browsers allow it: only over https). */
export function useAwake(on) {
  useEffect(() => {
    if (!on || !navigator.wakeLock) return;
    let lock = null;
    let over = false;
    const letGo = () => lock?.release().catch(() => {});
    // The browser takes it back whenever the page is hidden, so it is asked for again with every return.
    const ask = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        lock = await navigator.wakeLock.request("screen");
        if (over) letGo();
      } catch {
        /* not now (a low battery, say) */
      }
    };
    ask();
    document.addEventListener("visibilitychange", ask);
    return () => {
      over = true;
      document.removeEventListener("visibilitychange", ask);
      letGo();
    };
  }, [on]);
}
