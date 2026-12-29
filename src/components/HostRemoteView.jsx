/* ====================================================================
   HOST REMOTE (phone) — drive the game from a phone (#/host/<code>)
   --------------------------------------------------------------------
   A second device the HOST holds to reveal answers, advance, award
   points, etc. — distinct from the read-only TV presenter. It reads the
   same present/live payloads for context and sends `ctrl` commands up to
   the laptop host, which applies them to the game. Whoever holds this URL
   controls the game, so it's a host-only QR (same trust model as the room).
   ==================================================================== */

import {
  Eye,
  ArrowRight,
  Lightbulb,
  Play,
  Bell,
  BarChart3,
  Plus,
  Minus,
  SkipForward,
  Volume2,
  VolumeX,
  RotateCcw,
  Maximize,
  Pause,
  Tv,
  Wifi,
  WifiOff,
  Gamepad2,
  Gavel,
  Check,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
import { usePresenterRoom } from "./useRoom.js";
import { useLiveCues } from "./useLiveCues.js";
import {
  TYPES,
  FOCUS,
  BAR,
  ON_SCENE,
  PLATE,
  cardCls,
  AnimatedNumber,
  Avatar,
  Button,
  ScoreGain,
  SetOffIcon,
  Words,
} from "./ui.jsx";
import {
  LONG_LIST,
  beforeStart,
  boardDone,
  clipLadderActive,
  isBuzzRace,
  isClip,
  momentOf,
  openCards,
} from "../lib/model.js";
import { tvNews } from "../lib/screens.js";
import { ANYTHINGLE_DB } from "../data/anythingle.js";
import { CharacterField } from "./anythingleTraits.jsx";
import { useI18n } from "../i18n/I18nProvider.jsx";
import { useEdition, useFollowEdition } from "./EditionProvider.jsx";
import { useClickGuard } from "./useClickGuard.js";
import { Backdrop } from "./kit.jsx";
import Countdown from "./Countdown.jsx";
import SkipFlight from "./SkipFlight.jsx";
import { Lamp, Toggle } from "./Devices.jsx";
import Glide from "./Glide.jsx";
import Swap from "./Swap.jsx";
import RoundBody from "./RoundBody.jsx";
import RoundRules from "./RoundRules.jsx";
import LiveClock from "./LiveClock.jsx";
import JeopardyBoard from "./JeopardyBoard.jsx";

/** Rounds whose question is nothing but text need less room for it. */
const TEXT_ONLY = ["classic", "truefalse", "higherlower", "number", "typeit"];

// Everything here is worked with the thumb.
const BIG = "qn-arrive w-full px-3 py-3.5 text-base";
const WIDE = `col-span-2 ${BIG}`;
const HALF = "qn-arrive w-full gap-1.5 px-2 py-3.5 text-sm leading-tight";

/** A small square button: −1, +1. */
const Step = ({ label, className = "", children, ...props }) => (
  <button
    aria-label={label}
    className={`shrink-0 rounded-lg border border-stone-300 bg-white text-stone-600 transition duration-200 ease-spring active:scale-75 disabled:opacity-30 dark:border-stone-600 dark:bg-stone-800 dark:text-stone-200 ${FOCUS} ${className}`}
    {...props}
  >
    {children}
  </button>
);

/**
 * @param {object} props
 * @param {string} props.code Room code from the URL (#/host/<code>).
 */
export default function HostRemoteView({ code }) {
  const { t } = useI18n();
  const room = usePresenterRoom(code, { host: true });
  const { status, present, live, alive, hostAux, sendCtrl, buzzer, screens } = room;
  useFollowEdition(room.edition); // the host's screen decides
  const { edition } = useEdition();
  useLiveCues(room, { gate: false }); // the scenery travels along
  const [anyGuess, setAnyGuess] = useState(""); // anythingle: the name the host is naming
  const online = status === "connected";
  const stage = live?.stage || present?.stage || "idle";
  const waiting = beforeStart(stage); // the first round is still to come
  const type = present?.roundType;
  // What `live` says about a question only counts when it is about the present one (same guard the TV
  // uses) — otherwise a just-changed question briefly shows how the previous one came out.
  const presentQKey = present?.qKey || "";
  const now = !live?.qKey || live.qKey === presentQKey ? live : null;
  const revealed = !!now?.revealed;
  // Pub-quiz round phases: collect (lock answers, no reveals) vs the review pass.
  const reviewPass = !!now?.review;
  const batchCollect = present?.roundReveal === "end" && !reviewPass;
  const value = now?.value || 0;
  const morphRunning = !!now?.morphRunning; // mirrored auto-demorph clock (for the start/pause label below)
  const morphProgress = now?.morphProgress || 0;
  const hintsShown = reviewPass ? Infinity : now?.hintsShown || 1; // (the review shows them all)
  // Who Knows More: the auction state rides `live`; the full answer list rides the
  // host-only topic (`hostAux`) so the host can tap correct answers from the phone.
  const wkk = now?.whoknows || null;
  const wkPhase = wkk?.phase || "auction";
  const wkAnswers = hostAux?.whoknows?.answers || [];
  const wkPicked = (wkk?.picked || []).map((p) => p.i);
  // (right ones that aren't on the list come after it)
  const wkRows = [...wkAnswers.keys(), ...wkPicked.filter((ai) => wkAnswers.length && ai >= wkAnswers.length)];
  const wkClaimed = wkk?.claimed ?? 1;
  // Another step that makes it easier: the next hint or clue, a longer clip, a defuse (via the
  // "hint" ctrl). A morph runs by itself; there it stops and goes on.
  const ladder = (() => {
    const { q } = present || {};
    if (type === "hints" || type === "connect") return openCards(type, q, Infinity).length > hintsShown;
    if (type === "fusion" || (type === "clip" && clipLadderActive(q))) return (now?.step || 0) < (q?.steps || 0);
    return type === "morph" && morphProgress < 1;
  })();
  // Something to play: the clip itself, or one among the open hints and clues.
  const hasClip = type === "video" || type === "clip" || openCards(type, present?.q, hintsShown).some(isClip);

  // The best on top. Sorted anew with every question, and not under the very finger that
  // is handing out the points.
  const standings = live?.standings || [];
  const order = useMemo(
    () => [...standings].sort((a, b) => b.score - a.score).map((s) => s.id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [stage, presentQKey, standings.length],
  );
  const players = [...standings].sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));

  /* What the buttons are about. Whenever that changes, others take their place. */
  const guard = useClickGuard(
    [live && momentOf(live), hintsShown, now?.step, wkPhase, buzzer?.id]
      .concat(now?.toplist?.active?.name, now?.anythingle?.active?.name)
      .join(),
  );

  // (Nothing may stick out at the sides, like the last word of the countdown when it comes
  // flying in: a phone then makes the whole page wider, scenery included.)
  const shell = (children) => (
    <div
      onClickCapture={guard}
      className="qn-app-bg flex min-h-[100dvh] flex-col overflow-x-clip px-4 pb-6 pt-9 text-stone-900 antialiased dark:text-stone-100"
    >
      <Backdrop />
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col">
        <div className={`mb-3 ${BAR}`}>
          <h1 className="flex min-w-0 items-center gap-2 px-1.5 py-1 text-lg font-bold tracking-tight">
            <Gamepad2 size={20} className="shrink-0 text-indigo-600 dark:text-indigo-300" />
            <span className="truncate">{t("host.title")}</span>
          </h1>
          <span
            className={`mr-1 inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-1 text-xs font-medium ${
              online
                ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                : "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"
            }`}
          >
            {online ? <Wifi size={12} /> : <WifiOff size={12} />}
            {code}
          </span>
        </div>
        {children}
      </div>
    </div>
  );

  if (!online || !alive || !present) {
    return shell(
      <div className="flex flex-1 flex-col items-center justify-center text-center">
        <div className="qn-float mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-stone-100 dark:bg-stone-800">
          <Gamepad2 size={34} className="text-stone-400" />
        </div>
        <h2 className="qn-headline text-2xl font-bold">
          <Words text={online ? t("host.waiting") : t("present.connecting")} />
        </h2>
        <p className={`mt-2 ${ON_SCENE}`}>{t("present.roomCode", { code })}</p>
      </div>,
    );
  }

  // The countdown and the flight to the first round: this phone flies along.
  if (stage === "start" && live?.launch)
    return shell(
      <>
        <div className="flex h-11 items-start justify-end">
          <SkipFlight onSkip={() => sendCtrl("start")} />
        </div>
        {room.launching && <Countdown />}
      </>,
    );

  const roundLabel = type ? t(`round.${type}.label`) : "";
  const TypeIcon = type ? TYPES[type]?.icon : null;
  const asking = stage === "question" && !!present.q && !!type;
  const racing = asking && !revealed && isBuzzRace({ type, reveal: present.roundReveal });
  // Points are handed out once the answer is known, as on the main screen. (Never in a
  // whoknows round: it isn't revealed, and does its own scoring.)
  const awarding = asking && revealed && value > 0;

  // What the others see right now, small: the round that comes up, the question (so map
  // rounds don't need the PC; no pins can be placed here), or that it's all over.
  const mirror = asking ? (
    <RoundBody
      type={type}
      q={present.q}
      revealed={revealed}
      hintsShown={now?.hintsShown || 1}
      step={now?.step || 0}
      morphProgress={morphProgress}
      reveal={now?.reveal || null}
      transport={now?.transport || null}
      compact
      qKey={presentQKey}
      whoknows={wkk}
      anythingle={now?.anythingle || null}
      toplist={now?.toplist || null}
      tally={now?.tally || null}
      review={reviewPass}
      players={standings}
      value={value}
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
        {stage === "lobby" ? t("start.lobby") : t("start.facts", { rounds: present.total, n: standings.length })}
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
      {stage === "intro" && type && (
        <>
          <p className="mt-1 text-sm text-stone-600 dark:text-stone-300">{t(`round.${type}.desc`)}</p>
          <RoundRules rules={present.rules} />
        </>
      )}
    </div>
  );

  return shell(
    <div className="flex flex-1 flex-col">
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
          {stage === "question" && reviewPass && (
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
              <LiveClock key={presentQKey} clock={now.clock} />
            </button>
          )}
          {!waiting && (
            <span className="ml-auto shrink-0">
              {t("play.roundProgress", { n: (present.ri || 0) + 1, total: present.total || 1 })}
            </span>
          )}
        </div>
        <Swap
          id={asking ? presentQKey : `${stage}-${present.ri}`}
          box={`mt-2 overflow-hidden transition-[height] duration-500 ease-glide ${
            !asking
              ? ""
              : type === "toplist" && !revealed
                ? "h-[14vh]"
                : TEXT_ONLY.includes(type)
                  ? "h-[24vh]"
                  : "h-[38vh]"
          }`}
          className={asking ? "h-full overflow-y-auto [&_.qn-answer]:text-2xl [&_h2]:text-xl" : ""}
        >
          {mirror}
        </Swap>
      </div>

      <Glide className="flex flex-col">
        {/* who it is that wants to answer, and whether they were right */}
        {buzzer && stage === "question" && !revealed && (
          <div
            key={buzzer.id}
            className="qn-pop mb-3 rounded-2xl border-4 border-white bg-indigo-600 p-2 text-white shadow-xl dark:border-stone-900"
          >
            <div className="flex items-center gap-3 text-lg font-bold leading-tight">
              <Avatar color={buzzer.color} emoji={buzzer.emoji} name={buzzer.name} size={44} className="qn-hop" />
              {t("play.buzzedFirst", { name: buzzer.name })}
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {[true, false].map((right) => (
                <button
                  key={right}
                  onClick={() => sendCtrl("judge", { right, id: buzzer.id })}
                  className={`flex items-center justify-center gap-2 rounded-xl py-4 text-lg font-bold transition duration-200 ease-spring active:scale-90 ${
                    right ? "bg-emerald-600" : "bg-red-600"
                  } ${FOCUS}`}
                >
                  {right ? <Check size={22} strokeWidth={3} /> : <X size={22} strokeWidth={3} />}
                  {t(right ? "play.right" : "play.wrong")}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* primary controls */}
        <Glide key="controls" className="grid grid-cols-2 gap-2.5">
          {stage === "start" && (
            <Button key="launch" className={`${WIDE} py-5 text-xl`} onClick={() => sendCtrl("start")}>
              <SetOffIcon /> {t("start.button")}
            </Button>
          )}
          {waiting && (
            <div key="tv" className={`qn-arrive col-span-2 px-3.5 py-3 ${cardCls}`}>
              <p className="flex items-center gap-2 font-semibold">
                <Tv size={18} className="text-indigo-600 dark:text-indigo-400" /> {t("devices.tv")}
                <span className="ml-auto">
                  <Lamp on={screens.tvs > 0}>{t(screens.tvs ? "devices.there" : "devices.notYet")}</Lamp>
                </span>
              </p>
              <p className="mt-1.5 text-xs text-stone-500 dark:text-stone-400">
                {screens.tvs
                  ? t(`devices.${tvNews(screens, { asked: !!room.tvWish?.on, loud: !!live?.soundOnTv })}`)
                  : t("host.tvMissing")}
              </p>
            </div>
          )}
          {stage === "intro" && (
            <Button key="start" className={WIDE} onClick={() => sendCtrl("startRound")}>
              <Play size={18} /> {t("play.startRound")}
            </Button>
          )}
          {stage === "board" && present.board && !live?.showRecap && (
            <div key="board" className="col-span-2">
              <JeopardyBoard board={present.board} size="remote" onPick={(ci, qi) => sendCtrl("tile", { ci, qi })} />
            </div>
          )}
          {stage === "board" && (live?.showRecap || boardDone(present.board)) && (
            <Button key="continue" className={WIDE} onClick={() => sendCtrl("advance")}>
              <ArrowRight size={18} /> {t("play.continue")}
            </Button>
          )}

          {stage === "question" && type === "whoknows" && (
            <Glide key="whoknows" className={`col-span-2 flex flex-col gap-3 p-3 ${cardCls}`}>
              {/* AUCTION — pick the winner + their claim, then award the category */}
              {wkPhase === "auction" && (
                <div key="auction" className="flex flex-col gap-3">
                  <p className="text-center text-sm font-semibold">{t("play.wkPickWinner")}</p>
                  <div className="flex flex-wrap justify-center gap-2">
                    {standings.map((s) => (
                      <button
                        key={s.id}
                        onClick={() => sendCtrl("wkWinner", { id: s.id })}
                        className={`inline-flex items-center gap-2 rounded-full border-2 px-3 py-2 text-sm font-medium transition duration-300 ease-spring active:scale-90 ${FOCUS} ${
                          wkk?.winnerId === s.id
                            ? "scale-105 border-violet-400 bg-violet-50 text-violet-700 dark:border-violet-400 dark:bg-violet-500/10 dark:text-violet-100"
                            : "border-stone-300 bg-white dark:border-stone-600 dark:bg-stone-800"
                        }`}
                      >
                        <Avatar color={s.color} emoji={s.emoji} name={s.name} size={20} /> {s.name}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center justify-center gap-3">
                    <span className="text-sm font-medium text-stone-600 dark:text-stone-300">{t("play.wkClaim")}</span>
                    <Step label="-1" className="p-2.5" onClick={() => sendCtrl("wkClaim", { by: -1 })}>
                      <Minus size={16} />
                    </Step>
                    <span
                      key={wkClaimed}
                      className="qn-beat inline-block w-10 text-center text-2xl font-bold tabular-nums"
                    >
                      {wkClaimed}
                    </span>
                    <Step
                      label="+1"
                      className="p-2.5"
                      disabled={wkAnswers.length > 0 && wkClaimed >= wkAnswers.length}
                      onClick={() => sendCtrl("wkClaim", { by: 1 })}
                    >
                      <Plus size={16} />
                    </Step>
                  </div>
                  <Button disabled={!wkk?.winnerId} className={BIG} onClick={() => sendCtrl("wkAward")}>
                    <Gavel size={18} /> {t("play.wkAward")}
                  </Button>
                </div>
              )}

              {/* ANSWERING — tap each correct answer the player gives (regrants the
                  clock); the turn never auto-busts, so this works after time is up */}
              {wkPhase === "answering" && (
                <div key="answering" className="flex flex-col gap-3">
                  <p className="text-center text-xs text-stone-600 dark:text-stone-300">{t("play.wkClickHint")}</p>
                  <div
                    className={`qn-stagger grid gap-1.5 ${wkAnswers.length > LONG_LIST ? "grid-cols-2" : "grid-cols-1 sm:grid-cols-2"}`}
                  >
                    {wkRows.map((ai) => {
                      const got = wkPicked.includes(ai);
                      return (
                        <button
                          key={ai}
                          aria-pressed={got}
                          onClick={() => sendCtrl("wkPick", { i: ai, on: !got })}
                          className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left text-sm font-medium transition duration-300 ease-spring active:scale-95 ${FOCUS} ${
                            got
                              ? "border-emerald-400 bg-emerald-50 text-emerald-700 dark:border-emerald-500/50 dark:bg-emerald-500/10 dark:text-emerald-300"
                              : "border-stone-200 bg-white dark:border-stone-600 dark:bg-stone-800"
                          }`}
                        >
                          <span>
                            {wkk?.ordered && ai < wkAnswers.length ? `${ai + 1}. ` : ""}
                            {wkAnswers[ai] ?? t("play.wkExtra")}
                          </span>
                          {got && <Check size={16} className="qn-pop shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                  <Button variant="outline" className={BIG} onClick={() => sendCtrl("wkExtra")}>
                    <Plus size={18} /> {t("play.wkExtra")}
                  </Button>
                  <Button variant="danger" className={BIG} onClick={() => sendCtrl("wkBust")}>
                    {t("play.wkEndTurn")}
                  </Button>
                </div>
              )}

              {/* DONE — showcase the full list, then advance */}
              {wkPhase === "done" && (
                <div key="done" className="flex flex-col gap-3">
                  <Button
                    variant="outline"
                    className={BIG}
                    onClick={() => sendCtrl("wkShowAll", { on: !wkk?.showAll })}
                  >
                    {wkk?.showAll ? t("play.wkHideAll") : t("play.wkShowAll")}
                  </Button>
                  <Button className={BIG} onClick={() => sendCtrl("advance")}>
                    <ArrowRight size={18} /> {t("host.next")}
                  </Button>
                </div>
              )}
            </Glide>
          )}

          {stage === "question" && type === "anythingle" && !revealed && (
            <div key="anythingle" className="col-span-2 flex flex-col gap-2.5">
              <form
                className="flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  const n = anyGuess.trim();
                  if (!n) return;
                  sendCtrl("anyGuess", { name: n });
                  setAnyGuess("");
                }}
              >
                <CharacterField
                  entries={ANYTHINGLE_DB}
                  value={anyGuess}
                  onChange={setAnyGuess}
                  onSelect={(n) => {
                    sendCtrl("anyGuess", { name: n });
                    setAnyGuess("");
                  }}
                  placeholder={t("play.anyGuessPlaceholder")}
                  className="flex-1"
                  showStatus
                />
                <Button type="submit" variant="accent" disabled={!anyGuess.trim()} className="px-4 text-base">
                  {t("play.anyGuess")}
                </Button>
              </form>
              <Button variant="outline" className={BIG} onClick={() => sendCtrl("anyAdvance")}>
                <ArrowRight size={18} /> {t("play.anyAdvance")}
              </Button>
              <p className={`text-center text-xs ${ON_SCENE}`}>{t("play.anyRemoteHint")}</p>
            </div>
          )}

          {stage === "question" && type === "toplist" && !revealed && (
            <div key="toplist" className="col-span-2 flex flex-col gap-2.5">
              {/* the full hidden board rides the host-only topic — tap what was named */}
              <p className={`text-center text-xs ${ON_SCENE}`}>{t("play.topTapHint")}</p>
              <div className="qn-stagger grid grid-cols-1 gap-1.5">
                {(hostAux?.toplist?.entries || []).map((e, i) => {
                  const isFound = (now?.toplist?.found || []).some((f) => f.i === i);
                  return (
                    <button
                      key={i}
                      disabled={isFound}
                      onClick={() => sendCtrl("topHit", { i })}
                      className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-sm transition duration-300 ease-spring active:scale-95 ${FOCUS} ${
                        isFound
                          ? "border-yellow-400 bg-yellow-50 dark:border-yellow-500/50 dark:bg-yellow-500/10"
                          : "border-stone-200 bg-white dark:border-stone-600 dark:bg-stone-900"
                      }`}
                    >
                      <span className="w-6 shrink-0 text-center font-pixel text-[10px] text-stone-500 dark:text-stone-400">
                        {i + 1}
                      </span>
                      <span className="min-w-0 flex-1 truncate font-medium">{e.name}</span>
                      {e.value && (
                        <span className="shrink-0 text-xs text-stone-500 dark:text-stone-400">{e.value}</span>
                      )}
                      {isFound && <Check size={16} className="qn-pop shrink-0 text-yellow-600 dark:text-yellow-300" />}
                    </button>
                  );
                })}
              </div>
              <Button variant="outline" className={BIG} onClick={() => sendCtrl("topMiss")}>
                <ArrowRight size={18} /> {t("play.topMiss")}
              </Button>
            </div>
          )}

          {stage === "question" && type !== "whoknows" && !revealed && (
            <Button
              key="reveal"
              variant={batchCollect ? "accent" : "dark"}
              className={WIDE}
              onClick={() => sendCtrl("reveal")}
            >
              {batchCollect ? <Check size={18} /> : <Eye size={18} />}
              {batchCollect ? t("play.lockNext") : t("play.revealAnswer")}
            </Button>
          )}
          {asking && hasClip && (
            <div key="media" className="col-span-2 flex flex-col gap-2.5">
              <div className="grid grid-cols-3 gap-2.5">
                <Button variant="outline" className={HALF} onClick={() => sendCtrl("media", { action: "play" })}>
                  <Play size={16} /> {t("play.play")}
                </Button>
                <Button variant="outline" className={HALF} onClick={() => sendCtrl("media", { action: "pause" })}>
                  <Pause size={16} /> {t("play.pause")}
                </Button>
                <Button variant="outline" className={HALF} onClick={() => sendCtrl("media", { action: "restart" })}>
                  <RotateCcw size={16} /> {t("play.restart")}
                </Button>
              </div>
              <label className="flex items-center gap-3 rounded-lg border border-stone-300 bg-white/90 px-4 py-3.5 dark:border-stone-600 dark:bg-stone-900/90">
                {(live?.volume ?? 100) === 0 ? <VolumeX size={18} /> : <Volume2 size={18} />}
                <input
                  type="range"
                  min="0"
                  max="100"
                  step="5"
                  value={live?.volume ?? 100}
                  onChange={(e) => sendCtrl("volume", { value: +e.target.value })}
                  aria-label={t("play.volume")}
                  className="h-1 flex-1 cursor-pointer accent-violet-500"
                />
              </label>
            </div>
          )}
          {asking && !revealed && ladder && (
            <Button key="hint" variant="accent" className={WIDE} onClick={() => sendCtrl("hint")}>
              <Lightbulb size={18} />{" "}
              {type === "clip"
                ? t("play.extendClip")
                : type === "connect"
                  ? t("play.nextClue")
                  : type === "morph"
                    ? morphRunning
                      ? t("play.pauseDemorph")
                      : morphProgress > 0
                        ? t("play.resumeDemorph")
                        : t("play.startDemorph")
                    : t("host.hint")}
            </Button>
          )}
          {stage === "question" && type !== "whoknows" && (
            <Button
              key={revealed ? "next" : "skip"}
              variant={revealed ? "dark" : "outline"}
              className={racing ? HALF : WIDE}
              onClick={() => sendCtrl("advance")}
            >
              <ArrowRight size={18} /> {revealed ? t("host.next") : t("play.skipQuestion")}
            </Button>
          )}
          {racing && (
            <Button key="resetBuzz" variant="outline" className={HALF} onClick={() => sendCtrl("resetBuzz")}>
              <Bell size={18} /> {t("host.resetBuzz")}
            </Button>
          )}
          {["intro", "board", "question"].includes(stage) && (
            <Button key="skipRound" variant="outline" className={HALF} onClick={() => sendCtrl("skipRound")}>
              <SkipForward size={18} /> {t("host.skipRound")}
            </Button>
          )}
          {!waiting && (
            <Toggle
              key="standings"
              icon={BarChart3}
              on={!!live?.showStandings}
              className={stage === "end" ? WIDE : HALF}
              onClick={() => sendCtrl("standings", { on: !live?.showStandings })}
            >
              {t("play.standings")}
            </Toggle>
          )}
          {/* (in the lobby, there is no game yet that could take note of it) */}
          {stage !== "lobby" && (
            <Toggle
              key="soundOnTv"
              icon={Volume2}
              on={!!live?.soundOnTv}
              className={HALF}
              onClick={() => sendCtrl("soundOnTv", { on: !live?.soundOnTv })}
            >
              {t("play.soundOnTv")}
            </Toggle>
          )}
          <Toggle
            key="tvFull"
            icon={Maximize}
            on={screens.full}
            busy={!!room.tvWish?.on}
            disabled={!screens.tvs || !screens.can}
            className={stage === "lobby" ? WIDE : HALF}
            onClick={() => sendCtrl("tvFull", { on: !screens.full })}
          >
            {t("host.tvFull")}
          </Toggle>
          {room.tvWish?.on && !waiting && (
            <p key="press" className={`qn-pop col-span-2 text-center text-xs ${ON_SCENE}`}>
              {t("devices.tvPress")}
            </p>
          )}
        </Glide>

        {/* award + adjust */}
        {!waiting && (
          <div key="award" className="mb-2 mt-5 flex min-h-9 items-center justify-between gap-2">
            <p className={`text-sm font-medium ${PLATE}`}>
              {awarding ? t("host.award", { n: value }) : t("host.scores")}
            </p>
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
        )}
        {!waiting && (
          <Glide key="players" className="qn-stagger flex flex-col gap-1.5">
            {players.map((s) => (
              <div
                key={s.id}
                className={`relative flex items-center gap-2 rounded-xl border px-2.5 py-2 transition-colors duration-500 ${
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
                <span className="min-w-0 flex-1 truncate text-sm font-semibold">
                  {s.name}
                  {/* wrong just now: the others may try */}
                  {asking && !revealed && room.out.includes(s.id) && (
                    <X size={16} strokeWidth={4} className="qn-pop ml-1 inline text-red-500" />
                  )}
                </span>
                <AnimatedNumber value={s.score} pop className="min-w-7 shrink-0 text-center font-pixel text-sm" />
                <ScoreGain value={s.score} className="-top-1 left-1/2 text-base" />
                {/* fine tweak ±1 */}
                <Step label="-1" className="p-2" onClick={() => sendCtrl("adjust", { id: s.id, delta: -1 })}>
                  <Minus size={14} />
                </Step>
                <Step label="+1" className="p-2" onClick={() => sendCtrl("adjust", { id: s.id, delta: 1 })}>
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
            ))}
          </Glide>
        )}
      </Glide>
    </div>,
  );
}
