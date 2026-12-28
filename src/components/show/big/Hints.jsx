/* ====================================================================
   ONE HINT AFTER THE OTHER (for viewers)
   --------------------------------------------------------------------
   The newest one at the end, on a card that stands out. If there are more of
   them than fit, the first ones leave.
   ==================================================================== */

import { openCards } from "../../../lib/model.js";
import { useI18n } from "../../../i18n/I18nProvider.jsx";
import Glide from "../../Glide.jsx";
import Ask from "./Ask.jsx";
import CardNumber from "./CardNumber.jsx";
import { cardLook } from "./cardLook.js";
import Fit from "./Fit.jsx";
import Medium from "./Medium.jsx";
import { hintSizes } from "./sizes.js";

/** @param {import("./BigQuestion.jsx").Body} props */
export default function Hints({ q, qKey, now, revealed, reveal, labels, wide, loud, again }) {
  const { t } = useI18n();
  const cards = openCards("hints", q, now?.review ? Infinity : (now?.hintsShown ?? 1));
  return (
    <Fit sizes={hintSizes(wide)} again={again}>
      <Glide className={`flex min-h-0 flex-1 ${wide ? "items-center gap-8" : "flex-col gap-6"}`}>
        <Ask
          key="ask"
          text={t("play.whoOrWhat")}
          answer={reveal?.answer || null}
          labels={labels}
          className={wide ? "w-[37%]" : ""}
        />
        <Glide key="hints" className="qn-newest flex min-w-0 flex-1 flex-col justify-center gap-4">
          {cards.map((card, i) => {
            const newest = i === cards.length - 1 && !revealed;
            return (
              <div key={`${qKey}-${i}`} className="qn-arrive shrink-0">
                <div className={`flex items-center gap-5 px-4 py-2.5 ${cardLook(newest)}`}>
                  <CardNumber n={i} newest={newest} />
                  {typeof card === "string" ? (
                    <p
                      data-lines="say"
                      className="min-w-0 flex-1 pt-[0.08em] text-(length:--say) leading-[1.1] [overflow-wrap:anywhere]"
                    >
                      {card}
                    </p>
                  ) : (
                    <div data-loose className="relative h-(--pic) min-w-0 flex-1 overflow-hidden rounded-xl">
                      <Medium medium={card} n={i} now={now} loud={loud} />
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </Glide>
      </Glide>
    </Fit>
  );
}
