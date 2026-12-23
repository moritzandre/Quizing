/* ====================================================================
   PLAIN PICTURE — a picture stage without an edition
   --------------------------------------------------------------------
   Stands in for the edition's own (scene/PictureCanvas.jsx says what the
   props mean) until that is there, and for good when it can't be loaded.
   Hides the picture just as well.
   ==================================================================== */

import { useMemo } from "react";
import { GRIDS, goneAt, leaveOrder } from "./scene/pictures.js";

/** The pieces that still lie on the picture. */
function Covers({ grid: [cols, rows], progress }) {
  const order = useMemo(() => leaveOrder(cols * rows), [cols, rows]);
  const lying = new Set(order.slice(goneAt(order.length, progress)));
  return (
    <div
      className="absolute inset-0 grid"
      style={{ gridTemplateColumns: `repeat(${cols}, 1fr)`, gridTemplateRows: `repeat(${rows}, 1fr)` }}
    >
      {order.map((_, i) => (
        <div
          key={i}
          className={`transition-opacity duration-300 ${lying.has(i) ? "bg-stone-300 opacity-100 dark:bg-stone-700" : "opacity-0"}`}
        />
      ))}
    </div>
  );
}

export default function PlainPicture({ shape, img, effect = null, progress = 1, value = null, children }) {
  return (
    <div
      className="relative mx-auto overflow-hidden rounded-2xl border border-stone-200 bg-stone-100 dark:border-stone-800 dark:bg-stone-800"
      style={{ aspectRatio: shape, width: `min(100%, ${shape} * max(10rem, min(74vh, 100cqh)))` }}
    >
      {effect in GRIDS ? (
        <>
          <img src={img?.src} alt="" className="block h-full w-full" />
          <Covers grid={GRIDS[effect]} progress={progress} />
        </>
      ) : (
        children
      )}
      {value != null && (
        <span className="absolute bottom-2 left-1/2 -translate-x-1/2 rounded-full bg-stone-900/80 px-3 py-1 font-pixel text-sm tabular-nums text-white">
          {value}
        </span>
      )}
    </div>
  );
}
