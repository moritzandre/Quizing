/* ====================================================================
   HOME VIEW — the quizzes to choose from, and every way to a new one
   ==================================================================== */

import { useEffect, useRef, useState } from "react";
import {
  Copy,
  Download,
  LayoutDashboard,
  LayoutTemplate,
  LogOut,
  Pencil,
  Play,
  Plus,
  Sparkles,
  Trophy,
  Upload,
  UserPlus,
  X,
} from "lucide-react";
import { LanguageToggle, useI18n } from "../i18n/I18nProvider.jsx";
import { seasonGreeting } from "../lib/edition.js";
import { countQuestions, exportQuiz } from "../lib/model.js";
import { storage } from "../lib/storage.js";
import { newsOf, readQuiz } from "../lib/readQuiz.js";
import { useEdition } from "./EditionProvider.jsx";
import Glide from "./Glide.jsx";
import { AdminGrantModal, AiModal, TemplateModal } from "./HomeDialogs.jsx";
import LegalLinks from "./LegalLinks.jsx";
import Wordmark from "./Wordmark.jsx";
import { QuizEmblem } from "./kit.jsx";
import StudioEntry from "./show/StudioEntry.jsx";
import {
  Avatar,
  BAR,
  Button,
  ConfirmDelete,
  EditionSwitch,
  FOCUS,
  IconButton,
  ON_SCENE,
  PANE,
  PLATE,
  ThemeToggle,
  TypeBadge,
  cardCls,
  colorAt,
  emojiAt,
} from "./ui.jsx";
import Ornament from "./xmas/Ornament.jsx";

const APP_VERSION = "1.2.0";
const FACES = 6; // of a running game's players, before it says "+3"

/** The countdown to Christmas Eve, or a greeting on the holidays. */
function SeasonGreeting() {
  const { t } = useI18n();
  const { xmas } = useEdition();
  const greeting = xmas && seasonGreeting();
  if (!greeting) return null;
  return (
    <p className="mt-4 flex w-fit items-center gap-2.5 rounded-lg bg-white/80 px-3 py-2 text-sm font-semibold text-red-800 shadow-sm dark:bg-stone-900/80 dark:text-amber-200">
      <Ornament name="holly" size={14} />
      {t(greeting.key, greeting.vars)}
    </p>
  );
}

/** A game that was left before it was over. */
function RunningGame({ game, onResume, onDiscard }) {
  const { t } = useI18n();
  const { edition } = useEdition();
  const more = game.players.length - FACES;
  return (
    <div className="qn-panel qn-arrive mt-6 flex flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl border border-indigo-200 bg-indigo-50 px-5 py-4 shadow-sm dark:border-indigo-500/30 dark:bg-indigo-500/10">
      <div className="min-w-40 flex-1">
        <p className="flex items-center gap-2 text-sm font-semibold text-indigo-700 dark:text-indigo-300">
          <span aria-hidden className="relative flex size-2.5">
            <span className="absolute inset-0 rounded-full bg-emerald-500 motion-safe:animate-ping" />
            <span className="relative size-2.5 rounded-full bg-emerald-500" />
          </span>
          {t("home.gameInProgress")}
        </p>
        <p className="mt-0.5 text-sm text-indigo-900/70 dark:text-indigo-200/80">
          {t("home.roundOf", { title: game.quiz.title, n: game.ri + 1, total: game.quiz.rounds.length })}
        </p>
      </div>
      <div className="flex items-center -space-x-2">
        {game.players.slice(0, FACES).map((p, i) => (
          <Avatar
            key={p.id}
            color={p.color || colorAt(i)}
            emoji={p.emoji || emojiAt(i, edition)}
            name={p.name}
            size={34}
          />
        ))}
        {more > 0 && (
          <span className="pl-3 text-sm font-semibold text-indigo-900/70 dark:text-indigo-200/80">+{more}</span>
        )}
      </div>
      <div className="flex items-center gap-2">
        <Button variant="accent" className="px-4 py-2" onClick={onResume}>
          <Play size={15} /> {t("home.resume")}
        </Button>
        <IconButton label={t("home.discard")} className="hover:text-red-600" onClick={onDiscard}>
          <X size={16} />
        </IconButton>
      </div>
    </div>
  );
}

