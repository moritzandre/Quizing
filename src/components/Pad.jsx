/* ====================================================================
   PAD — what a player answers with
   --------------------------------------------------------------------
   Whatever the host's question asks for: the buzzer, options, a number, a
   text, a place on the map, a point on a scale. It says who was faster and
   who has to sit out. While nothing is asked, there is something else in
   its place (`children`). What has been answered is kept in useAnswer.js.
   ==================================================================== */

import { Check, Hash, Keyboard, ListChecks, Loader2, MapPin, SlidersHorizontal, X, Zap } from "lucide-react";
import { FOCUS, ON_SCENE, PLATE, SCENE_PLATE, inputCls, cardCls, Button, Avatar, Words } from "./ui.jsx";
import { useAnswer } from "./useAnswer.js";
import Swap from "./Swap.jsx";
import LeafletMap from "./LeafletMap.jsx";
import { useI18n } from "../i18n/I18nProvider.jsx";
import { BigBuzzer, FirstBadge } from "./kit.jsx";
import NumberField from "./NumberField.jsx";

/**
 * @param {object} props
 * @param {?object} props.state What the host says to everybody who answers (lib/roomState.js); null = not heard yet.
 * @param {string} props.deviceId
 * @param {{id?: string, name: string, color?: string, emoji?: string}} props.me Who answers here; `id` is theirs in
 *   `state.scores`.
 * @param {{buzz: Function, sendPin: Function, sendAnswer: Function}} props.on
 * @param {boolean} [props.late] What was said last is still on its way to the host.
 * @param {boolean} [props.open] false = there is nothing to answer here yet, whatever the host asks.
 * @param {string} props.id The name of what is there while nothing is asked: a new one flies in.
 * @param {string} [props.className]
 * @param {import("react").ReactNode} props.children
 */
