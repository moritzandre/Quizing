/* ====================================================================
   THE STUDIO'S PIECES
   --------------------------------------------------------------------
   Cards with a number that turns into a tick, lamps that say in words how
   something is doing, things that open and close, switches, and buttons
   that copy. A link is only ever given to a CopyButton: it is in nothing
   that can be seen, read or looked up on the page.
   ==================================================================== */

import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown, Copy, X } from "lucide-react";
import "../../../i18n/show/copy.js";
import { useI18n } from "../../../i18n/I18nProvider.jsx";
import { Button, FOCUS, Segments, cardCls } from "../../ui.jsx";
import { ACCENT, HOW, NOTICE, STACK } from "./looks.js";
import { useCopy } from "./useCopy.js";

/** `done` = there is nothing left to do in it. */
const Step = ({ n, done }) => (
  <span
    aria-hidden
    className={`grid size-7 shrink-0 place-items-center rounded-md font-pixel text-[10px] text-white transition-colors duration-500 ${
      done ? "bg-emerald-600" : "bg-stone-500 dark:bg-stone-600"
    }`}
  >
    {done ? <Check size={17} strokeWidth={3.5} className="qn-pop" /> : n}
  </span>
);

/**
 * @param {object} props
 * @param {string} props.id `goTo` (looks.js) finds it by this
 * @param {number} [props.n] the how-manieth step it is
 * @param {boolean} [props.done] that step is taken
 * @param {string} props.title
 * @param {React.ReactNode} [props.aside] beside the title
 * @param {number} [props.i] its place among the cards that arrive
 */
export function Card({ id, n, done = false, title, aside, i = 0, className = "", children }) {
  const name = useId();
  return (
    <section
      id={`studio-${id}`}
      aria-labelledby={name}
      className={`${cardCls} qn-arrive min-w-0 scroll-my-28 p-5 shadow-sm ${className}`}
      style={{ "--i": i }}
    >
      <header className="mb-3.5 flex flex-wrap items-center gap-x-3 gap-y-2">
        {n && <Step n={n} done={done} />}
        <h2 id={name} className="text-xl font-bold leading-7">
          {title}
        </h2>
        {aside && <div className="ml-auto flex min-w-0 items-center gap-2">{aside}</div>}
      </header>
      {children}
    </section>
  );
}

const MOODS = {
  good: ["bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300", "text-emerald-600"],
  busy: [
    "bg-amber-100 text-amber-900 dark:bg-amber-500/15 dark:text-amber-200",
    "text-amber-600 motion-safe:animate-pulse",
  ],
  bad: ["bg-red-100 text-red-800 dark:bg-red-500/15 dark:text-red-200", "text-red-600"],
  idle: ["bg-stone-100 text-stone-600 dark:bg-stone-800 dark:text-stone-300", "text-stone-500 dark:text-stone-400"],
};
/** Not everybody can tell green from red. So: a tick, three dots, an exclamation mark, and an empty ring. */
const SIGNS = { good: "M4 7.2 6.2 9.4 10.1 4.9", busy: "M3.9 7h.01M7 7h.01M10.1 7h.01", bad: "M7 3.6v3.6M7 10.3h.01" };

/** The lamp alone, where the words are beside it. */
export const Dot = ({ mood }) => (
  <svg
    aria-hidden
    viewBox="0 0 14 14"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={`size-3.5 shrink-0 ${MOODS[mood][1]}`}
  >
    <circle cx="7" cy="7" r="6" fill={mood === "idle" ? "none" : "currentColor"} />
    <path d={SIGNS[mood]} stroke="#fff" />
  </svg>
);

/** How something is doing. A screen reader says so when it changes. */
export const Light = ({ mood, children }) => (
  <span role="status" className="inline-flex min-w-0 max-w-full">
    <span
      key={mood}
      className={`qn-pop inline-flex min-w-0 items-center gap-2 rounded-xl px-2.5 py-1 text-xs font-semibold leading-4 ${MOODS[mood][0]}`}
    >
      <Dot mood={mood} />
      <span className="min-w-0">{children}</span>
    </span>
  </span>
);

/**
 * Something that isn't always there: it opens and closes, and what lies below it moves along. While it closes, it still
 * shows what was in it.
 */
