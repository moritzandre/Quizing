/* ====================================================================
   STRING LIGHTS — the garland along the top, wired to the game
   --------------------------------------------------------------------
   Pixel bulbs on a sagging cable. They twinkle on their own and react to
   cues (lib/cues.js): a buzz makes them flash, a right answer sends a wave
   outwards, a miss trips the fuse, fanfares set off a chase. All motion is
   CSS (scene.css) keyed off `data-mode`; this file only places the bulbs.
   ==================================================================== */

import { useElementWidth } from "../scene/useElementWidth.js";
import { lampVars, useLightShow } from "../scene/useLightShow.js";

// [lit, unlit] per bulb colour
const COLORS = [
  ["#ff4d4d", "#5b1a22"],
  ["#ffd34d", "#5c481c"],
  ["#3ddc74", "#17472c"],
  ["#5cc4ff", "#1d4260"],
  ["#ff8ad1", "#5c2a4a"],
];

const SAG = 13; // how far the cable hangs between two hooks (px)
const PER_SPAN = 4; // bulbs between two hooks

export default function StringLights() {
  const [ref, width] = useElementWidth();
  const mode = useLightShow();
  const gap = width < 640 ? 34 : 56; // px between bulbs
  const spans = Math.max(1, Math.round(width / (gap * PER_SPAN)));
  const spanW = width / spans;
  const yAt = (u) => 3 + SAG * 4 * u * (1 - u);
  const cable = Array.from(
    { length: spans },
    (_, s) => `M${s * spanW} 3Q${(s + 0.5) * spanW} ${3 + SAG * 2} ${(s + 1) * spanW} 3`,
  ).join("");
  const bulbs = width
    ? Array.from({ length: spans * PER_SPAN }, (_, i) => {
        const u = ((i % PER_SPAN) + 0.5) / PER_SPAN;
        return { x: (Math.floor(i / PER_SPAN) + u) * spanW, y: yAt(u), color: COLORS[i % COLORS.length] };
      })
    : [];

  return (
    <div ref={ref} data-mode={mode} className="absolute inset-x-0 top-0 h-12">
      <svg className="absolute inset-0 h-full w-full overflow-visible">
        <path d={cable} fill="none" stroke="#12351f" strokeWidth="2.5" />
      </svg>
      {bulbs.map((b, i) => (
        <span
          key={i}
          className="qn-bulb absolute h-4 w-2.5"
          style={{ left: b.x - 5, top: b.y - 1, ...lampVars(i, bulbs.length) }}
        >
          <Bulb color={b.color[1]} />
          <span className="qn-lamp absolute inset-0">
            <span
              className="absolute -inset-x-3 -bottom-3 top-0 rounded-full"
              style={{ background: `radial-gradient(closest-side, ${b.color[0]}99, transparent)` }}
            />
            <Bulb color={b.color[0]} lit />
          </span>
        </span>
      ))}
    </div>
  );
}

/** One 5×8 pixel bulb with its socket. */
function Bulb({ color, lit = false }) {
  return (
    <svg viewBox="0 0 5 8" shapeRendering="crispEdges" className="absolute inset-0 h-full w-full">
      <path d="M1 0h3v2h-3z" fill="#1f4d30" />
      <path d="M1 2h3v1h1v3h-1v1h-1v1h-1v-1h-1v-1h-1v-3h1z" fill={color} />
      {lit && <path d="M1 3h1v2h-1z" fill="#fff" opacity="0.85" />}
    </svg>
  );
}
