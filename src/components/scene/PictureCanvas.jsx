/* ====================================================================
   PICTURE CANVAS — a picture in the frame of the edition
   --------------------------------------------------------------------
   The picture itself belongs to the page (`children`), and a canvas lies
   over it with everything the edition's engine makes of it: the frame, what
   covers the picture, the lamps that say how many points are left. Only
   where pieces lie on it does the engine draw the picture, too, so that it
   can't be seen for a moment before they are there.

   Fills the nearest size container (cqh); without one, it keeps to the
   window.
   ==================================================================== */

import { useEffect, useRef, useState } from "react";
import { useI18n } from "../../i18n/I18nProvider.jsx";
import { GRIDS, TALL } from "./pictures.js";
import { clamp } from "./pixelTools.js";
import { playCanvas } from "./playCanvas.js";
import { wantsStill } from "./stage.js";

/**
 * @param {object} props
 * @param {{margin: {x: number, top: number, bottom: number}, over: {x: number, top: number,
 *   bottom: number}, sign: {y: number, className: string}, build: Function}} props.look The
 *   edition's engine. `margin` = how thick its frame is, `over` = how far it may reach beyond
 *   that, `sign` = where the number on its sign goes (its middle, below the picture). All in art
 *   pixels. `build({W, H, effect, img})` paints everything for a picture of that size and returns
 *   `(ctx, t, dt, state)`, which draws one frame; 0/0 is the picture's top left corner.
 * @param {number} props.shape Width / height of the picture.
 * @param {HTMLImageElement|null} [props.img] It, once it is loaded.
 * @param {string|null} [props.effect] One of MORPH_EFFECTS, while it is hidden behind that.
 * @param {number} [props.progress] 0 = completely hidden … 1 = clear.
 * @param {boolean} [props.running] It is getting clearer right now.
 * @param {boolean} [props.revealed] The answer is out: something to celebrate.
 * @param {number} [props.left] How much of the points can still be had, 1 → 0.
 * @param {number|null} [props.value] The points themselves, for the sign.
 * @param {string|null} [props.note] Something short beside the sign.
 * @param {React.ReactNode} props.children The picture.
 */
export default function PictureCanvas({
  look,
  shape,
  img = null,
  effect = null,
  progress = 1,
  running = false,
  revealed = false,
  left = 1,
  value = null,
  note = null,
  children,
}) {
  const { t: tr } = useI18n();
  const { margin, over, sign, build } = look;
  const W = Math.max(28, Math.round(TALL * shape));
  const all = { w: W + margin.x * 2, h: TALL + margin.top + margin.bottom };

  const holder = useRef(null);
  const canvas = useRef(null);
  const [fine, setFine] = useState(0); // canvas pixels per art pixel
  const now = useRef(null);
  now.current = { progress, running, revealed, left, value };
  const since = useRef(revealed ? Infinity : -1); // seconds since the answer is out

  // Sharp enough for the size it has. (When it gets smaller, that is still good enough: painting
  // it all again would interrupt what is going on.)
  useEffect(() => {
    const el = holder.current;
    const measure = () => {
      const want = clamp(Math.ceil((el.clientWidth / all.w) * Math.min(2, window.devicePixelRatio || 1)), 1, 8);
      setFine((have) => (want > have || want < have / 2 ? want : have));
    };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => watch.disconnect();
  }, [all.w]);

  // a still picture has to be painted again when something is different
  const moment = wantsStill() ? `${Math.round(progress * 50)} ${revealed} ${left} ${value}` : "";
  const covered = effect in GRIDS ? img : null;
  useEffect(() => {
    if (!fine) return;
    const draw = build({ W, H: TALL, effect });
    return playCanvas(
      canvas.current,
      all.w + over.x * 2,
      all.h + over.top + over.bottom,
      (ctx, t, dt) => {
        const s = now.current;
        if (!s.revealed) since.current = -1;
        else if (wantsStill()) since.current = Infinity;
        else since.current = since.current < 0 ? 0 : since.current + dt;
        ctx.translate(over.x + margin.x, over.top + margin.top);
        if (covered) {
          ctx.imageSmoothingEnabled = true;
          ctx.drawImage(covered, 0, 0, W, TALL);
          ctx.imageSmoothingEnabled = false;
        }
        draw(ctx, t, dt, { ...s, since: since.current });
      },
      { sub: fine },
    );
  }, [build, W, fine, effect, covered, moment]); // eslint-disable-line react-hooks/exhaustive-deps

  const across = (v) => `${(v / all.w) * 100}%`;
  const down = (v) => `${(v / all.h) * 100}%`;
  const letter = { fontSize: `calc(100cqw / ${all.w} * 8)` }; // one pixel of the font is one of the frame's
  return (
    <div
      ref={holder}
      className="relative mx-auto [container-type:size]"
      style={{
        aspectRatio: `${all.w} / ${all.h}`,
        width: `min(100%, ${all.w / all.h} * max(10rem, min(74vh, 100cqh)))`,
      }}
    >
      <div
        className="absolute overflow-hidden bg-stone-900"
        style={{ left: across(margin.x), top: down(margin.top), width: across(W), height: down(TALL) }}
      >
        {children}
      </div>
      <canvas
        ref={canvas}
        aria-hidden
        className="pointer-events-none absolute max-w-none"
        style={{
          left: across(-over.x),
          top: down(-over.top),
          width: across(all.w + over.x * 2),
          height: down(all.h + over.top + over.bottom),
        }}
      />
      {value != null && (
        <span
          className="absolute left-1/2 -translate-x-1/2 -translate-y-1/2 leading-none"
          style={{ ...letter, top: down(margin.top + TALL + sign.y) }}
          role="img"
          aria-label={tr("play.worth", { value })}
        >
          <span key={value} className={`qn-beat block font-pixel tabular-nums ${sign.className}`}>
            {value}
          </span>
        </span>
      )}
      {note && (
        <span
          aria-hidden
          className={`absolute -translate-y-1/2 font-pixel leading-none tabular-nums ${sign.className}`}
          style={{ ...letter, right: across(margin.x + 1), top: down(margin.top + TALL + sign.y) }}
        >
          {note}
        </span>
      )}
    </div>
  );
}
