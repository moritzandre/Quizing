/* ====================================================================
   MEADOW — an avatar on a hill of its own, no bigger than a cake
   --------------------------------------------------------------------
   The winner's trophy on the final screen, and a toy while phones wait for
   the game. Tap it, and everybody on the hill hops and the dog runs a lap;
   drag it, and the hill turns with the finger and swings back. With `every`
   it does so by itself, for screens nobody can touch. The toy keeps a few
   secrets (meadowLife.js), the trophy has a wreath, bunting and a golden egg.
   ==================================================================== */

import { useEffect, useRef } from "react";
import { useI18n } from "../../i18n/I18nProvider.jsx";
import { playSound } from "../../lib/sound.js";
import { Avatar, FOCUS, prefersReducedMotion } from "../ui.jsx";
import { AIR, AVATAR, FEET, MEADOW_H, MEADOW_W, createMeadow } from "./meadowEngine.js";

/** A little board: a nail on each side, the grain of the wood, a light edge above and a dark one below. */
const board = (one) => {
  const bit = (color, w, h, x, y) => `linear-gradient(${color}, ${color}) ${x} ${y} / ${w} ${h} no-repeat`;
  return [
    bit("#6d4427", `${one}px`, `${one}px`, `${one}px`, "50%"),
    bit("#6d4427", `${one}px`, `${one}px`, `calc(100% - ${one}px)`, "50%"),
    bit("#dcae6c", "45%", `${one / 2}px`, "12%", "26%"),
    bit("#dcae6c", "30%", `${one / 2}px`, "96%", "44%"),
    bit("#dcae6c", "60%", `${one / 2}px`, "55%", "78%"),
    "linear-gradient(#fbe3b0 0 9%, #e8bd7c 9% 86%, #c98f50 86%)",
  ].join(", ");
};

/**
 * @param {object} props
 * @param {string} [props.color] The player's: the avatar's tile, the cloth on the bale.
 * @param {string} [props.emoji] Avatar sprite key.
 * @param {string} [props.name] On the sign that is nailed to the bark.
 * @param {number} [props.zoom] Screen pixels per art pixel (the picture is 84 wide). Only a podium knows how big it has
 *   to be: somebody with a name and a zoom has won something, and gets the trophy. Everybody else gets the toy.
 * @param {number} [props.wait] Seconds until everybody hops for the first time.
 * @param {number} [props.every] Seconds between hops of their own accord; 0 = only the first.
 */
export default function Meadow({ color = "#d3553a", emoji, name, zoom, wait = 0.7, every = 0 }) {
  const { t } = useI18n();
  const back = useRef(null);
  const front = useRef(null);
  const hero = useRef(null);
  const meadow = useRef(null);
  const drag = useRef(null);
  const named = !!name;
  const trophy = named && zoom != null;
  const size = zoom ?? 3;

  useEffect(() => {
    const parts = { back: back.current, front: front.current, hero: hero.current };
    meadow.current = createMeadow(parts, { color, zoom: size, named, trophy, still: prefersReducedMotion() });
    const show = () => meadow.current.tap();
    // two winners side by side don't hop in step
    const first = setTimeout(show, wait * 1000 + Math.random() * 400);
    const again = every ? setInterval(show, every * 1000) : null;
    return () => {
      clearTimeout(first);
      clearInterval(again);
      meadow.current.stop();
      meadow.current = null;
    };
  }, [color, size, named, trophy, wait, every]);

  /** Where on the picture that was, in art pixels. */
  const placeOf = (e) => {
    const box = e.currentTarget.getBoundingClientRect();
    const scale = box.width / MEADOW_W;
    return [(e.clientX - box.left) / scale, (e.clientY - box.top) / scale];
  };
  const onPointerDown = (e) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, far: 0, at: placeOf(e) };
  };
  const onPointerMove = (e) => {
    const d = drag.current;
    if (!d || d.over) return;
    const dx = e.clientX - d.x;
    d.x = e.clientX;
    d.far += Math.abs(dx);
    if (d.far > 8) meadow.current?.roll(dx / size);
  };
  const onPointerEnd = () => {
    const d = drag.current;
    if (!d || d.over) return;
    d.over = true; // kept for onClick, which comes right after
    meadow.current?.letGo();
  };
  // a tap or the keyboard; a drag has turned it already
  const onClick = () => {
    const d = drag.current;
    drag.current = null;
    if (d?.far > 8) return;
    playSound("toy");
    meadow.current?.tap(...(d?.at || []));
  };

  const px = (n) => n * size;
  const canvas = {
    left: px(-AIR.x),
    top: px(-AIR.top),
    width: px(MEADOW_W + AIR.x * 2),
    height: px(MEADOW_H + AIR.top + AIR.below),
  };
  return (
    <button
      type="button"
      aria-label={t("farm.tapMeadow")}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={() => {
        onPointerEnd();
        drag.current = null; // no click will follow
      }}
      onClick={onClick}
      className={`relative cursor-grab touch-none select-none rounded-3xl active:cursor-grabbing ${FOCUS}`}
      style={{ width: px(MEADOW_W), height: px(MEADOW_H) }}
    >
      <canvas ref={back} className="pointer-events-none absolute max-w-none" style={canvas} />
      <span
        ref={hero}
        className="absolute origin-bottom"
        style={{ left: px((MEADOW_W - AVATAR) / 2), top: px(FEET - AVATAR) }}
      >
        <Avatar color={color} emoji={emoji} name={name} size={px(AVATAR)} />
      </span>
      <canvas ref={front} className="pointer-events-none absolute max-w-none" style={canvas} />
      {name && (
        <span
          className="absolute left-1/2 flex -translate-x-1/2 items-center justify-center font-bold text-[#3a2010]"
          style={{
            top: px(86),
            maxWidth: px(62),
            height: px(12),
            padding: `0 ${px(4)}px`,
            fontSize: px(6.4),
            background: board(px(1)),
            boxShadow: `0 0 0 ${px(1)}px #53301a, 0 ${px(1)}px 0 ${px(1)}px #2b180e66`,
          }}
        >
          <span className="truncate leading-normal">{name}</span>
        </span>
      )}
    </button>
  );
}
