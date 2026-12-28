/* ====================================================================
   ROUND PLANT — every round grows out of the ground
   --------------------------------------------------------------------
   A seed, a little water, and up comes a plant whose bud pops open: out
   jumps what the round is about (plantEngine.js, plantThemes.js). With it
   the season changes in the whole valley (the "warp" cue). The host's plant
   makes the sounds, the TV's only tells its scenery. Under reduced motion it
   stands in full bloom.
   ==================================================================== */

import { useEffect, useRef } from "react";
import { emitCue } from "../../lib/cues.js";
import { playSound } from "../../lib/sound.js";
import { clamp } from "../scene/pixelTools.js";
import { useWindowSize } from "../useWindowSize.js";
import { PLANT, openPlant } from "./plantEngine.js";

/**
 * @param {object} props
 * @param {string} props.type Round type (a TYPES key).
 * @param {number} props.n The round's number (1-based).
 * @param {boolean} [props.present] Silent, for the TV.
 */
export default function RoundPlant({ type, n, present = false }) {
  const canvas = useRef(null);
  const { w, h } = useWindowSize();
  // whole multiples only, so every art pixel is the same size
  const zoom = clamp(Math.floor(Math.min((h * 0.33) / PLANT.room, w / PLANT.W)), 2, 8);
  const sub = useRef(zoom);
  useEffect(() => {
    const tell = present ? emitCue : playSound;
    let turn = 0;
    const stop = openPlant(canvas.current, {
      type,
      n,
      sub: sub.current,
      onLand: () => tell("sow"),
      onPop: () => {
        tell("bloom", { type, n });
        // a moment later the wind that brings the new season sweeps over the valley
        turn = setTimeout(() => tell("warp", { n: n - 1 }), 250);
      },
    });
    return () => {
      clearTimeout(turn);
      stop();
    };
  }, [type, n, present]);

  return (
    <div
      key={n}
      className="qn-plant relative mx-auto max-w-full"
      style={{ width: PLANT.W * zoom, height: PLANT.room * zoom }}
    >
      <canvas
        ref={canvas}
        className="pointer-events-none absolute left-1/2 max-w-none -translate-x-1/2 [image-rendering:pixelated]"
        style={{ width: PLANT.W * zoom, height: PLANT.H * zoom, bottom: -PLANT.below * zoom }}
      />
    </div>
  );
}
