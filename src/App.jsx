/* ====================================================================
   APP SHELL (routing, persistence, home screen)
   --------------------------------------------------------------------
   Coarse hash routing mirrors the current view to window.location.hash
   (#/, #/play, #/setup/<id>, #/builder, #/leaderboard, #/join/<code>) so
   a refresh returns to the right place. The host buzzer room lives here
   so both setup and play can drive it; phones land directly on #/join.
   ==================================================================== */

import { useState, useEffect, useRef, lazy, Suspense } from "react";
import {
  Play,
  Plus,
  X,
  Pencil,
  Copy,
  Download,
  Upload,
  Trophy,
  LayoutTemplate,
  Sparkles,
  Lock,
  LogIn,
  LogOut,
  ShieldCheck,
  UserPlus,
  LayoutDashboard,
  Loader2,
  CloudOff,
} from "lucide-react";
import { storage, loadJSON, saveJSON, removeKey, loadWithLegacy } from "./lib/storage.js";
import { isSupabaseConfigured, backupQuiz } from "./lib/supabase.js";
import {
  uid,
  deepClone,
  str,
  normalizeQuiz,
  normalizeGame,
  nextNonEmpty,
  countQuestions,
  exportQuiz,
  summarizeGame,
} from "./lib/model.js";
import { SAMPLE } from "./data/sampleQuiz.js";
import { NERD_QUIZ } from "./data/nerdQuiz.js";
import { NFL_QUIZ } from "./data/nflQuiz.js";
import { XMAS_QUIZZES } from "./data/xmasQuiz.js";
import { QUIZ_TEMPLATES, AI_SCHEMA_HELP } from "./data/templates.js";
import {
  FOCUS,
  cardCls,
  inputCls,
  Button,
  IconButton,
  TypeBadge,
  ConfirmDelete,
  ThemeToggle,
  EditionSwitch,
  ON_SCENE,
  colorAt,
  emojiAt,
} from "./components/ui.jsx";
import { SantaHat } from "./components/pixelAvatar.jsx";
import Ornament from "./components/xmas/Ornament.jsx";
import Backdrop from "./components/Backdrop.jsx";
import { XmasFx } from "./components/xmas/extras.jsx";
import { useEdition } from "./components/EditionProvider.jsx";
import { seasonGreeting } from "./lib/edition.js";
import ErrorBoundary from "./components/ErrorBoundary.jsx";
import { useHostRoom, loadSavedRoomCode } from "./components/useRoom.js";
import { useAdmin } from "./components/useAdmin.js";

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
import { useI18n, LanguageToggle } from "./i18n/I18nProvider.jsx";

const APP_VERSION = "1.2.0";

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

const modalWrap = "fixed inset-0 z-40 flex items-end justify-center bg-black/40 p-4 backdrop-blur-sm sm:items-center";
const modalCard =
  "w-full max-w-lg rounded-2xl border border-stone-200 bg-white p-5 text-stone-900 shadow-xl dark:border-stone-800 dark:bg-stone-900 dark:text-stone-100";

