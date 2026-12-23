/* ====================================================================
   FX CANVAS — the canvas in front of everything, for fxStage.js
   --------------------------------------------------------------------
   Mounted once at the app's root. It never takes a tap and is hidden while
   nothing is happening.
   ==================================================================== */

import { useEffect, useRef } from "react";

/**
 * @param {object} props
 * @param {(canvas: HTMLCanvasElement) => () => void} props.start An edition's effects.
 */
export default function FxCanvas({ start }) {
  const ref = useRef(null);
  useEffect(() => start(ref.current), [start]);
  return (
    <canvas
      ref={ref}
      aria-hidden
      className="pointer-events-none fixed left-0 top-0 z-[70] hidden max-w-none [image-rendering:pixelated]"
    />
  );
}
