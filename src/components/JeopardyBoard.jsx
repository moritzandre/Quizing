/* ====================================================================
   JEOPARDY BOARD — categories and point values (host, TV, host remote)
   --------------------------------------------------------------------
   One board for three screens: host and remote can pick a tile, the TV
   only shows it. The first time it appears, its tiles pop up one after
   the other. What a tile looks like, and how it opens, is up to the
   edition (kit.jsx): holograms in space, a wall of Advent doors at
   Christmas, a garden on the farm.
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

/** What a line is measured with, or null where there is no canvas to be had. */
function takeRuler() {
  const ctx = globalThis.document?.createElement("canvas").getContext?.("2d") ?? null;
  if (ctx) ctx.font = `600 100px ${getComputedStyle(document.body).fontFamily}`;
  return ctx;
}
let ruler;
/** How wide a line is in capital letters, as a multiple of their size (without a ruler as wide as most of them are). */
function widthOf(line) {
  if (ruler === undefined) ruler = takeRuler();
  return ruler ? ruler.measureText(line.toUpperCase()).width / 100 : line.length * 0.7;
}
/** The same for a name that may take up two lines, but none of its words is to be cut in half. */
function widthOfName(name) {
  const words = name.trim().split(/\s+/);
  const inTwo = (i) => [words.slice(0, i), words.slice(i)].map((line) => widthOf(line.join(" ")));
  return Math.max(1, Math.min(...words.map((_, i) => Math.max(...inTwo(i)))));
}

/**
 * The stylesheet of an edition gets to know how much room the names of the categories need: `--cats` = how many there
 * are, `--wide` = how wide a name is (see `widthOfName`), `--widest` = the same for the one that needs the most room.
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
  const digits = Math.max(1, ...cats.flatMap((c) => c.tiles.map((q) => String(q.points).length)));
  const names = cats.map((c) => c.name || "—");
  const widths = names.map(widthOfName);
  const fresh = !last; // nothing played yet

  const tile = ({ points, used }, ci, qi) => {
    const key = `${ci}-${qi}`;
    const turn = (ci * 7 + qi * 5) % 13; // when it pops up
    const Tag = onPick ? "button" : "div";
    return (
      <Tag
        key={key}
        {...(onPick ? { disabled: used, onClick: () => onPick(ci, qi) } : {})}
        className={`relative rounded-xl transition duration-200 ${s.tile} ${fresh ? "qn-pop" : ""} ${
          onPick ? `active:scale-95 ${FOCUS}` : ""
        } ${onPick && !used ? "hover:-translate-y-1 hover:brightness-110" : ""}`}
        style={fresh ? { animationDelay: `${turn * 60}ms` } : undefined}
      >
        <BoardTile {...{ points, used, ci, qi, turn, rows, digits, size }} opening={key === last} />
      </Tag>
    );
  };

  return (
    <div
      className={`grid ${s.grid}`}
      data-size={size}
      style={{
        "--cats": cats.length,
        "--widest": Math.max(...widths),
        gridTemplateColumns: `repeat(${cats.length}, minmax(0, 1fr))`,
        // on the TV everything has to fit, so its rows give way when there are many
        ...(size === "tv" ? { gridTemplateRows: `auto repeat(${rows}, minmax(0, 9rem))` } : {}),
      }}
    >
      {names.map((name, ci) => (
        <div
          key={ci}
          className={`qn-board-head flex items-center justify-center rounded-xl bg-stone-900 text-center font-semibold uppercase tracking-wide text-white dark:bg-stone-700 ${s.head}`}
          style={{ "--wide": widths[ci] }}
        >
          {name}
        </div>
      ))}
      {Array.from({ length: rows }, (_, qi) =>
        cats.map((c, ci) => (c.tiles[qi] ? tile(c.tiles[qi], ci, qi) : <div key={`${ci}-${qi}`} />)),
      )}
    </div>
  );
}
