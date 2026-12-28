/* ====================================================================
   WHAT THIS BROWSER REMEMBERS OF A GUEST
   --------------------------------------------------------------------
   Their name and their looks, so that the next show takes one press; and
   how far they had got at the door, so that loading the page again costs
   nobody anything. What is in it: `readSeat` in seatSteps.js.
   ==================================================================== */

import { useCallback, useEffect, useRef, useState } from "react";
import { loadJSON, saveJSON } from "../../lib/storage.js";
import { readSeat } from "./seatSteps.js";

/** @returns {[?ReturnType<typeof readSeat>, (news: object) => void]} null = we haven't looked yet; and how to change it */
export function useSeatMemory() {
  const [kept, setKept] = useState(null);
  const latest = useRef(null);
  useEffect(() => {
    loadJSON("seat", null).then((raw) => setKept((latest.current ??= readSeat(raw))));
  }, []);
  const keep = useCallback((news) => {
    latest.current = { ...(latest.current ?? readSeat(null)), ...news };
    saveJSON("seat", latest.current);
    setKept(latest.current);
  }, []);
  return [kept, keep];
}
