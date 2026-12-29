/* ====================================================================
   WHICH QUIZ IT IS TO BE
   --------------------------------------------------------------------
   Each one says how long it takes the way it would be played now. A new one
   comes out of a file or from an AI, and nobody who plays along gets to see
   an answer on the way.
   ==================================================================== */

import { useEffect, useRef, useState } from "react";
import { Check, ListChecks, Sparkles, Upload } from "lucide-react";
import { useI18n } from "../../../i18n/I18nProvider.jsx";
import { newsOf, readQuiz } from "../../../lib/readQuiz.js";
import { rundownOf } from "../../../lib/stream/rundown.js";
import Modal from "../../Modal.jsx";
import { QuizEmblem } from "../../kit.jsx";
import { FOCUS } from "../../ui.jsx";
import Marks from "./Marks.jsx";
import { HOW, counted } from "./looks.js";
import { Notice, Press } from "./pieces.jsx";

/** @param {{studio: object, onAi: () => void, onClose: () => void}} props `onAi` = an AI is to make one */
export default function WhichQuiz({ studio, onAi, onClose }) {
  const { t, lang } = useI18n();
  const { quizzes, quiz, settings, set, take } = studio;
  const chosen = useRef(null);
  const file = useRef(null);
  const [news, setNews] = useState(""); // what is wrong with a file, or missing in it
  useEffect(() => void chosen.current.scrollIntoView({ block: "center" }), [quiz.id]);

  const load = async ({ target }) => {
    const [picked] = target.files;
    target.value = "";
    if (!picked) return;
    const text = await picked.text().catch(() => "");
    const missing = take(text) ? newsOf(readQuiz(text, lang), t, lang) : t("home.importError");
    if (missing) setNews(missing);
    else onClose();
  };

  return (
    <Modal
      title={t("show.studio.quiz.pick")}
      icon={ListChecks}
      onClose={onClose}
      className="max-w-xl"
      foot={
        <div className="flex w-full flex-wrap justify-end gap-2">
          <div role="alert" className="w-full">
            {news && <Notice>{news}</Notice>}
          </div>
          <Press onClick={() => file.current.click()}>
            <Upload size={16} /> {t("show.studio.quiz.file")}
          </Press>
          <input ref={file} type="file" accept=".json,.txt" className="hidden" onChange={load} />
          <Press onClick={onAi}>
            <Sparkles size={16} /> {t("show.studio.quiz.ai")}
          </Press>
        </div>
      }
    >
      <div className="flex flex-col gap-2">
        {quizzes.map((one, n) => {
          const on = one.id === quiz.id;
          const { many, minutes } = rundownOf(one, settings);
          return (
            <button
              key={one.id}
              ref={on ? chosen : null}
              type="button"
              aria-pressed={on}
              onClick={() => {
                set({ quizId: one.id });
                onClose();
              }}
              className={`flex items-center gap-3.5 rounded-xl border-2 px-3 py-2 text-left transition-[border-color,background-color,translate] duration-200 motion-safe:hover:translate-x-1 ${FOCUS} ${
                on
                  ? "border-indigo-600 bg-indigo-50 dark:border-indigo-400 dark:bg-indigo-500/15"
                  : "border-stone-200 hover:border-stone-400 dark:border-stone-700 dark:hover:border-stone-500"
              }`}
            >
              <span className="size-12 shrink-0">
                <QuizEmblem n={n} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="line-clamp-2 font-semibold leading-snug wrap-anywhere">{one.title}</span>
                <span className={`mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 ${HOW}`}>
                  {counted(t, "show.studio.quiz.facts", many, { m: minutes })}
                  <Marks quiz={one} played={settings.played} />
                </span>
              </span>
              {on && <Check size={20} strokeWidth={3} className="shrink-0 text-indigo-600 dark:text-indigo-400" />}
            </button>
          );
        })}
      </div>
    </Modal>
  );
}
