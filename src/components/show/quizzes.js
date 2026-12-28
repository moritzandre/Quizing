/* ====================================================================
   THE QUIZZES TO CHOOSE FROM IN THE STUDIO
   --------------------------------------------------------------------
   Everything this browser has, and in front of it the one that is made for
   a first show with a chat. In a living room it would be out of place, so
   nobody else gets to see it, or has to load it.
   ==================================================================== */

import { useMemo } from "react";
import { STREAM_QUIZZES } from "../../data/streamQuiz.js";
import { useI18n } from "../../i18n/I18nProvider.jsx";

/**
 * @param {object[]} quizzes what the home screen lists
 * @returns {object[]}
 */
export function useShowQuizzes(quizzes) {
  const { lang } = useI18n();
  return useMemo(() => [STREAM_QUIZZES[lang], ...quizzes], [lang, quizzes]);
}
