/* ====================================================================
   BAUBLE BUZZER — the phone's big button, hanging from the tree
   --------------------------------------------------------------------
   A glass ball in the player's own colour. Only the picture sways: the
   spot to tap stays put, so nobody loses the race to a moving target.
   ==================================================================== */

import { useMemo } from "react";
import { FOCUS } from "../ui.jsx";
import { bayer, pixelUri } from "../pixelArt.js";
import { shade } from "../pixelSprites.js";

const SIZE = 30; // the ball's diameter in art pixels

/** The ball as a character grid: tones a (lit) to e (shadow), W shine, Y gold bands. */
const BALL = Array.from({ length: SIZE }, (_, y) =>
  Array.from({ length: SIZE }, (_, x) => {
    const dx = ((x + 0.5) / SIZE) * 2 - 1;
    const dy = ((y + 0.5) / SIZE) * 2 - 1;
    if (Math.hypot(dx, dy) > 1) return " ";
    const zigzag = x % 6 < 3 ? x % 3 : 2 - (x % 3);
    if (y === 8 + zigzag || y === 19 + zigzag) return dx + dy > 0.5 ? "y" : "Y";
    const fromLight = Math.hypot(dx + 0.42, dy + 0.58);
    if (fromLight < 0.13) return "W";
    return "abcde"[Math.max(0, Math.min(4, Math.floor(fromLight * 2.5 + bayer(x, y) - 0.35)))];
  }).join(""),
);

/**
 * @param {object} props
 * @param {string} [props.color] The player's colour.
 * @param {string} props.label
 * @param {() => void} props.onClick
 */
export default function BaubleBuzzer({ color = "#dc2626", label, onClick }) {
  const ball = useMemo(
    () =>
      pixelUri(BALL, {
        W: "#ffffff",
        Y: "#ffd766",
        y: "#c98a1b",
        a: shade(color, 0.42),
        b: shade(color, 0.16),
        c: color,
        d: shade(color, -0.24),
        e: shade(color, -0.46),
      }),
    [color],
  );
  return (
    // the string is longer than the screen; this box cuts it off below the header card
    <div className="-mt-5 flex w-full flex-1 items-center justify-center overflow-hidden pt-8">
      <button
        onClick={onClick}
        aria-label={label}
        className={`qn-bauble group relative h-60 w-60 shrink-0 rounded-full ${FOCUS}`}
      >
        <span
          aria-hidden
          className="qn-sway pointer-events-none absolute inset-0 block"
          style={{ transformOrigin: "50% -170px", animationDuration: "4.5s" }}
        >
          <span className="absolute bottom-[calc(100%+2rem)] left-1/2 h-screen w-1 -translate-x-1/2 bg-amber-300" />
          <span className="absolute bottom-[calc(100%+1rem)] left-1/2 h-5 w-5 -translate-x-1/2 rounded-full border-4 border-amber-400" />
          <span className="absolute bottom-[calc(100%-0.25rem)] left-1/2 h-6 w-16 -translate-x-1/2 rounded-t-sm bg-amber-400 shadow-[inset_-12px_0_0_0_#c98a1b]" />
          <span className="absolute inset-0 flex items-center justify-center transition duration-75 group-active:translate-y-2 group-active:scale-95">
            <img
              src={ball}
              alt=""
              draggable={false}
              className="absolute inset-0 h-full w-full drop-shadow-[0_10px_0_rgb(0_0_0/0.25)] [image-rendering:pixelated]"
            />
            <span className="qn-blink relative font-pixel text-2xl uppercase tracking-wider text-white [text-shadow:0_3px_0_rgb(0_0_0/0.55)]">
              {label}
            </span>
          </span>
        </span>
      </button>
    </div>
  );
}
