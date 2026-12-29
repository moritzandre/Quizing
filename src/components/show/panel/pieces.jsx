/* ====================================================================
   THE PANEL'S PIECES
   --------------------------------------------------------------------
   Cards that can be folded away, dots that say how something is doing,
   things that open and close, and buttons that ask back before they do what
   can't be undone. Whatever changes its words keeps its size, so that
   nothing moves under a hand that is on its way.
   ==================================================================== */

import { useEffect, useId, useRef, useState } from "react";
import { ChevronDown, DoorOpen } from "lucide-react";
import { useI18n } from "../../../i18n/I18nProvider.jsx";
import { Avatar, Button, FOCUS, cardCls } from "../../ui.jsx";
import { ICON_KEY, KEY, SIDES, TONES } from "./looks.js";
import { useKept } from "./useKept.js";

/** How something is doing, at a glance. There are always words beside it. */
export const Dot = ({ tone, className = "" }) => (
  <span
    aria-hidden
    className={`size-2 shrink-0 rounded-full transition-colors duration-300 ${TONES[tone][0]} ${className}`}
  />
);

/** Whose chat something is from, where a face has to do. */
export const Face = ({ chat, size, className = "" }) => (
  <span title={chat.name} className={`inline-flex shrink-0 ${className}`}>
    <Avatar color={chat.color} emoji="chat" name={chat.name} size={size} />
    <span className="sr-only">{chat.name}</span>
  </span>
);

/**
 * Something that isn't always there: it opens and closes, and what lies below it moves along. While it closes, it still
 * shows what was in it. `anew` = the next time it opens, that is forgotten: otherwise lists that let their rows leave
 * (Glide) would show those of the last time once more.
 */
export function Fold({ open, anew = false, className = "", children }) {
  const last = useRef({ open, children, turn: 0 });
  const { open: wasOpen, turn } = last.current;
  if (open) last.current = { open, children, turn: anew && !wasOpen ? turn + 1 : turn };
  else last.current.open = false;
  const shown = last.current;
  return (
    <div
      inert={!open}
      className={`grid transition-[grid-template-rows,opacity] duration-500 ease-glide motion-reduce:transition-none ${
        open ? "grid-rows-[1fr]" : "grid-rows-[0fr] opacity-0"
      }`}
    >
      {/* (a little wider than what's in it, so that focus rings aren't cut off) */}
      <div className="-mx-1.5 min-h-0 min-w-0 overflow-clip px-1.5">
        <div key={shown.turn} className={className}>
          {shown.children}
        </div>
      </div>
    </div>
  );
}

const CARD = `${cardCls} qn-arrive min-w-0`;

/** The first line of a card: what it is about, and at the right how that stands. */
const Title = ({ icon: Icon, children, aside }) => (
  <>
    <Icon size={15} className="shrink-0 text-indigo-600 dark:text-indigo-400" />
    <span className="truncate text-[13px] font-semibold">{children}</span>
    <span className="ml-auto flex min-w-0 shrink-0 items-center gap-2 pl-1 text-[13px]">{aside}</span>
  </>
);

/** One thing that the panel is about. */
export function Part({ icon, title, aside, className = "", children }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className={`${CARD} ${SIDES} py-2.5 ${className}`}>
      <h2 id={id} className="flex min-h-6 items-center gap-1.5">
        <Title icon={icon} aside={aside}>
          {title}
        </Title>
      </h2>
      {children}
    </section>
  );
}

/** The same, but whoever doesn't need it folds it away. `name` = under which that is remembered. */
export function FoldPart({ name, closed = false, icon, title, aside, className = "", children }) {
  const [open, setOpen] = useKept(`open.${name}`, !closed);
  const id = useId();
  return (
    <section className={CARD}>
      <h2>
        {/* (as large as the whole card when it is closed) */}
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen(!open)}
          className={`group flex min-h-11 w-full items-center gap-1.5 rounded-2xl text-left ${SIDES} ${FOCUS}`}
        >
          <Title
            icon={icon}
            aside={
              <>
                {aside}
                <ChevronDown
                  size={16}
                  className={`shrink-0 text-stone-500 transition-transform duration-300 ease-spring dark:text-stone-400 ${
                    open ? "rotate-180" : "motion-safe:group-hover:translate-y-0.5"
                  }`}
                />
              </>
            }
          >
            {title}
          </Title>
        </button>
      </h2>
      <div id={id} className={`-mt-1 ${SIDES}`}>
        <Fold open={open} className={`pb-2.5 ${className}`}>
          {children}
        </Fold>
      </div>
    </section>
  );
}

