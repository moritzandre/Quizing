/* ====================================================================
   STRING LIGHTS — the garland along the top, wired to the game
   --------------------------------------------------------------------
   Pixel bulbs on a sagging cable. They twinkle on their own and react to
   cues (lib/cues.js): a buzz makes them flash, a right answer sends a wave
   outwards, a miss trips the fuse, fanfares set off a chase. All motion is
   CSS (xmas.css) keyed off `data-mode`; this file only places the bulbs.
   ==================================================================== */

import { useEffect, useRef, useState } from "react";
import { onCue } from "../../lib/cues.js";

// [lit, unlit] per bulb colour
const COLORS = [
  ["#ff4d4d", "#5b1a22"],
  ["#ffd34d", "#5c481c"],
  ["#3ddc74", "#17472c"],
  ["#5cc4ff", "#1d4260"],
  ["#ff8ad1", "#5c2a4a"],
];

/** Which light show a cue sets off, and for how long (ms). */
const SHOWS = {
  buzz: ["buzz", 1300],
  first: ["party", 2500],
  reveal: ["good", 1700],
  correct: ["good", 1700],
  coin: ["good", 1700],
  levelup: ["party", 2200],
  wrong: ["bad", 2500],
  timeup: ["bad", 2500],
  door: ["good", 1700],
  fanfare: ["party", 4500],
  win: ["party", 9000],
};

const SAG = 13; // how far the cable hangs between two hooks (px)
const PER_SPAN = 4; // bulbs between two hooks

/** Follow the game: returns the current light show. */
function useLightShow() {
  const [mode, setMode] = useState("idle");
  useEffect(() => {
    let timer = null;
    const off = onCue((kind) => {
      const show = SHOWS[kind];
      if (!show) return;
      clearTimeout(timer);
      setMode("idle"); // restart the animation even if the same show is on
      requestAnimationFrame(() => setMode(show[0]));
      timer = setTimeout(() => setMode("idle"), show[1]);
    });
    return () => {
      off();
      clearTimeout(timer);
    };
  }, []);
  return mode;
}

export default function StringLights() {
  const ref = useRef(null);
  const [width, setWidth] = useState(0);
  const mode = useLightShow();

  useEffect(() => {
    const el = ref.current;
    const measure = () => setWidth(el.clientWidth);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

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
          style={{
            left: b.x - 5,
            top: b.y - 1,
            "--d4": `${(i % 4) * -0.8}s`,
            "--d3": `${(i % 3) * -0.2}s`,
            "--d2": `${(i % 2) * -0.09}s`,
            "--p": Math.abs((i + 0.5) / bulbs.length - 0.5) * 2,
            "--r": ((i * 37) % 100) / 100,
          }}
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
