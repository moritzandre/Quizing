/* ====================================================================
   HOW THE STUDIO'S CARDS LOOK AND HANG TOGETHER
   ==================================================================== */

import { isStill } from "../../../lib/still.js";

/** What explains something. */
export const HOW = "text-sm leading-snug text-stone-500 dark:text-stone-400";
/** What is only read when somebody wants to know it exactly. */
export const SMALL = "text-xs leading-snug text-stone-500 dark:text-stone-400";
/** What the streamer should do something about. */
export const NOTICE =
  "rounded-xl bg-amber-50 px-3 py-2.5 text-sm leading-snug text-amber-900 dark:bg-amber-500/10 dark:text-amber-200";

/** One thing below the other. A `Fold` among them that is closed takes no gap either. */
export const STACK = "flex flex-col gap-3.5 [&>[inert]]:-mt-3.5";

/** A text that is another one when there is exactly one of something. */
export const counted = (t, key, n, vars = {}) => t(n === 1 ? `${key}.one` : key, { n, ...vars });

/** Names or other words in a row: "Jonas, Elif und Tim". */
export const inARow = (lang, words) => new Intl.ListFormat(lang).format(words);

/** "10 minutes", in the language of the page. */
export const spanOf = (lang, { unit, n }) =>
  new Intl.NumberFormat(lang, { style: "unit", unit, unitDisplay: "long" }).format(n);

const SHAKE = [0, -7, 7, -5, 5, 0].map((x) => ({ transform: `translateX(${x}px)` }));

/** The way to a card: it comes into view, has the keyboard, and shakes its head because something in it is missing. */
export function goTo(card, { shake = false } = {}) {
  const el = document.getElementById(`studio-${card}`);
  if (!el) return;
  const still = isStill();
  el.scrollIntoView({ block: card === "top" ? "end" : "center", behavior: still ? "auto" : "smooth" });
  const first = [...el.querySelectorAll("input:not([type=radio]), button")].find((one) => !one.closest("[inert]"));
  first?.focus({ preventScroll: true });
  if (shake && !still) el.animate(SHAKE, { duration: 420, delay: 180 });
}
