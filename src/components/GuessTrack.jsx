/* ====================================================================
   GUESS TRACK — how close everybody came (host + TV)
   --------------------------------------------------------------------
   Cold at both ends and hot in the middle, where the truth is. Who guessed
   too low comes from the left, who guessed too high from the right, one
   after the other, the closest one last. Whoever hit it drops from the sky.
   ==================================================================== */

import { guessSpots } from "../lib/guess.js";
import { useI18n } from "../i18n/I18nProvider.jsx";
import { PLATE, colorAt } from "./ui.jsx";
import ScaleMarks from "./ScaleMarks.jsx";

const HEAT =
  "bg-[linear-gradient(90deg,var(--color-sky-400),var(--color-violet-400)_22%,var(--color-rose-500)_40%,var(--color-amber-300)_50%,var(--color-rose-500)_60%,var(--color-violet-400)_78%,var(--color-sky-400))]";

/**
 * @param {object} props
 * @param {Array<{id: string, said: number|string}>} props.rows Those of `answerRows` (lib/model).
 * @param {Array<{id: string, name: string, color?: string, emoji?: string}>} props.players
 * @param {number} props.answer The truth.
 * @param {string} [props.className]
 */
export default function GuessTrack({ rows, players, answer, className = "" }) {
  const { t } = useI18n();
  const guesses = rows
    .filter((row) => row.said !== "" && Number.isFinite(+row.said) && players.some((p) => p.id === row.id))
    .sort((a, b) => Math.abs(b.said - answer) - Math.abs(a.said - answer));
  if (!guesses.length || !Number.isFinite(answer)) return null;
  const spots = guessSpots(
    guesses.map((row) => +row.said),
    answer,
  );
  const marks = guesses.map(({ id }, i) => {
    const at = players.findIndex((p) => p.id === id);
    const { name, color, emoji } = players[at];
    const from = spots[i] === 50 ? undefined : spots[i] < 50 ? 0 : 100;
    return { value: spots[i], from, color: color || colorAt(at), emoji, label: name };
  });
  return (
    <div
      className={`qn-read mx-auto grid w-full max-w-4xl grid-cols-[1fr_minmax(0,60%)_1fr] items-end gap-3 text-sm font-semibold [.qn-present_&]:max-w-[88vw] ${className}`}
    >
      <span className={`qn-arrive justify-self-end whitespace-nowrap ${PLATE}`}>◂&nbsp;{t("play.tooLow")}</span>
      <div className="pb-1.5">
        <ScaleMarks marks={marks} after="0.7s" />
        <div className="qn-widen relative" style={{ "--after": "0.2s" }}>
          <div className={`qn-trough h-4 rounded-full ring-2 ring-white/70 dark:ring-stone-950/60 md:h-5 ${HEAT}`} />
          <span className="absolute -inset-y-1.5 left-1/2 w-2 -translate-x-1/2 rounded-full bg-stone-950 ring-2 ring-white" />
        </div>
      </div>
      <span className={`qn-arrive justify-self-start whitespace-nowrap ${PLATE}`}>{t("play.tooHigh")}&nbsp;▸</span>
    </div>
  );
}
