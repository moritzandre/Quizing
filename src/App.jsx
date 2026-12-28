/* ====================================================================
   APP SHELL (routing, persistence)
   --------------------------------------------------------------------
   Coarse hash routing mirrors the current view to window.location.hash
   (#/, #/play, #/setup/<id>, #/builder, #/leaderboard, #/join/<code>) so
   a refresh returns to the right place. The host buzzer room lives here
   so both setup and play can drive it; phones land directly on #/join.
   ==================================================================== */

import { useState, useEffect, useRef, lazy, Suspense } from "react";
import { loadJSON, saveJSON, removeKey, loadWithLegacy } from "./lib/storage.js";
import { isSupabaseConfigured, backupQuiz } from "./lib/supabase.js";
import { emitCue } from "./lib/cues.js";
import { DEPARTURE } from "./lib/launch.js";
import { uid, deepClone, str, normalizeQuiz, normalizeGame, nextNonEmpty, summarizeGame } from "./lib/model.js";
import { SAMPLE } from "./data/sampleQuiz.js";
import { NERD_QUIZ } from "./data/nerdQuiz.js";
import { NFL_QUIZ } from "./data/nflQuiz.js";
import { XMAS_QUIZZES } from "./data/xmasQuiz.js";
import { ON_SCENE, colorAt, emojiAt } from "./components/ui.jsx";
import { Backdrop, Fx } from "./components/kit.jsx";
import { useEdition } from "./components/EditionProvider.jsx";
import ErrorBoundary from "./components/ErrorBoundary.jsx";
import HomeView from "./components/HomeView.jsx";
import LockedLanding from "./components/LockedLanding.jsx";
import Swap from "./components/Swap.jsx";
import { useHostRoom, lastRoom } from "./components/useRoom.js";
import { useAdmin } from "./components/useAdmin.js";
import { useAwake } from "./components/useAwake.js";
import { useI18n } from "./i18n/I18nProvider.jsx";

// Lazy-loaded so the heavy libraries they pull in (Leaflet, the YouTube/canvas
// players, mqtt, qrcode, the builder) aren't in the initial home-screen bundle.
const PlayView = lazy(() => import("./components/PlayView.jsx"));
const SetupView = lazy(() => import("./components/SetupView.jsx"));
const Builder = lazy(() => import("./components/Builder.jsx"));
const JoinView = lazy(() => import("./components/JoinView.jsx"));
const PresenterView = lazy(() => import("./components/PresenterView.jsx"));
const HostRemoteView = lazy(() => import("./components/HostRemoteView.jsx"));
const LeaderboardView = lazy(() => import("./components/LeaderboardView.jsx"));
const StatsView = lazy(() => import("./components/StatsView.jsx"));
const AdminView = lazy(() => import("./components/AdminView.jsx"));

/** The pages of the host's screen between games. */
const AT_HOME = ["home", "setup", "builder", "leaderboard", "admin"];
/** Pages for other devices. They can be open in this very browser (the TV has a window), but are never the host. */
const GUESTS = ["join", "present", "host"];
/** Pages that are looked at for a long time without anybody touching them. (The phones see to it themselves.) */
const WATCHED = ["setup", "play", "present", "host"];

const hashFor = (v) => {
  if (v.name === "play") return "#/play";
  if (v.name === "setup") return `#/setup/${v.quiz.id}`;
  if (v.name === "builder") return "#/builder";
  if (v.name === "leaderboard") return "#/leaderboard";
  if (v.name === "join") return `#/join/${v.code}`;
  if (v.name === "present") return `#/present/${v.code}`;
  if (v.name === "host") return `#/host/${v.code}`;
  if (v.name === "me") return "#/me";
  if (v.name === "admin") return "#/admin";
  return "#/";
};

