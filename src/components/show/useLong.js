/* Whether something has been the same for a while. */

import { useEffect, useState } from "react";

/**
 * @param {string|boolean} what
 * @param {number} ms
 */
export function useLong(what, ms) {
  const [old, setOld] = useState(null);
  useEffect(() => {
    const id = setTimeout(() => setOld(what), ms);
    return () => clearTimeout(id);
  }, [what, ms]);
  return old === what;
}
