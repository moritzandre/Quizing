/* ====================================================================
   ROSETTE — first to buzz, first prize at the county fair
   --------------------------------------------------------------------
   What the phone of the fastest finger shows. How it moves: firstEngine.js.
   ==================================================================== */

import { useEffect, useRef } from "react";
import { AIR, H, W, playFirst } from "./firstEngine.js";

const ART = 3; // screen pixels per art pixel

export default function Rosette() {
  const canvas = useRef(null);
  useEffect(() => playFirst(canvas.current), []);
  return (
    <div
      aria-hidden
      className="qn-rosette qn-pop relative mx-auto mb-4"
      style={{ width: W * ART, height: (H - AIR) * ART }}
    >
      <canvas
        ref={canvas}
        className="absolute bottom-0 left-0 w-full [image-rendering:pixelated]"
        style={{ height: H * ART }}
      />
    </div>
  );
}
