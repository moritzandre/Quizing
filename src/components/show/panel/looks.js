/* How the things in the panel look that several of its parts have. All of it is small: it stands beside a game, on a
   phone, or in OBS between the preview and the mixer. A colour always means the same. A thumb needs more room than a
   mouse: that is what `pointer-coarse` is for. */

/** Small print. */
export const SMALL = "text-xs leading-snug text-stone-500 dark:text-stone-400";
/** A name that isn't to be shown any more, an answer that was wrong. */
export const STRUCK = "text-stone-500 line-through dark:text-stone-400";
/** How a line comes that is only one among others: no reason to look up. What stood in its place goes first. */
export const FADES_IN = "motion-safe:transition-opacity delay-200 duration-300 starting:opacity-0";
/** For a Button of the panel, … */
export const KEY = "px-2.5 py-2 text-[13px] leading-tight pointer-coarse:min-h-11";
/** … and for one that is only an icon until it asks back. */
export const ICON_KEY = "h-8 min-w-8 px-2 py-0 text-xs pointer-coarse:h-11 pointer-coarse:min-w-11";
/** The parts of the panel below each other. (The wooden frames of the farm lie a little outside of their cards.) */
export const STACK = "flex flex-col gap-2.5 farm:gap-4";
/** The sides of a card. (And a little inside of them.) */
export const SIDES = "px-3 farm:px-3.5";
/** What the panel stands on, where it isn't the scenery. */
export const GROUND = "bg-stone-50 dark:bg-stone-950";

/** How something is doing: its dot, and the word beside it. */
export const TONES = {
  good: ["bg-emerald-500", "text-stone-600 dark:text-stone-300"],
  wait: ["bg-amber-500 motion-safe:animate-pulse", "text-amber-800 dark:text-amber-300"],
  warn: ["bg-amber-500", "text-amber-800 dark:text-amber-300"],
  note: ["bg-amber-500", "text-stone-600 dark:text-stone-300"],
  bad: ["bg-red-500", "text-red-700 dark:text-red-300"],
  off: ["bg-stone-400 dark:bg-stone-500", "text-stone-500 dark:text-stone-400"],
  made: ["bg-violet-500", "text-violet-700 dark:text-violet-300"],
};

/** A box that wants to be read: something is wrong, somebody is waiting, or it is only worth knowing. */
const BOX = "rounded-2xl border p-2.5 text-[13px] leading-snug";
export const BOXES = {
  bad: `${BOX} border-red-300 bg-red-50 text-red-900 dark:border-red-500/50 dark:bg-red-950 dark:text-red-100`,
  warn: `${BOX} border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-500/40 dark:bg-amber-950 dark:text-amber-100`,
  note: `${BOX} border-stone-200 bg-white text-stone-700 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200`,
  made: `${BOX} border-violet-300 bg-violet-50 text-violet-900 dark:border-violet-500/50 dark:bg-violet-950 dark:text-violet-100`,
};
