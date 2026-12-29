/* ====================================================================
   HOW THINGS STAND, in one line
   --------------------------------------------------------------------
   Always in the same place on a guest's page, always as high, and it says
   the most important thing before anybody has read a word: a loud line
   means "you", a quiet one means "lean back". (The colours alone wouldn't
   do: the accent of two editions is a green, and so is a tick.)
   ==================================================================== */

import { Loader2 } from "lucide-react";
import { FOCUS } from "../ui.jsx";

// (not a card: at Christmas, snow lies on those, and here it would lie on the text)
const QUIET =
  "border border-stone-200 bg-white text-stone-900 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-50";
/** The line, and the disc behind its icon. */
const MOODS = {
  go: ["border border-transparent bg-indigo-600 text-white", "bg-white/20"], // everybody can do something now
  now: ["border border-amber-500 bg-amber-300 text-amber-950 ring-4 ring-amber-500/60", "bg-amber-950/15"], // you, nobody else
  stop: ["border border-transparent bg-red-700 text-white", "bg-white/20"],
  good: [QUIET, "bg-emerald-600 text-white"],
  wait: [QUIET, "bg-amber-300 text-amber-950"],
  calm: [QUIET, "bg-stone-200 text-stone-700 dark:bg-stone-700 dark:text-stone-50"],
};

/** A key as it lies on the desk; it goes down together with the real one. */
export const Key = ({ children, down = false, on = false, className = "" }) => (
  <kbd
    className={`inline-flex items-center justify-center rounded-lg border-2 font-pixel leading-none transition-[translate,border-width,background-color] duration-75 ${
      down ? "translate-y-0.5 border-b-2" : "border-b-4"
    } ${
      on
        ? "border-indigo-700 bg-indigo-600 text-white"
        : "border-stone-300 bg-stone-50 text-stone-700 dark:border-stone-600 dark:bg-stone-800 dark:text-stone-100"
    } ${className}`}
  >
    {children}
  </kbd>
);

/**
 * @param {object} props
 * @param {"go"|"now"|"stop"|"good"|"wait"|"calm"} [props.mood]
 * @param {?React.ElementType} [props.icon] from lucide-react
 * @param {string} [props.text] Nothing to say, no line.
 * @param {string} [props.more] A second, smaller one.
 * @param {string} [props.id]
 * @param {boolean} [props.shake] A key has arrived that can't do anything right now.
 * @param {() => void} [props.onShaken] It has stopped.
 * @param {() => void} [props.onClick] Then all of it is a button.
 * @param {import("react").ReactNode} [props.children] At its end.
 */
export default function StatusLine({
  mood = "calm",
  icon: Icon,
  text,
  more,
  id,
  shake = false,
  onShaken,
  onClick,
  children,
}) {
  if (!text) return null;
  const Box = onClick ? "button" : "div";
  const [line, disc] = MOODS[mood];
  const quiet = line === QUIET;
  const moves = Icon === Loader2 ? "animate-spin motion-reduce:animate-none" : mood === "now" ? "qn-float" : "";
  return (
    <Box
      type={onClick ? "button" : undefined}
      onClick={onClick}
      role={onClick ? undefined : "status"}
      onAnimationEnd={(e) => e.target === e.currentTarget && onShaken?.()}
      className={`qn-status flex min-h-19 w-full shrink-0 items-center gap-3 rounded-2xl px-3 py-2 text-left transition-colors duration-300 short:min-h-18 short:py-1.5 ${
        shake ? "qn-shake" : ""
      } ${onClick ? `cursor-pointer ${FOCUS}` : ""} ${line}`}
    >
      {Icon && (
        <span key={`${text}-icon`} className={`qn-pop shrink-0 rounded-full p-2 ${disc}`}>
          <Icon size={24} strokeWidth={2.75} className={moves} />
        </span>
      )}
      <span id={id} key={text} className="qn-pop min-w-0 flex-1 origin-left wrap-anywhere">
        <span className="block text-pretty text-lg font-bold leading-tight short:text-base short:leading-tight">
          {text}
        </span>
        {more && (
          <span
            className={`mt-0.5 block text-balance text-sm font-medium leading-tight ${
              quiet ? "text-stone-600 dark:text-stone-300" : ""
            }`}
          >
            {more}
          </span>
        )}
      </span>
      {children}
    </Box>
  );
}
