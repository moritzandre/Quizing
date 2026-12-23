/* ====================================================================
   ROUND GIFT — every round is a present
   --------------------------------------------------------------------
   It drops in, rattles, and out jumps what the round is about
   (giftEngine.js, giftThemes.js). The host's present makes a sound, the
   TV's only tells its scenery. Under reduced motion it stands open.
   ==================================================================== */

import { useEffect, useRef } from "react";
import { emitCue } from "../../lib/cues.js";
import { playSound } from "../../lib/sound.js";
import { clamp } from "../scene/pixelTools.js";
import { useWindowSize } from "../useWindowSize.js";
import { GIFT, openGift } from "./giftEngine.js";

/**
 * @param {object} props
 * @param {string} props.type Round type (a TYPES key).
 * @param {number} props.n The round's number (1-based).
 * @param {boolean} [props.present] Silent, for the TV.
 */
export default function RoundGift({ type, n, present = false }) {
  const canvas = useRef(null);
  const { w, h } = useWindowSize();
  // whole multiples only, so every art pixel is the same size
  const zoom = clamp(Math.floor(Math.min((h * 0.33) / GIFT.room, w / GIFT.W)), 2, 8);
  const sub = useRef(zoom);
  useEffect(
    () =>
      openGift(canvas.current, {
        type,
        n,
        sub: sub.current,
        onLand: () => !present && playSound("rattle"),
        onPop: () => (present ? emitCue : playSound)("unwrap", { type, n }),
      }),
    [type, n, present],
  );

  return (
    <div
      key={n}
      className="qn-gift relative mx-auto max-w-full"
      style={{ width: GIFT.W * zoom, height: GIFT.room * zoom }}
    >
      <canvas
        ref={canvas}
        className="pointer-events-none absolute left-1/2 max-w-none -translate-x-1/2 [image-rendering:pixelated]"
        style={{ width: GIFT.W * zoom, height: GIFT.H * zoom, bottom: -GIFT.below * zoom }}
      />
    </div>
  );
}
