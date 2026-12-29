/* ====================================================================
   TITLE DOT — the full stop after "Quiz Night" has sprouted
   --------------------------------------------------------------------
   A seedling on a crumb of soil, and on its leaves somebody who brings
   luck: a ladybird by day, a firefly at night (sproutEngine.js). Whoever
   comes too close with the pointer makes it fly off.
   ==================================================================== */

import { useEffect, useRef, useState } from "react";
import { playCanvas } from "../scene/playCanvas.js";
import { useWindowSize } from "../useWindowSize.js";
import { H, W, createSprout } from "./sproutEngine.js";

const isNight = () => document.documentElement.classList.contains("dark");

/** Sized by the font around it, in whole screen pixels per art pixel. */
export default function TitleDot() {
  const canvas = useRef(null);
  const sprout = useRef(null);
  const [zoom, setZoom] = useState(3);
  const { w } = useWindowSize(); // the headline is smaller on a phone
  useEffect(() => {
    setZoom(Math.floor(parseFloat(getComputedStyle(canvas.current).fontSize) / 24) || 1);
  }, [w]);
  useEffect(() => {
    sprout.current ??= createSprout();
    const draw = (ctx, t, dt) => sprout.current.draw(ctx, t, dt, isNight());
    const play = () => playCanvas(canvas.current, W, H, draw, { sub: zoom, still: 1 });
    let stop = play();
    // (a picture that stands still has to be told that night has fallen)
    const watch = new MutationObserver(() => {
      stop();
      stop = play();
    });
    watch.observe(document.documentElement, { attributeFilter: ["class"] });
    return () => {
      watch.disconnect();
      stop();
    };
  }, [zoom]);
  return (
    <span aria-hidden className="relative ml-[0.02em] inline-block h-[0.3em] w-[0.9em]">
      <canvas
        ref={canvas}
        onPointerEnter={() => sprout.current?.shoo()}
        className="absolute bottom-0 left-0 max-w-none [image-rendering:pixelated]"
        style={{ width: W * zoom, height: H * zoom }}
      />
    </span>
  );
}
