/* ====================================================================
   CROP EMBLEM — every quiz in the list has something else in its pot
   --------------------------------------------------------------------
   It hops while the pointer is over its card, and somebody comes to have a
   look (emblemLife.js). For that it needs a little more room than its place
   on the card, on all sides.
   ==================================================================== */

import { useEffect, useRef } from "react";
import { playCanvas } from "../scene/playCanvas.js";
import { SIZE } from "./emblemArt.js";
import { ROOM, WIDE, createEmblem } from "./emblemLife.js";

const place = { left: `${(-100 * ROOM) / SIZE}%`, top: `${(-100 * ROOM) / SIZE}%`, width: `${(100 * WIDE) / SIZE}%` };

/* A whole list of them is painted one after the other, one per frame: all at once would be felt. */
const queue = [];
function next() {
  queue.shift()();
  if (queue.length) requestAnimationFrame(next);
}
const inTurn = (paint) => queue.push(paint) === 1 && requestAnimationFrame(next);

/** @param {{n: number}} props Which quiz of the list it is (0-based). It fills its parent. */
export default function CropEmblem({ n }) {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current;
    const card = canvas.closest(".qn-panel") || canvas.parentElement;
    let emblem = null;
    let inSight = false;
    let stop = null;
    const play = () => {
      if (!inSight || stop) return;
      emblem ??= createEmblem(n);
      stop = playCanvas(canvas, WIDE, WIDE, emblem.draw);
    };
    const enter = () => emblem?.watch(true);
    const leave = () => emblem?.watch(false);
    card.addEventListener("pointerenter", enter);
    card.addEventListener("pointerleave", leave);
    // only the ones in sight move
    const watch = new IntersectionObserver(([entry]) => {
      inSight = entry.isIntersecting;
      if (inSight) return inTurn(play);
      stop?.();
      stop = null;
    });
    watch.observe(canvas);
    return () => {
      inSight = false;
      watch.disconnect();
      stop?.();
      card.removeEventListener("pointerenter", enter);
      card.removeEventListener("pointerleave", leave);
    };
  }, [n]);
  return (
    <div className="relative h-full w-full">
      <canvas
        ref={ref}
        aria-hidden
        className="pointer-events-none absolute max-w-none [image-rendering:pixelated]"
        style={place}
      />
    </div>
  );
}
