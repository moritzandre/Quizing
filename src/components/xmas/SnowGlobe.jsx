/* ====================================================================
   SNOW GLOBE — an avatar behind glass, with real drifting snow
   --------------------------------------------------------------------
   The winner's trophy on the final screen, and a toy while phones wait for
   the game. Tap it, drag it, or shake the phone (where the browser reports
   motion: secure pages only, and iPhones ask on the first tap). With
   `every` it shakes itself, for screens nobody can touch.
   ==================================================================== */

import { useCallback, useEffect, useRef } from "react";
import { Avatar, FOCUS, prefersReducedMotion } from "../ui.jsx";
import { useI18n } from "../../i18n/I18nProvider.jsx";
import { playSound } from "../../lib/sound.js";
import { createGlobe, FLOOR, GLOBE_H, GLOBE_W } from "./globeEngine.js";
import { clamp } from "../scene/pixelTools.js";

const AVATAR = 33; // in art pixels
const WOBBLE = [
  { transform: "none" },
  { transform: "translateX(-9px) rotate(-7deg)" },
  { transform: "translateX(8px) rotate(6deg)" },
  { transform: "translateX(-6px) rotate(-4deg)" },
  { transform: "translateX(4px) rotate(3deg)" },
  { transform: "none" },
];

let motionAsked = false;
/** iPhones report shaking only after the player agreed; they must be asked from a tap. */
function askForMotion() {
  if (motionAsked || !window.DeviceMotionEvent?.requestPermission) return;
  motionAsked = true;
  window.DeviceMotionEvent.requestPermission().catch(() => {});
}

/**
 * @param {object} props
 * @param {string} [props.color] Avatar tile colour.
 * @param {string} [props.emoji] Avatar sprite key.
 * @param {string} [props.name] Engraved on the pedestal.
 * @param {number} [props.zoom] Screen pixels per art pixel (the globe is 84 wide).
 * @param {number} [props.wait] Seconds until it does so for the first time.
 * @param {number} [props.every] Seconds between shakes of its own accord; 0 = only the first.
 */
export default function SnowGlobe({ color, emoji, name, zoom = 3, wait = 0.7, every = 0 }) {
  const { t } = useI18n();
  const back = useRef(null);
  const front = useRef(null);
  const body = useRef(null);
  const engine = useRef(null);
  const drag = useRef(null);

  const wobble = useCallback(() => {
    if (prefersReducedMotion()) return;
    body.current?.animate(WOBBLE, { duration: 700, easing: "ease-in-out" });
    engine.current?.shake(Math.random() < 0.5 ? 15 : -15, -4);
  }, []);

  useEffect(() => {
    engine.current = createGlobe(back.current, front.current, prefersReducedMotion());
    const first = setTimeout(wobble, wait * 1000);
    const again = every ? setInterval(wobble, every * 1000) : null;
    const onMotion = (e) => {
      const x = e.acceleration?.x || 0;
      const y = e.acceleration?.y || 0;
      if (Math.hypot(x, y) > 5) engine.current?.shake(-x * 0.7, y * 0.7);
    };
    window.addEventListener("devicemotion", onMotion);
    return () => {
      clearTimeout(first);
      clearInterval(again);
      window.removeEventListener("devicemotion", onMotion);
      engine.current.destroy();
      engine.current = null;
    };
  }, [wait, every, wobble]);

  const onPointerDown = (e) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, far: 0 };
    body.current.style.transition = "none";
  };
  const onPointerMove = (e) => {
    const d = drag.current;
    if (!d || d.over) return;
    engine.current?.shake((e.clientX - d.x) / zoom, (e.clientY - d.y) / zoom);
    d.x = e.clientX;
    d.y = e.clientY;
    const dx = d.x - d.x0;
    const dy = d.y - d.y0;
    d.far = Math.max(d.far, Math.hypot(dx, dy));
    if (!prefersReducedMotion())
      body.current.style.transform = `translate(${clamp(dx, -26, 26)}px, ${clamp(dy, -18, 18)}px) rotate(${clamp(dx / 5, -9, 9)}deg)`;
  };
  const onPointerEnd = () => {
    if (drag.current) drag.current.over = true; // kept for onClick, which comes right after
    body.current.style.transition = "transform 450ms cubic-bezier(0.34, 1.7, 0.5, 1)";
    body.current.style.transform = "";
  };
  // a tap or the keyboard; a drag has shaken it already
  const onClick = () => {
    const dragged = drag.current?.far > 8;
    drag.current = null;
    askForMotion();
    playSound("toy");
    if (!dragged) wobble();
  };

  const px = (n) => n * zoom;
  return (
    <button
      type="button"
      aria-label={t("xmas.shakeGlobe")}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={() => {
        onPointerEnd();
        drag.current = null; // no click will follow
      }}
      onClick={onClick}
      className={`relative cursor-grab touch-none select-none rounded-3xl active:cursor-grabbing ${FOCUS}`}
      style={{ width: px(GLOBE_W), height: px(GLOBE_H) }}
    >
      <span ref={body} className="absolute inset-0 block" style={{ transformOrigin: "50% 100%" }}>
        <canvas ref={back} className="absolute inset-0 h-full w-full [image-rendering:pixelated]" />
        <span className="absolute left-1/2 -translate-x-1/2" style={{ top: px(FLOOR + 1 - AVATAR) }}>
          <Avatar color={color} emoji={emoji} name={name} size={px(AVATAR)} />
        </span>
        <canvas
          ref={front}
          className="absolute inset-x-0 top-0 w-full [image-rendering:pixelated]"
          style={{ height: px(GLOBE_W) }}
        />
        <span
          className="absolute left-1/2 flex -translate-x-1/2 items-center justify-center font-bold text-amber-950"
          style={{ top: px(83), width: px(48), height: px(10), fontSize: px(6.2) }}
        >
          <span className="truncate leading-none">{name}</span>
        </span>
      </span>
    </button>
  );
}
