/* ====================================================================
   PLAY VIEW (round intro → questions/board → final scores)
   ==================================================================== */

import { useEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  Trophy,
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
  Target,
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
  Tv,
  BarChart3,
} from "lucide-react";
import {
  uid,
  nextNonEmpty,
  haversineKm,
  morphValue,
  morphValueAt,
  hintValue,
  crowdWinners,
  matchTyped,
  spectrumScore,
  clipLadderActive,
  clipEnd,
  hintHasContent,
  buildPresentQ,
  boardDone,
  jeopardyBoard,
  buildLive,
  buildHostAux,
  BINARY_TYPES,
  BATCHABLE_TYPES,
  BATCH_NATIVE_INPUT,
  batchAnswerText,
  pickRecapVariant,
  mapillaryEmbedUrl,
  anyTurnOrder,
  gradeAnythingle,
  anyCellValue,
  matchAnyEntity,
  normText,
  isAnyTarget,
  makeAnyChar,
  ANY_QUOTE_AFTER,
  ANY_COLORS_AFTER,
} from "../lib/model.js";
import {
  TYPES,
  FOCUS,
  ON_SCENE,
  SCENE_PLATE,
  Button,
  IconButton,
  Confetti,
  Avatar,
  accentFor,
  optionsFor,
  colorAt,
  SoundToggle,
} from "./ui.jsx";
import { useI18n } from "../i18n/I18nProvider.jsx";
import { useEdition } from "./EditionProvider.jsx";
import Backdrop from "./Backdrop.jsx";
import AdventDoor from "./xmas/AdventDoor.jsx";
import AdventCalendar from "./xmas/AdventCalendar.jsx";
import Candle from "./xmas/Candle.jsx";
import { SnowGlobe } from "./xmas/extras.jsx";
import MapillaryEmbed from "./MapillaryEmbed.jsx";
import { emitCue } from "../lib/cues.js";
import { playSound } from "../lib/sound.js";
import QRCode from "qrcode";
import ScoreBar from "./ScoreBar.jsx";
import PodiumClimb from "./PodiumClimb.jsx";
import RoundRecap from "./RoundRecap.jsx";
import JeopardyBoard from "./JeopardyBoard.jsx";
import LeafletMap from "./LeafletMap.jsx";
import MediaPlayer from "./MediaPlayer.jsx";
import MorphImage from "./MorphImage.jsx";
import FusionImage from "./FusionImage.jsx";
import HintMedia from "./HintMedia.jsx";
import SpectrumBar from "./SpectrumBar.jsx";
import { TraitForm, GuessGrid, TraitLegend, CharacterField, AnyQuote, AnyColors } from "./anythingleTraits.jsx";

/** Map marker color for a player (their chosen color, else by index). */
const colorFor = (p, i) => p?.color || colorAt(i);

/** Number of questions in a round (jeopardy counts clues across categories). */
const roundCount = (r) =>
  r.type === "jeopardy"
    ? (r.categories || []).reduce((n, c) => n + (c.questions?.length || 0), 0)
    : r.questions?.length || 0;

const fmtClock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
const fmtKm = (km) => (km < 10 ? `${km.toFixed(1)} km` : `${Math.round(km).toLocaleString()} km`);
// Blank lines in the hints textarea aren't real hint steps; ignore them so the
// value math and the displayed ladder match the builder's hint count.
const realHints = (hints) => (hints || []).filter(hintHasContent);
const ptsOr = (n, d) => (Number.isFinite(n) ? n : d);
const MORPH_DEMORPH_MS = 24000; // full continuous demorph runs over ~24s (slow); buzzing pauses it
const MORPH_TICK_MS = 200;

