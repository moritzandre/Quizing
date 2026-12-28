/* ====================================================================
   THE CROWN GOES FROM ONE TO THE NEXT
   --------------------------------------------------------------------
   Whoever is ahead wears it. When somebody else takes the lead, it flies
   over to them, once the points have landed.
   ==================================================================== */

import { pixelUri } from "../../pixelArt.js";
import { useLeaving } from "./useLeaving.js";

const ROWS = ["y   Y   y", "YY YYY YY", "YYYYWYYYY", "YYYYYYYYY", "YRYYBYYRY", "yyyyyyyyy"];
const CROWN = pixelUri(ROWS, { Y: "#fbbf24", y: "#d97706", W: "#fff7cd", R: "#dc2626", B: "#2563eb" });
const WIDE = ROWS[0].length;
const HIGH = ROWS.length;

/**
 * @param {object} props
 * @param {Array<{x: number, y: number, size: number}>} props.at the heads that wear one (`crownAt` in tiles.js)
 * @param {boolean} props.out
 */
export default function Crowns({ at, out }) {
  const crowns = useLeaving(
    at.map((head, i) => ({ key: `${i}`, ...head })),
    300,
  );
  return crowns.map(({ key, x, y, size, leaving }) => (
    <span
      key={key}
      className={`qn-air-crown pointer-events-none absolute left-0 top-0 z-3 ${out ? "opacity-0" : ""}`}
      // (its lowest row goes around the head)
      style={{ translate: `${x - (WIDE * size) / 2}px ${y - (HIGH - 1) * size}px` }}
    >
      <img
        src={CROWN}
        alt=""
        className={`block max-w-none [image-rendering:pixelated] ${leaving ? "qn-leave" : "qn-pop"}`}
        style={{ width: WIDE * size, height: HIGH * size }}
      />
    </span>
  ));
}
