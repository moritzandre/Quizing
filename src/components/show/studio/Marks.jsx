/* ====================================================================
   MARKS: what else decides whether a quiz is the right one for tonight
   --------------------------------------------------------------------
   That it is in another language than this page, and that the chat has
   played it already, and when.
   ==================================================================== */

import { useMemo } from "react";
import { useI18n } from "../../../i18n/I18nProvider.jsx";
import { shortDay } from "../../../lib/stream/days.js";
import { languageOf } from "../../../lib/stream/language.js";

/** @param {{quiz: object, played: Record<string, string>}} props `played` as it is in the studio's settings */
export default function Marks({ quiz, played }) {
  const { t, lang } = useI18n();
  const speaks = useMemo(() => languageOf(quiz), [quiz]);
  const day = played[quiz.id];
  const marks = [
    speaks && speaks !== lang && new Intl.DisplayNames([lang], { type: "language" }).of(speaks),
    day && t("show.studio.quiz.played", { day: shortDay(day, lang) }),
  ];
  return marks.filter(Boolean).map((mark) => (
    <span
      key={mark}
      className="rounded-md bg-stone-200/80 px-1.5 py-0.5 text-xs font-medium text-stone-700 dark:bg-stone-700 dark:text-stone-200"
    >
      {mark}
    </span>
  ));
}
