/* ====================================================================
   A CHECK MARK: has answered · A CROSS: was wrong, and has to wait ·
   A PAUSE: a chat that sits out until further notice, and was never wrong
   ==================================================================== */

import { Check, Pause, X } from "lucide-react";

const ANSWERED = { Icon: Check, ground: "bg-emerald-600", part: 0.62, strokeWidth: 4 };
const WRONG = { Icon: X, ground: "bg-rose-600", part: 0.62, strokeWidth: 4 };
const PAUSED = { Icon: Pause, ground: "bg-stone-500", part: 0.58, strokeWidth: 1, fill: "currentColor" };

/**
 * (Its edge is a ring because the farm makes a wooden board of every thick border, which would hide half of a small face.)
 * @param {object} props
 * @param {{answered: boolean, waits: boolean, chat: boolean, off: boolean}} props.who from `tilesOf`
 * @param {number} props.size
 * @param {string} [props.className]
 * @param {object} [props.style]
 */
export default function Mark({ who, size, className = "", style }) {
  const { Icon, ground, part, ...lines } = !who.waits ? ANSWERED : who.chat && who.off ? PAUSED : WRONG;
  return (
    <span
      className={`flex shrink-0 items-center justify-center rounded-full text-white inset-ring-4 inset-ring-white ${ground} ${className}`}
      style={{ width: size, height: size, ...style }}
    >
      <Icon size={size * part} {...lines} />
    </span>
  );
}