/** Pick a whole-quiz starter template, then open it in the builder. */
function TemplateModal({ onClose, onPick, t }) {
  return (
    <div className={modalWrap} onClick={onClose}>
      <div className={modalCard} onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-base font-semibold">
            <LayoutTemplate size={18} /> {t("home.newFromTemplate")}
          </h3>
          <IconButton label={t("common.cancel")} onClick={onClose}>
            <X size={16} />
          </IconButton>
        </div>
        <div className="space-y-2">
          {QUIZ_TEMPLATES.map((tpl) => (
            <button
              key={tpl.key}
              onClick={() => onPick(tpl)}
              className={`block w-full rounded-xl border border-stone-200 px-4 py-3 text-left transition hover:border-indigo-400 hover:bg-indigo-50 dark:border-stone-700 dark:hover:border-indigo-500/50 dark:hover:bg-indigo-500/10 ${FOCUS}`}
            >
              <div className="font-semibold">{tpl.title}</div>
              <div className="text-sm text-stone-400 dark:text-stone-500">
                {t("home.templateRounds", { n: tpl.quiz.rounds.length })}
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Copy a generation prompt for an LLM, then paste the returned JSON to import it. */
function AiModal({ onClose, onImport, t }) {
  const [text, setText] = useState("");
  const [copied, setCopied] = useState(false);
  const [msg, setMsg] = useState(null);
  // Auto-clear the "copied!" flag, cancelling the timer if the modal closes first.
  useEffect(() => {
    if (!copied) return;
    const id = setTimeout(() => setCopied(false), 1500);
    return () => clearTimeout(id);
  }, [copied]);
  // navigator.clipboard only exists in secure contexts (https/localhost); over a
  // plain-http LAN address it's undefined, so fall back to execCommand("copy").
  const copy = async () => {
    let ok = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(AI_SCHEMA_HELP);
        ok = true;
      }
    } catch {
      ok = false;
    }
    if (!ok) {
      try {
        const ta = document.createElement("textarea");
        ta.value = AI_SCHEMA_HELP;
        ta.style.position = "fixed";
        ta.style.top = "-1000px";
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        ok = document.execCommand("copy");
        document.body.removeChild(ta);
      } catch {
        ok = false;
      }
    }
    if (ok) setCopied(true);
  };
  const doImport = () => {
    const title = onImport(text.trim());
    setMsg(title ? { ok: true, text: t("ai.added", { title }) } : { ok: false, text: t("ai.invalid") });
  };
  return (
    <div className={modalWrap} onClick={onClose}>
      <div className={modalCard} onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-base font-semibold">
            <Sparkles size={18} /> {t("ai.title")}
          </h3>
          <IconButton label={t("common.cancel")} onClick={onClose}>
            <X size={16} />
          </IconButton>
        </div>
        <p className="text-sm text-stone-500 dark:text-stone-400">{t("ai.intro")}</p>
        <div className="relative mt-2">
          <textarea
            readOnly
            value={AI_SCHEMA_HELP}
            onFocus={(e) => e.target.select()}
            rows={6}
            className="w-full resize-none rounded-xl bg-stone-100 p-3 pr-20 font-mono text-xs leading-relaxed text-stone-600 focus:outline-none dark:bg-stone-800 dark:text-stone-300"
          />
          <button
            onClick={copy}
            className={`absolute right-2 top-2 rounded-lg bg-white px-2 py-1 text-xs font-medium text-stone-600 shadow-sm transition hover:text-indigo-600 dark:bg-stone-900 dark:text-stone-300 ${FOCUS}`}
          >
            {copied ? t("ai.copied") : t("ai.copyPrompt")}
          </button>
        </div>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t("ai.pastePlaceholder")}
          rows={5}
          className="mt-3 w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm text-stone-900 placeholder-stone-400 focus:border-stone-400 focus:outline-none dark:border-stone-700 dark:bg-stone-800 dark:text-stone-100"
        />
        {msg && (
          <p
            className={`mt-2 text-sm ${msg.ok ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"}`}
          >
            {msg.text}
          </p>
        )}
        <div className="mt-3 flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            {t("common.done")}
          </Button>
          <Button onClick={doImport} disabled={!text.trim()}>
            <Sparkles size={16} /> {t("ai.import")}
          </Button>
        </div>
      </div>
    </div>
  );
}

/**
 * Admin sign-in (email/password) — gates the host surfaces. A first-timer can
 * create the account, then claim the (protected) ultimate-admin slot.
 */
function AdminLoginModal({ admin, onClose, t }) {
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [mode, setMode] = useState("signin"); // "signin" | "signup"
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [needsClaim, setNeedsClaim] = useState(false); // signed in, but not on the allow-list

  const doSignIn = async () => {
    setBusy(true);
    setErr("");
    const res = await admin.signIn(email, pw);
    setBusy(false);
    if (!res.signedIn) return setErr(t("admin.signInFailed"));
    if (res.isAdmin) return onClose();
    setNeedsClaim(true);
  };

  const doSignUp = async () => {
    setBusy(true);
    setErr("");
    const user = await admin.signUp(email, pw);
    if (!user) {
      setBusy(false);
      return setErr(t("admin.signUpFailed"));
    }
    // If email confirmation is off, the account is usable immediately — try to sign in.
    const res = await admin.signIn(email, pw);
    setBusy(false);
    if (!res.signedIn) return setErr(t("admin.checkEmail")); // confirmation required
    if (res.isAdmin) return onClose();
    setNeedsClaim(true);
  };

  const doClaim = async () => {
    setBusy(true);
    setErr("");
    const ok = await admin.claimFirst();
    setBusy(false);
    if (ok) return onClose();
    setErr(t("admin.claimFailed")); // the table already has an admin → ask one of them
  };

  return (
    <div className={modalWrap} onClick={onClose}>
      <div className={modalCard} onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-base font-semibold">
            <ShieldCheck size={18} /> {t("admin.title")}
          </h3>
          <IconButton label={t("common.cancel")} onClick={onClose}>
            <X size={16} />
          </IconButton>
        </div>

        {needsClaim ? (
          <>
            <p className="text-sm text-stone-500 dark:text-stone-400">{t("admin.claimIntro")}</p>
            {err && <p className="mt-2 text-sm text-red-600 dark:text-red-400">{err}</p>}
            <div className="mt-3 flex justify-end gap-2">
              <Button variant="outline" onClick={onClose}>
                {t("common.done")}
              </Button>
              <Button onClick={doClaim} disabled={busy}>
                {busy ? <Loader2 size={16} className="animate-spin" /> : <ShieldCheck size={16} />} {t("admin.claim")}
              </Button>
            </div>
          </>
        ) : (
          <>
            <p className="text-sm text-stone-500 dark:text-stone-400">
              {mode === "signin" ? t("admin.signInIntro") : t("admin.signUpIntro")}
            </p>
            <input
              type="email"
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={t("admin.email")}
              className={`${inputCls} mt-3`}
            />
            <input
              type="password"
              autoComplete={mode === "signin" ? "current-password" : "new-password"}
              value={pw}
              onChange={(e) => setPw(e.target.value)}
              placeholder={t("admin.password")}
              className={`${inputCls} mt-2`}
              onKeyDown={(e) => e.key === "Enter" && (mode === "signin" ? doSignIn() : doSignUp())}
            />
            {err && <p className="mt-2 text-sm text-red-600 dark:text-red-400">{err}</p>}
            <div className="mt-3 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  setMode(mode === "signin" ? "signup" : "signin");
                  setErr("");
                }}
                className={`text-sm text-stone-500 underline-offset-2 hover:underline dark:text-stone-400 ${FOCUS}`}
              >
                {mode === "signin" ? t("admin.toSignUp") : t("admin.toSignIn")}
              </button>
              <Button onClick={mode === "signin" ? doSignIn : doSignUp} disabled={busy || !email || !pw}>
                {busy ? <Loader2 size={16} className="animate-spin" /> : <LogIn size={16} />}{" "}
                {mode === "signin" ? t("admin.signIn") : t("admin.signUp")}
              </Button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/** Admin-only: add another person to the admin allow-list by their (already signed-up) email. */
function AdminGrantModal({ admin, onClose, t }) {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const doGrant = async () => {
    setBusy(true);
    setMsg(null);
    const ok = await admin.grantAdmin(email);
    setBusy(false);
    setMsg(ok ? { ok: true, text: t("admin.granted", { email }) } : { ok: false, text: t("admin.grantFailed") });
    if (ok) setEmail("");
  };
  return (
    <div className={modalWrap} onClick={onClose}>
      <div className={modalCard} onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-base font-semibold">
            <UserPlus size={18} /> {t("admin.addTitle")}
          </h3>
          <IconButton label={t("common.cancel")} onClick={onClose}>
            <X size={16} />
          </IconButton>
        </div>
        <p className="text-sm text-stone-500 dark:text-stone-400">{t("admin.addIntro")}</p>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder={t("admin.email")}
          className={`${inputCls} mt-3`}
          onKeyDown={(e) => e.key === "Enter" && email && doGrant()}
        />
        {msg && (
          <p
            className={`mt-2 text-sm ${msg.ok ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"}`}
          >
            {msg.text}
          </p>
        )}
        <div className="mt-3 flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            {t("common.done")}
          </Button>
          <Button onClick={doGrant} disabled={busy || !email}>
            {busy ? <Loader2 size={16} className="animate-spin" /> : <UserPlus size={16} />} {t("admin.add")}
          </Button>
        </div>
      </div>
    </div>
  );
}

/** The app's name as a headline, `px` tall. In the Christmas Edition the Q wears a Santa hat. */
function Wordmark({ px }) {
  const { t } = useI18n();
  const { xmas } = useEdition();
  return (
    <>
      <h1 className="font-bold leading-none tracking-tight" style={{ fontSize: px }}>
        <span className="relative">
          Q
          {xmas && (
            <span aria-hidden className="absolute" style={{ left: px * -0.08, top: px * 0.12 }}>
              <SantaHat size={px * 0.78} />
            </span>
          )}
        </span>
        uiz Night<span className="text-indigo-600 dark:text-indigo-400">.</span>
      </h1>
      {xmas && (
        <p className="mt-2 font-pixel text-[10px] uppercase text-red-700 dark:text-amber-300">{t("xmas.edition")}</p>
      )}
    </>
  );
}

/** The countdown to Christmas Eve, or a greeting on the holidays. */
function SeasonGreeting() {
  const { t } = useI18n();
  const { xmas } = useEdition();
  const greeting = xmas && seasonGreeting();
  if (!greeting) return null;
  return (
    <p className="mt-4 inline-flex items-center gap-2.5 rounded-lg bg-white/80 px-3 py-2 text-sm font-semibold text-red-800 shadow-sm dark:bg-stone-900/80 dark:text-amber-200">
      <Ornament name="holly" size={14} />
      {t(greeting.key, greeting.vars)}
    </p>
  );
}

/**
 * Player-facing landing shown when Supabase is configured but the visitor isn't a
 * signed-in admin. With the backend unreachable, sign-in can't succeed, so the
 * host gets a way past it (`onHostOffline`) instead of a dead end.
 */
function LockedLanding({ onSignIn, onHostOffline, t }) {
  return (
    <div className="qn-app-bg min-h-screen font-sans text-stone-900 antialiased transition-colors dark:text-stone-100">
      <Backdrop />
      <div className="fixed right-4 top-4 flex items-center gap-1">
        <LanguageToggle />
        <ThemeToggle />
      </div>
      <div className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center px-6 text-center">
        <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400">
          <Lock size={28} />
        </div>
        <Wordmark px={30} />
        <p className="mt-3 text-stone-500 dark:text-stone-400">{t("admin.lockedBody")}</p>
        {onHostOffline ? (
          <div className="mt-6 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-left dark:border-amber-500/40 dark:bg-amber-500/10">
            <p className="flex items-center gap-2 text-sm font-semibold text-amber-800 dark:text-amber-200">
              <CloudOff size={16} className="shrink-0" /> {t("admin.offlineTitle")}
            </p>
            <p className="mt-1 text-sm text-amber-900/80 dark:text-amber-100/70">{t("admin.offlineBody")}</p>
            <Button className="mt-3 w-full" onClick={onHostOffline}>
              <Play size={16} /> {t("admin.hostOffline")}
            </Button>
          </div>
        ) : (
          <Button variant="outline" className="mt-6" onClick={onSignIn}>
            <LogIn size={16} /> {t("admin.hostSignIn")}
          </Button>
        )}
        <EditionSwitch className="mt-8" />
      </div>
    </div>
  );
}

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
  const [importError, setImportError] = useState("");
  const [tplOpen, setTplOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [adminLoginOpen, setAdminLoginOpen] = useState(false);
  const [grantOpen, setGrantOpen] = useState(false);
  const [offlineHost, setOfflineHost] = useState(false); // chose to host without the player database
  const fileRef = useRef(null);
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

  // After a host reload mid-game, re-open the SAME room code so phones that cached it
  // reconnect (their scoring is re-linked by the persisted deviceId) instead of being
  // stranded on a dead room. Only when a game is still in progress and a room was open.
  useEffect(() => {
    if (!loaded || room.enabled) return;
    const g = gameRef.current;
    const saved = loadSavedRoomCode();
    if (g && g.stage !== "end" && saved) room.enable(saved);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded]);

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
          emoji: p.emoji || emojiAt(i, xmas),
          ...(p.profileId ? { profileId: p.profileId } : {}),
        };
        if (deviceIds.length) base.deviceIds = deviceIds;
        if (p.members) base.members = p.members;
        return base;
      }),
      ri: Math.max(ri, 0),
      qi: 0,
      stage: ri === -1 ? "end" : "intro",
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

  const handleImportFile = (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const quiz = normalizeQuiz(parsed?.quiz ?? parsed);
        if (!quiz || !quiz.rounds.length) throw new Error("invalid");
        quiz.id = uid();
        quiz.sample = false;
        persistQuizzes([...quizzes, quiz]);
        backupQuiz(quiz);
        setImportError("");
      } catch {
        setImportError(t("home.importError"));
        setTimeout(() => setImportError(""), 5000);
      }
    };
    reader.readAsText(file);
  };

  /** Open the builder on a fresh quiz seeded from a template (fresh ids). */
  const newFromTemplate = (tpl) => {
    const draft = normalizeQuiz(tpl.quiz);
    setTplOpen(false);
    if (draft) go({ name: "builder", draft });
  };

  /** Import an AI-pasted quiz JSON (same path as a file import). Returns the title or null. */
  const importAiJson = (text) => {
    try {
      const parsed = JSON.parse(text);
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

  const loadingFallback = (
    <div className="qn-app-bg flex min-h-screen items-center justify-center font-sans text-stone-400 dark:text-stone-500">
      <Backdrop />
      {t("home.loading")}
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
      <>
        <LockedLanding
          onSignIn={() => setAdminLoginOpen(true)}
          onHostOffline={
            backendDown
              ? () => {
                  setOfflineHost(true);
                  saveJSON("offlineHost", true);
                }
              : null
          }
          t={t}
        />
        {adminLoginOpen && <AdminLoginModal admin={admin} onClose={() => setAdminLoginOpen(false)} t={t} />}
      </>
    );

  return (
    <div className="qn-app-bg min-h-screen font-sans text-stone-900 antialiased transition-colors dark:text-stone-100">
      <Backdrop />
      {view.name === "home" && (
        <div className="mx-auto max-w-2xl px-6 pb-16 pt-12">
          <div className="flex items-start justify-between">
            <div>
              <Wordmark px={48} />
              <p className="mt-2 text-stone-500 dark:text-stone-400">{t("home.tagline")}</p>
              <SeasonGreeting />
            </div>
            <div className="flex items-center gap-1">
              <IconButton label={t("home.leaderboard")} onClick={() => go({ name: "leaderboard" })}>
                <Trophy size={18} />
              </IconButton>
              {admin.isAdmin && (
                <>
                  <IconButton label={t("admin.consoleTitle")} onClick={() => go({ name: "admin" })}>
                    <LayoutDashboard size={18} />
                  </IconButton>
                  <IconButton label={t("admin.addTitle")} onClick={() => setGrantOpen(true)}>
                    <UserPlus size={18} />
                  </IconButton>
                  <IconButton label={t("admin.signOut")} onClick={() => admin.signOut()}>
                    <LogOut size={18} />
                  </IconButton>
                </>
              )}
              <LanguageToggle />
              <ThemeToggle />
            </div>
          </div>
          <EditionSwitch className="mt-5" />

          {game && game.stage !== "end" && (
            <div className="mt-8 flex items-center justify-between rounded-2xl border border-indigo-200 bg-indigo-50 px-5 py-4 dark:border-indigo-500/30 dark:bg-indigo-500/10">
              <div>
                <p className="text-sm font-semibold text-indigo-700 dark:text-indigo-300">{t("home.gameInProgress")}</p>
                <p className="text-sm text-indigo-900/70 dark:text-indigo-200/70">
                  {t("home.roundOf", { title: game.quiz.title, n: game.ri + 1, total: game.quiz.rounds.length })}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="accent" className="px-4 py-2" onClick={() => go({ name: "play" })}>
                  <Play size={15} /> {t("home.resume")}
                </Button>
                <IconButton
                  label={t("home.discard")}
                  className="text-indigo-400 hover:text-red-600"
                  onClick={() => persistGame(null)}
                >
                  <X size={16} />
                </IconButton>
              </div>
            </div>
          )}

          <div className="mt-10 flex items-center justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-stone-400 dark:text-stone-500">
              {t("home.quizzes")}
            </h2>
            <button
              onClick={() => fileRef.current?.click()}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-medium text-stone-500 transition hover:bg-stone-100 dark:hover:bg-stone-800 ${FOCUS}`}
            >
              <Upload size={15} /> {t("home.import")}
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={handleImportFile}
            />
          </div>
          {importError && (
            <p className="mt-2 rounded-xl bg-red-50 px-4 py-2 text-sm text-red-600 dark:bg-red-500/10 dark:text-red-400">
              {importError}
            </p>
          )}

          <div className="mt-3 space-y-3">
            {allQuizzes.map((q) => (
              <div key={q.id} className={`${cardCls} p-5 shadow-sm`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="truncate text-lg font-semibold">{q.title}</h3>
                    <p className="mt-0.5 text-sm text-stone-400 dark:text-stone-500">
                      {t("home.roundsQuestions", { rounds: q.rounds.length, questions: countQuestions(q) })}
                      {q.sample ? t("home.sampleSuffix") : ""}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {q.rounds.map((r) => (
                        <TypeBadge key={r.id} type={r.type} />
                      ))}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <IconButton label={t("home.editQuiz")} onClick={() => editQuiz(q)}>
                      <Pencil size={15} />
                    </IconButton>
                    <IconButton label={t("home.duplicateQuiz")} onClick={() => duplicateQuiz(q)}>
                      <Copy size={15} />
                    </IconButton>
                    <IconButton label={t("home.exportQuiz")} onClick={() => exportQuiz(q)}>
                      <Download size={15} />
                    </IconButton>
                    {!q.sample && (
                      <ConfirmDelete
                        label={t("home.deleteQuiz")}
                        onConfirm={() => persistQuizzes(quizzes.filter((x) => x.id !== q.id))}
                      />
                    )}
                  </div>
                </div>
                <Button className="mt-4 px-5 py-2.5" onClick={() => go({ name: "setup", quiz: q })}>
                  <Play size={15} /> {t("home.play")}
                </Button>
              </div>
            ))}
            <button
              onClick={() => go({ name: "builder", draft: { id: uid(), title: "", rounds: [] } })}
              className={`flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-stone-300 px-4 py-5 font-medium text-stone-500 transition hover:border-stone-400 hover:text-stone-700 dark:border-stone-700 dark:text-stone-400 dark:hover:border-stone-600 dark:hover:text-stone-200 xmas:bg-white/60 xmas:dark:bg-stone-900/70 ${FOCUS}`}
            >
              <Plus size={18} /> {t("home.newQuiz")}
            </button>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button variant="outline" className="flex-1" onClick={() => setTplOpen(true)}>
                <LayoutTemplate size={16} /> {t("home.newFromTemplate")}
              </Button>
              <Button variant="outline" className="flex-1" onClick={() => setAiOpen(true)}>
                <Sparkles size={16} /> {t("home.createWithAi")}
              </Button>
            </div>
          </div>

          <p className={`mt-10 text-center text-xs text-stone-300 dark:text-stone-600 ${ON_SCENE}`}>
            v{APP_VERSION} · {storage.name === "claude" && t("home.storageClaude")}
            {storage.name === "local" && t("home.storageLocal")}
            {storage.name === "memory" && <span className="font-medium text-amber-500">{t("home.storageMemory")}</span>}
            {admin.isAdmin && admin.email && <> · {t("admin.signedInAs", { email: admin.email })}</>}
            {backendDown && !admin.isAdmin && <> · {t("admin.offlineNote")}</>}
          </p>

          {tplOpen && <TemplateModal onClose={() => setTplOpen(false)} onPick={newFromTemplate} t={t} />}
          {aiOpen && <AiModal onClose={() => setAiOpen(false)} onImport={importAiJson} t={t} />}
          {grantOpen && <AdminGrantModal admin={admin} onClose={() => setGrantOpen(false)} t={t} />}
        </div>
      )}

      {view.name !== "home" && (
        <Suspense fallback={loadingFallback}>
          {view.name === "setup" && (
            <SetupView
              quiz={view.quiz}
              defaults={lastPlayers}
              room={room}
              onBack={() => go({ name: "home" })}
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
                go({ name: "home" });
              }}
            />
          )}

          {view.name === "builder" && (
            <Builder initial={view.draft} note={view.note} onSave={saveQuiz} onCancel={() => go({ name: "home" })} />
          )}

          {view.name === "leaderboard" && (
            <LeaderboardView results={leaderboard} onBack={() => go({ name: "home" })} onClear={clearLeaderboard} />
          )}

          {view.name === "admin" && <AdminView admin={admin} onBack={() => go({ name: "home" })} />}
        </Suspense>
      )}
    </div>
  );
}

/** App entry: the shell wrapped in the error boundary, plus the edition's effects on top. */
export default function Root() {
  const { xmas } = useEdition();
  return (
    <ErrorBoundary>
      <App />
      {xmas && <XmasFx />}
    </ErrorBoundary>
  );
}
