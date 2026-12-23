/* ====================================================================
   PRESENTER VIEW (TV) — read-only mirror of the host, no HDMI needed
   --------------------------------------------------------------------
   Opened on a TV/second screen at #/present/<code> on the same Wi-Fi. It
   subscribes to the host's present/live MQTT topics and renders a clean,
   enlarged, audience-facing view: question + media, the answer once the
   host reveals, a live score strip, and the animated podium. Map pins stay
   hidden until reveal, then everyone's pins + guess→answer lines are shown
   (coords aren't sent until reveal). No controls, no answers early.
   ==================================================================== */

import { useState } from "react";
import { Trophy, Wifi, WifiOff, Tv, Volume2 } from "lucide-react";
import { usePresenterRoom } from "./useRoom.js";
import { useLiveCues } from "./useLiveCues.js";
import { useEdition, useFollowEdition } from "./EditionProvider.jsx";
import { TYPES, accentFor, ThemeToggle, Confetti, Avatar, AnimatedNumber, ON_SCENE } from "./ui.jsx";
import { useI18n } from "../i18n/I18nProvider.jsx";
import RoundBody from "./RoundBody.jsx";
import PodiumClimb from "./PodiumClimb.jsx";
import RoundRecap from "./RoundRecap.jsx";
import JeopardyBoard from "./JeopardyBoard.jsx";
import Backdrop from "./Backdrop.jsx";
import AdventDoor from "./xmas/AdventDoor.jsx";
import AdventCalendar from "./xmas/AdventCalendar.jsx";
import { SnowGlobe } from "./xmas/extras.jsx";

/**
 * @param {object} props
 * @param {string} props.code Room code from the URL (#/present/<code>).
 */
