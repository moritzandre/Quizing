/* ====================================================================
   WHAT DO THEY HAVE IN COMMON? (for viewers)
   --------------------------------------------------------------------
   Clues lie on a table that has a place for each of them from the start, so
   everybody sees how many are still to come.
   ==================================================================== */

import { openCards } from "../../../lib/model.js";
import { useI18n } from "../../../i18n/I18nProvider.jsx";
import Ask from "./Ask.jsx";
import CardNumber from "./CardNumber.jsx";
import { cardLook } from "./cardLook.js";
import Fit from "./Fit.jsx";
import Medium from "./Medium.jsx";
import { clueSizes } from "./sizes.js";

/** @param {import("./BigQuestion.jsx").Body} props */
export default function Clues({ q, qKey, now, revealed, reveal, labels, wide, loud, again }) {
  const { t } = useI18n();
  const cards = openCards("connect", q, now?.review ? Infinity : (now?.hintsShown ?? 1));
  const all = Math.max(cards.length, q.clues?.length ?? 0);
  return (
    <Fit sizes={clueSizes(all, wide)} again={again}>
      <div className="flex min-h-0 flex-1 flex-col gap-4">
        <Ask text={t("play.whatConnects")} answer={reveal?.answer || null} labels={labels} />
        <div
          className="qn-stagger grid min-h-0 flex-1 auto-rows-fr grid-cols-(--cols) gap-4 pl-1.5 pt-1.5"
          style={{ "--after": "0.3s" }}
        >
          {Array.from({ length: all }, (_, i) => {
            const card = cards[i];
            if (card === undefined)
              return (
                <div
                  key={`${qKey}-${i}-to-come`}
                  className="flex min-h-0 items-center justify-center rounded-[1.75rem] border-[5px] border-dashed border-stone-500/70 bg-white/60 font-pixel text-[2.5rem] text-stone-600 dark:border-stone-400/60 dark:bg-stone-950/55 dark:text-stone-300"
                >
                  {i + 1}
                </div>
              );
            const newest = i === cards.length - 1 && !revealed;
            return (
              <div key={`${qKey}-${i}`} className="relative min-h-0">
                <div
                  data-tight
                  className={`flex h-full min-h-0 items-center justify-center overflow-hidden ${cardLook(newest)}`}
                >
                  {typeof card === "string" ? (
                    <div className="max-w-full px-6">
                      <p
                        data-lines="say"
                        className="pt-[0.08em] text-center text-balance text-(length:--say) leading-[1.1] [overflow-wrap:anywhere]"
                      >
                        {card}
                      </p>
                    </div>
                  ) : (
                    <div data-loose className="relative size-full">
                      <Medium medium={card} n={i} now={now} loud={loud} />
                    </div>
                  )}
                </div>
                <CardNumber n={i} newest={newest} className="absolute -left-1.5 -top-1.5" />
              </div>
            );
          })}
        </div>
      </div>
    </Fit>
  );
}
