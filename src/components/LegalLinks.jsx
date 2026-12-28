/* ====================================================================
   LEGAL LINKS — "Privacy · Imprint", in small print
   --------------------------------------------------------------------
   For the bottom of pages on which nobody is playing yet, or any more.
   ==================================================================== */

import "../i18n/show/legalLinks.js";
import { useI18n } from "../i18n/I18nProvider.jsx";
import { FOCUS, ON_SCENE } from "./ui.jsx";

/**
 * @param {object} props
 * @param {boolean} [props.newTab] Beside a form: whatever has been typed is still there afterwards.
 * @param {string} [props.className]
 */
export default function LegalLinks({ newTab = false, className = "" }) {
  const { t } = useI18n();
  const link = (page) => (
    <a
      href={`#/${page}`}
      {...(newTab ? { target: "_blank", rel: "noopener" } : {})}
      className={`-my-1 rounded-sm py-2 underline decoration-current/30 underline-offset-[3px] transition-colors hover:text-stone-900 hover:decoration-current dark:hover:text-white ${FOCUS}`}
    >
      {t(`legal.${page}`)}
    </a>
  );
  return (
    <p className={`flex items-center gap-2 text-xs ${ON_SCENE} ${className}`}>
      {link("privacy")}
      <span aria-hidden>·</span>
      {link("imprint")}
    </p>
  );
}
