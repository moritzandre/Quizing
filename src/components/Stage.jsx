/* ====================================================================
   STAGE — what there is to see of a game (on the TV)
   --------------------------------------------------------------------
   Everything between the start and the podium, clean and large: question +
   media, who buzzed first, the answer once the host reveals, a live score
   strip, the standings, the recap. Map pins stay hidden until reveal, then
   everyone's pins + guess→answer lines are shown (coords aren't sent until
   reveal). No controls, no answers early.

   The page around it (PresenterView.jsx) brings the ground it stands on, the
   scenery, and whatever is about the screen itself: how to get there, its
   sound, its size.
   ==================================================================== */

import { useRef } from "react";
import { Check, Tv, X } from "lucide-react";
import { Avatar, AnimatedNumber, COVERED, ScoreGain, Words, ON_SCENE, POINTS_FLIGHT } from "./ui.jsx";
import { useI18n } from "../i18n/I18nProvider.jsx";
import { beforeStart, leadersOf, rankStandings } from "../lib/model.js";
import Glide from "./Glide.jsx";
import Swap from "./Swap.jsx";
import RoundBody from "./RoundBody.jsx";
import FinalScores from "./FinalScores.jsx";
import PodiumClimb from "./PodiumClimb.jsx";
import RoundRecap from "./RoundRecap.jsx";
import RoundRules from "./RoundRules.jsx";
import LiveClock from "./LiveClock.jsx";
import JeopardyBoard from "./JeopardyBoard.jsx";
import { RoundGate, RoundTrail } from "./kit.jsx";

/**
 * Goes into a column as high as the screen (`.qn-present`), next to nothing else that needs room.
 * @param {object} props
 * @param {object} props.room What usePresenterRoom returns.
 * @param {boolean} [props.loud] This screen makes the sound of the clips, and it may.
 * @param {boolean} [props.flying] Everybody is on the way to the first round: there is nothing to read up here.
 * @param {?{id: string, content: import("react").ReactNode}} [props.instead] What the page has to say itself, in the
 *   place of the game: while there is none yet, or no host.
 * @param {import("react").ReactNode} [props.corner] What the page has to say up on the right.
 * @param {boolean} [props.covered] The question is there, but nobody sees it yet (people play from home).
 * @param {?object} [props.show] What is different for the guests of a show (show/SeatStage.jsx makes it); in a living
 *   room there is none of it.
 * @param {import("react").ReactNode} props.show.head stands in the place of the title,
 * @param {import("react").ReactNode} props.show.wait and this in that of the clock (with a `key`), while there is one
 * @param {import("react").ReactNode} props.show.intro a round begins
 * @param {?import("react").ReactNode} props.show.recap a round is over (null = the same as on a TV)
 * @param {object} props.show.body more props for RoundBody
 * @param {(question: import("react").ReactNode) => import("react").ReactNode} props.show.fit makes a question fit
 * @param {import("react").ReactNode} props.show.end who has won
 */
export default function Stage(props) {
  const { room, loud = false, flying = false, instead = null, corner = null, covered = false, show = null } = props;
  const { t } = useI18n();
  const { present, live, buzzer } = room;
  const waiting = !!present && beforeStart(present.stage);
  const standings = live?.standings || [];
  const ranked = rankStandings(standings);
  const leaders = leadersOf(ranked);
  const asking = present?.stage === "question" && live?.qKey === present.qKey && !live.revealed;
  const first = present?.stage === "question" && !live?.revealed ? buzzer : null;
  // (at a desk, the clock leaves its room behind when it goes: a question must not jump when its answer comes)
  const hadClock = useRef(false);
  if (asking && !live.closing) hadClock.current = !!live.clock;
  const timed =
    present?.stage === "question" && (show ? hadClock.current : present.rules.some((r) => r.key === "perQuestion"));
  // A persistent score strip during play (the host has one at the bottom too);
  // hidden on the screens that already show full standings (recap/standings/end).
  const showScoreStrip =
    !!present && !waiting && present.stage !== "end" && !live?.showRecap && !live?.showStandings && ranked.length > 0;

  // A plain function (not a component) so that what stays on screen from one stage to the
  // next really stays: only what's in the middle flies out and in, whenever `id` changes.
  const shell = (id, children, hidden = false) => (
    <>
      {/* (The room for the clock stays, so that nothing moves when it goes. During the flight, there is nothing
          to read up here.) */}
      <div
        className={`mb-4 grid grid-cols-[1fr_auto_1fr] items-center gap-4 transition duration-700 ease-glide ${timed ? (show ? "qn-timed min-h-20" : "min-h-20") : show ? "min-h-10" : ""} ${
          flying ? "-translate-y-full opacity-0" : ""
        }`}
      >
        <h1
          className={`flex min-w-0 items-center gap-2 text-xl font-bold tracking-tight ${show ? "" : "qn-plate farm:w-fit farm:rounded-lg farm:px-3 farm:py-1.5"}`}
        >
          {show ? (
            show.head
          ) : (
            <>
              <Tv size={20} className="shrink-0" />{" "}
              <span className="truncate">{present?.quizTitle || "Quiz Night"}</span>
            </>
          )}
        </h1>
        <Glide className="flex">
          {show?.wait ||
            (asking && live.clock && (
              <LiveClock
                key={present.qKey}
                clock={live.clock}
                gauge
                rings={!show} // (see useAlarm)
                className={`qn-pop text-[clamp(1.25rem,3.6vh,2.75rem)]${show ? " qn-clock" : ""}`}
              />
            ))}
        </Glide>
        <div
          className={`flex items-center justify-end gap-2 ${corner ? "qn-plate farm:justify-self-end farm:rounded-lg farm:px-2 farm:py-0.5" : ""}`}
        >
          {corner}
        </div>
      </div>
      <Swap id={id} still={flying} className={`flex min-h-0 flex-1 flex-col justify-center ${hidden ? COVERED : ""}`}>
        {children}
      </Swap>
      {showScoreStrip && (
        <Glide
          className={`qn-stagger mt-3 flex shrink-0 flex-wrap items-center justify-center gap-2${
            show ? ` transition-opacity duration-300 ${first ? "opacity-40" : ""}` : ""
          }`}
        >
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
          {first && (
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
    </>
  );

  if (instead) return shell(instead.id, instead.content);

  // Between-rounds points-progression recap (host advanced past a round).
  if (live?.showRecap) {
    if (show?.recap) return shell(`recap-${live.recapRound}`, show.recap);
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

  if (present.stage === "end") return shell("end", show ? show.end : <FinalScores standings={standings} present />);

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
    if (show) return shell(`intro-${present.ri}`, show.intro);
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
  const question = (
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
          stage={loud}
          qKey={presentQKey}
          volume={live?.volume ?? 100}
          whoknows={now?.whoknows || null}
          anythingle={now?.anythingle || null}
          toplist={now?.toplist || null}
          tally={now?.tally || null}
          review={!!now?.review}
          players={standings}
          value={now?.value || 0}
          {...show?.body}
        />
      </div>
    </div>
  );
  return shell(`question-${presentQKey}`, show ? show.fit(question) : question, covered);
}
