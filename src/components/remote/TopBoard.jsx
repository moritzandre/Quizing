/* ====================================================================
   THE REMOTE: the hidden board of a top list
   --------------------------------------------------------------------
   All of it comes on the host-only topic: tap what was named.
   ==================================================================== */

import { ArrowRight, Check } from "lucide-react";
import { useI18n } from "../../i18n/I18nProvider.jsx";
import { Button, FOCUS, ON_SCENE } from "../ui.jsx";
import { BIG } from "./looks.js";

/** @param {{remote: object}} props What useRemote returns. */
export default function TopBoard({ remote: { now, hostAux, sendCtrl } }) {
  const { t } = useI18n();
  return (
    <div className="col-span-2 flex flex-col gap-2.5">
      <p className={`text-center text-xs ${ON_SCENE}`}>{t("play.topTapHint")}</p>
      <div className="qn-stagger grid grid-cols-1 gap-1.5">
        {(hostAux?.toplist?.entries || []).map((e, i) => {
          const isFound = (now?.toplist?.found || []).some((f) => f.i === i);
          return (
            <button
              key={i}
              disabled={isFound}
              onClick={() => sendCtrl("topHit", { i })}
              className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-sm transition duration-300 ease-spring active:scale-95 ${FOCUS} ${
                isFound
                  ? "border-yellow-400 bg-yellow-50 dark:border-yellow-500/50 dark:bg-yellow-500/10"
                  : "border-stone-200 bg-white dark:border-stone-600 dark:bg-stone-900"
              }`}
            >
              <span className="w-6 shrink-0 text-center font-pixel text-[10px] text-stone-500 dark:text-stone-400">
                {i + 1}
              </span>
              <span className="min-w-0 flex-1 truncate font-medium">{e.name}</span>
              {e.value && <span className="shrink-0 text-xs text-stone-500 dark:text-stone-400">{e.value}</span>}
              {isFound && <Check size={16} className="qn-pop shrink-0 text-yellow-600 dark:text-yellow-300" />}
            </button>
          );
        })}
      </div>
      <Button variant="outline" className={BIG} onClick={() => sendCtrl("topMiss")}>
        <ArrowRight size={18} /> {t("play.topMiss")}
      </Button>
    </div>
  );
}
