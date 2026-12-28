/* ====================================================================
   ASK YOUR CHAT — the host's dialog
   --------------------------------------------------------------------
   A question for the chat, a minute of answers, a few taps to tidy them up,
   and there is a round for the quiz: "What did my chat say?" The host is
   live all the while, so there is only one thing to do at a time, the button
   that leads on is always in the same place, and nothing can go wrong for
   good: every step can be undone, and nobody's answers are thrown away
   without a question.

   The dialog doesn't know where the chat comes from or what happens to the
   round. It only gets hold of messages (`listen`), says what the audience is
   to see (`onAsk`, for SurveyCard.jsx), and hands over what comes out.
   ==================================================================== */

import { useId, useState } from "react";
import { Check, Hourglass, ListOrdered, Megaphone, MessagesSquare, RotateCcw, TimerReset, Undo2 } from "lucide-react";
import { madeUpAnswers } from "../../data/surveyIdeas.js";
import { fmtClock } from "../../lib/model.js";
import { toRound } from "../../lib/stream/survey.js";
import { translate } from "../../i18n/strings.js";
import { useI18n } from "../../i18n/I18nProvider.jsx";
import "../../i18n/show/survey.js";
import Modal from "../Modal.jsx";
import Swap from "../Swap.jsx";
import { AnimatedNumber, Button } from "../ui.jsx";
import { useClickGuard } from "../useClickGuard.js";
import SurveyAnswers from "./SurveyAnswers.jsx";
import SurveyAsk from "./SurveyAsk.jsx";
import SurveyCard from "./SurveyCard.jsx";
import SurveyChoice from "./SurveyChoice.jsx";
import SurveyOnce from "./SurveyOnce.jsx";
import SurveySame from "./SurveySame.jsx";
import SurveySettings from "./SurveySettings.jsx";
import { useSurvey } from "./useSurvey.js";

/** So long (s) the chat may have. */
const SECONDS = [30, 60, 90];
/** So many places the board has, if the host doesn't say anything else. */
const [LEAST, MOST] = [5, 8];

/** The clock, and how many have answered: what a host wants to know while talking. */
function Going({ left, people }) {
  const { t } = useI18n();
  return (
    <div className="flex min-h-10 items-center justify-between gap-3 leading-tight">
      {left > 0 ? (
        <span
          key={left <= 10 ? left : "calm"}
          className={`inline-flex items-center gap-2 text-3xl font-bold tabular-nums ${
            left <= 10 ? "qn-beat text-red-600 dark:text-red-400" : ""
          }`}
        >
          <TimerReset size={24} strokeWidth={2.4} /> {fmtClock(left)}
        </span>
      ) : (
        <span className="qn-arrive inline-flex items-center gap-2 text-sm font-semibold">
          <Hourglass size={18} className="qn-float shrink-0" /> {t("survey.late")}
        </span>
      )}
      {people > 0 && (
        <span className="flex items-center gap-2 text-sm font-medium text-stone-600 max-sm:max-w-40 dark:text-stone-300">
          <AnimatedNumber
            value={people}
            pop
            className="font-pixel text-lg tabular-nums text-stone-900 dark:text-white"
          />
          {t(people === 1 ? "survey.person" : "survey.people")}
        </span>
      )}
    </div>
  );
}

/**
 * @param {object} props
 * @param {(fn: (message: object) => void) => () => void} props.listen Hands `fn` every message of the chat, as
 *   `openChat` reads them (user, text, words, key, bot); returns what ends that.
 * @param {(fn: (what: {user?: string, key?: string, channel?: string}) => void) => () => void} props.removed The same
 *   for what a moderator takes back.
 * @param {(question: ?string, now?: {seconds: number, left: number, people: number}) => void} props.onAsk What the
 *   audience is to see, once a second: the props of a SurveyCard. `left` 0 = thank you; null = nothing more.
 * @param {(round: object) => void} props.onRound The finished round, of the type `toplist`.
 * @param {() => void} props.onClose It is over, also right after `onRound`.
 * @param {string} [props.lang] The language of the chat, if it isn't the one of the page.
 * @param {string} [props.words] The host's own list of words that nobody is to see anywhere (`settings.words` of the
 *   studio): answers with one of them are dropped, they don't even show up in here.
 * @param {number} [props.late] So many seconds after the end, answers still count: the chat sees the clock late.
 * @param {(asked: object, truth: object) => void} [props.rehearse] Only in a rehearsal: `ask` of its made-up chat
 *   (rehearsal.js), whose viewers have to be told what is on their screens.
 */
