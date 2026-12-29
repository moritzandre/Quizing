/* ====================================================================
   WHAT IS BEHIND AN ANSWER (for viewers)
   --------------------------------------------------------------------
   A sentence or two to read while the host talks about it. It is the last
   thing to come, and the first one to go where there is little room: then
   the scene is of a size that is `silent` (sizes.js).
   ==================================================================== */

import { Words } from "../../ui.jsx";

const TEXT =
  "mx-auto w-fit max-w-full shrink-0 px-7 pb-1 pt-2.5 text-center text-balance text-(length:--note) leading-[1.15]";

/**
 * @param {object} props
 * @param {string} props.text
 * @param {string} [props.after] when it comes
 * @param {string} [props.className]
 */
export default function Note({ text, after = "0.8s", className = "" }) {
  return (
    <p
      data-lines="note"
      className={`qn-arrive rounded-3xl bg-white/95 text-stone-800 group-data-silent/fit:hidden dark:bg-stone-950/90 dark:text-stone-100 ${TEXT} ${className}`}
      style={{ "--after": after }}
    >
      <Words text={text} />
    </p>
  );
}

/** Room for it, as long as nobody may read it. @param {{noted?: number, className?: string}} props `noted`: see buildPresentQ */
export function NoteToCome({ noted = 0, className = "" }) {
  return (
    noted > 0 && (
      <p className={`qn-spare group-data-silent/fit:hidden! ${TEXT} ${className}`} aria-hidden>
        {"nenne ".repeat(Math.ceil((noted * 40) / 6))}
      </p>
    )
  );
}
