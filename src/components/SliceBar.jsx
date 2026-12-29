/* ====================================================================
   SLICE BAR — how much of a clip may be heard, and what that is worth
   --------------------------------------------------------------------
   One part per step of the clip ladder: the first is the shortest and the
   most valuable. The open ones fill up while the clip plays, the others
   are still locked. A clip without a ladder is a single part.
   ==================================================================== */

import { useEffect, useRef } from "react";
import { useI18n } from "../i18n/I18nProvider.jsx";
import { accentFor } from "./ui.jsx";

const TRACK = "relative h-[0.6em] w-full overflow-hidden rounded-full border transition-colors duration-500";
const OPEN = "border-stone-900/10 bg-stone-200 dark:border-white/15 dark:bg-stone-700";
const LOCKED = "border-dashed border-stone-400 dark:border-stone-500";
const FILL =
  "absolute inset-0 origin-left bg-indigo-500 space:bg-linear-to-r space:from-violet-500 space:to-cyan-400 xmas:bg-[repeating-linear-gradient(-45deg,#dc2626_0_0.35em,#fff_0.35em_0.7em)] farm:bg-linear-to-r farm:from-[#6bab2c] farm:to-[#f7cb55]";

/**
 * @param {object} props
 * @param {number} props.parts How many parts there are.
 * @param {number} props.step The last one that is open (0-based).
 * @param {number[]|null} [props.values] What an answer is worth, per part.
 * @param {() => number} props.at How far the clip has come, 0..1 over all parts. A stable function.
 * @param {boolean} props.playing
 * @param {boolean} [props.revealed] The answer is out: every part is open.
 * @param {string} [props.className]
 */
export default function SliceBar({ parts, step, values = null, at, playing, revealed = false, className = "" }) {
  const { t } = useI18n();
  const fills = useRef([]);
  useEffect(() => {
    let raf = 0;
    const paint = () => {
      // (some players stop a little late; that must not look as if the next part had been given away)
      const far = Math.min(at() * parts, revealed ? parts : step + 1);
      fills.current.forEach((el, i) => {
        if (el) el.style.transform = `scaleX(${Math.max(0, Math.min(1, far - i))})`;
      });
    };
    const tick = () => {
      paint();
      raf = requestAnimationFrame(tick);
    };
    if (playing) tick();
    else paint();
    return () => cancelAnimationFrame(raf);
  }, [at, parts, step, playing, revealed]);

  return (
    <div
      className={`mx-auto flex w-full items-end gap-[0.35em] rounded-2xl bg-white/85 px-[0.9em] py-[0.5em] dark:bg-stone-950/75 ${className}`}
    >
      {Array.from({ length: parts }, (_, i) => {
        const now = i === step;
        const open = revealed || i <= step;
        return (
          <div key={i} className="flex min-w-0 flex-1 flex-col items-center gap-[0.35em]">
            {values && (
              <span
                key={`${now}`}
                aria-label={now ? t("play.worth", { value: values[i] }) : undefined}
                aria-hidden={!now}
                className={`rounded-full px-[0.7em] py-[0.15em] font-pixel leading-tight tabular-nums ${
                  now
                    ? `qn-beat text-[0.95em] ${accentFor("clip").solid} text-white farm:bg-red-600`
                    : `text-[0.7em] text-stone-500 dark:text-stone-400 ${i < step ? "line-through opacity-60" : ""}`
                }`}
              >
                {values[i]}
              </span>
            )}
            <span className={`${TRACK} ${open ? OPEN : LOCKED}`}>
              <span ref={(el) => void (fills.current[i] = el)} className={FILL} style={{ transform: "scaleX(0)" }} />
            </span>
          </div>
        );
      })}
    </div>
  );
}
