/* ====================================================================
   JEOPARDY BOARD — categories and point values (host, TV, host remote)
   --------------------------------------------------------------------
   One board for three screens: host and remote can pick a tile, the TV
   only shows it. The first time it appears, its values pop up one after
   the other. In the Christmas Edition it is a wall of Advent doors: the
   tile just played swings open and shows an ornament.
   ==================================================================== */

import { FOCUS } from "./ui.jsx";
import { useEdition } from "./EditionProvider.jsx";
import Ornament from "./xmas/Ornament.jsx";
import { DOOR_INSIDE, ORNAMENT_KEYS, PLANKS } from "./xmas/art.js";

const SIZES = {
  host: {
    grid: "gap-2",
    head: "px-2 py-3 text-xs md:text-sm",
    tile: "h-16 text-xl md:h-20 md:text-2xl",
    door: "h-16 text-lg md:h-20 md:text-xl",
    ornament: 32,
  },
  tv: {
    grid: "mx-auto min-h-0 w-full max-w-6xl gap-3",
    head: "px-3 py-4 text-xl",
    tile: "min-h-0 text-5xl",
    door: "min-h-0 text-4xl",
    ornament: 60,
  },
  remote: {
    grid: "gap-1.5",
    head: "px-1 py-2 text-[10px] leading-tight [overflow-wrap:anywhere]",
    tile: "h-12 text-base",
    door: "h-12 text-xs",
    ornament: 22,
  },
};

const CLOSED = "border-stone-200 bg-white text-indigo-600 dark:border-stone-700 dark:bg-stone-800 dark:text-indigo-300";
const CLOSED_HOVER =
  "hover:-translate-y-0.5 hover:border-indigo-400 hover:bg-indigo-50 hover:shadow-md dark:hover:border-indigo-500 dark:hover:bg-stone-700";
const USED = "border-stone-100 bg-stone-50 dark:border-stone-800 dark:bg-stone-900";

/** The shut door: planks in red or green, a gold number and a knob. */
function DoorFront({ red, points }) {
  return (
    <span
      className="absolute inset-0 flex items-center justify-center rounded-lg border-2 border-black/30 font-pixel text-amber-300 [text-shadow:0_2px_0_rgb(0_0_0/0.45)]"
      style={{ background: `${PLANKS}, linear-gradient(${red ? "#c81e1e, #7f1d1d" : "#1d7a43, #14532d"})` }}
    >
      {points}
      <span className="absolute right-[6%] top-[44%] aspect-square h-[12%] rounded-full bg-amber-300 shadow-[0_1px_0_0_#b45309]" />
    </span>
  );
}

/**
 * @param {object} props
 * @param {{cats: Array<{name: string, tiles: Array<{points: number, used: boolean}>}>, last: (string|null)}} props.board
 *   From `jeopardyBoard` (lib/model.js).
 * @param {(ci: number, qi: number) => void} [props.onPick] Turns the open tiles into buttons.
 * @param {"host"|"tv"|"remote"} [props.size]
 */
export default function JeopardyBoard({ board, onPick, size = "host" }) {
  const { xmas } = useEdition();
  const s = SIZES[size];
  const { cats, last } = board;
  const rows = Math.max(0, ...cats.map((c) => c.tiles.length));
  const fresh = !last; // nothing played yet

  const tile = ({ points, used }, ci, qi) => {
    const key = `${ci}-${qi}`;
    const red = (ci + qi) % 2 === 1;
    const Tag = onPick ? "button" : "div";
    return (
      <Tag
        key={key}
        {...(onPick ? { disabled: used, onClick: () => onPick(ci, qi) } : {})}
        className={`relative flex items-center justify-center rounded-xl font-bold transition ${fresh ? "qn-pop" : ""} ${
          onPick ? `active:scale-95 ${FOCUS}` : ""
        } ${
          xmas
            ? `${s.door} ${used ? "" : "shadow-md"} ${onPick && !used ? "hover:-translate-y-0.5 hover:brightness-110" : ""}`
            : `border ${s.tile} ${used ? USED : `${CLOSED} ${onPick ? CLOSED_HOVER : ""}`}`
        }`}
        style={{
          ...(fresh ? { animationDelay: `${((ci * 7 + qi * 5) % 13) * 60}ms` } : {}),
          ...(xmas ? { perspective: 600 } : {}),
        }}
      >
        {!xmas && !used && points}
        {xmas && !used && <DoorFront red={red} points={points} />}
        {xmas && used && (
          <>
            <span
              className="absolute inset-0 flex items-center justify-center rounded-lg border-2 border-amber-500/60"
              style={{ background: DOOR_INSIDE }}
            >
              <Ornament name={ORNAMENT_KEYS[(ci * 5 + qi * 3) % ORNAMENT_KEYS.length]} size={s.ornament} />
            </span>
            {key === last && (
              <span className="qn-door-leaf absolute inset-0">
                <DoorFront red={red} points={points} />
              </span>
            )}
          </>
        )}
      </Tag>
    );
  };

  return (
    <div
      className={`grid ${s.grid}`}
      style={{
        gridTemplateColumns: `repeat(${cats.length}, minmax(0, 1fr))`,
        // on the TV everything has to fit, so its rows give way when there are many
        ...(size === "tv" ? { gridTemplateRows: `auto repeat(${rows}, minmax(0, 9rem))` } : {}),
      }}
    >
      {cats.map((c, ci) => (
        <div
          key={ci}
          className={`flex items-center justify-center rounded-xl bg-stone-900 text-center font-semibold uppercase tracking-wide text-white dark:bg-stone-700 ${s.head}`}
        >
          {c.name || "—"}
        </div>
      ))}
      {Array.from({ length: rows }, (_, qi) =>
        cats.map((c, ci) => (c.tiles[qi] ? tile(c.tiles[qi], ci, qi) : <div key={`${ci}-${qi}`} />)),
      )}
    </div>
  );
}