/** Host-facing game screen; drives a game object via setGame (persisted by the app shell). */
export default function PlayView({ game, setGame, onExit, room }) {
  const { t } = useI18n();
  const { edition, xmas } = useEdition();
  const quiz = game.quiz;
  const round = quiz.rounds[game.ri];
  const upd = (patch) => setGame({ ...game, ...patch });
  const buzzerOn = !!room?.enabled;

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
  // Pub-quiz round: collect every answer first (no reveals), then a review pass
  // re-iterates the questions revealing + scoring from the locked-in batch.
  const batched = !isJeop && round?.reveal === "end" && BATCHABLE_TYPES.includes(round?.type);
  const reviewing = batched && !!game.reviewing;
  const timerSecs = round?.timer || 0;
  const qKey = isJeop ? `${game.ri}-${game.tile?.ci}-${game.tile?.qi}` : `${game.ri}-${game.qi}`;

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

  /* media transport for clips/video: the stage (this screen or the TV) plays/
     pauses/restarts from this. `soundOnTv` moves the stage (audio) to the TV. */
  const [transport, setTransport] = useState({ n: 0, action: "idle" });
  const [soundOnTv, setSoundOnTv] = useState(false);
  const [volume, setVolume] = useState(100); // clip/audio playback volume (0-100), applied to the stage player
  const sendTransport = (action) => setTransport((tr) => ({ n: tr.n + 1, action }));
  // Extending the clip ladder replays from the start at the new (longer) length.
  const extendClip = (steps) => {
    setMorphStep((s) => Math.min(steps, s + 1));
    sendTransport("restart");
  };

  /* "Who Knows More" live play state (UI-only): auction → answering → done */
  const WK_INIT = { phase: "auction", winnerId: null, claimed: 1, picked: [], result: "", showAll: false };
  const [wk, setWk] = useState(WK_INIT);
  // Synchronous mirror of `wk`: the host-remote command drain applies a coalesced
  // burst of taps in one tick, before React re-renders, so each wk handler reads/writes
  // wkRef (not the stale render closure) — otherwise a delivered claim could be flipped
  // into a bust that erases the winner's points.
  const wkRef = useRef(wk);
  wkRef.current = wk;
  const [wkLeft, setWkLeft] = useState(0); // per-answer countdown (seconds)
  const wkSecs = round?.timer || 20; // seconds per answer for this round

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
  const [streamTv, setStreamTv] = useState(false); // "Stream to TV" modal
  const [showStandings, setShowStandings] = useState(false); // live podium overlay (host + TV)
  const [recap, setRecap] = useState(false); // between-rounds points-progression overlay
  const [recapVariant, setRecapVariant] = useState(null); // which 8-bit minigame skin
  const [tvQr, setTvQr] = useState("");
  const [hostQr, setHostQr] = useState("");

  /* countdown timer (UI-only; not persisted) */
  const [timeLeft, setTimeLeft] = useState(timerSecs);
  const [paused, setPaused] = useState(false);

  /* current question value (points at stake) */
  // Reset the morph clock SYNCHRONOUSLY when the question changes (render-time
  // pattern), so the first paint of a new morph question never briefly shows the
  // PREVIOUS question's progress — which flashed the fully-clear image for a
  // moment before the post-paint reset effect ran.
  const morphQKeyRef = useRef(qKey);
  if (morphQKeyRef.current !== qKey) {
    morphQKeyRef.current = qKey;
    if (morphP !== 0) setMorphP(0);
    if (morphStep !== 0) setMorphStep(0);
    if (morphRunning) setMorphRunning(false);
  }

  const value = (() => {
    if (!round) return 0;
    if (round.type === "jeopardy") {
      if (!game.tile) return 0;
      const q = round.categories[game.tile.ci]?.questions[game.tile.qi];
      return ptsOr(q?.points, 100);
    }
    const q = round.questions[game.qi];
    if (!q) return 0;
    // Pub-quiz rounds award flat base points at review — the buzz-race ladders
    // (hints/morph/clip decay) don't apply when everyone answers in parallel.
    if (batched) return ptsOr(q.points, 10);
    if (round.type === "hints") return hintValue(q.points, q.minPoints, game.hintsShown, realHints(q.hints).length);
    if (round.type === "connect") return hintValue(q.points, q.minPoints, game.hintsShown, realHints(q.clues).length);
    if (round.type === "morph") return morphValueAt(q.points, morphP, q.minPoints);
    if (round.type === "fusion") return morphValue(q.points, q.steps, morphStep, q.minPoints);
    if ((round.type === "video" || round.type === "clip") && clipLadderActive(q))
      return morphValue(q.points, q.steps, morphStep, q.minPoints);
    if (round.type === "anythingle") return ptsOr(q.points, 30);
    return ptsOr(q.points, 10);
  })();

  useEffect(() => {
    setSign(1);
    setTimeLeft(timerSecs);
    setPaused(false);
    setMorphStep(0);
    setMorphP(0);
    setMorphRunning(false);
    setTransport({ n: 0, action: "idle" });
    setWk(WK_INIT);
    setWkLeft(0);
    setStreetOn(false);
    setRecap(false);
    setGuessFor(game.players[0]?.id ?? null);
    // Anythingle: clear the host input + per-round cache, and seed a fresh turn
    // order (by current standings) + empty board for this question.
    setAnyInput("");
    setAnyAdd(null);
    anyCacheRef.current = {};
    // Seed a fresh board only for a genuinely NEW question — keyed by qKey so a
    // reload/remount of the SAME question keeps the persisted board (guesses,
    // turn, solve) instead of wiping it. `qKey` rides game.anythingle/game.toplist
    // (and survives normalizeGame), so the restored board matches on remount.
    // ONE combined patch — two upd() calls in the same tick would clobber.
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
  }, [qKey, timerSecs]); // eslint-disable-line react-hooks/exhaustive-deps

  // A buzz auto-pauses the clip on whichever screen is the stage (host or TV).
  useEffect(() => {
    if (room?.buzz) sendTransport("pause");
  }, [room?.buzz?.deviceId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Morph round: while the demorph is running, slowly reveal the image on a timer.
  // It pauses whenever a player has buzzed (freezing the points), and stops once
  // revealed or fully clear; clearing the buzzer resumes it.
  useEffect(() => {
    if (round?.type !== "morph" || !morphRunning || game.revealed || room?.buzz || morphP >= 1) return;
    const id = setInterval(() => setMorphP((p) => Math.min(1, p + MORPH_TICK_MS / MORPH_DEMORPH_MS)), MORPH_TICK_MS);
    return () => clearInterval(id);
  }, [round?.type, morphRunning, game.revealed, room?.buzz, morphP >= 1]); // eslint-disable-line react-hooks/exhaustive-deps

  // Buzzer/pin orchestration: tell phones what to show for the current question.
  useEffect(() => {
    if (!buzzerOn) return;
    if (game.stage !== "question" || game.revealed || reviewing) {
      // Idle also covers the pub-quiz review pass: answers are locked, phones rest.
      room.idle();
    } else if (round?.type === "map") {
      room.collectPins(qKey, { mapTile: round.questions[game.qi]?.phoneTileLayer });
    } else if (round?.type === "crowdsays") {
      // Opinion vote reuses the choice phone phase (tap one of N); no correct key.
      room.collectAnswers(qKey, { phase: "choice", options: round.questions[game.qi]?.options || [] });
    } else if (BINARY_TYPES.includes(round?.type)) {
      // Binary rounds (true/false, higher/lower) reuse the choice phase with fixed labels.
      room.collectAnswers(qKey, { phase: "choice", options: optionsFor(round.type, round.questions[game.qi], t) });
    } else if (round?.type === "number") {
      room.collectAnswers(qKey, { phase: "number" });
    } else if (round?.type === "typeit") {
      room.collectAnswers(qKey, { phase: "text" });
    } else if (round?.type === "spectrum") {
      // Slider phase — the poles ride in `options` so the phone can label the ends.
      const sq = round.questions[game.qi];
      room.collectAnswers(qKey, { phase: "slider", options: [sq?.left || "", sq?.right || ""] });
    } else if (round?.type === "whoknows" || round?.type === "anythingle" || round?.type === "toplist") {
      room.idle(); // host-driven rounds — phones aren't used for input
    } else if (batched) {
      // Pub-quiz collect pass for the buzz-style types (classic/hints/connect/
      // video/clip/image/morph/fusion): no buzzer race — phones type an answer,
      // auto-graded against batchAnswerText at the review.
      room.collectAnswers(qKey, { phase: "text" });
    } else {
      room.arm(qKey);
    }
  }, [buzzerOn, game.stage, game.revealed, reviewing, qKey, round?.type]); // eslint-disable-line react-hooks/exhaustive-deps

  // Tell the room which devices belong to a scoring entity, so it ignores buzz/pin/
  // answer from any phone that joined AFTER Start (or a member on a swapped/wiped
  // phone with a fresh deviceId) — which would otherwise hijack the buzzer or spam
  // answers it can never be scored for. deviceIds are frozen at Start, so this is
  // effectively one-shot; cleared when the buzzer is off / this view unmounts.
  const deviceSig = game.players.map((p) => (p.deviceIds || []).join(".")).join("|");
  useEffect(() => {
    if (!buzzerOn) return;
    room.setKnownDevices(game.players.flatMap((p) => p.deviceIds || []));
    return () => room.setKnownDevices(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [buzzerOn, deviceSig]);

  // Stream the heavy, per-question presenter payload (media + text) to any TV,
  // plus the host-only aux (whoknows answer list) for the host remote.
  useEffect(() => {
    if (!buzzerOn) return;
    room.pushPresent(buildPresentQ(game));
    room.pushHost(buildHostAux(game));
  }, [buzzerOn, game.stage, qKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // Build the "Who Knows More" live state (winner / squares / picked answers / timer) for the TV.
  const wkQ = round?.type === "whoknows" ? round.questions?.[game.qi] : null;
  const wkWinner = wk.winnerId ? game.players.find((p) => p.id === wk.winnerId) : null;
  const wkLive = wkQ
    ? {
        phase: wk.phase,
        winnerId: wk.winnerId || null,
        winner: wkWinner ? { name: wkWinner.name, color: wkWinner.color || null, emoji: wkWinner.emoji || null } : null,
        claimed: wk.claimed,
        picked: wk.picked.map((i) => ({ i, text: (wkQ.answers || [])[i] || "" })),
        result: wk.result,
        showAll: wk.showAll,
        answers: wk.showAll ? wkQ.answers || [] : [],
        ordered: !!wkQ.ordered,
        total: (wkQ.answers || []).length,
        secsLeft: wk.phase === "answering" ? wkLeft : 0,
      }
    : null;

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
    const tgt = round.questions[game.qi]?.target;
    if (tgt?.quote && (tgt.quote.en || tgt.quote.de)) return tgt.quote;
    const hit = tgt?.name ? anyDbRef.current?.findAnyChar?.(tgt.name) : null;
    return hit?.quote || null;
  })();
  // Crowd Says: stream the live vote tally (counts per option) so the TV shows the
  // bars fill in real time. No correct answer rides this — the winner is derived at
  // reveal. During a pub-quiz review the tally comes from the locked batch instead.
  const crowdAns =
    round?.type === "crowdsays"
      ? reviewing
        ? game.batch?.[game.qi]?.answers || {}
        : buzzerOn
          ? mapByEntity(room.answers)
          : null
      : null;
  const crowdTally = crowdAns
    ? (round.questions[game.qi]?.options || []).map((_, oi) => Object.values(crowdAns).filter((v) => v === oi).length)
    : null;
  const crowdSig = crowdTally ? crowdTally.join(",") : "";
  // Spectrum: on reveal, hand the TV each entity's 0–100 mark so it can scatter the
  // guesses along the bar. Only computed once revealed (a one-shot, not per-move);
  // in a pub-quiz review the marks come from the locked batch.
  const spectrumAns =
    round?.type === "spectrum" && game.revealed
      ? reviewing
        ? game.batch?.[game.qi]?.answers || {}
        : buzzerOn
          ? mapByEntity(room.answers)
          : null
      : null;
  const spectrumGuesses = spectrumAns
    ? game.players
        .map((p, i) => ({ value: +spectrumAns[p.id], color: colorFor(p, i), label: p.name }))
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
        tally: crowdTally,
        spectrumGuesses,
        review: reviewing,
      }),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [buzzerOn, game.stage, game.revealed, game.hintsShown, morphStep, morphStreamP, morphRunning, showStandings, recap, recapVariant, value, qKey, scoreSig, anySig, topSig, anyDbReady, transport.n, soundOnTv, volume, wk, wkLeft, crowdSig, reviewing]); // prettier-ignore

  // Mirror the standings onto phones so each player sees their own live score +
  // rank. deviceIds let a phone find its entity; pushed whenever scores change.
  useEffect(() => {
    if (!buzzerOn) return;
    room.pushScores(
      game.players.map((p, i) => ({
        id: p.id,
        name: p.name,
        score: p.score,
        color: colorFor(p, i),
        emoji: p.emoji || null,
        deviceIds: p.deviceIds || [],
      })),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [buzzerOn, scoreSig]);

  // Flag end-of-game on the phone state topic so phones can write their own stat
  // row (they have no `game` object); cleared whenever we're not on the end screen.
  useEffect(() => {
    if (!buzzerOn) return;
    room.setEnded(game.stage === "end" ? { gameId: game.id, quizTitle: game.quiz?.title, mode: game.mode } : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [buzzerOn, game.stage, game.id]);

  // Build the TV (present) + host-remote (host) URLs and their QRs when the modal opens.
  const roomBase =
    room?.code && typeof window !== "undefined" ? `${window.location.origin}${window.location.pathname}` : "";
  const presentUrl = roomBase ? `${roomBase}#/present/${room.code}` : "";
  const hostUrl = roomBase ? `${roomBase}#/host/${room.code}` : "";
  useEffect(() => {
    if (!streamTv) return;
    let alive = true;
    if (presentUrl)
      QRCode.toDataURL(presentUrl, { margin: 1, width: 320 })
        .then((u) => alive && setTvQr(u))
        .catch(() => alive && setTvQr(""));
    if (hostUrl)
      QRCode.toDataURL(hostUrl, { margin: 1, width: 320 })
        .then((u) => alive && setHostQr(u))
        .catch(() => alive && setHostQr(""));
    return () => {
      alive = false;
    };
  }, [streamTv, presentUrl, hostUrl]);

  // Let the scenery know that the game moved on (a gust of wind at Christmas).
  useEffect(() => {
    if (game.stage === "question" || game.stage === "board") emitCue("advance");
  }, [game.stage, qKey, reviewing]);

  // Beep whenever someone buzzes in first (init from current so a remount with an
  // already-locked buzz doesn't replay the sound).
  const lastBuzzId = useRef(room?.buzz?.deviceId || null);
  useEffect(() => {
    const id = room?.buzz?.deviceId || null;
    if (id && id !== lastBuzzId.current) playSound("buzz");
    lastBuzzId.current = id;
  }, [room?.buzz]);

  useEffect(() => {
    if (game.stage !== "question" || game.revealed || paused || timerSecs <= 0 || timeLeft <= 0) return;
    const id = setTimeout(() => setTimeLeft((t) => Math.max(0, t - 1)), 1000);
    return () => clearTimeout(id);
  }, [timeLeft, paused, game.revealed, game.stage, timerSecs, qKey]);

  // Sound the alarm once per question when its timer genuinely reaches 0
  // (a ref keyed by qKey avoids re-firing on a stale 0 carried into the next question).
  const timeupRef = useRef(null);
  useEffect(() => {
    if (timerSecs > 0 && timeLeft === 0 && game.stage === "question" && !game.revealed && timeupRef.current !== qKey) {
      timeupRef.current = qKey;
      playSound("timeup");
    }
  }, [timeLeft, timerSecs, game.stage, game.revealed, qKey]);

  // Fanfare when the final scores appear.
  useEffect(() => {
    if (game.stage === "end") playSound("win");
  }, [game.stage]);

  // Keep presentation state in sync when the user leaves fullscreen via Esc.
  useEffect(() => {
    const onFs = () => {
      if (!document.fullscreenElement) setPres(false);
    };
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  const toggleAward = (pid) => {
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
        const delta = sign * value;
        a[pid] = delta;
        players = prev.players.map((p) => (p.id === pid ? { ...p, score: p.score + delta } : p));
        sound = delta < 0 ? "wrong" : "correct";
      }
      return { ...prev, players, awarded: a };
    });
    if (sound) playSound(sound);
  };

  const reveal = () => {
    playSound("reveal");
    upd({ revealed: true });
  };

  // Entity-keyed answers for the CURRENT question: live from the room, or — during
  // a pub-quiz review pass — the batch locked in when the question was collected.
  const collectedAnswers = () =>
    reviewing ? game.batch?.[game.qi]?.answers || {} : mapByEntity(buzzerOn ? room.answers : {});
  // Same for map pins (host-placed guesses + phone pins, or the locked batch —
  // where a host-placed pin still overrides, so a paper answer can be added late).
  const collectedPins = () =>
    reviewing
      ? { ...(game.batch?.[game.qi]?.pins || {}), ...(game.guesses || {}) }
      : { ...(game.guesses || {}), ...(buzzerOn ? mapByEntity(room.pins) : {}) };

  // Multiple-choice reveal: auto-award everyone who picked the correct option.
  const revealChoice = (q) => {
    const ans = collectedAnswers();
    const awarded = {};
    const players = game.players.map((p) => {
      if (ans[p.id] === q.correct) {
        awarded[p.id] = q.points;
        return { ...p, score: p.score + q.points };
      }
      return p;
    });
    playSound(Object.keys(awarded).length ? "correct" : "reveal");
    upd({ revealed: true, players, awarded });
  };

  // Crowd Says reveal: tally the votes and award the crowd-matching entities
  // (majority/minority; poll scores nobody).
  const revealCrowd = (q) => {
    const ans = collectedAnswers();
    const counts = (q.options || []).map((_, oi) => Object.values(ans).filter((v) => v === oi).length);
    const winners = q.mode === "poll" ? [] : crowdWinners(counts, q.mode);
    const awarded = {};
    const players = game.players.map((p) => {
      if (winners.includes(ans[p.id])) {
        awarded[p.id] = q.points;
        return { ...p, score: p.score + q.points };
      }
      return p;
    });
    playSound(Object.keys(awarded).length ? "correct" : "reveal");
    upd({ revealed: true, players, awarded });
  };

  // Closest-number reveal: auto-award the nearest guess to the answer.
  const revealNumber = (q) => {
    let awarded = {};
    let players = game.players;
    if (q.answer != null) {
      const ans = collectedAnswers();
      const ranked = game.players
        .map((p) => ({ p, g: +ans[p.id] }))
        .filter((x) => Number.isFinite(x.g))
        .sort((a, b) => Math.abs(a.g - q.answer) - Math.abs(b.g - q.answer));
      if (ranked.length) {
        const winnerId = ranked[0].p.id;
        awarded = { [winnerId]: q.points };
        players = game.players.map((p) => (p.id === winnerId ? { ...p, score: p.score + q.points } : p));
      }
    }
    playSound(Object.keys(awarded).length ? "correct" : "reveal");
    upd({ revealed: true, players, awarded });
  };

  // Type-It reveal: auto-award EVERY entity whose typed answer matches (normalized).
  const revealTypeit = (q) => {
    const ans = collectedAnswers();
    const awarded = {};
    const players = game.players.map((p) => {
      if (matchTyped(ans[p.id], q.answer, q.accept)) {
        awarded[p.id] = q.points;
        return { ...p, score: p.score + q.points };
      }
      return p;
    });
    playSound(Object.keys(awarded).length ? "correct" : "reveal");
    upd({ revealed: true, players, awarded });
  };

  // Spectrum reveal: graduated banded scoring — every entity close enough to the
  // hidden target earns tiered points (spectrumScore); no single winner.
  const revealSpectrum = (q) => {
    const ans = collectedAnswers();
    const awarded = {};
    const players = game.players.map((p) => {
      const pts = spectrumScore(ans[p.id], q.target, q.points, q.band);
      if (Number.isFinite(+ans[p.id]) && pts > 0) {
        awarded[p.id] = pts;
        return { ...p, score: p.score + pts };
      }
      return p;
    });
    playSound(Object.keys(awarded).length ? "correct" : "reveal");
    upd({ revealed: true, players, awarded });
  };

  // Map reveal: auto-award the closest guess (host-placed or phone pin) the points.
  const revealMap = (q) => {
    let awarded = {};
    let players = game.players;
    // Lock in every pin (host-placed + phone-submitted) so the closest wins and
    // the persisted guesses can be mirrored to the TV on reveal.
    const combined = collectedPins();
    if (q.lat != null && q.lng != null) {
      const ranked = game.players
        .map((p) => ({ p, g: combined[p.id] }))
        .filter((x) => x.g)
        .sort((a, b) => haversineKm(a.g.lat, a.g.lng, q.lat, q.lng) - haversineKm(b.g.lat, b.g.lng, q.lat, q.lng));
      if (ranked.length) {
        const winnerId = ranked[0].p.id;
        const pts = ptsOr(q.points, 10);
        awarded = { [winnerId]: pts };
        players = game.players.map((p) => (p.id === winnerId ? { ...p, score: p.score + pts } : p));
      }
    }
    playSound(Object.keys(awarded).length ? "correct" : "reveal");
    upd({ revealed: true, players, awarded, guesses: combined });
  };

  // Pub-quiz review reveal for the buzz-style types (classic/hints/connect/video/
  // clip/image/morph/fusion): grade the typed free-text submissions against the
  // question's answer, awarding flat points; the host adjusts via the ScoreBar.
  const revealBatchText = (q) => {
    const ans = collectedAnswers();
    const target = batchAnswerText(round.type, q);
    const pts = ptsOr(q.points, 10);
    const awarded = {};
    const players = game.players.map((p) => {
      if (target && matchTyped(ans[p.id], target)) {
        awarded[p.id] = pts;
        return { ...p, score: p.score + pts };
      }
      return p;
    });
    playSound(Object.keys(awarded).length ? "correct" : "reveal");
    upd({ revealed: true, players, awarded });
  };

  // The one reveal dispatcher (host button, keyboard, host remote). During a
  // pub-quiz COLLECT pass revealing is blocked — answers lock first, the review
  // pass reveals. In review, buzz-style types grade the typed batch instead.
  const revealCurrent = (q) => {
    if (!q || game.revealed || game.stage !== "question") return;
    if (batched && !reviewing) return; // pub-quiz collect: no reveals until the review
    if (BINARY_TYPES.includes(round.type)) revealChoice(q);
    else if (round.type === "crowdsays") revealCrowd(q);
    else if (round.type === "number") revealNumber(q);
    else if (round.type === "typeit") revealTypeit(q);
    else if (round.type === "spectrum") revealSpectrum(q);
    else if (round.type === "map") revealMap(q);
    else if (round.type === "anythingle") revealAnythingle();
    else if (reviewing) revealBatchText(q);
    else reveal();
  };

  const adjustScore = (pid, delta) =>
    setGame((prev) => ({
      ...prev,
      players: prev.players.map((p) => (p.id === pid ? { ...p, score: p.score + delta } : p)),
    }));

  /* ---- Anythingle handlers (host-driven, turn-based) ---- */
  // Resolve a typed guess to a character: per-round cache → round pool/target → bundled DB.
  const anyResolve = (name) => {
    const q = round.questions[game.qi];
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
    const q = round.questions[game.qi];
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
    playSound(solved ? "reveal" : "correct");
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
    const q0 = round.questions[game.qi];
    const maxG = q0?.maxGuesses > 0 ? q0.maxGuesses : 0;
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
  // Give up / out of guesses: reveal the secret with no auto-award (host can adjust).
  const revealAnythingle = () => {
    playSound("reveal");
    upd({ revealed: true });
  };

  /* ---- Top-List handlers (host-driven Tenable board) ---- */
  // The active player named entry `i`: flip its slot, award them the per-hit
  // points, and KEEP their turn (the streak). Functional setGame so a coalesced
  // burst of host-remote taps composes instead of clobbering; when the last slot
  // falls the board auto-reveals (nothing is left hidden).
  const topHit = (i) => {
    const q = round?.questions?.[game.qi];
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
  // Award the category to the auction winner and start their per-answer clock.
  const wkAward = () => {
    const cur = wkRef.current;
    if (cur.winnerId == null || cur.claimed < 1 || cur.phase !== "auction") return;
    const next = { ...cur, phase: "answering", picked: [], result: "" };
    wkRef.current = next;
    setWk(next);
    setWkLeft(wkSecs);
  };
  // Host clicks a correct answer the player gave: fill a square, reset the clock,
  // and deliver once they've reached their claim.
  const wkPick = (ai) => {
    const cur = wkRef.current;
    if (cur.phase !== "answering" || cur.picked.includes(ai)) return;
    const picked = [...cur.picked, ai];
    setWkLeft(wkSecs);
    if (picked.length >= cur.claimed) {
      playSound("correct");
      const per = ptsOr(wkQ?.points, 1); // points per correct answer
      // Auto-reveal the full list at the end (got vs missed), no extra tap needed.
      wkRef.current = { ...cur, picked, phase: "done", result: "deliver", showAll: true };
      setWk(wkRef.current);
      upd({
        players: game.players.map((p) => (p.id === cur.winnerId ? { ...p, score: p.score + cur.claimed * per } : p)),
      });
    } else {
      wkRef.current = { ...cur, picked };
      setWk(wkRef.current);
    }
  };
  // Bust: the winner gets nothing; every other player banks the points gained so far.
  const wkBustNow = () => {
    const cur = wkRef.current;
    if (cur.phase !== "answering") return;
    playSound("wrong");
    const gained = cur.picked.length * ptsOr(wkQ?.points, 1);
    wkRef.current = { ...cur, phase: "done", result: "bust", showAll: true };
    setWk(wkRef.current);
    if (gained > 0)
      upd({ players: game.players.map((p) => (p.id !== cur.winnerId ? { ...p, score: p.score + gained } : p)) });
    setWkLeft(0);
  };

  // Per-answer countdown: tick down while answering, then HOLD at zero ("time's
  // up"). We deliberately do NOT auto-bust — the host stays in control and can
  // still award one more answer (which regrants the clock) or end the turn.
  useEffect(() => {
    if (wk.phase !== "answering" || wkLeft <= 0) return;
    const id = setTimeout(() => setWkLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearTimeout(id);
  }, [wk.phase, wkLeft]);

  const jumpToRound = (ri) => {
    if (!Number.isInteger(ri) || ri < 0 || ri >= quiz.rounds.length) return; // guard untrusted ctrl/jump input
    setMorphStep(0);
    setMorphP(0);
    setMorphRunning(false);
    upd({
      ri,
      stage: "intro",
      qi: 0,
      revealed: false,
      hintsShown: 1,
      awarded: {},
      tile: null,
      guesses: {},
      batch: {},
      reviewing: false,
    });
    setNav(false);
  };

  // Toggle projector layout + browser fullscreen (called from the click for the gesture).
  const togglePres = () => {
    const next = !pres;
    setPres(next);
    try {
      if (next) document.documentElement.requestFullscreen?.();
      else if (document.fullscreenElement) document.exitFullscreen?.();
    } catch {
      /* fullscreen may be blocked — the layout still enlarges */
    }
  };

  const placeGuess = (lat, lng) => {
    if (!guessFor) return;
    const guesses = { ...(game.guesses || {}), [guessFor]: { lat, lng } };
    // Skip players who already have a pin from either the host or their phone.
    const placed = { ...(buzzerOn ? room.pins : {}), ...guesses };
    const idx = game.players.findIndex((p) => p.id === guessFor);
    const next =
      game.players.slice(idx + 1).find((p) => !placed[p.id]) || game.players.find((p) => !placed[p.id]) || null;
    upd({ guesses });
    setGuessFor(next ? next.id : null); // null once everyone has guessed
  };

  const beginRound = () => {
    setMorphStep(0); // reset now so a morph question never flashes the previous (clear) step
    setMorphP(0);
    setMorphRunning(false);
    upd({
      stage: round.type === "jeopardy" ? "board" : "question",
      qi: 0,
      revealed: false,
      hintsShown: 1,
      awarded: {},
      tile: null,
      guesses: {},
      // snapshot totals at round start so the recap can animate the round's gains
      roundStartScores: Object.fromEntries(game.players.map((p) => [p.id, p.score])),
    });
  };

  const goNextRound = () => {
    const j = nextNonEmpty(quiz, game.ri + 1);
    if (j === -1) upd({ stage: "end" });
    else
      upd({
        ri: j,
        stage: "intro",
        qi: 0,
        revealed: false,
        hintsShown: 1,
        awarded: {},
        tile: null,
        guesses: {},
        batch: {},
        reviewing: false,
      });
  };

  // Show the between-rounds recap (with a little flourish); host confirms to advance.
  // Pick a random arcade skin and mirror it to the TV via the live payload.
  const endRound = () => {
    playSound("fanfare");
    setRecapVariant((previous) => pickRecapVariant(edition, previous));
    setRecap(true);
  };
  const continueAfterRecap = () => {
    setRecap(false);
    goNextRound();
  };

  const nextQuestion = () => {
    if (game.qi + 1 < round.questions.length) {
      setMorphStep(0);
      setMorphP(0);
      setMorphRunning(false);
      upd({ qi: game.qi + 1, revealed: false, hintsShown: 1, awarded: {}, guesses: {} });
    } else endRound();
  };

  // Pub-quiz collect pass: freeze the current question's phone answers/pins into
  // the batch (nothing is revealed), then move on — into the review pass after
  // the last question.
  const lockAndNext = () => {
    const entry = {
      answers: mapByEntity(buzzerOn ? room.answers : {}),
      pins: { ...(game.guesses || {}), ...(buzzerOn ? mapByEntity(room.pins) : {}) },
    };
    const batch = { ...(game.batch || {}), [game.qi]: entry };
    playSound("select");
    setMorphStep(0);
    setMorphP(0);
    setMorphRunning(false);
    if (game.qi + 1 < round.questions.length) {
      upd({ batch, qi: game.qi + 1, revealed: false, hintsShown: 1, awarded: {}, guesses: {} });
    } else {
      // All questions collected → replay them as the review pass (reveal + score).
      upd({ batch, reviewing: true, qi: 0, revealed: false, hintsShown: 1, awarded: {}, guesses: {} });
    }
  };

  // Pub-quiz review pass: step through the same questions revealing each; after
  // the last one the round ends into the usual recap. `guesses` resets so a
  // host-placed review pin can't leak into the next question's map.
  const nextReview = () => {
    if (game.qi + 1 < round.questions.length) {
      upd({ qi: game.qi + 1, revealed: false, hintsShown: 1, awarded: {}, guesses: {} });
    } else endRound();
  };

  const openTile = (ci, qi) => upd({ tile: { ci, qi }, stage: "question", revealed: false, awarded: {} });
  const backToBoard = () => {
    const key = `${game.ri}-${game.tile?.ci}-${game.tile?.qi}`;
    upd({ used: { ...game.used, [key]: true }, tile: null, stage: "board", revealed: false, awarded: {} });
  };

  const advance = isJeop ? backToBoard : batched ? (reviewing ? nextReview : lockAndNext) : nextQuestion;
  const scoreActive = game.stage === "question" && game.revealed;

  /* Apply a command sent from a host-remote phone (#/host/<code>). Re-derive the
     current question here (the render-scope `q` only exists in the question path).
     Seed from the buffered command so a host re-mount (navigate away & back)
     doesn't replay the last command — the room outlives this component. */
  const lastCmdRef = useRef(room?.commands?.length ? room.commands[room.commands.length - 1].id : 0);
  useEffect(() => {
    const cmds = room?.commands;
    if (!cmds || !cmds.length) return;
    const pending = cmds.filter((c) => c.id > lastCmdRef.current);
    if (!pending.length) return;
    lastCmdRef.current = cmds[cmds.length - 1].id;
    // Drain the FIFO in order, so a coalesced burst of remote taps (two ctrl
    // messages in one tick) all apply instead of only the last surviving.
    for (const cmd of pending) {
      const a = cmd.args || {};
      // While the recap is up, "advance" continues past it; ignore other actions.
      if (recap) {
        if (cmd.action === "advance") continueAfterRecap();
        continue;
      }
      const cq = isJeop ? round?.categories?.[game.tile?.ci]?.questions?.[game.tile?.qi] : round?.questions?.[game.qi];
      switch (cmd.action) {
        case "reveal":
          if (game.stage === "question" && !game.revealed && cq) {
            if (batched && !reviewing)
              advance(); // pub-quiz collect: "reveal" locks & moves on instead
            else revealCurrent(cq);
          }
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
          if (game.stage === "question" && !game.revealed && cq) {
            if (round.type === "hints" && game.hintsShown < realHints(cq.hints).length)
              upd({ hintsShown: game.hintsShown + 1 });
            else if (round.type === "connect" && game.hintsShown < realHints(cq.clues).length)
              upd({ hintsShown: game.hintsShown + 1 });
            else if (round.type === "morph")
              setMorphRunning((r) => !r); // toggle the auto-demorph (start/pause) — parity with the laptop button
            else if (round.type === "fusion") setMorphStep((s) => Math.min(cq.steps, s + 1));
            else if ((round.type === "video" || round.type === "clip") && clipLadderActive(cq)) extendClip(cq.steps);
          }
          break;
        case "media":
          if (["play", "pause", "restart"].includes(a.action)) sendTransport(a.action);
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
        case "startRound":
          if (game.stage === "intro") beginRound();
          break;
        case "jump":
          if (Number.isFinite(+a.ri)) jumpToRound(+a.ri);
          break;
        case "skipRound":
          goNextRound(); // jump straight to the next round (or the end)
          break;
        case "standings":
          setShowStandings(!!a.on);
          break;
        case "resetBuzz":
          if (buzzerOn) room.resetBuzz();
          break;
        // ---- Who Knows More (host remote drives the auction + answer reveal) ----
        case "wkWinner":
          if (round?.type === "whoknows" && a.id && game.players.some((p) => p.id === a.id))
            setWk((w) => ({ ...w, winnerId: a.id }));
          break;
        case "wkClaim":
          // Cap the claim at the number of answers — claiming more than exist would
          // make delivery impossible and strand the round in the answering phase.
          if (round?.type === "whoknows" && Number.isFinite(+a.n))
            setWk((w) => ({ ...w, claimed: Math.max(1, Math.min(cq?.answers?.length || 1, Math.floor(+a.n))) }));
          break;
        case "wkAward":
          if (round?.type === "whoknows") wkAward();
          break;
        case "wkPick":
          // Guard the index against the current question's answer list.
          if (round?.type === "whoknows" && Number.isInteger(+a.i) && +a.i >= 0 && +a.i < (cq?.answers?.length || 0))
            wkPick(+a.i);
          break;
        case "wkBust":
          if (round?.type === "whoknows") wkBustNow();
          break;
        case "wkShowAll":
          if (round?.type === "whoknows") setWk((w) => ({ ...w, showAll: !!a.on }));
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
    }
  }, [room?.commands]); // eslint-disable-line react-hooks/exhaustive-deps

  /* host keyboard shortcuts: R reveal · H hint · N/→ next · +/- sign · 1–9 award */
  useEffect(() => {
    const onKey = (e) => {
      const el = e.target;
      if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) return;
      const k = e.key.toLowerCase();
      // While the between-rounds recap is up, N/→/Enter continues past it.
      if (recap) {
        if (k === "n" || k === "arrowright" || k === "enter") continueAfterRecap();
        return;
      }
      if (game.stage !== "question" || !round) return;
      const q = isJeop ? round.categories[game.tile?.ci]?.questions[game.tile?.qi] : round.questions[game.qi];
      if (!q) return;
      if (k === "r" && !game.revealed) {
        revealCurrent(q); // no-op during a pub-quiz collect pass (nothing to reveal yet)
      } else if ((k === "n" || k === "arrowright") && (game.revealed || (batched && !reviewing))) advance();
      else if (k === "h" && !game.revealed && round.type === "hints" && game.hintsShown < realHints(q.hints).length)
        upd({ hintsShown: game.hintsShown + 1 });
      else if (k === "h" && !game.revealed && round.type === "connect" && game.hintsShown < realHints(q.clues).length)
        upd({ hintsShown: game.hintsShown + 1 });
      else if (k === "h" && !game.revealed && round.type === "morph") setMorphRunning((r) => !r);
      else if (k === "h" && !game.revealed && round.type === "fusion") setMorphStep((s) => Math.min(q.steps, s + 1));
      else if (k === "h" && !game.revealed && (round.type === "video" || round.type === "clip") && clipLadderActive(q))
        extendClip(q.steps);
      else if (allowNegative && game.revealed && (e.key === "-" || e.key === "_")) setSign(-1);
      else if (allowNegative && game.revealed && (e.key === "+" || e.key === "=")) setSign(1);
      else if (game.revealed && /^[1-9]$/.test(e.key)) {
        const p = game.players[+e.key - 1];
        if (p) toggleAward(p.id);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const stepperCls = `rounded-lg border border-stone-200 px-2 py-1 text-xs font-bold text-stone-600 transition hover:bg-stone-100 active:scale-95 dark:border-stone-700 dark:text-stone-300 dark:hover:bg-stone-800 ${FOCUS}`;
  const Header = (
    <>
      <div className="mb-8 flex items-center justify-between gap-2">
        <button
          onClick={onExit}
          className={`inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-sm text-stone-500 transition hover:bg-stone-100 dark:hover:bg-stone-800 ${FOCUS}`}
        >
          <ChevronLeft size={16} /> {t("play.exit")}
        </button>
        {round && (
          <p className="hidden text-sm text-stone-500 dark:text-stone-400 sm:block">
            {t("play.roundProgress", { n: game.ri + 1, total: quiz.rounds.length })} ·{" "}
            <span className="font-medium text-stone-700 dark:text-stone-200">{t(`round.${round.type}.label`)}</span>
          </p>
        )}
        <div className="flex items-center gap-1">
          <IconButton label={t("play.jump")} onClick={() => setNav(true)}>
            <ListOrdered size={18} />
          </IconButton>
          <IconButton label={t("play.editScores")} onClick={() => setEditScores(true)}>
            <SlidersHorizontal size={18} />
          </IconButton>
          <IconButton
            label={t("play.standings")}
            onClick={() => setShowStandings((s) => !s)}
            className={showStandings ? "bg-indigo-100 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300" : ""}
          >
            <BarChart3 size={18} />
          </IconButton>
          <IconButton label={t("play.streamToTv")} onClick={() => setStreamTv(true)}>
            <Tv size={18} />
          </IconButton>
          <IconButton label={pres ? t("play.exitPresentation") : t("play.presentation")} onClick={togglePres}>
            {pres ? <Minimize size={18} /> : <Maximize size={18} />}
          </IconButton>
          <SoundToggle />
        </div>
      </div>

      {editScores && (
        <div
          className="fixed inset-0 z-40 flex items-end justify-center bg-black/40 p-4 backdrop-blur-sm sm:items-center"
          onClick={() => setEditScores(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-4 shadow-xl dark:border-stone-800 dark:bg-stone-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-base font-semibold">{t("play.adjustScores")}</h3>
              <IconButton label={t("common.done")} onClick={() => setEditScores(false)}>
                <X size={16} />
              </IconButton>
            </div>
            <div className="space-y-2">
              {game.players.map((p, i) => (
                <div key={p.id} className="flex items-center gap-1.5">
                  <Avatar color={colorFor(p, i)} emoji={p.emoji} name={p.name} size={26} />
                  <span className="min-w-0 flex-1 truncate text-sm font-medium">{p.name}</span>
                  <button onClick={() => adjustScore(p.id, -5)} className={stepperCls}>
                    −5
                  </button>
                  <button onClick={() => adjustScore(p.id, -1)} className={stepperCls} aria-label="-1">
                    <Minus size={13} />
                  </button>
                  <span className="w-10 text-center text-sm font-bold tabular-nums">{p.score}</span>
                  <button onClick={() => adjustScore(p.id, 1)} className={stepperCls} aria-label="+1">
                    <Plus size={13} />
                  </button>
                  <button onClick={() => adjustScore(p.id, 5)} className={stepperCls}>
                    +5
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {nav && (
        <div
          className="fixed inset-0 z-40 flex items-end justify-center bg-black/40 p-4 backdrop-blur-sm sm:items-center"
          onClick={() => setNav(false)}
        >
          <div
            className="max-h-[80vh] w-full max-w-md overflow-y-auto rounded-2xl border border-stone-200 bg-white p-4 shadow-xl dark:border-stone-800 dark:bg-stone-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-base font-semibold">{t("play.rounds")}</h3>
              <IconButton label={t("common.done")} onClick={() => setNav(false)}>
                <X size={16} />
              </IconButton>
            </div>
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
            <div className="space-y-1.5">
              {quiz.rounds.map((r, ri) => (
                <button
                  key={r.id}
                  onClick={() => jumpToRound(ri)}
                  className={`flex w-full items-center gap-2 rounded-xl border px-3 py-2 text-left text-sm transition ${FOCUS} ${
                    ri === game.ri
                      ? "border-indigo-400 bg-indigo-50 dark:border-indigo-500/50 dark:bg-indigo-500/10"
                      : "border-stone-200 hover:bg-stone-100 dark:border-stone-700 dark:hover:bg-stone-800"
                  }`}
                >
                  <span className="w-5 text-xs font-bold text-stone-400">{ri + 1}</span>
                  <span className={`h-2 w-2 shrink-0 rounded-full ${accentFor(r.type).solid}`} />
                  <span className="min-w-0 flex-1 truncate font-medium">{r.title || t(`round.${r.type}.label`)}</span>
                  <span className="text-xs text-stone-400">{roundCount(r)}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {streamTv && (
        <div
          className="fixed inset-0 z-40 flex items-end justify-center bg-black/40 p-4 backdrop-blur-sm sm:items-center"
          onClick={() => setStreamTv(false)}
        >
          <div
            className="max-h-[88vh] w-full max-w-md overflow-y-auto rounded-2xl border border-stone-200 bg-white p-5 shadow-xl dark:border-stone-800 dark:bg-stone-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-base font-semibold">
                <Tv size={18} /> {t("play.streamToTv")}
              </h3>
              <IconButton label={t("common.done")} onClick={() => setStreamTv(false)}>
                <X size={16} />
              </IconButton>
            </div>
            {buzzerOn && presentUrl ? (
              <div className="space-y-5">
                <div className="text-center">
                  <p className="mb-1 text-sm font-semibold">{t("play.tvScreen")}</p>
                  {tvQr && (
                    <img
                      src={tvQr}
                      alt=""
                      className="mx-auto h-40 w-40 rounded-xl border border-stone-200 dark:border-stone-700"
                    />
                  )}
                  <p className="mt-2 break-all rounded-lg bg-stone-100 px-3 py-2 text-xs font-medium text-stone-600 dark:bg-stone-800 dark:text-stone-300">
                    {presentUrl}
                  </p>
                  <p className="mt-2 text-left text-xs text-stone-500 dark:text-stone-400">{t("play.castTip")}</p>
                </div>
                <div className="border-t border-stone-200 pt-4 text-center dark:border-stone-800">
                  <p className="mb-1 text-sm font-semibold">{t("play.hostRemote")}</p>
                  {hostQr && (
                    <img
                      src={hostQr}
                      alt=""
                      className="mx-auto h-40 w-40 rounded-xl border border-stone-200 dark:border-stone-700"
                    />
                  )}
                  <p className="mt-2 break-all rounded-lg bg-stone-100 px-3 py-2 text-xs font-medium text-stone-600 dark:bg-stone-800 dark:text-stone-300">
                    {hostUrl}
                  </p>
                  <p className="mt-2 text-left text-xs text-amber-600 dark:text-amber-400">
                    {t("play.hostRemoteHint")}
                  </p>
                </div>
                <div className="border-t border-stone-200 pt-4 dark:border-stone-800">
                  <label className="flex cursor-pointer items-center justify-between gap-3">
                    <span className="text-sm">
                      <span className="font-semibold">{t("play.soundOnTv")}</span>
                      <span className="mt-0.5 block text-xs text-stone-500 dark:text-stone-400">
                        {t("play.soundOnTvHint")}
                      </span>
                    </span>
                    <input
                      type="checkbox"
                      className="h-5 w-5 shrink-0 rounded accent-indigo-600"
                      checked={soundOnTv}
                      onChange={(e) => setSoundOnTv(e.target.checked)}
                    />
                  </label>
                </div>
              </div>
            ) : (
              <p className="py-4 text-center text-sm text-stone-500 dark:text-stone-400">
                {t("play.streamEnableFirst")}
              </p>
            )}
          </div>
        </div>
      )}

      {showStandings && (
        <div
          className="qn-app-bg fixed inset-0 z-40 overflow-y-auto px-6 py-10"
          onClick={() => setShowStandings(false)}
        >
          <Backdrop />
          <div className="mx-auto max-w-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-6 flex items-center justify-between">
              <h2 className="text-2xl font-bold tracking-tight">{t("play.standings")}</h2>
              <IconButton label={t("common.done")} onClick={() => setShowStandings(false)}>
                <X size={18} />
              </IconButton>
            </div>
            <PodiumClimb standings={game.players} />
          </div>
        </div>
      )}

      {recap && (
        <div className="qn-app-bg fixed inset-0 z-50 flex flex-col overflow-y-auto px-6 py-10">
          <Backdrop />
          <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col">
            <h2 className="mb-1 text-center text-3xl font-bold tracking-tight">{t("play.roundRecap")}</h2>
            <p className="mb-6 text-center text-stone-500 dark:text-stone-400">
              {round?.title || (round ? t(`round.${round.type}.label`) : "")}
            </p>
            <div className="flex flex-1 flex-col justify-center">
              <RoundRecap
                variant={recapVariant}
                round={game.ri + 1}
                total={game.quiz.rounds.length}
                entities={game.players.map((p, i) => ({
                  id: p.id,
                  name: p.name,
                  color: colorFor(p, i),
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
        </div>
      )}
    </>
  );

  /* ---- final scores ---- */
  if (game.stage === "end") {
    const sorted = [...game.players].sort((a, b) => b.score - a.score);
    // A winner exists when scores aren't all tied — works for all-negative
    // games too (least-negative leads); a flat all-equal board (e.g. all 0) gets none.
    const hasWinner = sorted.length > 1 ? sorted[0].score > sorted[sorted.length - 1].score : sorted[0]?.score > 0;
    const playAgain = () =>
      setGame({
        ...game,
        id: uid(), // a replay is a new game so the leaderboard records it again
        players: game.players.map((p) => ({ ...p, score: 0 })),
        ri: Math.max(nextNonEmpty(quiz, 0), 0),
        qi: 0,
        stage: "intro",
        revealed: false,
        hintsShown: 1,
        awarded: {},
        used: {},
        tile: null,
        guesses: {},
      });
    const podium = sorted.slice(0, 3);
    const rest = sorted.slice(3);
    // Visual left→right order: 2nd, 1st, 3rd (1st in the middle, tallest).
    const layout = podium.length === 1 ? [0] : podium.length === 2 ? [1, 0] : [1, 0, 2];
    const medal = ["🥇", "🥈", "🥉"];
    const podHeight = ["h-32", "h-24", "h-20"];
    const idxOf = (p) => game.players.findIndex((x) => x.id === p.id);
    return (
      <div className="mx-auto max-w-xl px-6 pb-16 pt-10 text-center">
        {hasWinner && <Confetti />}
        {xmas && hasWinner ? (
          <div className="mb-4">
            <SnowGlobe
              color={colorFor(sorted[0], idxOf(sorted[0]))}
              emoji={sorted[0].emoji}
              name={sorted[0].name}
              zoom={sorted.length > 3 ? 2 : 3} // below the podium there's also a list then
              every={14}
            />
          </div>
        ) : (
          <Trophy className="mx-auto mb-3 text-amber-500" size={44} />
        )}
        <h2 className="text-3xl font-bold tracking-tight">{t("play.finalScores")}</h2>
        <p className="mt-1 text-stone-500 dark:text-stone-400">{quiz.title}</p>

        <div className="mt-10 flex items-end justify-center gap-2 sm:gap-4">
          {layout.map((rank) => {
            const p = podium[rank];
            if (!p) return null;
            return (
              <div
                key={p.id}
                className="qn-fade-up flex w-24 flex-col items-center"
                style={{ animationDelay: `${rank * 0.12}s` }}
              >
                {rank === 0 && hasWinner && (
                  <span className="mb-1 rounded-full bg-amber-400 px-2 py-0.5 text-xs font-bold text-amber-900 xmas:mb-6">
                    {t("play.winner")}
                  </span>
                )}
                <Avatar
                  color={colorFor(p, idxOf(p))}
                  emoji={p.emoji}
                  name={p.name}
                  size={rank === 0 ? 56 : 44}
                  className="shadow-md"
                />
                <span className="mt-1 max-w-full truncate text-sm font-semibold">{p.name}</span>
                <span className="text-lg font-bold tabular-nums">{p.score}</span>
                <div
                  className={`mt-1 flex w-full items-start justify-center rounded-t-xl pt-2 text-2xl ${podHeight[rank]} ${
                    rank === 0
                      ? "bg-amber-200 dark:bg-amber-500/30"
                      : rank === 1
                        ? "bg-stone-200 dark:bg-stone-700"
                        : "bg-orange-200 dark:bg-orange-500/25"
                  }`}
                >
                  {medal[rank]}
                </div>
              </div>
            );
          })}
        </div>

        {rest.length > 0 && (
          <div className="mt-6 space-y-2">
            {rest.map((p, i) => (
              <div
                key={p.id}
                className="flex items-center justify-between rounded-xl border border-stone-200 bg-white px-4 py-2.5 dark:border-stone-800 dark:bg-stone-900"
              >
                <div className="flex items-center gap-2.5">
                  <span className="w-5 text-sm font-bold text-stone-400">{i + 4}</span>
                  <Avatar color={colorFor(p, idxOf(p))} emoji={p.emoji} name={p.name} size={24} />
                  <span className="font-medium">{p.name}</span>
                </div>
                <span className="font-bold tabular-nums">{p.score}</span>
              </div>
            ))}
          </div>
        )}

        <div className="mt-8 flex justify-center gap-3">
          <Button onClick={playAgain}>
            <RotateCcw size={16} /> {t("play.playAgain")}
          </Button>
          <Button variant="outline" onClick={onExit}>
            {t("common.done")}
          </Button>
        </div>
      </div>
    );
  }

  if (!round) return null;

  /* ---- round intro ---- */
  if (game.stage === "intro") {
    const T = TYPES[round.type];
    const Icon = T.icon;
    return (
      <div className={`mx-auto px-6 pb-32 pt-6 xmas:pt-10 ${pres ? "max-w-4xl qn-present" : "max-w-2xl"}`}>
        {Header}
        <div className="qn-fade-up mt-10 text-center">
          {xmas ? (
            <AdventDoor type={round.type} n={game.ri + 1} />
          ) : (
            <div
              className={`mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl shadow-sm ${accentFor(round.type).soft}`}
            >
              <Icon size={28} />
            </div>
          )}
          {/* at Christmas the title waits until the door is open */}
          <div key={game.ri} className={xmas ? "qn-after-door mt-6" : ""}>
            <p className="text-sm font-medium uppercase tracking-widest text-stone-400">
              {t("play.round", { n: game.ri + 1 })}
            </p>
            <h2 className="mt-2 text-4xl font-bold tracking-tight">{round.title || t(`round.${round.type}.label`)}</h2>
            <p className="mx-auto mt-4 max-w-md text-stone-500 dark:text-stone-400">{t(`round.${round.type}.desc`)}</p>
            {timerSecs > 0 && (
              <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-stone-100 px-3 py-1 text-xs font-medium text-stone-500 dark:bg-stone-800 dark:text-stone-300">
                <TimerReset size={13} /> {t("play.perQuestion", { n: timerSecs })}
              </p>
            )}
          </div>
          <div>
            <Button className="mt-8 px-6 py-3.5 text-base" onClick={beginRound}>
              {t("play.startRound")} <ArrowRight size={18} />
            </Button>
          </div>
          {xmas && (
            <div className="mt-10">
              <AdventCalendar current={game.ri} total={quiz.rounds.length} />
            </div>
          )}
        </div>
        <ScoreBar players={game.players} active={false} value={0} awarded={{}} onAward={() => {}} />
      </div>
    );
  }

  /* ---- jeopardy board ---- */
  if (game.stage === "board") {
    const board = jeopardyBoard(game);
    return (
      <div className={`mx-auto px-6 pb-32 pt-6 xmas:pt-10 ${pres ? "max-w-5xl qn-present" : "max-w-3xl"}`}>
        {Header}
        <h2 className="mb-6 text-center text-2xl font-bold tracking-tight">{round.title || t("play.pickTile")}</h2>
        <JeopardyBoard board={board} onPick={openTile} />
        {boardDone(board) && (
          <div className="mt-8 text-center">
            <Button className="px-6 py-3.5 text-base" onClick={endRound}>
              {t("play.continue")} <ArrowRight size={18} />
            </Button>
          </div>
        )}
        <ScoreBar players={game.players} active={false} value={0} awarded={{}} onAward={() => {}} />
      </div>
    );
  }

  /* ---- question stage ---- */
  const q = isJeop ? round.categories?.[game.tile?.ci]?.questions?.[game.tile?.qi] : round.questions[game.qi];
  if (!q) return null; // defensive: a jeopardy question without a valid open tile (e.g. corrupt save)

  // The one pre-reveal action button. In a pub-quiz COLLECT pass it locks the
  // answers and moves on (nothing may be revealed yet); otherwise it reveals.
  const isLastQ = !isJeop && game.qi + 1 >= round.questions.length;
  const RevealBtn =
    batched && !reviewing ? (
      <Button variant="accent" className="px-6 py-3.5 text-base" onClick={advance}>
        <Check size={18} /> {isLastQ ? t("play.lockReview") : t("play.lockNext")}
      </Button>
    ) : (
      <Button className="px-6 py-3.5 text-base" onClick={() => revealCurrent(q)}>
        <Eye size={18} /> {t("play.revealAnswer")}
      </Button>
    );
  const NextBtn = (
    <Button className="px-6 py-3.5 text-base" onClick={advance}>
      {isJeop ? t("play.backToBoard") : t("common.next")} <ArrowRight size={18} />
    </Button>
  );
  const Progress = !isJeop && (
    <div className="mb-3 text-center">
      <p className="text-sm text-stone-400">
        {reviewing
          ? t("play.reviewProgress", { n: game.qi + 1, total: round.questions.length })
          : t("play.questionProgress", { n: game.qi + 1, total: round.questions.length })}
      </p>
      {batched && !reviewing && (
        <p className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-700 dark:bg-amber-500/10 dark:text-amber-300">
          <ListChecks size={12} /> {t("play.batchBadge")}
        </p>
      )}
    </div>
  );

  /* countdown pill (only before reveal, when the round sets a timer; the review
     pass has no timer — the answers are already locked) */
  const TimerPill = timerSecs > 0 && !game.revealed && !reviewing && (
    <div className="mb-5 flex items-center justify-center gap-2">
      {xmas && <Candle left={timeLeft / timerSecs} hurry={timeLeft <= 10} />}
      <span
        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-bold tabular-nums transition-colors ${
          timeLeft === 0
            ? "bg-red-600 text-white"
            : timeLeft <= 10
              ? "animate-pulse bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-300"
              : "bg-stone-100 text-stone-600 dark:bg-stone-800 dark:text-stone-200"
        }`}
      >
        <TimerReset size={14} /> {timeLeft === 0 ? t("play.timesUp") : fmtClock(timeLeft)}
      </span>
      <button
        onClick={() => setPaused((p) => !p)}
        aria-label={paused ? t("play.resumeTimer") : t("play.pauseTimer")}
        className={`rounded-md p-1 text-stone-400 transition hover:bg-stone-100 hover:text-stone-700 dark:hover:bg-stone-800 ${FOCUS}`}
      >
        {paused ? <Play size={14} /> : <Pause size={14} />}
      </button>
      <button
        onClick={() => {
          setTimeLeft(timerSecs);
          setPaused(false);
        }}
        aria-label={t("play.resetTimer")}
        className={`rounded-md p-1 text-stone-400 transition hover:bg-stone-100 hover:text-stone-700 dark:hover:bg-stone-800 ${FOCUS}`}
      >
        <RotateCcw size={14} />
      </button>
    </div>
  );

  const Shortcuts = (
    <p className={`mt-8 hidden text-center text-xs text-stone-300 dark:text-stone-600 md:block ${ON_SCENE}`}>
      {t("play.shortcuts", {
        keys: [
          // During a pub-quiz collect pass R does nothing — N locks the answers instead.
          batched && !reviewing ? t("play.scLock") : t("play.scReveal"),
          round.type === "hints" ? t("play.scHint") : null,
          round.type === "connect" ? t("play.scClue") : null,
          round.type === "morph" ? t("play.scDemorph") : null,
          round.type === "fusion" ? t("play.scDefuse") : null,
          round.type === "clip" && clipLadderActive(q) ? t("play.scExtend") : null,
          t("play.scNext"),
          allowNegative ? t("play.scSign") : null,
          t("play.scAward"),
        ]
          .filter(Boolean)
          .join(" · "),
      })}
    </p>
  );

  /* buzzer banner: who buzzed first, with re-arm/reset (only for buzz rounds —
     never in a pub-quiz round, where phones type/tap instead of racing) */
  const buzzName = room?.buzz ? entityForDevice(room.buzz.deviceId)?.name || room.buzz.name : "";
  const BuzzerBar = buzzerOn &&
    !game.revealed &&
    !batched &&
    !["map", "number", "whoknows", "anythingle", "crowdsays", "typeit", "spectrum", ...BINARY_TYPES].includes(
      round.type,
    ) && (
      <div className="mb-5 flex flex-wrap items-center justify-center gap-3">
        {room.buzz ? (
          <span className="inline-flex animate-pulse items-center gap-2 rounded-full bg-indigo-600 px-4 py-1.5 text-sm font-bold text-white">
            <Bell size={15} /> {t("play.buzzedFirst", { name: buzzName })}
          </span>
        ) : (
          <span className="inline-flex items-center gap-2 rounded-full bg-stone-100 px-4 py-1.5 text-sm font-medium text-stone-500 dark:bg-stone-800 dark:text-stone-300">
            <Radio size={14} /> {t("play.buzzArmed")}
          </span>
        )}
        <button
          onClick={room.resetBuzz}
          className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-stone-400 transition hover:bg-stone-100 hover:text-stone-700 dark:hover:bg-stone-800 ${FOCUS}`}
        >
          <RotateCcw size={13} /> {t("play.rearm")}
        </button>
      </div>
    );

  /* Pub-quiz extras for the buzz-style (free-text fallback) types, whose branch
     UIs have no phone-answer affordances of their own: an answered-count pill
     during the collect pass, and the per-entity typed answers at review —
     neutral before the reveal, graded (got it / missed) after, so the host can
     adjudicate near-misses by tapping the ScoreBar. */
  const batchText = batched && !BATCH_NATIVE_INPUT.includes(round.type);
  const BatchExtras = (() => {
    if (!batchText || game.stage !== "question") return null;
    if (!reviewing) {
      if (!buzzerOn || game.revealed) return null;
      const n = Object.keys(mapByEntity(room.answers)).length;
      return (
        <p className="mt-4 text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-sm text-amber-700 dark:bg-amber-500/10 dark:text-amber-300">
            <Radio size={14} /> {t("play.answersIn", { n, total: game.players.length })}
          </span>
        </p>
      );
    }
    const ans = collectedAnswers();
    const target = batchAnswerText(round.type, q);
    const rows = game.players
      .map((p, i) => ({ p, i, g: String(ans[p.id] ?? "") }))
      .filter((x) => x.g.trim() !== "")
      .map((x) => ({ ...x, ok: game.revealed && !!target && matchTyped(x.g, target) }));
    if (!rows.length) return null;
    return (
      <div className="mx-auto mb-6 mt-4 w-full max-w-md space-y-1.5 text-left">
        {rows.map((x) => (
          <div
            key={x.p.id}
            className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-sm ${
              x.ok
                ? "border-emerald-300 bg-emerald-50 dark:border-emerald-500/40 dark:bg-emerald-500/10"
                : "border-stone-200 bg-white dark:border-stone-800 dark:bg-stone-900"
            }`}
          >
            <span className="flex min-w-0 items-center gap-2 font-medium">
              <Avatar color={colorFor(x.p, x.i)} emoji={x.p.emoji} name={x.p.name} size={22} />
              <span className="shrink-0">{x.p.name}</span>
              <span className="min-w-0 truncate text-stone-400">“{x.g}”</span>
            </span>
            {game.revealed &&
              (x.ok ? (
                <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                  <Check size={14} /> {t("play.typeGotIt")}
                </span>
              ) : (
                <span className="shrink-0 text-xs text-stone-400 dark:text-stone-500">{t("play.typeMissed")}</span>
              ))}
          </div>
        ))}
      </div>
    );
  })();

  let body = null;

  if (round.type === "classic" || isJeop) {
    const clueMedia = isJeop && q.media && hintHasContent(q.media) ? q.media : null;
    body = (
      <div className="text-center">
        {Progress}
        {TimerPill}
        {isJeop && (
          <p className="mb-3 text-sm font-semibold uppercase tracking-wide text-indigo-600 dark:text-indigo-400">
            {round.categories[game.tile?.ci]?.name || t("play.category")} · {q.points}
          </p>
        )}
        {(!isJeop || q.clue) && (
          <h2 className="mx-auto max-w-2xl text-3xl font-bold leading-snug tracking-tight md:text-5xl">
            {isJeop ? q.clue : q.q}
          </h2>
        )}
        {clueMedia && (
          <div className="mx-auto mt-6 w-full max-w-2xl">
            <HintMedia hint={clueMedia} />
          </div>
        )}
        <div className={clueMedia ? "mt-6" : "mt-10"} style={{ minHeight: 80 }}>
          {game.revealed ? (
            <p className="qn-pop qn-answer text-2xl font-bold text-indigo-600 dark:text-indigo-400 md:text-4xl">
              {isJeop ? q.answer : q.a}
            </p>
          ) : (
            RevealBtn
          )}
        </div>
        {game.revealed && <div className="mt-8">{NextBtn}</div>}
      </div>
    );
  }

  if (round.type === "hints") {
    const hints = realHints(q.hints);
    // Review pass shows the full ladder — the guessing already happened at collect.
    const shown = reviewing ? hints : hints.slice(0, game.hintsShown);
    body = (
      <div className="text-center">
        {Progress}
        {TimerPill}
        <div className="mb-4 flex items-center justify-center gap-3">
          <h2 className="text-2xl font-bold tracking-tight md:text-3xl">{t("play.whoOrWhat")}</h2>
          <span className={`rounded-full px-3 py-1 text-sm font-bold ${accentFor(round.type).soft}`}>
            {t("play.worth", { value })}
          </span>
        </div>
        <div className={`mx-auto space-y-2 text-left ${pres ? "max-w-4xl" : "max-w-xl"}`}>
          {shown.map((h, i) => (
            <div
              key={i}
              className="qn-fade-up flex items-start gap-3 rounded-xl border border-stone-200 bg-white px-4 py-3 dark:border-stone-800 dark:bg-stone-900"
            >
              <span className="mt-0.5 text-xs font-bold text-stone-400">{i + 1}</span>
              <div className="min-w-0 flex-1">
                <HintMedia hint={h} />
              </div>
            </div>
          ))}
        </div>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          {!game.revealed && game.hintsShown < hints.length && (
            <Button
              variant="outline"
              className="px-5 py-3 text-base"
              onClick={() => upd({ hintsShown: game.hintsShown + 1 })}
            >
              <Lightbulb size={18} /> {t("play.nextHint")} <span className="text-sm text-stone-400">(−10)</span>
            </Button>
          )}
          {!game.revealed && RevealBtn}
        </div>
        {game.revealed && (
          <>
            <p className="qn-pop qn-answer mt-8 text-2xl font-bold text-indigo-600 dark:text-indigo-400 md:text-4xl">
              {q.answer}
            </p>
            <div className="mt-8">{NextBtn}</div>
          </>
        )}
      </div>
    );
  }

  if (round.type === "connect") {
    const clues = realHints(q.clues);
    // Review pass shows every clue — the guessing already happened at collect.
    const shown = reviewing ? clues : clues.slice(0, game.hintsShown);
    body = (
      <div className="text-center">
        {Progress}
        {TimerPill}
        <div className="mb-5 flex items-center justify-center gap-3">
          <h2 className="text-2xl font-bold tracking-tight md:text-3xl">{t("play.whatConnects")}</h2>
          <span className={`rounded-full px-3 py-1 text-sm font-bold ${accentFor(round.type).soft}`}>
            {t("play.worth", { value })}
          </span>
        </div>
        {/* clues as a revealed grid (a SET to link), distinct from the hint ladder */}
        <div className={`mx-auto grid grid-cols-1 gap-3 sm:grid-cols-2 ${pres ? "max-w-4xl" : "max-w-2xl"}`}>
          {shown.map((c, i) => (
            <div
              key={i}
              className="qn-fade-up relative rounded-xl border-2 border-blue-200 bg-white p-3 dark:border-blue-500/30 dark:bg-stone-900"
            >
              <span className="absolute -left-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full bg-blue-500 font-pixel text-[10px] text-white shadow">
                {i + 1}
              </span>
              <HintMedia hint={c} />
            </div>
          ))}
        </div>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          {!game.revealed && game.hintsShown < clues.length && (
            <Button
              variant="outline"
              className="px-5 py-3 text-base"
              onClick={() => upd({ hintsShown: game.hintsShown + 1 })}
            >
              <Share2 size={18} /> {t("play.nextClue")} <span className="text-sm text-stone-400">(−10)</span>
            </Button>
          )}
          {!game.revealed && RevealBtn}
        </div>
        {game.revealed && (
          <>
            <p className="mt-8 font-pixel text-[10px] uppercase tracking-widest text-stone-400">
              {t("play.theConnection")}
            </p>
            <p className="qn-pop qn-answer mt-1 text-2xl font-bold text-blue-600 dark:text-blue-400 md:text-4xl">
              {q.answer}
            </p>
            <div className="mt-8">{NextBtn}</div>
          </>
        )}
      </div>
    );
  }

  if (round.type === "video" || round.type === "clip") {
    const ladder = clipLadderActive(q);
    const atEnd = morphStep >= q.steps;
    body = (
      <div className="flex h-full min-h-0 flex-col text-center">
        <div className="shrink-0">
          {Progress}
          {TimerPill}
          {ladder && !game.revealed && (
            <div className="mb-2 flex items-center justify-center">
              <span className={`rounded-full px-3 py-1 text-sm font-bold ${accentFor(round.type).soft}`}>
                {t("play.worth", { value })}
              </span>
            </div>
          )}
        </div>
        <div className="relative min-h-0 flex-1">
          {soundOnTv ? (
            <div className="absolute inset-0 m-auto flex aspect-video max-h-full max-w-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-stone-300 text-stone-400 dark:border-stone-700 dark:text-stone-500">
              <Tv size={32} />
              <p className="text-sm font-medium">{t("play.playingOnTv")}</p>
            </div>
          ) : (
            <div className="absolute inset-0 m-auto aspect-video max-h-full max-w-full">
              <MediaPlayer
                key={qKey}
                url={q.url}
                audioOnly={!!q.audioOnly}
                reverse={!!q.reverse}
                revealed={game.revealed}
                start={q.start}
                end={clipEnd(q, morphStep)}
                transport={transport}
                controls={false}
                volume={volume}
              />
            </div>
          )}
        </div>
        <div className="shrink-0">
          <h2 className="mt-3 text-xl font-bold tracking-tight md:text-2xl">{q.q}</h2>
          {!game.revealed && (
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
              <Button variant="outline" className="px-4 py-2.5" onClick={() => sendTransport("play")}>
                <Play size={16} /> {t("play.play")}
              </Button>
              <Button variant="outline" className="px-4 py-2.5" onClick={() => sendTransport("pause")}>
                <Pause size={16} /> {t("play.pause")}
              </Button>
              <Button variant="outline" className="px-4 py-2.5" onClick={() => sendTransport("restart")}>
                <RotateCcw size={16} /> {t("play.restart")}
              </Button>
              {ladder && !atEnd && (
                <Button variant="outline" className="px-4 py-2.5" onClick={() => extendClip(q.steps)}>
                  <FastForward size={16} /> {t("play.extendClip")}{" "}
                  <span className="text-sm text-stone-400">
                    ({morphStep + 1}/{q.steps + 1})
                  </span>
                </Button>
              )}
              <label className="inline-flex items-center gap-2 rounded-2xl border border-stone-200 px-3 py-2 dark:border-stone-700">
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
          )}
          <div className="mt-3" style={{ minHeight: 56 }}>
            {game.revealed ? (
              <p className="qn-pop qn-answer text-2xl font-bold text-indigo-600 dark:text-indigo-400 md:text-3xl">
                {q.a}
              </p>
            ) : (
              RevealBtn
            )}
          </div>
          {game.revealed && <div className="mt-3">{NextBtn}</div>}
        </div>
      </div>
    );
  }

  if (round.type === "image") {
    body = (
      <div className="flex h-full min-h-0 flex-col text-center">
        <div className="shrink-0">
          {Progress}
          {TimerPill}
        </div>
        <div className="flex min-h-0 flex-1 items-center justify-center">
          {q.url ? (
            <img
              src={q.url}
              alt="Quiz picture"
              className="max-h-full max-w-full rounded-2xl border border-stone-200 bg-white object-contain shadow-sm dark:border-stone-800 dark:bg-stone-900"
            />
          ) : (
            <div className="flex aspect-video w-full max-w-2xl items-center justify-center rounded-2xl border border-dashed border-stone-300 text-stone-400 dark:border-stone-700 dark:text-stone-500">
              {t("play.noPicture")}
            </div>
          )}
        </div>
        <div className="shrink-0">
          <h2 className="mt-3 text-xl font-bold tracking-tight md:text-2xl">{q.q}</h2>
          <div className="mt-3" style={{ minHeight: 56 }}>
            {game.revealed ? (
              <p className="qn-pop qn-answer text-2xl font-bold text-indigo-600 dark:text-indigo-400 md:text-3xl">
                {q.a}
              </p>
            ) : (
              RevealBtn
            )}
          </div>
          {game.revealed && <div className="mt-3">{NextBtn}</div>}
        </div>
      </div>
    );
  }

  if (round.type === "morph") {
    const cleared = morphP >= 1;
    body = (
      <div className="flex h-full min-h-0 flex-col text-center">
        <div className="shrink-0">
          {Progress}
          {TimerPill}
          <div className="mb-2 flex items-center justify-center gap-3">
            <h2 className="text-2xl font-bold tracking-tight md:text-3xl">{t("play.whatIsThis")}</h2>
            {!game.revealed && (
              <span className={`rounded-full px-3 py-1 text-sm font-bold ${accentFor(round.type).soft}`}>
                {t("play.worth", { value })}
              </span>
            )}
          </div>
        </div>
        <div className="flex min-h-0 flex-1 items-center justify-center [container-type:size]">
          <div className="w-full max-w-3xl">
            <MorphImage url={q.url} effect={q.effect} progress={reviewing ? 1 : morphP} revealed={game.revealed} />
          </div>
        </div>
        <div className="shrink-0">
          <div className="mt-3 flex flex-wrap items-center justify-center gap-3">
            {!game.revealed && !cleared && (
              <Button variant="outline" className="px-5 py-3 text-base" onClick={() => setMorphRunning((r) => !r)}>
                <Sparkles size={18} />{" "}
                {morphRunning ? t("play.pauseDemorph") : morphP > 0 ? t("play.resumeDemorph") : t("play.startDemorph")}
              </Button>
            )}
            {!game.revealed && morphRunning && room?.buzz && (
              <span className="rounded-full bg-amber-100 px-3 py-1 text-sm font-medium text-amber-700 dark:bg-amber-500/20 dark:text-amber-300">
                {t("play.demorphPaused")}
              </span>
            )}
            {!game.revealed && RevealBtn}
          </div>
          {game.revealed && (
            <>
              <p className="qn-pop qn-answer mt-3 text-2xl font-bold text-indigo-600 dark:text-indigo-400 md:text-4xl">
                {q.a}
              </p>
              <div className="mt-3">{NextBtn}</div>
            </>
          )}
        </div>
      </div>
    );
  }

  if (round.type === "fusion") {
    const atEnd = morphStep >= q.steps;
    body = (
      <div className="flex h-full min-h-0 flex-col text-center">
        <div className="shrink-0">
          {Progress}
          {TimerPill}
          <div className="mb-2 flex items-center justify-center gap-3">
            <h2 className="text-2xl font-bold tracking-tight md:text-3xl">{t("play.whoOrWhat")}</h2>
            {!game.revealed && (
              <span className={`rounded-full px-3 py-1 text-sm font-bold ${accentFor(round.type).soft}`}>
                {t("play.worth", { value })}
              </span>
            )}
          </div>
        </div>
        <div className="flex min-h-0 flex-1 items-center justify-center [container-type:size]">
          <div className="w-full max-w-3xl">
            <FusionImage urlA={q.urlA} urlB={q.urlB} steps={q.steps} step={morphStep} revealed={game.revealed} />
          </div>
        </div>
        <div className="shrink-0">
          <div className="mt-3 flex flex-wrap justify-center gap-3">
            {!game.revealed && !atEnd && (
              <Button
                variant="outline"
                className="px-5 py-3 text-base"
                onClick={() => setMorphStep((s) => Math.min(q.steps, s + 1))}
              >
                <Sparkles size={18} /> {t("play.defuse")}{" "}
                <span className="text-sm text-stone-400">
                  ({morphStep + 1}/{q.steps + 1})
                </span>
              </Button>
            )}
            {!game.revealed && RevealBtn}
          </div>
          {game.revealed && (
            <>
              <p className="qn-pop qn-answer mt-3 text-2xl font-bold text-indigo-600 dark:text-indigo-400 md:text-4xl">
                {q.a}
              </p>
              <div className="mt-3">{NextBtn}</div>
            </>
          )}
        </div>
      </div>
    );
  }

  if (round.type === "crowdsays") {
    const ans = collectedAnswers();
    const counts = (q.options || []).map((_, oi) => Object.values(ans).filter((v) => v === oi).length);
    const total = counts.reduce((a, b) => a + b, 0);
    const answered = Object.keys(ans).length;
    const winners = game.revealed && q.mode !== "poll" ? crowdWinners(counts, q.mode) : [];
    const letters = ["A", "B", "C", "D", "E", "F"];
    const capKey =
      q.mode === "minority" ? "play.crowdMinority" : q.mode === "poll" ? "play.crowdPoll" : "play.crowdMajority";
    body = (
      <div className="text-center">
        {Progress}
        {TimerPill}
        <h2 className="mx-auto max-w-2xl text-2xl font-bold leading-snug tracking-tight md:text-4xl">{q.q}</h2>
        {(buzzerOn || reviewing) && !game.revealed && (
          <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-3 py-1 text-sm text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
            <Radio size={14} /> {t("play.answersIn", { n: answered, total: game.players.length })}
          </p>
        )}
        <div className={`mx-auto mt-6 space-y-2.5 ${pres ? "max-w-4xl" : "max-w-2xl"}`}>
          {(q.options || []).map((opt, oi) => {
            const won = winners.includes(oi);
            const pct = total ? Math.round((counts[oi] / total) * 100) : 0;
            return (
              <div
                key={oi}
                className={`relative overflow-hidden rounded-2xl border px-4 py-3 text-left transition xmas:bg-white xmas:dark:bg-stone-900 ${
                  game.revealed && !won ? "opacity-50" : ""
                } ${won ? "border-rose-400 dark:border-rose-500/50" : "border-stone-200 dark:border-stone-800"}`}
              >
                <div
                  className="absolute inset-y-0 left-0 bg-rose-100 transition-[width] duration-500 dark:bg-rose-500/15"
                  style={{ width: `${pct}%` }}
                />
                <div className="relative flex items-center gap-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-stone-100 text-sm font-bold text-stone-500 dark:bg-stone-700 dark:text-stone-200">
                    {letters[oi]}
                  </span>
                  <span className="qn-read min-w-0 flex-1 font-medium md:text-lg">{opt}</span>
                  {won && <Check size={18} className="text-rose-600 dark:text-rose-400" />}
                  {(buzzerOn || reviewing) && (
                    <span className="text-sm font-bold tabular-nums text-stone-400">{counts[oi]}</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        {game.revealed && (
          <p className="qn-pop mt-4 text-lg font-semibold text-rose-600 dark:text-rose-400">{t(capKey)}</p>
        )}
        <div className="mt-6">{game.revealed ? NextBtn : RevealBtn}</div>
      </div>
    );
  }

  if (BINARY_TYPES.includes(round.type)) {
    const options = optionsFor(round.type, q, t);
    const binary = round.type !== "choice"; // true/false & higher/lower have fixed 2 options
    const answersByEntity = collectedAnswers();
    const counts = options.map((_, oi) => Object.values(answersByEntity).filter((v) => v === oi).length);
    const answered = Object.keys(answersByEntity).length;
    const letters = ["A", "B", "C", "D", "E", "F"];
    body = (
      <div className="text-center">
        {Progress}
        {TimerPill}
        <h2 className="mx-auto max-w-2xl text-2xl font-bold leading-snug tracking-tight md:text-4xl">{q.q}</h2>
        {(buzzerOn || reviewing) && !game.revealed && (
          <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-3 py-1 text-sm text-teal-700 dark:bg-teal-500/10 dark:text-teal-300">
            <Radio size={14} /> {t("play.answersIn", { n: answered, total: game.players.length })}
          </p>
        )}
        <div className={`mx-auto mt-6 grid gap-3 sm:grid-cols-2 ${pres ? "max-w-4xl" : "max-w-2xl"}`}>
          {options.map((opt, oi) => {
            const isCorrect = game.revealed && oi === q.correct;
            return (
              <div
                key={oi}
                className={`flex items-center gap-3 rounded-2xl border px-4 py-3 text-left transition ${
                  isCorrect
                    ? "border-emerald-400 bg-emerald-50 dark:border-emerald-500/50 dark:bg-emerald-500/10"
                    : "border-stone-200 bg-white dark:border-stone-800 dark:bg-stone-900"
                }`}
              >
                {!binary && (
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                      isCorrect
                        ? "bg-emerald-500 text-white"
                        : "bg-stone-100 text-stone-500 dark:bg-stone-700 dark:text-stone-200"
                    }`}
                  >
                    {letters[oi]}
                  </span>
                )}
                <span className="qn-read min-w-0 flex-1 font-medium md:text-lg">{opt}</span>
                {(buzzerOn || reviewing) && (
                  <span className="text-sm font-bold tabular-nums text-stone-400">{counts[oi]}</span>
                )}
                {isCorrect && <Check size={18} className="text-emerald-600 dark:text-emerald-400" />}
              </div>
            );
          })}
        </div>
        {game.revealed && binary && q.note && (
          <p className={`qn-read mx-auto mt-4 max-w-xl text-sm text-stone-500 dark:text-stone-400 ${ON_SCENE}`}>
            {q.note}
          </p>
        )}
        <div className="mt-6">{game.revealed ? NextBtn : RevealBtn}</div>
      </div>
    );
  }

  if (round.type === "number") {
    const answersByEntity = collectedAnswers();
    const answered = Object.values(answersByEntity).filter((v) => Number.isFinite(+v)).length;
    const ranked =
      q.answer != null
        ? game.players
            .map((p, i) => ({ p, i, g: +answersByEntity[p.id] }))
            .filter((x) => Number.isFinite(x.g))
            .map((x) => ({ ...x, diff: Math.abs(x.g - q.answer) }))
            .sort((a, b) => a.diff - b.diff)
        : [];
    body = (
      <div className="text-center">
        {Progress}
        {TimerPill}
        <h2 className="mx-auto max-w-2xl text-2xl font-bold leading-snug tracking-tight md:text-4xl">{q.q}</h2>
        {(buzzerOn || reviewing) && !game.revealed && (
          <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-orange-50 px-3 py-1 text-sm text-orange-700 dark:bg-orange-500/10 dark:text-orange-300">
            <Radio size={14} /> {t("play.answersIn", { n: answered, total: game.players.length })}
          </p>
        )}
        <div className="mt-8" style={{ minHeight: 72 }}>
          {game.revealed ? (
            <p className="qn-pop qn-answer text-3xl font-bold text-indigo-600 dark:text-indigo-400 md:text-5xl">
              {q.answer != null ? `${q.answer}${q.unit ? ` ${q.unit}` : ""}` : "—"}
            </p>
          ) : (
            RevealBtn
          )}
        </div>
        {game.revealed && ranked.length > 0 && (
          <div className="mx-auto mt-5 max-w-md space-y-1.5 text-left">
            {ranked.map((x, idx) => (
              <div
                key={x.p.id}
                className={`flex items-center justify-between rounded-xl border px-4 py-2.5 text-sm ${
                  idx === 0
                    ? "border-emerald-300 bg-emerald-50 dark:border-emerald-500/40 dark:bg-emerald-500/10"
                    : "border-stone-200 bg-white dark:border-stone-800 dark:bg-stone-900"
                }`}
              >
                <span className="flex items-center gap-2 font-medium">
                  <Avatar color={colorFor(x.p, x.i)} emoji={x.p.emoji} name={x.p.name} size={22} />
                  {x.p.name}
                  <span className="text-stone-400">
                    {x.g}
                    {q.unit ? ` ${q.unit}` : ""}
                  </span>
                  {idx === 0 && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                      <Target size={12} /> {t("play.closest")}
                    </span>
                  )}
                </span>
                <span className="tabular-nums text-stone-500 dark:text-stone-400">
                  Δ {Math.round(x.diff * 100) / 100}
                </span>
              </div>
            ))}
          </div>
        )}
        {game.revealed && <div className="mt-6">{NextBtn}</div>}
      </div>
    );
  }

  if (round.type === "typeit") {
    const answersByEntity = collectedAnswers();
    const answered = Object.values(answersByEntity).filter((v) => String(v ?? "").trim() !== "").length;
    const graded = game.players
      .map((p, i) => ({ p, i, g: String(answersByEntity[p.id] ?? "") }))
      .filter((x) => x.g.trim() !== "")
      .map((x) => ({ ...x, ok: matchTyped(x.g, q.answer, q.accept) }));
    const correctCount = graded.filter((x) => x.ok).length;
    body = (
      <div className="text-center">
        {Progress}
        {TimerPill}
        <h2 className="mx-auto max-w-2xl text-2xl font-bold leading-snug tracking-tight md:text-4xl">{q.q}</h2>
        {(buzzerOn || reviewing) && !game.revealed && (
          <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-cyan-50 px-3 py-1 text-sm text-cyan-700 dark:bg-cyan-500/10 dark:text-cyan-300">
            <Radio size={14} /> {t("play.answersIn", { n: answered, total: game.players.length })}
          </p>
        )}
        <div className="mt-8" style={{ minHeight: 72 }}>
          {game.revealed ? (
            <p className="qn-pop qn-answer text-3xl font-bold text-indigo-600 dark:text-indigo-400 md:text-5xl">
              {q.answer || "—"}
            </p>
          ) : (
            RevealBtn
          )}
        </div>
        {game.revealed && q.accept?.length > 0 && (
          <p className="mt-2 text-sm text-stone-400 dark:text-stone-500">
            {t("builder.alsoAccept")}: {q.accept.join(", ")}
          </p>
        )}
        {game.revealed && (
          <p className="mt-3 text-sm font-medium text-emerald-600 dark:text-emerald-400">
            {t("play.typeCorrectCount", { n: correctCount })}
          </p>
        )}
        {game.revealed && graded.length > 0 && (
          <div className="mx-auto mt-4 max-w-md space-y-1.5 text-left">
            {graded.map((x) => (
              <div
                key={x.p.id}
                className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-sm ${
                  x.ok
                    ? "border-emerald-300 bg-emerald-50 dark:border-emerald-500/40 dark:bg-emerald-500/10"
                    : "border-stone-200 bg-white dark:border-stone-800 dark:bg-stone-900"
                }`}
              >
                <span className="flex min-w-0 items-center gap-2 font-medium">
                  <Avatar color={colorFor(x.p, x.i)} emoji={x.p.emoji} name={x.p.name} size={22} />
                  <span className="shrink-0">{x.p.name}</span>
                  <span className="min-w-0 truncate text-stone-400">“{x.g}”</span>
                </span>
                {x.ok ? (
                  <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                    <Check size={14} /> {t("play.typeGotIt")}
                  </span>
                ) : (
                  <span className="shrink-0 text-xs text-stone-400 dark:text-stone-500">{t("play.typeMissed")}</span>
                )}
              </div>
            ))}
          </div>
        )}
        {game.revealed && <div className="mt-6">{NextBtn}</div>}
      </div>
    );
  }

  if (round.type === "spectrum") {
    const answersByEntity = collectedAnswers();
    const answered = Object.values(answersByEntity).filter((v) => Number.isFinite(+v)).length;
    const scored = game.players
      .map((p, i) => ({ p, i, g: +answersByEntity[p.id] }))
      .filter((x) => Number.isFinite(x.g))
      .map((x) => ({ ...x, pts: spectrumScore(x.g, q.target, q.points, q.band) }))
      .sort((a, b) => b.pts - a.pts || Math.abs(a.g - q.target) - Math.abs(b.g - q.target));
    const marks = scored.map((x) => ({ value: x.g, color: colorFor(x.p, x.i), label: x.p.name }));
    const scorers = scored.filter((x) => x.pts > 0).length;
    body = (
      <div className="text-center">
        {Progress}
        {TimerPill}
        <h2 className="mx-auto max-w-2xl text-2xl font-bold leading-snug tracking-tight md:text-4xl">{q.q}</h2>
        {(buzzerOn || reviewing) && !game.revealed && (
          <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-violet-50 px-3 py-1 text-sm text-violet-700 dark:bg-violet-500/10 dark:text-violet-300">
            <Radio size={14} /> {t("play.answersIn", { n: answered, total: game.players.length })}
          </p>
        )}
        <div className="mt-8">
          <SpectrumBar
            left={q.left}
            right={q.right}
            target={game.revealed ? q.target : null}
            band={q.band}
            marks={game.revealed ? marks : []}
            revealed={game.revealed}
          />
        </div>
        <div className="mt-6">
          {game.revealed ? (
            <>
              <p className="qn-pop text-lg font-semibold text-violet-600 dark:text-violet-400">
                {t("play.spectrumTargetAt", { n: q.target })} · {t("play.spectrumScorers", { n: scorers })}
              </p>
              {scored.length > 0 && (
                <div className="mx-auto mt-4 max-w-md space-y-1.5 text-left">
                  {scored.map((x) => (
                    <div
                      key={x.p.id}
                      className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-sm ${
                        x.pts > 0
                          ? "border-emerald-300 bg-emerald-50 dark:border-emerald-500/40 dark:bg-emerald-500/10"
                          : "border-stone-200 bg-white dark:border-stone-800 dark:bg-stone-900"
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-2 font-medium">
                        <Avatar color={colorFor(x.p, x.i)} emoji={x.p.emoji} name={x.p.name} size={22} />
                        <span className="shrink-0">{x.p.name}</span>
                        <span className="text-stone-400">→ {x.g}</span>
                      </span>
                      <span
                        className={`shrink-0 font-semibold tabular-nums ${
                          x.pts > 0 ? "text-emerald-600 dark:text-emerald-400" : "text-stone-400 dark:text-stone-500"
                        }`}
                      >
                        {x.pts > 0 ? `+${x.pts}` : "0"}
                      </span>
                    </div>
                  ))}
                </div>
              )}
              <div className="mt-6">{NextBtn}</div>
            </>
          ) : (
            RevealBtn
          )}
        </div>
      </div>
    );
  }

  if (round.type === "whoknows") {
    const answers = q.answers || [];
    const winner = wk.winnerId ? game.players.find((p) => p.id === wk.winnerId) : null;
    const winnerIdx = winner ? game.players.findIndex((p) => p.id === winner.id) : 0;
    body = (
      <div className="flex h-full min-h-0 flex-col text-center">
        <div className="shrink-0">
          {Progress}
          <h2 className="mx-auto max-w-2xl text-2xl font-bold leading-snug tracking-tight md:text-4xl">{q.q}</h2>
          <p className={`mt-1 text-sm text-stone-400 dark:text-stone-500 ${ON_SCENE}`}>
            {t("play.wkTotal", { n: answers.length })}
          </p>
        </div>

        {wk.phase === "auction" && (
          <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4">
            <p className="text-lg font-semibold">{t("play.wkPickWinner")}</p>
            <div className="flex max-w-2xl flex-wrap justify-center gap-2">
              {game.players.map((p, i) => (
                <button
                  key={p.id}
                  onClick={() => setWk({ ...wk, winnerId: p.id })}
                  className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-medium transition active:scale-95 ${FOCUS} ${
                    wk.winnerId === p.id
                      ? "border-violet-400 bg-violet-50 text-violet-700 dark:border-violet-500/50 dark:bg-violet-500/10 dark:text-violet-300"
                      : "border-stone-200 bg-white text-stone-700 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200"
                  }`}
                >
                  <Avatar color={colorFor(p, i)} emoji={p.emoji} name={p.name} size={20} /> {p.name}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium text-stone-500 dark:text-stone-400">{t("play.wkClaim")}</span>
              <input
                type="number"
                min="1"
                max={Math.max(1, answers.length)}
                value={wk.claimed}
                onChange={(e) =>
                  setWk({
                    ...wk,
                    claimed: Math.max(1, Math.min(Math.max(1, answers.length), Math.floor(+e.target.value || 1))),
                  })
                }
                className="w-20 rounded-xl border border-stone-300 bg-white px-3 py-2 text-center text-lg font-bold dark:border-stone-700 dark:bg-stone-900"
              />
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
                  <Avatar color={colorFor(winner, winnerIdx)} emoji={winner.emoji} name={winner.name} size={22} />
                  {winner.name}
                </span>
              )}
              <span className="text-stone-400">·</span>
              <span className="text-stone-500 dark:text-stone-400">{t("play.wkClaimsN", { n: wk.claimed })}</span>
              {wk.phase === "answering" && (
                <span
                  className={`ml-1 rounded-full px-2.5 py-0.5 font-bold tabular-nums ${
                    wkLeft <= 5
                      ? "bg-red-100 text-red-600 dark:bg-red-500/15 dark:text-red-300"
                      : "bg-stone-100 text-stone-600 dark:bg-stone-800 dark:text-stone-300"
                  }`}
                >
                  {wkLeft <= 0 ? t("play.wkTimeUp") : t("play.wkPerAnswerLeft", { n: wkLeft })}
                </span>
              )}
            </div>

            {/* squares for the claimed answers, filling as the host clicks correct ones */}
            <div className="mt-3 flex shrink-0 flex-wrap justify-center gap-2">
              {Array.from({ length: wk.claimed }).map((_, si) => {
                const pick = wk.picked[si];
                return (
                  <div
                    key={si}
                    className={`flex h-9 min-w-[3rem] items-center justify-center rounded-lg border px-2 text-sm font-semibold ${
                      pick != null
                        ? "border-emerald-400 bg-emerald-50 text-emerald-700 dark:border-emerald-500/50 dark:bg-emerald-500/10 dark:text-emerald-300"
                        : "border-dashed border-stone-300 text-stone-300 dark:border-stone-700 dark:text-stone-600 xmas:bg-white/70 xmas:text-stone-500 xmas:dark:border-stone-500 xmas:dark:bg-stone-900/80 xmas:dark:text-stone-400"
                    }`}
                  >
                    {pick != null ? answers[pick] : si + 1}
                  </div>
                );
              })}
            </div>

            {wk.phase === "done" && (
              <p
                className={`mt-3 shrink-0 text-xl font-bold ${SCENE_PLATE} ${
                  wk.result === "deliver" ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"
                }`}
              >
                {wk.result === "deliver"
                  ? t("play.wkDelivered", { n: wk.claimed })
                  : t("play.wkBust", { n: wk.picked.length })}
              </p>
            )}

            {/* the answer list — the host taps the ones the player gives (answering),
                or reviews which were hit/missed (done + showcase) */}
            {(wk.phase === "answering" || (wk.phase === "done" && wk.showAll)) && (
              <div className="mt-3 min-h-0 flex-1 overflow-y-auto">
                {wk.phase === "answering" && (
                  <p className={`mb-2 text-xs text-stone-400 dark:text-stone-500 ${ON_SCENE}`}>
                    {t("play.wkClickHint")}
                  </p>
                )}
                <div className="mx-auto grid max-w-2xl gap-1.5 text-left sm:grid-cols-2">
                  {answers.map((ans, ai) => {
                    const got = wk.picked.includes(ai);
                    return wk.phase === "answering" ? (
                      <button
                        key={ai}
                        disabled={got}
                        onClick={() => wkPick(ai)}
                        className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-sm transition active:scale-[.99] ${FOCUS} ${
                          got
                            ? "border-emerald-400 bg-emerald-50 text-emerald-700 dark:border-emerald-500/50 dark:bg-emerald-500/10 dark:text-emerald-300"
                            : "border-stone-200 bg-white hover:border-violet-300 dark:border-stone-700 dark:bg-stone-800"
                        }`}
                      >
                        <span>
                          {q.ordered ? `${ai + 1}. ` : ""}
                          {ans}
                        </span>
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
                        <span>
                          {q.ordered ? `${ai + 1}. ` : ""}
                          {ans}
                        </span>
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
                <Button variant="outline" className="px-4 py-2.5" onClick={wkBustNow}>
                  {t("play.wkEndTurn")}
                </Button>
              )}
              {wk.phase === "done" && (
                <Button
                  variant="outline"
                  className="px-4 py-2.5"
                  onClick={() => setWk({ ...wk, showAll: !wk.showAll })}
                >
                  {wk.showAll ? t("play.wkHideAll") : t("play.wkShowAll")}
                </Button>
              )}
              {wk.phase === "done" && NextBtn}
            </div>
          </>
        )}
      </div>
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
      <div className="flex h-full min-h-0 flex-col text-center">
        <div className="shrink-0">
          {Progress}
          <h2 className="mx-auto max-w-2xl text-2xl font-bold leading-snug tracking-tight md:text-4xl">{q.q}</h2>
          {!game.revealed && active && !a.solvedBy && (
            <p className="mt-1 inline-flex items-center gap-2 text-sm font-semibold text-pink-600 dark:text-pink-400">
              <Avatar color={active.color} emoji={active.emoji} name={active.name} size={20} />
              {t("play.anyTurn", { name: active.name })}
            </p>
          )}
          {!game.revealed && guessesLeft != null && (
            <p
              className={`mt-1 text-xs font-medium ${
                guessesLeft <= 2 ? "text-amber-600 dark:text-amber-400" : "text-stone-400 dark:text-stone-500"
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
            <p className="mt-6 text-stone-400 dark:text-stone-500">{t("play.anyNoGuesses")}</p>
          )}
          {game.revealed && q.target?.name && (
            <p className="mt-5 text-2xl font-bold text-pink-600 dark:text-pink-400">
              {a.solvedBy
                ? `${t("play.anySolvedBy", { name: game.players.find((p) => p.id === a.solvedBy)?.name || "" })} `
                : `${t("play.anySecret")}: `}
              {q.target.name}
            </p>
          )}
        </div>

        {/* out of guesses: nobody solved it in the allotted guesses — reveal to end */}
        {outOfGuesses && (
          <p className="mt-3 shrink-0 text-sm font-semibold text-amber-600 dark:text-amber-400">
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
              <Button variant="outline" className="px-4 py-2.5" onClick={revealAnythingle}>
                <Eye size={16} /> {t("play.anyReveal")}
              </Button>
            </>
          )}
          {game.revealed && NextBtn}
        </div>
      </div>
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
      <div className="flex h-full min-h-0 flex-col text-center">
        <div className="shrink-0">
          {Progress}
          {TimerPill}
          <h2 className="mx-auto max-w-2xl text-2xl font-bold leading-snug tracking-tight md:text-4xl">{q.q}</h2>
          <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
            {active && (
              <p className="inline-flex items-center gap-2 text-sm font-semibold text-yellow-600 dark:text-yellow-400">
                <Avatar color={active.color} emoji={active.emoji} name={active.name} size={20} />
                {t("play.anyTurn", { name: active.name })}
              </p>
            )}
            <span className="rounded-full bg-yellow-50 px-3 py-1 text-xs font-medium text-yellow-700 dark:bg-yellow-500/10 dark:text-yellow-300">
              {t("play.topFound", { n: tl.found.length, total: entries.length })}
            </span>
          </div>
          {!game.revealed && (
            <p className={`mt-1 text-xs text-stone-400 dark:text-stone-500 ${ON_SCENE}`}>{t("play.topTapHint")}</p>
          )}
        </div>

        {/* the board — the HOST sees every entry (same trust model as whoknows);
            tap = the active player named it; found slots show the finder */}
        <div className="qn-scroll mx-auto mt-4 w-full max-w-2xl min-h-0 flex-1 overflow-y-auto">
          <div className="grid gap-2 sm:grid-cols-2">
            {entries.map((e, i) => {
              const isFound = foundBy.has(i);
              const finder = isFound ? game.players.find((p) => p.id === foundBy.get(i)) : null;
              const missed = game.revealed && !isFound;
              return (
                <button
                  key={i}
                  disabled={isFound || game.revealed}
                  onClick={() => topHit(i)}
                  className={`flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left text-sm transition ${FOCUS} ${
                    isFound
                      ? "border-yellow-400 bg-yellow-50 dark:border-yellow-500/50 dark:bg-yellow-500/10"
                      : missed
                        ? "border-stone-200 bg-white opacity-60 dark:border-stone-800 dark:bg-stone-900"
                        : "border-stone-200 bg-white hover:border-yellow-400 active:scale-[0.99] dark:border-stone-800 dark:bg-stone-900 dark:hover:border-yellow-500/60"
                  }`}
                >
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-pixel text-[10px] ${
                      isFound
                        ? "bg-yellow-500 text-white"
                        : "bg-stone-100 text-stone-500 dark:bg-stone-700 dark:text-stone-200"
                    }`}
                  >
                    {i + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{e.name || "—"}</span>
                    {e.value && <span className="block truncate text-xs text-stone-400">{e.value}</span>}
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
              <Button variant="outline" className="px-4 py-2.5" onClick={() => revealCurrent(q)}>
                <Eye size={16} /> {t("play.topRevealRest")}
              </Button>
            </>
          )}
          {game.revealed && NextBtn}
        </div>
      </div>
    );
  }

  if (round.type === "map") {
    const hasAnswer = q.lat != null && q.lng != null;
    // Merge host-placed guesses with phone-submitted pins (re-keyed by entity);
    // during a pub-quiz review both come from the locked batch instead.
    const phonePins = reviewing ? {} : buzzerOn ? mapByEntity(room.pins) : {};
    const combined = collectedPins();
    const markers = game.players
      .map((p, i) => {
        const g = combined[p.id];
        return g ? { lat: g.lat, lng: g.lng, color: colorFor(p, i), label: p.name } : null;
      })
      .filter(Boolean);
    const ranked = hasAnswer
      ? game.players
          .map((p, i) => ({ p, i, g: combined[p.id] }))
          .filter((x) => x.g)
          .map((x) => ({ ...x, km: haversineKm(x.g.lat, x.g.lng, q.lat, q.lng) }))
          .sort((a, b) => a.km - b.km)
      : [];

    body = (
      <div className="flex h-full min-h-0 flex-col text-center">
        <div className="shrink-0">
          {Progress}
          {TimerPill}
          <h2 className="mx-auto max-w-2xl text-2xl font-bold leading-snug tracking-tight md:text-4xl">{q.q}</h2>

          {!game.revealed && (
            <div className="mx-auto mt-3 max-w-2xl">
              {(buzzerOn || reviewing) && (
                <p className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-sm text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-300">
                  <Radio size={14} />{" "}
                  {t("play.pinsIn", {
                    n: Object.keys(reviewing ? combined : phonePins).length,
                    total: game.players.length,
                  })}
                </p>
              )}
              <p className="mb-2 text-sm text-stone-500 dark:text-stone-400">
                {guessFor
                  ? t("play.dropPinFor", { name: game.players.find((p) => p.id === guessFor)?.name || "the player" })
                  : t("play.everyoneGuessed")}
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                {game.players.map((p, i) => {
                  const has = !!combined[p.id];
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
                      style={sel ? { backgroundColor: colorFor(p, i) } : undefined}
                    >
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: sel ? "#fff" : colorFor(p, i) }}
                      />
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
                      ? "bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-900"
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
        </div>

        <div className="shrink-0">
          {game.revealed && ranked.length > 0 && (
            <div className="mx-auto mt-3 max-h-[28vh] max-w-md space-y-1.5 overflow-y-auto text-left">
              {ranked.map((x, idx) => (
                <div
                  key={x.p.id}
                  className={`flex items-center justify-between rounded-xl border px-4 py-2.5 text-sm ${
                    idx === 0
                      ? "border-emerald-300 bg-emerald-50 dark:border-emerald-500/40 dark:bg-emerald-500/10"
                      : "border-stone-200 bg-white dark:border-stone-800 dark:bg-stone-900"
                  }`}
                >
                  <span className="flex items-center gap-2 font-medium">
                    <Avatar color={colorFor(x.p, x.i)} emoji={x.p.emoji} name={x.p.name} size={22} />
                    {x.p.name}
                    {idx === 0 && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                        <Target size={12} /> {t("play.closest")}
                      </span>
                    )}
                  </span>
                  <span className="tabular-nums text-stone-500 dark:text-stone-400">{fmtKm(x.km)}</span>
                </div>
              ))}
            </div>
          )}

          <div className="mt-4">
            {game.revealed ? (
              NextBtn
            ) : batched && !reviewing ? (
              RevealBtn
            ) : (
              <Button className="px-6 py-3.5 text-base" onClick={() => revealMap(q)}>
                <MapPin size={18} /> {t("play.revealLocation")}
              </Button>
            )}
          </div>
        </div>
      </div>
    );
  }

  const stageW = pres ? "max-w-7xl" : "max-w-6xl";
  return (
    // Viewport-fit column: header + scroll-free body that flexes to fill, with
    // the scoreboard as a footer. Adapts to phone / tablet / monitor / TV.
    <div className={`flex h-[100dvh] flex-col overflow-hidden ${pres ? "qn-present" : ""}`}>
      <div className={`mx-auto w-full shrink-0 px-4 pt-3 xmas:pt-9 ${stageW}`}>
        {Header}
        {BuzzerBar}
      </div>
      <div
        key={qKey}
        className={`qn-fade-up mx-auto flex w-full min-h-0 flex-1 flex-col overflow-y-auto px-4 ${stageW}`}
      >
        {body}
        {BatchExtras}
      </div>
      {!pres && <div className={`mx-auto w-full shrink-0 px-4 pb-1 ${stageW}`}>{Shortcuts}</div>}
      <ScoreBar
        players={game.players}
        active={scoreActive}
        value={value}
        awarded={game.awarded || {}}
        onAward={toggleAward}
        allowNegative={allowNegative}
        sign={sign}
        onSignChange={setSign}
        fixed={false}
      />
    </div>
  );
}
