/* ====================================================================
   WHAT A ROUND COMES OUT OF (for viewers): the edition's gate, enlarged
   --------------------------------------------------------------------
   The gates go by the height of a window, and the stage of a stream is low.
   So it is enlarged until its place is full, in whole pixels of its art.
   ==================================================================== */

import { useLayoutEffect, useRef, useState } from "react";
import { RoundGate } from "../../kit.jsx";
import { gateNeeds } from "./sizes.js";

/** So many pixels of art a present and a plant are high. (For a gate that isn't, some of its pixels get wider than others.) */
const ART = 70;

/**
 * @param {object} props
 * @param {string} props.type
 * @param {number} props.n the round's number (1-based)
 * @param {boolean} props.whole there is room for what flies out of it as well
 * @param {string} props.className its place, with a size
 */
export default function Gate({ type, n, whole, className }) {
  const place = useRef(null);
  const piece = useRef(null);
  const [scale, setScale] = useState(1);
  useLayoutEffect(() => {
    const look = () => {
      const high = piece.current.offsetHeight;
      if (!high) return; // it is still on its way
      const reach = piece.current.querySelector("canvas")?.offsetHeight ?? high;
      const needs = gateNeeds(high, reach, whole);
      const pixel = Math.max(1, Math.round(high / ART));
      setScale(Math.max(1, Math.floor((place.current.offsetHeight / needs) * pixel)) / pixel);
    };
    const resized = new ResizeObserver(look);
    resized.observe(place.current);
    resized.observe(piece.current);
    look();
    return () => resized.disconnect();
  }, [whole]);
  return (
    <div ref={place} data-loose className={`relative ${className}`}>
      <div
        ref={piece}
        className="absolute bottom-[6%] left-1/2 origin-bottom"
        style={{ transform: `translateX(-50%) scale(${scale})` }}
      >
        <RoundGate type={type} n={n} present />
      </div>
    </div>
  );
}