/** One quiz of the list, `n` = its place in it. */
function QuizCard({ quiz, n, onPlay, onEdit, onDuplicate, onDelete }) {
  const { t } = useI18n();
  return (
    <div
      className={`${cardCls} qn-arrive grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-3 p-4 shadow-sm transition-[translate,box-shadow] duration-300 ease-spring hover:shadow-xl motion-safe:hover:-translate-y-1 sm:grid-cols-[auto_1fr_auto] sm:p-5`}
      style={{ "--i": Math.min(n, 8) }}
    >
      <div className="size-16 self-start sm:size-[86px]">
        <QuizEmblem n={n} />
      </div>
      <div className="min-w-0 self-start">
        <h3 className="line-clamp-2 text-lg font-semibold leading-snug wrap-anywhere">{quiz.title}</h3>
        <p className="mt-0.5 text-sm text-stone-500 dark:text-stone-400">
          {t("home.roundsQuestions", { rounds: quiz.rounds.length, questions: countQuestions(quiz) })}
          {quiz.sample ? t("home.sampleSuffix") : ""}
        </p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {quiz.rounds.map((r) => (
            <TypeBadge key={r.id} type={r.type} />
          ))}
        </div>
      </div>
      <div className="col-span-2 flex flex-row-reverse items-center justify-between gap-3 sm:col-span-1 sm:flex-col sm:items-end sm:self-stretch">
        <div className="flex items-center gap-1 sm:-mr-2 sm:-mt-2">
          <IconButton label={t("home.editQuiz")} onClick={onEdit}>
            <Pencil size={15} />
          </IconButton>
          <IconButton label={t("home.duplicateQuiz")} onClick={onDuplicate}>
            <Copy size={15} />
          </IconButton>
          <IconButton label={t("home.exportQuiz")} onClick={() => exportQuiz(quiz)}>
            <Download size={15} />
          </IconButton>
          {onDelete && <ConfirmDelete label={t("home.deleteQuiz")} onConfirm={onDelete} />}
        </div>
        <Button className="px-5 py-2.5" onClick={onPlay}>
          <Play size={15} /> {t("home.play")}
        </Button>
      </div>
    </div>
  );
}

/**
 * @param {object} props
 * @param {object[]} props.quizzes The built-in ones (`sample`), then the user's own.
 * @param {object|null} props.game The one in progress, if there is one.
 * @param {object} props.admin The useAdmin() handle.
 * @param {boolean} props.backendDown The player database can't be reached.
 * @param {boolean} props.showOpen A streamer's show is open.
 * @param {() => void} props.onStudio Into the studio, where a show is prepared.
 * @param {(text: string) => ?object} props.onImport Returns the new quiz, or null
 *   when the text isn't a quiz.
 */
