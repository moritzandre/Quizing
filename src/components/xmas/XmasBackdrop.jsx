/* ====================================================================
   XMAS BACKDROP — winter scene + string lights, behind a screen's content
   --------------------------------------------------------------------
   Loaded lazily by Backdrop.jsx, so the classic edition never downloads
   it. The parent must be a `.qn-app-bg` surface: that class isolates its
   stacking context, which is what keeps z-index -1 above the surface's own
   colour and below everything on it.
   ==================================================================== */

import { useEffect, useRef } from "react";
import { attachScene } from "./winterScene.js";
import StringLights from "./StringLights.jsx";

export default function XmasBackdrop() {
  const canvasRef = useRef(null);
  useEffect(() => attachScene(canvasRef.current), []);
  return (
    <div aria-hidden className="pointer-events-none fixed inset-x-0 top-0 -z-10 h-screen overflow-hidden">
      <canvas ref={canvasRef} className="block max-w-none [image-rendering:pixelated]" />
      <StringLights />
    </div>
  );
}
