/* ====================================================================
   WHAT STANDS AROUND A HELPER'S REMOTE
   --------------------------------------------------------------------
   Whose show it is, the language, light or dark, the way out; and the one
   sentence that has to be there all the time: this page knows the answers.
   ==================================================================== */

import { useRef } from "react";
import { EyeOff, HeartHandshake, LogOut, WifiOff } from "lucide-react";
import { LanguageToggle, useI18n } from "../../../i18n/I18nProvider.jsx";
import { BAR, ON_SCENE, ThemeToggle } from "../../ui.jsx";
import { BOXES, SMALL } from "../panel/looks.js";
import { Careful } from "../panel/pieces.jsx";

/** Out again. (Whoever does that by accident would have to be let in once more, so it asks back.) */
function Switches({ onLeave }) {
  const { t } = useI18n();
  return (
    <span className="flex shrink-0 items-center">
      <LanguageToggle />
      <ThemeToggle />
      <Careful variant="ghost" label={t("show.panel.helper.leave")} className="h-9 px-2 py-0 text-sm" onClick={onLeave}>
        <LogOut size={18} />
      </Careful>
    </span>
  );
}

/**
 * The top of a page.
 * @param {{title: string, onLeave: () => void}} props `title` = of the quiz
 */
export function Head({ title, onLeave }) {
  const { t } = useI18n();
  return (
    <>
      <header className={BAR}>
        <h1 className="flex min-w-0 items-center gap-2 px-1.5 py-1 text-base font-bold tracking-tight">
          <HeartHandshake size={18} className="shrink-0 text-indigo-600 dark:text-indigo-300" />
          <span className="truncate">{title}</span>
        </h1>
        <Switches onLeave={onLeave} />
      </header>
      <p className={`mt-1.5 text-center text-xs font-medium ${ON_SCENE}`}>
        <EyeOff size={13} className="mr-1.5 inline align-[-2px]" />
        {t("show.panel.helper.never")}
      </p>
    </>
  );
}

/**
 * The same for a dock in OBS. There it comes last: nobody needs it in the middle of a show, and room is scarce.
 * @param {{plays: boolean, onLeave: () => void}} props `plays` = the host is guessing, so hardly any answer gets here
 */
export function Foot({ plays, onLeave }) {
  const { t } = useI18n();
  return (
    <footer className="mt-4 border-t border-stone-200 pt-2.5 dark:border-stone-800">
      <p className={`flex gap-1.5 ${SMALL}`}>
        <EyeOff size={14} className="mt-px shrink-0" />
        {t(plays ? "show.panel.helper.neverDockPlays" : "show.panel.helper.neverDock")}
      </p>
      <div className="mt-1 flex justify-end">
        <Switches onLeave={onLeave} />
      </div>
    </footer>
  );
}

/**
 * Nothing that is pressed now would get through. It lies over the page, wherever that has been scrolled to: so nothing
 * moves when it comes, and nothing when it goes.
 * @param {{kind: ?("lost"|"gone")}} props "lost" = we are cut off, "gone" = the host is
 */
export function CutOff({ kind }) {
  const { t } = useI18n();
  const said = useRef(kind);
  if (kind) said.current = kind;
  return (
    <div className="sticky top-2 z-40 h-0" aria-live="assertive">
      <p
        aria-hidden={!kind}
        className={`absolute inset-x-0 top-2 mx-auto flex max-w-lg gap-2 font-medium shadow-xl transition duration-500 ease-spring motion-reduce:transition-none ${BOXES.bad} ${
          kind ? "" : "pointer-events-none -translate-y-4 opacity-0"
        }`}
      >
        <WifiOff size={16} className="mt-px shrink-0" />
        {said.current && t(`show.panel.helper.${said.current}`)}
      </p>
    </div>
  );
}
