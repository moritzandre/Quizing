/* ====================================================================
   THE PANEL: what the viewers see, and whether they do
   --------------------------------------------------------------------
   A break has to work with one press, by somebody whose doorbell rings.
   So there is no asking for how long: the card is up at once, and then
   there is time for that. As long as it is up, the whole box says so.

   Below it are three lamps for what a show can't do without. What a lamp
   means is said in words, and what helps is in Troubles.jsx.

   It is always in sight. So where a window is low, as docks in OBS often are,
   it takes less room: then a lamp only says something if it isn't green. And
   in a row at the bottom of OBS, it goes up with all the rest, or there would
   be no room left to see anything else.
   ==================================================================== */

import { Coffee, Megaphone, Play, X } from "lucide-react";
import { useI18n } from "../../../i18n/I18nProvider.jsx";
import { beforeStart, fmtClock } from "../../../lib/model.js";
import { MINUTES, lampsOf } from "../../../lib/stream/panel.js";
import { Button, FOCUS, cardCls } from "../../ui.jsx";
import { useUntil } from "./clocks.js";
import { SMALL, TONES } from "./looks.js";
import { Dot, Fold } from "./pieces.jsx";

const CARDS = [
  { card: "break", icon: Coffee },
  { card: "ads", icon: Megaphone },
];

/** One press on a time, and the clock in the picture runs. `onPick(null)` = open end. */
function HowLong({ minutes, open, label, onPick }) {
  const { t } = useI18n();
  const chip = (on) =>
    `flex-1 whitespace-nowrap rounded-lg border px-0.5 py-1.5 text-[13px] font-semibold tabular-nums transition duration-200 ease-spring active:scale-90 ${FOCUS} ${
      on
        ? "border-amber-500 bg-amber-200/70 text-amber-950 dark:border-amber-400 dark:bg-amber-500/30 dark:text-amber-50"
        : "border-stone-300 bg-white text-stone-700 hover:border-stone-400 dark:border-stone-600 dark:bg-stone-900 dark:text-stone-200 dark:hover:border-stone-500"
    }`;
  return (
    <div role="group" aria-label={label} className="flex gap-1.5">
      {minutes.map((n) => (
        <button key={n} type="button" className={chip(false)} onClick={() => onPick(n)}>
          {t("show.panel.min", { n })}
        </button>
      ))}
      {open !== undefined && (
        <button type="button" aria-pressed={open} className={chip(open)} onClick={() => onPick(null)}>
          {t("show.panel.openEnd")}
        </button>
      )}
    </div>
  );
}

/** What there is to do while a card is up: how long, and going on. (`away` = nothing goes on in the game.) */
function Covered({ cover: { card, until, question, auto }, away, act, now }) {
  const { t } = useI18n();
  const secs = useUntil(until, now);
  const isBreak = CARDS.some((one) => one.card === card);
  const isSurvey = card === "survey"; // (it ends by itself, or the host ends it)
  const minutes = MINUTES[card];
  const why = auto ? `card.${card}.auto` : away ? "away" : null;
  return (
    <>
      <div className="flex min-h-8 items-center justify-between gap-2">
        <p className="min-w-0 text-sm font-bold leading-tight">{t(`show.panel.card.${card}`)}</p>
        {secs !== null && (
          <p
            key={secs > 0 ? "runs" : "over"}
            className={`shrink-0 whitespace-nowrap font-bold tabular-nums ${secs > 0 ? "text-xl" : "qn-beat text-base"}`}
          >
            {secs > 0 ? t("show.panel.timeLeft", { time: fmtClock(secs) }) : t("show.panel.timeUp")}
          </p>
        )}
      </div>
      {isSurvey && <p className="mt-1 text-balance text-sm font-semibold leading-snug wrap-anywhere">{question}</p>}
      <p className={`mt-0.5 text-xs leading-snug text-amber-900 dark:text-amber-200 ${isSurvey || why ? "" : "mb-2"}`}>
        {t(isBreak ? "show.panel.card.how" : "show.panel.card.howSoon")}
      </p>
      {why && (
        <p className={`mt-1 text-[13px] font-semibold leading-snug ${minutes ? "mb-2" : ""}`}>
          {t(`show.panel.${why}`)}
        </p>
      )}
      {minutes && (
        <HowLong
          minutes={minutes}
          open={until === null}
          label={t("show.panel.howLong")}
          onPick={(n) => act("cover", { card, minutes: n })}
        />
      )}
      {/* (before and after the game, it doesn't go on when the card is gone. And one that nobody has put up would be back
          at once) */}
      {!isSurvey && !auto && (
        <Button
          type="button"
          variant={isBreak ? "accent" : "outline"}
          className="mb-1.5 mt-2 w-full px-3 py-2.5 text-[15px]"
          onClick={() => act("cover", { card: null, minutes: null })}
        >
          {isBreak ? <Play size={17} /> : <X size={17} />} {t(isBreak ? "show.panel.goOn" : "show.panel.card.away")}
        </Button>
      )}
    </>
  );
}

