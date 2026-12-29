/* ====================================================================
   SONG CANVAS — the place a song stage is played on
   --------------------------------------------------------------------
   Fills its (positioned) parent. A stage is always `H` art pixels high and
   as wide as there is room, at least `MIN`; what stands on it is up to the
   edition's engine (xmas/musicBoxEngine.js, space/recordEngine.js).
   ==================================================================== */

import { useEffect, useRef, useState } from "react";
import { clamp } from "./pixelTools.js";
import { createMusic } from "./music.js";
import { playCanvas } from "./playCanvas.js";
import { hasRoom, wantsStill } from "./stage.js";

/**
 * @param {object} props
 * @param {{H: number, MIN: number, build: (W: number) => Function}} props.stage `build` paints
 *   everything for a stage `W` art pixels wide and returns `(ctx, t, dt, music)`, which draws one
 *   frame (`music`: see music.js).
 * @param {() => {levels: ArrayLike<number>, hit: number, played: number}} props.read What is to be
 *   heard right now; asked once per frame.
 * @param {boolean} props.playing
 * @param {boolean} [props.backwards] The music runs backwards, and so does everything else.
 * @param {boolean} [props.revealed] The answer is out: something to celebrate.
 */
export default function SongCanvas({ stage, read, playing, backwards = false, revealed = false }) {
  const holder = useRef(null);
  const canvas = useRef(null);
  const [size, setSize] = useState(null);
  const now = useRef(null);
  now.current = { read, playing, backwards, revealed };

  useEffect(() => {
    const el = holder.current;
    const measure = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);

  const { w = 0, h = 0 } = size || {};
  const zoom = hasRoom(w, h) ? Math.min(h / stage.H, w / stage.MIN) : 0; // screen pixels per art pixel
  const W = zoom > 0 ? Math.round(w / zoom) : 0;
  // a still picture has to be painted again when something is different
  const moment = wantsStill() ? `${playing}-${revealed}` : "";
  useEffect(() => {
    if (!W) return;
    const draw = stage.build(W);
    const feel = createMusic();
    const fine = clamp(Math.ceil(zoom * Math.min(2, window.devicePixelRatio || 1)), 1, 8);
    return playCanvas(
      canvas.current,
      W,
      stage.H,
      (ctx, t, dt) => {
        const { read: hear, ...rest } = now.current;
        draw(ctx, t, dt, feel(dt, { ...hear(), ...rest }));
      },
      { sub: fine },
    );
  }, [stage, W, zoom, moment]);

  return (
    <div ref={holder} aria-hidden className="pointer-events-none absolute inset-0 flex items-center justify-center">
      <canvas ref={canvas} className="max-w-none shrink-0" style={{ width: W * zoom, height: stage.H * zoom }} />
    </div>
  );
}
