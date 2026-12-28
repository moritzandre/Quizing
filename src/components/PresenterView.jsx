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

   It can be opened as soon as there is a room: while the players are still
   being gathered, it shows them the way in. The host sees how it is doing,
   and can make it fill its screen, from the computer or the remote.
   ==================================================================== */

import { useEffect, useRef, useState } from "react";
import { BellRing, Check, Maximize, Minimize, Wifi, WifiOff, Tv, Volume2, X } from "lucide-react";
import { usePresenterRoom, useTvFull } from "./useRoom.js";
import { useLiveCues } from "./useLiveCues.js";
import { useFollowEdition } from "./EditionProvider.jsx";
import {
  ThemeToggle,
  Avatar,
  AnimatedNumber,
  IconButton,
  ScoreGain,
  Words,
  FOCUS,
  ON_SCENE,
  POINTS_FLIGHT,
} from "./ui.jsx";
import { useI18n } from "../i18n/I18nProvider.jsx";
import { beforeStart, leadersOf, rankStandings } from "../lib/model.js";
import { ignoreMute, onAudible, playSound } from "../lib/sound.js";
import Countdown from "./Countdown.jsx";
import Departure from "./Departure.jsx";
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
  const { status, present, live, alive, buzzer, tellHost, tvTest } = room;
  useFollowEdition(room.edition); // the host decides what the TV wears
  const online = status === "connected";
  // Browsers block audio autoplay until the page is interacted with (or if it was opened from one that
  // was). When the host routes clip sound to the TV, we show a one-time tap to unlock audio.
  const [soundOn, setSoundOn] = useState(false);
  const needsSound = !!live?.soundOnTv && !soundOn;
  useEffect(ignoreMute, []);
  useEffect(() => {
    if (soundOn) return;
    const hear = () => setSoundOn(true);
    const events = ["click", "keydown"];
    const stop = onAudible(hear);
    for (const kind of events) window.addEventListener(kind, hear);
    return () => {
      stop();
      for (const kind of events) window.removeEventListener(kind, hear);
    };
  }, [soundOn]);
  useEffect(() => tellHost({ sound: soundOn }), [soundOn, tellHost]);
  useLiveCues(room, { loud: !!live?.soundOnTv && soundOn });

  // The host wants to hear whether that works.
  const [ringing, setRinging] = useState(false);
  const tested = useRef(null); // the last test (null: we haven't heard from the host yet)
  useEffect(() => {
    if (!present) return;
    const old = tested.current == null || tested.current === tvTest;
    tested.current = tvTest;
    if (old) return;
    playSound("fanfare");
    setRinging(true);
    const id = setTimeout(() => setRinging(false), 2600);
    return () => clearTimeout(id);
  }, [!present, tvTest]); // eslint-disable-line react-hooks/exhaustive-deps

  // Full screen: the button up here, F, or OK on a television's remote control. (Or from the host's side.)
  const tv = useTvFull(room);
  const { full, set: setFull } = tv;
  useEffect(() => {
    const onKey = (e) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key.toLowerCase() === "f") setFull(!full);
      else if (e.key === "Enter" && !full && !e.target.closest?.("button, a")) setFull(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [full, setFull]);

  // Counting down, or on the way to the first round. (`live` may be the first to know that we are there.)
  const waiting = !!present && beforeStart(present.stage);
  const flying = present?.stage === "start" && (room.launching || (!!live && !beforeStart(live.stage)));
  const standings = live?.standings || [];
  const ranked = rankStandings(standings);
  const leaders = leadersOf(ranked);
  const asking = present?.stage === "question" && live?.qKey === present.qKey && !live.revealed;
  const timed = present?.stage === "question" && present.rules.some((r) => r.key === "perQuestion");
  // A persistent score strip during play (the host has one at the bottom too);
  // hidden on the screens that already show full standings (recap/standings/end).
  const showScoreStrip =
    !!present && !waiting && present.stage !== "end" && !live?.showRecap && !live?.showStandings && ranked.length > 0;

  // A plain function (not a component) so that what stays on screen from one stage to the
  // next really stays: only what's in the middle flies out and in, whenever `id` changes.
  const shell = (id, children) => (
    <div className="qn-app-bg qn-present relative flex h-[100dvh] flex-col overflow-hidden px-6 py-5 pt-10 text-stone-900 antialiased dark:text-stone-100">
      <Backdrop />
      {/* (The room for the clock stays, so that nothing moves when it goes. During the flight, there is nothing
          to read up here.) */}
      <div
        className={`mb-4 grid grid-cols-[1fr_auto_1fr] items-center gap-4 transition duration-700 ease-glide ${timed ? "min-h-20" : ""} ${
          flying ? "-translate-y-full opacity-0" : ""
        }`}
      >
        <h1 className="qn-plate flex min-w-0 items-center gap-2 text-xl font-bold tracking-tight farm:w-fit farm:rounded-lg farm:px-3 farm:py-1.5">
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
        <div className="qn-plate flex items-center justify-end gap-2 farm:justify-self-end farm:rounded-lg farm:px-2 farm:py-0.5">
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
          {tv.can && (
            <IconButton label={t(full ? "present.notFull" : "present.full")} onClick={() => setFull(!full)}>
              {full ? <Minimize size={18} /> : <Maximize size={18} />}
            </IconButton>
          )}
        </div>
      </div>
      <Swap id={id} still={flying} className="flex min-h-0 flex-1 flex-col justify-center">
        {children}
      </Swap>
      {/* what the host wants of this screen */}
      <div className="pointer-events-none absolute inset-x-0 top-[9vh] z-30">
        <Glide className="flex flex-col items-center gap-3">
          {tv.asked && (
            <p
              key="full"
              className="qn-pop flex items-center gap-[0.6em] rounded-full border-4 border-white bg-indigo-600 px-[1em] py-[0.4em] text-[clamp(1.1rem,3.4vh,2.4rem)] font-bold leading-tight text-white shadow-2xl dark:border-stone-900"
            >
              <Maximize size="1.1em" /> {t("present.askFull")}
            </p>
          )}
          {ringing && (
            <p
              key="ring"
              className="qn-pop flex items-center gap-[0.6em] rounded-full border-4 border-white bg-emerald-600 px-[1em] py-[0.4em] text-[clamp(1.1rem,3.4vh,2.4rem)] font-bold leading-tight text-white shadow-2xl dark:border-stone-900"
            >
              <BellRing size="1.1em" className="qn-hop" /> {t("present.soundCheck")}
            </p>
          )}
        </Glide>
      </div>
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
              className="qn-first qn-pop flex items-center gap-[0.5em] rounded-full border-4 border-white bg-indigo-600 py-[0.2em] pl-[0.25em] pr-[0.8em] text-[clamp(1.5rem,5vh,3.25rem)] font-bold leading-none text-white shadow-2xl dark:border-stone-900"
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
          autoFocus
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
        <h2 className="qn-headline text-3xl font-bold">
          <Words text={online ? t("present.waiting") : t("present.connecting")} />
        </h2>
        <p className={`mt-2 ${ON_SCENE}`}>{t("present.roomCode", { code })}</p>
      </div>,
    );
  }

  // Before the first round: who is coming along? And then we all take off together.
  if (waiting)
    return flying
      ? shell("launch", <Countdown />)
      : shell(
          "departure",
          <Departure
            code={code}
            lobby={present.stage === "lobby"}
            title={present.quizTitle}
            rounds={present.total}
            crew={standings}
          />,
        );

  // Between-rounds points-progression recap (host advanced past a round).
  if (live?.showRecap) {
    const from = live.recapFrom || {};
    return shell(
      `recap-${live.recapRound}`,
      <>
        <h2 className="qn-headline mb-6 text-center text-3xl font-bold">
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
        <h2 className="qn-headline mb-6 text-center text-3xl font-bold">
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
        <h2 className="qn-headline mb-6 shrink-0 text-center text-3xl font-bold tracking-tight">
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
          <h2 className="qn-headline mt-2 text-5xl font-bold tracking-tight">
            <Words text={present.roundTitle || (type ? t(`round.${type}.label`) : "")} />
          </h2>
          {type && (
            <p className={`qn-read mt-4 max-w-xl text-balance xl:max-w-4xl ${ON_SCENE}`}>{t(`round.${type}.desc`)}</p>
          )}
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
  // `live` can briefly lag a question behind `present`. It only counts when it is about THIS
  // question, so that nothing of the previous one shows up on the new one: no result, no hints, no "play".
  const now = !live?.qKey || live.qKey === presentQKey ? live : null;
  const revealed = !!now?.revealed;
  return shell(
    `question-${presentQKey}`,
    <div className="flex h-full min-h-0 flex-col">
      {now?.review && (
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
          hintsShown={now?.hintsShown || 1}
          step={now?.step || 0}
          morphProgress={now?.morphProgress || 0}
          reveal={(revealed && now.reveal) || null}
          transport={now?.transport || null}
          stage={!!live?.soundOnTv && soundOn}
          qKey={presentQKey}
          volume={live?.volume ?? 100}
          whoknows={now?.whoknows || null}
          anythingle={now?.anythingle || null}
          toplist={now?.toplist || null}
          tally={now?.tally || null}
          review={!!now?.review}
          players={standings}
          value={now?.value || 0}
        />
      </div>
    </div>,
  );
}
