/* ====================================================================
   SURVEY SAME — answers that probably mean the same, and one tap to say so
   --------------------------------------------------------------------
   Most of the tidying up is done here: the ones that make the most
   difference come first, and as soon as a few are dealt with, the next ones
   move up. Nothing is put together before somebody has said yes. And since
   a host who is live taps on "all" without reading, that leaves out what may
   just as well be something else: a donkey is no monkey.
   ==================================================================== */

import { ArrowRight, Check, Combine, X } from "lucide-react";
import { useI18n } from "../../i18n/I18nProvider.jsx";
import "../../i18n/show/survey.js";
import Glide from "../Glide.jsx";
import { Button, FOCUS, IconButton } from "../ui.jsx";
import { useClickGuard } from "../useClickGuard.js";

/**
 * @param {object} props
 * @param {{from: object, into: object, sure: boolean}[]} props.pairs `openSurvey().suggestions()`
 * @param {(change: (survey: object) => void) => void} props.edit Does something to the answers.
 */
export default function SurveySame({ pairs, edit }) {
  const { t } = useI18n();
  // (a double click on "all" must not say yes to the donkey that comes up in its place)
  const guard = useClickGuard(pairs.map(({ from, into }) => `${from.key} ${into.key}`).join());
  const sure = pairs.filter((pair) => pair.sure);
  const maybe = pairs.filter((pair) => !pair.sure);

  const row = ({ from, into }) => (
    <div key={from.key} className="qn-pop flex shrink-0 items-center gap-0.5">
      <button
        aria-label={t("survey.mergeTwo", { a: from.said, b: into.said })}
        onClick={() => edit((survey) => survey.merge(from.key, into.key))}
        className={`flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-stone-200 px-3 py-2 text-left text-sm transition duration-200 hover:border-indigo-400 hover:bg-indigo-50 active:scale-[0.98] dark:border-stone-700 dark:hover:border-indigo-500/50 dark:hover:bg-indigo-500/10 ${FOCUS}`}
      >
        <span className="truncate text-stone-600 dark:text-stone-300">{from.said}</span>
        <ArrowRight size={14} className="shrink-0 text-stone-400 dark:text-stone-500" />
        <span className="truncate font-semibold">{into.said}</span>
      </button>
      <IconButton
        label={t("survey.notSame", { a: from.said, b: into.said })}
        onClick={() => edit((survey) => survey.keepApart(from.key, into.key))}
      >
        <X size={15} />
      </IconButton>
    </div>
  );

  return (
    <div onClickCapture={guard} className="flex h-full min-h-0 flex-col">
      <h4 className="mb-3 shrink-0 text-sm font-semibold">
        {t(maybe.length && !sure.length ? "survey.maybe" : "survey.same")}
      </h4>
      {sure.length > 1 && (
        <Button
          variant="accent"
          className="mb-2.5 shrink-0 px-3 py-2"
          onClick={() => edit((survey) => survey.mergeAll(sure))}
        >
          <Combine size={16} /> {t("survey.mergeAll", { n: sure.length })}
        </Button>
      )}
      <Glide className="qn-scroll -mx-1.5 flex min-h-0 flex-col gap-1.5 px-1.5 py-0.5 md:flex-1 md:overflow-y-auto">
        {sure.map(row)}
        {sure.length > 0 && maybe.length > 0 && (
          <h4 key="maybe" className="my-1.5 shrink-0 text-sm font-semibold">
            {t("survey.maybe")}
          </h4>
        )}
        {maybe.map(row)}
        {!pairs.length && (
          <p key="none" className="qn-arrive flex items-center gap-2 text-sm text-stone-500 dark:text-stone-400">
            <Check size={16} className="shrink-0 text-emerald-600 dark:text-emerald-400" /> {t("survey.sameNone")}
          </p>
        )}
      </Glide>
    </div>
  );
}
