/* ====================================================================
   FUEL ROCKET — the question timer as a tank running dry
   --------------------------------------------------------------------
   Stands (well, burns) next to the countdown pill. The glass tank shows
   what is left of the time, from cyan over amber to red; in the last seconds
   the whole thing shivers, and at zero the engine only coughs.
   ==================================================================== */

import { pixelUri } from "../pixelArt.js";
import { COSMIC } from "./art.js";

// The hull; the tank (columns 4–8, rows 6–15) stays see-through.
// prettier-ignore
const HULL = pixelUri([
  "      R      ",
  "     RRR     ",
  "    RRRRr    ",
  "   RRRRRrr   ",
  "   WWWWWww   ",
  "  WWmmmmmww  ",
  "  Wm     mw  ",
  "  Wm     mw  ",
  "  Wm     mw  ",
  "  Wm     mw  ",
  "  Wm     mw  ",
  "  Wm     mw  ",
  " RWm     mwr ",
  "RRWm     mwrr",
  "RRWm     mwrr",
  "RRWm     mwrr",
  "RRWWmmmmmwwrr",
  "RR WWWWWww rr",
  "R   MMMMm   r",
  "    mmmmm    ",
], COSMIC);

const FLAME = (
  <svg viewBox="0 0 7 8" shapeRendering="crispEdges" className="h-full w-full">
    <path d="M1 0h5v2h1v2h-1v2h-1v1h-1v1h-1v-1h-1v-1h-1v-2h-1v-2h1z" fill="#ff8a3d" />
    <path d="M2 0h3v3h-1v2h-1v-2h-1z" fill="#ffd75e" />
    <path d="M3 0h1v2h-1z" fill="#fff" />
  </svg>
);

/**
 * @param {object} props
 * @param {number} props.left Share of the time that is left, 1 → 0.
 * @param {boolean} [props.hurry] The last few seconds.
 */
export default function FuelRocket({ left, hurry = false }) {
  const level = Math.max(0, Math.min(1, left));
  const out = level <= 0;
  const fuel = hurry || level < 0.2 ? "#ff5468" : level < 0.5 ? "#ffb43d" : "#4fe3ff";
  return (
    <span aria-hidden className={`relative inline-block h-20 w-10 shrink-0 ${hurry && !out ? "qn-shiver" : ""}`}>
      {/* 13 × 20 art pixels at 3 px */}
      <span className="absolute inset-x-0 top-0 h-[60px]">
        <span className="absolute left-[12px] top-[17px] h-[32px] w-[16px] overflow-hidden bg-[#161433]">
          {/* the fuel sinks out of the tank as a whole, so bubbles rise to its surface */}
          <span
            className="absolute inset-0 transition-[transform,background-color] duration-1000 ease-linear"
            style={{ transform: `translateY(${(1 - level) * 100}%)`, backgroundColor: fuel }}
          >
            <span className="block h-[3px] bg-white/70" />
            {[3, 9].map((x, i) => (
              <span
                key={x}
                className="qn-bubble absolute bottom-0 h-[3px] w-[3px] bg-white/80"
                style={{ left: x, animationDelay: `${i * -0.75}s` }}
              />
            ))}
          </span>
        </span>
        <img src={HULL} alt="" className="absolute inset-0 h-full w-full [image-rendering:pixelated]" />
      </span>
      {out ? (
        [0, 0.6, 1.2].map((d) => (
          <span
            key={d}
            className="qn-smoke absolute left-4 top-[62px] h-2 w-2 bg-stone-400/80"
            style={{ animationDelay: `${d}s` }}
          />
        ))
      ) : (
        <span
          className="qn-flame absolute left-[9px] top-[59px] h-[21px] w-[21px] drop-shadow-[0_0_8px_rgb(255_138_61/0.9)]"
          style={{ transformOrigin: "50% 0" }}
        >
          {FLAME}
        </span>
      )}
    </span>
  );
}
