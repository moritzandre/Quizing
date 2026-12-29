/* ====================================================================
   THE PANEL: does the answer lie under its shutter?
   --------------------------------------------------------------------
   Many show their whole desktop. So on the host's own screens it does,
   until it is out. Helpers decide for themselves. And as long as it does,
   nothing else on the page may say what is right, either.
   ==================================================================== */

import { useKept } from "./useKept.js";

/**
 * @param {string} where see ShowPanel.jsx
 * @param {{out: ?boolean}} asked see `askedOf`
 * @returns {{covered: boolean, wanted: boolean, want: (yes: boolean) => void}} `wanted` = covered whenever there is
 *   something to hide
 */
export function useCover(where, { out }) {
  const [wanted, want] = useKept("covered", where !== "helper");
  return { covered: wanted && !out, wanted, want };
}