const Lamps = ({ data, status }) => {
  const { t } = useI18n();
  return (
    <ul className="grid grid-cols-3 gap-1.5 short:flex short:flex-wrap short:gap-x-4 short:gap-y-0.5">
      {Object.entries(lampsOf(data, status)).map(([name, { tone, word }]) => (
        <li key={name} className="flex min-w-0 gap-1.5 leading-tight short:items-center">
          <Dot tone={tone} className="mt-[3px] short:mt-0" />
          <span className="min-w-0 short:flex short:gap-1.5">
            <span className={`block text-[11px] ${SMALL}`}>{t(`show.panel.lamp.${name}`)}</span>
            <span
              className={`block text-xs font-semibold wrap-break-word hyphens-auto ${TONES[tone][1]} ${tone === "good" ? "short:sr-only" : ""}`}
            >
              {t(`show.panel.${name}.${word}`)}
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
};

/**
 * @param {object} props
 * @param {object} props.data `host.show`
 * @param {?string} props.stage where the game is, if we know it
 * @param {string} props.status of our connection to the room
 * @param {(action: string, args: object) => void} props.act
 * @param {() => number} props.now the host's clock
 * @param {React.ReactNode} [props.children] what hangs below it
 */
export default function Air({ data, stage, status, act, now, children }) {
  const { t } = useI18n();
  const { cover } = data;
  const sets = stage && beforeStart(stage) && !cover;
  return (
    <section
      className={`${cardCls} sticky top-0 z-20 min-w-0 p-2.5 shadow-md transition-colors duration-500 farm:px-3.5 [@media(max-height:27rem)]:relative ${
        cover
          ? "border-amber-400! bg-amber-50! text-amber-950 dark:border-amber-500/60! dark:bg-amber-950! dark:text-amber-50"
          : ""
      }`}
    >
      <div className="grid grid-cols-2 gap-2">
        {CARDS.map(({ card, icon: Icon }) => {
          const on = cover?.card === card;
          return (
            <Button
              key={card}
              type="button"
              variant="outline"
              aria-pressed={on}
              className={`w-full px-2 py-2.5 text-[15px] ${
                on ? "border-amber-500! bg-amber-400! text-amber-950! dark:bg-amber-400! dark:text-amber-950!" : ""
              }`}
              onClick={() => !on && act("cover", { card, minutes: null })}
            >
              <Icon size={17} className={on ? "" : "text-amber-600 dark:text-amber-400"} /> {t(`show.panel.${card}`)}
            </Button>
          );
        })}
      </div>
      <Fold open={!!cover} className="pt-2.5 short:[&>p.text-xs]:hidden">
        {cover && <Covered key={cover.card} cover={cover} away={data.away} act={act} now={now} />}
      </Fold>
      <Fold open={sets} className="pt-2.5">
        <p className={`mb-1.5 ${SMALL}`}>{t("show.panel.countdown")}</p>
        <HowLong
          minutes={MINUTES.soon}
          label={t("show.panel.countdown")}
          onPick={(minutes) => act("cover", { card: "soon", minutes })}
        />
      </Fold>
      <div className="mt-2.5 border-t border-stone-200/80 pt-2 dark:border-stone-700/80">
        <Lamps data={data} status={status} />
      </div>
      {children}
    </section>
  );
}
