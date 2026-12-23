/* ====================================================================
   HOLO TILE — a jeopardy value as a hologram
   --------------------------------------------------------------------
   A lit panel with corner brackets; the more it is worth, the hotter its
   colour. A scan line keeps wandering over the board. The panel that was
   just played slides apart, and behind every open one floats a planet.
   ==================================================================== */

import { planetPicture, worldAt } from "./planets.js";

const SIZES = {
  host: { text: "text-lg md:text-xl", corner: "h-2 w-2 border-2" },
  tv: { text: "text-4xl", corner: "h-4 w-4 border-4" },
  remote: { text: "text-xs", corner: "h-1.5 w-1.5 border" },
};

/** Per row: [light, by night], [light, by day]. */
const HEAT = [
  ["#6fe9ff", "#0e7490"],
  ["#7db4ff", "#1d4ed8"],
  ["#b79bff", "#6d28d9"],
  ["#ff8adf", "#be185d"],
  ["#ffc65e", "#b45309"],
];

const CORNERS = [
  "left-1 top-1 border-b-0 border-r-0",
  "right-1 top-1 border-b-0 border-l-0",
  "bottom-1 left-1 border-r-0 border-t-0",
  "bottom-1 right-1 border-l-0 border-t-0",
];

function Panel({ points, size, delay, className = "" }) {
  const s = SIZES[size];
  return (
    <span
      className={`absolute inset-0 flex items-center justify-center overflow-hidden rounded-lg border border-(--day) bg-white/90 font-pixel text-(--day) dark:border-(--night) dark:bg-[color-mix(in_oklab,var(--night)_14%,#120d2c)] dark:text-(--night) dark:[text-shadow:0_0_14px_var(--night)] ${s.text} ${className}`}
    >
      <span
        className="qn-scan absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-transparent to-(--day)/25 dark:to-(--night)/30"
        style={{ animationDelay: `${delay}s` }}
      />
      {CORNERS.map((c) => (
        <span key={c} className={`absolute border-(--day) dark:border-(--night) ${s.corner} ${c}`} />
      ))}
      <span className="relative">{points}</span>
    </span>
  );
}

/**
 * @param {object} props
 * @param {number} props.points
 * @param {boolean} props.used
 * @param {boolean} props.opening The tile that was just played.
 * @param {number} props.ci Column.
 * @param {number} props.qi Row.
 * @param {"host"|"tv"|"remote"} props.size
 */
export default function HoloTile({ points, used, opening, ci, qi, size }) {
  const [night, day] = HEAT[qi % HEAT.length];
  const colors = { "--night": night, "--day": day };
  const panel = (className) => (
    <Panel points={points} size={size} delay={(ci + qi * 2) * 0.22 - 6} className={className} />
  );
  if (!used)
    return (
      <span className="absolute inset-0 shadow-lg" style={colors}>
        {panel()}
      </span>
    );
  const { uri } = planetPicture(worldAt(ci * 3 + qi).planet, 14);
  return (
    <span
      className="absolute inset-0 overflow-hidden rounded-lg border border-stone-300/70 bg-white/45 dark:border-stone-700 dark:bg-stone-950/60"
      style={colors}
    >
      <img
        src={uri}
        alt=""
        className={`absolute inset-[9%] m-auto h-[82%] max-w-[88%] object-contain opacity-80 [image-rendering:pixelated] ${opening ? "qn-pop" : ""}`}
      />
      {opening && (
        <>
          <span className="qn-holo-left absolute inset-0">{panel("[clip-path:inset(0_50%_0_0)]")}</span>
          <span className="qn-holo-right absolute inset-0">{panel("[clip-path:inset(0_0_0_50%)]")}</span>
        </>
      )}
    </span>
  );
}