export function Fold({ open, className = "", children }) {
  const shown = useRef(children);
  if (open) shown.current = children;
  return (
    <div
      inert={!open}
      className={`grid transition-[grid-template-rows,opacity,margin] duration-500 ease-glide motion-reduce:transition-none ${
        open ? "grid-rows-[1fr]" : "grid-rows-[0fr] opacity-0"
      }`}
    >
      {/* (a little wider than what's in it, so that focus rings aren't cut off) */}
      <div className="-mx-1.5 min-h-0 min-w-0 overflow-clip px-1.5">
        <div className={className}>{shown.current}</div>
      </div>
    </div>
  );
}

/** A line that opens: what it is about, and how it is set right now. `aside` = a button that is there either way. */
export function Row({ icon: Icon, title, value, aside, children }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className="border-t border-stone-200 dark:border-stone-700">
      <div className="flex items-center gap-2">
        <h3 className="min-w-0 flex-1">
          <button
            type="button"
            aria-expanded={open}
            aria-controls={id}
            onClick={() => setOpen(!open)}
            className={`group flex w-full items-center gap-2.5 rounded-lg py-2.5 text-left text-sm ${FOCUS}`}
          >
            <Icon size={17} className="shrink-0 text-indigo-600 dark:text-indigo-400" />
            <span className="font-semibold">{title}</span>
            <span className="ml-auto min-w-0 truncate pl-2 text-stone-500 dark:text-stone-400">{value}</span>
            <ChevronDown
              size={17}
              className={`shrink-0 text-stone-500 transition-transform duration-300 ease-spring dark:text-stone-400 ${
                open ? "rotate-180" : "motion-safe:group-hover:translate-y-0.5"
              }`}
            />
          </button>
        </h3>
        {aside}
      </div>
      <div id={id}>
        <Fold open={open} className={`${STACK} pb-5 pt-1`}>
          {children}
        </Fold>
      </div>
    </div>
  );
}

/** Something that is on or off. */
export const Switch = ({ title, how, on, onChange, disabled = false }) => (
  <label className={`flex items-start gap-3 ${disabled ? "opacity-60" : "cursor-pointer"}`}>
    <span className="min-w-0 flex-1">
      <span className="block text-sm font-medium">{title}</span>
      {how && <span className={`mt-0.5 block ${HOW}`}>{how}</span>}
    </span>
    <span className="relative mt-0.5 inline-flex shrink-0">
      <input
        type="checkbox"
        role="switch"
        checked={on}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="peer sr-only"
      />
      <span
        aria-hidden
        className="h-5 w-9 rounded-full bg-stone-400 transition-colors duration-300 peer-checked:bg-emerald-600 peer-focus-visible:ring-2 peer-focus-visible:ring-indigo-500 peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-white dark:bg-stone-600 dark:peer-focus-visible:ring-offset-stone-900"
      />
      <span
        aria-hidden
        className="absolute left-0.5 top-0.5 size-4 rounded-full bg-white shadow-sm transition-transform duration-300 ease-spring peer-checked:translate-x-4"
      />
    </span>
  </label>
);

/**
 * A question with a few answers side by side, and what the one that is picked means.
 * @param {object} props
 * @param {string} props.title
 * @param {{key: string, label: string, how?: string}[]} props.options `how` = what it means
 * @param {string} props.value
 * @param {(key: string) => void} props.onChange
 * @param {boolean} [props.tight] there are many of them, and they are short
 * @param {boolean} [props.known] what this is about stands right above it already
 */
