/* ====================================================================
   HOME DIALOGS — start a quiz from a template or with an AI, and who may
   host here (sign in, let somebody else in)
   ==================================================================== */

import { useRef, useState } from "react";
import { LayoutTemplate, Loader2, LogIn, ShieldCheck, Sparkles, UserPlus } from "lucide-react";
import { AI_SCHEMA_HELP, QUIZ_TEMPLATES } from "../data/templates.js";
import { useI18n } from "../i18n/I18nProvider.jsx";
import { newsOf, readQuiz } from "../lib/readQuiz.js";
import Modal from "./Modal.jsx";
import PromptBox from "./PromptBox.jsx";
import { Button, FOCUS, inputCls } from "./ui.jsx";

const introCls = "text-sm text-stone-500 dark:text-stone-400";

/** How it went, in green or red: `{ok, text}`, or null. */
const Outcome = ({ msg }) =>
  msg && (
    <p
      className={`qn-arrive mt-2 text-sm text-pretty ${msg.ok ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"}`}
    >
      {msg.text}
    </p>
  );

/** A button's icon, or a turning wheel while it is busy. */
const Busy = ({ busy, icon: Icon }) => (busy ? <Loader2 size={16} className="animate-spin" /> : <Icon size={16} />);

/** Pick a whole-quiz starter template, then open it in the builder. */
export function TemplateModal({ onClose, onPick }) {
  const { t } = useI18n();
  return (
    <Modal title={t("home.newFromTemplate")} icon={LayoutTemplate} onClose={onClose}>
      <div className="qn-stagger space-y-2">
        {QUIZ_TEMPLATES.map((tpl) => (
          <button
            key={tpl.key}
            onClick={() => onPick(tpl)}
            className={`block w-full rounded-xl border border-stone-200 px-4 py-3 text-left transition duration-200 hover:border-indigo-400 hover:bg-indigo-50 motion-safe:hover:translate-x-1 dark:border-stone-700 dark:hover:border-indigo-500/50 dark:hover:bg-indigo-500/10 ${FOCUS}`}
          >
            <div className="font-semibold">{tpl.title}</div>
            <div className={introCls}>{t("home.templateRounds", { n: tpl.quiz.rounds.length })}</div>
          </button>
        ))}
      </div>
    </Modal>
  );
}

/**
 * Copy a prompt for an AI, then paste what it has answered.
 * @param {object} props
 * @param {() => void} props.onClose
 * @param {(text: string) => ?object} props.onImport adds the quiz that is in it and returns it, or null if there is none
 * @param {() => void} [props.onDone] nothing was missing, so there is nothing more to say. Without it, the dialog stays
 * @param {string} [props.title]
 * @param {string} [props.intro] what to do with the prompt
 * @param {string} [props.prompt]
 * @param {string} [props.hint] in the field for the answer
 * @param {boolean} [props.secret] nobody can read the answer here: it is full of solutions
 * @param {React.ReactNode} [props.children] above the prompt
 */
export function AiModal({
  onClose,
  onImport,
  onDone,
  title,
  intro,
  prompt = AI_SCHEMA_HELP,
  hint,
  secret = false,
  children,
}) {
  const { t, lang } = useI18n();
  const answer = useRef(null);
  const [text, setText] = useState("");
  const [went, setWent] = useState({ added: null, wrong: "" });
  const doImport = () => {
    // (the example in it would become a quiz)
    const isPrompt = text.includes(prompt.slice(0, prompt.indexOf("\n")));
    const quiz = isPrompt ? null : onImport(text);
    const wrong = isPrompt ? t("ai.isPrompt") : newsOf(readQuiz(text, lang), t, lang);
    if (!wrong && onDone) return onDone();
    setWent({ added: quiz, wrong });
    if (quiz) setText("");
    else answer.current.select(); // (so the next one takes its place)
  };
  return (
    <Modal
      title={title ?? t("ai.title")}
      icon={Sparkles}
      onClose={onClose}
      foot={
        // (what comes of it is said beside the button: below the field, nobody would see it in a low window)
        <div className="w-full">
          <div role="status" className="not-empty:-mt-2 not-empty:mb-3">
            <Outcome msg={went.added && { ok: true, text: t("ai.added", { title: went.added.title }) }} />
            <Outcome msg={went.wrong && { ok: false, text: went.wrong }} />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onClose}>
              {t("common.done")}
            </Button>
            <Button onClick={doImport} disabled={!text.trim()}>
              <Sparkles size={16} /> {t("ai.import")}
            </Button>
          </div>
        </div>
      }
    >
      {children}
      <p className={`mb-2 ${introCls}`}>{intro ?? t("ai.intro")}</p>
      <PromptBox text={prompt} />
      <textarea
        ref={answer}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={hint ?? t("ai.pastePlaceholder")}
        spellCheck={false}
        rows={5}
        className={`mt-3 block ${inputCls} ${secret && text ? "[-webkit-text-security:disc]" : ""}`}
      />
    </Modal>
  );
}

