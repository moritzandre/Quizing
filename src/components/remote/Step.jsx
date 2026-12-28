/* A small square button of the remote: −1, +1. */

import { FOCUS } from "../ui.jsx";

/** @param {{label: string, className?: string}} props And everything else that a button takes. */
export default function Step({ label, className = "", children, ...props }) {
  return (
    <button
      aria-label={label}
      className={`shrink-0 rounded-lg border border-stone-300 bg-white text-stone-600 transition duration-200 ease-spring active:scale-75 disabled:opacity-30 dark:border-stone-600 dark:bg-stone-800 dark:text-stone-200 ${FOCUS} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
