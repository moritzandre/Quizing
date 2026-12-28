/* ====================================================================
   THE REMOTE: the scores, and the points to give or take
   ==================================================================== */

import { Minus, Plus, X } from "lucide-react";
import { useI18n } from "../../i18n/I18nProvider.jsx";
import Glide from "../Glide.jsx";
import { AnimatedNumber, Avatar, FOCUS, PLATE, ScoreGain } from "../ui.jsx";
import Step from "./Step.jsx";

/** Of a row: its box, the name, what can be pressed, and of that the smallest steps. */
const LOOKS = {
  usual: { row: "", name: "truncate", buttons: "contents", step: "p-2" },
  // (the points to give appear between the score, which slides aside, and the small steps, which stay where they are)
  tight: {
    row: "@max-[22rem]:flex-wrap",
    name: "line-clamp-2 leading-[1.15] wrap-break-word",
    buttons: "contents @max-[22rem]:flex @max-[22rem]:w-full @max-[22rem]:justify-end @max-[22rem]:gap-2",
    step: "order-1 p-2",
  },
};

/**
 * A line and a list, for a parent that puts them below one another.
 * @param {object} props
 * @param {object} props.remote What useRemote returns.
 * @param {boolean} [props.tight] There may be little room for long names: "Chat von Mara" takes two lines rather than
 *   being cut off just before it says whose chat it is, and in a very narrow box the buttons have a line of their own.
 */
export default function Scores({ remote, tight = false }) {
  const { t } = useI18n();
  const { now, awarding, asking, revealed, value, players, buzzer, out, sendCtrl } = remote;
  const looks = LOOKS[tight ? "tight" : "usual"];
  const Row = tight ? Glide : "div";
  return (
    <>
      <div className="mb-2 mt-5 flex min-h-9 items-center justify-between gap-2">
        <p className={`text-sm font-medium ${PLATE}`}>{awarding ? t("host.award", { n: value }) : t("host.scores")}</p>
        {awarding && now?.allowNegative && (
          <div className="inline-flex shrink-0 overflow-hidden rounded-lg border border-stone-300 bg-white text-sm font-semibold dark:border-stone-600 dark:bg-stone-900">
            <button
              onClick={() => sendCtrl("sign", { sign: 1 })}
              className="px-3 py-1.5 text-emerald-600 dark:text-emerald-400"
            >
              +{value}
            </button>
            <button
              onClick={() => sendCtrl("sign", { sign: -1 })}
              className="px-3 py-1.5 text-red-600 dark:text-red-400"
            >
              −{value}
            </button>
          </div>
        )}
      </div>
      <Glide className={`qn-stagger flex flex-col gap-1.5${tight ? " @container" : ""}`}>
        {players.map((s) => (
          <Row
            key={s.id}
            className={`relative flex items-center gap-2 rounded-xl border px-2.5 py-2 transition-colors duration-500 ${looks.row} ${
              buzzer?.id === s.id
                ? "border-indigo-400 bg-indigo-50 dark:border-indigo-400/70 dark:bg-indigo-500/10"
                : "border-stone-200 bg-white dark:border-stone-700 dark:bg-stone-900"
            }`}
          >
            <Avatar
              key={s.score}
              color={s.color}
              emoji={s.emoji}
              name={s.name}
              size={28}
              className={s.score ? "qn-hop" : ""}
            />
            <span className={`min-w-0 flex-1 text-sm font-semibold ${looks.name}`}>
              {s.name}
              {/* wrong just now: the others may try */}
              {asking && !revealed && out.includes(s.id) && (
                <X size={16} strokeWidth={4} className="qn-pop ml-1 inline text-red-500" />
              )}
            </span>
            <AnimatedNumber value={s.score} pop className="min-w-7 shrink-0 text-center font-pixel text-sm" />
            <ScoreGain value={s.score} className="-top-1 left-1/2 text-base" />
            <div className={looks.buttons}>
              {/* fine tweak ±1 */}
              <Step label="-1" className={looks.step} onClick={() => sendCtrl("adjust", { id: s.id, delta: -1 })}>
                <Minus size={14} />
              </Step>
              <Step label="+1" className={looks.step} onClick={() => sendCtrl("adjust", { id: s.id, delta: 1 })}>
                <Plus size={14} />
              </Step>
              {/* take / give the round's points */}
              {awarding &&
                [-value, value].map((delta) => (
                  <button
                    key={delta < 0 ? "take" : "give"}
                    onClick={() => sendCtrl("adjust", { id: s.id, delta })}
                    aria-label={`${delta < 0 ? "-" : "+"}${value}`}
                    className={`qn-pop shrink-0 rounded-lg px-2.5 py-1.5 text-sm font-bold text-white transition duration-200 ease-spring active:scale-75 ${
                      delta < 0 ? "bg-red-600" : "bg-emerald-600"
                    } ${FOCUS}`}
                  >
                    {delta < 0 ? "−" : "+"}
                    {value}
                  </button>
                ))}
            </div>
          </Row>
        ))}
      </Glide>
    </>
  );
}
