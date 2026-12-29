/* ====================================================================
   APP SHELL (routing, persistence)
   --------------------------------------------------------------------
   Coarse hash routing mirrors the current view to window.location.hash
   (#/, #/play, #/setup/<id>, #/builder, #/leaderboard, #/join/<code>, see
   lib/address.js) so a refresh returns to the right place. The host buzzer
   room lives here so both setup and play can drive it, and so do the chats
   of a show, which go on from the studio into the game; phones land
   directly on #/join.
   ==================================================================== */

import { useCallback, useState, useEffect, useRef, lazy, Suspense } from "react";
import { airPage, GUESTS, guestPage, hashFor, parseHash } from "./lib/address.js";
import { loadJSON, saveJSON, removeKey, loadWithLegacy } from "./lib/storage.js";
import { afterShow, clearLeftovers, clearTab, forgetGuests } from "./lib/stream/leftover.js";
import { isSupabaseConfigured, backupQuiz } from "./lib/supabase.js";
import { emitCue } from "./lib/cues.js";
import { beforeForgetting, onForgotten } from "./lib/forget.js";
import { keepUp, startOver } from "./lib/keepUp.js";
import { DEPARTURE } from "./lib/launch.js";
import { readQuiz } from "./lib/readQuiz.js";
import { alwaysMove } from "./lib/still.js";
import { uid, deepClone, str, normalizeQuiz, normalizeGame, nextNonEmpty, summarizeGame } from "./lib/model.js";
import { SAMPLE } from "./data/sampleQuiz.js";
import { NERD_QUIZ } from "./data/nerdQuiz.js";
import { NFL_QUIZ } from "./data/nflQuiz.js";
import { OPEN_STUDIO } from "./data/operator.js";
import { XMAS_QUIZZES } from "./data/xmasQuiz.js";
import { FARM_QUIZZES } from "./data/farmQuiz.js";
import { ON_SCENE, colorAt, emojiAt } from "./components/ui.jsx";
import { Backdrop, Fx } from "./components/kit.jsx";
import { useEdition } from "./components/EditionProvider.jsx";
import ErrorBoundary from "./components/ErrorBoundary.jsx";
import HomeView from "./components/HomeView.jsx";
import LockedLanding from "./components/LockedLanding.jsx";
import Swap from "./components/Swap.jsx";
import { useHostRoom, lastRoom } from "./components/useRoom.js";
import { showWasHere } from "./components/show/useDoor.js";
import { useShow } from "./components/useShow.js";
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
const LegalView = lazy(() => import("./components/LegalView.jsx"));
const AdminView = lazy(() => import("./components/AdminView.jsx"));
// A game for an audience.
const StudioView = lazy(() => import("./components/show/StudioView.jsx"));
const ShowAccount = lazy(() => import("./components/show/ShowAccount.jsx"));
const ShowRoom = lazy(() => import("./components/show/ShowRoom.jsx"));
const ShowGame = lazy(() => import("./components/show/ShowGame.jsx"));

/** Pages that stand alone, for whoever isn't the host: they are there before anything of the host's is loaded. */
const ALONE = {
  join: JoinView,
  present: PresenterView,
  host: HostRemoteView,
  me: StatsView, // player stats, global leaderboard
  // Who runs this app, and what happens to whose data: for everybody, whatever else is going on.
  privacy: LegalView,
  imprint: LegalView,
  seat: lazy(() => import("./components/show/SeatView.jsx")),
  helper: lazy(() => import("./components/show/HelperView.jsx")),
  live: lazy(() => import("./components/show/BroadcastView.jsx")),
  stage: lazy(() => import("./components/show/StagePage.jsx")),
};
/** Pages in a stream. Nothing is to be seen there until there is something to see. */
const ON_AIR = ["live", "stage"];

