import { useEffect, useState } from "react";
import { everySecond } from "../../lib/ticker.js";

/**
 * How long it takes until something begins.
 * @param {?number} until ms since 1970, by the host's clock
 * @param {?() => number} hostNow what that clock says
 * @returns {?number} seconds, never less than 0; null = nobody has said when
 */
export function useUntil(until, hostNow) {
  const left = () => (until == null ? null : Math.max(0, Math.round((until - (hostNow?.() ?? Date.now())) / 1000)));
  const [, look] = useState(0);
  useEffect(() => (until == null ? undefined : everySecond(() => look((n) => n + 1))), [until]);
  return left();
}
