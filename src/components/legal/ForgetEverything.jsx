/* ====================================================================
   DELETE EVERYTHING — the button on the privacy page
   --------------------------------------------------------------------
   It asks first, says exactly what will be gone, and offers to save the
   quizzes of one's own as files. What it deletes, and what it leaves alone
   because it belongs to other pages, is decided in lib/forget.js.

   Afterwards the page is loaded anew, because everything that is open still
   knows the old quizzes. The entry in the browser's history remembers over
   the reload that there is something to confirm.
   ==================================================================== */

import { useEffect, useRef, useState } from "react";
import { Check, Download, Trash2 } from "lucide-react";
import { MEMORY, forgetEverything } from "../../lib/forget.js";
import { exportQuiz } from "../../lib/model.js";
import { useI18n } from "../../i18n/I18nProvider.jsx";
import Modal from "../Modal.jsx";
import { Button } from "../ui.jsx";

/** So many titles are read; more are only counted. */
const TITLES = 5;
/** Files that are saved at the same moment get in each other's way in some browsers (ms). */
const APART = 300;
/** On a phone, the red button appears right under the finger: the second half of a double tap mustn't hit it (ms). */
const READ_FIRST = 1000;
/** What it means that they are gone isn't plain to everybody (`legal.lost.….then`). */
const EXPLAINED = ["show", "studio", "guest", "room", "phone", "looks"];

/** Everything that will be gone, one line each: what it is, and which ones, or what follows from it. */
function losses({ groups, quizzes, game, evenings, host }, t) {
  const titleOf = (quiz) => quiz.title || t("builder.untitledQuiz");
  const number = (key, n) => t(`legal.lost.${key}.${n === 1 ? "one" : "many"}`, { n });
  const titles = quizzes.slice(0, TITLES).map(titleOf).join(", ");
  const rest = quizzes.length - TITLES;
  const lines = {
    quizzes: quizzes.length && [
      number("quizzes", quizzes.length),
      rest > 0 ? t("legal.lost.more", { titles, n: rest }) : titles,
    ],
    game: game ? [t("legal.lost.game"), titleOf(game.quiz)] : [t("legal.lost.names")],
    evenings: evenings && [number("evenings", evenings)],
    database: [t(host ? "legal.lost.host" : "legal.lost.database")],
  };
  return [...Object.keys(MEMORY), "other"]
    .filter((group) => groups.has(group))
    .map((group) => {
      if (group in lines) return lines[group];
      return [t(`legal.lost.${group}`), EXPLAINED.includes(group) && t(`legal.lost.${group}.then`)];
    })
    .filter(Boolean);
}

/**
 * @param {object} props
 * @param {?Awaited<ReturnType<typeof import("../../lib/forget.js").whatIsStored>>} props.stored null = not looked yet
 * @param {() => void} props.onLook Look once more what there is: it may have changed since.
 * @param {boolean} props.database Is there a player database?
 */
export default function ForgetEverything({ stored, onLook, database }) {
  const { t } = useI18n();
  const [asking, setAsking] = useState(false);
  const [ready, setReady] = useState(false);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(null); // "saving" | "forgetting" (a show says goodbye first, which takes a second)
  const [done] = useState(() => !!window.history.state?.forgotten);
  const note = useRef(null);

  useEffect(() => {
    if (!done) return;
    note.current.scrollIntoView({ block: "center" });
    window.history.replaceState(null, "", window.location.hash);
  }, [done]);

  useEffect(() => {
    if (!asking) return;
    const soon = setTimeout(() => setReady(true), READ_FIRST);
    return () => {
      clearTimeout(soon);
      setReady(false);
    };
  }, [asking]);

  if (done)
    return (
      <div
        ref={note}
        role="status"
        className="qn-arrive flex flex-wrap items-center gap-4 rounded-xl border-2 border-emerald-300 bg-emerald-50 p-4 dark:border-emerald-500/40 dark:bg-emerald-500/10"
      >
        <p className="flex min-w-56 flex-1 items-start gap-2.5 font-semibold text-emerald-900 dark:text-emerald-200">
          <Check size={20} className="mt-0.5 shrink-0" /> {t("legal.forget.done")}
        </p>
        <Button onClick={() => (window.location.hash = "#/")}>{t("legal.forget.again")}</Button>
      </div>
    );
  if (stored && !stored.groups.size) return <p>{t("legal.forget.nothing")}</p>;

  const quizzes = stored?.quizzes ?? [];
  const ask = () => {
    onLook();
    setSaved(false);
    setAsking(true);
  };
  const save = async () => {
    setBusy("saving");
    for (const quiz of quizzes) {
      exportQuiz(quiz);
      await new Promise((goOn) => setTimeout(goOn, APART));
    }
    setBusy(null);
    setSaved(true);
  };
  const forget = async () => {
    setBusy("forgetting");
    await forgetEverything();
    window.history.replaceState({ forgotten: true }, "", "#/privacy");
    window.location.reload();
  };

  return (
    <div className="space-y-3">
      <p>{t("legal.forget.hint")}</p>
      <Button variant="outline" disabled={!stored} onClick={ask}>
        <Trash2 size={16} /> {t("legal.forget.button")}
      </Button>
      {asking && (
        <Modal
          title={t("legal.forget.title")}
          icon={Trash2}
          onClose={() => setAsking(false)}
          foot={
            <>
              <Button variant="ghost" disabled={busy === "forgetting"} onClick={() => setAsking(false)}>
                {t("common.cancel")}
              </Button>
              <Button variant="danger" disabled={!!busy || !ready} onClick={forget}>
                {busy === "forgetting"
                  ? t("legal.forget.busy")
                  : t(quizzes.length && !saved ? "legal.forget.unsaved" : "legal.forget.yes")}
              </Button>
            </>
          }
        >
          <p>{t("legal.forget.lost")}</p>
          <ul className="mt-2 list-disc space-y-1.5 pl-5 marker:text-stone-400">
            {losses(stored, t).map(([what, which]) => (
              <li key={what} className="wrap-break-word">
                <span className="font-semibold">{what}</span>
                {which && `: ${which}`}
              </li>
            ))}
          </ul>
          {quizzes.length > 0 && (
            <div className="mt-4 rounded-xl bg-stone-100 p-4 dark:bg-stone-800">
              {saved ? (
                <p role="status" className="flex items-start gap-2.5 text-sm">
                  <Check size={18} className="mt-0.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  {t("legal.forget.saved")}
                </p>
              ) : (
                <>
                  <Button variant="accent" className="w-full" disabled={!!busy} onClick={save}>
                    <Download size={16} />
                    {t(`legal.forget.save.${quizzes.length === 1 ? "one" : "many"}`, { n: quizzes.length })}
                  </Button>
                  {quizzes.length > 1 && (
                    <p className="mt-2 text-xs text-stone-600 dark:text-stone-300">{t("legal.forget.several")}</p>
                  )}
                </>
              )}
            </div>
          )}
          <p className="mt-4 text-sm text-stone-600 dark:text-stone-300">
            {t("legal.forget.final")} {database && t("legal.forget.database")}
          </p>
        </Modal>
      )}
    </div>
  );
}
