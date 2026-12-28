/* ====================================================================
   WHAT WAS RIGHT (for viewers): green, large, and with a tick
   ==================================================================== */

import { Check } from "lucide-react";
import { Words } from "../../ui.jsx";

/**
 * @param {object} props
 * @param {string} props.text
 * @param {string} [props.className]
 */
export default function Solution({ text, className = "" }) {
  return (
    <div className={`qn-pop mx-auto max-w-full shrink-0 ${className}`}>
      <div className="qn-win flex items-center gap-[0.35em] rounded-[2rem] border-4 border-emerald-500 bg-emerald-100 py-3 pl-6 pr-9 text-(length:--reply,var(--say)) text-stone-950 dark:bg-emerald-950 dark:text-white">
        <span className="flex size-[1.05em] shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white">
          <Check className="size-[0.72em]" strokeWidth={4} />
        </span>
        <span
          data-type="answer"
          data-lines="reply"
          className="min-w-0 pt-[0.08em] leading-[1.08] text-pretty [overflow-wrap:anywhere]"
        >
          <Words text={text} />
        </span>
      </div>
    </div>
  );
}
