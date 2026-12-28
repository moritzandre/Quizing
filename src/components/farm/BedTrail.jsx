/* ====================================================================
   BED TRAIL — the quiz as one long bed with a plot for every round
   --------------------------------------------------------------------
   Stands under the title when a round begins. What has been played is
   harvested and lies in a basket, what is to come is still small, and in
   between the plant of this round shoots up in front of somebody who has
   come over from the last plot (bedEngine.js).
   ==================================================================== */

import { useEffect, useRef } from "react";
import { playCanvas } from "../scene/playCanvas.js";
import { useWindowSize } from "../useWindowSize.js";
import { createBed, STILL } from "./bedEngine.js";
import { planBed } from "./bedPlan.js";
import { useOutside } from "./useOutside.js";

/**
 * @param {object} props
 * @param {number} props.current Index of the round being opened (0-based).
 * @param {number} props.total Number of rounds.
 * @param {boolean} [props.present] Larger, for the TV.
 */
export default function BedTrail({ current, total, present = false }) {
  const canvas = useRef(null);
  const { w, h } = useWindowSize();
  const { night, season } = useOutside();
  useEffect(() => {
    if (total < 2) return;
    const plan = planBed({ w, h, present, total, current });
    const draw = createBed({ plan, current, night, season });
    return playCanvas(canvas.current, plan.W, plan.H, draw, { still: STILL });
  }, [w, h, present, total, current, night, season]);

  if (total < 2) return null;
  const { W, H, zoom, build } = planBed({ w, h, present, total, current });
  return (
    <canvas
      ref={canvas}
      aria-hidden
      className="qn-arrive block max-w-none [image-rendering:pixelated]"
      // in the middle, even where it is wider than the text around it
      style={{
        width: W * zoom,
        height: H * zoom,
        marginTop: -build.over * zoom,
        marginLeft: `calc(50% - ${(W * zoom) / 2}px)`,
      }}
    />
  );
}
