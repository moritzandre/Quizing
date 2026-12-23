/* ====================================================================
   ADVENT CALENDAR — the quiz as a row of little doors
   --------------------------------------------------------------------
   One door per round under the round intro: the ones behind us stand open
   and show an ornament, the current one glows, the rest are still shut.
   ==================================================================== */

import Ornament from "./Ornament.jsx";
import { DOOR_INSIDE, ORNAMENT_KEYS } from "./art.js";

/**
 * @param {object} props
 * @param {number} props.current Index of the round being opened (0-based).
 * @param {number} props.total Number of rounds.
 * @param {boolean} [props.present] Larger, for the TV.
 */
export default function AdventCalendar({ current, total, present = false }) {
  if (total < 2) return null;
  const size = present ? "h-14 w-12 text-sm" : "h-10 w-9 text-[10px]";
  return (
    <div aria-hidden className="flex flex-wrap items-center justify-center gap-2">
      {Array.from({ length: total }, (_, i) => {
        const open = i < current;
        const now = i === current;
        const look = open
          ? "border-amber-500/70"
          : now
            ? "border-amber-200 bg-gradient-to-b from-green-600 to-green-800 text-amber-200 shadow-[0_0_16px_2px_rgb(251_191_36/0.7)]"
            : i % 2
              ? "border-red-950/40 bg-gradient-to-b from-red-600 to-red-800 text-red-100"
              : "border-green-950/40 bg-gradient-to-b from-green-700 to-green-900 text-green-100";
        return (
          <span
            key={i}
            className={`flex items-center justify-center rounded-md border-2 font-pixel shadow-sm ${size} ${look} ${now ? "scale-110" : ""}`}
            style={open ? { background: DOOR_INSIDE } : undefined}
          >
            {open ? <Ornament name={ORNAMENT_KEYS[(i * 3) % ORNAMENT_KEYS.length]} size={present ? 30 : 20} /> : i + 1}
          </span>
        );
      })}
    </div>
  );
}
