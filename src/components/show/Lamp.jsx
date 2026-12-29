/* ====================================================================
   LAMP — one line of a check list: what it is about, and whether it is done
   ==================================================================== */

import { Check } from "lucide-react";

/**
 * @param {object} props
 * @param {boolean} props.on Done: the lamp is green.
 * @param {React.ElementType} props.icon Until then.
 * @param {string} props.title
 * @param {import("react").ReactNode} [props.why] A second, smaller line.
 * @param {boolean} [props.long] It is more than one line, and gets the room before `children` do.
 * @param {import("react").ReactNode} [props.children] Something to press: at its end, or below if the text needs the room.
 */
export default function Lamp({ on, icon: Icon, title, why, long = false, children }) {
  const Sign = on ? Check : Icon;
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2">
      <span
        key={on ? "on" : "off"}
        className={`qn-pop shrink-0 rounded-full p-2 ${
          on ? "bg-emerald-600 text-white" : "bg-stone-200 text-stone-700 dark:bg-stone-700 dark:text-stone-50"
        }`}
      >
        <Sign size={20} strokeWidth={2.75} />
      </span>
      <span className={`flex-1 ${long ? "min-w-60" : "min-w-44"}`}>
        <span className="block text-pretty font-semibold leading-snug">{title}</span>
        {why && (
          <span className="block text-pretty text-sm leading-snug text-stone-600 dark:text-stone-300">{why}</span>
        )}
      </span>
      {children && <span className="ml-auto shrink-0">{children}</span>}
    </li>
  );
}
