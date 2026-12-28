/* ====================================================================
   WHICH HINT OR CLUE IT IS (for viewers), on its card
   ==================================================================== */

/** @param {{n: number, newest: boolean, className?: string}} props `n` counts from 0 */
export default function CardNumber({ n, newest, className = "" }) {
  return (
    <span
      className={`flex size-14 shrink-0 items-center justify-center rounded-2xl font-pixel text-[2rem] leading-none text-white transition-colors duration-500 ${newest ? "bg-(--key)" : "bg-stone-500 dark:bg-stone-600"} ${className}`}
    >
      {n + 1}
    </span>
  );
}
