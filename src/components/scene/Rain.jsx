/* ====================================================================
   RAIN — the confetti's engine
   --------------------------------------------------------------------
   Things tumble down the whole screen, once, in front of everything (which
   is why they are not where the component is, but in the body). What falls is
   up to whoever uses it: paper (../kit.jsx), planets (space), presents
   (Christmas).
   ==================================================================== */

import { useState } from "react";
import { createPortal } from "react-dom";

/**
 * @param {object} props
 * @param {number} [props.count] Number of pieces.
 * @param {(piece: {scale: number, i: number}) => object} props.look The style of piece number
 *   `i`. The fall owns `transform`, so sizes go into width and height.
 */
export default function Rain({ count = 120, look }) {
  const [pieces] = useState(() =>
    Array.from({ length: count }, (_, i) => ({
      i,
      left: (i / count) * 100 + (((i * 53) % 17) - 8),
      delay: ((i * 37) % 100) / 80,
      duration: 2.6 + ((i * 29) % 20) / 9,
      scale: 0.7 + ((i * 19) % 10) / 10,
    })),
  );
  return createPortal(
    <div aria-hidden className="pointer-events-none fixed inset-0 z-50 overflow-hidden">
      {pieces.map((p) => (
        <span
          key={p.i}
          className="qn-confetti-piece"
          style={{
            left: `${p.left}%`,
            animationDelay: `${p.delay}s`,
            animationDuration: `${p.duration}s`,
            ...look(p),
          }}
        />
      ))}
    </div>,
    document.body,
  );
}

/** A picture as the look of a falling piece, one of its pixels being `px` wide. */
export const falling = (uri, w, h, px) => ({
  width: `${Math.round(w * px)}px`,
  height: `${Math.round(h * px)}px`,
  background: `url("${uri}") center / contain no-repeat`,
  imageRendering: "pixelated",
  borderRadius: 0,
});