/**
 * Admin sign-in (email/password) — gates the host surfaces. A first-timer can
 * create the account, then claim the (protected) ultimate-admin slot.
 */
export function AdminLoginModal({ admin, onClose }) {
  const { t } = useI18n();
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [mode, setMode] = useState("signin"); // "signin" | "signup"
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [needsClaim, setNeedsClaim] = useState(false); // signed in, but not on the allow-list
  const signin = mode === "signin";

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

  if (needsClaim)
    return (
      <Modal
        title={t("admin.title")}
        icon={ShieldCheck}
        onClose={onClose}
        foot={
          <>
            <Button variant="outline" onClick={onClose}>
              {t("common.done")}
            </Button>
            <Button onClick={doClaim} disabled={busy}>
              <Busy busy={busy} icon={ShieldCheck} /> {t("admin.claim")}
            </Button>
          </>
        }
      >
        <p className={introCls}>{t("admin.claimIntro")}</p>
        <Outcome msg={err && { ok: false, text: err }} />
      </Modal>
    );
  return (
    <Modal
      title={t("admin.title")}
      icon={ShieldCheck}
      onClose={onClose}
      foot={
        <>
          <button
            type="button"
            onClick={() => {
              setMode(signin ? "signup" : "signin");
              setErr("");
            }}
            className={`mr-auto rounded text-left underline-offset-2 hover:underline ${introCls} ${FOCUS}`}
          >
            {signin ? t("admin.toSignUp") : t("admin.toSignIn")}
          </button>
          <Button onClick={signin ? doSignIn : doSignUp} disabled={busy || !email || !pw}>
            <Busy busy={busy} icon={LogIn} /> {signin ? t("admin.signIn") : t("admin.signUp")}
          </Button>
        </>
      }
    >
      <p className={introCls}>{signin ? t("admin.signInIntro") : t("admin.signUpIntro")}</p>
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
        autoComplete={signin ? "current-password" : "new-password"}
        value={pw}
        onChange={(e) => setPw(e.target.value)}
        placeholder={t("admin.password")}
        className={`${inputCls} mt-2`}
        onKeyDown={(e) => e.key === "Enter" && (signin ? doSignIn() : doSignUp())}
      />
      <Outcome msg={err && { ok: false, text: err }} />
    </Modal>
  );
}

/** Admin-only: add another person to the admin allow-list by their (already signed-up) email. */
export function AdminGrantModal({ admin, onClose }) {
  const { t } = useI18n();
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
    <Modal
      title={t("admin.addTitle")}
      icon={UserPlus}
      onClose={onClose}
      foot={
        <>
          <Button variant="outline" onClick={onClose}>
            {t("common.done")}
          </Button>
          <Button onClick={doGrant} disabled={busy || !email}>
            <Busy busy={busy} icon={UserPlus} /> {t("admin.add")}
          </Button>
        </>
      }
    >
      <p className={introCls}>{t("admin.addIntro")}</p>
      <input
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder={t("admin.email")}
        className={`${inputCls} mt-3`}
        onKeyDown={(e) => e.key === "Enter" && email && doGrant()}
      />
      <Outcome msg={msg} />
    </Modal>
  );
}