export function Choice({ title, options, value, onChange, tight = false, known = false }) {
  const means = [...new Set(options.map(({ how }) => how).filter(Boolean))];
  const now = options.find(({ key }) => key === value)?.how;
  return (
    <div className="min-w-0">
      {!known && <p className="mb-1.5 text-sm font-medium">{title}</p>}
      <Segments
        label={title}
        options={options}
        value={value}
        onChange={onChange}
        className={`w-full ${tight ? "[&>button]:px-1" : "[&>button]:px-2"}`}
      />
      {/* (they lie on one another, so whatever is picked, nothing below moves) */}
      {means.length > 0 && (
        <div className="mt-2 grid">
          {means.map((how) => (
            <p key={how} className={`[grid-area:1/1] ${HOW} ${how === now ? "qn-arrive" : "invisible"}`}>
              {how}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * A button among others, or in a line of text (`tiny`: at Christmas its words then lie a little lower, below the snow).
 * `main` = that's what the host will most likely want to press.
 */
export const Press = ({ main = false, tiny = false, ...props }) => (
  <Button
    type="button"
    variant={main ? "accent" : "outline"}
    className={`${tiny ? "px-2.5 py-1.5 text-xs" : "px-3 py-2 text-sm"} ${main ? ACCENT : ""} ${
      main && tiny ? "xmas:pt-2 xmas:pb-1" : ""
    }`}
    {...props}
  />
);

/** Something the streamer should know about, and what can be done. */
export const Notice = ({ children, action }) => (
  <div className={`flex flex-wrap items-center gap-x-3 gap-y-2 ${NOTICE}`}>
    <p className="min-w-48 flex-1">{children}</p>
    {action}
  </div>
);

/** How large a button in a card is, if nobody says anything else. */
const SIZE = "px-3.5 py-2.5 text-sm";

/**
 * Copies `text`, and says that it has. It never shows the text: it may be a link that nobody should see.
 * @param {object} props of a Button, and
 * @param {string|(() => string)} props.text
 * @param {() => void} [props.onCopied]
 * @param {React.ElementType} [props.icon]
 */
export function CopyButton({ text, onCopied, icon: Icon = Copy, className = SIZE, children, ...props }) {
  const { t } = useI18n();
  const [went, copy] = useCopy();
  const place = "[grid-area:1/1]";
  return (
    <>
      <Button
        type="button"
        variant="outline"
        className={`${className} ${props.variant === "accent" ? ACCENT : ""}`}
        onClick={async () => (await copy(typeof text === "function" ? text() : text)) && onCopied?.()}
        {...props}
      >
        {went === "copied" && (
          <Check size={16} strokeWidth={3} className="qn-pop text-emerald-600 dark:text-emerald-300" />
        )}
        {went === "failed" && <X size={16} strokeWidth={3} className="qn-pop text-red-600 dark:text-red-300" />}
        {!went && <Icon size={16} />}
        {/* (both words lie on one another, so the button keeps its width) */}
        <span className="grid min-w-0">
          <span className={`${place} ${went ? "invisible" : ""}`}>{children}</span>
          <span className={`${place} ${went ? "" : "invisible"}`}>
            {t(went === "failed" ? "show.copy.failed" : "show.copy.done")}
          </span>
        </span>
      </Button>
      <span role="status" className="sr-only">
        {went && t(went === "copied" ? "show.copy.done" : "show.copy.failed.how")}
      </span>
    </>
  );
}

/**
 * A button that asks back once: the first press arms it, the second one counts, unless it is only the other half of a
 * double click, or a key that is held down.
 * @param {object} props of a Button, and
 * @param {() => void} props.onConfirm
 * @param {string} [props.asks] the question
 * @param {React.ElementType} [props.icon]
 * @param {React.ReactNode} [props.children] without a text (then it needs an `aria-label`) it is only its icon until it
 *   asks
 */
export function TwoTaps({ onConfirm, asks, icon: Icon, className = SIZE, children, ...props }) {
  const { t } = useI18n();
  const [armed, setArmed] = useState(false);
  const question = asks ?? t("show.studio.sure");
  useEffect(() => {
    if (!armed) return;
    const id = setTimeout(() => setArmed(false), 3000);
    return () => clearTimeout(id);
  }, [armed]);
  const press = ({ detail }) => {
    if (armed && detail > 1) return; // (so quickly nobody has read the question)
    setArmed(!armed);
    if (armed) onConfirm();
  };
  const place = "[grid-area:1/1]";
  return (
    <>
      <Button
        type="button"
        variant={armed ? "danger" : "outline"}
        className={className}
        onClick={press}
        onKeyDown={(e) => e.repeat && e.preventDefault()}
        onBlur={() => setArmed(false)}
        {...props}
      >
        {Icon && <Icon size={16} />}
        {children ? (
          <span className="grid min-w-0">
            <span className={`${place} ${armed ? "invisible" : ""}`}>{children}</span>
            <span className={`${place} ${armed ? "" : "invisible"}`}>{question}</span>
          </span>
        ) : (
          armed && question
        )}
      </Button>
      <span role="status" className="sr-only">
        {armed && question}
      </span>
    </>
  );
}