export default function PresenterView({ code }) {
  const { t } = useI18n();
  const { status, present, live, alive, edition, lockedBy } = usePresenterRoom(code);
  useFollowEdition(edition); // the host decides what the TV wears
  useLiveCues(present, live, lockedBy);
  const { xmas } = useEdition();
  const online = status === "connected";
  // Browsers block audio autoplay until the page is interacted with. When the
  // host routes clip sound to the TV, we show a one-time tap to unlock audio.
  const [soundOn, setSoundOn] = useState(false);
  const needsSound = !!live?.soundOnTv && !soundOn;
  const standings = live?.standings || [];
  const sortedStandings = [...standings].sort((a, b) => b.score - a.score);
  // A persistent score strip during play (the host has one at the bottom too);
  // hidden on the screens that already show full standings (recap/standings/end).
  const showScoreStrip =
    !!present && present.stage !== "end" && !live?.showRecap && !live?.showStandings && sortedStandings.length > 0;

  // A plain function (not a component) so children reconcile by type instead of
  // remounting the map/player subtree on every live update.
  const shell = (children) => (
    <div className="qn-app-bg qn-present flex h-[100dvh] flex-col overflow-hidden px-6 py-5 text-stone-900 xmas:pt-10 antialiased dark:text-stone-100">
      <Backdrop />
      <div className="mb-4 flex items-center justify-between">
        <h1 className="flex items-center gap-2 text-xl font-bold tracking-tight">
          <Tv size={20} /> {present?.quizTitle || "Quiz Night"}
        </h1>
        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium ${
              online
                ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                : "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"
            }`}
          >
            {online ? <Wifi size={12} /> : <WifiOff size={12} />}
            {code}
          </span>
          <ThemeToggle />
        </div>
      </div>
      <div className="flex min-h-0 flex-1 flex-col justify-center">{children}</div>
      {showScoreStrip && (
        <div className="mt-3 flex shrink-0 flex-wrap items-center justify-center gap-2">
          {sortedStandings.map((s, i) => (
            <span
              key={s.id}
              className={`inline-flex items-center gap-1.5 rounded-full border px-[0.7em] py-[0.25em] text-[clamp(0.8rem,min(1.05vw,1.9vh),1.25rem)] ${
                i === 0
                  ? "border-amber-300 bg-amber-50 dark:border-amber-500/40 dark:bg-amber-500/10"
                  : "border-stone-200 bg-white/70 dark:border-stone-800 dark:bg-stone-900/60"
              }`}
            >
              <Avatar color={s.color} emoji={s.emoji} name={s.name} size={window.innerHeight < 900 ? 22 : 28} />
              <span className="max-w-[8rem] truncate font-medium">{s.name}</span>
              <AnimatedNumber value={s.score} className="font-pixel text-[0.8em] tabular-nums" />
            </span>
          ))}
        </div>
      )}
      {needsSound && (
        <button
          onClick={() => setSoundOn(true)}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-stone-900/95 text-white backdrop-blur"
        >
          <div className="flex h-24 w-24 items-center justify-center rounded-full bg-white/10">
            <Volume2 size={48} />
          </div>
          <p className="text-2xl font-bold">{t("play.tapForSound")}</p>
        </button>
      )}
    </div>
  );

  // Waiting: not connected yet, host gone (state cleared), or no payload yet.
  if (!online || !alive || !present) {
    return shell(
      <div className="text-center">
        <div className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-full bg-stone-100 dark:bg-stone-800">
          <Tv size={36} className="text-stone-400" />
        </div>
        <h2 className="text-3xl font-bold">{online ? t("present.waiting") : t("present.connecting")}</h2>
        <p className={`mt-2 text-stone-500 dark:text-stone-400 ${ON_SCENE}`}>{t("present.roomCode", { code })}</p>
      </div>,
    );
  }

  // Between-rounds points-progression recap (host advanced past a round).
  if (live?.showRecap) {
    const from = live.recapFrom || {};
    return shell(
      <>
        <h2 className="mb-6 text-center text-3xl font-bold">{t("play.roundRecap")}</h2>
        <RoundRecap
          present
          variant={live.recapVariant}
          round={live.recapRound}
          total={live.recapTotal}
          entities={standings.map((s) => ({
            id: s.id,
            name: s.name,
            color: s.color,
            emoji: s.emoji,
            from: from[s.id] ?? s.score,
            to: s.score,
          }))}
        />
      </>,
    );
  }

  // Live standings overlay (host pressed the standings button).
  if (live?.showStandings) {
    return shell(
      <>
        <h2 className="mb-6 text-center text-3xl font-bold">{t("present.standings")}</h2>
        <PodiumClimb standings={standings} present />
      </>,
    );
  }

  if (present.stage === "end") {
    const sorted = [...standings].sort((a, b) => b.score - a.score);
    const hasWinner = sorted.length > 1 ? sorted[0]?.score > sorted[sorted.length - 1]?.score : sorted[0]?.score > 0;
    const [first] = sorted;
    const globe = xmas && hasWinner;
    return shell(
      <>
        {hasWinner && <Confetti />}
        {/* the winner's snow globe needs room, so the list stands beside it */}
        <div className={globe ? "flex flex-col items-center justify-center gap-6 lg:flex-row lg:gap-24" : ""}>
          <div className={globe ? "shrink-0 text-center" : "mb-6 text-center"}>
            {globe ? (
              <SnowGlobe color={first.color} emoji={first.emoji} name={first.name} zoom={4} every={12} />
            ) : (
              <Trophy className="mx-auto mb-2 text-amber-500" size={48} />
            )}
            <h2 className="text-4xl font-bold tracking-tight">{t("play.finalScores")}</h2>
          </div>
          <div className={globe ? "w-full max-w-2xl" : ""}>
            <PodiumClimb standings={standings} present />
          </div>
        </div>
      </>,
    );
  }

  // Jeopardy: the players choose from the board, so the TV shows it too.
  if (present.stage === "board" && present.board) {
    return shell(
      <>
        <h2 className="mb-6 shrink-0 text-center text-3xl font-bold tracking-tight">
          {present.roundTitle || t("play.pickTile")}
        </h2>
        <JeopardyBoard board={present.board} size="tv" />
      </>,
    );
  }

  if (present.stage === "intro" || present.stage === "board") {
    const type = present.roundType;
    const T = type ? TYPES[type] : null;
    const Icon = T?.icon;
    return shell(
      <div className="qn-fade-up text-center">
        {xmas && Icon && <AdventDoor type={type} n={present.ri + 1} present />}
        {!xmas && Icon && (
          <div
            className={`mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-3xl shadow-sm ${accentFor(type).soft}`}
          >
            <Icon size={36} />
          </div>
        )}
        <div key={present.ri} className={xmas ? "qn-after-door mt-8" : ""}>
          <p className="text-sm font-medium uppercase tracking-widest text-stone-400">
            {t("play.round", { n: present.ri + 1 })}
          </p>
          <h2 className="mt-2 text-5xl font-bold tracking-tight">
            {present.roundTitle || (type ? t(`round.${type}.label`) : "")}
          </h2>
          {type && (
            <p className={`qn-read mx-auto mt-4 max-w-xl text-stone-500 dark:text-stone-400 xl:max-w-4xl ${ON_SCENE}`}>
              {t(`round.${type}.desc`)}
            </p>
          )}
        </div>
        {xmas && (
          <div className="mt-10">
            <AdventCalendar current={present.ri} total={present.total} present />
          </div>
        )}
      </div>,
    );
  }

  // question stage
  const presentQKey = `${present.ri ?? 0}-${present.qi ?? 0}`;
  // The `live` topic is retained and can briefly lag a question behind `present`.
  // Only honour its reveal when it describes THIS question, so the map (and any
  // answer) never shows the previous question's result on the new one.
  const liveCurrent = !live?.qKey || live.qKey === presentQKey;
  const revealed = liveCurrent && !!live?.revealed;
  return shell(
    <div className="flex h-full min-h-0 flex-col">
      {liveCurrent && live?.review && (
        <p className="mb-3 shrink-0 text-center">
          <span className="inline-flex items-center rounded-full bg-amber-100 px-4 py-1 text-sm font-bold uppercase tracking-wide text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
            {t("play.reviewBadge")}
          </span>
        </p>
      )}
      <div className="min-h-0 flex-1">
        <RoundBody
          type={present.roundType}
          q={present.q || {}}
          revealed={revealed}
          hintsShown={live?.hintsShown || 1}
          step={live?.step || 0}
          morphProgress={live?.morphProgress || 0}
          reveal={revealed ? live?.reveal || null : null}
          transport={live?.transport || null}
          stage={!!live?.soundOnTv && soundOn}
          qKey={presentQKey}
          volume={live?.volume ?? 100}
          whoknows={live?.whoknows || null}
          anythingle={live?.anythingle || null}
          toplist={liveCurrent ? live?.toplist || null : null}
          tally={live?.tally || null}
          review={liveCurrent && !!live?.review}
        />
      </div>
    </div>,
  );
}