/** Pages on which nothing is played: those of the host's screen between games, and a guest's until they are in. */
const AT_HOME = ["home", "studio", "setup", "builder", "leaderboard", "admin", "seat"];
/** Those of them on which the players are gathered. */
const GATHERING = ["studio", "setup", "seat"];
/** Pages that are looked at for a long time without anybody touching them. (The phones see to it themselves.) */
const WATCHED = ["studio", "setup", "play", "present", "host", "helper"];

/** Is this a game to come back to? An ended one isn't, but for a show: its winner is still being talked about. */
const isOn = (game) => !!game && (game.stage !== "end" || !!game.show);

function App() {
  // Initialise from the hash so a phone hitting #/join/<code> renders instantly.
  const [view, setView] = useState(() => guestPage() ?? { name: "home" });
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
  // Host surfaces (build / start / host a room, and the studio) are gated behind admin sign-in
  // ONLY when Supabase is configured, and not if whoever runs this site has opened it to everybody
  // (data/operator.js). Unconfigured (offline/LAN) stays fully open, exactly as before — the SDK is
  // tree-shaken out and admin is dormant.
  // The remembered "host without it" choice only counts while the backend is
  // unreachable: once it answers again, the sign-in gate is back in force.
  const backendDown = isSupabaseConfigured && !admin.reachable;
  const mayHost =
    !isSupabaseConfigured || OPEN_STUDIO || (admin.ready && (admin.isAdmin || (backendDown && offlineHost)));

  // The chats of a show: from the studio until it is ended, also while another page is up.
  const onShow = view.name === "studio" || (view.name === "play" && !!game?.show);
  const endShowRef = useRef(null);
  const show = useShow(loaded && mayHost && (onShow || room.sealed), room.buzzFor, {
    signs: [game, view],
    onAbandoned: () => endShowRef.current(),
  });
  // (it lives next to the pages, and these change more often than it has to know)
  const persistRef = useRef(null);
  const changeGame = useCallback((update) => persistRef.current(update), []);
  const takeOff = useRef(null); // the id of a show that starts with the press of a button in the studio
  const [lastOfShow, setLastOfShow] = useState(null); // the game that was over last, as long as the show goes on

  // Phones, TV and host remote wear whatever edition this screen wears.
  const { setEdition: setRoomEdition } = room;
  useEffect(() => setRoomEdition(edition), [edition, setRoomEdition]);

  /* initial load (with migration from the first artifact version's keys) */
  useEffect(() => {
    (async () => {
      const qs = await loadWithLegacy("quizzes", "quiznight-quizzes", []);
      setQuizzes((Array.isArray(qs) ? qs : []).map(normalizeQuiz).filter(Boolean));
      const g = normalizeGame(await loadJSON("game", null));
      const isLongOver = clearLeftovers();
      if (isLongOver) await forgetGuests();
      const tooOld = isLongOver && !!g?.show;
      if (tooOld) removeKey("game");
      setGame(tooOld ? null : g);
      const p = await loadWithLegacy("players", "quiznight-players", ["", ""]);
      if (Array.isArray(p) && p.length) setLastPlayers(p.map((x) => str(x)));
      const lb = await loadJSON("leaderboard", []);
      setLeaderboard(Array.isArray(lb) ? lb : []);
      setOfflineHost((await loadJSON("offlineHost", false)) === true);
      setLoaded(true);
    })();
  }, []);

  const allQuizzes = [
    ...(xmas ? [XMAS_QUIZZES[lang]] : edition === "farm" ? [FARM_QUIZZES[lang]] : []),
    ...[SAMPLE, NERD_QUIZ, NFL_QUIZ, ...quizzes],
  ];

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
  // with a copy of what this tab knows: none of them must become a second host. (A show has a room of its own,
  // which comes back with it: see below, and ShowRoom.)
  const { reopen: reopenRoom, openShow, closeShow } = room;
  useEffect(() => {
    const { seg } = parseHash(window.location.hash);
    if (!loaded || GUESTS.includes(seg)) return;
    const goesOn = seg === "play" && isOn(gameRef.current);
    if (seg === "studio" || (goesOn && gameRef.current.show) || showWasHere()) return;
    reopenRoom(lastRoom({ here: true }) || (goesOn && lastRoom()));
  }, [loaded, reopenRoom]);
  // The room of a show does so on every page of the host's: the viewers and the guests are still there, even if the
  // host was only looking something up.
  useEffect(() => {
    const { seg } = parseHash(window.location.hash);
    if (loaded && mayHost && !GUESTS.includes(seg) && showWasHere()) openShow();
  }, [loaded, mayHost, openShow]);
  // Now it's the living room's turn: the show's room is closed, with everything it knows, and the one that was
  // open here before is back.
  const atHome = view.name === "setup" || (view.name === "play" && !!game && !game.show);
  const showClosed = room.show.state === "closed";
  useEffect(() => {
    if (!loaded || !atHome) return;
    if (!showClosed) closeShow();
    reopenRoom(lastRoom({ here: true }));
  }, [loaded, atHome, showClosed, closeShow, reopenRoom]);

  // "Delete everything" (on the privacy page): an open room lets go first, or it would write itself down again.
  // In a show, everybody hears the goodbye before that: nobody could ever tell them afterwards.
  // If it was pressed in another tab, this one starts anew, because it still knows what is gone.
  const { disable: closeRoom, endShow: endShowRoom } = room;
  useEffect(
    () =>
      beforeForgetting(async () => {
        show?.end();
        await endShowRoom();
        closeRoom();
      }),
    [show, endShowRoom, closeRoom],
  );
  useEffect(() => onForgotten(() => window.location.reload()), []);

  useAwake(WATCHED.includes(view.name));
  useEffect(() => {
    if (view.name !== "play") takeOff.current = null; // (whoever comes back to it later presses the button themselves)
  }, [view.name]);

  // The rounds are stops of a journey; between games the scenery is at the first of them. While the players
  // are gathered, it is where the journey starts.
  useEffect(() => {
    if (AT_HOME.includes(view.name))
      emitCue("here", GATHERING.includes(view.name) ? { n: DEPARTURE } : { n: 0, home: true });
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
      const { seg, arg } = parseHash(window.location.hash);
      const alone = guestPage();
      if (alone) {
        setView(alone);
      } else if (seg === "play") {
        // An ended game is kept in state for the final-scores screen but is no
        // longer "in progress" — match the home screen's resume gating.
        setView(isOn(gameRef.current) ? { name: "play" } : { name: "home" });
      } else if (seg === "setup") {
        const builtIn = [...[XMAS_QUIZZES, FARM_QUIZZES].flatMap(Object.values), SAMPLE, NERD_QUIZ, NFL_QUIZ];
        const quiz = [...builtIn, ...quizzesRef.current].find((q) => q.id === arg);
        setView(quiz ? { name: "setup", quiz } : { name: "home" });
      } else if (["studio", "leaderboard", "admin"].includes(seg)) {
        setView({ name: seg });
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
    const before = gameRef.current;
    const g = typeof next === "function" ? next(before) : next;
    if (g === before) return;
    gameRef.current = g;
    setGame(g);
    // (Another tab has the show: what is saved is its game, and what this tab knows of it is old.)
    if ((g ?? before)?.show && room.show.state === "elsewhere") return;
    if (isOn(g)) saveJSON("game", g);
    else removeKey("game");
  };
  persistRef.current = persistGame;

  /* record finished games into the persistent leaderboard, once each (a show leaves nothing behind) */
  const recordedRef = useRef(null);
  const leaderboardRef = useRef(leaderboard);
  leaderboardRef.current = leaderboard;
  useEffect(() => {
    if (!game || game.show || game.stage !== "end" || recordedRef.current === game.id) return;
    if (nextNonEmpty(game.quiz, 0) === -1) return; // content-less quiz ended at start — not a real game
    recordedRef.current = game.id;
    const rec = { id: game.id, date: new Date().toISOString(), ...summarizeGame(game) };
    const next = [...leaderboardRef.current, rec].slice(-200);
    setLeaderboard(next);
    saveJSON("leaderboard", next);
  }, [game]);

  /** The game of a show that nobody is going to finish any more: what its viewers have bet on it is given back. */
  const giveUp = () => {
    if (game?.show)
      import("./lib/stream/desk.js").then(
        ({ deskOf }) => deskOf().watch(null),
        () => {},
      );
  };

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
   * @param {?object} [asShow] how it is played for an audience: what is settled by the start (`asStarted` in
   *   lib/stream/studio.js), and `rehearsal`
   */
  const startGame = (quiz, players, mode = "solo", asShow = null) => {
    const teams = mode === "teams";
    if (!asShow) {
      giveUp();
      if (!room.enabled) room.disable(); // (so that no room of another evening comes back with this game)
      // Only remember manually-typed solo names — phone players rejoin via the
      // room and teams are session-specific, so persisting them seeds dupes.
      const manualNames = teams ? [] : players.filter((p) => !p.deviceId).map((p) => p.name);
      setLastPlayers(manualNames);
      saveJSON("players", manualNames);
    }
    const ri = nextNonEmpty(quiz, 0);
    const id = uid();
    if (asShow) takeOff.current = id;
    persistGame({
      id,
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
          ...(p.chat ? { chat: p.chat } : {}),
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
      ...(asShow ? { show: { id: uid(), off: [], ...asShow } } : {}),
    });
    go({ name: "play" });
  };

  /** A rehearsal is over, and with it whatever was played in it: the points were made up. */
  const afterRehearsal = () => {
    setLastOfShow((was) => (was?.show.rehearsal ? null : was));
    if (!gameRef.current?.show?.rehearsal) return;
    persistGame(null);
    if (viewRef.current.name === "play") go({ name: "studio" });
  };

  /** The show is over: everybody goes home, and nothing is left of the viewers. */
  const endShow = () => {
    // (how it is set up in another tab that has it is none of our business)
    if (room.show.state !== "elsewhere") show?.set(afterShow(show.get().settings));
    show?.end();
    room.endShow();
    clearTab();
    if (game?.show) persistGame(null);
    setLastOfShow(null);
    go({ name: "home" });
  };
  endShowRef.current = endShow;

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
    // A typing mistake in the title would stand in the picture all evening. (The questions of a running game stay as they are.)
    if (game?.show && game.quiz.id === q.id) persistGame((g) => ({ ...g, quiz: { ...g.quiz, title: q.title } }));
    backupQuiz(q); // mirror every create/edit to the DB backup
    go({ name: "home" });
  };

  /** Open the builder on a fresh quiz seeded from a template (fresh ids). */
  const newFromTemplate = (tpl) => {
    const draft = normalizeQuiz(tpl.quiz);
    if (draft) go({ name: "builder", draft });
  };

  /** Add a quiz out of a file, or out of what an AI has answered. Returns it, or null if there is none in it. */
  const importQuiz = (text) => {
    const { quiz } = readQuiz(text, lang);
    if (!quiz) return null;
    quiz.id = uid();
    quiz.sample = false;
    quiz.title ||= t("builder.untitledQuiz");
    persistQuizzes([...quizzes, quiz]);
    backupQuiz(quiz);
    return quiz;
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

  const Alone = ALONE[view.name];
  if (Alone)
    return (
      <Suspense fallback={ON_AIR.includes(view.name) ? null : loadingFallback}>
        <Alone name={view.name} at={view.at} code={view.code} />
      </Suspense>
    );

  if (!loaded || (isSupabaseConfigured && !admin.ready)) return loadingFallback; // brief: avoids flashing host UI
  if (!mayHost)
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
  // (the chats of a show take a moment longer than this page, and without them it would be a game like any other)
  const Game = !game?.show ? PlayView : show && ShowGame;
  // Its result can be copied until the show is over, and the viewers are thanked for it.
  const ended = game?.show && game.stage === "end" ? game : lastOfShow;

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
              showOpen={room.sealed}
              onStudio={() => go({ name: "studio" })}
              onPlay={(quiz) => go({ name: "setup", quiz })}
              onNew={() => go({ name: "builder", draft: { id: uid(), title: "", rounds: [] } })}
              onTemplate={newFromTemplate}
              onImport={importQuiz}
              onEdit={editQuiz}
              onDuplicate={duplicateQuiz}
              onDelete={(quiz) => persistQuizzes(quizzes.filter((x) => x.id !== quiz.id))}
              onResume={() => {
                if (!game.show) {
                  closeShow();
                  reopenRoom(lastRoom());
                }
                go({ name: "play" });
              }}
              onDiscard={() => {
                giveUp();
                persistGame(null);
              }}
              onLeaderboard={() => go({ name: "leaderboard" })}
              onAdmin={() => go({ name: "admin" })}
            />
          )}

          {view.name === "setup" && (
            <SetupView
              quiz={view.quiz}
              n={allQuizzes.findIndex((q) => q.id === view.quiz.id)}
              game={game}
              defaults={lastPlayers}
              room={room}
              onBack={home}
              onStart={(players, mode) => startGame(view.quiz, players, mode)}
            />
          )}

          {view.name === "studio" &&
            (show ? (
              <StudioView
                quizzes={allQuizzes}
                show={show}
                room={room}
                game={game?.show && game.stage !== "end" ? game : null}
                last={ended}
                account={
                  import.meta.env.VITE_TWITCH_CLIENT_ID ? (
                    <ShowAccount show={show} room={room} quizzes={allQuizzes} />
                  ) : null
                }
                onImport={importQuiz}
                onStart={({ quiz, players, show: asShow }) => startGame(quiz, players, "solo", asShow)}
                onResume={() => go({ name: "play" })}
                onBack={home}
                onEnd={endShow}
              />
            ) : (
              <div className="pt-[42vh]">{loading}</div>
            ))}

          {view.name === "play" &&
            game &&
            (Game ? (
              <Game
                game={game}
                setGame={persistGame}
                room={room}
                {...(game.show ? { show, takeOff: takeOff.current === game.id } : {})}
                onExit={() => {
                  if (game.stage === "end") {
                    if (game.show) setLastOfShow(game);
                    persistGame(null);
                  }
                  go({ name: game.show ? "studio" : "home" });
                }}
              />
            ) : (
              <div className="pt-[42vh]">{loading}</div>
            ))}

          {view.name === "builder" && (
            <Builder initial={view.draft} note={view.note} onSave={saveQuiz} onCancel={home} />
          )}

          {view.name === "leaderboard" && (
            <LeaderboardView results={leaderboard} onBack={home} onClear={clearLeaderboard} />
          )}

          {view.name === "admin" && <AdminView admin={admin} onBack={home} />}
        </Suspense>
      </Swap>
      {show && (
        <Suspense fallback={null}>
          <ShowRoom
            show={show}
            room={room}
            game={game?.show && (game.stage !== "end" || view.name === "play") ? game : null}
            last={ended}
            setGame={changeGame}
            onRehearsed={afterRehearsal}
            quizzes={allQuizzes}
            page={view.name}
          />
        </Suspense>
      )}
    </div>
  );
}

/** What is left of a page in a stream when it breaks: nothing anybody could see. It tries again, since OBS never does. */
function LoadAgain() {
  useEffect(() => startOver(), []);
  return null;
}

/** App entry: the shell wrapped in the error boundary, plus the edition's effects on top. */
export default function Root() {
  const [air] = useState(() => {
    const page = airPage();
    if (page === "live") alwaysMove(); // (before anything is drawn, the effects included)
    if (page) keepUp();
    return page;
  });
  return (
    <ErrorBoundary instead={air ? () => <LoadAgain /> : undefined}>
      <App />
      {/* (the page around the stage's frame has them, for both) */}
      {air !== "stage" && <Fx />}
    </ErrorBoundary>
  );
}
