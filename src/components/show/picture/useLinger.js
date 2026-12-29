/* A yes that still counts for a while after it has been said last. */

import { useEffect, useState } from "react";

/**
 * @param {boolean} yes
 * @param {number} ms
 */
export function useLinger(yes, ms) {
  const [still, setStill] = useState(yes);
  if (yes && !still) setStill(true);
  useEffect(() => {
    if (yes) return;
    const id = setTimeout(() => setStill(false), ms);
    return () => clearTimeout(id);
  }, [yes, ms]);
  return yes || still;
}
