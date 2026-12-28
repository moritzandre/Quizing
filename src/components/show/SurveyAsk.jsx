/* ====================================================================
   SURVEY ASK — the question for the chat: one of your own, or an idea
   ==================================================================== */

import { surveyIdeas } from "../../data/surveyIdeas.js";
import { translate } from "../../i18n/strings.js";
import { useI18n } from "../../i18n/I18nProvider.jsx";
import "../../i18n/show/survey.js";
import { FOCUS, inputCls } from "../ui.jsx";

/** What is longer gets too small for the picture (SurveyCard.jsx) on a phone. */
const LONGEST = 90;

const labelCls = "mb-1.5 block text-xs font-medium text-stone-500 dark:text-stone-400";

/**
 * @param {object} props
 * @param {string} props.id Of the form, for the button that sends it.
 * @param {string} props.question
 * @param {(question: string) => void} props.onQuestion
 * @param {() => void} props.onAsk
 * @param {string} props.lang The language of the chat.
 */
export default function SurveyAsk({ id, question, onQuestion, onAsk, lang }) {
  const { t } = useI18n();
  return (
    <form
      id={id}
      className="qn-stagger space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        onAsk();
      }}
    >
      <p className="text-sm text-stone-600 dark:text-stone-300">{t("survey.intro")}</p>
      <label className="block">
        <span className={labelCls}>{t("survey.question")}</span>
        <input
          autoFocus={matchMedia("(pointer: fine)").matches} // on a phone, the keyboard would lie on the ideas
          value={question}
          onChange={(e) => onQuestion(e.target.value)}
          maxLength={LONGEST}
          placeholder={translate(lang, "survey.placeholder")}
          className={`${inputCls} px-3.5 py-2.5 text-lg font-semibold`}
        />
      </label>
      <div>
        <p className={labelCls}>{t("survey.ideas")}</p>
        <div className="flex flex-wrap gap-2">
          {surveyIdeas(lang).map((idea) => (
            <button
              key={idea}
              type="button"
              aria-pressed={question === idea}
              onClick={() => onQuestion(idea)}
              className={`rounded-full border px-3 py-1.5 text-left text-sm font-medium transition duration-300 ease-spring active:scale-95 ${FOCUS} ${
                question === idea
                  ? "border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-200"
                  : "border-stone-200 text-stone-700 hover:border-indigo-400 hover:bg-indigo-50 dark:border-stone-700 dark:text-stone-200 dark:hover:border-indigo-500/50 dark:hover:bg-indigo-500/10"
              }`}
            >
              {idea}
            </button>
          ))}
        </div>
      </div>
    </form>
  );
}
