/* ====================================================================
   THE JEOPARDY BOARD (for viewers)
   --------------------------------------------------------------------
   It has the whole stage to itself. The tiles are the edition's: holograms,
   the doors of an Advent calendar.
   ==================================================================== */

import { BoardTile } from "../../kit.jsx";
import Fit from "./Fit.jsx";
import { CATEGORIES } from "./sizes.js";
import { withBreaks } from "./syllables.js";

/** @param {{board: {cats: Array<{name: string, tiles: Array<{points: number, used: boolean}>}>, last: ?string}}} props */
export default function Board({ board: { cats, last } }) {
  const rows = Math.max(1, ...cats.map((one) => one.tiles.length));
  const digits = Math.max(2, ...cats.flatMap((one) => one.tiles.map(({ points }) => String(points).length)));
  const fresh = !last; // nothing has been played yet: the tiles come one after the other
  return (
    <Fit sizes={CATEGORIES} again={`${cats.length} ${rows}`}>
      <div
        className="qn-board grid min-h-0 flex-1 gap-3"
        style={{
          "--digits": digits,
          gridTemplateColumns: `repeat(${cats.length}, minmax(0, 1fr))`,
          gridTemplateRows: `auto repeat(${rows}, minmax(3.25rem, 1fr))`,
        }}
      >
        {cats.map((one, ci) => (
          <div
            key={ci}
            className="flex items-center justify-center rounded-2xl bg-stone-900 px-1.5 pb-2 pt-3 text-center text-(length:--say) leading-[1.05] text-white dark:bg-stone-700"
          >
            <span data-lines="say" className="min-w-0 text-balance [overflow-wrap:anywhere]">
              {withBreaks(one.name) || "—"}
            </span>
          </div>
        ))}
        {cats.flatMap((one, ci) =>
          one.tiles.map((tile, qi) => (
            <div
              key={`${ci}-${qi}`}
              className={`relative [container-type:size] ${fresh ? "qn-pop" : ""}`}
              style={{
                gridArea: `${qi + 2} / ${ci + 1}`,
                animationDelay: fresh ? `${((ci * 7 + qi * 5) % 13) * 60}ms` : undefined,
              }}
            >
              <BoardTile {...tile} opening={`${ci}-${qi}` === last} ci={ci} qi={qi} size="tv" />
            </div>
          )),
        )}
      </div>
    </Fit>
  );
}
