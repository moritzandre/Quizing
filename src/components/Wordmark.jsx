/* ====================================================================
   WORDMARK — the app's name as a headline
   --------------------------------------------------------------------
   Its full stop is up to the edition (TitleDot in kit.jsx), and so is what the
   Q wears: a Santa hat at Christmas, one of straw on the farm.
   ==================================================================== */

import { useI18n } from "../i18n/I18nProvider.jsx";
import { useEdition } from "./EditionProvider.jsx";
import { TitleDot } from "./kit.jsx";
import { Hat } from "./pixelAvatar.jsx";
import { HATS } from "./pixelSprites.js";

/** @param {{className?: string}} props Its size. */
export default function Wordmark({ className = "" }) {
  const { t } = useI18n();
  const { edition } = useEdition();
  const special = edition in HATS;
  return (
    <>
      <h1
        className={`qn-wordmark font-bold leading-none tracking-tight space:text-[#2b1470] space:[text-shadow:0_0.055em_0_#b9a5ff] space:dark:text-white space:dark:[text-shadow:0_0.055em_0_#7c3aed,0_0.12em_0.35em_rgb(0_0_0/0.45)] ${className}`}
      >
        <span className="qn-word">
          <span className="relative">
            Q
            {special && (
              <span
                aria-hidden
                className="absolute -left-[0.08em] top-[0.12em] size-[0.78em] farm:-left-[0.06em] farm:top-[0.31em]"
              >
                <Hat edition={edition} />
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
      {special && (
        <p className="qn-plate mt-2 font-pixel text-[10px] uppercase text-red-700 dark:text-amber-300 farm:mt-3 farm:inline-block farm:rounded farm:px-2 farm:py-1 farm:text-[#8f3517] farm:dark:text-amber-300">
          {t(`${edition}.edition`)}
        </p>
      )}
    </>
  );
}
