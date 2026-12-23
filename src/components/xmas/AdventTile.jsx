/* ====================================================================
   ADVENT TILE — a jeopardy value behind a little door
   --------------------------------------------------------------------
   Planks in red or green with a gold number and a knob. The door that was
   just played swings open; behind every open one hangs an ornament.
   ==================================================================== */

import Ornament from "./Ornament.jsx";
import { DOOR_INSIDE, ORNAMENT_KEYS, PLANKS } from "./art.js";

const SIZES = {
  host: { text: "text-lg md:text-xl", ornament: 32 },
  tv: { text: "text-4xl", ornament: 60 },
  remote: { text: "text-xs", ornament: 22 },
};

function Door({ red, points, text }) {
  return (
    <span
      className={`absolute inset-0 flex items-center justify-center rounded-lg border-2 border-black/30 font-pixel text-amber-300 [text-shadow:0_2px_0_rgb(0_0_0/0.45)] ${text}`}
      style={{ background: `${PLANKS}, linear-gradient(${red ? "#c81e1e, #7f1d1d" : "#1d7a43, #14532d"})` }}
    >
      {points}
      <span className="absolute right-[6%] top-[44%] aspect-square h-[12%] rounded-full bg-amber-300 shadow-[0_1px_0_0_#b45309]" />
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
export default function AdventTile({ points, used, opening, ci, qi, size }) {
  const { text, ornament } = SIZES[size];
  const door = <Door red={(ci + qi) % 2 === 1} points={points} text={text} />;
  if (!used) return <span className="absolute inset-0 rounded-lg shadow-md">{door}</span>;
  return (
    <span className="absolute inset-0" style={{ perspective: 600 }}>
      <span
        className="absolute inset-0 flex items-center justify-center rounded-lg border-2 border-amber-500/60"
        style={{ background: DOOR_INSIDE }}
      >
        <Ornament name={ORNAMENT_KEYS[(ci * 5 + qi * 3) % ORNAMENT_KEYS.length]} size={ornament} />
      </span>
      {opening && <span className="qn-door-leaf absolute inset-0">{door}</span>}
    </span>
  );
}
