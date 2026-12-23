/* ====================================================================
   SCENE CANVAS — a stage (stage.js) behind a screen's content
   --------------------------------------------------------------------
   The parent must be a `.qn-app-bg` surface: that class isolates its
   stacking context, which is what keeps z-index -1 above the surface's own
   colour and below everything on it.
   ==================================================================== */

import { useEffect, useRef } from "react";

/**
 * @param {object} props
 * @param {(canvas: HTMLCanvasElement) => () => void} props.attach A stage's `attach`.
 * @param {React.ReactNode} [props.children] Things hanging in front of the scenery.
 */
export default function SceneCanvas({ attach, children }) {
  const canvasRef = useRef(null);
  useEffect(() => attach(canvasRef.current), [attach]);
  return (
    <div aria-hidden className="pointer-events-none fixed inset-x-0 top-0 -z-10 h-screen overflow-hidden">
      <canvas ref={canvasRef} className="block max-w-none [image-rendering:pixelated]" />
      {children}
    </div>
  );
}
