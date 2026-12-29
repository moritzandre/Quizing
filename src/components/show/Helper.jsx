/* ====================================================================
   A HELPER'S PAGE: a moderator with a remote
   --------------------------------------------------------------------
   On a phone, on a second monitor, or as a dock in OBS. First they knock,
   and the host lets them in, or not (helper/Door.jsx). Then they have the
   remote and the panel of the show (helper/Inside.jsx). What is asked, and
   what is right, is only here as long as they are in: whoever is sent away
   doesn't keep the last answer on their screen. How all that is connected
   is not its business: see HelperView.jsx.
   ==================================================================== */

import { useEffect, useState } from "react";
import "../../i18n/show/panel.js";
import { LanguageToggle, useI18n } from "../../i18n/I18nProvider.jsx";
import { knocksOf } from "../../lib/stream/panel.js";
import { useFollowEdition } from "../EditionProvider.jsx";
import Swap from "../Swap.jsx";
import Wordmark from "../Wordmark.jsx";
import { Backdrop } from "../kit.jsx";
import { PANE, ThemeToggle } from "../ui.jsx";
import Door from "./helper/Door.jsx";
import Inside from "./helper/Inside.jsx";
import { useSteps } from "./helper/useSteps.js";
import { GROUND } from "./panel/looks.js";

/** (OBS says so itself, also in its docks.) */
const IN_OBS = /\bOBS\/\d/.test(globalThis.navigator?.userAgent ?? "");

/** OBS is dark, and so is what stands in it, unless somebody has wished for something else. */
function darken() {
  try {
    if (!localStorage.getItem("quiznight.theme")) document.documentElement.classList.add("dark");
  } catch {
    /* (then nothing can be remembered here, and it stays as it is) */
  }
}

/**
 * @param {object} props
 * @param {?object} props.room What usePresenterRoom returns; null = the link has lost its last part.
 * @param {boolean} [props.dock] It is a dock in OBS: narrow, without scenery, and whoever sits there may be the host.
 */
export default function Helper({ room, dock = IN_OBS }) {
  const { t, lang } = useI18n();
  useState(() => dock && darken()); // (before anything is drawn, and before the switch looks which of the two it is)
  useFollowEdition(room?.edition ?? null);
  const steps = useSteps(room, dock ? "OBS" : "");
  const isIn = steps.page === "in";

  // (It is among the windows that OBS offers to show. And whoever has it in a tab behind another one sees there that
  // somebody is knocking.)
  const knocks = isIn && room.hostAux?.show ? knocksOf(room.hostAux.show, "helper").length : 0;
  const title = `${knocks ? `(${knocks}) ` : ""}${t("show.panel.helper.window")}`;
  useEffect(() => {
    const before = document.title;
    document.title = title;
    return () => {
      document.title = before;
    };
  }, [title]);

  const switches = (
    <span className={`flex items-center p-1 ${dock ? "" : PANE}`}>
      <LanguageToggle />
      <ThemeToggle />
    </span>
  );
  return (
    <div
      lang={lang}
      className={`relative h-[100dvh] overflow-hidden font-sans text-stone-900 antialiased dark:text-stone-100 ${dock ? GROUND : "qn-app-bg"}`}
    >
      {!dock && <Backdrop />}
      <Swap
        id={isIn ? "in" : "door"}
        box="h-full"
        className="qn-scroll h-full scroll-pb-28 overflow-y-auto overflow-x-hidden"
      >
        {isIn ? (
          <Inside room={room} dock={dock} onLeave={steps.leave} />
        ) : (
          <div className={`flex min-h-full flex-col ${dock ? "p-2.5" : "px-4 pb-4 pt-9 sm:px-6"}`}>
            {!dock && (
              <header className="flex items-start justify-between gap-3">
                <Wordmark className="text-3xl sm:text-4xl" />
                {switches}
              </header>
            )}
            <main className={`flex flex-1 flex-col justify-center py-4 ${dock ? "" : "sm:pb-[13vh]"}`}>
              <Door steps={steps} word={room?.alive ? room.me.word : null} dock={dock} />
            </main>
            {dock && <footer className="self-end">{switches}</footer>}
          </div>
        )}
      </Swap>
    </div>
  );
}
