/* ====================================================================
   TICK — something to switch on or off, with a word about what it does
   ==================================================================== */

import { FOCUS } from "../ui.jsx";

/**
 * @param {object} props
 * @param {boolean} props.on
 * @param {(yes: boolean) => void} props.onChange
 * @param {string} props.title
 * @param {import("react").ReactNode} [props.why] Smaller, below.
 */
export default function Tick({ on, onChange, title, why }) {
  return (
    <label className="flex cursor-pointer items-start gap-3">
      <input
        type="checkbox"
        checked={on}
        onChange={(e) => onChange(e.target.checked)}
        className={`mt-0.5 size-5 shrink-0 cursor-pointer rounded accent-violet-600 ${FOCUS}`}
      />
      <span>
        <span className="block font-semibold leading-snug">{title}</span>
        {why && (
          <span className="block text-pretty text-sm leading-snug text-stone-600 dark:text-stone-300">{why}</span>
        )}
      </span>
    </label>
  );
}
