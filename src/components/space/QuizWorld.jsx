/* ====================================================================
   QUIZ WORLD — every quiz in the list is a planet of its own
   --------------------------------------------------------------------
   It turns slowly, and speeds up while the pointer is over its card.
   ==================================================================== */

import { useEffect, useRef } from "react";
import { playCanvas } from "../scene/playCanvas.js";
import { createPlanet, drawPlanet, worldAt } from "./planets.js";

const SIZE = 43; // in art pixels; odd, so that there is a middle one

/** @param {{n: number}} props Which stop of the journey it is (0-based). It fills its parent. */
export default function QuizWorld({ n }) {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current;
    const card = canvas.closest(".qn-panel") || canvas;
    const world = worldAt(n).planet;
    // as big as it can be with its ring, or its air
    const planet = createPlanet(world, Math.floor((SIZE / 2 - 1) / (world.ring?.to ?? 1.15)));
    let at = n * 0.37;
    let speed = 0;
    let over = false;
    let stop = null;
    const draw = (ctx, _t, dt) => {
      speed += ((over ? 0.4 : 0.05) - speed) * (1 - Math.exp(-5 * dt));
      at += speed * dt;
      planet.turn(at);
      drawPlanet(ctx, planet, SIZE / 2, SIZE / 2);
    };
    const enter = () => (over = true);
    const leave = () => (over = false);
    card.addEventListener("pointerenter", enter);
    card.addEventListener("pointerleave", leave);
    // only the ones in sight turn
    const watch = new IntersectionObserver(([entry]) => {
      stop?.();
      stop = entry.isIntersecting ? playCanvas(canvas, SIZE, SIZE, draw, { sub: 1 }) : null;
    });
    watch.observe(canvas);
    return () => {
      watch.disconnect();
      stop?.();
      card.removeEventListener("pointerenter", enter);
      card.removeEventListener("pointerleave", leave);
    };
  }, [n]);
  return <canvas ref={ref} aria-hidden className="h-full w-full [image-rendering:pixelated]" />;
}
