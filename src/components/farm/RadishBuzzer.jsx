/* ====================================================================
   RADISH BUZZER — the phone's big button is ready for the harvest
   --------------------------------------------------------------------
   A giant radish in the player's own colour, up to its white tip in the
   soil. Only the picture moves: the spot to tap stays put, so nobody loses
   the race to a moving target. What a press does to it is in
   radishEngine.js; here it only gets as big as the screen has room for.
   ==================================================================== */

import { useEffect, useRef } from "react";
import { clamp } from "../scene/pixelTools.js";
import { FOCUS } from "../ui.jsx";
import { useWindowSize } from "../useWindowSize.js";
import { HEAP } from "./radishArt.js";
import { RADISH, growRadish } from "./radishEngine.js";
import { ladder } from "./tones.js";

const BESIDES = 205; // px that the rest of the page takes up

/**
 * @param {object} props
 * @param {string} [props.color] The player's colour.
 * @param {string} props.label
 * @param {() => void} props.onClick
 */
export default function RadishBuzzer({ color = "#ef4444", label, onClick }) {
  const canvas = useRef(null);
  const text = useRef(null);
  const radish = useRef(null);
  const { w, h } = useWindowSize();
  // screen pixels per art pixel; with more than five the heap would be broader than the page's column on a tablet
  const zoom = clamp(Math.floor(Math.min(w / HEAP.W, (h - BESIDES) / RADISH.H)), 2, 5);
  useEffect(() => {
    radish.current = growRadish(canvas.current, { color, sub: zoom, label: text.current });
    return () => radish.current.stop();
  }, [color, zoom]);
  const release = () => radish.current.release();
  const edge = ladder(color)[5];
  return (
    <div className="flex w-full flex-1 items-center justify-center">
      <button
        onClick={(e) => {
          onClick(e);
          if (e.detail) return;
          radish.current.press(); // from the keyboard
          release();
        }}
        onPointerDown={() => radish.current.press()}
        onPointerUp={release}
        onPointerCancel={release}
        onPointerLeave={release}
        aria-label={label}
        className={`qn-radish relative shrink-0 touch-manipulation select-none rounded-[2.5rem] ${FOCUS}`}
        style={{ width: 72 * zoom, height: (RADISH.H - 2) * zoom }}
      >
        <span aria-hidden className="pointer-events-none absolute inset-0">
          <canvas
            ref={canvas}
            className="absolute bottom-0 left-1/2 max-w-none -translate-x-1/2 [image-rendering:pixelated]"
            style={{ width: RADISH.W * zoom, height: (RADISH.air + RADISH.H) * zoom }}
          />
          <span
            ref={text}
            className="absolute inset-x-0 text-center font-pixel uppercase leading-none"
            style={{
              fontSize: 8 * zoom,
              bottom: `${(RADISH.H - RADISH.label - 4) / 8}em`,
              textShadow: [
                [0.125, 0],
                [-0.125, 0],
                [0, -0.125],
                [0, 0.125],
                [0.125, 0.125],
                [-0.125, 0.125],
                [0, 0.25],
                [0.125, 0.25],
              ]
                .map(([x, y]) => `${x}em ${y}em 0 ${edge}`)
                .join(),
            }}
          >
            <span className="qn-beckon inline-block">{label}</span>
          </span>
        </span>
      </button>
    </div>
  );
}
