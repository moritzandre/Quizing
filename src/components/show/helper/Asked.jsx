/* ====================================================================
   WHERE THE QUIZ IS, in two lines
   --------------------------------------------------------------------
   For a strip that is too narrow for the whole question, in OBS: there the
   picture itself is right beside it.
   ==================================================================== */

import "../../../i18n/show/stage.js";
import { useI18n } from "../../../i18n/I18nProvider.jsx";
import LiveClock from "../../LiveClock.jsx";
import { FOCUS, TYPES, cardCls } from "../../ui.jsx";
import { counted } from "../counted.js";
import { howTo } from "../onStage.js";
import { SIDES, SMALL } from "../panel/looks.js";

/** Where it is, and what is being asked, or comes next. */
function linesOf({ present, stage, type, asking, waiting, standings }, t) {
  if (stage === "lobby") return [present.quizTitle, t("show.panel.helper.lobbyDock")];
  const { total } = present;
  if (waiting) return [counted(t, "start.facts", total, { rounds: total, n: standings.length }), present.quizTitle];
  const round = t("play.roundProgress", { n: (present.ri || 0) + 1, total: total || 1 });
  if (stage === "end") return [present.quizTitle, t("play.finalScores")];
  // (a few rounds have a picture or a sound instead of a question)
  const words = (asking && (present.q.clue || present.q.q)) || present.roundTitle || t(howTo(present, false)[0]);
  return [`${round} · ${t(`round.${type}.label`)}`, words];
}

/** @param {{remote: object}} props What useRemote returns, once there is something `present`. */
export default function Asked({ remote }) {
  const { t } = useI18n();
  const { now, stage, type, qKey, asking, waiting, sendCtrl } = remote;
  const Icon = TYPES[type]?.icon;
  const [place, words] = linesOf(remote, t);
  return (
    <section className={`${cardCls} qn-arrive min-w-0 py-2.5 ${SIDES}`}>
      <p className={`flex min-h-6 items-center gap-1.5 ${SMALL}`}>
        {!waiting && stage !== "end" && Icon && <Icon size={14} className="shrink-0" />}
        <span className="min-w-0 truncate">{place}</span>
        {asking && now?.clock && (
          <button
            type="button"
            onClick={() => sendCtrl("pauseTimer", { on: now.clock.run })}
            aria-label={t(now.clock.run ? "play.pauseTimer" : "play.resumeTimer")}
            className={`ml-auto shrink-0 rounded-full ${FOCUS}`}
          >
            <LiveClock key={qKey} clock={now.clock} />
          </button>
        )}
      </p>
      <p
        key={words}
        title={words}
        className="qn-pop mt-0.5 line-clamp-3 text-sm font-semibold leading-snug wrap-anywhere"
      >
        {words}
      </p>
    </section>
  );
}
