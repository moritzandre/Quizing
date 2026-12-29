/* ====================================================================
   CAN THIS SCREEN BE HEARD?
   --------------------------------------------------------------------
   The host presses a button on their own page, and listens for what comes
   out of another one: the TV in the room, or the picture in OBS.
   ==================================================================== */

import { useEffect, useRef } from "react";

/**
 * @param {{present: ?object, tvTest: string}} room what usePresenterRoom returns
 * @param {() => (void|(() => void))} ring is called once for every press (`testTv` of useHostRoom), but not for one from
 *   before this page was there. What it returns is called when something else comes
 */
export function useTvTest({ present, tvTest }, ring) {
  const tested = useRef(null); // the last one (null: we haven't heard from the host yet)
  useEffect(() => {
    if (!present) return;
    const old = tested.current === null || tested.current === tvTest;
    tested.current = tvTest;
    if (!old) return ring();
  }, [!present, tvTest]); // eslint-disable-line react-hooks/exhaustive-deps
}
