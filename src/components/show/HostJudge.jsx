/* ====================================================================
   RIGHT OR WRONG, WHEN THE HOST DOESN'T KNOW EITHER
   --------------------------------------------------------------------
   A host who plays along can't see the answer, but somebody has the buzzer:
   maybe the host, maybe a guest who has just said something. So it is typed,
   and the quiz compares. If it finds something else, that may still have been
   right in other words; then the host can have a look at the answer and
   decide, and is out of this question.
   ==================================================================== */

import { useState } from "react";
import { Check, Eye, X } from "lucide-react";
import { useI18n } from "../../i18n/I18nProvider.jsx";
import { isRight } from "../../lib/stream/votes.js";
import { Button, PLATE, inputCls } from "../ui.jsx";

/**
 * @param {object} props
 * @param {?string} props.name who has the buzzer; null = the host
 * @param {string} [props.said] what they have said, if that is known
 * @param {string[]} props.answers all that would be right, see `rightAnswers` (lib/stream/chatRound.js)
 * @param {boolean} props.peeked the host has looked at the answer
 * @param {() => void} props.onPeek
 * @param {(right: boolean) => void} props.onJudge
 */
export default function HostJudge({ name, said: heard = "", answers, peeked, onPeek, onJudge }) {
  const { t } = useI18n();
  const [said, setSaid] = useState(heard);
  const [missed, setMissed] = useState(false);
  const check = (e) => {
    e.preventDefault();
    if (!said.trim()) return;
    if (isRight(said, answers)) onJudge(true);
    else setMissed(true);
  };
  const wrong = (
    <Button type="button" variant="danger" className="px-4 py-2" onClick={() => onJudge(false)}>
      <X size={16} strokeWidth={3} /> {t("play.wrong")}
    </Button>
  );
  if (peeked)
    return (
      <span className="qn-pop inline-flex flex-wrap items-center justify-center gap-2">
        <span className={`text-base font-bold ${PLATE}`}>{t("show.game.answerIs", { answer: answers[0] ?? "—" })}</span>
        <Button variant="accent" className="px-4 py-2" onClick={() => onJudge(true)}>
          <Check size={16} strokeWidth={3} /> {t("play.right")}
        </Button>
        {wrong}
      </span>
    );
  const ask = name ? t("show.game.theirAnswer", { name }) : t("show.game.yourAnswer");
  return (
    <form onSubmit={check} className="qn-pop flex flex-wrap items-center justify-center gap-2">
      {answers.length > 0 && (
        <>
          <input
            autoFocus
            autoComplete="off"
            aria-label={ask}
            placeholder={ask}
            className={`${inputCls} w-64 px-3 py-2 text-base font-semibold`}
            value={said}
            onChange={(e) => {
              setSaid(e.target.value);
              setMissed(false);
            }}
          />
          {!missed && (
            <Button type="submit" variant="accent" className="px-4 py-2" disabled={!said.trim()}>
              {t("show.game.check")}
            </Button>
          )}
        </>
      )}
      {missed && <span className={`qn-shake text-sm font-semibold ${PLATE}`}>{t("show.game.notThat")}</span>}
      {missed && wrong}
      {(missed || !answers.length || name) && (
        <Button type="button" variant="outline" className="px-3 py-2" onClick={onPeek}>
          <Eye size={16} /> {t("show.game.peek")}
          <span className="text-xs font-normal opacity-75">({t("show.game.peekHint")})</span>
        </Button>
      )}
    </form>
  );
}
