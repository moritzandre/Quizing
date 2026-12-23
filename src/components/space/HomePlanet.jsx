/* ====================================================================
   HOME PLANET — an avatar on a tiny world in its own colour
   --------------------------------------------------------------------
   The winner's trophy on the final screen, and a toy while phones wait for
   the game. Drag it and the planet rolls away under the avatar's feet; tap
   it and the avatar jumps, high and slowly, because there is hardly any
   gravity. With `every` it jumps by itself, for screens nobody can touch.
   ==================================================================== */

import { useCallback, useEffect, useRef } from "react";
import { useI18n } from "../../i18n/I18nProvider.jsx";
import { playSound } from "../../lib/sound.js";
import { Avatar, FOCUS, prefersReducedMotion } from "../ui.jsx";
import { FEET, HOME_H, HOME_W, createHome } from "./homeEngine.js";

const AVATAR = 33; // in art pixels
const JUMP = 1150; // ms in the air

/**
 * @param {object} props
 * @param {string} [props.color] Avatar tile colour, and the planet's.
 * @param {string} [props.emoji] Avatar sprite key.
 * @param {string} [props.name] On the sign in front of the planet.
 * @param {number} [props.zoom] Screen pixels per art pixel (the picture is 84 wide).
 * @param {number} [props.wait] Seconds until it does so for the first time.
 * @param {number} [props.every] Seconds between jumps of its own accord; 0 = only the first.
 */
export default function HomePlanet({ color = "#a855f7", emoji, name, zoom = 3, wait = 0.7, every = 0 }) {
  const { t } = useI18n();
  const canvas = useRef(null);
  const hero = useRef(null);
  const home = useRef(null);
  const drag = useRef(null);

  const jump = useCallback(() => {
    if (prefersReducedMotion() || !home.current) return;
    home.current.puff();
    home.current.push(Math.random() < 0.5 ? 2.2 : -2.2);
    const up = 15 * zoom;
    const spin = Math.random() < 0.35 ? 360 : 10;
    hero.current?.animate(
      [
        { transform: "scale(1.12, 0.84)", easing: "cubic-bezier(0.2, 0.7, 0.4, 1)" },
        {
          transform: `translateY(${-up}px) rotate(${spin / 2}deg) scale(0.96, 1.05)`,
          easing: "cubic-bezier(0.6, 0, 0.8, 0.3)",
        },
        { transform: `rotate(${spin % 360 ? 0 : spin}deg) scale(1)`, offset: 0.86 },
        { transform: `rotate(${spin % 360 ? 0 : spin}deg) scale(1.12, 0.86)`, offset: 0.92 },
        { transform: `rotate(${spin % 360 ? 0 : spin}deg)` },
      ],
      { duration: JUMP },
    );
    setTimeout(() => home.current?.puff(), JUMP * 0.86);
  }, [zoom]);

  useEffect(() => {
    home.current = createHome(canvas.current, color);
    const first = setTimeout(jump, wait * 1000);
    const again = every ? setInterval(jump, every * 1000) : null;
    return () => {
      clearTimeout(first);
      clearInterval(again);
      home.current.stop();
      home.current = null;
    };
  }, [color, wait, every, jump]);

  // dragging rolls the planet by hand; let go and it keeps rolling
  const reach = 29 * zoom; // the planet's radius on screen
  const onPointerDown = (e) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, at: e.timeStamp, far: 0, speed: 0 };
  };
  const onPointerMove = (e) => {
    const d = drag.current;
    if (!d || d.over || prefersReducedMotion()) return;
    const dx = e.clientX - d.x;
    const dt = Math.max(1, e.timeStamp - d.at);
    d.speed = d.speed * 0.6 + ((dx / reach / dt) * 1000 || 0) * 0.4;
    d.far += Math.abs(dx);
    d.x = e.clientX;
    d.at = e.timeStamp;
    home.current?.roll(dx / reach);
  };
  const onPointerEnd = () => {
    const d = drag.current;
    if (!d || d.over) return;
    d.over = true; // kept for onClick, which comes right after
    if (d.far > 8) home.current?.push(d.speed);
  };
  // a tap or the keyboard; a drag has moved it already
  const onClick = () => {
    const dragged = drag.current?.far > 8;
    drag.current = null;
    if (dragged) return;
    playSound("toy");
    jump();
  };

  const px = (n) => n * zoom;
  return (
    <button
      type="button"
      aria-label={t("space.spinPlanet")}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={() => {
        onPointerEnd();
        drag.current = null; // no click will follow
      }}
      onClick={onClick}
      className={`relative cursor-grab touch-none select-none rounded-3xl active:cursor-grabbing ${FOCUS}`}
      style={{ width: px(HOME_W), height: px(HOME_H) }}
    >
      <canvas ref={canvas} className="absolute inset-0 h-full w-full [image-rendering:pixelated]" />
      <span
        ref={hero}
        className="absolute origin-bottom"
        style={{ left: px((HOME_W - AVATAR) / 2), top: px(FEET - AVATAR) }}
      >
        <Avatar color={color} emoji={emoji} name={name} size={px(AVATAR)} />
      </span>
      {name && (
        <span
          className="absolute left-1/2 flex -translate-x-1/2 items-center justify-center rounded-sm border-cyan-300 bg-[#161433]/90 font-bold text-cyan-100"
          style={{
            top: px(83),
            maxWidth: px(62),
            height: px(12),
            padding: `0 ${px(4)}px`,
            fontSize: px(6.4),
            borderWidth: Math.max(1, zoom * 0.6),
          }}
        >
          <span className="truncate leading-none">{name}</span>
        </span>
      )}
    </button>
  );
}
