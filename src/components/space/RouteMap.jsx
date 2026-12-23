/* ====================================================================
   ROUTE MAP — the quiz as a journey from planet to planet
   --------------------------------------------------------------------
   The navigation screen under the round intro, one stop per round: the worlds
   behind us shine, the ones ahead are still dark, and a little rocket flies
   over to the one this round is played on. Light keeps running along the route.
   ==================================================================== */

import { useEffect, useRef } from "react";
import { pixelUri } from "../pixelArt.js";
import { TAU, clamp, smooth } from "../scene/pixelTools.js";
import { prefersReducedMotion } from "../ui.jsx";
import { COSMIC, EMBLEMS } from "./art.js";
import { planetPicture, worldAt } from "./planets.js";

/** The emblem without its painted flame: here it gets a live one. */
const ROCKET = pixelUri([...EMBLEMS.rocket.slice(0, 10), "         ", "         "], COSMIC);

const PER_ROW = 10;
const CELL = 58; // distance between two stops
const ROW = 74;
const TOP = 48; // room for the rocket above the first row
const HOVER = 25; // how high it waits above its planet
/** Seconds: the rocket leaves when the gate next to it is open, and takes its time. */
const LEAVES = 1.7;
const FLIGHT = 1.5;

/** Where the stops are: rows that run to and fro like a snake, gently waving. */
const stopAt = (i, cols) => {
  const row = Math.floor(i / cols);
  const column = i % cols;
  return { x: CELL * ((row % 2 ? cols - 1 - column : column) + 0.5), y: TOP + row * ROW + Math.sin(i * 1.9) * 6 };
};

/** The way from one stop to the next: a swinging line, or a bend at the end of a row. */
function leg(from, to, i) {
  if (Math.abs(to.y - from.y) > ROW / 2) {
    const out = (from.x < to.x + 1 && i % 2 ? 1 : -1) * CELL * 0.5;
    const side = from.x > CELL * 2 ? Math.abs(out) : -Math.abs(out);
    return `C${from.x + side} ${from.y} ${to.x + side} ${to.y} ${to.x} ${to.y}`;
  }
  const swing = i % 2 ? 13 : -13;
  const third = (to.x - from.x) / 3;
  return `C${from.x + third} ${from.y + swing} ${to.x - third} ${to.y + swing} ${to.x} ${to.y}`;
}

const route = (stops) => stops.reduce((d, p, i) => (i ? `${d}${leg(stops[i - 1], p, i)}` : `M${p.x} ${p.y}`), "");

/**
 * @param {object} props
 * @param {number} props.current Index of the round being opened (0-based).
 * @param {number} props.total Number of rounds.
 */
export default function RouteMap({ current, total }) {
  const path = useRef(null);
  const rocket = useRef(null);
  const flame = useRef(null);

  // the rocket follows the last leg of the route, then hovers over its planet
  useEffect(() => {
    if (total < 2) return;
    const way = path.current;
    const long = way.getTotalLength();
    let raf = 0;
    let start = 0;
    const place = (f, t) => {
      const at = way.getPointAtLength(long * f);
      const ahead = way.getPointAtLength(Math.min(long, long * f + 1));
      const behind = way.getPointAtLength(Math.max(0, long * f - 1));
      const course = (Math.atan2(ahead.y - behind.y, ahead.x - behind.x) * 360) / TAU + 90;
      const arriving = smooth(0.62, 1, f);
      const leaving = 1 - smooth(0, 0.2, f);
      const upright = Math.max(arriving, leaving);
      const y = at.y - HOVER * Math.max(arriving, leaving) + Math.sin(t * 2.4) * 2 * arriving;
      const lean = (course > 180 ? course - 360 : course) * (1 - upright) + Math.sin(t * 1.7) * 5 * arriving;
      rocket.current?.setAttribute("transform", `translate(${at.x} ${y}) rotate(${lean})`);
      const burn = 0.3 + smooth(0, 0.12, f) * (1 - smooth(0.7, 1, f)) + Math.sin(t * 38) * 0.12;
      flame.current?.setAttribute("transform", `translate(0 11) scale(1 ${burn})`);
    };
    if (prefersReducedMotion()) return place(1, 0);
    const tick = (now) => {
      raf = requestAnimationFrame(tick);
      start ||= now;
      const t = (now - start) / 1000;
      const f = clamp((t - LEAVES) / FLIGHT, 0, 1);
      place(f * f * (3 - 2 * f), t);
    };
    place(0, 0);
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [current, total]);

  if (total < 2) return null;
  const cols = Math.min(PER_ROW, total);
  const rows = Math.ceil(total / cols);
  const stops = Array.from({ length: total }, (_, i) => stopAt(i, cols));
  const width = cols * CELL;
  const height = TOP + (rows - 1) * ROW + 30;
  const now = stops[current] || stops[0];
  // the first round is reached from off the map
  const last = current > 0 ? stops[current - 1] : { x: now.x - CELL * 0.5, y: now.y + 4 };

  // as tall as there is room for it below the title, whatever its length
  const across = `min(84vw, ${(((rows > 1 ? 22 : 15) * width) / height).toFixed(1)}vh)`;

  return (
    <div className="qn-panel qn-chart qn-arrive mx-auto w-fit max-w-full rounded-2xl border bg-white/90 px-4 py-1 dark:bg-stone-950/85">
      <svg aria-hidden viewBox={`0 0 ${width} ${height}`} className="block h-auto max-w-full" style={{ width: across }}>
        <g fill="none" strokeLinecap="round" className="stroke-violet-900/45 dark:stroke-violet-200/55">
          <path d={route(stops)} strokeWidth="3" strokeDasharray="0 9" />
        </g>
        {current > 0 && (
          <path
            d={route(stops.slice(0, current + 1))}
            fill="none"
            strokeWidth="3.6"
            strokeDasharray="0 9"
            strokeLinecap="round"
            className="qn-flow stroke-violet-700 dark:stroke-cyan-300"
          />
        )}
        <path ref={path} d={`M${last.x} ${last.y}${leg(last, now, Math.max(1, current))}`} fill="none" />
        {stops.map((p, i) => {
          const here = i === current;
          const { uri, size } = planetPicture(worldAt(i).planet, 12);
          const px = size * (here ? 1.5 : 1.1);
          return (
            <g key={i} transform={`translate(${p.x} ${p.y})`}>
              {here && (
                <circle r="25" className="qn-ping fill-none stroke-violet-600 dark:stroke-cyan-200" strokeWidth="2" />
              )}
              <image
                href={uri}
                x={-px / 2}
                y={-px / 2}
                width={px}
                height={px}
                className={`[image-rendering:pixelated] ${i > current ? "brightness-[0.55] saturate-50" : ""}`}
              />
              {i > current && (
                <text y="4.5" textAnchor="middle" className="fill-white font-pixel text-[9px]">
                  {i + 1}
                </text>
              )}
            </g>
          );
        })}
        <g ref={rocket}>
          <g ref={flame} transform="translate(0 11) scale(1 0.3)">
            <path d="M-4 0h8v5h-2v5h-1v4h-2v-4h-1v-5h-2z" fill="#ff8a3d" />
            <path d="M-2 0h4v5h-1v3h-2v-3h-1z" fill="#ffe27a" />
          </g>
          <image href={ROCKET} x="-9" y="-12" width="18" height="24" className="[image-rendering:pixelated]" />
        </g>
      </svg>
    </div>
  );
}
