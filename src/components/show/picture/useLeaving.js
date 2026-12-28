/* ====================================================================
   WHAT GOES IS ALLOWED TO LEAVE
   --------------------------------------------------------------------
   Swap and Glide leave a ghost behind that is placed in the pixels of the
   window. The picture is scaled as a whole, so there things simply stay for
   a moment longer, marked as leaving, and their style sheet does the rest.
   ==================================================================== */

import { useEffect, useReducer, useRef } from "react";

/**
 * @template {{key: string}} T
 * @param {T[]} things what is there now
 * @param {number} ms how long one takes to leave
 * @returns {Array<T & {leaving: boolean}>} in the order they came; one that is leaving stays as it was
 */
export function useLeaving(things, ms) {
  const [, look] = useReducer((n) => n + 1, 0);
  const kept = useRef(new Map()).current;
  const here = new Set(things.map((one) => one.key));
  for (const [key, one] of kept) if (!here.has(key) && !one.leaving) kept.set(key, { ...one, leaving: true });
  for (const one of things) {
    if (kept.get(one.key)?.leaving) kept.delete(one.key); // (back again: as a new one)
    kept.set(one.key, { ...one, leaving: false });
  }
  const going = [...kept.values()].filter((one) => one.leaving);
  const signature = going.map((one) => one.key).join("\n");
  useEffect(() => {
    if (!signature) return;
    const id = setTimeout(() => {
      for (const key of signature.split("\n")) if (kept.get(key)?.leaving) kept.delete(key);
      look();
    }, ms);
    return () => clearTimeout(id);
  }, [kept, signature, ms]);
  return [...kept.values()];
}
