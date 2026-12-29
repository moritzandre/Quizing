/* ====================================================================
   WARP GATE — every round is a jump to another world
   --------------------------------------------------------------------
   A shut iris with the round's number on it. Its lamps light up, it turns
   open, and the world this round is played on comes into view while the
   whole base behind the page travels there (the "warp" cue). The host's gate
   makes a sound, the TV's only tells its scenery. Under reduced motion it
   stands open.
   ==================================================================== */

import { useEffect, useRef } from "react";
import { emitCue } from "../../lib/cues.js";
import { playSound } from "../../lib/sound.js";
import { TYPES, accentFor } from "../ui.jsx";
import { OPENS, openGate } from "./gateEngine.js";
import { worldAt } from "./planets.js";

/**
 * @param {object} props
 * @param {string} props.type Round type (a TYPES key).
 * @param {number} props.n The round's number (1-based).
 * @param {boolean} [props.present] Larger and silent, for the TV.
 */
export default function WarpGate({ type, n, present = false }) {
  const canvas = useRef(null);
  const Icon = TYPES[type]?.icon;
  useEffect(() => {
    const stop = openGate(canvas.current, worldAt(n - 1));
    const announce = present ? emitCue : playSound;
    const id = setTimeout(() => announce("warp", { n: n - 1 }), OPENS * 1000);
    return () => {
      clearTimeout(id);
      stop();
    };
  }, [n, present]);

  return (
    <div
      key={n}
      className={`qn-gate relative mx-auto ${present ? "h-[36vh] w-[36vh]" : "size-56 short:[.qn-onair_&]:size-48"}`}
    >
      <canvas ref={canvas} className="h-full w-full [image-rendering:pixelated]" />
      <span
        className={`qn-gate-number absolute inset-0 flex items-center justify-center font-pixel text-white ${present ? "text-[9vh]" : "text-6xl"}`}
      >
        {n}
      </span>
      {Icon && (
        <span className="absolute inset-x-0 -bottom-[6%] flex justify-center">
          <span
            className={`qn-gate-badge flex aspect-square items-center justify-center rounded-2xl shadow-lg ring-4 ring-white/80 ${present ? "w-[9.5vh]" : "w-14"} ${accentFor(type).solid}`}
          >
            <Icon className="h-1/2 w-1/2 text-white" />
          </span>
        </span>
      )}
    </div>
  );
}
