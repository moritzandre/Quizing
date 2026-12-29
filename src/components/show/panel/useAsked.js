/* ====================================================================
   THE PANEL: which question it is about
   ==================================================================== */

import { useEffect, useRef } from "react";
import { follow } from "../../../lib/stream/panel.js";

/**
 * @param {?object} live see ShowPanel.jsx
 * @param {object} data `host.show`
 * @returns {ReturnType<typeof follow>}
 */
export function useAsked(live, data) {
  const before = useRef(null);
  const now = follow(live, data, before.current);
  useEffect(() => {
    before.current = now.asked;
  });
  return now;
}
