/* ====================================================================
   PRESENTER VIEW (TV) — read-only mirror of the host, no HDMI needed
   --------------------------------------------------------------------
   Opened on a TV/second screen at #/present/<code> on the same Wi-Fi. It
   subscribes to the host's present/live MQTT topics and renders a clean,
   enlarged, audience-facing view: question + media, who buzzed first, the
   answer once the host reveals, a live score strip, and the animated podium.
   Map pins stay hidden until reveal, then everyone's pins + guess→answer
   lines are shown (coords aren't sent until reveal). No controls, no answers
   early.
   ==================================================================== */

import { useState } from "react";
import { Check, Wifi, WifiOff, Tv, Volume2, X } from "lucide-react";
import { usePresenterRoom } from "./useRoom.js";
import { useLiveCues } from "./useLiveCues.js";
import { useFollowEdition } from "./EditionProvider.jsx";
import { ThemeToggle, Avatar, AnimatedNumber, ScoreGain, Words, FOCUS, ON_SCENE, POINTS_FLIGHT } from "./ui.jsx";
import { useI18n } from "../i18n/I18nProvider.jsx";
import { leadersOf, rankStandings } from "../lib/model.js";
import Glide from "./Glide.jsx";
import Swap from "./Swap.jsx";
import RoundBody from "./RoundBody.jsx";
import FinalScores from "./FinalScores.jsx";
import PodiumClimb from "./PodiumClimb.jsx";
import RoundRecap from "./RoundRecap.jsx";
import RoundRules from "./RoundRules.jsx";
import LiveClock from "./LiveClock.jsx";
import JeopardyBoard from "./JeopardyBoard.jsx";
import { Backdrop, RoundGate, RoundTrail } from "./kit.jsx";

/**
 * @param {object} props
 * @param {string} props.code Room code from the URL (#/present/<code>).
 */
