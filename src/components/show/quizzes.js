/* ====================================================================
   THE QUIZZES TO CHOOSE FROM IN THE STUDIO
   --------------------------------------------------------------------
   Everything this browser has, and in front of it the ones that are made for
   a show with a chat, beginning with the one for the first show. In a living
   room they would be out of place, so nobody else gets to see them, or has to
   load them.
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
  return useMemo(() => [...STREAM_QUIZZES[lang], ...quizzes], [lang, quizzes]);
}
