/* ====================================================================
   SURVEY ONCE — what only one person has said
   --------------------------------------------------------------------
   The host has a minute to fill, and nothing is as much fun to read out as
   the answer that nobody else would have thought of. They come a handful at
   a time and stay long enough to be read, however fast the chat is.
   ==================================================================== */

import { useState } from "react";
import { useI18n } from "../../i18n/I18nProvider.jsx";
import "../../i18n/show/survey.js";

const HANDFUL = 6;
/** So long (s) they stay. */
const STAY = 5;

/**
 * @param {object} props
 * @param {object} props.survey `openSurvey()`
 * @param {number} props.left The seconds on the clock.
 */
export default function SurveyOnce({ survey, left }) {
  const { t } = useI18n();
  const turn = Math.ceil(left / STAY);
  const [now, setNow] = useState(() => ({ turn, answers: survey.once(HANDFUL) }));
  if (now.turn !== turn) setNow({ turn, answers: survey.once(HANDFUL) });
  // … but not a moment longer than a moderator lets them.
  const known = new Set(survey.groups().map((g) => g.key));
  const answers = now.answers.filter(({ key }) => known.has(key));
  if (!answers.length) return null;
  return (
    <div>
      <p className="mb-1.5 text-xs font-medium text-stone-500 dark:text-stone-400">{t("survey.once")}</p>
      <div key={now.turn} className="qn-stagger flex max-h-32 flex-wrap gap-1.5 overflow-hidden">
        {answers.map(({ key, said }) => (
          <span
            key={key}
            className="max-w-full truncate rounded-full bg-stone-100 px-3 py-1.5 text-sm font-medium text-stone-700 dark:bg-stone-800 dark:text-stone-200"
          >
            {said}
          </span>
        ))}
      </div>
    </div>
  );
}