export default function HomeView({
  quizzes,
  game,
  admin,
  backendDown,
  showOpen,
  onStudio,
  onPlay,
  onNew,
  onTemplate,
  onImport,
  onEdit,
  onDuplicate,
  onDelete,
  onResume,
  onDiscard,
  onLeaderboard,
  onAdmin,
}) {
  const { t, lang } = useI18n();
  const fileRef = useRef(null);
  const [badFile, setBadFile] = useState(""); // what is wrong with it, or missing in it
  const [dialog, setDialog] = useState(null); // "template" | "ai" | "grant"
  const close = () => setDialog(null);

  useEffect(() => {
    if (!badFile) return;
    const id = setTimeout(() => setBadFile(""), 10_000);
    return () => clearTimeout(id);
  }, [badFile]);

  // The next screens are fetched while the host is still choosing.
  useEffect(() => {
    const id = setTimeout(() => {
      import("./SetupView.jsx").catch(() => {});
      import("./PlayView.jsx").catch(() => {});
    }, 1000);
    return () => clearTimeout(id);
  }, []);

  const readFile = (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    file.text().then(
      (text) => setBadFile(onImport(text) ? newsOf(readQuiz(text, lang), t, lang) : t("home.importError")),
      () => setBadFile(t("home.importError")),
    );
  };

  return (
    <>
      <div className={`absolute right-4 top-9 z-10 flex items-center gap-1 p-1 sm:right-6 ${PANE}`}>
        <IconButton label={t("home.leaderboard")} onClick={onLeaderboard}>
          <Trophy size={18} />
        </IconButton>
        {admin.isAdmin && (
          <>
            <IconButton label={t("admin.consoleTitle")} onClick={onAdmin}>
              <LayoutDashboard size={18} />
            </IconButton>
            <IconButton label={t("admin.addTitle")} onClick={() => setDialog("grant")}>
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

      <Glide className="mx-auto max-w-2xl px-6 pb-16 pt-24 lg:pt-16">
        <div>
          <Wordmark className="text-6xl sm:text-7xl" />
          <p className={`mt-4 ${PLATE}`}>{t("home.tagline")}</p>
          <SeasonGreeting />
          <div className="mt-4 flex flex-wrap gap-2">
            <EditionSwitch />
            <StudioEntry showOpen={showOpen} onStudio={onStudio} />
          </div>
        </div>

        {game && game.stage !== "end" && (
          <RunningGame key="game" game={game} onResume={onResume} onDiscard={onDiscard} />
        )}

        <div key="bar" className={`mt-8 ${BAR}`}>
          <h2 className="pl-2 text-xl font-bold">{t("home.quizzes")}</h2>
          <button
            onClick={() => fileRef.current?.click()}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-medium text-stone-600 transition hover:bg-stone-100 active:scale-95 dark:text-stone-300 dark:hover:bg-stone-800 ${FOCUS}`}
          >
            <Upload size={15} /> {t("home.import")}
          </button>
          <input ref={fileRef} type="file" accept=".json,application/json" className="hidden" onChange={readFile} />
        </div>
        {badFile && (
          <p
            key="bad"
            role="alert"
            className="qn-arrive mt-2 rounded-xl bg-red-50 px-4 py-2 text-sm text-red-600 dark:bg-red-500/10 dark:text-red-400"
          >
            {badFile}
          </p>
        )}

        <Glide key="list" className="mt-3 flex flex-col gap-4">
          {quizzes.map((q, i) => (
            <QuizCard
              key={q.id}
              quiz={q}
              n={i}
              onPlay={() => onPlay(q)}
              onEdit={() => onEdit(q)}
              onDuplicate={() => onDuplicate(q)}
              onDelete={q.sample ? null : () => onDelete(q)}
            />
          ))}
        </Glide>

        <div key="new" className="mt-4 space-y-3">
          <button
            onClick={onNew}
            className={`group flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-stone-400 bg-white/85 px-4 py-5 font-semibold text-stone-600 transition hover:border-indigo-500 hover:text-indigo-700 active:scale-[0.99] dark:border-stone-600 dark:bg-stone-900/85 dark:text-stone-300 dark:hover:border-indigo-400 dark:hover:text-white ${FOCUS}`}
          >
            <Plus
              size={18}
              className="transition-transform duration-500 ease-spring motion-safe:group-hover:rotate-180"
            />
            {t("home.newQuiz")}
          </button>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button variant="outline" className="flex-1" onClick={() => setDialog("template")}>
              <LayoutTemplate size={16} /> {t("home.newFromTemplate")}
            </Button>
            <Button variant="outline" className="flex-1" onClick={() => setDialog("ai")}>
              <Sparkles size={16} /> {t("home.createWithAi")}
            </Button>
          </div>
        </div>

        <p key="foot" className={`mt-10 text-center text-xs ${ON_SCENE}`}>
          v{APP_VERSION} · {storage.name === "claude" && t("home.storageClaude")}
          {storage.name === "local" && t("home.storageLocal")}
          {storage.name === "memory" && <span className="font-medium text-amber-500">{t("home.storageMemory")}</span>}
          {admin.isAdmin && admin.email && <> · {t("admin.signedInAs", { email: admin.email })}</>}
          {backendDown && !admin.isAdmin && <> · {t("admin.offlineNote")}</>}
        </p>
        <LegalLinks key="legal" className="mt-2" />
      </Glide>

      {dialog === "template" && <TemplateModal onClose={close} onPick={onTemplate} />}
      {dialog === "ai" && <AiModal onClose={close} onImport={onImport} />}
      {dialog === "grant" && <AdminGrantModal admin={admin} onClose={close} />}
    </>
  );
}
