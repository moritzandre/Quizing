/* ====================================================================
   EVERYBODY ON A SCALE (for viewers)
   --------------------------------------------------------------------
   Faces like balloons above a bar of whatever kind, each with a string to the
   spot it belongs to. They drop from above, or walk in from one of its ends.
   However close together the spots are, the faces stand side by side, and it
   is always as high.
   ==================================================================== */

import { useLayoutEffect, useRef, useState } from "react";
import { Avatar } from "../../ui.jsx";
import { sideBySide } from "./spread.js";

const FACE = 3.75; // rem
const STRING = 2; // … and how far above the bar they are

/** Its height, for whoever has to keep the room free. */
export const CROWD = `${FACE + STRING}rem`;

/** How many faces have room side by side. */
function useRoomFor(ref) {
  const [faces, setFaces] = useState(16);
  useLayoutEffect(() => {
    const el = ref.current;
    const measure = () => {
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
      if (el.offsetWidth) setFaces(el.offsetWidth / (FACE * rem));
    };
    measure();
    const resized = new ResizeObserver(measure);
    resized.observe(el);
    return () => resized.disconnect();
  }, [ref]);
  return faces;
}

/**
 * @param {object} props
 * @param {Array<{id: string, value: number, from?: number, name: string, color?: string, emoji?: string}>} props.marks
 *   in the order in which they come. `value`: where they belong (0–100), `from`: where they walk in
 * @param {string} [props.after] when the first one comes
 * @param {string} [props.className]
 */
export default function Crowd({ marks, after = "0.7s", className = "" }) {
  const ref = useRef(null);
  const faces = useRoomFor(ref);
  const places = sideBySide(
    marks.map((one) => one.value),
    100 / faces,
  );
  return (
    <div
      ref={ref}
      className={`relative shrink-0 [container-type:inline-size] ${className}`}
      style={{ height: CROWD, "--after": after }}
    >
      {marks.map(({ id, value, from, color = "#6366f1", ...who }, i) => {
        const aside = ((places[i] - value) / 100) * faces * FACE;
        const up = STRING + FACE / 2;
        return (
          <div key={id} className="absolute bottom-0" style={{ left: `${value}%` }}>
            <div
              className={from == null ? "qn-drop" : "qn-walk"}
              style={{ "--i": i, "--way": from == null ? undefined : `${from - value}cqw` }}
            >
              <span
                className="absolute bottom-0 w-2 origin-bottom -translate-x-1/2 rounded-full"
                style={{
                  height: `${Math.hypot(aside, up)}rem`,
                  rotate: `${Math.atan2(aside, up)}rad`,
                  background: color,
                }}
              />
              <span className="absolute -translate-x-1/2" style={{ left: `${aside}rem`, bottom: `${STRING}rem` }}>
                <Avatar name={who.name} emoji={who.emoji} color={color} size={`${FACE}rem`} />
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
