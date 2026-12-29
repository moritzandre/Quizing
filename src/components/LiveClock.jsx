/* ====================================================================
   LIVE CLOCK — the host's countdown on the TV and on the host remote
   --------------------------------------------------------------------
   The host only says how much time there is when something else happens,
   too. In between, this counts by itself, and falls in line again with
   every message.
   ==================================================================== */

import { useEffect, useState } from "react";
import { Pause, TimerReset } from "lucide-react";
import { emitCue } from "../lib/cues.js";
import { fmtClock } from "../lib/model.js";
import { useI18n } from "../i18n/I18nProvider.jsx";
import { TimerGauge } from "./kit.jsx";

/**
 * Give it a `key` that changes with the question.
 * @param {object} props
 * @param {{secs: number, left: number, run: boolean}} props.clock From the live payload.
 * @param {boolean} [props.gauge] With the edition's candle or rocket beside it.
 * @param {boolean} [props.rings] When the time is up, it says so (lib/cues.js).
 * @param {string} [props.className]
 */
export default function LiveClock({ clock, gauge = false, rings = true, className = "" }) {
  const { t } = useI18n();
  const { secs, run } = clock;
  const [left, setLeft] = useState(clock.left);
  // (a message takes a moment, so being a second ahead of it is no reason to jump back)
  useEffect(() => setLeft((own) => (Math.abs(own - clock.left) > 1 ? clock.left : own)), [clock]);
  useEffect(() => {
    if (!run || left <= 0) return;
    const id = setTimeout(() => {
      setLeft(left - 1);
      if (left <= 1 && rings) emitCue("timeup");
    }, 1000);
    return () => clearTimeout(id);
  }, [left, run, rings]);

  const late = left <= 10;
  return (
    <div className={`flex items-center gap-[0.4em] ${className}`}>
      {gauge && <TimerGauge left={left / secs} hurry={late} />}
      <span
        key={late ? left : "calm"} // the last seconds are counted out
        className={`inline-flex items-center gap-[0.35em] rounded-full px-[0.7em] py-[0.25em] font-bold tabular-nums transition-colors ${
          left <= 0
            ? "qn-beat bg-red-600 text-white"
            : late
              ? "qn-beat bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300"
              : "bg-stone-100 text-stone-600 dark:bg-stone-800 dark:text-stone-200"
        }`}
      >
        {run ? <TimerReset className="size-[1em]" /> : <Pause className="size-[1em]" />}
        {left <= 0 ? t("play.timesUp") : fmtClock(left)}
      </span>
    </div>
  );
}
