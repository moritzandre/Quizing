/* ====================================================================
   PETAL CLOCK — the question timer as a sunflower
   --------------------------------------------------------------------
   Stands next to the countdown pill and loses its petals, one after the
   other. All the painting is in petalEngine.js; this file only decides how
   big the flower is: as high as its row on the host's page, and larger on a
   big TV, where it reaches a little beyond its row (which stays as it is, so
   nothing moves when the clock goes).
   ==================================================================== */

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useWindowSize } from "../useWindowSize.js";
import { ROOM, growSunflower } from "./petalEngine.js";

/** Screen pixels per art pixel, the height of the plant in art pixels, how far it stands below its row (px). */
const SIZES = {
  page: { zoom: 2, tall: 40, below: 0 },
  tv: { zoom: 3, tall: 33, below: 16 },
};

/**
 * @param {object} props
 * @param {number} props.left Share of the time that is left, 1 → 0.
 * @param {boolean} [props.hurry] The last few seconds.
 */
export default function PetalClock({ left, hurry = false }) {
  const canvas = useRef(null);
  const flower = useRef(null);
  const { h } = useWindowSize();
  const [size, setSize] = useState("page");
  useLayoutEffect(() => {
    setSize(h >= 860 && canvas.current.closest(".qn-present") ? "tv" : "page");
  }, [h]);
  const { zoom, tall, below } = SIZES[size];

  const now = useRef(null);
  now.current = { left, hurry };
  useEffect(() => {
    const sub = zoom * Math.min(2, Math.ceil(window.devicePixelRatio || 1));
    flower.current = growSunflower(canvas.current, { tall, sub, ...now.current });
    return () => flower.current.stop();
  }, [zoom, tall]);
  useEffect(() => flower.current.show(left, hurry), [left, hurry]);

  return (
    <span aria-hidden className="relative inline-block h-20 shrink-0" style={{ width: 29 * zoom }}>
      <canvas
        ref={canvas}
        className="pointer-events-none absolute left-1/2 max-w-none -translate-x-1/2 [image-rendering:pixelated]"
        style={{ width: ROOM.W * zoom, height: (ROOM.air + tall) * zoom, bottom: -below }}
      />
    </span>
  );
}
