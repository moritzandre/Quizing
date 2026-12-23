/* ====================================================================
   CANDLE — the question timer, burning down
   --------------------------------------------------------------------
   Stands next to the countdown pill. The wax is what's left of the time;
   in the last seconds it shivers, and at zero only smoke is left.
   ==================================================================== */

const WAX = 40; // px of wax on a fresh candle

const FLAME = (
  <svg viewBox="0 0 5 8" shapeRendering="crispEdges" className="h-4 w-2.5">
    <path d="M2 0h1v1h1v2h1v3h-1v1h-3v-1h-1v-3h1v-2h1z" fill="#f97316" />
    <path d="M2 2h1v1h1v3h-1v1h-1v-1h-1v-2h1z" fill="#fcd34d" />
    <path d="M2 5h1v2h-1z" fill="#fffbeb" />
  </svg>
);

/**
 * @param {object} props
 * @param {number} props.left Share of the time that is left, 1 → 0.
 * @param {boolean} [props.hurry] The last few seconds.
 */
export default function Candle({ left, hurry = false }) {
  const out = left <= 0;
  return (
    <span aria-hidden className="inline-flex h-19 w-9 flex-col items-center justify-end *:shrink-0">
      <span className={`flex flex-col items-center ${hurry && !out ? "qn-shiver" : ""}`}>
        {out ? (
          <span className="relative h-4 w-3">
            {[0, 0.6, 1.2].map((d) => (
              <span
                key={d}
                className="qn-smoke absolute bottom-0 left-0.5 h-2 w-2 bg-stone-400/80"
                style={{ animationDelay: `${d}s` }}
              />
            ))}
          </span>
        ) : (
          <span className="qn-flame drop-shadow-[0_0_10px_rgb(251_191_36/0.95)]">{FLAME}</span>
        )}
        <span className="h-1 w-0.5 bg-stone-900 dark:bg-stone-950" />
        <span
          className="w-3.5 bg-gradient-to-r from-red-500 via-red-600 to-red-800 transition-[height] duration-1000 ease-linear"
          style={{ height: 4 + WAX * Math.max(0, Math.min(1, left)) }}
        >
          {/* molten wax around the rim */}
          <span className="block h-1 bg-red-300/80" />
          <span className="ml-0.5 block h-1.5 w-1 bg-red-300/80" />
        </span>
      </span>
      <span className="h-1 w-8 bg-amber-400" />
      <span className="h-1 w-5 bg-amber-600" />
    </span>
  );
}
