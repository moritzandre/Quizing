/* ====================================================================
   THE REMOTE: what the others see right now, small
   --------------------------------------------------------------------
   The round that comes up, the question (so map rounds don't need the PC;
   no pins can be placed here), or that it's all over; and above it, how far
   the quiz has come, and the clock.
   ==================================================================== */

import { useI18n } from "../../i18n/I18nProvider.jsx";
import { useEdition } from "../EditionProvider.jsx";
import Glide from "../Glide.jsx";
import LiveClock from "../LiveClock.jsx";
import RoundBody from "../RoundBody.jsx";
import RoundRules from "../RoundRules.jsx";
import { counted } from "../show/counted.js";
import Swap from "../Swap.jsx";
import { Avatar, FOCUS, TYPES, Words, cardCls } from "../ui.jsx";

/** Rounds whose question is nothing but text need less room for it. */
const TEXT_ONLY = ["classic", "truefalse", "higherlower", "number", "typeit"];
/** Pictures and maps take all they get: on a wide page, what the answer and the buttons leave over. */
const PICTURES = ["image", "morph", "fusion", "map", "video", "clip"];
const heightOf = (type, revealed, wide) => {
  if (wide && PICTURES.includes(type)) return "h-[clamp(38vh,100vh-27.5rem,28rem)]";
  if (type === "toplist" && !revealed) return "h-[14vh]";
  return TEXT_ONLY.includes(type) ? "h-[24vh]" : "h-[38vh]";
};

/**
 * @param {object} props
 * @param {object} props.remote What useRemote returns.
 * @param {boolean} [props.wide] There is more room for it than on a phone.
 * @param {string} [props.lobby] What stands there as long as there is no game, if this isn't a living room,
 * @param {React.ReactNode} [props.how] and how the round is played that comes now.
 */
export default function Mirror({ remote, wide = false, lobby, how }) {
  const { t } = useI18n();
  const { edition } = useEdition();
  const { present, now, stage, type, qKey, revealed, review, asking, waiting, standings, sendCtrl } = remote;
  const roundLabel = type ? t(`round.${type}.label`) : "";
  const TypeIcon = type ? TYPES[type]?.icon : null;

  const mirror = asking ? (
    <RoundBody
      type={type}
      q={present.q}
      revealed={revealed}
      hintsShown={now?.hintsShown || 1}
      step={remote.step}
      morphProgress={remote.morphProgress}
      reveal={now?.reveal || null}
      transport={now?.transport || null}
      hostNow={remote.hostNow}
      compact
      qKey={qKey}
      whoknows={now?.whoknows || null}
      anythingle={now?.anythingle || null}
      toplist={now?.toplist || null}
      tally={now?.tally || null}
      review={review}
      players={standings}
      value={remote.value}
    />
  ) : stage === "end" ? (
    <h2 className="py-4 text-center text-2xl font-bold">
      <Words text={t("play.finalScores")} />
    </h2>
  ) : waiting ? (
    <div className="px-2 pb-2 pt-1 text-center">
      <h2 className="text-2xl font-bold tracking-tight">
        <Words text={present.quizTitle} />
      </h2>
      <p className="mt-1 text-sm text-stone-600 dark:text-stone-300">
        {stage === "lobby"
          ? (lobby ?? t("start.lobby"))
          : counted(t, "start.facts", present.total, { rounds: present.total, n: standings.length })}
      </p>
      <Glide className="mt-3 flex flex-wrap justify-center gap-2 xmas:gap-y-3 farm:gap-y-3">
        {standings.map((s) => (
          <span key={s.id} title={s.name} className="qn-pop inline-flex">
            <Avatar color={s.color} emoji={s.emoji} name={s.name} size={36} />
          </span>
        ))}
      </Glide>
    </div>
  ) : (
    <div className="px-2 pb-2 pt-1 text-center">
      <h2 className="text-2xl font-bold tracking-tight">
        <Words text={present.roundTitle || roundLabel} />
      </h2>
      {stage === "intro" &&
        type &&
        (how ?? (
          <>
            <p className="mt-1 text-sm text-stone-600 dark:text-stone-300">{t(`round.${type}.desc`)}</p>
            <RoundRules rules={present.rules} />
          </>
        ))}
    </div>
  );

  return (
    <div className={`mb-3 p-3 ${cardCls}`}>
      <div className="flex items-center gap-2 text-sm text-stone-500 dark:text-stone-400">
        {TypeIcon && <TypeIcon size={15} className="shrink-0" />}
        <span className="truncate font-medium text-stone-700 dark:text-stone-200">
          {stage === "lobby"
            ? t(`start.board.${edition}`)
            : stage === "start"
              ? t(`start.headline.${edition}`)
              : roundLabel || t("host.title")}
        </span>
        {stage === "question" && review && (
          <span className="qn-pop rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
            {t("play.reviewBadge")}
          </span>
        )}
        {asking && now?.clock && (
          <button
            onClick={() => sendCtrl("pauseTimer", { on: now.clock.run })}
            aria-label={t(now.clock.run ? "play.pauseTimer" : "play.resumeTimer")}
            className={`rounded-full ${FOCUS}`}
          >
            <LiveClock key={qKey} clock={now.clock} />
          </button>
        )}
        {!waiting && (
          <span className="ml-auto shrink-0">
            {t("play.roundProgress", { n: (present.ri || 0) + 1, total: present.total || 1 })}
          </span>
        )}
      </div>
      <Swap
        id={asking ? qKey : `${stage}-${present.ri}`}
        box={`mt-2 overflow-hidden transition-[height] duration-500 ease-glide ${asking ? heightOf(type, revealed, wide) : ""}`}
        className={
          // (what a wide window does to a question belongs to the TV: here, its answers would be out of sight)
          asking
            ? `h-full overflow-y-auto [&_.qn-answer]:text-2xl ${wide ? "[&_h2]:max-w-md! [&_h2]:text-2xl!" : "[&_h2]:text-xl"}`
            : ""
        }
      >
        {mirror}
      </Swap>
    </div>
  );
}
