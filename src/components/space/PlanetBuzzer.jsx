/* ====================================================================
   PLANET BUZZER — the phone's big button is a world of its own
   --------------------------------------------------------------------
   A turning planet in the player's colour, with a ring, a moon on its way
   around, and radar waves going out. Only the picture moves: the spot to tap
   stays put, so nobody loses the race to a moving target. A press squashes
   the planet and sets it spinning.
   ==================================================================== */

import { useEffect, useRef } from "react";
import { shade } from "../pixelSprites.js";
import { playCanvas } from "../scene/playCanvas.js";
import { TAU, clamp } from "../scene/pixelTools.js";
import { FOCUS } from "../ui.jsx";
import { createPlanet, drawPlanet, ownPlanet } from "./planets.js";

const W = 98; // the picture, in art pixels
const H = 88;
const R = 28; // the planet's radius
const ART = 4; // screen pixels per art pixel
const WAVE = 2.2; // seconds from one radar wave to the next

/** Plays the planet into a canvas; `kick` makes it spin. */
function playPlanet(canvas, color) {
  const planet = createPlanet(
    {
      ...ownPlanet(color),
      ring: { colors: [shade(color, 0.75), shade(color, 0.35), shade(color, -0.1)], from: 1.2, to: 1.62 },
    },
    R,
  );
  const moon = createPlanet({ ...ownPlanet("#c9c4e8", 8), tilt: 0.2 }, 5);
  const light = shade(color, 0.7);
  const cx = W / 2;
  const cy = H / 2;
  let angle = 0;
  let speed = 0; // extra, from being pressed

  const stop = playCanvas(canvas, W, H, (ctx, t, dt) => {
    speed *= Math.exp(-2.2 * dt);
    angle += (0.05 + speed) * dt;
    // radar: dotted circles that grow and fade
    ctx.fillStyle = light;
    for (let k = 0; k < 2; k++) {
      const f = ((t + k * WAVE) % (WAVE * 2)) / (WAVE * 2);
      const r = R + 1 + f * 21;
      ctx.globalAlpha = (1 - f) * 0.8;
      const n = Math.round(r * 1.5);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + f;
        ctx.fillRect(cx + Math.cos(a) * r - 0.5, cy + Math.sin(a) * r * 0.94 - 0.5, 1, 1);
      }
    }
    ctx.globalAlpha = 1;
    const a = t * 0.9;
    const mx = cx + Math.cos(a) * 42;
    const my = cy + Math.sin(a) * 9 + Math.cos(a) * 15;
    const small = 1 + Math.sin(a) * 0.2;
    planet.turn(angle);
    moon.turn(t * 0.1);
    if (Math.sin(a) < 0) drawPlanet(ctx, moon, mx, my, small);
    drawPlanet(ctx, planet, cx, cy);
    if (Math.sin(a) >= 0) drawPlanet(ctx, moon, mx, my, small);
  });
  return {
    stop,
    kick() {
      speed = clamp(speed + 1.4, 0, 2.4);
    },
  };
}

/**
 * @param {object} props
 * @param {string} [props.color] The player's colour.
 * @param {string} props.label
 * @param {() => void} props.onClick
 */
export default function PlanetBuzzer({ color = "#ef4444", label, onClick }) {
  const canvas = useRef(null);
  const planet = useRef(null);
  useEffect(() => {
    planet.current = playPlanet(canvas.current, color);
    return () => planet.current.stop();
  }, [color]);
  return (
    <div className="flex w-full flex-1 items-center justify-center">
      <button
        onClick={onClick}
        onPointerDown={() => planet.current?.kick()}
        aria-label={label}
        className={`qn-planet group relative h-60 w-60 shrink-0 touch-manipulation rounded-full ${FOCUS}`}
      >
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 flex items-center justify-center transition-transform duration-300 ease-spring group-active:scale-90 group-active:duration-75"
        >
          <canvas
            ref={canvas}
            className="absolute left-1/2 top-1/2 max-w-none -translate-x-1/2 -translate-y-1/2 [image-rendering:pixelated]"
            style={{ width: W * ART, height: H * ART }}
          />
          <span className="qn-blink relative font-pixel text-2xl uppercase tracking-wider text-white [text-shadow:0_3px_0_rgb(0_0_0/0.65),0_0_18px_rgb(0_0_0/0.55)]">
            {label}
          </span>
        </span>
      </button>
    </div>
  );
}