export default function Pad({ state, deviceId, me, on, late = false, open = true, id, className, children }) {
  const { t } = useI18n();
  const mine = useAnswer({ state, deviceId, me, on });
  const { phase, qKey, asked, options, turn, faster, ours, myPin, pinSent, answer, answerSent, edit, pick } = mine;
  const letters = ["A", "B", "C", "D", "E", "F"];

  // ---- shared fragments ----
  /** What to do here, on a plate over the scenery, and whether it pays to be quick. */
  const task = (Icon, text) => (
    <div className="mb-3 flex shrink-0 flex-wrap items-center gap-1.5">
      <p className={`flex items-center gap-2 text-sm font-medium ${PLATE}`}>
        <Icon size={16} className="shrink-0" /> {text}
      </p>
      {mine.quick && !answerSent && (
        <p className={`qn-pop flex items-center gap-1 text-sm font-semibold ${PLATE}`}>
          <Zap size={15} className="shrink-0 fill-amber-400 text-amber-500" /> {t("join.quick")}
        </p>
      )}
    </div>
  );
  /** Our answer hasn't got through to the host yet. */
  const underWay = (
    <>
      <Loader2 size={15} className="mr-1.5 inline animate-spin" />
      {t("join.underWay")}
    </>
  );
  /** Whether our answer has been sent. */
  const sentNote = (sent, yes, no) => (
    <p
      key={`${sent}-${late}`}
      className={`mt-3 shrink-0 text-center text-sm ${
        !sent
          ? "text-stone-600 dark:text-stone-200"
          : `qn-pop font-semibold ${late ? "text-amber-700 dark:text-amber-300" : "text-emerald-700 dark:text-emerald-300"}`
      } ${SCENE_PLATE}`}
    >
      {!sent ? no : late ? underWay : yes}
    </p>
  );
  const submitButton = (disabled, onClick) =>
    answerSent ? (
      <p
        key={late}
        className={`qn-pop mt-4 rounded-lg px-4 py-3.5 text-center text-base font-semibold ${
          late
            ? "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"
            : "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
        }`}
      >
        {late ? underWay : t("join.submitted")}
      </p>
    ) : (
      <Button
        type={onClick ? "button" : "submit"}
        variant="accent"
        className="mt-4 w-full px-6 py-3.5 text-base"
        disabled={disabled}
        onClick={onClick}
      >
        {t("join.submit")}
      </Button>
    );
  /** Something to type; `value` is what would be sent (null = nothing to send yet). */
  const typed = (Icon, text, value, input) => {
    const send = (e) => {
      e.preventDefault();
      if (value != null) pick(value);
    };
    return (
      <div className="my-auto py-2">
        {task(Icon, text)}
        <form className={`${cardCls} p-4`} onSubmit={send}>
          {input}
          {submitButton(value == null)}
        </form>
      </div>
    );
  };

  // ---- what the host's question asks of us ----
  const asks = {
    buzz: () =>
      turn === "mine" ? (
        <div className="m-auto py-2 text-center">
          <FirstBadge />
          <h2 className="qn-headline text-3xl font-bold">
            <Words text={t("join.youreInFirst")} />
          </h2>
          <p className={`mt-2 ${ON_SCENE}`}>{t("join.answerOutLoud")}</p>
        </div>
      ) : turn === "theirs" ? (
        <div className="m-auto py-2 text-center">
          {faster && (
            <div className="qn-float mb-4">
              <Avatar color={faster.color} emoji={faster.emoji} name={faster.name} size={104} className="qn-hop" />
            </div>
          )}
          <h2 className="qn-headline text-2xl font-bold">
            <Words
              text={
                ours
                  ? t("join.teamFirst")
                  : faster
                    ? t("join.fasterName", { name: faster.name })
                    : t("join.someoneBuzzed")
              }
            />
          </h2>
          <p className={`mt-2 text-sm ${ON_SCENE}`}>{t(ours ? "join.answerOutLoud" : "join.waitNext")}</p>
        </div>
      ) : turn === "out" ? (
        <div className="m-auto py-2 text-center">
          <div className="qn-shake relative mx-auto mb-4 w-fit">
            <Avatar color={me.color} emoji={me.emoji} name={me.name} size={104} className="opacity-60 grayscale" />
            <span className="absolute -bottom-2 -right-3 rounded-full border-4 border-white bg-red-600 p-1.5 text-white dark:border-stone-900">
              <X size={26} strokeWidth={4} />
            </span>
          </div>
          <h2 className="qn-headline text-2xl font-bold">
            <Words text={t("join.wasWrong")} />
          </h2>
          <p className={`mt-2 text-sm ${ON_SCENE}`}>
            {t("join.othersTry")}
            {mine.retry && ` ${t("join.backSoon")}`}
          </p>
        </div>
      ) : (
        <div className="m-auto py-2">
          <BigBuzzer color={me.color} label={t("join.buzz")} onClick={mine.buzz} />
        </div>
      ),
    map: () => (
      <>
        {task(MapPin, t("join.tapMap"))}
        <div className="min-h-0 flex-1">
          <LeafletMap
            key={`${qKey}-${asked}`}
            answer={myPin ? { lat: myPin.lat, lng: myPin.lng, label: me.name } : undefined}
            onPick={mine.placePin}
            tileLayer={mine.mapTile}
            className="h-full w-full"
          />
        </div>
        {sentNote(pinSent, t("join.pinSent"), t("join.noPin"))}
      </>
    ),
    choice: () => (
      <div className="my-auto py-2">
        {task(ListChecks, t("join.tapAnswer"))}
        <div className="qn-stagger grid gap-2.5" style={{ "--after": "0.15s" }}>
          {options.map((opt, oi) => {
            const selected = answer === oi;
            return (
              <button
                key={oi}
                onClick={() => pick(oi)}
                className={`flex items-center gap-3 rounded-2xl border-2 px-4 py-4 text-left text-lg font-medium transition duration-300 ease-spring active:scale-95 ${FOCUS} ${
                  selected
                    ? "scale-[1.03] border-indigo-500 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-500/10 dark:text-indigo-100"
                    : "border-stone-200 bg-white text-stone-800 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
                }`}
              >
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg font-pixel text-xs transition-colors ${
                    selected
                      ? "bg-indigo-600 text-white"
                      : "bg-stone-100 text-stone-500 dark:bg-stone-700 dark:text-stone-200"
                  }`}
                >
                  {letters[oi]}
                </span>
                <span className="min-w-0 flex-1">{opt}</span>
                {selected && <Check size={20} className="qn-pop shrink-0" />}
              </button>
            );
          })}
        </div>
        {sentNote(answerSent, t("join.submitted"), t("join.tapAnswer"))}
      </div>
    ),
    number: () =>
      typed(
        Hash,
        t("join.enterNumber"),
        answer,
        <NumberField phone value={answer} onChange={edit} placeholder="0" aria-label={t("join.enterNumber")} />,
      ),
    text: () =>
      typed(
        Keyboard,
        t("join.typeAnswer"),
        String(answer ?? "").trim() || null,
        <input
          type="text"
          autoComplete="off"
          autoCapitalize="none"
          placeholder="…"
          aria-label={t("join.typeAnswer")}
          className={`${inputCls} text-center text-2xl font-bold`}
          value={answer ?? ""}
          onChange={(e) => edit(e.target.value)}
        />,
      ),
    slider: () => (
      <div className="my-auto py-2">
        {task(SlidersHorizontal, t("join.slideGuess"))}
        <div className={`${cardCls} p-4`}>
          <div className="mb-2 flex items-center justify-between gap-3 text-sm font-semibold text-stone-600 dark:text-stone-300">
            <span className="min-w-0 flex-1 truncate text-left">◂ {options[0] || ""}</span>
            <span className="min-w-0 flex-1 truncate text-right">{options[1] || ""} ▸</span>
          </div>
          <input
            type="range"
            min="0"
            max="100"
            step="1"
            className="w-full accent-violet-500"
            value={answer ?? 50}
            onChange={(e) => edit(+e.target.value)}
          />
          <p className="mt-2 text-center text-3xl font-bold tabular-nums text-violet-600 dark:text-violet-400">
            {answer ?? 50}
          </p>
          {submitButton(false, () => pick(answer ?? 50))}
        </div>
      </div>
    ),
  };

  const ask = open && asks[phase];
  return (
    <Swap id={ask ? `${phase}-${qKey}-${asked}-${turn}` : id} className={className}>
      {ask ? ask() : children}
    </Swap>
  );
}
