/* ====================================================================
   BUNTING — patchwork pennants and lanterns along the top of every screen
   --------------------------------------------------------------------
   Hangs in front of the valley (a child of its SceneCanvas) and takes part
   in the game like the other editions' lights: useLightShow says which show
   is on, buntingEngine.js plays it.
   ==================================================================== */

import { useEffect, useRef } from "react";
import { artPixel } from "../scene/stage.js";
import { useElementWidth } from "../scene/useElementWidth.js";
import { useLightShow } from "../scene/useLightShow.js";
import { useWindowSize } from "../useWindowSize.js";
import { DROP, hangBunting } from "./buntingEngine.js";

/** Screen pixels per art pixel: the valley's, but finer on a TV, or it would hang down into the page's first line. */
const zoomFor = (w, h) => Math.min(artPixel(w, h), w < 2560 ? 3 : 4);

export default function Bunting() {
  const [ref, width] = useElementWidth();
  const canvas = useRef(null);
  const bunting = useRef(null);
  const mode = useLightShow();
  const { w, h } = useWindowSize();
  const zoom = zoomFor(w, h);
  const W = Math.ceil(width / zoom);
  useEffect(() => {
    if (!W) return;
    bunting.current = hangBunting(canvas.current, { W, sub: zoom });
    return () => {
      bunting.current.stop();
      bunting.current = null;
    };
  }, [W, zoom]);
  useEffect(() => bunting.current?.play(mode), [mode]);
  return (
    <div ref={ref} data-mode={mode} className="absolute inset-x-0 top-0 h-12">
      <canvas
        ref={canvas}
        className="absolute left-0 top-0 max-w-none [image-rendering:pixelated]"
        style={{ width: W * zoom, height: DROP * zoom }}
      />
    </div>
  );
}
