/* ====================================================================
   JEOPARDY BOARD — categories and point values (host, TV, host remote)
   --------------------------------------------------------------------
   One board for three screens: host and remote can pick a tile, the TV
   only shows it. The first time it appears, its tiles pop up one after
   the other. What a tile looks like, and how it opens, is up to the
   edition (kit.jsx): holograms in space, a wall of Advent doors at
   Christmas.
   ==================================================================== */

import { BoardTile } from "./kit.jsx";
import { FOCUS } from "./ui.jsx";

const SIZES = {
  host: { grid: "gap-2", head: "px-2 py-3 text-xs md:text-sm", tile: "h-16 md:h-20" },
  tv: { grid: "mx-auto min-h-0 w-full max-w-6xl gap-3", head: "px-3 py-4 text-xl", tile: "min-h-0" },
  remote: {
    grid: "gap-1.5",
    head: "px-1 py-2 text-[10px] leading-tight [overflow-wrap:anywhere]",
    tile: "h-12",
  },
};

/**
 * @param {object} props
 * @param {{cats: Array<{name: string, tiles: Array<{points: number, used: boolean}>}>, last: (string|null)}} props.board
 *   From `jeopardyBoard` (lib/model.js).
 * @param {(ci: number, qi: number) => void} [props.onPick] Turns the open tiles into buttons.
 * @param {"host"|"tv"|"remote"} [props.size]
 */
export default function JeopardyBoard({ board, onPick, size = "host" }) {
  const s = SIZES[size];
  const { cats, last } = board;
  const rows = Math.max(0, ...cats.map((c) => c.tiles.length));
  const fresh = !last; // nothing played yet

  const tile = ({ points, used }, ci, qi) => {
    const key = `${ci}-${qi}`;
    const Tag = onPick ? "button" : "div";
    return (
      <Tag
        key={key}
        {...(onPick ? { disabled: used, onClick: () => onPick(ci, qi) } : {})}
        className={`relative rounded-xl transition duration-200 ${s.tile} ${fresh ? "qn-pop" : ""} ${
          onPick ? `active:scale-95 ${FOCUS}` : ""
        } ${onPick && !used ? "hover:-translate-y-1 hover:brightness-110" : ""}`}
        style={fresh ? { animationDelay: `${((ci * 7 + qi * 5) % 13) * 60}ms` } : undefined}
      >
        <BoardTile points={points} used={used} opening={key === last} ci={ci} qi={qi} size={size} />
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
          className={`qn-plank flex items-center justify-center rounded-xl bg-stone-900 text-center font-semibold uppercase tracking-wide text-white dark:bg-stone-700 farm:bg-linear-to-b farm:from-[#8a5730] farm:to-[#6d4223] farm:shadow-[0_3px_0_0_#3c2412] ${s.head}`}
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
