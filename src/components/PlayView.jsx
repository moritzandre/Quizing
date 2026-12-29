/* ====================================================================
   PLAY VIEW (round intro → questions/board → final scores)
   ==================================================================== */

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  RotateCcw,
  ArrowRight,
  Eye,
  Lightbulb,
  Share2,
  Sparkles,
  MapPin,
  TimerReset,
  Pause,
  Play,
  FastForward,
  Volume2,
  VolumeX,
  Gavel,
  Radio,
  Bell,
  Maximize,
  Minimize,
  SlidersHorizontal,
  ListOrdered,
  ListChecks,
  Plus,
  Minus,
  X,
  Check,
  MonitorSmartphone,
  BarChart3,
  Coffee,
  Hourglass,
  MessagesSquare,
  PanelRight,
} from "lucide-react";
import {
  uid,
  num,
  str,
  nextNonEmpty,
  WHOKNOWS_SECS,
  LONG_LIST,
  HOST_RUN_TYPES,
  LADDER_TYPES,
  isBuzzRace,
  admitPhones,
  isChat,
  isReserved,
  chatDevice,
  questionKey,
  takesTurns,
  HOST_DEVICE,
  auctionOf,
  withoutPlayer,
  momentOf,
  fmtClock,
  morphValue,
  morphValueAt,
  hintValue,
  crowdWinners,
  answersTogether,
  speedCounts,
  scoreAnswers,
  answerRows,
  roundRules,
  clipLadderActive,
  clipEnd,
  clipValues,
  onlyHeard,
  openCards,
  isClip,
  mediaSource,
  hintHasContent,
  buildPresentQ,
  boardDone,
  jeopardyBoard,
  buildLive,
  buildHostAux,
  BINARY_TYPES,
  NOTED_TYPES,
  BATCHABLE_TYPES,
  BATCH_NATIVE_INPUT,
  pickRecapVariant,
  mapillaryEmbedUrl,
  anyTurnOrder,
  gradeAnythingle,
  anyCellValue,
  matchAnyEntity,
  normText,
  otherNames,
  isAnyTarget,
  makeAnyChar,
  ANY_QUOTE_AFTER,
  ANY_COLORS_AFTER,
  letterTiles,
} from "../lib/model.js";
import {
  FOCUS,
  BAR,
  COVERED,
  ON_SCENE,
  PLATE,
  SCENE_PLATE,
  Button,
  IconButton,
  ConfirmDelete,
  Avatar,
  AnimatedNumber,
  Words,
  accentFor,
  optionsFor,
  colorAt,
  emojiAt,
  SoundToggle,
  prefersReducedMotion,
} from "./ui.jsx";
import { useI18n } from "../i18n/I18nProvider.jsx";
import { useEdition } from "./EditionProvider.jsx";
import { Backdrop, RoundGate, RoundTrail, TimerGauge } from "./kit.jsx";
import Glide from "./Glide.jsx";
import Modal, { Overlay } from "./Modal.jsx";
import Swap from "./Swap.jsx";
import MapillaryEmbed from "./MapillaryEmbed.jsx";
import { LEAD, isTimed } from "../lib/clipTime.js";
import { emitCue } from "../lib/cues.js";
import { goFull, onFull } from "../lib/fullscreen.js";
import { COUNT, DEPARTURE, LAUNCH, NO_SKIP, crewOf } from "../lib/launch.js";
import { hushSound, playSound } from "../lib/sound.js";
import { everySecond, ticking } from "../lib/ticker.js";
import { rightAnswers } from "../lib/stream/chatRound.js";
import { useClickGuard } from "./useClickGuard.js";
import { DevicesDialog } from "./Devices.jsx";
import StartView, { Launching } from "./StartView.jsx";
import ScoreBar from "./ScoreBar.jsx";
import FinalScores from "./FinalScores.jsx";
import PodiumClimb from "./PodiumClimb.jsx";
import RoundRecap from "./RoundRecap.jsx";
import RoundRules from "./RoundRules.jsx";
import { Faces, Outcome, OutcomeStrip } from "./Outcome.jsx";
import JeopardyBoard from "./JeopardyBoard.jsx";
import LeafletMap from "./LeafletMap.jsx";
import MediaPlayer from "./MediaPlayer.jsx";
import MorphImage from "./MorphImage.jsx";
import FusionImage from "./FusionImage.jsx";
import QuizPicture from "./QuizPicture.jsx";
import HintMedia from "./HintMedia.jsx";
import LetterTiles from "./LetterTiles.jsx";
import NumberField from "./NumberField.jsx";
import NumberTiles from "./NumberTiles.jsx";
import GuessTrack from "./GuessTrack.jsx";
import SpectrumBar from "./SpectrumBar.jsx";
import { TraitForm, GuessGrid, TraitLegend, CharacterField, AnyQuote, AnyColors } from "./anythingleTraits.jsx";
import { tableDone, useAutopilot } from "./show/useAutopilot.js";
import { byChat, useOnAir } from "./show/useOnAir.js";

/** Everybody has a colour: the one they picked on their phone, else the next one of the palette. */
const dressed = (players) => players.map((p, i) => (p.color ? p : { ...p, color: colorAt(i) }));

/** Number of questions in a round (jeopardy counts clues across categories). */
const roundCount = (r) =>
  r.type === "jeopardy"
    ? (r.categories || []).reduce((n, c) => n + (c.questions?.length || 0), 0)
    : r.questions?.length || 0;

// Blank lines in the hints textarea aren't real hint steps; ignore them so the
// value math and the displayed ladder match the builder's hint count.
const realHints = (hints) => (hints || []).filter(hintHasContent);
const ptsOr = (n, d) => (Number.isFinite(n) ? n : d);
const MORPH_DEMORPH_MS = 24000; // full continuous demorph runs over ~24s (slow); buzzing pauses it
const MORPH_TICK_MS = 200;
const MORPH_RETRY = 0.2; // so much clearer the picture has to be before a wrong guesser may try again
const FANFARE_MS = 900; // so long the song waits before it goes on after the answer
const SAME_TAP_MS = 700; // twice on the same answer within this time counts as once
const CHAT_SAYS_MS = 2500; // so long everybody can read what a chat has said at the buzzer before it counts
const PIN_GRACE = 4000; // so long somebody who has set a pin may still move it, before the autopilot goes on
const ENTER_MS = 800; // Enter doesn't mean what has come up less than this ago
/** Commands of the remote that are meant for the moment in which they were tapped. */
const GOES_ON = ["start", "startRound", "reveal", "advance", "skipRound"];

/* ---- the parts of a question screen ---- */

/** Its layouts (of a Glide): everything in the middle of the screen, or around something that
    takes all the room there is. */
const CENTERED = "flex flex-1 flex-col items-center justify-center pb-6 text-center short:pb-2";
const FILLING = "flex h-full min-h-0 flex-col pb-2 text-center";
/** … or, for a host who answers as well, in the middle, but no higher than the screen: what the answer is given with
    gets smaller before anything has to be scrolled. */
const FITTING = "flex min-h-0 flex-1 flex-col items-center justify-center-safe pb-6 text-center short:pb-2";
/** Below a picture or a clip there is room for the answer and a button from the start, so the
    picture doesn't have to move for them. On a laptop they stand side by side and leave more to it. */
const FOOT =
  "mt-3 flex min-h-32 shrink-0 flex-col items-center justify-center gap-3 short:mt-1.5 short:min-h-16 short:flex-row short:gap-6";
/** What lies over this page leaves the panel of a show beside it alone. */
const BESIDE = "right-[var(--side,0px)]";
/** Where the way on is: below everything else, but never out of sight. */
const WAY_ON = "sticky bottom-2 z-10";

/** What is being asked. Its width goes with the size of the letters. (In a low window beside the panel of a show, it
    rather gets wider than higher.) */
const Question = ({ big = false, children }) => (
  <h2
    className={`qn-headline mx-auto w-full max-w-[18em] shrink-0 text-balance font-bold leading-snug tracking-tight farm:short:max-w-[26em] farm:short:leading-tight [.qn-present_&]:max-w-[12.8em] short:[.qn-onair_&]:max-w-[25em] ${
      big ? "text-3xl md:text-5xl short:md:text-4xl" : "text-2xl md:text-4xl short:md:text-3xl"
    }`}
  >
    <Words text={children} />
  </h2>
);

/** How many of the viewers were for something, in a show. */
const Percent = ({ n }) => (
  <span className="qn-pop text-sm font-bold tabular-nums text-stone-500 dark:text-stone-300">{n} %</span>
);

/** How far down the page something belongs, wherever it may be flying right now. */
const depth = (el) => (el ? el.offsetTop + depth(el.offsetParent) : 0);

/** What has just been opened or revealed (`now`) comes into view by itself, above the button that is always
    there: a new hint with as little scrolling as possible, the answer (`lead`) with as much as there is room
    for of what follows it. */
const InSight = ({ now = true, lead = false, as: Box = "div", ...rest }) => {
  const box = useRef(null);
  useEffect(() => {
    if (!now) return;
    const it = box.current;
    const pane = it.closest(".qn-swap-in");
    const y = depth(it) - depth(pane);
    pane.scrollTo({
      top: lead ? y - 24 : Math.max(pane.scrollTop, y + it.offsetHeight + 80 - pane.clientHeight),
      behavior: prefersReducedMotion() ? "auto" : "smooth",
    });
  }, [now, lead]);
  return <Box ref={box} {...rest} />;
};

/** The parts of a game that every question starts with … */
const FRESH_QUESTION = {
  revealed: false,
  hintsShown: 1,
  awarded: {},
  guesses: {},
  anythingle: null,
  toplist: null,
  whoknows: null,
};
/** … and every round. */
const FRESH_ROUND = { ...FRESH_QUESTION, qi: 0, tile: null, batch: {}, reviewing: false };

/**
 * Host-facing game screen; drives a game object via setGame (persisted by the app shell).
 * @param {object} props
 * @param {?object} [props.show] In a game for an audience: the conductor of its chats (lib/stream/chats.js). Without
 *   one, this is a game in somebody's living room, and nothing about it is different.
 * @param {boolean} [props.takeOff] START has been pressed already, in the studio.
 * @param {object} [props.parts] What is only needed in a show, see show/ShowGame.jsx …
 * @param {{open: boolean, turn: (open: boolean) => void}} [props.side] … and its panel, beside this page.
 */
