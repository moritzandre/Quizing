/* The card of a hint or a clue (Hints.jsx, Clues.jsx). The newest one stands out. */

/** @param {boolean} newest */
export const cardLook = (newest) =>
  `rounded-[1.75rem] border-4 bg-white transition-colors duration-500 dark:bg-stone-900 ${
    newest ? "border-(--key)" : "border-stone-200 dark:border-stone-700"
  }`;