const parseHash = () => {
  const [seg, arg] = window.location.hash.replace(/^#\/?/, "").split("/");
  return { seg, arg };
};

function App() {
  // Initialise from the hash so a phone hitting #/join/<code> renders instantly.
  const [view, setView] = useState(() => {
    const { seg, arg } = parseHash();
    if (seg === "join" && arg) return { name: "join", code: arg };
    if (seg === "present" && arg) return { name: "present", code: arg };
    if (seg === "host" && arg) return { name: "host", code: arg };
    if (seg === "me") return { name: "me" };
    return { name: "home" };
  });
  const [quizzes, setQuizzes] = useState([]);
  const [game, setGame] = useState(null);
  const [lastPlayers, setLastPlayers] = useState(["", ""]);
  const [leaderboard, setLeaderboard] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [offlineHost, setOfflineHost] = useState(false); // chose to host without the player database
  const { t, lang } = useI18n();
  const { edition, xmas } = useEdition();

  const room = useHostRoom();
  const admin = useAdmin();

  // Phones, TV and host remote wear whatever edition this screen wears.
  const { setEdition: setRoomEdition } = room;
  useEffect(() => setRoomEdition(edition), [edition, setRoomEdition]);

  /* initial load (with migration from the first artifact version's keys) */
  useEffect(() => {
    (async () => {
      const qs = await loadWithLegacy("quizzes", "quiznight-quizzes", []);
      setQuizzes((Array.isArray(qs) ? qs : []).map(normalizeQuiz).filter(Boolean));
      const g = await loadJSON("game", null);
      setGame(normalizeGame(g));
      const p = await loadWithLegacy("players", "quiznight-players", ["", ""]);
      if (Array.isArray(p) && p.length) setLastPlayers(p.map((x) => str(x)));
      const lb = await loadJSON("leaderboard", []);
      setLeaderboard(Array.isArray(lb) ? lb : []);
      setOfflineHost((await loadJSON("offlineHost", false)) === true);
      setLoaded(true);
    })();
  }, []);

  const allQuizzes = [...(xmas ? [XMAS_QUIZZES[lang]] : []), SAMPLE, NERD_QUIZ, NFL_QUIZ, ...quizzes];

  /* refs so the hash resolver reads the latest data without re-subscribing */
  const gameRef = useRef(game);
  const quizzesRef = useRef(quizzes);
  const viewRef = useRef(view);
  gameRef.current = game;
  quizzesRef.current = quizzes;
  viewRef.current = view;

  // The page was loaded again: the room comes back under the same code, and with it everybody's phone (their
  // scores are bound to the deviceId). If this very tab had it open, it does so in any case; otherwise only
  // along with its game. Every other tab of this browser knows both as well, and the TV's window even starts
  // with a copy of what this tab knows: none of them must become a second host.
  const { reopen: reopenRoom } = room;
  useEffect(() => {
    const { seg } = parseHash();
    if (!loaded || GUESTS.includes(seg)) return;
    const goesOn = seg === "play" && gameRef.current && gameRef.current.stage !== "end";
    reopenRoom(lastRoom({ here: true }) || (goesOn && lastRoom()));
  }, [loaded, reopenRoom]);

  useAwake(WATCHED.includes(view.name));

  // The rounds are stops of a journey; between games the scenery is at the first of them. While the players
  // are gathered, it is where the journey starts.
  useEffect(() => {
    if (AT_HOME.includes(view.name)) emitCue("here", view.name === "setup" ? { n: DEPARTURE } : { n: 0, home: true });
  }, [view.name]);
  /* navigate: update view state and mirror it to the hash */
  const go = (v) => {
    setView(v);
    const target = hashFor(v);
    if (window.location.hash !== target) window.location.hash = target;
  };

  /* resolve the URL hash to a view (initial load + back/forward) */
  useEffect(() => {
    if (!loaded) return;
    const resolve = () => {
      const { seg, arg } = parseHash();
      if (seg === "join" && arg) {
        setView({ name: "join", code: arg });
      } else if (seg === "present" && arg) {
        setView({ name: "present", code: arg });
      } else if (seg === "host" && arg) {
        setView({ name: "host", code: arg });
      } else if (seg === "me") {
        setView({ name: "me" });
      } else if (seg === "play") {
        // An ended game is kept in state for the final-scores screen but is no
        // longer "in progress" — match the home screen's resume gating.
        setView(gameRef.current && gameRef.current.stage !== "end" ? { name: "play" } : { name: "home" });
      } else if (seg === "setup") {
        const builtIn = [...Object.values(XMAS_QUIZZES), SAMPLE, NERD_QUIZ, NFL_QUIZ];
        const quiz = [...builtIn, ...quizzesRef.current].find((q) => q.id === arg);
        setView(quiz ? { name: "setup", quiz } : { name: "home" });
      } else if (seg === "leaderboard") {
        setView({ name: "leaderboard" });
      } else if (seg === "admin") {
        setView({ name: "admin" });
      } else if (seg === "builder") {
        if (viewRef.current.name === "builder") return; // keep the live draft
        if (window.location.hash !== "#/") window.history.replaceState(null, "", "#/");
        setView({ name: "home" });
      } else {
        setView({ name: "home" });
      }
    };
    resolve();
    window.addEventListener("hashchange", resolve);
    return () => window.removeEventListener("hashchange", resolve);
  }, [loaded]);

  const persistQuizzes = (list) => {
    setQuizzes(list);
    saveJSON("quizzes", list);
  };
  const persistGame = (next) => {
    // PlayView also passes updater functions. They are resolved right here, because
    // the game itself has to be saved (a function would be stored as nothing, and a
    // reload would lose the game) and because a quick second tap builds on the first.
    const g = typeof next === "function" ? next(gameRef.current) : next;
    gameRef.current = g;
    setGame(g);
    if (g && g.stage !== "end") saveJSON("game", g);
    else removeKey("game");
  };

  /* record finished games into the persistent leaderboard, once each */
  const recordedRef = useRef(null);
  const leaderboardRef = useRef(leaderboard);
  leaderboardRef.current = leaderboard;
  useEffect(() => {
    if (!game || game.stage !== "end" || recordedRef.current === game.id) return;
    if (nextNonEmpty(game.quiz, 0) === -1) return; // content-less quiz ended at start — not a real game
    recordedRef.current = game.id;
    const rec = { id: game.id, date: new Date().toISOString(), ...summarizeGame(game) };
    const next = [...leaderboardRef.current, rec].slice(-200);
    setLeaderboard(next);
    saveJSON("leaderboard", next);
  }, [game]);

  const clearLeaderboard = () => {
    setLeaderboard([]);
    removeKey("leaderboard");
  };

  /**
   * Start a game. In solo mode `players` is a list of { name, deviceId? } and
   * each entry is one scoring entity; phone-linked players keep deviceId so
   * buzz/pin/answer events map directly. In team mode each entry is a team
   * { id, name, deviceIds[], members[] } — the team is the scoring entity and
   * every linked phone routes its events to that team.
   *
   * @param {object} quiz
   * @param {Array<object>} players solo players or team descriptors
   * @param {"solo"|"teams"} [mode="solo"]
   */
  const startGame = (quiz, players, mode = "solo") => {
    const teams = mode === "teams";
    if (!room.enabled) room.disable(); // (so that no room of another evening comes back with this game)
    // Only remember manually-typed solo names — phone players rejoin via the
    // room and teams are session-specific, so persisting them seeds dupes.
    const manualNames = teams ? [] : players.filter((p) => !p.deviceId).map((p) => p.name);
    setLastPlayers(manualNames);
    saveJSON("players", manualNames);
    const ri = nextNonEmpty(quiz, 0);
    persistGame({
      id: uid(),
      quiz: deepClone(quiz),
      mode: teams ? "teams" : "solo",
      players: players.map((p, i) => {
        const deviceIds = p.deviceIds || (p.deviceId ? [p.deviceId] : []);
        const base = {
          id: p.id || p.deviceId || uid(),
          name: p.name,
          score: 0,
          color: p.color || colorAt(i),
          emoji: p.emoji || emojiAt(i, edition),
          ...(p.profileId ? { profileId: p.profileId } : {}),
        };
        if (deviceIds.length) base.deviceIds = deviceIds;
        if (p.members) base.members = p.members;
        return base;
      }),
      ri: Math.max(ri, 0),
      qi: 0,
      stage: ri === -1 ? "end" : "start",
      revealed: false,
      hintsShown: 1,
      awarded: {},
      used: {},
      tile: null,
      guesses: {},
    });
    go({ name: "play" });
  };

  const editQuiz = (quiz) => {
    if (quiz.sample) {
      const copy = deepClone(quiz);
      copy.id = uid();
      copy.sample = false;
      copy.title = quiz.title + t("home.copySuffix");
      go({ name: "builder", draft: copy, note: t("builder.sampleNote") });
    } else {
      go({ name: "builder", draft: deepClone(quiz) });
    }
  };

  const duplicateQuiz = (quiz) => {
    const copy = deepClone(quiz);
    copy.id = uid();
    copy.sample = false;
    copy.title = quiz.title + t("home.copySuffix");
    persistQuizzes([...quizzes, copy]);
    backupQuiz(copy); // best-effort DB backup (no-op unless Supabase + admin)
  };

  const saveQuiz = (q) => {
    const exists = quizzes.some((x) => x.id === q.id);
    persistQuizzes(exists ? quizzes.map((x) => (x.id === q.id ? q : x)) : [...quizzes, q]);
    backupQuiz(q); // mirror every create/edit to the DB backup
    go({ name: "home" });
  };

  /** Open the builder on a fresh quiz seeded from a template (fresh ids). */
  const newFromTemplate = (tpl) => {
    const draft = normalizeQuiz(tpl.quiz);
    if (draft) go({ name: "builder", draft });
  };

  /** Add a quiz from its JSON (a file, or what an AI wrote). Returns the title or null. */
  const importQuiz = (json) => {
    try {
      const parsed = JSON.parse(json);
      const quiz = normalizeQuiz(parsed?.quiz ?? parsed);
      if (!quiz || !quiz.rounds.length) return null;
      quiz.id = uid();
      quiz.sample = false;
      persistQuizzes([...quizzes, quiz]);
      backupQuiz(quiz);
      return quiz.title || t("builder.untitledQuiz");
    } catch {
      return null;
    }
  };

  // only if it takes a moment
  const loading = (
    <p className={`qn-arrive ${ON_SCENE}`} style={{ "--after": "0.4s" }}>
      {t("home.loading")}
    </p>
  );
  const loadingFallback = (
    <div className="qn-app-bg flex min-h-screen items-center justify-center font-sans">
      <Backdrop />
      {loading}
    </div>
  );

  // Phone join page — standalone, renders before the data-load gate.
  if (view.name === "join")
    return (
      <Suspense fallback={loadingFallback}>
        <JoinView code={view.code} />
      </Suspense>
    );

  // TV presenter page — standalone, read-only, renders before the data-load gate.
  if (view.name === "present")
    return (
      <Suspense fallback={loadingFallback}>
        <PresenterView code={view.code} />
      </Suspense>
    );

  // Host remote control page — standalone, renders before the data-load gate.
  if (view.name === "host")
    return (
      <Suspense fallback={loadingFallback}>
        <HostRemoteView code={view.code} />
      </Suspense>
    );

  // Player stats / global leaderboard — standalone, renders before the data-load gate.
  if (view.name === "me")
    return (
      <Suspense fallback={loadingFallback}>
        <StatsView />
      </Suspense>
    );

  if (!loaded) return loadingFallback;

  // Host surfaces (build / start / host a room) are gated behind admin sign-in
  // ONLY when Supabase is configured. Unconfigured (offline/LAN) stays fully
  // open, exactly as before — the SDK is tree-shaken out and admin is dormant.
  if (isSupabaseConfigured && !admin.ready) return loadingFallback; // brief: avoids flashing host UI
  // The remembered "host without it" choice only counts while the backend is
  // unreachable: once it answers again, the sign-in gate is back in force.
  const backendDown = isSupabaseConfigured && !admin.reachable;
  if (isSupabaseConfigured && !admin.isAdmin && !(backendDown && offlineHost))
    return (
      <LockedLanding
        admin={admin}
        onHostOffline={
          backendDown
            ? () => {
                setOfflineHost(true);
                saveJSON("offlineHost", true);
              }
            : null
        }
      />
    );

  const home = () => go({ name: "home" });

  return (
    <div className="qn-app-bg min-h-screen font-sans text-stone-900 antialiased transition-colors dark:text-stone-100">
      <Backdrop />
      <Swap page id={view.name} box="min-h-screen overflow-clip" className="origin-[50%_50vh]">
        <Suspense fallback={<div className="pt-[42vh]">{loading}</div>}>
          {view.name === "home" && (
            <HomeView
              quizzes={allQuizzes}
              game={game}
              admin={admin}
              backendDown={backendDown}
              onPlay={(quiz) => go({ name: "setup", quiz })}
              onNew={() => go({ name: "builder", draft: { id: uid(), title: "", rounds: [] } })}
              onTemplate={newFromTemplate}
              onImport={importQuiz}
              onEdit={editQuiz}
              onDuplicate={duplicateQuiz}
              onDelete={(quiz) => persistQuizzes(quizzes.filter((x) => x.id !== quiz.id))}
              onResume={() => {
                reopenRoom(lastRoom());
                go({ name: "play" });
              }}
              onDiscard={() => persistGame(null)}
              onLeaderboard={() => go({ name: "leaderboard" })}
              onAdmin={() => go({ name: "admin" })}
            />
          )}

          {view.name === "setup" && (
            <SetupView
              quiz={view.quiz}
              n={allQuizzes.findIndex((q) => q.id === view.quiz.id)}
              defaults={lastPlayers}
              room={room}
              onBack={home}
              onStart={(players, mode) => startGame(view.quiz, players, mode)}
            />
          )}

          {view.name === "play" && game && (
            <PlayView
              game={game}
              setGame={persistGame}
              room={room}
              onExit={() => {
                if (game.stage === "end") persistGame(null);
                home();
              }}
            />
          )}

          {view.name === "builder" && (
            <Builder initial={view.draft} note={view.note} onSave={saveQuiz} onCancel={home} />
          )}

          {view.name === "leaderboard" && (
            <LeaderboardView results={leaderboard} onBack={home} onClear={clearLeaderboard} />
          )}

          {view.name === "admin" && <AdminView admin={admin} onBack={home} />}
        </Suspense>
      </Swap>
    </div>
  );
}

/** App entry: the shell wrapped in the error boundary, plus the edition's effects on top. */
export default function Root() {
  return (
    <ErrorBoundary>
      <App />
      <Fx />
    </ErrorBoundary>
  );
}