export default function PlayView({ game: saved, setGame, onExit, room, show = null, takeOff = false, parts, side }) {
  const { t, lang } = useI18n();
  const { edition } = useEdition();
  const game = { ...saved, players: dressed(saved.players) };
  const quiz = game.quiz;
  const round = quiz.rounds[game.ri];
  // (On top of whatever the game is by now: after a dropout, several taps of the remote arrive at once,
  // and "next" must not take back the points of the tap before it.)
  const upd = (patch) => setGame((now) => now && { ...now, ...patch });
  const buzzerOn = !!room?.enabled;

  /* Before the first round everybody waits at the place of departure. `launching` = the countdown is running,
     or the flight to round 1. It isn't part of the game: loaded again in the middle of it, this page is back at
     the start. */
  const atStart = game.stage === "start";
  const [launching, setLaunching] = useState(takeOff && atStart);
  const launchedAt = useRef(0);

  // Map a phone deviceId to its scoring entity (a solo player or a team).
  const entityForDevice = (deviceId) => game.players.find((p) => (p.deviceIds || []).includes(deviceId));
  // Re-key a {deviceId: value} map (room.pins / room.answers) by entity id.
  const mapByEntity = (deviceMap) => {
    const out = {};
    for (const [d, v] of Object.entries(deviceMap || {})) {
      const e = entityForDevice(d);
      if (e) out[e.id] = v;
    }
    return out;
  };

  const isJeop = round?.type === "jeopardy";
  // The question that is on (at jeopardy: the one behind the open tile).
  const q = isJeop ? round.categories?.[game.tile?.ci]?.questions?.[game.tile?.qi] : round?.questions?.[game.qi];
  // Pub-quiz round: collect every answer first (no reveals), then a review pass
  // re-iterates the questions revealing + scoring from the locked-in batch.
  const batched = !isJeop && round?.reveal === "end" && BATCHABLE_TYPES.includes(round?.type);
  const reviewing = batched && !!game.reviewing;
  // The countdown of a question. Who Knows More has a clock per answer instead (`wkSecs`), and
  // in the review pass the answers are locked in already.
  const timerSecs = reviewing || round?.type === "whoknows" ? 0 : round?.timer || 0;
  const qKey = questionKey(game);
  /* What there is to choose from, as it stands on the screen. */
  const options = !q
    ? null
    : BINARY_TYPES.includes(round.type)
      ? optionsFor(round.type, q, t)
      : round.type === "crowdsays"
        ? q.options || []
        : null;

  /* --- all hooks must run unconditionally, before any early return --- */

  /* award sign (+/-), reset per question; negative only offered for jeopardy */
  const allowNegative = isJeop;
  const [sign, setSign] = useState(1);

  /* whose pin is being placed in a map round (host-side) */
  const [guessFor, setGuessFor] = useState(null);

  /* morph round reveal step (0 = fully obscured); also the clip-ladder step + fusion defuse step */
  const [morphStep, setMorphStep] = useState(0);
  /* morph round continuous demorph: progress 0→1 (0 = fully morphed) + whether it's auto-running */
  const [morphP, setMorphP] = useState(0);
  const [morphRunning, setMorphRunning] = useState(false);

  /* media transport for clips/video: the stage (this screen or the TV) plays/pauses/restarts from
     this. `at` = which of the open hints or clues it is for (null: whatever is playing). `soundOnTv`
     moves the stage (audio) to the TV. While people play from home it says besides which second of the clip
     is on when, so that all of them hear the same (lib/clipTime.js). */
  const [transport, setTransport] = useState({ n: 0, action: "idle", at: null });
  const [tvSound, setTvSound] = useState(false);
  const [volume, setVolume] = useState(100); // clip/audio playback volume (0-100), applied to the stage player
  const goOn = useRef(0); // the timer after which a song goes on
  const tooEarly = useRef(null); // what was pressed while the question was still on its way to everybody (in a show)
  const [clips] = useState(() => parts?.createClips()); // where every clip is (only in a show)

  const sendTransport = (action, at = null) => {
    if (onAir.unseen) return void (tooEarly.current = [action, at]);
    clearTimeout(goOn.current);
    const place = clips?.press(action, at);
    setTransport((tr) => ({ n: tr.n + 1, action, at, ...place }));
    const wait = (place?.t ?? 0) - Date.now();
    if (wait > 0) room.news?.(null, wait); // (how quick somebody is at the buzzer counts from when it begins)
  };
  // Extending the clip ladder replays from the start at the new (longer) length.
  const extendClip = (steps) => {
    setMorphStep((s) => Math.min(steps, s + 1));
    sendTransport("restart");
  };

  /* "Who Knows More": auction → answering → done. It is part of the game, so that a page that has been
     loaded again doesn't auction (and pay) the same category twice. Only the clock starts anew. */
  const wk = auctionOf(game);
  const [wkLeft, setWkLeft] = useState(0); // per-answer countdown (seconds)
  const wkSecs = round?.timer || WHOKNOWS_SECS; // seconds per answer for this round

  /* map round: show the Mapillary street view instead of the map (UI-only) */
  const [streetOn, setStreetOn] = useState(false);

  /* Anythingle (Wordle x Guess-Who): the host's guess input + the inline
     "add unknown character" form (UI-only). Resolution + grading is host-side. */
  const [anyInput, setAnyInput] = useState("");
  const [anyAdd, setAnyAdd] = useState(null); // a char being added when a guess isn't known, else null
  const anyCacheRef = useRef({}); // per-round resolved-entity cache (normText(name) → char)
  const anyDbRef = useRef(null); // lazily-loaded bundled character DB module
  const [anyDbReady, setAnyDbReady] = useState(false);
  // Lazy-load the curated character DB the first time an anythingle round renders.
  useEffect(() => {
    if (round?.type !== "anythingle" || anyDbRef.current) return;
    let live = true;
    import("../data/anythingle.js")
      .then((m) => {
        if (live) {
          anyDbRef.current = m;
          setAnyDbReady(true);
        }
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [round?.type]);

  /* host UI toggles (not persisted): projector layout + score/round panels */
  const [pres, setPres] = useState(false);
  const [editScores, setEditScores] = useState(false);
  const [nav, setNav] = useState(false);
  const [linking, setLinking] = useState(false); // the links for phones, TV and remote
  const [showStandings, setShowStandings] = useState(false); // live podium overlay (host + TV)
  const [recap, setRecap] = useState(false); // between-rounds points-progression overlay
  const [recapVariant, setRecapVariant] = useState(null); // which 8-bit minigame skin

  /* countdown timer (UI-only; not persisted) */
  const [timeLeft, setTimeLeft] = useState(timerSecs);
  const [paused, setPaused] = useState(false);

  /* current question value (points at stake) */
  // Reset the morph clock and the transport SYNCHRONOUSLY when the question changes
  // (render-time pattern). An effect would be too late: the new question would be painted
  // once with the PREVIOUS question's progress (which flashed the fully-clear image), and
  // its clip would find the last "play" on arrival and start by itself.
  const shown = `${qKey}-${reviewing}`;
  const shownRef = useRef(shown);
  if (shownRef.current !== shown) {
    shownRef.current = shown;
    if (morphP !== 0) setMorphP(0);
    if (morphStep !== 0) setMorphStep(0);
    if (morphRunning) setMorphRunning(false);
    if (transport.n) setTransport({ n: 0, action: "idle", at: null });
  }

  const value = (() => {
    if (!q) return 0;
    const worth = ptsOr(q.points, isJeop ? 100 : round.type === "anythingle" ? 30 : 10);
    // In a pub-quiz round everybody answers at once, so nothing gets cheaper on the way.
    if (batched) return worth;
    if (round.type === "hints") return hintValue(q.points, q.minPoints, game.hintsShown, realHints(q.hints).length);
    if (round.type === "connect") return hintValue(q.points, q.minPoints, game.hintsShown, realHints(q.clues).length);
    if (round.type === "morph") return morphValueAt(q.points, morphP, q.minPoints);
    if (round.type === "fusion" || ((round.type === "video" || round.type === "clip") && clipLadderActive(q)))
      return morphValue(q.points, q.steps, morphStep, q.minPoints);
    return worth;
  })();

  /* How long everybody took to answer: a quick right answer earns extra. The stopwatch runs while
     the question is open, and stands still with the timer. */
  const watch = useRef({ ms: 0, since: null });
  const [laps, setLaps] = useState(0); // it was set back to zero this often
  const [took, setTook] = useState({ said: {}, ms: {} }); // by player: the answer, and when it came
  const open = game.stage === "question" && !game.revealed && !recap; // (the last one of a round may have been skipped)

  /* The chats, if this is a show: see show/useOnAir.js. */
  const steps = game.hintsShown + morphStep;
  const onAir = useOnAir({
    ...{ show, room, game, round, q, qKey, options, open, reviewing, value, steps, lang },
    timer: timerSecs,
  });
  const afar = onAir.atHome; // the guests
  const soundOnTv = onAir.on ? onAir.settings.sound === "picture" : tvSound;
  const setSoundOnTv = (on) => (onAir.on ? show.set({ sound: on ? "picture" : "host" }) : setTvSound(on));
  const held = paused || !!room?.buzz || onAir.held; // nobody has to answer against the clock once they have the buzzer
  const standing = paused || onAir.held; // … but the stopwatch goes on

  useEffect(() => {
    setSign(1);
    watch.current = { ms: 0, since: null };
    setLaps((n) => n + 1);
    setTimeLeft(timerSecs);
    setPaused(false);
    setMorphStep(0);
    setMorphP(0);
    setMorphRunning(false);
    setTransport({ n: 0, action: "idle", at: null });
    setWkLeft(wk.phase === "answering" ? wkSecs : 0);
    setStreetOn(false);
    setRecap(false);
    // (in the review the pins are locked, but one from an answer on paper may still be added)
    setGuessFor((reviewing ? game.players.find((p) => !given.pins[p.id]) : game.players[0])?.id ?? null);
    // Anythingle: clear the host input + per-round cache, and seed a fresh turn
    // order (by current standings) + empty board for this question.
    setAnyInput("");
    setAnyAdd(null);
    anyCacheRef.current = {};
    // Seed a fresh board only for a genuinely NEW question — keyed by qKey so a
    // reload/remount of the SAME question keeps the persisted board (guesses,
    // turn, solve) instead of wiping it. `qKey` rides game.anythingle/game.toplist
    // (and survives normalizeGame), so the restored board matches on remount.
    const patch = {};
    if (round?.type === "anythingle" && game.stage === "question") {
      if (game.anythingle?.qKey !== qKey)
        patch.anythingle = { qKey, order: anyTurnOrder(game.players), turn: 0, guesses: [], solvedBy: null };
    } else if (game.anythingle) {
      patch.anythingle = null;
    }
    if (round?.type === "toplist" && game.stage === "question") {
      if (game.toplist?.qKey !== qKey) patch.toplist = { qKey, order: anyTurnOrder(game.players), turn: 0, found: [] };
    } else if (game.toplist) {
      patch.toplist = null;
    }
    if (Object.keys(patch).length) upd(patch);
    // (the stage is part of it: the first question of a round has the same key as its intro)
  }, [qKey, timerSecs, reviewing, game.stage === "question"]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!open || standing) return;
    const w = watch.current;
    w.since = performance.now();
    return () => {
      w.ms += performance.now() - w.since;
      w.since = null;
    };
  }, [open, standing, qKey, laps]);
  // Only a new answer costs time: tapping the same one again doesn't. In a team, the last one to act counts.
  useEffect(() => {
    if (!open) return;
    const { ms, since } = watch.current;
    const now = ms + (since == null ? 0 : performance.now() - since);
    setTook((was) => {
      const said = mapByEntity(room?.answers);
      return {
        said,
        ms: Object.fromEntries(Object.keys(said).map((id) => [id, said[id] === was.said[id] ? was.ms[id] : now])),
      };
    });
  }, [room?.answers]); // eslint-disable-line react-hooks/exhaustive-deps

  /* Everybody's answers, by player: live from the phones, or what was locked in for the review. What a chat says comes
     when all of its viewers are done. Where a streamer and their chat are one, the streamer's own answer counts. */
  const locked = reviewing ? game.batch?.[game.qi] || {} : null;
  const own = locked ? {} : mapByEntity(room?.answers);
  const { answers: chatAnswers, pins: chatPins, shares: chatShares, crowd } = onAir.said;
  const sent = { answers: own, pins: { ...game.guesses, ...mapByEntity(room?.pins) } }; // by people, not by chats
  // (In the review a chat may be counted once more, because something else is right as well. That goes for whatever was
  // its own word, and not where the streamer's answer counts.)
  const chatSpeaks = ([id]) =>
    locked ? id in (locked.shares ?? {}) || locked.answers?.[id] == null : sent.answers[id] == null;
  const counted = Object.fromEntries(Object.entries(mapByEntity(chatShares)).filter(chatSpeaks));
  const given = {
    ids: game.players.map((p) => p.id),
    answers: { ...mapByEntity(chatAnswers), ...(locked ? locked.answers : sent.answers) },
    // (in the review a pin set by hand comes first, so that an answer on paper can still be added)
    pins: locked ? { ...locked.pins, ...game.guesses } : { ...mapByEntity(chatPins), ...sent.pins },
    took: took.ms,
    shares: locked ? { ...locked.shares, ...counted } : counted,
    crowd: locked ? locked.crowd : crowd,
  };
  const rows = game.stage === "question" ? answerRows(round, q, { ...given, awarded: game.awarded }) : [];
  const onMap = round?.type === "map";
  const isIn = ({ answers, pins }, { id }) => (onMap ? !!pins[id] : (answers[id] ?? "") !== "");
  const answered = (p) => isIn(given, p);
  // (Where a streamer and their chat are one, the chat may be done while the streamer is still thinking. In the review
  // everybody's answers are in already.)
  const hasSent = (p) => isIn(locked ? given : sent, p);
  // Nobody waits for a chat to tap something, nor, in a show, for a guest who has gone home. (Their row stays.) Whoever
  // has only lost the page may be back in a moment. If all of them have, they are waited for like anybody else.
  const isOneOf = (p, test) =>
    !onAir.on ||
    hasSent(p) ||
    (p.deviceIds ?? []).some((id) => id === HOST_DEVICE || room.guests.some((one) => one.id === id && test(one)));
  const seated = game.players.filter((p) => !isChat(p) && isOneOf(p, ({ left }) => !left));
  const here = seated.filter((p) => isOneOf(p, ({ standing }) => standing === "in"));
  const people = here.length ? here : seated;
  /* What somebody has typed stands on a stream if it was right. Otherwise the host has a look at it first. */
  const [letOut, setLetOut] = useState(null); // {qKey, ids}
  const isHeld = ({ id, said, pts }) =>
    onAir.on &&
    typeof said === "string" &&
    said !== "" &&
    pts <= 0 &&
    !(letOut?.qKey === qKey && letOut.ids.includes(id));
  const answeredIds = open && answersTogether(round) ? people.filter(hasSent).map((p) => p.id) : [];

  // A buzz auto-pauses the clip on whichever screen is the stage (host or TV), and so does a break. (With people at home
  // it takes a moment to find out who was first, and it stands still from the first press on. A connection that is gone
  // for a moment stops nothing: nobody would press "play" again when it is back.)
  useEffect(() => {
    if (room?.buzz || room?.racing || room?.cover) sendTransport("pause");
  }, [room?.buzz?.deviceId, room?.racing, !!room?.cover]); // eslint-disable-line react-hooks/exhaustive-deps
  // What was started too early starts with the question.
  useEffect(() => {
    const [action, at] = tooEarly.current ?? [];
    tooEarly.current = null;
    if (action && open && !onAir.unseen) sendTransport(action, at);
  }, [qKey, onAir.unseen]); // eslint-disable-line react-hooks/exhaustive-deps

  // Once the answer is out, the song goes on to its end, unless somebody operates it before.
  const wasOpen = useRef(false);
  useEffect(() => {
    const goesOn = wasOpen.current && game.revealed && round?.type === "clip" && !room?.cover;
    wasOpen.current = open;
    if (!goesOn) return;
    goOn.current = setTimeout(() => sendTransport("play"), FANFARE_MS - (afar.length ? LEAD : 0));
    return () => clearTimeout(goOn.current);
  }, [open, qKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // Morph round: while the demorph is running, slowly reveal the image on a timer.
  // It pauses whenever a player has buzzed (freezing the points), and stops once
  // revealed or fully clear; clearing the buzzer resumes it.
  // (With people at home: nor while nobody can press yet, or it isn't known yet who was first.)
  const waits = !!room?.buzz || !!room?.racing || onAir.dark || onAir.stopped;
  useEffect(() => {
    if (round?.type !== "morph" || !morphRunning || game.revealed || waits || morphP >= 1) return;
    return ticking(MORPH_TICK_MS, (passed) => setMorphP((p) => Math.min(1, p + passed / MORPH_DEMORPH_MS)));
  }, [round?.type, morphRunning, game.revealed, waits, morphP >= 1]); // eslint-disable-line react-hooks/exhaustive-deps

  // Whoever was wrong may try again as soon as there is something new to go by: the next hint, a
  // longer clip, a picture that has become a good deal clearer.
  const retryAt = useRef(0);
  useEffect(() => {
    if (buzzerOn) room.freeBuzz();
  }, [game.hintsShown, morphStep]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (buzzerOn && round?.type === "morph" && morphP >= retryAt.current) room.freeBuzz();
  }, [morphP]); // eslint-disable-line react-hooks/exhaustive-deps

  // Buzzer/pin orchestration: tell phones what to show for the current question.
  useEffect(() => {
    if (!buzzerOn) return;
    const quick = speedCounts(round); // the phones say so
    const { again } = onAir; // (it was on before this page was loaded: then nobody at home gets it covered once more)
    if (!open || reviewing) {
      // Idle also covers the pub-quiz review pass: answers are locked, phones rest.
      room.idle();
    } else if (round?.type === "map") {
      room.collectPins(qKey, { mapTile: q?.phoneTileLayer, again });
    } else if (round?.type === "crowdsays") {
      // Opinion vote reuses the choice phone phase (tap one of N); no correct key.
      room.collectAnswers(qKey, { phase: "choice", options, signs: onAir.signs, again });
    } else if (BINARY_TYPES.includes(round?.type)) {
      // Binary rounds (true/false, higher/lower) reuse the choice phase with fixed labels.
      room.collectAnswers(qKey, { phase: "choice", options, signs: onAir.signs, quick, again });
    } else if (round?.type === "number") {
      room.collectAnswers(qKey, { phase: "number", again });
    } else if (round?.type === "typeit") {
      room.collectAnswers(qKey, { phase: "text", quick, again });
    } else if (round?.type === "spectrum") {
      // Slider phase — the poles ride in `options` so the phone can label the ends.
      room.collectAnswers(qKey, { phase: "slider", options: [q?.left || "", q?.right || ""], again });
    } else if (HOST_RUN_TYPES.includes(round?.type)) {
      room.idle(); // host-driven rounds — phones aren't used for input
    } else if (batched) {
      // Pub-quiz collect pass for the buzz-style types (classic/hints/connect/
      // video/clip/image/morph/fusion): no buzzer race — phones type an answer,
      // auto-graded against batchAnswerText at the review.
      room.collectAnswers(qKey, { phase: "text", again });
    } else {
      room.arm(qKey, { retry: LADDER_TYPES.includes(round?.type), again });
    }
  }, [buzzerOn, game.stage, open, reviewing, qKey, round?.type]); // eslint-disable-line react-hooks/exhaustive-deps
  // How much there is to go by. (With people at home: whoever had less of it when they pressed was quicker.)
  useEffect(() => {
    if (buzzerOn && open) room.news({ hintsShown: game.hintsShown, step: morphStep, morphProgress: morphP }, 0, value);
  }, [buzzerOn, open, qKey, steps, morphP, value]); // eslint-disable-line react-hooks/exhaustive-deps

  // Whoever joins while the game is running plays along from then on (see admitPhones; in a show they are let in,
  // see show/ShowRoom.jsx).
  // (A chat that sits out has none: otherwise everybody would wait at the buzzer for it to have its try.)
  const devices = game.players.map(({ deviceIds = [] }) =>
    deviceIds.filter((id) => !game.show?.off.some((login) => id === chatDevice(login))),
  );
  const deviceSig = devices.map((ids) => ids.join(".")).join("|");
  useEffect(() => {
    if (!buzzerOn || onAir.on || room.sealed || game.stage === "end") return;
    setGame((g) => admitPhones(g, room.participants, (i) => ({ color: colorAt(i), emoji: emojiAt(i, edition) })));
  }, [buzzerOn, room?.participants, deviceSig, qKey, game.stage === "end"]); // eslint-disable-line react-hooks/exhaustive-deps
  // In a team game they need to know the teams. (The room has forgotten them if this page was loaded anew.)
  useEffect(() => {
    if (!buzzerOn) return;
    room.setTeams(
      game.mode === "teams" ? game.players.map(({ id, name, color }) => ({ id, name, color: color || null })) : null,
    );
  }, [buzzerOn, game.players.length]); // eslint-disable-line react-hooks/exhaustive-deps

  // Tell the room which devices belong to a player or team, so it ignores buzz/pin/answer from
  // any other phone (one that hasn't picked a team, say), which could never be scored for them.
  // Cleared when the buzzer is off / this view unmounts.
  useEffect(() => {
    if (!buzzerOn) return;
    room.setKnownDevices(devices.flat());
    return () => room.setKnownDevices(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [buzzerOn, deviceSig]);

  // Stream the heavy, per-question presenter payload (media + text) to any TV,
  // plus the host-only aux (whoknows answer list) for the host remote.
  // (In a show, a hint leaves this page when it is its turn, and not before.)
  const turned = onAir.on && `${game.hintsShown}-${reviewing}`;
  useEffect(() => {
    if (!buzzerOn) return;
    room.pushPresent(buildPresentQ(game, { careful: onAir.on, signs: onAir.signs }));
    room.pushHost(buildHostAux(game));
  }, [buzzerOn, game.stage, qKey, turned]); // eslint-disable-line react-hooks/exhaustive-deps

  // Build the "Who Knows More" live state (winner / squares / picked answers / timer) for the TV.
  const wkQ = round?.type === "whoknows" ? q : null;
  const wkPer = Math.max(1, ptsOr(wkQ?.points, 1)); // points per answer
  /* An answer of the list; whatever comes after it was right without being on it. */
  const wkText = (i) => wkQ?.answers?.[i] || "✓";
  const wkWinner = wk.winnerId ? game.players.find((p) => p.id === wk.winnerId) : null;
  const wkLive = wkQ
    ? {
        phase: wk.phase,
        winnerId: wk.winnerId || null,
        winner: wkWinner ? { name: wkWinner.name, color: wkWinner.color || null, emoji: wkWinner.emoji || null } : null,
        claimed: wk.claimed,
        picked: wk.picked.map((i) => ({ i, text: wkText(i) })),
        result: wk.result,
        showAll: wk.showAll,
        answers: wk.showAll ? wkQ.answers || [] : [],
        ordered: !!wkQ.ordered,
        total: (wkQ.answers || []).length,
        per: wkPer,
        secsLeft: wk.phase === "answering" ? wkLeft : 0,
      }
    : null;
  const wkSig = wkQ ? JSON.stringify(wk) : "";

  // Stream the light, frequently-changing presenter payload (reveal/step/scores).
  const scoreSig = game.players.map((p) => `${p.id}:${p.score}:${p.name}:${p.color}:${p.emoji}`).join(",");
  // Anythingle board signature: a wrong guess / skipped turn changes neither the
  // score nor `revealed`, so without this the TV + host-remote freeze on a stale board.
  const anySig = game.anythingle
    ? `${game.anythingle.turn}:${game.anythingle.guesses.length}:${game.anythingle.solvedBy}`
    : "";
  // Top-List board signature: a found slot / passed turn changes neither the score
  // nor `revealed`, so without this the TV + host-remote would freeze on a stale board.
  const topSig = game.toplist ? `${game.toplist.turn}:${game.toplist.found.length}` : "";
  // The secret's quote hint: its own (authored) quote, else a DB lookup by name —
  // so a target saved before quotes existed (or a custom one) still gets a hint.
  const anyQuote = (() => {
    if (round?.type !== "anythingle") return null;
    const tgt = q?.target;
    if (tgt?.quote && (tgt.quote.en || tgt.quote.de)) return tgt.quote;
    const hit = tgt?.name ? anyDbRef.current?.findAnyChar?.(tgt.name) : null;
    return hit?.quote || null;
  })();
  // Crowd Says: stream the live vote tally (counts per option) so the TV shows the
  // bars fill in real time. No correct answer rides this — the winner is derived at
  // reveal.
  const votesFor = (oi) => Object.values(given.answers).filter((v) => v === oi).length + num(given.crowd?.[oi], 0);
  const crowdTally = round?.type === "crowdsays" ? (q?.options || []).map((_, oi) => votesFor(oi)) : null;
  const crowdSig = crowdTally ? crowdTally.join(",") : "";
  // Spectrum: on reveal, hand the TV each entity's 0–100 mark so it can scatter the
  // guesses along the bar.
  const spectrumGuesses =
    round?.type === "spectrum" && game.revealed
      ? game.players
          .map((p) => ({
            value: +(given.answers[p.id] ?? NaN),
            color: p.color,
            emoji: p.emoji,
            label: p.name,
          }))
          .filter((m) => Number.isFinite(m.value))
      : null;
  // quantize the morph demorph for the TV (smooth via CSS transition; ~50 updates max)
  const morphStreamP = Math.round(morphP * 50) / 50;
  useEffect(() => {
    if (!buzzerOn) return;
    room.pushLive(
      buildLive(game, {
        step: morphStep,
        morphProgress: morphStreamP,
        morphRunning,
        showStandings,
        value,
        allowNegative,
        recap,
        recapFrom: game.roundStartScores,
        recapVariant,
        recapRound: game.ri + 1,
        recapTotal: game.quiz.rounds.length,
        transport,
        soundOnTv,
        volume,
        whoknows: wkLive,
        anyQuote,
        tally: onAir.on && !game.revealed ? null : crowdTally, // (who sees what leads, votes for it)
        spectrumGuesses,
        results: rows.map((row) => (isHeld(row) ? { ...row, said: "" } : row)),
        answered: reviewing ? [] : answeredIds,
        // (in a show it says besides when that was: a picture that is loaded in mid-question hears of it later)
        clock:
          open && timerSecs > 0
            ? { secs: timerSecs, left: timeLeft, run: !held, ...(onAir.on && { t: Date.now() }) }
            : null,
        review: reviewing,
        launch: launching,
        closing: onAir.closing,
        concluding: onAir.concluding,
        show: onAir.live,
      }),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [buzzerOn, game.stage, game.revealed, game.hintsShown, morphStep, morphStreamP, morphRunning, showStandings, recap, recapVariant, value, qKey, scoreSig, anySig, topSig, anyDbReady, transport.n, transport.t, soundOnTv, volume, wkSig, wkLeft, crowdSig, answeredIds.join(), letOut, reviewing, held, laps, launching, onAir.closing, onAir.concluding, onAir.live, onAir.ready]); // prettier-ignore

  // Mirror the standings onto phones so each player sees their own live score +
  // rank. deviceIds let a phone find its entity; pushed whenever scores change.
  useEffect(() => {
    if (!buzzerOn) return;
    room.pushScores(
      game.players.map((p) => ({
        id: p.id,
        name: p.name,
        score: p.score,
        color: p.color,
        emoji: p.emoji || null,
        deviceIds: p.deviceIds || [],
      })),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [buzzerOn, scoreSig, deviceSig]);

  // Points fly to whoever has won them (and somebody may come to fetch those that are lost).
  const scoresBefore = useRef(null);
  useEffect(() => {
    const before = scoresBefore.current;
    scoresBefore.current = Object.fromEntries(game.players.map((p) => [p.id, p.score]));
    if (!before || game.stage !== "question") return;
    for (const p of game.players) {
      const delta = p.score - (before[p.id] ?? p.score);
      if (delta) emitCue(delta > 0 ? "points" : "lost", { id: p.id, delta });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scoreSig]);

  // Flag end-of-game on the phone state topic so phones can write their own stat
  // row (they have no `game` object); cleared whenever we're not on the end screen.
  // (Of a show, nothing is written down anywhere.)
  useEffect(() => {
    if (!buzzerOn) return;
    const ended = game.stage === "end" && !onAir.on;
    room.setEnded(ended ? { gameId: game.id, quizTitle: game.quiz?.title, mode: game.mode } : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [buzzerOn, game.stage, game.id]);

  // Let the scenery know that the game moved on (a gust of wind at Christmas), and where in
  // the quiz we are, or that it is over. A round's gate takes it there itself; the phones are told in any case.
  useEffect(() => {
    if (game.stage === "question" || game.stage === "board") emitCue("advance");
  }, [game.stage, qKey, reviewing]);
  const flewIn = useRef(false); // … or the flight to the first round has just done so
  useEffect(() => {
    if (atStart ? !launching : game.stage !== "intro" || flewIn.current)
      emitCue("here", { n: atStart ? DEPARTURE : game.ri, over: game.stage === "end" });
    flewIn.current = atStart;
    room?.setRound(atStart ? DEPARTURE : game.ri, launching);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game.ri, game.stage === "intro", game.stage === "end", atStart, launching]);
  // Who sits in the sleigh, in the rocket, or on the hay wagon, which stays here for the whole quiz.
  const crew = crewOf(game.players);
  const crewSig = JSON.stringify(crew);
  useEffect(() => {
    emitCue("crew", crew);
  }, [crewSig]); // eslint-disable-line react-hooks/exhaustive-deps

  /* Every screen counts down and takes off when it hears about `launching`; when the time is over, this one
     says that we have arrived. (Without motion, there is only the countdown; but the picture of a show always
     moves.) If the TV makes the sound, it does so here as well. */
  const land = () => {
    setLaunching(false);
    setGame((now) => (now?.stage === "start" ? { ...now, stage: "intro" } : now));
  };
  useEffect(() => {
    if (!launching) return;
    if (soundOnTv && (onAir.on || room?.screens.sound)) emitCue("launch");
    else playSound("launch");
    let left = (prefersReducedMotion() && !onAir.on ? COUNT : LAUNCH) * 1000;
    const stop = ticking(50, (passed) => {
      left -= passed;
      if (left <= 0) land();
    });
    return () => {
      stop();
      hushSound();
    };
  }, [launching]); // eslint-disable-line react-hooks/exhaustive-deps
  const liftOff = () => {
    launchedAt.current = performance.now();
    setNav(false);
    setLinking(false);
    setLaunching(true);
    if (!onAir.on) return;
    room.setCover(null);
    show.begin();
  };
  /* The big button, wherever it is pressed: it starts the countdown, and later it skips the rest of the flight. */
  const start = () => {
    if (!atStart) return;
    if (!launching) liftOff();
    else if (performance.now() - launchedAt.current > NO_SKIP) land();
  };
  useEffect(() => {
    if (takeOff && atStart) liftOff();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Beep whenever someone buzzes in first (init from current so a remount with an
  // already-locked buzz doesn't replay the sound).
  const lastBuzzId = useRef(room?.buzz?.deviceId || null);
  useEffect(() => {
    const id = room?.buzz?.deviceId || null;
    if (id && id !== lastBuzzId.current) playSound("buzz");
    lastBuzzId.current = id;
  }, [room?.buzz]);

  useEffect(() => {
    if (!open || held || timerSecs <= 0 || timeLeft <= 0) return;
    return everySecond((secs) => setTimeLeft((left) => Math.max(0, left - secs)));
  }, [timeLeft > 0, held, open, timerSecs, qKey, laps]); // eslint-disable-line react-hooks/exhaustive-deps

  // The alarm, when the time has just run out. (At first, a new question still finds the zero of the last one.)
  // In a show nobody can answer any more from then on: the chats can't either.
  const together = answersTogether(round);
  const ticked = useRef(false);
  useEffect(() => {
    if (ticked.current && open && timerSecs > 0 && timeLeft === 0) {
      playSound("timeup");
      if (onAir.on && together) onAir.closeTable();
    }
    ticked.current = open && timeLeft > 0;
  }, [open, timerSecs, timeLeft]); // eslint-disable-line react-hooks/exhaustive-deps

  // Keep presentation state in sync when the user leaves fullscreen via Esc.
  useEffect(() => onFull((full) => !full && setPres(false)), []);

  // What it was worth to whoever was right at the buzzer. (To a chat it is what stood on its viewers' screens.)
  const paid = useRef(null); // {qKey, id, worth}
  /** What somebody's own answer to the open question is good for; null if it is for the host to say. */
  const earnedBy = (pid) => {
    const atBuzzer = paid.current?.qKey === qKey && paid.current.id === pid ? paid.current.worth : null;
    return scoreAnswers(round, q, given)[pid] ?? atBuzzer;
  };
  const toggleAward = (pid) => {
    // Whoever lost their points by mistake gets them back as they were: for their answer, or for all they found.
    const hits = round.type === "toplist" ? (game.toplist?.found || []).filter((f) => f.by === pid).length : 0;
    const own = earnedBy(pid) ?? value * Math.max(1, hits);
    // Functional update so two coalesced host-remote award taps compose instead
    // of clobbering on a stale `game` closure.
    let sound = null;
    setGame((prev) => {
      const a = { ...(prev.awarded || {}) };
      let players;
      if (a[pid] != null) {
        const d = a[pid];
        players = prev.players.map((p) => (p.id === pid ? { ...p, score: p.score - d } : p));
        delete a[pid];
      } else {
        const delta = sign * own;
        a[pid] = delta;
        players = prev.players.map((p) => (p.id === pid ? { ...p, score: p.score + delta } : p));
        sound = delta < 0 ? "wrong" : "correct";
      }
      return { ...prev, players, awarded: a };
    });
    if (sound) playSound(sound);
  };

  /* The one way an answer comes out (button, keyboard, host remote). Where everybody answers at
     once, whoever was right gets the points along with it; otherwise the host hands them out. In
     the first pass of a pub-quiz round, nothing may come out yet. `won` = who gets how much for it. */
  const settle = (won) => {
    if (!q || !open || (batched && !reviewing)) return;
    const earned = { ...scoreAnswers(round, q, given), ...won };
    playSound(Object.keys(earned).length ? "correct" : "reveal");
    // (what was heard backwards now plays forwards by itself, but for people at home we have to say when, and also if the
    // last of them has only just left: then the players still wait for that)
    if (q.reverse && mediaSource(q.url)?.kind === "file") {
      if (afar.length || isTimed(transport)) sendTransport("restart");
      else clips?.press("restart");
    }
    setGame((prev) =>
      prev.revealed
        ? prev
        : {
            ...prev,
            revealed: true,
            awarded: { ...prev.awarded, ...earned },
            players: prev.players.map((p) => (earned[p.id] ? { ...p, score: p.score + earned[p.id] } : p)),
            // every pin, wherever it came from: the TV gets them now
            ...(round.type === "map" ? { guesses: given.pins } : {}),
          },
    );
  };

  // (with people at home: not all of them have the question yet, or have only just got it, or somebody has just pressed)
  const notNow = () => onAir.unseen || onAir.justOpened() || !!room?.racing;
  const revealCurrent = () => {
    if (round.type === "whoknows" || notNow()) return; // (an auction shows its answers itself)
    if (onAir.waits && open)
      onAir.conclude(); // (the chats still have some seconds)
    else settle({});
  };

  /* Whoever has the buzzer has answered. Right: the answer comes out, and the points are theirs.
     Wrong: it costs nothing, but now the others may try. */
  const judge = (right, id = null) => {
    const p = open && room?.buzz && entityForDevice(room.buzz.deviceId);
    if (!p || (id && id !== p.id)) return; // (the remote meant somebody else)
    if (right) {
      // (a chat sees everything a little later, and so does somebody at home, whose press is on its way for a while)
      const worth = room.buzz.worth ?? value + (room.buzz.more ?? 0);
      paid.current = { qKey, id: p.id, worth };
      return settle({ [p.id]: worth });
    }
    playSound("wrong");
    retryAt.current = Math.min(1, morphP + MORPH_RETRY);
    room.passBuzz(peeked ? [...p.deviceIds, HOST_DEVICE] : p.deviceIds);
  };

  /** Adds points to scores, by player. */
  const pay = (points) =>
    setGame((prev) => ({
      ...prev,
      players: prev.players.map((p) => (points[p.id] ? { ...p, score: p.score + points[p.id] } : p)),
    }));
  /* A correction. When it is just what the open question is worth, it counts as won or lost with it:
     giving pays what the player's own answer earns, and taking it back takes all of that. */
  const adjustScore = (pid, delta) => {
    if (!game.revealed || game.stage !== "question" || Math.abs(delta) !== value) return pay({ [pid]: delta });
    const own = earnedBy(pid) ?? value;
    playSound(delta < 0 ? "wrong" : "correct");
    setGame((prev) => {
      const had = prev.awarded?.[pid] || 0;
      // (at a top list it can be several hits, of which one is taken back)
      const by = delta < 0 ? (had === own ? -own : delta) : had ? delta : own;
      const awarded = { ...prev.awarded, [pid]: had + by };
      if (!awarded[pid]) delete awarded[pid];
      return {
        ...prev,
        awarded,
        players: prev.players.map((p) => (p.id === pid ? { ...p, score: p.score + by } : p)),
      };
    });
  };

  /* ---- Anythingle handlers (host-driven, turn-based) ---- */
  // Resolve a typed guess to a character: per-round cache → round pool/target → bundled DB.
  const anyResolve = (name) => {
    const key = normText(name);
    if (anyCacheRef.current[key]) return anyCacheRef.current[key];
    const local = matchAnyEntity([...(q?.pool || []), q?.target].filter(Boolean), name);
    if (local) return local;
    return anyDbRef.current?.findAnyChar?.(name) || null;
  };
  // Grade a resolved guess against the secret, append it to the shared board, and
  // advance the turn — or, if it IS the secret, award the guesser (first to solve).
  // Derives next state from `prev` (functional setGame) so a coalesced burst of
  // host-remote commands composes instead of clobbering on a stale closure.
  const anyCommit = (char) => {
    if (!q || game.revealed) return;
    const maxG = q.maxGuesses > 0 ? q.maxGuesses : 0;
    anyCacheRef.current[normText(char.name)] = char;
    let solved = false;
    setGame((prev) => {
      const a = prev.anythingle || { qKey, order: anyTurnOrder(prev.players), turn: 0, guesses: [], solvedBy: null };
      // Stop at the guess cap (unlimited when maxGuesses is 0/unset) — belt-and-suspenders
      // alongside the anySubmit guard, so a burst of remote guesses can't overrun it.
      if (maxG && a.guesses.length >= maxG) return prev;
      const order = a.order.length ? a.order : anyTurnOrder(prev.players);
      const byId = order[a.turn % (order.length || 1)] || null;
      const cells = gradeAnythingle(q.target, char).map((c) => ({ ...c, val: anyCellValue(char, c.key) }));
      const guesses = [...a.guesses, { name: char.name, by: byId, cells }];
      if (isAnyTarget(q.target, char)) {
        solved = true;
        const pts = ptsOr(q.points, 30);
        const awarded = { ...(prev.awarded || {}) };
        if (byId) awarded[byId] = (awarded[byId] || 0) + pts;
        const players = byId
          ? prev.players.map((p) => (p.id === byId ? { ...p, score: p.score + pts } : p))
          : prev.players;
        return { ...prev, anythingle: { ...a, order, guesses, solvedBy: byId }, awarded, players, revealed: true };
      }
      return { ...prev, anythingle: { ...a, order, guesses, turn: a.turn + 1 } };
    });
    playSound(solved ? "correct" : "select");
    setAnyInput("");
    setAnyAdd(null);
  };
  // Host submits the typed guess: grade if known. A guess typed from the HOST
  // REMOTE that isn't in the DB/pool can't open the laptop-only add-form, so it
  // grades a blank character (all-grey) to advance the turn instead of stalling;
  // on the laptop, an unknown guess opens the inline add-form for precise tagging.
  const anySubmit = (name, { fromRemote = false } = {}) => {
    const n = (name ?? anyInput).trim();
    if (!n || game.revealed || round?.type !== "anythingle") return;
    const maxG = q?.maxGuesses > 0 ? q.maxGuesses : 0;
    if (maxG && (game.anythingle?.guesses?.length || 0) >= maxG) return; // out of guesses
    const found = anyResolve(n);
    if (found) anyCommit(found);
    else if (fromRemote) anyCommit({ ...makeAnyChar(), name: n, powers: [] });
    else setAnyAdd({ ...makeAnyChar(), name: n });
  };
  // Move to the next player without a guess (a stumped / skipped turn).
  const anyAdvance = () => {
    if (game.revealed) return;
    setGame((prev) =>
      prev.anythingle ? { ...prev, anythingle: { ...prev.anythingle, turn: prev.anythingle.turn + 1 } } : prev,
    );
  };

  /* ---- Top-List handlers (host-driven Tenable board) ---- */
  // The active player named entry `i`: flip its slot, award them the per-hit
  // points, and KEEP their turn (the streak). Functional setGame so a coalesced
  // burst of host-remote taps composes instead of clobbering; when the last slot
  // falls the board auto-reveals (nothing is left hidden).
  const topHit = (i) => {
    if (!q || game.revealed || round?.type !== "toplist") return;
    if (!Number.isInteger(i) || i < 0 || i >= (q.entries || []).length) return;
    const pts = ptsOr(q.points, 10);
    let sound = null;
    setGame((prev) => {
      const tl = prev.toplist || { qKey, order: anyTurnOrder(prev.players), turn: 0, found: [] };
      if (tl.found.some((f) => f.i === i)) return prev; // slot already flipped
      const order = tl.order.length ? tl.order : anyTurnOrder(prev.players);
      const byId = order[tl.turn % (order.length || 1)] || null;
      const awarded = { ...(prev.awarded || {}) };
      if (byId) awarded[byId] = (awarded[byId] || 0) + pts;
      const players = byId
        ? prev.players.map((p) => (p.id === byId ? { ...p, score: p.score + pts } : p))
        : prev.players;
      const complete = tl.found.length + 1 >= (q.entries || []).length;
      sound = complete ? "reveal" : "correct";
      return {
        ...prev,
        toplist: { ...tl, order, found: [...tl.found, { i, by: byId }] },
        awarded,
        players,
        revealed: complete ? true : prev.revealed,
      };
    });
    if (sound) playSound(sound);
  };
  // Miss / pass: the named entry wasn't on the board — the turn moves on.
  const topMiss = () => {
    if (game.revealed || round?.type !== "toplist") return;
    playSound("wrong");
    setGame((prev) => (prev.toplist ? { ...prev, toplist: { ...prev.toplist, turn: prev.toplist.turn + 1 } } : prev));
  };

  /* ---- "Who Knows More" handlers ---- */
  const wkMost = Math.max(1, wkQ?.answers?.length || 1); // nobody can claim more than there is
  /* `change` gets the auction as it is by now (several taps of the remote may arrive at once) and says
     what is new about it, if anything, and with `pays` who gets how much for it. */
  const wkDo = (change) => {
    let news = null;
    setGame((now) => {
      const auction = now && auctionOf(now);
      news = auction && change(auction, now.players);
      if (!news) return now;
      const { pays = {}, ...patch } = news;
      return {
        ...now,
        whoknows: { ...auction, ...patch },
        players: now.players.map((p) => (pays[p.id] ? { ...p, score: p.score + pays[p.id] } : p)),
      };
    });
    return news;
  };
  // Who bids the most, and how much (`bid` gets the claim so far).
  const wkBidder = (winnerId) => wkDo(({ phase }) => phase === "auction" && { winnerId });
  const wkBid = (bid) =>
    wkDo(
      ({ phase, claimed }) =>
        phase === "auction" && { claimed: Math.max(1, Math.min(wkMost, Math.floor(bid(claimed)) || 1)) },
    );
  // Award the category to the auction winner and start their per-answer clock.
  const wkAward = () => {
    const sold = wkDo(({ phase, winnerId }) => phase === "auction" && winnerId && { phase: "answering", picked: [] });
    if (sold) setWkLeft(wkSecs);
  };
  /* An answer was right: it fills a square and gives the clock back, and the last one delivers what was
     claimed. With `on` = false it was a mistake. No `ai` = a right one that is missing on the list. */
  const lastPick = useRef({});
  const wkPick = (ai = null, on = true) => {
    const at = performance.now();
    if (lastPick.current.ai === ai && at - lastPick.current.at < SAME_TAP_MS) return;
    const news = wkDo(({ phase, winnerId, claimed, picked }) => {
      const i = ai ?? Math.max(wkMost - 1, ...picked) + 1;
      if (phase !== "answering" || picked.includes(i) === on) return null;
      if (!on) return { picked: picked.filter((other) => other !== i) };
      const named = [...picked, i];
      if (named.length < claimed) return { picked: named };
      // (the whole list comes out by itself: what they had, and what else there was)
      return { picked: named, phase: "done", result: "deliver", showAll: true, pays: { [winnerId]: claimed * wkPer } };
    });
    if (!news) return;
    lastPick.current = { ai, at };
    if (on) setWkLeft(wkSecs);
    if (news.phase) playSound("correct");
  };
  // Bust: the winner gets nothing; every other player banks the points gained so far.
  const wkBustNow = () => {
    const bust = wkDo(({ phase, winnerId, picked }, players) => {
      const others = players.filter((p) => p.id !== winnerId && takesTurns(p));
      const pays = Object.fromEntries(others.map((p) => [p.id, picked.length * wkPer]));
      return phase === "answering" && { phase: "done", result: "bust", showAll: true, pays };
    });
    if (!bust) return;
    playSound("wrong");
    setWkLeft(0);
  };
  const wkShowAll = (showAll) => wkDo(({ phase }) => phase === "done" && { showAll });
  // Per-answer countdown: tick down while answering, then HOLD at zero ("time's
  // up"). We deliberately do NOT auto-bust — the host stays in control and can
  // still award one more answer (which regrants the clock) or end the turn.
  // (Every answer starts it anew.)
  useEffect(() => {
    if (wk.phase !== "answering" || wkLeft <= 0 || onAir.stopped) return;
    return everySecond((secs) => setWkLeft((left) => Math.max(0, left - secs)));
  }, [wk.phase, wkLeft > 0, wk.picked.length, onAir.stopped]); // eslint-disable-line react-hooks/exhaustive-deps

  /* Somebody has gone home, or is in the game twice (another browser on the same phone, say). */
  const sitOut = (login) =>
    setGame((now) => {
      const others = now.show.off.filter((other) => other !== login);
      return { ...now, show: { ...now.show, off: [...others, login] } };
    });
  const removePlayer = ({ id, chat, deviceIds = [] }) => {
    if (deviceIds.includes(room?.buzz?.deviceId)) room.resetBuzz(); // (or it would stay theirs)
    if (onAir.on) {
      if (chat && deviceIds.every(isReserved)) sitOut(chat);
      // (a guest takes their chat along)
      deviceIds.filter((device) => !isReserved(device)).forEach((device) => room.panel("dismiss", { id: device }));
    } else room?.forget(deviceIds);
    if (guessFor === id) setGuessFor(null);
    setGame((prev) => withoutPlayer(prev, id));
  };

  const jumpToRound = (ri) => {
    // (the remote may send anything, and a round without questions has nothing to show)
    if (!Number.isInteger(ri) || ri < 0 || nextNonEmpty(quiz, ri) !== ri) return;
    setNav(false);
    if (atStart && onAir.on) {
      room.setCover(null);
      show.begin(); // (without the flight)
    }
    if (ri !== game.ri || atStart) upd({ ...FRESH_ROUND, ri, stage: "intro" });
  };

  // On the TV the standings take the place of the question, and with it of a clip that plays there; and so at home.
  const openStandings = (on) => {
    if (on && (soundOnTv || afar.length)) sendTransport("pause");
    setShowStandings(on);
  };

  // Toggle projector layout + browser fullscreen (called from the click for the gesture).
  const togglePres = () => {
    setPres(!pres);
    goFull(!pres); // (it may be refused; the layout still enlarges)
  };

  const placeGuess = (lat, lng) => {
    if (onAir.plays && !onAir.closing) room.act({ type: "pin", lat, lng });
    if (onAir.on || !guessFor) return;
    upd({ guesses: { ...game.guesses, [guessFor]: { lat, lng } } });
    // On to the next one without a pin, be it from the host or from their phone.
    const waiting = (p) => p.id !== guessFor && !given.pins[p.id];
    const idx = game.players.findIndex((p) => p.id === guessFor);
    const next = game.players.slice(idx + 1).find(waiting) || game.players.find(waiting);
    setGuessFor(next ? next.id : null); // null once everyone has guessed
  };

  const beginRound = () =>
    setGame((now) => ({
      ...now,
      ...FRESH_ROUND,
      stage: isJeop ? "board" : "question",
      // snapshot totals at round start so the recap can animate the round's gains
      roundStartScores: Object.fromEntries(now.players.map((p) => [p.id, p.score])),
    }));

  const goNextRound = () => {
    const j = nextNonEmpty(quiz, game.ri + 1);
    upd(j === -1 ? { stage: "end" } : { ...FRESH_ROUND, ri: j, stage: "intro" });
  };

  // Show the between-rounds recap (with a little flourish); host confirms to advance.
  // Pick a random arcade skin and mirror it to the TV via the live payload.
  const endRound = () => {
    sendTransport("pause"); // (the last song may still be playing)
    playSound("fanfare");
    setRecapVariant((previous) => pickRecapVariant(edition, previous));
    setRecap(true);
  };
  const continueAfterRecap = () => {
    setRecap(false);
    goNextRound();
  };
  // An evening may be over before the quiz is: straight to the winners.
  const endNow = () => {
    sendTransport("pause");
    setNav(false);
    setRecap(false);
    upd({ stage: "end" });
  };

  const nextQuestion = () => {
    if (game.qi + 1 < round.questions.length) upd({ ...FRESH_QUESTION, qi: game.qi + 1 });
    else endRound();
  };

  // Pub-quiz collect pass: freeze the current question's phone answers/pins into
  // the batch (nothing is revealed), then move on — into the review pass after
  // the last question.
  const lockAndNext = () => {
    const fromChats = onAir.waits ? { shares: given.shares, crowd: given.crowd } : {};
    const batch = { ...(game.batch || {}), [game.qi]: { answers: given.answers, pins: given.pins, ...fromChats } };
    playSound("select");
    if (game.qi + 1 < round.questions.length) {
      upd({ ...FRESH_QUESTION, batch, qi: game.qi + 1 });
    } else {
      // All questions collected → replay them as the review pass (reveal + score).
      upd({ ...FRESH_QUESTION, batch, reviewing: true, qi: 0 });
    }
  };

  const openTile = (ci, qi) => upd({ ...FRESH_QUESTION, tile: { ci, qi }, stage: "question" });
  const backToBoard = () => {
    const key = `${game.ri}-${game.tile?.ci}-${game.tile?.qi}`;
    upd({ ...FRESH_QUESTION, used: { ...game.used, [key]: true }, tile: null, stage: "board" });
  };

  // (the review pass of a pub-quiz round goes through the same questions once more, like any other round)
  const collecting = batched && !reviewing;
  const advance = isJeop ? backToBoard : !collecting ? nextQuestion : onAir.waits ? onAir.conclude : lockAndNext;
  const scoreActive = game.stage === "question" && game.revealed;

  /* ---- what is different in a show ---- */
  // (a host who plays along had to look up whether somebody was right, and can't try this one any more)
  const [peekedAt, setPeekedAt] = useState(null);
  const peeked = onAir.on && peekedAt === qKey;
  // What is to happen as soon as the last chat is done.
  onAir.finish.current = () => (collecting ? lockAndNext() : settle({}));

  // The answer comes by itself once everybody is done.
  const timeUp = timerSecs > 0 && timeLeft === 0;
  const busy = nav || editScores || linking || showStandings || recap;
  useAutopilot({
    on: onAir.on && onAir.settings.auto && open && together && !batched && !onAir.concluding,
    key: qKey,
    busy: busy || paused || onAir.stopped || onAir.unseen,
    done: tableDone({
      people: people.length,
      answered: answeredIds.length,
      timeUp,
      // (if none of them can be heard, or none plays along, the question waits for its time to be up)
      chatsDone: onAir.done,
    }),
    timeUp,
    said: JSON.stringify(sent),
    grace: onMap ? PIN_GRACE : undefined,
    missing: seated
      .filter((p) => !people.includes(p))
      .map(({ id }) => id)
      .join(),
    reveal: revealCurrent,
  });

  // A chat only takes the buzzer with the right answer. As soon as everybody could read it, the points are theirs.
  const judgeNow = useRef(null);
  judgeNow.current = judge;
  const chatWasRight = onAir.on && byChat(room.buzz) && !room.buzz.taken; // (`taken` = the host has taken its word for it)
  const chatHasIt = open && chatWasRight && (onAir.settings.auto || onAir.plays) && !onAir.stopped;
  useEffect(() => {
    if (!chatHasIt) return;
    let left = CHAT_SAYS_MS;
    return ticking(100, (passed) => {
      if (left == null) return;
      left -= passed;
      if (left > 0) return;
      left = null;
      judgeNow.current(true);
    });
  }, [chatHasIt, room?.buzz?.deviceId]);

  // The host has said that something else is right as well: whoever has said so gets the points now. (What
  // was given and taken by hand stays as it is.)
  const graded = useRef(null);
  const foundOut = useRef(game.revealed); // the answer was out before this page was there …
  useEffect(() => {
    if (!onAir.on) return;
    if (!game.revealed) {
      graded.current = null;
      foundOut.current = false;
      return;
    }
    // … so what the chats have said comes back in a moment. That isn't news: they have been paid for it.
    if (foundOut.current && !graded.current && onAir.waits && !onAir.ready) return;
    const worth = scoreAnswers(round, q, given);
    const was = graded.current;
    graded.current = worth;
    const more = Object.entries(was ? worth : {})
      .map(([id, pts]) => [id, pts - Math.max(was[id] ?? 0, game.awarded[id] ?? 0)])
      .filter(([, pts]) => pts > 0);
    if (!more.length) return;
    const won = Object.fromEntries(more);
    playSound("correct");
    setGame((now) => ({
      ...now,
      awarded: { ...now.awarded, ...Object.fromEntries(more.map(([id, pts]) => [id, (now.awarded[id] ?? 0) + pts])) },
      players: now.players.map((p) => (won[p.id] ? { ...p, score: p.score + won[p.id] } : p)),
    }));
  }, [game.revealed, qKey, onAir.ready, q?.accept?.length]); // eslint-disable-line react-hooks/exhaustive-deps

  /* What the show's panel asks of the game, here or on a helper's page (what is about the show itself, ShowRoom does). */
  const onShow = {
    // the chat has said something that will do: that is its press on the buzzer
    chatTake({ id, said }) {
      const p = byChat({ deviceId: id }) && entityForDevice(id);
      if (!p || !open || onAir.part !== "buzzer") return;
      room.buzzFor({ id, name: p.name, login: p.chat, said: str(said).slice(0, 60), worth: value, taken: true });
    },
    chatAccept({ said }) {
      const words = str(said).trim().slice(0, 60);
      if (!words || game.stage !== "question" || onAir.part === "out") return;
      onAir.accept(words);
      if (round.type !== "typeit" || q.accept?.includes(words)) return;
      const accept = (other, i) => (i === game.qi ? { ...other, accept: [...(other.accept || []), words] } : other);
      const more = (other, ri) => (ri === game.ri ? { ...other, questions: other.questions.map(accept) } : other);
      setGame((now) => ({ ...now, quiz: { ...now.quiz, rounds: now.quiz.rounds.map(more) } }));
    },

    // nobody gets anything for this question, whatever they have said
    strike() {
      if (!scoreActive || onAir.part === "out") return;
      onAir.strike();
      setGame((now) => ({
        ...now,
        awarded: {},
        players: now.players.map((p) => ({ ...p, score: p.score - (now.awarded[p.id] ?? 0) })),
      }));
    },
  };

  /* The way to an easier question that is worth less: the next hint or clue, a longer clip, the
     next step of a fusion. Null when there is none left. (A morph runs by itself.) */
  const ladder = (() => {
    if (!open || !q) return null;
    const costs = (next) => ({ cost: batched ? 0 : value - next });
    if (round.type === "hints" || round.type === "connect") {
      const total = realHints(q.hints || q.clues).length;
      if (reviewing || game.hintsShown >= total) return null; // (the review shows them all)
      return costs(hintValue(q.points, q.minPoints, game.hintsShown + 1, total));
    }
    if (round.type === "fusion" || ((round.type === "video" || round.type === "clip") && clipLadderActive(q)))
      return morphStep < q.steps ? costs(morphValue(q.points, q.steps, morphStep + 1, q.minPoints)) : null;
    return null;
  })();
  /* The open hints or clues (in the review pass: all of them), or what comes with a jeopardy clue. */
  const cards = openCards(round?.type, q, reviewing ? Infinity : game.hintsShown);
  // Somebody comes home while a clip plays, or it is over: then there is something to say about it as well.
  const hasIt = ({ id }) => room.has[id] >= cards.length; // (a guest: the question, and all that is open of it)
  const everybody = afar.every(hasIt);
  useEffect(() => {
    const now = { key: `${shown}-${game.stage}`, q, step: morphStep, revealed: game.revealed, cards, transport };
    const news = clips?.look({ ...now, shared: afar.length > 0, everybody });
    if (news) setTransport(news);
  }, [shown, game.stage, morphStep, game.revealed, cards.length, transport, afar.length > 0, everybody]); // eslint-disable-line react-hooks/exhaustive-deps
  const nextStep = () => {
    if (open && round?.type === "morph" && !reviewing) setMorphRunning((r) => !r);
    if (!ladder || notNow()) return;
    if (round.type === "hints" || round.type === "connect") {
      const next = game.hintsShown;
      upd({ hintsShown: next + 1 });
      if (!isClip(realHints(q.hints || q.clues)[next])) return;
      // One that can be heard plays at once. With people at home it stands still until all of them have it.
      const begin = () => sendTransport("restart", next);
      if (!afar.length) return begin();
      sendTransport("pause", next);
      clips.opens(next, begin);
    } else if (round.type === "fusion") setMorphStep((s) => Math.min(q.steps, s + 1));
    else extendClip(q.steps);
  };

  /* Apply a command sent from a host-remote phone (#/host/<code>). Seed from the buffered command so a host re-mount (navigate away & back)
     doesn't replay the last command — the room outlives this component. */
  const lastCmdRef = useRef(room?.commands?.length ? room.commands[room.commands.length - 1].id : 0);
  useEffect(() => {
    const cmds = room?.commands;
    if (!cmds || !cmds.length) return;
    const pending = cmds.filter((c) => c.id > lastCmdRef.current);
    if (!pending.length) return;
    lastCmdRef.current = cmds[cmds.length - 1].id;
    const { concluding } = onAir;
    const now = momentOf(buildLive(game, { recap, review: reviewing, launch: launching, concluding }));
    const obey = (cmd) => {
      const a = cmd.args || {};
      // Whoever taps "next" twice before the first tap got through wants to go on once.
      if (GOES_ON.includes(cmd.action) && cmd.seen && cmd.seen !== now) return;
      // While the recap is up, "advance" continues past it. Corrections of the points are welcome, nothing else; in a
      // show also that the last question doesn't count, or that something else was right as well.
      const correction = cmd.action === "adjust" || (onAir.on && Object.hasOwn(onShow, cmd.action));
      if (recap && !correction) {
        if (cmd.action === "advance") continueAfterRecap();
        return;
      }
      if (onAir.on && Object.hasOwn(onShow, cmd.action)) {
        onShow[cmd.action](a);
        return;
      }
      switch (cmd.action) {
        case "reveal":
          if (open && collecting && !notNow())
            advance(); // pub-quiz collect: "reveal" locks & moves on instead
          else revealCurrent();
          break;
        case "advance":
          if (game.stage === "question") advance();
          else if (game.stage === "board" && boardDone(jeopardyBoard(game))) endRound();
          break;
        case "tile": {
          // Guard the indices against the board, and skip tiles that were played already.
          const valid = game.stage === "board" && Number.isInteger(a.ci) && Number.isInteger(a.qi);
          const pick = valid && jeopardyBoard(game)?.cats[a.ci]?.tiles[a.qi];
          if (pick && !pick.used) openTile(a.ci, a.qi);
          break;
        }
        case "hint":
          nextStep();
          break;
        case "media":
          // (among hints or clues, the buttons of the remote belong to the clip that was opened last)
          if (["play", "pause", "restart"].includes(a.action))
            sendTransport(a.action, cards.some(isClip) ? cards.findLastIndex(isClip) : null);
          break;
        case "soundOnTv":
          setSoundOnTv(!!a.on);
          break;
        case "volume":
          if (Number.isFinite(+a.value)) setVolume(Math.max(0, Math.min(100, +a.value)));
          break;
        case "sign":
          setSign(a.sign === -1 ? -1 : 1);
          break;
        case "award":
          if (a.id && game.players.some((p) => p.id === a.id)) toggleAward(a.id);
          break;
        case "adjust":
          if (a.id && Number.isFinite(+a.delta) && game.players.some((p) => p.id === a.id)) adjustScore(a.id, +a.delta);
          break;
        case "start":
          start();
          break;
        case "startRound":
          if (game.stage === "intro") beginRound();
          break;
        case "jump":
          if (Number.isFinite(+a.ri)) jumpToRound(+a.ri);
          break;
        case "skipRound":
          if (!atStart) goNextRound(); // jump straight to the next round (or the end)
          break;
        case "standings":
          openStandings(!!a.on);
          break;
        case "resetBuzz":
          if (buzzerOn) room.resetBuzz();
          break;
        case "judge":
          judge(!!a.right, a.id);
          break;
        case "pauseTimer":
          setPaused(!!a.on);
          break;
        // ---- Who Knows More (host remote drives the auction + answer reveal) ----
        case "wkWinner":
          if (wkQ && a.id && game.players.some((p) => p.id === a.id && takesTurns(p))) wkBidder(a.id);
          break;
        case "wkClaim":
          // (steps, not a number: quick taps would all start from the same one)
          if (wkQ && Math.abs(a.by) === 1) wkBid((claimed) => claimed + a.by);
          break;
        case "wkAward":
          if (wkQ) wkAward();
          break;
        case "wkPick":
          // Guard the index against the current question's answer list. (Only taking back goes beyond it.)
          if (wkQ && Number.isInteger(a.i) && a.i >= 0 && (a.on === false || a.i < (wkQ.answers || []).length))
            wkPick(a.i, a.on !== false);
          break;
        case "wkExtra":
          if (wkQ) wkPick();
          break;
        case "wkBust":
          if (wkQ) wkBustNow();
          break;
        case "wkShowAll":
          if (wkQ) wkShowAll(!!a.on);
          break;
        // ---- Anythingle (host remote can name a guess / skip the turn) ----
        case "anyGuess":
          if (round?.type === "anythingle" && typeof a.name === "string") anySubmit(a.name, { fromRemote: true });
          break;
        case "anyAdvance":
          if (round?.type === "anythingle") anyAdvance();
          break;
        // ---- Top-List (host remote taps the named entry / passes the turn) ----
        case "topHit":
          if (round?.type === "toplist" && game.stage === "question" && Number.isInteger(a.i)) topHit(a.i);
          break;
        case "topMiss":
          if (round?.type === "toplist" && game.stage === "question") topMiss();
          break;
        default:
          break;
      }
    };
    // Drain the FIFO in order, so a coalesced burst of remote taps (two ctrl
    // messages in one tick) all apply instead of only the last surviving.
    for (const cmd of pending)
      try {
        obey(cmd);
      } catch (problem) {
        console.error(problem); // (whatever is wrong with this one, the game goes on)
      }
  }, [room?.commands]); // eslint-disable-line react-hooks/exhaustive-deps

  /* The question is done, and N goes on to the next one. (In the first pass of a pub-quiz round it locks the answers.) */
  const over = game.revealed || collecting || (round?.type === "whoknows" && wk.phase === "done");

  /* What the buttons on the screen are about. Whenever that changes, others take their place. */
  const scene = [shown, game.stage, game.revealed, recap, wk.phase, game.hintsShown, morphStep, room?.buzz?.deviceId]
    .concat(game.toplist?.turn, game.anythingle?.turn, launching)
    .join();
  const guard = useClickGuard(scene);
  const changed = useRef(0);
  useLayoutEffect(() => {
    changed.current = performance.now();
  }, [scene, onAir.unseen]);

  /* The keys in a show: whoever sits here may be typing answers, or talking to thousands. So there is one for the
     big button, one for the buzzer of a host who plays along, and one for the break, which nobody hits by accident. */
  const toggleBreak = () => room.setCover(room.cover ? null : { card: "break", until: null });
  const mayBuzz = onAir.plays && open && isBuzzRace(round) && !room.buzz && !room.out.includes(HOST_DEVICE) && !peeked;
  const onShowKey = (e) => {
    if (e.key === "F9" && !e.repeat) {
      e.preventDefault();
      return toggleBreak();
    }
    if (busy && !recap) return;
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    // (a slider keeps the focus when the volume has been set, and has no use for these keys)
    if (e.target.closest?.('input:not([type="range"]), textarea, select, button, a')) return;
    if (e.key === " " && mayBuzz) {
      e.preventDefault();
      return onAir.buzzer.press();
    }
    if (e.key !== "Enter" || performance.now() - changed.current < ENTER_MS) return;
    if (recap) return continueAfterRecap();
    if (atStart) return start();
    if (game.stage === "intro") return beginRound();
    if (game.stage === "board" && boardDone(jeopardyBoard(game))) return endRound();
    if (game.stage !== "question" || !q || room?.buzz || notNow()) return;
    if (over) advance();
    else revealCurrent();
  };

  /* host keyboard shortcuts: R reveal · H hint · N/→ next · +/- right or wrong, then the sign · 1–9 award */
  const onKey = useRef(null);
  onKey.current = (e) => {
    if (onAir.on) return onShowKey(e);
    // Not while something is typed or picked, or a dialog is open. Ctrl+R (load again) and Ctrl++ (zoom)
    // are meant for the browser, and a key that is held down counts once.
    if (nav || editScores || linking || e.target.closest?.("input, textarea, select")) return;
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const k = e.key.toLowerCase();
    const next = k === "n" || k === "arrowright";
    // While the between-rounds recap is up, N/→/Enter continues past it.
    if (recap) {
      if (next || k === "enter") continueAfterRecap();
      return;
    }
    // (Enter on a button presses that one)
    if (atStart && (next || (k === "enter" && !e.target.closest?.("button, a")))) return start();
    if (next && game.stage === "board" && boardDone(jeopardyBoard(game))) endRound();
    if (game.stage !== "question" || !q) return;
    const plus = e.key === "+" || e.key === "=";
    const minus = e.key === "-" || e.key === "_";
    if (k === "r")
      revealCurrent(); // no-op during a pub-quiz collect pass (nothing to reveal yet)
    else if (next && over) advance();
    else if (k === "h") nextStep();
    else if (open && (plus || minus)) judge(plus);
    else if (allowNegative && game.revealed && (plus || minus)) setSign(plus ? 1 : -1);
    else if (game.revealed && /^[1-9]$/.test(e.key)) {
      const p = game.players[+e.key - 1];
      if (p) toggleAward(p.id);
    }
  };
  useEffect(() => {
    const listen = (e) => onKey.current(e);
    window.addEventListener("keydown", listen);
    return () => window.removeEventListener("keydown", listen);
  }, []);

  const stepperCls = `rounded-lg border border-stone-200 px-2 py-1 text-xs font-bold text-stone-600 transition hover:bg-stone-100 active:scale-95 dark:border-stone-700 dark:text-stone-300 dark:hover:bg-stone-800 ${FOCUS}`;
  const switchedOn = "bg-indigo-100 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300";
  // Something in the show's panel wants to be seen, while it is closed.
  const { link, guests: comers = [] } = room?.hostShow ?? {};
  const calls = ["lost", "refused"].includes(link) || comers.some(({ standing }) => standing === "waiting");
  const Header = (
    <div className={`qn-arrive mb-3 ${BAR}`}>
      <button
        onClick={onExit}
        className={`inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-sm text-stone-600 transition hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800 ${FOCUS}`}
      >
        <ChevronLeft size={16} /> {t(onAir.on ? "show.game.studio" : "play.exit")}
      </button>
      {round && !atStart && (
        <p className="hidden text-sm text-stone-600 dark:text-stone-300 sm:block">
          {t("play.roundProgress", { n: game.ri + 1, total: quiz.rounds.length })} ·{" "}
          <span className="font-semibold text-stone-800 dark:text-white">{t(`round.${round.type}.label`)}</span>
        </p>
      )}
      <div className="flex items-center gap-0.5 sm:gap-1">
        <IconButton label={t("play.jump")} onClick={() => setNav(true)}>
          <ListOrdered size={18} />
        </IconButton>
        <IconButton label={t("play.editScores")} onClick={() => setEditScores(true)}>
          <SlidersHorizontal size={18} />
        </IconButton>
        {/* (the start screen has all of this on it, bigger) */}
        {!atStart && (
          <>
            <IconButton
              label={t("play.standings")}
              onClick={() => openStandings(!showStandings)}
              className={showStandings ? switchedOn : ""}
            >
              <BarChart3 size={18} />
            </IconButton>
            {!onAir.on && (
              <>
                <IconButton label={t("play.devices")} onClick={() => setLinking(true)}>
                  <MonitorSmartphone size={18} />
                </IconButton>
                <IconButton label={pres ? t("play.exitPresentation") : t("play.presentation")} onClick={togglePres}>
                  {pres ? <Minimize size={18} /> : <Maximize size={18} />}
                </IconButton>
              </>
            )}
            {!(onAir.on && soundOnTv) && <SoundToggle />}
          </>
        )}
        {onAir.on && (
          <>
            <IconButton
              label={t(room.cover ? "show.game.goOn" : "show.game.break")}
              onClick={toggleBreak}
              className={room.cover ? switchedOn : ""}
            >
              <Coffee size={18} />
            </IconButton>
            <IconButton
              label={t("show.game.panel")}
              aria-expanded={side.open}
              onClick={() => side.turn(!side.open)}
              className={`relative ${side.open ? switchedOn : ""}`}
            >
              <PanelRight size={18} />
              {calls && !side.open && (
                <span className="qn-beat absolute right-0.5 top-0.5 size-2.5 rounded-full bg-red-600 ring-2 ring-white dark:ring-stone-900" />
              )}
            </IconButton>
          </>
        )}
      </div>
    </div>
  );

  const Dialogs = (
    <>
      {editScores && (
        <Modal
          title={t("play.adjustScores")}
          icon={SlidersHorizontal}
          className="max-w-md"
          onClose={() => setEditScores(false)}
        >
          <div className="qn-stagger space-y-2">
            {game.players.map((p) => (
              <div key={p.id} className="flex items-center gap-1.5">
                <Avatar color={p.color} emoji={p.emoji} name={p.name} size={26} />
                <span className="min-w-0 flex-1 truncate text-sm font-medium">{p.name}</span>
                <button onClick={() => adjustScore(p.id, -5)} className={stepperCls}>
                  −5
                </button>
                <button onClick={() => adjustScore(p.id, -1)} className={stepperCls} aria-label="-1">
                  <Minus size={13} />
                </button>
                <AnimatedNumber value={p.score} pop className="w-10 text-center text-sm font-bold tabular-nums" />
                <button onClick={() => adjustScore(p.id, 1)} className={stepperCls} aria-label="+1">
                  <Plus size={13} />
                </button>
                <button onClick={() => adjustScore(p.id, 5)} className={stepperCls}>
                  +5
                </button>
                {game.mode !== "teams" && game.players.length > 1 && !(onAir.on && p.id === HOST_DEVICE) && (
                  <ConfirmDelete label={t("play.removePlayer", { name: p.name })} onConfirm={() => removePlayer(p)} />
                )}
              </div>
            ))}
          </div>
        </Modal>
      )}

      {nav && (
        <Modal title={t("play.rounds")} icon={ListOrdered} className="max-w-md" onClose={() => setNav(false)}>
          {game.stage === "question" && (
            <button
              onClick={() => {
                setNav(false);
                advance();
              }}
              className={`mb-2 w-full rounded-xl border border-stone-200 px-3 py-2 text-left text-sm font-medium transition hover:bg-stone-100 dark:border-stone-700 dark:hover:bg-stone-800 ${FOCUS}`}
            >
              <ArrowRight size={14} className="mr-1 inline" /> {t("play.skipQuestion")}
            </button>
          )}
          <div className="qn-stagger space-y-1.5">
            {quiz.rounds.map((r, ri) => (
              <button
                key={r.id}
                disabled={!roundCount(r)}
                aria-current={ri === game.ri ? "step" : undefined}
                onClick={() => jumpToRound(ri)}
                className={`flex w-full items-center gap-2 rounded-xl border px-3 py-2 text-left text-sm transition disabled:opacity-40 ${FOCUS} ${
                  ri === game.ri
                    ? "border-indigo-400 bg-indigo-50 dark:border-indigo-500/50 dark:bg-indigo-500/10"
                    : "border-stone-200 enabled:hover:bg-stone-100 dark:border-stone-700 dark:enabled:hover:bg-stone-800"
                }`}
              >
                <span className="w-5 text-xs font-bold text-stone-400">{ri + 1}</span>
                <span className={`h-2 w-2 shrink-0 rounded-full ${accentFor(r.type).solid}`} />
                <span className="min-w-0 flex-1 truncate font-medium">{r.title || t(`round.${r.type}.label`)}</span>
                <span className="text-xs text-stone-400">{roundCount(r)}</span>
              </button>
            ))}
          </div>
          {onAir.on && !atStart && game.stage !== "end" && <parts.ToTheEnd onEnd={endNow} />}
        </Modal>
      )}

      {linking && (
        <DevicesDialog
          room={room}
          players={game.players}
          soundOnTv={soundOnTv}
          setSoundOnTv={setSoundOnTv}
          onClose={() => setLinking(false)}
        />
      )}

      {showStandings && (
        <Overlay
          className={`qn-app-bg qn-veil z-40 overflow-y-auto px-6 py-10 ${BESIDE}`}
          onClose={() => setShowStandings(false)}
        >
          <Backdrop />
          <div className="mx-auto max-w-2xl">
            <div className={`qn-arrive mb-6 ${BAR}`}>
              <h2 className="pl-2 text-2xl font-bold tracking-tight">{t("play.standings")}</h2>
              <IconButton label={t("common.close")} onClick={() => setShowStandings(false)}>
                <X size={18} />
              </IconButton>
            </div>
            <PodiumClimb standings={game.players} />
          </div>
        </Overlay>
      )}

      {recap && (
        <Overlay alone className={`qn-app-bg qn-veil z-50 flex flex-col overflow-y-auto px-6 py-10 ${BESIDE}`}>
          <Backdrop />
          <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col">
            <h2 className="qn-headline mb-1 text-center text-3xl font-bold tracking-tight farm:mb-3.5">
              <Words text={t("play.roundRecap")} />
            </h2>
            <p className={`mb-6 text-center text-sm font-medium ${ON_SCENE}`}>
              {round?.title || (round ? t(`round.${round.type}.label`) : "")}
            </p>
            <div className="flex flex-1 flex-col justify-center">
              <RoundRecap
                variant={recapVariant}
                round={game.ri + 1}
                total={game.quiz.rounds.length}
                entities={game.players.map((p) => ({
                  id: p.id,
                  name: p.name,
                  color: p.color,
                  emoji: p.emoji,
                  from: game.roundStartScores?.[p.id] ?? p.score,
                  to: p.score,
                }))}
              />
            </div>
            <div className="mt-6 text-center">
              <Button className="px-6 py-3.5 text-base" onClick={continueAfterRecap}>
                {t("play.continue")} <ArrowRight size={18} />
              </Button>
            </div>
          </div>
        </Overlay>
      )}
    </>
  );

  /* The frame of every screen of a running game: the header, a line about the question (`hud`)
     and the scoreboard stay where they are, and what's between them flies in and out. It fills
     the screen exactly, from phone to projector. A function and not a component, so that the
     parts really stay. (Before the first round there are no scores, and nothing hides the flight.) */
  const stageW = pres ? "max-w-7xl" : "max-w-6xl";
  const BELOW_HEADER = "farm:pt-[calc(var(--art)*9)] farm:short:pt-[calc(var(--art)*7)]"; // (its boards have frames)
  const frame = (id, content, { width = stageW, top = BELOW_HEADER, hud = null, foot = null, scoring = {} } = {}) => (
    <div
      onClickCapture={guard}
      className={`flex h-[100dvh] flex-col overflow-hidden ${pres ? "qn-present" : ""} ${onAir.on ? "qn-onair" : ""}`}
    >
      <Glide className={`z-10 mx-auto w-full shrink-0 px-4 pt-9 ${stageW}`}>
        {!launching && Header}
        {onAir.on && !launching && (
          <parts.AirLine
            room={room}
            rehearsal={onAir.rehearsal}
            onGoOn={() => room.setCover(null)}
            common={onAir.common}
            missing={onAir.missing}
            plays={onAir.plays}
          />
        )}
        {hud}
      </Glide>
      <Swap
        id={id}
        still={launching}
        className={`mx-auto flex min-h-0 w-full flex-1 flex-col overflow-y-auto px-4 ${top} ${width}`}
      >
        {content}
      </Swap>
      {foot}
      {!atStart && (
        <ScoreBar
          players={game.players}
          active={false}
          value={0}
          awarded={{}}
          onAward={toggleAward}
          fixed={false}
          keys={!onAir.on}
          {...scoring}
        />
      )}
      {Dialogs}
    </div>
  );

  /* ---- final scores ---- */
  if (game.stage === "end") {
    const playAgain = () =>
      setGame({
        ...game,
        ...FRESH_ROUND,
        id: uid(), // a replay is a new game so the leaderboard records it again
        players: game.players.map((p) => ({ ...p, score: 0 })),
        ri: Math.max(nextNonEmpty(quiz, 0), 0),
        stage: "start",
        used: {},
        roundStartScores: {},
      });
    return (
      <div onClickCapture={guard} className="flex min-h-[100dvh] flex-col justify-center px-3 py-10 sm:px-8">
        <FinalScores standings={game.players} subtitle={quiz.title}>
          {onAir.on ? (
            <div className="flex flex-wrap justify-center gap-3">
              <Button onClick={onExit}>
                <ChevronLeft size={16} /> {t("show.game.backToStudio")}
              </Button>
              <parts.CopyResult show={show} game={game} />
            </div>
          ) : (
            <div className="flex justify-center gap-3">
              <Button onClick={playAgain}>
                <RotateCcw size={16} /> {t("play.playAgain")}
              </Button>
              <Button variant="outline" onClick={onExit}>
                {t("common.done")}
              </Button>
            </div>
          )}
        </FinalScores>
      </div>
    );
  }

  if (!round) return null;

  /* ---- before the first round ---- */
  if (atStart)
    return launching
      ? frame("launch", <Launching onSkip={start} />)
      : frame(
          "start",
          onAir.on ? (
            <parts.Ready quiz={quiz} players={game.players} onStart={start} />
          ) : (
            <StartView
              quiz={quiz}
              players={game.players}
              room={room}
              soundOnTv={soundOnTv}
              setSoundOnTv={setSoundOnTv}
              pres={pres}
              togglePres={togglePres}
              onStart={start}
            />
          ),
        );

  /* ---- round intro ---- */
  if (game.stage === "intro")
    return frame(
      `intro-${game.ri}`,
      <div className="my-auto py-4 text-center short:py-1">
        <RoundGate type={round.type} n={game.ri + 1} />
        {/* the title waits until the gate is open */}
        <div className="qn-after-gate mt-7 short:mt-5" style={{ "--after": "1.45s" }}>
          <p className={`text-sm font-medium uppercase tracking-widest ${ON_SCENE}`}>
            {t("play.round", { n: game.ri + 1 })}
          </p>
          <h2 className="qn-headline mt-2 text-4xl font-bold tracking-tight md:text-5xl short:[.qn-onair_&]:text-4xl">
            <Words text={round.title || t(`round.${round.type}.label`)} />
          </h2>
          {parts ? (
            <parts.HowTo round={round} players={game.players} />
          ) : (
            <>
              <p className={`mt-3 max-w-lg text-balance ${ON_SCENE}`}>{t(`round.${round.type}.desc`)}</p>
              <RoundRules rules={roundRules(round)} />
            </>
          )}
        </div>
        <div className={`mt-6 short:mt-4 ${WAY_ON}`}>
          <Button className="px-6 py-3.5 text-base" onClick={beginRound}>
            {t("play.startRound")} <ArrowRight size={18} />
          </Button>
        </div>
        <div className="mt-7 short:hidden">
          <RoundTrail current={game.ri} total={quiz.rounds.length} />
        </div>
      </div>,
      // reaches up behind the header, so that nothing is cut off when it jumps out of its present
      { width: pres ? "max-w-5xl" : "max-w-3xl", top: "-mt-20 pt-20" },
    );

  /* ---- jeopardy board ---- */
  if (game.stage === "board") {
    const board = jeopardyBoard(game);
    return frame(
      `board-${game.ri}`,
      <div className="my-auto py-3 text-center">
        <h2 className="qn-headline mb-6 text-2xl font-bold tracking-tight md:text-3xl">
          <Words text={round.title || t("play.pickTile")} />
        </h2>
        <JeopardyBoard board={board} onPick={openTile} />
        {boardDone(board) && (
          <Button className="qn-arrive mt-8 px-6 py-3.5 text-base" onClick={endRound}>
            {t("play.continue")} <ArrowRight size={18} />
          </Button>
        )}
      </div>,
      { width: pres ? "max-w-6xl" : "max-w-4xl" },
    );
  }

  /* ---- question stage ---- */
  if (!q) return null; // defensive: a jeopardy question without a valid open tile (e.g. corrupt save)

  // The one pre-reveal action button. In a pub-quiz COLLECT pass it locks the
  // answers and moves on (nothing may be revealed yet); otherwise it reveals.
  const isLastQ = !isJeop && game.qi + 1 >= round.questions.length;
  const RevealBtn = onAir.concluding ? (
    // (in a show: everybody here is done, but the viewers see the question some seconds later)
    <Button variant="outline" className="px-6 py-2 text-base" onClick={onAir.conclude}>
      <Hourglass size={18} className="qn-pulse" />
      <span className="text-left leading-tight">
        {onAir.left > 0 ? t("show.game.waiting", { n: onAir.left }) : t("show.game.counting")}
        <span className="block text-xs font-normal opacity-75">{t("show.game.waitNot")}</span>
      </span>
    </Button>
  ) : batched && !reviewing ? (
    <Button
      variant="accent"
      className="px-6 py-3.5 text-base"
      onClick={() => notNow() || advance()}
      disabled={onAir.unseen}
    >
      <Check size={18} /> {isLastQ ? t("play.lockReview") : t("play.lockNext")}
    </Button>
  ) : (
    <Button
      variant={mayBuzz ? "outline" : "dark"}
      className="px-6 py-3.5 text-base"
      onClick={revealCurrent}
      disabled={onAir.unseen}
    >
      {onMap ? <MapPin size={18} /> : <Eye size={18} />} {t(onMap ? "play.revealLocation" : "play.revealAnswer")}
    </Button>
  );
  /* … and in front of it, in a show, the buzzer of a host who plays along. */
  const BuzzBtn = mayBuzz && (
    <Button
      variant="accent"
      className="px-7 py-3.5 text-base"
      onClick={onAir.buzzer.press}
      disabled={onAir.buzzer.dark}
    >
      <Bell size={18} /> {t(onAir.buzzer.early ? "show.game.tooEarly" : "show.game.buzz")}
      <kbd className="rounded-sm bg-black/25 px-1.5 py-0.5 font-sans text-xs font-medium">{t("show.game.space")}</kbd>
    </Button>
  );
  const NextBtn = (
    <Button className="px-6 py-3.5 text-base" onClick={advance}>
      {isJeop ? t("play.backToBoard") : t("common.next")} <ArrowRight size={18} />
    </Button>
  );

  /* ---- the line under the header: how far we are, the timer, the buzzer ---- */
  const Progress = (
    <div className={`flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-sm font-medium ${PLATE}`}>
      {isJeop ? (
        <span className="font-semibold uppercase tracking-wide text-indigo-700 dark:text-indigo-300">
          {round.categories[game.tile?.ci]?.name || t("play.category")} · {q.points}
        </span>
      ) : (
        <>
          {t(reviewing ? "play.reviewProgress" : "play.questionProgress", {
            n: game.qi + 1,
            total: round.questions.length,
          })}
          {round.questions.length > 1 && round.questions.length <= 24 && (
            <span aria-hidden className="flex gap-1">
              {round.questions.map((_, i) => (
                <span
                  key={i}
                  className={`h-2 rounded-[2px] transition-all duration-700 ease-spring ${
                    i === game.qi
                      ? "w-5 bg-indigo-500 dark:bg-indigo-400"
                      : i < game.qi
                        ? "w-2 bg-indigo-400 dark:bg-indigo-600"
                        : "w-2 bg-stone-300 dark:bg-stone-600"
                  }`}
                />
              ))}
            </span>
          )}
          {batched && !reviewing && (
            <span className="inline-flex items-center gap-1.5 text-xs text-amber-700 dark:text-amber-300">
              <ListChecks size={12} /> {t("play.batchBadge")}
            </span>
          )}
        </>
      )}
    </div>
  );

  /* countdown (only before the reveal, and not while only a chat still has time: that has a clock of its own) */
  const Timer = timerSecs > 0 && !game.revealed && !onAir.closing && (
    <div className="flex items-center justify-center gap-2">
      <TimerGauge left={timeLeft / timerSecs} hurry={timeLeft <= 10} />
      <span
        key={timeLeft <= 10 ? timeLeft : "calm"} // the last seconds are counted out
        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-bold tabular-nums transition-colors ${
          timeLeft === 0
            ? "qn-beat bg-red-600 text-white"
            : timeLeft <= 10
              ? "qn-beat bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-300"
              : "bg-stone-100 text-stone-600 dark:bg-stone-800 dark:text-stone-200"
        }`}
      >
        <TimerReset size={14} /> {timeLeft === 0 ? t("play.timesUp") : fmtClock(timeLeft)}
      </span>
      <button
        onClick={() => setPaused((p) => !p)}
        aria-label={paused ? t("play.resumeTimer") : t("play.pauseTimer")}
        className={`qn-plate rounded-md p-1 text-stone-400 transition hover:bg-stone-100 hover:text-stone-700 dark:hover:bg-stone-800 ${FOCUS}`}
      >
        {paused ? <Play size={14} /> : <Pause size={14} />}
      </button>
      <button
        onClick={() => {
          watch.current = { ms: 0, since: null };
          setLaps((n) => n + 1);
          setTimeLeft(timerSecs);
          setPaused(false);
        }}
        aria-label={t("play.resetTimer")}
        className={`qn-plate rounded-md p-1 text-stone-400 transition hover:bg-stone-100 hover:text-stone-700 dark:hover:bg-stone-800 ${FOCUS}`}
      >
        <RotateCcw size={14} />
      </button>
    </div>
  );

  /* who buzzed first, and whether they were right (only where they race for the buzzer: never in a
     pub-quiz round, where phones type or tap instead) */
  const buzzed = room?.buzz && entityForDevice(room.buzz.deviceId);
  const racing = isBuzzRace(round);
  const verdict = (right, Icon, look) => (
    <button
      onClick={() => judge(right)}
      className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-bold text-white shadow-lg transition duration-200 ease-spring hover:scale-105 active:scale-90 ${look} ${FOCUS}`}
    >
      <Icon size={16} strokeWidth={3} /> {t(right ? "play.right" : "play.wrong")}
    </button>
  );
  const BuzzerState = buzzerOn && !game.revealed && racing && (
    <div className="flex flex-wrap items-center justify-center gap-2">
      {room.buzz ? (
        <span
          key={room.buzz.deviceId}
          className="qn-first qn-pop inline-flex items-center gap-2 rounded-full bg-indigo-600 py-1 pl-1.5 pr-4 text-base font-bold text-white shadow-lg"
        >
          {buzzed ? (
            <Avatar color={buzzed.color} emoji={buzzed.emoji} name={buzzed.name} size={30} className="qn-hop" />
          ) : (
            <Bell size={16} className="ml-2" />
          )}
          {t("play.buzzedFirst", { name: buzzed?.name || room.buzz.name })}
          {room.buzz.said && <span className="font-semibold">{t("play.said", { text: room.buzz.said })}</span>}
        </span>
      ) : (
        <span
          key={onAir.dark ? "soon" : "armed"} // (its place is there before it is true)
          className={`qn-pop inline-flex items-center gap-2 rounded-full bg-stone-100 px-4 py-1.5 text-sm font-medium text-stone-500 dark:bg-stone-800 dark:text-stone-300 ${onAir.dark ? "invisible" : ""}`}
        >
          <Radio size={14} className="qn-pulse" /> {t(onAir.on ? "show.game.armed" : "play.buzzArmed")}
        </span>
      )}
      {buzzed && !onAir.plays && (
        <span key="verdict" className="qn-pop inline-flex gap-2">
          {verdict(true, Check, "bg-emerald-600")}
          {verdict(false, X, "bg-red-600")}
        </span>
      )}
      {/* (a host who plays along doesn't know it either; and a chat only has the buzzer because it was right) */}
      {buzzed && onAir.plays && !chatWasRight && (
        <parts.HostJudge
          key={`${qKey}-${room.buzz.deviceId}`}
          name={buzzed.id === HOST_DEVICE && !byChat(room.buzz) ? null : buzzed.name}
          said={room.buzz.said}
          answers={rightAnswers(round.type, q)}
          peeked={peeked}
          onPeek={() => setPeekedAt(qKey)}
          onJudge={judge}
        />
      )}
      {/* those who have been wrong and let the others try */}
      {room.out.length > 0 && !room.buzz && (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-stone-100 py-1 pl-2.5 pr-1.5 text-stone-500 dark:bg-stone-800 dark:text-stone-300">
          <X size={14} strokeWidth={3} className="text-red-500" />
          <Faces of={(p) => p.deviceIds?.some((d) => room.out.includes(d))} players={game.players} />
        </span>
      )}
      {(room.buzz || room.out.length > 0) && (
        <button
          onClick={room.resetBuzz}
          className={`inline-flex items-center gap-1 text-xs font-medium transition hover:text-stone-900 dark:hover:text-white ${PLATE} ${FOCUS}`}
        >
          <RotateCcw size={13} /> {t("play.rearm")}
        </button>
      )}
    </div>
  );

  const Hud = (
    <Glide
      className={`qn-arrive mb-3 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 farm:mb-0 short:[.qn-onair_&]:mb-1 ${timerSecs > 0 ? "min-h-20" : "min-h-11"}`}
    >
      {Progress}
      {Timer}
      {BuzzerState}
    </Glide>
  );

  const auction = round.type === "whoknows";
  const picks = onAir.plays && (BINARY_TYPES.includes(round.type) || round.type === "crowdsays") && options.length;
  const Shortcuts = onAir.on ? (
    <p className={`mb-2 shrink-0 text-center text-xs max-md:hidden short:hidden ${ON_SCENE}`}>
      {t("play.shortcuts", {
        keys: [
          t("show.game.keyOn"),
          onAir.plays && racing && t("show.game.keyBuzz"),
          picks && t("show.game.keyPick", { n: picks }),
          t("show.game.keyBreak"),
        ]
          .filter(Boolean)
          .join(" · "),
      })}
    </p>
  ) : (
    <p
      className={`mb-2 mt-1 hidden shrink-0 text-center text-xs farm:mb-4 farm:short:mb-3 md:block ${ON_SCENE} ${auction && !over ? "invisible" : ""}`}
    >
      {t("play.shortcuts", {
        keys: [
          // During a pub-quiz collect pass R does nothing — N locks the answers instead.
          auction ? null : batched && !reviewing ? t("play.scLock") : t("play.scReveal"),
          round.type === "hints" ? t("play.scHint") : null,
          round.type === "connect" ? t("play.scClue") : null,
          round.type === "morph" ? t("play.scDemorph") : null,
          round.type === "fusion" ? t("play.scDefuse") : null,
          round.type === "clip" && clipLadderActive(q) ? t("play.scExtend") : null,
          open && buzzerOn && racing ? t("play.scJudge") : null,
          t("play.scNext"),
          game.revealed && allowNegative ? t("play.scSign") : null,
          auction ? null : t("play.scAward"),
        ]
          .filter(Boolean)
          .join(" · "),
      })}
    </p>
  );

  /* ---- what the bodies below are made of ---- */

  /* how many of the chats have voted, and how long they still can. (Not how it stands: whoever sees that votes for it.
     As long as the question is on its way, there is only the place for it, about as wide as it will be.) */
  const { voters } = onAir;
  const chatLeft = onAir.unseen ? 30 : onAir.left;
  const chatSays = [
    voters > 0 && t(voters === 1 ? "show.game.vote" : "show.game.votes", { n: voters.toLocaleString(lang) }),
    chatLeft > 0 && !onAir.concluding && t("show.game.seconds", { n: chatLeft }),
  ].filter(Boolean);
  const ChatIn = onAir.waits && open && chatSays.length > 0 && (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-violet-100 px-3 py-1 text-sm font-medium tabular-nums text-violet-800 dark:bg-violet-950 dark:text-violet-200 ${onAir.unseen ? "invisible" : ""}`}
    >
      <MessagesSquare size={14} /> {chatSays.join(" · ")}
    </span>
  );
  /* A host who plays along answers in the place of what everybody else sees there (`seen`). */
  const me = onAir.plays ? game.players.find(({ id }) => id === HOST_DEVICE) : null;
  const asksMe = me && open && !reviewing;
  const centered = asksMe ? FITTING : CENTERED;
  const answering = (seen = null, width = "max-w-xl") =>
    me ? (
      <div className={`mt-6 flex w-full flex-col text-left short:mt-3 ${asksMe ? "min-h-44" : ""} ${width}`}>
        <parts.HostPad room={room} me={me} covered={onAir.unseen}>
          {seen}
        </parts.HostPad>
      </div>
    ) : (
      seen
    );
  /* who has answered already: a number, and a face that pops up for everyone who has */
  const nIn = answeredIds.length;
  const others = people.some((p) => p !== me); // (whoever sits here alone knows whether they have answered)
  const Answered = !game.revealed && (buzzerOn || reviewing) && !racing && others && (
    <>
      <span
        key={nIn}
        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-medium ${nIn ? "qn-beat" : ""} ${accentFor(round.type).soft}`}
      >
        <Radio size={14} /> {t(onMap ? "play.pinsIn" : "play.answersIn", { n: nIn, total: people.length })}
      </span>
      <Faces of={(p) => (isChat(p) ? answered(p) : hasSent(p))} players={game.players} />
    </>
  );
  /* In a show that stands at the foot of the page, together with everything there is to press (show/HostDeck.jsx). Only
     the rounds that the host runs alone have buttons of their own, right below what they tap. */
  const decked = onAir.on && !HOST_RUN_TYPES.includes(round.type);
  let extras = null; // what this question has besides, e.g. the next hint
  const AnswersIn = !decked && Answered && (
    <div className="mt-4 flex flex-wrap items-center justify-center gap-2">{Answered}</div>
  );
  /* Who is to be seen at an option: everybody once the answer is out, before that only a host who has picked it. */
  const pickedBy = (oi) => (p) => given.answers[p.id] === oi && (game.revealed || p === me);
  /* What stands in front of the options. In a show it is what the viewers type. */
  const signs = onAir.signs ?? ["A", "B", "C", "D", "E", "F"];
  /* How many of all the viewers were for an option, in percent, once the answer is out. */
  const chatVotes = game.revealed ? (onAir.live?.chats ?? []).flatMap(({ counts }) => (counts ? [counts] : [])) : [];
  const votesOf = (oi) => chatVotes.reduce((sum, counts) => sum + num(counts[oi], 0), 0);
  const allVotes = chatVotes.flat().reduce((sum, n) => sum + n, 0);
  /* what everybody answered and got for it, as a list or in one line */
  const onLetOut = (id) => setLetOut((now) => ({ qKey, ids: now?.qKey === qKey ? [...now.ids, id] : [id] }));
  const how = { type: round.type, rows, players: game.players, base: ptsOr(q.points, 10), isHeld, onLetOut };
  /* what the question is still worth; it jumps with every change */
  const Worth = (
    <span
      key={`worth-${value}`}
      className={`qn-beat shrink-0 rounded-full px-3 py-1 text-sm font-bold ${accentFor(round.type).soft}`}
    >
      {t("play.worth", { value })}
    </span>
  );
  /* what the next step takes away */
  const Cost = ladder?.cost > 0 && <span className="text-sm text-stone-400">(−{ladder.cost})</span>;
  const Onwards = !decked && (
    <div className={`qn-arrive mt-8 short:mt-5 ${WAY_ON}`} style={{ "--after": "0.4s" }}>
      {NextBtn}
    </div>
  );
  const Reveal = !decked && <div className={`mt-7 ${WAY_ON}`}>{RevealBtn}</div>;
  /* what else there is to know about the answer */
  const Note = game.revealed && NOTED_TYPES.includes(round.type) && q.note && (
    <p className={`qn-arrive qn-read mt-4 max-w-xl text-balance text-sm ${ON_SCENE}`}>{q.note}</p>
  );
  const answerText = "qn-pop qn-answer font-bold text-indigo-600 dark:text-indigo-400";
  /* First the button that reveals the answer (and others next to it). Then the answer pops up,
     followed by what there is to say about it, and the way on. */
  const resolution = (text, { size = "text-2xl md:text-4xl", more = null, buttons = null } = {}) => {
    extras = buttons;
    if (game.revealed)
      return (
        <>
          {text != null && (
            <InSight as="p" lead className={`${answerText} mt-8 farm:short:mt-5 ${size}`}>
              {text}
            </InSight>
          )}
          {more}
          {Onwards}
        </>
      );
    return (
      !decked && (
        <div className={`mt-9 flex flex-wrap justify-center gap-3 short:mt-5 ${WAY_ON}`}>
          {buttons}
          {RevealBtn}
        </div>
      )
    );
  };
  /* the same below a picture or a clip */
  const footer = (text, buttons = null) => {
    extras = buttons;
    const answer = game.revealed && (
      <InSight as="p" className={`${answerText} text-2xl md:text-3xl`}>
        {text}
      </InSight>
    );
    if (decked) return <div className="mt-2 flex min-h-14 shrink-0 items-center justify-center">{answer}</div>;
    return (
      <div className={FOOT}>
        {game.revealed ? (
          <>
            {answer}
            <div className="qn-pop" style={{ animationDelay: "0.4s" }}>
              {NextBtn}
            </div>
          </>
        ) : (
          <div className="flex flex-wrap items-center justify-center gap-3">
            {buttons}
            {RevealBtn}
          </div>
        )}
      </div>
    );
  };

  /* what every clip has to know */
  const onHeard = clips && ((whole, place, at = null) => clips.sounds(at, whole, place));
  const onThere = afar.length > 0 ? clips.there : undefined;
  const sound = { stage: !soundOnTv, transport, onTransport: sendTransport, onThere, onHeard, volume };
  /* how many of those at home have it (nobody waits for all of them: somebody's line may be down) */
  const have = afar.length > 0 && { n: afar.filter(hasIt).length, all: afar.length };

  /* Pub-quiz extras for the buzz-style (free-text fallback) types, whose branch
     UIs have no phone-answer affordances of their own: who has answered during
     the collect pass, and the per-entity typed answers at review — neutral
     before the reveal, with their points after, so the host can adjudicate
     near-misses by tapping the ScoreBar. */
  const BatchExtras =
    batched &&
    !BATCH_NATIVE_INPUT.includes(round.type) &&
    (reviewing ? (
      <Outcome {...how} className="mb-6" />
    ) : (
      <div className="shrink-0 pb-2">
        {AnswersIn}
        {me && <div className="mx-auto max-w-xl">{answering()}</div>}
      </div>
    ));

  let body = null;

  if (round.type === "classic" || isJeop) {
    body = (
      <Glide className={CENTERED}>
        {(!isJeop || q.clue) && <Question big>{isJeop ? q.clue : q.q}</Question>}
        {cards.map((media, i) => (
          <div key={i} className={`mt-6 w-full ${pres ? "max-w-4xl" : "max-w-2xl"}`}>
            <HintMedia hint={media} size="solo" place={game.revealed ? media.name : ""} {...sound} />
            {have && open && isClip(media) && (
              <p className={`mt-2 text-sm font-medium tabular-nums ${ON_SCENE}`}>{t("show.game.have", have)}</p>
            )}
          </div>
        ))}
        {resolution(isJeop ? q.answer : q.a)}
      </Glide>
    );
  }

  if (round.type === "hints") {
    body = (
      <Glide className={CENTERED}>
        <div className="mb-4 flex flex-wrap items-center justify-center gap-3">
          <Question>{t("play.whoOrWhat")}</Question>
          {Worth}
        </div>
        <div className={`flex w-full flex-col gap-2 text-left ${pres ? "max-w-4xl" : "max-w-xl"}`}>
          {cards.map((h, i) => (
            <InSight
              key={i}
              className="qn-arrive flex items-start gap-3 rounded-xl border border-stone-200 bg-white px-4 py-3 dark:border-stone-800 dark:bg-stone-900"
            >
              <span className="mt-0.5 text-xs font-bold text-stone-400">{i + 1}</span>
              <div className="min-w-0 flex-1">
                <HintMedia hint={h} n={i} place={game.revealed ? h.name : ""} {...sound} />
              </div>
            </InSight>
          ))}
        </div>
        {resolution(q.answer, {
          buttons: ladder && (
            <Button variant="outline" className="px-5 py-3 text-base" onClick={nextStep}>
              <Lightbulb size={18} /> {t("play.nextHint")} {Cost}
            </Button>
          ),
        })}
      </Glide>
    );
  }

  if (round.type === "connect") {
    body = (
      <Glide className={CENTERED}>
        <div className="mb-5 flex flex-wrap items-center justify-center gap-3">
          <Question>{t("play.whatConnects")}</Question>
          {Worth}
        </div>
        {/* clues as a revealed grid (a SET to link), distinct from the hint ladder */}
        <div className={`grid w-full grid-cols-1 gap-3 sm:grid-cols-2 ${pres ? "max-w-4xl" : "max-w-2xl"}`}>
          {cards.map((c, i) => (
            <InSight
              key={i}
              className="qn-arrive relative flex items-center rounded-xl border-2 border-blue-200 bg-white p-3 dark:border-blue-500/30 dark:bg-stone-900"
            >
              <span className="absolute -left-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full bg-blue-500 font-pixel text-[10px] text-white shadow">
                {i + 1}
              </span>
              <div className="w-full">
                <HintMedia hint={c} n={i} place={game.revealed ? c.name : ""} {...sound} />
              </div>
            </InSight>
          ))}
        </div>
        {game.revealed && (
          <p
            className={`mb-[-1.25rem] mt-8 font-pixel text-[10px] uppercase tracking-widest farm:short:mb-[-0.5rem] farm:short:mt-5 ${ON_SCENE}`}
          >
            {t("play.theConnection")}
          </p>
        )}
        {resolution(q.answer, {
          buttons: ladder && (
            <Button variant="outline" className="px-5 py-3 text-base" onClick={nextStep}>
              <Share2 size={18} /> {t("play.nextClue")} {Cost}
            </Button>
          ),
        })}
      </Glide>
    );
  }

  if (round.type === "video" || round.type === "clip") {
    const parts = clipLadderActive(q) ? q.steps + 1 : 0;
    body = (
      <Glide className={FILLING}>
        {/* (where there is nothing to see, the song stage says what every part is worth) */}
        {parts > 0 && (batched || (!soundOnTv && !onlyHeard(q))) && (
          <div className="mb-2 flex shrink-0 justify-center">{Worth}</div>
        )}
        <div className="relative min-h-0 flex-1">
          <MediaPlayer
            key={qKey}
            fill
            {...sound}
            url={q.url}
            audioOnly={!!q.audioOnly}
            reverse={!!q.reverse}
            revealed={game.revealed}
            start={q.start}
            end={game.revealed ? q.end : clipEnd(q, morphStep)}
            slices={parts ? { step: morphStep, parts, values: batched ? null : clipValues(q), end: q.end } : null}
            note={soundOnTv ? t(onAir.on ? "show.game.inPicture" : "play.playingOnTv") : null}
            controls={false}
          />
        </div>
        <h2 className="qn-headline mt-3 shrink-0 text-xl font-bold tracking-tight farm:mt-6 md:text-2xl">
          <Words text={q.q} />
        </h2>
        <div className="mt-3 flex shrink-0 flex-wrap items-center justify-center gap-2">
          <Button variant="outline" className="px-4 py-2.5" onClick={() => sendTransport("play")}>
            <Play size={16} /> {have ? t("show.game.playHave", have) : t("play.play")}
          </Button>
          <Button variant="outline" className="px-4 py-2.5" onClick={() => sendTransport("pause")}>
            <Pause size={16} /> {t("play.pause")}
          </Button>
          <Button variant="outline" className="px-4 py-2.5" onClick={() => sendTransport("restart")}>
            <RotateCcw size={16} /> {t("play.restart")}
          </Button>
          {ladder && (
            <Button variant="outline" className="px-4 py-2.5" onClick={nextStep}>
              <FastForward size={16} /> {t("play.extendClip")} {Cost}
            </Button>
          )}
          <label className="inline-flex items-center gap-2 rounded-2xl border border-stone-200 bg-white/80 px-3 py-2 dark:border-stone-700 dark:bg-stone-900/80">
            {volume === 0 ? <VolumeX size={16} /> : <Volume2 size={16} />}
            <input
              type="range"
              min="0"
              max="100"
              step="5"
              value={volume}
              onChange={(e) => setVolume(Math.max(0, Math.min(100, +e.target.value)))}
              aria-label={t("play.volume")}
              className="h-1 w-24 cursor-pointer accent-indigo-500"
            />
          </label>
        </div>
        {footer(q.a)}
      </Glide>
    );
  }

  if (round.type === "image") {
    body = (
      <Glide className={FILLING}>
        <div
          className="qn-arrive flex min-h-0 flex-1 items-center justify-center [container-type:size]"
          style={{ "--after": "0.15s" }}
        >
          <div className="w-full max-w-5xl">
            <QuizPicture key={qKey} url={q.url} revealed={game.revealed} />
          </div>
        </div>
        <h2 className="qn-headline mt-3 shrink-0 text-xl font-bold tracking-tight farm:mt-6 md:text-2xl">
          <Words text={q.q} />
        </h2>
        {footer(q.a)}
      </Glide>
    );
  }

  if (round.type === "morph") {
    const cleared = morphP >= 1;
    body = (
      <Glide className={FILLING}>
        <div className="mb-2 flex shrink-0 flex-wrap items-center justify-center gap-3">
          <h2 className="qn-headline text-2xl font-bold tracking-tight md:text-3xl">
            <Words text={t("play.whatIsThis")} />
          </h2>
          {batched && Worth}
        </div>
        <div className="qn-arrive flex min-h-0 flex-1 items-center justify-center [container-type:size]">
          <div className="w-full max-w-5xl">
            <MorphImage
              key={qKey}
              url={q.url}
              effect={q.effect}
              progress={reviewing ? 1 : morphP}
              revealed={game.revealed}
              value={batched ? null : value}
            />
          </div>
        </div>
        {footer(
          q.a,
          <>
            {!cleared && (
              <Button variant="outline" className="px-5 py-3 text-base" onClick={nextStep}>
                <Sparkles size={18} />{" "}
                {morphRunning ? t("play.pauseDemorph") : morphP > 0 ? t("play.resumeDemorph") : t("play.startDemorph")}
              </Button>
            )}
            {morphRunning && room?.buzz && (
              <span className="qn-pop rounded-full bg-amber-100 px-3 py-1 text-sm font-medium text-amber-700 dark:bg-amber-500/20 dark:text-amber-300">
                {t("play.demorphPaused")}
              </span>
            )}
          </>,
        )}
      </Glide>
    );
  }

  if (round.type === "fusion") {
    body = (
      <Glide className={FILLING}>
        <div className="mb-2 flex shrink-0 flex-wrap items-center justify-center gap-3">
          <h2 className="qn-headline text-2xl font-bold tracking-tight md:text-3xl">
            <Words text={t("play.whoOrWhat")} />
          </h2>
          {batched && Worth}
        </div>
        <div className="qn-arrive flex min-h-0 flex-1 items-center justify-center [container-type:size]">
          <div className="w-full max-w-5xl">
            <FusionImage
              key={qKey}
              urlA={q.urlA}
              urlB={q.urlB}
              steps={q.steps}
              step={morphStep}
              revealed={game.revealed}
              value={batched ? null : value}
            />
          </div>
        </div>
        {footer(
          q.a,
          ladder && (
            <Button variant="outline" className="px-5 py-3 text-base" onClick={nextStep}>
              <Sparkles size={18} /> {t("play.defuse")} {Cost}
            </Button>
          ),
        )}
      </Glide>
    );
  }

  if (round.type === "crowdsays") {
    const counts = crowdTally;
    const secret = onAir.on && !game.revealed; // (in a show nobody is told how it stands)
    const total = secret ? 0 : counts.reduce((a, b) => a + b, 0);
    const winners = game.revealed && q.mode !== "poll" ? crowdWinners(counts, q.mode) : [];
    const capKey =
      q.mode === "minority" ? "play.crowdMinority" : q.mode === "poll" ? "play.crowdPoll" : "play.crowdMajority";
    body = (
      <Glide className={centered}>
        <Question>{q.q}</Question>
        {AnswersIn}
        {answering(
          <div
            className={`qn-stagger mt-6 w-full space-y-2.5 ${pres ? "max-w-4xl" : "max-w-2xl"}`}
            style={{ "--after": "0.25s" }}
          >
            {(q.options || []).map((opt, oi) => {
              const won = winners.includes(oi);
              const pct = total ? Math.round((counts[oi] / total) * 100) : 0;
              return (
                <InSight
                  key={oi}
                  now={winners[0] === oi}
                  lead
                  className={`relative overflow-hidden rounded-2xl border bg-white px-4 py-3 text-left transition duration-500 dark:bg-stone-900 ${
                    won
                      ? "qn-win border-rose-400 dark:border-rose-500/50"
                      : `border-stone-200 dark:border-stone-800 ${game.revealed ? "qn-lost scale-[0.97] opacity-60" : ""}`
                  }`}
                >
                  <div
                    className="absolute inset-y-0 left-0 bg-rose-100 transition-[width] duration-1000 ease-glide dark:bg-rose-500/15"
                    style={{ width: `${pct}%` }}
                  />
                  <div className="relative flex items-center gap-3">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-stone-100 text-sm font-bold text-stone-500 dark:bg-stone-700 dark:text-stone-200">
                      {signs[oi]}
                    </span>
                    <span className="qn-read min-w-0 flex-1 font-medium md:text-lg">{opt}</span>
                    {(game.revealed || me) && <Faces of={pickedBy(oi)} players={game.players} />}
                    {won && <Check size={18} className="qn-pop text-rose-600 dark:text-rose-400" />}
                    {onAir.on
                      ? total > 0 && <Percent n={pct} />
                      : (buzzerOn || reviewing) && (
                          <AnimatedNumber
                            value={counts[oi]}
                            pop
                            className="text-sm font-bold tabular-nums text-stone-400"
                          />
                        )}
                  </div>
                </InSight>
              );
            })}
          </div>,
          "max-w-2xl",
        )}
        {game.revealed ? (
          <>
            <p className={`qn-pop mt-4 text-lg font-semibold ${SCENE_PLATE} text-rose-600 dark:text-rose-400`}>
              {t(capKey)}
            </p>
            {Onwards}
          </>
        ) : (
          Reveal
        )}
      </Glide>
    );
  }

  if (BINARY_TYPES.includes(round.type)) {
    // (true/false & higher/lower have fixed 2 options, which need no letters unless somebody types them)
    const signed = round.type === "choice" || onAir.on;
    body = (
      <Glide className={centered}>
        <Question>{q.q}</Question>
        {AnswersIn}
        {answering(
          <div
            className={`qn-stagger mt-6 grid w-full gap-3 sm:grid-cols-2 ${pres ? "max-w-4xl" : "max-w-3xl"}`}
            style={{ "--after": "0.25s" }}
          >
            {options.map((opt, oi) => {
              const isCorrect = game.revealed && oi === q.correct;
              return (
                <InSight
                  key={oi}
                  now={isCorrect}
                  lead
                  className={`flex items-center gap-3 rounded-2xl border px-4 py-3.5 text-left transition duration-500 ${
                    isCorrect
                      ? "qn-win border-emerald-400 bg-emerald-50 dark:border-emerald-500/50 dark:bg-emerald-500/10"
                      : `border-stone-200 bg-white dark:border-stone-700 dark:bg-stone-900 ${game.revealed ? "qn-lost scale-95 opacity-60" : ""}`
                  }`}
                >
                  {signed && (
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold transition-colors duration-500 ${
                        isCorrect
                          ? "bg-emerald-500 text-white"
                          : "bg-stone-100 text-stone-500 dark:bg-stone-700 dark:text-stone-200"
                      }`}
                    >
                      {signs[oi]}
                    </span>
                  )}
                  <span className="qn-read min-w-0 flex-1 font-medium md:text-lg">{opt}</span>
                  {(game.revealed || me) && <Faces of={pickedBy(oi)} players={game.players} />}
                  {onAir.on
                    ? allVotes > 0 && <Percent n={Math.round((votesOf(oi) / allVotes) * 100)} />
                    : (buzzerOn || reviewing) && (
                        <AnimatedNumber
                          value={votesFor(oi)}
                          pop
                          className="text-sm font-bold tabular-nums text-stone-400"
                        />
                      )}
                  {isCorrect && <Check size={18} className="qn-pop text-emerald-600 dark:text-emerald-400" />}
                </InSight>
              );
            })}
          </div>,
          "max-w-3xl",
        )}
        {game.revealed ? (
          <>
            <OutcomeStrip {...how} rows={rows.filter((r) => r.pts)} className="mt-4" />
            {Note}
            {Onwards}
          </>
        ) : (
          Reveal
        )}
      </Glide>
    );
  }

  if (round.type === "number") {
    body = (
      <Glide className={centered}>
        <Question>{q.q}</Question>
        <InSight now={game.revealed} lead className={`mt-7 w-full shrink-0 ${decked ? "short:mt-2" : "short:mt-4"}`}>
          <NumberTiles key={qKey} value={game.revealed ? q.answer : null} unit={q.unit} />
        </InSight>
        {AnswersIn}
        {asksMe && answering()}
        {resolution(q.answer == null ? "—" : null, {
          more: (
            <>
              <GuessTrack {...how} answer={q.answer} className={`mt-3 ${rows.length > 4 ? "short:hidden" : ""}`} />
              <OutcomeStrip {...how} brief={rows.length > 4} after="1.4s" className="mt-5 short:mt-3" />
              {Note}
            </>
          ),
        })}
      </Glide>
    );
  }

  if (round.type === "typeit") {
    body = (
      <Glide className={centered}>
        <Question>{q.q}</Question>
        {q.letters && (
          <InSight now={game.revealed} lead className={`mt-7 w-full shrink-0 ${decked ? "short:mt-2" : ""}`}>
            <LetterTiles key={qKey} letters={q.letters} answer={game.revealed ? q.answer : null} />
          </InSight>
        )}
        {AnswersIn}
        {asksMe && answering()}
        {/* (tiles that spell the answer are enough) */}
        {resolution(q.letters && letterTiles(q.letters, q.answer).solved ? null : q.answer || "—", {
          size: "text-3xl md:text-5xl",
          more: (
            <>
              {q.accept?.length > 0 && (
                <p className={`qn-arrive mt-3 text-sm ${ON_SCENE}`}>
                  {t("builder.alsoAccept")}: {q.accept.join(", ")}
                </p>
              )}
              <Outcome {...how} />
              {Note}
            </>
          ),
        })}
      </Glide>
    );
  }

  if (round.type === "spectrum") {
    body = (
      <Glide className={centered}>
        <Question>{q.q}</Question>
        {AnswersIn}
        {answering(
          <InSight now={game.revealed} lead className="qn-arrive mt-8 w-full" style={{ "--after": "0.25s" }}>
            <SpectrumBar
              left={q.left}
              right={q.right}
              target={game.revealed ? q.target : null}
              band={q.band}
              marks={spectrumGuesses || []}
              revealed={game.revealed}
            />
          </InSight>,
          "max-w-4xl",
        )}
        {game.revealed ? (
          <>
            <p className="qn-pop qn-answer mx-auto mt-6 text-xl font-semibold text-violet-600 dark:text-violet-400 md:text-2xl">
              {t("play.spectrumTargetAt", { n: q.target })}
            </p>
            <Outcome {...how} />
            {Note}
            {Onwards}
          </>
        ) : (
          Reveal
        )}
      </Glide>
    );
  }

  if (round.type === "whoknows") {
    const answers = q.answers || [];
    const winner = wk.winnerId ? game.players.find((p) => p.id === wk.winnerId) : null;
    const entry = (ai) => (ai < answers.length ? `${q.ordered ? `${ai + 1}. ` : ""}${answers[ai]}` : t("play.wkExtra"));
    const claimStep = (by, Icon) => (
      <button
        aria-label={by < 0 ? "-1" : "+1"}
        disabled={by < 0 ? wk.claimed <= 1 : wk.claimed >= wkMost}
        onClick={() => wkBid((claimed) => claimed + by)}
        className={`rounded-xl border border-stone-300 bg-white p-2.5 text-stone-600 transition active:scale-90 disabled:opacity-40 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300 ${FOCUS}`}
      >
        <Icon size={16} />
      </button>
    );
    body = (
      <Glide className={FILLING}>
        <div className="shrink-0">
          <Question>{q.q}</Question>
          <p className={`mt-1 text-sm ${ON_SCENE}`}>{t("play.wkTotal", { n: answers.length })}</p>
        </div>

        {wk.phase === "auction" && (
          <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4">
            <p className={`text-lg font-semibold ${ON_SCENE}`}>{t("play.wkPickWinner")}</p>
            <div className="qn-stagger flex max-w-2xl flex-wrap justify-center gap-2" style={{ "--after": "0.2s" }}>
              {game.players.filter(takesTurns).map((p) => (
                <button
                  key={p.id}
                  onClick={() => wkBidder(p.id)}
                  className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-medium transition duration-300 ease-spring active:scale-90 ${FOCUS} ${
                    wk.winnerId === p.id
                      ? "scale-115 border-violet-400 bg-violet-50 text-violet-700 dark:border-violet-500/50 dark:bg-violet-500/10 dark:text-violet-300"
                      : "border-stone-200 bg-white text-stone-700 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200"
                  }`}
                >
                  <Avatar color={p.color} emoji={p.emoji} name={p.name} size={20} /> {p.name}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <span className={`text-sm font-medium ${PLATE}`}>{t("play.wkClaim")}</span>
              {claimStep(-1, Minus)}
              <NumberField
                aria-label={t("play.wkClaim")}
                value={wk.claimed}
                onFocus={(e) => e.target.select()}
                onChange={(n) => n != null && wkBid(() => n)}
                className="w-20 px-3 py-2 text-center text-lg font-bold"
              />
              {claimStep(1, Plus)}
            </div>
            <Button className="px-6 py-3.5 text-base" disabled={wk.winnerId == null} onClick={wkAward}>
              <Gavel size={18} /> {t("play.wkAward")}
            </Button>
          </div>
        )}

        {(wk.phase === "answering" || wk.phase === "done") && (
          <>
            <div className={`mt-2 flex shrink-0 items-center justify-center gap-2 text-sm ${ON_SCENE}`}>
              {winner && (
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <Avatar color={winner.color} emoji={winner.emoji} name={winner.name} size={22} />
                  {winner.name}
                </span>
              )}
              <span className="text-stone-400">·</span>
              <span className="text-stone-500 dark:text-stone-400">{t("play.wkClaimsN", { n: wk.claimed })}</span>
              {wk.phase === "answering" && (
                <span
                  key={wkLeft <= 5 ? wkLeft : "calm"}
                  className={`${wkLeft <= 5 ? "qn-beat" : ""} ml-1 inline-block rounded-full px-2.5 py-0.5 font-bold tabular-nums ${
                    wkLeft <= 5
                      ? "bg-red-100 text-red-600 dark:bg-red-500/15 dark:text-red-300"
                      : "bg-stone-100 text-stone-600 dark:bg-stone-800 dark:text-stone-300"
                  }`}
                >
                  {wkLeft <= 0 ? t("play.wkTimeUp") : t("play.wkPerAnswerLeft", { n: wkLeft })}
                </span>
              )}
            </div>

            {/* squares for the claimed answers, filling as the host clicks correct ones (a long list
                that is shown in the end needs their room, and has them in green) */}
            {!(wk.phase === "done" && wk.showAll && answers.length > LONG_LIST) && (
              <div className="mt-3 flex shrink-0 flex-wrap justify-center gap-2">
                {Array.from({ length: wk.claimed }).map((_, si) => {
                  const pick = wk.picked[si];
                  return (
                    <div
                      key={si}
                      className={`flex h-9 min-w-[3rem] items-center justify-center rounded-lg border px-2 text-sm font-semibold ${
                        pick != null
                          ? "qn-pop border-emerald-400 bg-emerald-50 text-emerald-700 dark:border-emerald-500/50 dark:bg-emerald-500/10 dark:text-emerald-300"
                          : "border-dashed border-stone-300 bg-white/70 text-stone-500 dark:border-stone-500 dark:bg-stone-900/80 dark:text-stone-400"
                      }`}
                    >
                      {pick != null ? wkText(pick) : si + 1}
                    </div>
                  );
                })}
              </div>
            )}

            {wk.phase === "done" && (
              <p
                className={`mt-3 shrink-0 text-xl font-bold ${SCENE_PLATE} ${
                  wk.result === "deliver"
                    ? "qn-pop text-emerald-600 dark:text-emerald-400"
                    : "qn-shake text-red-600 dark:text-red-400"
                }`}
              >
                {t(wk.result === "deliver" ? "play.wkDelivered" : "play.wkBust", { n: wk.picked.length * wkPer })}
              </p>
            )}

            {/* the answer list — the host taps the ones the player gives (answering),
                or reviews which were hit/missed (done + showcase) */}
            {(wk.phase === "answering" || (wk.phase === "done" && wk.showAll)) && (
              <div className="mt-3 min-h-0 flex-1 overflow-y-auto">
                {wk.phase === "answering" && <p className={`mb-2 text-xs ${ON_SCENE}`}>{t("play.wkClickHint")}</p>}
                <div
                  className={`qn-stagger mx-auto grid gap-1.5 text-left ${
                    answers.length > LONG_LIST
                      ? "max-w-6xl grid-cols-2 md:grid-cols-4 lg:grid-cols-5"
                      : "max-w-2xl sm:grid-cols-2"
                  }`}
                >
                  {/* (while they are named, a second tap takes one back, also one that isn't on the list) */}
                  {[...answers.keys(), ...(over ? [] : wk.picked.filter((ai) => ai >= answers.length))].map((ai) => {
                    const got = wk.picked.includes(ai);
                    return wk.phase === "answering" ? (
                      <button
                        key={ai}
                        aria-pressed={got}
                        onClick={() => wkPick(ai, !got)}
                        className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-sm transition active:scale-[.99] ${FOCUS} ${
                          got
                            ? "border-emerald-400 bg-emerald-50 text-emerald-700 dark:border-emerald-500/50 dark:bg-emerald-500/10 dark:text-emerald-300"
                            : "border-stone-200 bg-white hover:border-violet-300 dark:border-stone-700 dark:bg-stone-800"
                        }`}
                      >
                        <span>{entry(ai)}</span>
                        {got && <Check size={15} className="shrink-0" />}
                      </button>
                    ) : (
                      <div
                        key={ai}
                        className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-sm ${
                          got
                            ? "border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-500/40 dark:bg-emerald-500/10 dark:text-emerald-300"
                            : "border-red-200 bg-red-50 text-red-600 dark:border-red-500/40 dark:bg-red-500/10 dark:text-red-300"
                        }`}
                      >
                        <span>{entry(ai)}</span>
                        {got ? (
                          <Check size={15} className="shrink-0 text-emerald-600 dark:text-emerald-400" />
                        ) : (
                          <X size={15} className="shrink-0 text-red-500 dark:text-red-400" />
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="mt-3 flex shrink-0 flex-wrap justify-center gap-2">
              {wk.phase === "answering" && (
                <>
                  <Button variant="outline" className="px-4 py-2.5" onClick={() => wkPick()}>
                    <Plus size={16} /> {t("play.wkExtra")}
                  </Button>
                  <Button variant="outline" className="px-4 py-2.5" onClick={wkBustNow}>
                    {t("play.wkEndTurn")}
                  </Button>
                </>
              )}
              {wk.phase === "done" && (
                <Button variant="outline" className="px-4 py-2.5" onClick={() => wkShowAll(!wk.showAll)}>
                  {wk.showAll ? t("play.wkHideAll") : t("play.wkShowAll")}
                </Button>
              )}
              {wk.phase === "done" && NextBtn}
            </div>
          </>
        )}
      </Glide>
    );
  }

  if (round.type === "anythingle") {
    const a = game.anythingle || { order: [], turn: 0, guesses: [], solvedBy: null };
    const maxG = q.maxGuesses > 0 ? q.maxGuesses : 0;
    const guessesLeft = maxG ? Math.max(0, maxG - a.guesses.length) : null;
    const outOfGuesses = maxG > 0 && a.guesses.length >= maxG && !a.solvedBy;
    const order = a.order.length ? a.order : anyTurnOrder(game.players);
    const activeId = order[a.turn % (order.length || 1)];
    const active = game.players.find((p) => p.id === activeId) || null;
    const liveGuesses = (a.guesses || []).map((g) => {
      const by = game.players.find((p) => p.id === g.by);
      return { name: g.name, by: by ? { name: by.name, color: by.color, emoji: by.emoji } : null, cells: g.cells };
    });
    const dbList = anyDbReady ? anyDbRef.current?.ANYTHINGLE_DB || [] : [];
    // Searchable entries = the round's pool first (authored decoys + target) then
    // the bundled DB, de-duped by name; CharacterField searches names + aliases.
    const anySeen = new Set();
    const anyEntries = [...(q.pool || []), ...dbList].filter((c) => {
      const k = normText(c?.name);
      if (!k || anySeen.has(k)) return false;
      anySeen.add(k);
      return true;
    });
    const franchises = [...new Set(anyEntries.map((c) => c.franchise))].filter(Boolean).sort();
    body = (
      <Glide className={FILLING}>
        <div className="shrink-0">
          <Question>{q.q}</Question>
          {!game.revealed && active && !a.solvedBy && (
            <p
              key={a.turn}
              className={`qn-pop mt-1 flex items-center gap-2 text-sm font-semibold ${SCENE_PLATE} text-pink-600 dark:text-pink-400`}
            >
              <Avatar color={active.color} emoji={active.emoji} name={active.name} size={20} />
              {t("play.anyTurn", { name: active.name })}
            </p>
          )}
          {!game.revealed && guessesLeft != null && (
            <p
              className={`mt-1 text-xs font-medium ${SCENE_PLATE} ${
                guessesLeft <= 2 ? "text-amber-700 dark:text-amber-300" : "text-stone-600 dark:text-stone-200"
              }`}
            >
              {t("play.anyGuessesLeft", { n: guessesLeft })}
            </p>
          )}
        </div>

        {/* colour-scheme hint (earlier, vaguer hint) */}
        {!game.revealed && !a.solvedBy && (a.guesses?.length || 0) >= ANY_COLORS_AFTER && (
          <AnyColors colors={q.target?.colors} />
        )}

        {/* quote hint (later, stronger hint) */}
        {!game.revealed && !a.solvedBy && (a.guesses?.length || 0) >= ANY_QUOTE_AFTER && <AnyQuote quote={anyQuote} />}

        {/* shared guess board */}
        <div className="qn-scroll mt-3 min-h-0 flex-1 overflow-y-auto">
          {liveGuesses.length ? (
            <>
              <GuessGrid guesses={liveGuesses} />
              <div className="mt-3">
                <TraitLegend />
              </div>
            </>
          ) : (
            <p className={`mt-6 ${ON_SCENE}`}>{t("play.anyNoGuesses")}</p>
          )}
          {game.revealed && q.target?.name && (
            <p className="qn-pop qn-answer mx-auto mt-5 text-2xl font-bold text-pink-600 dark:text-pink-400">
              {a.solvedBy
                ? `${t("play.anySolvedBy", { name: game.players.find((p) => p.id === a.solvedBy)?.name || "" })} `
                : `${t("play.anySecret")}: `}
              {q.target.name}
            </p>
          )}
        </div>

        {/* out of guesses: nobody solved it in the allotted guesses — reveal to end */}
        {outOfGuesses && !game.revealed && (
          <p className={`mt-3 shrink-0 text-sm font-semibold ${SCENE_PLATE} text-amber-700 dark:text-amber-300`}>
            {t("play.anyOutOfGuesses")}
          </p>
        )}

        {/* host controls: guess input, or the inline add-form for an unknown character */}
        {!game.revealed &&
          !outOfGuesses &&
          (anyAdd ? (
            <div className="mx-auto mt-3 w-full max-w-2xl shrink-0 rounded-2xl border border-pink-200 bg-pink-50/60 p-3 text-left dark:border-pink-500/30 dark:bg-pink-500/10">
              <p className="mb-1 text-sm font-semibold">{t("play.anyAddTitle", { name: anyAdd.name })}</p>
              <p className="mb-3 text-xs text-stone-500 dark:text-stone-400">{t("play.anyAddHint")}</p>
              <TraitForm value={anyAdd} onChange={setAnyAdd} franchises={franchises} />
              <div className="mt-3 flex gap-2">
                <Button className="px-4 py-2" disabled={!anyAdd.name.trim()} onClick={() => anyCommit(anyAdd)}>
                  <Check size={16} /> {t("play.anyAddGrade")}
                </Button>
                <Button variant="outline" className="px-4 py-2" onClick={() => setAnyAdd(null)}>
                  {t("common.cancel")}
                </Button>
              </div>
            </div>
          ) : (
            <form
              className="mt-3 flex shrink-0 items-center justify-center gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                anySubmit();
              }}
            >
              <CharacterField
                entries={anyEntries}
                value={anyInput}
                onChange={setAnyInput}
                onSelect={(n) => anySubmit(n)}
                placeholder={t("play.anyGuessPlaceholder")}
                className="w-full max-w-sm"
                showStatus
              />
              <Button type="submit" className="px-5 py-2.5" disabled={!anyInput.trim()}>
                {t("play.anyGuess")}
              </Button>
            </form>
          ))}

        <div className="mt-3 flex shrink-0 flex-wrap justify-center gap-2">
          {!game.revealed && !anyAdd && (
            <>
              {!outOfGuesses && (
                <Button variant="outline" className="px-4 py-2.5" onClick={anyAdvance}>
                  <ArrowRight size={16} /> {t("play.anyAdvance")}
                </Button>
              )}
              <Button variant="outline" className="px-4 py-2.5" onClick={revealCurrent}>
                <Eye size={16} /> {t("play.anyReveal")}
              </Button>
            </>
          )}
          {game.revealed && NextBtn}
        </div>
      </Glide>
    );
  }

  if (round.type === "toplist") {
    const tl = game.toplist || { order: [], turn: 0, found: [] };
    const order = tl.order.length ? tl.order : anyTurnOrder(game.players);
    const activeId = order[tl.turn % (order.length || 1)];
    const active = !game.revealed ? game.players.find((p) => p.id === activeId) || null : null;
    const foundBy = new Map(tl.found.map((f) => [f.i, f.by]));
    const entries = q.entries || [];
    body = (
      <Glide className={FILLING}>
        <div className="shrink-0">
          <Question>{q.q}</Question>
          <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
            {active && (
              <p
                key={tl.turn}
                className="qn-pop inline-flex items-center gap-2 rounded-full bg-yellow-100 py-1 pl-1.5 pr-3 text-sm font-semibold text-yellow-800 dark:bg-yellow-500/20 dark:text-yellow-300"
              >
                <Avatar color={active.color} emoji={active.emoji} name={active.name} size={22} />
                {t("play.anyTurn", { name: active.name })}
              </p>
            )}
            <span
              key={`found-${tl.found.length}`}
              className="qn-beat rounded-full bg-yellow-50 px-3 py-1 text-xs font-medium text-yellow-700 dark:bg-yellow-500/10 dark:text-yellow-300"
            >
              {t("play.topFound", { n: tl.found.length, total: entries.length })}
            </span>
          </div>
          {!game.revealed && <p className={`mt-1 text-xs ${ON_SCENE}`}>{t("play.topTapHint")}</p>}
        </div>

        {/* the board — the HOST sees every entry (same trust model as whoknows);
            tap = the active player named it; found slots show the finder */}
        <div className="qn-scroll mx-auto mt-4 min-h-0 w-full max-w-3xl flex-1 overflow-y-auto">
          <div className="qn-stagger grid gap-2 sm:grid-cols-2">
            {entries.map((e, i) => {
              const isFound = foundBy.has(i);
              const finder = isFound ? game.players.find((p) => p.id === foundBy.get(i)) : null;
              const missed = game.revealed && !isFound;
              const more = [e.value, otherNames(e).join(", ")].filter(Boolean).join(" · ");
              return (
                <button
                  key={i}
                  disabled={isFound || game.revealed}
                  onClick={() => topHit(i)}
                  className={`flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left text-sm transition duration-300 ${FOCUS} ${
                    isFound
                      ? `border-yellow-400 bg-yellow-50 dark:border-yellow-500/50 dark:bg-yellow-500/10 ${tl.found.at(-1).i === i ? "qn-win" : ""}`
                      : missed
                        ? "border-stone-200 bg-white text-stone-500 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300"
                        : "border-stone-200 bg-white hover:border-yellow-400 active:scale-[0.99] dark:border-stone-800 dark:bg-stone-900 dark:hover:border-yellow-500/60"
                  }`}
                >
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-pixel text-[10px] ${
                      isFound
                        ? "bg-yellow-500 text-white farm:text-stone-900 farm:dark:text-stone-950"
                        : "bg-stone-100 text-stone-500 dark:bg-stone-700 dark:text-stone-200"
                    }`}
                  >
                    {i + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{e.name || "—"}</span>
                    {more && (
                      <span title={more} className="block truncate text-xs text-stone-500 dark:text-stone-400">
                        {more}
                      </span>
                    )}
                  </span>
                  {finder && <Avatar color={finder.color} emoji={finder.emoji} name={finder.name} size={22} />}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-4 flex shrink-0 flex-wrap justify-center gap-2">
          {!game.revealed && (
            <>
              <Button variant="outline" className="px-4 py-2.5" onClick={topMiss}>
                <X size={16} /> {t("play.topMiss")}
              </Button>
              <Button variant="outline" className="px-4 py-2.5" onClick={revealCurrent}>
                <Eye size={16} /> {t("play.topRevealRest")}
              </Button>
            </>
          )}
          {game.revealed && NextBtn}
        </div>
      </Glide>
    );
  }

  if (round.type === "map") {
    const hasAnswer = q.lat != null && q.lng != null;
    const markers = game.players
      .map((p) => {
        const g = (game.revealed || !onAir.on || p === me) && given.pins[p.id];
        return g ? { lat: g.lat, lng: g.lng, color: p.color, label: p.name } : null;
      })
      .filter(Boolean);
    const next = game.players.find((p) => p.id === guessFor); // whose pin the next tap sets

    body = (
      <Glide className={FILLING}>
        <div className="shrink-0">
          <Question>{q.q}</Question>

          {/* (in a show everybody has a page of their own) */}
          {!game.revealed && !onAir.on && (
            <div className="mx-auto mt-3 max-w-2xl">
              <div className="mb-2">{AnswersIn}</div>
              <p className={`mb-2 text-sm ${ON_SCENE}`}>
                {next ? t("play.dropPinFor", { name: next.name }) : t("play.everyoneGuessed")}
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                {game.players.map((p) => {
                  const has = answered(p);
                  const sel = guessFor === p.id;
                  return (
                    <button
                      key={p.id}
                      onClick={() => setGuessFor(p.id)}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium transition active:scale-95 ${FOCUS} ${
                        sel
                          ? "border-transparent text-white shadow-sm"
                          : "border-stone-200 bg-white text-stone-700 hover:border-stone-300 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200"
                      }`}
                      style={sel ? { backgroundColor: p.color } : undefined}
                    >
                      <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: sel ? "#fff" : p.color }} />
                      {p.name}
                      {has && (
                        <span className={sel ? "text-white/80" : "text-emerald-600 dark:text-emerald-400"}>✓</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {!game.revealed && mapillaryEmbedUrl(q.street) && (
            <div className="mx-auto mt-4 inline-flex rounded-xl border border-stone-200 p-0.5 dark:border-stone-700">
              {[
                { k: false, label: t("play.mapView") },
                { k: true, label: t("play.streetView") },
              ].map(({ k, label }) => (
                <button
                  key={String(k)}
                  onClick={() => setStreetOn(k)}
                  className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${FOCUS} ${
                    streetOn === k
                      ? "bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-900 farm:bg-[#ad4824] farm:dark:bg-[#ad4824] farm:dark:text-white"
                      : "text-stone-500 hover:text-stone-700 dark:hover:text-stone-300"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="relative mt-3 min-h-0 w-full flex-1">
          {streetOn && !game.revealed && mapillaryEmbedUrl(q.street) ? (
            <MapillaryEmbed street={q.street} className="h-full w-full" />
          ) : (
            <LeafletMap
              key={qKey}
              answer={game.revealed && hasAnswer ? { lat: q.lat, lng: q.lng, label: q.name } : undefined}
              guesses={markers}
              showLines={game.revealed}
              onPick={game.revealed ? undefined : placeGuess}
              tileLayer={q.tileLayer}
              className="h-full w-full"
            />
          )}
          {/* (a host who plays along needs the whole map: it lies on it, and lets every tap through) */}
          {asksMe && !onAir.closing && !given.pins[me.id] && (
            <p className="pointer-events-none absolute inset-x-0 top-2.5 z-1 flex justify-center">
              <span className={`qn-pop text-sm font-medium ${PLATE}`}>{t("show.game.tapMap")}</span>
            </p>
          )}
        </div>

        <div className="shrink-0">
          {game.revealed && <OutcomeStrip {...how} className="mt-3" />}

          {!decked && <div className="mt-4">{game.revealed ? NextBtn : RevealBtn}</div>}
        </div>
      </Glide>
    );
  }

  const Deck = decked && (
    <parts.HostDeck left={Answered} right={ChatIn}>
      {game.revealed ? (
        // (first the answer, then the way on)
        <div key="on" className="qn-arrive" style={{ "--after": "0.4s" }}>
          {NextBtn}
        </div>
      ) : (
        <>
          {BuzzBtn}
          {extras}
          {RevealBtn}
        </>
      )}
    </parts.HostDeck>
  );

  return frame(
    `question-${qKey}${reviewing ? "-review" : ""}`,
    <>
      {body}
      {BatchExtras}
    </>,
    {
      width: onAir.plays && onAir.unseen ? `${stageW} ${COVERED}` : stageW,
      hud: Hud,
      foot: (
        <>
          {Deck}
          {!pres && Shortcuts}
        </>
      ),
      scoring: {
        active: scoreActive,
        value,
        awarded: game.awarded || {},
        allowNegative,
        sign,
        onSignChange: setSign,
      },
    },
  );
}
