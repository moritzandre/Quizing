/* ====================================================================
   SURVEY SETTINGS — how big the board gets, what an answer is worth, and
   what has been left out of it
   --------------------------------------------------------------------
   What was left out only shows when somebody asks for it: there are rude
   words in it, and the host's screen may be in the picture right now.
   ==================================================================== */

import { useState } from "react";
import { ChevronDown, EyeOff } from "lucide-react";
import { useI18n } from "../../i18n/I18nProvider.jsx";
import "../../i18n/show/survey.js";
import Glide from "../Glide.jsx";
import { FOCUS } from "../ui.jsx";
import { useClickGuard } from "../useClickGuard.js";
import SurveyChoice from "./SurveyChoice.jsx";

const PLACES = [5, 6, 7, 8, 9, 10];
const POINTS = [1, 5, 10, 20];

/**
 * @param {object} props
 * @param {object[]} props.groups `openSurvey().groups()`
 * @param {number} props.places
 * @param {(places: number) => void} props.onPlaces
 * @param {number} props.points
 * @param {(points: number) => void} props.onPoints
 * @param {(change: (survey: object) => void) => void} props.edit Does something to the answers.
 */
export default function SurveySettings({ groups, places, onPlaces, points, onPoints, edit }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const out = groups.filter((g) => g.hidden);
  const guard = useClickGuard(out.map((g) => g.key).join()); // (a double click takes in one rude word, not the next one, too)
  const last = groups.filter((g) => !g.hidden)[places - 1]?.people ?? 0;
  return (
    <div className="space-y-2.5 border-t border-stone-200 pt-3 dark:border-stone-700">
      {out.length > 0 && (
        <div>
          <button
            aria-expanded={open}
            onClick={() => setOpen(!open)}
            className={`-mx-1.5 flex w-[calc(100%+0.75rem)] items-center gap-2 rounded-lg px-1.5 py-1 text-left text-sm font-medium text-stone-600 transition hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800 ${FOCUS}`}
          >
            <EyeOff size={15} className="shrink-0" />
            {t("survey.leftOut", { n: out.length })}
            <ChevronDown
              size={16}
              className={`ml-auto shrink-0 transition-transform duration-300 ${open ? "rotate-180" : ""}`}
            />
          </button>
          {!open && out.some((g) => g.filtered && g.people > last) && (
            <p className="mt-0.5 text-xs font-medium text-amber-700 dark:text-amber-300">{t("survey.leftOutBig")}</p>
          )}
          {open && (
            <div onClickCapture={guard} className="qn-arrive">
              <p className="mb-2 mt-0.5 text-xs text-stone-500 dark:text-stone-400">{t("survey.leftOutHint")}</p>
              <Glide className="qn-scroll flex max-h-28 flex-wrap gap-1.5 overflow-y-auto py-0.5">
                {out.map(({ key, said, people }) => (
                  <button
                    key={key}
                    aria-label={t("survey.restore", { name: said })}
                    onClick={() => edit((survey) => survey.restore(key))}
                    className={`inline-flex max-w-full items-center gap-1.5 rounded-full border border-stone-200 px-2.5 py-1.5 text-xs font-medium text-stone-700 transition hover:border-indigo-400 hover:bg-indigo-50 active:scale-95 dark:border-stone-700 dark:text-stone-200 dark:hover:border-indigo-500/50 dark:hover:bg-indigo-500/10 ${FOCUS}`}
                  >
                    <span className="truncate">{said}</span>
                    <span className="tabular-nums text-stone-500 dark:text-stone-400">{people}</span>
                  </button>
                ))}
              </Glide>
            </div>
          )}
        </div>
      )}
      <SurveyChoice label={t("survey.places")} numbers={PLACES} value={places} onChange={onPlaces} />
      <SurveyChoice label={t("survey.points")} numbers={POINTS} value={points} onChange={onPoints} />
    </div>
  );
}
