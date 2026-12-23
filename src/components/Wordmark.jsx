/* ====================================================================
   WORDMARK — the app's name as a headline
   --------------------------------------------------------------------
   Its full stop is up to the edition (TitleDot in kit.jsx). In the Christmas
   Edition the Q wears a Santa hat.
   ==================================================================== */

import { useI18n } from "../i18n/I18nProvider.jsx";
import { useEdition } from "./EditionProvider.jsx";
import { TitleDot } from "./kit.jsx";
import { SantaHat } from "./pixelAvatar.jsx";

/** @param {{className?: string}} props Its size. */
export default function Wordmark({ className = "" }) {
  const { t } = useI18n();
  const { xmas } = useEdition();
  return (
    <>
      <h1
        className={`font-bold leading-none tracking-tight space:text-[#2b1470] space:[text-shadow:0_0.055em_0_#b9a5ff] space:dark:text-white space:dark:[text-shadow:0_0.055em_0_#7c3aed,0_0.12em_0.35em_rgb(0_0_0/0.45)] ${className}`}
      >
        <span className="qn-word">
          <span className="relative">
            Q
            {xmas && (
              <span aria-hidden className="absolute -left-[0.08em] top-[0.12em] size-[0.78em]">
                <SantaHat />
              </span>
            )}
          </span>
          uiz
        </span>{" "}
        <span className="qn-word whitespace-nowrap" style={{ animationDelay: "0.12s" }}>
          Night
          <TitleDot />
        </span>
      </h1>
      {xmas && (
        <p className="mt-2 font-pixel text-[10px] uppercase text-red-700 dark:text-amber-300">{t("xmas.edition")}</p>
      )}
    </>
  );
}
