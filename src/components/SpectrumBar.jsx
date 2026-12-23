/* ====================================================================
   SPECTRUM BAR — shared read-only widget for the `spectrum` round
   --------------------------------------------------------------------
   A horizontal 0–100 spectrum between two labelled poles. Purely
   presentational (props only) so the host screen (PlayView) and the TV
   (RoundBody) render an identical bar. Before reveal a light wanders between
   the poles; on reveal the hidden target zone opens up and every player's
   avatar drops onto the scale where they guessed. No secrets live here — the
   caller passes `target`/`marks` only once revealed.
   ==================================================================== */

import { Avatar, PLATE } from "./ui.jsx";

const clamp = (n) => Math.max(0, Math.min(100, n));

/**
 * Guesses that lie close together stand one behind the other: gives each its level.
 * @param {Array<{value:number}>} marks
 * @param {number} gap How far apart two need to be on the same level (0–100).
 */
function levels(marks, gap) {
  const last = []; // where the last one of each level stands
  return [...marks]
    .sort((a, b) => a.value - b.value)
    .map((m) => {
      let level = last.findIndex((at) => m.value - at >= gap);
      if (level < 0) level = last.length;
      last[level] = m.value;
      return { ...m, level };
    });
}

/**
 * @param {object} props
 * @param {string} props.left Left pole label.
 * @param {string} props.right Right pole label.
 * @param {number|null} [props.target] Hidden 0–100 position (pass only when revealed).
 * @param {number} [props.band] Bullseye half-width (full-points zone = target ± band).
 * @param {Array<{value:number,color:?string,emoji?:string,label:string}>} [props.marks] Player guesses (revealed).
 * @param {boolean} [props.revealed]
 * @param {boolean} [props.compact] Tighter sizing for the host-phone mirror.
 */
export default function SpectrumBar({
  left = "",
  right = "",
  target = null,
  band = 15,
  marks = [],
  revealed = false,
  compact = false,
}) {
  const show = revealed && target != null;
  const lo = show ? clamp(target - band) : 0;
  const hi = show ? clamp(target + band) : 0;
  const size = compact ? 22 : Math.max(32, Math.round(window.innerHeight * 0.042));
  const placed = show ? levels(marks, compact ? 8 : 6) : [];
  const top = Math.max(0, ...placed.map((m) => m.level));
  const step = Math.min(size * 0.6, (size * 2.4) / Math.max(1, top)); // however many there are, it stays low
  return (
    <div className={`mx-auto w-full ${compact ? "max-w-md px-3" : "max-w-2xl xl:max-w-4xl"}`}>
      {/* the guesses stand on the bar, so they never cover the target line */}
      <div className="relative" style={{ height: size + 12 + top * step }}>
        {placed.map((m, i) => (
          <div
            key={i}
            className="absolute bottom-0 -translate-x-1/2"
            style={{ left: `${clamp(m.value)}%`, zIndex: top - m.level }}
            title={m.label}
          >
            <div className="qn-drop flex flex-col items-center" style={{ "--i": i, "--after": "0.25s" }}>
              <Avatar color={m.color || "#6366f1"} emoji={m.emoji} name={m.label} size={size} />
              <span
                className="w-1 rounded-b-full"
                style={{ height: 8 + m.level * step, background: m.color || "#6366f1" }}
              />
            </div>
          </div>
        ))}
      </div>
      <div
        className={`relative ${compact ? "h-6" : "h-9 md:h-11"} overflow-hidden rounded-full ring-2 ring-white/70 dark:ring-stone-950/60`}
      >
        <div
          className={`absolute inset-0 bg-linear-to-r from-cyan-400 via-violet-400 to-rose-400 transition duration-700 ${show ? "brightness-75 saturate-50" : ""}`}
        />
        {!revealed && (
          <div className="qn-seek absolute inset-y-0 left-0 w-full" aria-hidden>
            <div className="h-full w-24 -translate-x-1/2 bg-linear-to-r from-transparent via-white/70 to-transparent" />
          </div>
        )}
        {show && (
          <>
            {/* full-points bullseye band */}
            <div
              className="qn-widen absolute inset-y-0 bg-white/65"
              style={{
                left: `${lo}%`,
                width: `${hi - lo}%`,
                transformOrigin: `${hi > lo ? ((clamp(target) - lo) / (hi - lo)) * 100 : 50}% 50%`,
              }}
            />
            {/* exact target line */}
            <div
              className="absolute inset-y-0 w-1.5 -translate-x-1/2 bg-stone-950"
              style={{ left: `${clamp(target)}%` }}
            />
          </>
        )}
      </div>
      {/* ◂ ▸ and not ◀ ▶, which Windows draws as blue emoji buttons */}
      <div className="qn-read mt-2 flex items-start justify-between gap-6 text-sm font-semibold">
        <span className={`min-w-0 text-left ${PLATE}`}>◂&nbsp;{left}</span>
        <span className={`min-w-0 text-right ${PLATE}`}>{right}&nbsp;▸</span>
      </div>
    </div>
  );
}