export default function SurveyDialog({ listen, removed, onAsk, onRound, onClose, lang, words, late, rehearse }) {
  const { t, lang: own } = useI18n();
  const form = useId();
  const [question, setQuestion] = useState("");
  const [seconds, setSeconds] = useState(60);
  const [wanted, setWanted] = useState(null); // how many places the host wants
  const [points, setPoints] = useState(10);
  const [leaving, setLeaving] = useState(false);
  const run = useSurvey({ listen, removed, onAsk, words, late });
  const { step, survey, edit } = run;
  const guard = useClickGuard(`${step} ${leaving}`);

  const chat = lang ?? own; // what the audience reads, now and in the round
  const say = (key, vars) => translate(chat, key, vars);
  const text = question.trim();
  const groups = survey?.groups() ?? [];
  const people = survey?.people ?? 0;
  const open = groups.filter((g) => !g.hidden);
  const enough = open.length > 1;
  // What only one person has said can hardly be guessed: a small chat gets a short board.
  const shared = step === "tidy" ? open.filter((g) => g.people > 1).length : MOST;
  const places = wanted ?? Math.max(LEAST, Math.min(shared, MOST));

  const ask = () => {
    if (!text || !run.ready) return;
    run.start(text, seconds);
    rehearse?.({ phase: "text" }, { answers: madeUpAnswers(text, chat) });
  };
  const make = () => {
    const value = (n) => say(n === 1 ? "survey.valueOne" : "survey.valueMany", { n });
    onRound(toRound(survey, { title: say("survey.roundTitle"), question: run.question, places, points, value }));
    onClose();
  };

  const foot = {
    leaving: (
      <>
        <p className="mr-auto text-sm font-semibold max-sm:w-full">
          {t(people === 1 ? "survey.loseOne" : "survey.loseMany", { n: people })}
        </p>
        <Button variant="outline" onClick={() => setLeaving(false)}>
          {t("survey.goOn")}
        </Button>
        <Button variant="danger" onClick={onClose}>
          {t("survey.throwAway")}
        </Button>
      </>
    ),
    ask: (
      <Button type="submit" form={form} disabled={!text || !run.ready}>
        <Megaphone size={16} /> {t("survey.ask")}
      </Button>
    ),
    live: (
      <Button onClick={run.finish}>
        <Check size={16} /> {t(run.left > 0 ? "survey.enough" : "survey.tidyUp")}
      </Button>
    ),
    tidy: (
      <>
        {survey?.edits > 0 && (
          <Button variant="ghost" className="qn-pop mr-auto px-3" onClick={() => edit((s) => s.undo())}>
            <Undo2 size={16} /> {t("survey.undo")}
          </Button>
        )}
        {enough ? (
          <Button onClick={make} className="max-sm:[&>svg]:hidden">
            <ListOrdered size={16} /> {t("survey.make")}
          </Button>
        ) : (
          <Button onClick={run.again}>
            <RotateCcw size={16} /> {t("survey.again")}
          </Button>
        )}
      </>
    ),
  }[leaving ? "leaving" : step];

  return (
    <Modal
      title={run.question ?? t("survey.title")}
      icon={MessagesSquare}
      className="max-w-4xl"
      onClose={() => (people > 0 ? setLeaving(!leaving) : onClose())}
      foot={
        <div
          key={step} // (or "Ask again" becomes the button that sends the form while it is pressed, and sends it)
          onClickCapture={guard}
          className="flex w-full items-center justify-end gap-2 max-sm:flex-wrap"
        >
          {foot}
        </div>
      }
    >
      {/* (on its way out, the form gets bigger than the dialog, which must not begin to scroll because of that) */}
      <div
        onClickCapture={guard}
        className="grid gap-5 overflow-clip [overflow-clip-margin:0.25rem] md:h-[min(34rem,calc(90dvh-10rem))] md:grid-cols-[minmax(0,1fr)_20rem] md:grid-rows-[minmax(0,1fr)_auto]"
      >
        <Swap
          id={step === "ask" ? "ask" : "answers"}
          className="h-full"
          box="order-2 min-h-0 min-w-0 md:order-none md:row-span-2"
        >
          {step === "ask" ? (
            <SurveyAsk id={form} question={question} onQuestion={setQuestion} onAsk={ask} lang={chat} />
          ) : (
            <SurveyAnswers
              groups={groups}
              places={places}
              note={step === "tidy" ? !enough && t("survey.tooFew") : !people && t("survey.nobody")}
              edit={step === "tidy" ? edit : undefined}
            >
              {step === "live" ? (
                <Going left={run.left} people={people} />
              ) : (
                <h4 className="text-sm font-semibold">
                  {t("survey.board")}
                  <span className="ml-2.5 text-xs font-normal text-stone-500 dark:text-stone-400">
                    {t("survey.boardHint")}
                  </span>
                </h4>
              )}
            </SurveyAnswers>
          )}
        </Swap>
        {step === "tidy" ? (
          <>
            <div className="order-1 min-h-0 md:order-none">
              <SurveySame pairs={survey.suggestions(wanted ?? MOST)} edit={edit} />
            </div>
            <div className="order-3 md:order-none">
              <SurveySettings
                groups={groups}
                places={places}
                onPlaces={setWanted}
                points={points}
                onPoints={setPoints}
                edit={edit}
              />
            </div>
          </>
        ) : (
          <div className="order-3 flex flex-col gap-4 max-md:flex-col-reverse md:order-none">
            <div>
              <p className="mb-1.5 text-xs font-medium text-stone-500 dark:text-stone-400">{t("survey.preview")}</p>
              <div className="qn-app-bg relative aspect-video overflow-hidden rounded-xl border border-stone-200 dark:border-stone-700">
                <SurveyCard
                  question={run.question ?? (text || say("survey.placeholder"))}
                  seconds={run.seconds ?? seconds}
                  left={step === "ask" ? seconds : run.left}
                  people={people}
                  lang={chat}
                />
              </div>
            </div>
            {step === "ask" ? (
              <SurveyChoice
                label={t("survey.howLong")}
                numbers={SECONDS}
                say={(n) => t("survey.seconds", { n })}
                value={seconds}
                onChange={setSeconds}
              />
            ) : (
              <SurveyOnce survey={survey} left={run.left} />
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