/** How long (ms) a button waits for the second press. */
const ARMED = 3000;
/** Whoever clicks twice by habit hasn't read the question. */
const DOUBLE_CLICK = 400;

/**
 * A Button that asks back once: the first press arms it, the second one counts. Both of its texts lie on one another,
 * so it keeps its size.
 * @param {object} props Those of a Button, and
 * @param {() => void} props.onClick what is to be done after the second press
 * @param {string} [props.sure] what it asks
 * @param {string} [props.label] = it is only an icon, and this is what it does. It has no words until it asks
 * @param {string} [props.aria-label] its words, and whom it is about, where there are several like it
 */
export function Careful({
  onClick,
  sure,
  label,
  "aria-label": spoken = label,
  variant = "outline",
  className = label ? ICON_KEY : KEY,
  children,
  ...props
}) {
  const { t } = useI18n();
  const [armed, setArmed] = useState(false);
  const since = useRef(0);
  useEffect(() => {
    if (!armed) return;
    const id = setTimeout(() => setArmed(false), ARMED);
    return () => clearTimeout(id);
  }, [armed]);
  const press = () => {
    const now = performance.now();
    if (armed && now - since.current < DOUBLE_CLICK) return;
    since.current = now;
    setArmed(!armed);
    if (armed) onClick();
  };
  const question = sure ?? t("show.panel.sure");
  const place = "col-start-1 row-start-1 inline-flex items-center justify-center gap-[inherit]";
  return (
    <Button
      type="button"
      variant={armed ? "danger" : variant}
      className={`${className} ${armed ? "border border-red-600" : ""}`}
      aria-label={spoken && armed ? `${question} ${spoken}` : spoken}
      title={label}
      onClick={press}
      onKeyDown={(e) => e.repeat && e.preventDefault()} // (a key that is held down isn't a second press)
      {...props}
    >
      {label ? (
        armed ? (
          question
        ) : (
          children
        )
      ) : (
        <span className="grid min-w-0 gap-[inherit]">
          <span className={`${place} ${armed ? "invisible" : ""}`}>{children}</span>
          <span className={`${place} ${armed ? "" : "invisible"}`} aria-hidden={!armed}>
            {question}
          </span>
        </span>
      )}
    </Button>
  );
}

/** Why the host should ask whether it is the same person: somebody with this name is here, or has been. */
export function Doubt({ before: { name, channel, standing } }) {
  const { t } = useI18n();
  return (
    <p className="mt-1.5 text-xs leading-snug wrap-anywhere">
      {t(`show.panel.same.${standing === "in" ? "here" : "before"}`, {
        name: channel ? `${name} (${channel})` : name,
      })}
    </p>
  );
}

/**
 * "That's Mia again": she gets her place and her points back. But anybody can type a name they have read somewhere, so
 * if there is any doubt, it asks back.
 */
export function Again({ before: { name, standing, sure }, onClick, className = "" }) {
  const { t } = useI18n();
  const says = t("show.panel.again", { name });
  const same = { className: `${KEY} ${className}`, onClick };
  if (sure)
    return (
      <Button type="button" variant="accent" {...same}>
        <DoorOpen size={15} /> {says}
      </Button>
    );
  return (
    <Careful sure={standing === "in" ? t("show.panel.same.sure", { name }) : undefined} {...same}>
      {says}
    </Careful>
  );
}

/** A small button with nothing but an icon, for what is done in passing. */
export const Small = ({ label, className = "", children, ...props }) => (
  <button
    type="button"
    aria-label={label}
    title={label}
    className={`grid size-7 shrink-0 place-items-center rounded-lg text-stone-500 transition duration-200 ease-spring hover:bg-stone-100 hover:text-stone-800 active:scale-90 disabled:opacity-30 dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-stone-100 pointer-coarse:size-10 ${FOCUS} ${className}`}
    {...props}
  >
    {children}
  </button>
);
