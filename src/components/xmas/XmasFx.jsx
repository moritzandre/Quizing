/* ====================================================================
   XMAS FX — the canvas in front of everything, for fxEngine.js
   --------------------------------------------------------------------
   Mounted once at the app's root while the Christmas Edition is on. It
   never takes a tap and is hidden while nothing is happening.
   ==================================================================== */

import { useEffect, useRef } from "react";
import { startFx } from "./fxEngine.js";

export default function XmasFx() {
  const ref = useRef(null);
  useEffect(() => startFx(ref.current), []);
  return (
    <canvas
      ref={ref}
      aria-hidden
      className="pointer-events-none fixed left-0 top-0 z-[70] hidden max-w-none [image-rendering:pixelated]"
    />
  );
}
