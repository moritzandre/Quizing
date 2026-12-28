/* ====================================================================
   A CHECK MARK: has answered · A CROSS: was wrong, and has to wait
   ==================================================================== */

import { Check, X } from "lucide-react";

/**
 * @param {object} props
 * @param {{answered: boolean, waits: boolean}} props.who from `tilesOf`
 * @param {number} props.size
 * @param {string} [props.className]
 * @param {object} [props.style]
 */
export default function Mark({ who, size, className = "", style }) {
  const Icon = who.waits ? X : Check;
  return (
    <span
      className={`flex shrink-0 items-center justify-center rounded-full border-4 border-white text-white ${who.waits ? "bg-rose-600" : "bg-emerald-600"} ${className}`}
      style={{ width: size, height: size, ...style }}
    >
      <Icon size={size * 0.62} strokeWidth={4} />
    </span>
  );
}