export default function PresenterView({ code }) {
  const { t } = useI18n();
  const room = usePresenterRoom(code);
  const { status, present, live, alive, buzzer } = room;
  useFollowEdition(room.edition); // the host decides what the TV wears
  useLiveCues(room);
  const online = status === "connected";
  // Browsers block audio autoplay until the page is interacted with. When the
  // host routes clip sound to the TV, we show a one-time tap to unlock audio.
  const [soundOn, setSoundOn] = useState(false);
  const needsSound = !!live?.soundOnTv && !soundOn;
  const standings = live?.standings || [];
  const ranked = rankStandings(standings);
  const leaders = leadersOf(ranked);
  const asking = present?.stage === "question" && live?.qKey === present.qKey && !live.revealed;
  const timed = present?.stage === "question" && present.rules.some((r) => r.key === "perQuestion");
  // A persistent score strip during play (the host has one at the bottom too);
  // hidden on the screens that already show full standings (recap/standings/end).
  const showScoreStrip =
    !!present && present.stage !== "end" && !live?.showRecap && !live?.showStandings && ranked.length > 0;

  // A plain function (not a component) so that what stays on screen from one stage to the
  // next really stays: only what's in the middle flies out and in, whenever `id` changes.
  const shell = (id, children) => (
    <div className="qn-app-bg qn-present relative flex h-[100dvh] flex-col overflow-hidden px-6 py-5 pt-10 text-stone-900 antialiased dark:text-stone-100">
      <Backdrop />
      {/* (the room for the clock stays, so that nothing moves when it goes) */}
      <div className={`mb-4 grid grid-cols-[1fr_auto_1fr] items-center gap-4 ${timed ? "min-h-20" : ""}`}>
        <h1 className="flex min-w-0 items-center gap-2 text-xl font-bold tracking-tight">
          <Tv size={20} className="shrink-0" /> <span className="truncate">{present?.quizTitle || "Quiz Night"}</span>
        </h1>
        <Glide className="flex">
          {asking && live.clock && (
            <LiveClock
              key={present.qKey}
              clock={live.clock}
              gauge
              className="qn-pop text-[clamp(1.25rem,3.6vh,2.75rem)]"
            />
          )}
        </Glide>
        <div className="flex items-center justify-end gap-2">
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
      <Swap id={id} className="flex min-h-0 flex-1 flex-col justify-center">
        {children}
      </Swap>
      {showScoreStrip && (
        <Glide className="qn-stagger mt-3 flex shrink-0 flex-wrap items-center justify-center gap-2">
          {ranked.map((s) => (
            <span
              key={s.id}
              data-entity={s.id}
              className={`relative inline-flex items-center gap-1.5 rounded-full border px-[0.7em] py-[0.25em] text-[clamp(0.8rem,min(1.05vw,1.9vh),1.25rem)] transition-colors duration-500 ${
                leaders.includes(s)
                  ? "border-amber-300 bg-amber-50 dark:border-amber-500/40 dark:bg-amber-500/10"
                  : "border-stone-200 bg-white dark:border-stone-700 dark:bg-stone-900"
              }`}
            >
              <span className="relative inline-flex">
                <Avatar color={s.color} emoji={s.emoji} name={s.name} size={window.innerHeight < 900 ? 22 : 28} />
                {/* whoever has answered already, or was wrong and has to wait */}
                {asking && (live.answered.includes(s.id) || room.out.includes(s.id)) && (
                  <span
                    className={`qn-pop absolute -bottom-1 -right-1.5 rounded-full p-0.5 text-white ${
                      room.out.includes(s.id) ? "bg-red-600" : "bg-emerald-500"
                    }`}
                  >
                    {room.out.includes(s.id) ? (
                      <X strokeWidth={4} className="size-[0.7em]" />
                    ) : (
                      <Check strokeWidth={4} className="size-[0.7em]" />
                    )}
                  </span>
                )}
              </span>
              <span className="max-w-[8rem] truncate font-medium">{s.name}</span>
              <AnimatedNumber
                value={s.score}
                pop
                delay={POINTS_FLIGHT}
                className="font-pixel text-[0.8em] tabular-nums"
              />
              <ScoreGain value={s.score} delay={POINTS_FLIGHT} className="-top-[1.2em] right-[0.6em] text-[1.1em]" />
            </span>
          ))}
        </Glide>
      )}
      {/* who buzzed first, in front of the scores: nobody looks at those now */}
      <div className="pointer-events-none absolute inset-x-0 bottom-3 z-10">
        <Glide className="flex justify-center">
          {buzzer && present?.stage === "question" && !live?.revealed && (
            <div
              key={buzzer.id}
              className="qn-pop flex items-center gap-[0.5em] rounded-full border-4 border-white bg-indigo-600 py-[0.2em] pl-[0.25em] pr-[0.8em] text-[clamp(1.5rem,5vh,3.25rem)] font-bold leading-none text-white shadow-2xl dark:border-stone-900"
            >
              <Avatar
                color={buzzer.color}
                emoji={buzzer.emoji}
                name={buzzer.name}
                size={Math.round(window.innerHeight * 0.08)}
                className="qn-hop"
              />
              {t("play.buzzedFirst", { name: buzzer.name })}
            </div>
          )}
        </Glide>
      </div>
      {needsSound && (
        <button
          onClick={() => setSoundOn(true)}
          className={`qn-veil fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-stone-900/95 text-white ${FOCUS}`}
        >
          <div className="qn-pulse flex h-24 w-24 items-center justify-center rounded-full bg-white/10">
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
      "waiting",
      <div className="text-center">
        <div className="qn-float mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-full bg-stone-100 dark:bg-stone-800">
          <Tv size={36} className="text-stone-400" />
        </div>
        <h2 className="text-3xl font-bold">
          <Words text={online ? t("present.waiting") : t("present.connecting")} />
        </h2>
        <p className={`mt-2 ${ON_SCENE}`}>{t("present.roomCode", { code })}</p>
      </div>,
    );
  }

  // Between-rounds points-progression recap (host advanced past a round).
  if (live?.showRecap) {
    const from = live.recapFrom || {};
    return shell(
      `recap-${live.recapRound}`,
      <>
        <h2 className="mb-6 text-center text-3xl font-bold">
          <Words text={t("play.roundRecap")} />
        </h2>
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
      "standings",
      <>
        <h2 className="mb-6 text-center text-3xl font-bold">
          <Words text={t("present.standings")} />
        </h2>
        <PodiumClimb standings={standings} present />
      </>,
    );
  }

  if (present.stage === "end") return shell("end", <FinalScores standings={standings} present />);

  // Jeopardy: the players choose from the board, so the TV shows it too.
  if (present.stage === "board" && present.board) {
    return shell(
      `board-${present.ri}`,
      <>
        <h2 className="mb-6 shrink-0 text-center text-3xl font-bold tracking-tight">
          <Words text={present.roundTitle || t("play.pickTile")} />
        </h2>
        <JeopardyBoard board={present.board} size="tv" />
      </>,
    );
  }

  if (present.stage === "intro" || present.stage === "board") {
    const type = present.roundType;
    return shell(
      `intro-${present.ri}`,
      <div className="text-center">
        {type && <RoundGate type={type} n={present.ri + 1} present />}
        <div className="qn-after-gate mt-8" style={{ "--after": "1.45s" }}>
          <p className={`text-sm font-medium uppercase tracking-widest ${ON_SCENE}`}>
            {t("play.round", { n: present.ri + 1 })}
          </p>
          <h2 className="mt-2 text-5xl font-bold tracking-tight">
            <Words text={present.roundTitle || (type ? t(`round.${type}.label`) : "")} />
          </h2>
          {type && <p className={`qn-read mt-4 max-w-xl xl:max-w-4xl ${ON_SCENE}`}>{t(`round.${type}.desc`)}</p>}
          <RoundRules rules={present.rules} />
        </div>
        <div className="mt-8">
          <RoundTrail current={present.ri} total={present.total} present />
        </div>
      </div>,
    );
  }

  // question stage
  const presentQKey = present.qKey;
  // The `live` topic is retained and can briefly lag a question behind `present`.
  // Only honour its reveal when it describes THIS question, so the map (and any
  // answer) never shows the previous question's result on the new one.
  const liveCurrent = !live?.qKey || live.qKey === presentQKey;
  const revealed = liveCurrent && !!live?.revealed;
  return shell(
    `question-${presentQKey}`,
    <div className="flex h-full min-h-0 flex-col">
      {liveCurrent && live?.review && (
        <p className="qn-pop mb-3 shrink-0 text-center">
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
          players={standings}
          value={liveCurrent ? live?.value : 0}
        />
      </div>
    </div>,
  );
}
