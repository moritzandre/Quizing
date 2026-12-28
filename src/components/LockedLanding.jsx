/* ====================================================================
   LOCKED LANDING — the way in, for whoever isn't signed in as a host
   --------------------------------------------------------------------
   Shown when the player backend is configured. Players only learn that they
   need the host's link; for the host there is the sign-in. With the backend
   unreachable nobody can sign in, so then there is a way past it instead of a
   dead end (`onHostOffline`).
   ==================================================================== */

import { useState } from "react";
import { CloudOff, Lock, LogIn, Play } from "lucide-react";
import { LanguageToggle, useI18n } from "../i18n/I18nProvider.jsx";
import { useEdition } from "./EditionProvider.jsx";
import { AdminLoginModal } from "./HomeDialogs.jsx";
import LegalLinks from "./LegalLinks.jsx";
import Wordmark from "./Wordmark.jsx";
import { AvatarGlobe, Backdrop } from "./kit.jsx";
import { Button, EditionSwitch, PANE, ThemeToggle, cardCls, colorAt, emojiAt } from "./ui.jsx";

/**
 * @param {object} props
 * @param {object} props.admin The useAdmin() handle.
 * @param {(() => void)|null} props.onHostOffline
 */
export default function LockedLanding({ admin, onHostOffline }) {
  const { t } = useI18n();
  const { edition } = useEdition();
  const [signingIn, setSigningIn] = useState(false);
  const [who] = useState(() => Math.floor(Math.random() * 100)); // somebody to play with, a new one each time
  return (
    <div className="qn-app-bg relative flex min-h-screen flex-col items-center justify-center px-6 pb-10 pt-20 text-center font-sans text-stone-900 antialiased dark:text-stone-100">
      <Backdrop />
      <div className={`absolute right-4 top-8 flex items-center gap-1 p-1 ${PANE}`}>
        <LanguageToggle />
        <ThemeToggle />
      </div>
      <AvatarGlobe color={colorAt(who)} emoji={emojiAt(who, edition)} zoom={2.6} every={9} />
      <div className="mt-2">
        <Wordmark className="text-5xl sm:text-6xl" />
      </div>
      <div className={`${cardCls} qn-arrive mt-7 w-full max-w-md p-5 shadow-xl`} style={{ "--after": "0.25s" }}>
        <p className="flex items-start gap-3 text-left text-stone-600 dark:text-stone-300">
          <Lock size={20} className="mt-0.5 shrink-0 text-indigo-600 dark:text-indigo-400" />
          {t("admin.lockedBody")}
        </p>
        {onHostOffline ? (
          <div className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-4 text-left dark:border-amber-500/40 dark:bg-amber-500/10">
            <p className="flex items-center gap-2 text-sm font-semibold text-amber-800 dark:text-amber-200">
              <CloudOff size={16} className="shrink-0" /> {t("admin.offlineTitle")}
            </p>
            <p className="mt-1 text-sm text-amber-900/80 dark:text-amber-100/70">{t("admin.offlineBody")}</p>
            <Button className="mt-3 w-full" onClick={onHostOffline}>
              <Play size={16} /> {t("admin.hostOffline")}
            </Button>
          </div>
        ) : (
          <Button variant="outline" className="mt-4 w-full" onClick={() => setSigningIn(true)}>
            <LogIn size={16} /> {t("admin.hostSignIn")}
          </Button>
        )}
      </div>
      <EditionSwitch className="mt-6" />
      <LegalLinks className="mt-6 lg:fixed lg:bottom-4 lg:left-4 lg:mt-0" />
      {signingIn && <AdminLoginModal admin={admin} onClose={() => setSigningIn(false)} />}
    </div>
  );
}
