/* ====================================================================
   MORPH IMAGE (continuous reveal for the "morph" round)
   --------------------------------------------------------------------
   Renders an image de-obscured by a continuous `progress` (0 = fully
   morphed, 1 = clear) so it can be animated smoothly as the host runs the
   auto-demorph. Five effects: blur, pixelate (canvas), tiles + slices
   (cover pieces that lift away), zoom. The morphed end is intentionally
   HARD (heavy blur, chunky pixels, many small tiles). `revealed` forces
   the clean image. The frame takes the picture's own shape and fills the
   nearest size container (cqh), so it never grows over the heading;
   without one, it keeps to the window.
   ==================================================================== */

import { useEffect, useMemo, useRef, useState } from "react";
import { useI18n } from "../i18n/I18nProvider.jsx";

const lerp = (a, b, t) => a + (b - a) * t;

/** Stable shuffle of [0..n) seeded by n, so pieces lift in a fixed order. */
function shuffledOrder(n) {
  const arr = Array.from({ length: n }, (_, i) => i);
  let seed = n * 9301 + 49297;
  const rnd = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// Harder than before: a finer tile/slice grid means each revealed piece gives
// away less, and the blur/pixelate/zoom start much heavier.
const COLS = 12;
const ROWS = 8;
const SLICES = 14;

/** The covers that still lie on the picture. */
function Covers({ cols, rows, lifted, order }) {
  const hidden = new Set(order.slice(lifted));
  return (
    <div
      className="absolute inset-0 grid"
      style={{ gridTemplateColumns: `repeat(${cols}, 1fr)`, gridTemplateRows: `repeat(${rows}, 1fr)` }}
    >
      {order.map((_, i) => (
        <div
          key={i}
          className={`transition-opacity duration-300 ${hidden.has(i) ? "bg-stone-300 opacity-100 dark:bg-stone-700" : "opacity-0"}`}
        />
      ))}
    </div>
  );
}

/**
 * @param {object} props
 * @param {string} props.url Image URL or data URL.
 * @param {"blur"|"pixelate"|"tiles"|"zoom"|"slices"} props.effect Reveal effect.
 * @param {number} [props.progress] 0 = fully morphed → 1 = clear.
 * @param {boolean} [props.revealed] Force the clean image.
 */
export default function MorphImage({ url, effect, progress = 0, revealed = false }) {
  const { t: tr } = useI18n(); // `t` is the morph progress fraction below
  const canvasRef = useRef(null);
  const [img, setImg] = useState(null);
  const t = revealed ? 1 : Math.max(0, Math.min(1, progress));
  const clear = revealed || t >= 1;

  // Loaded once by hand: the frame needs the picture's shape, and the pixelate
  // redraw a decoded picture that it can reuse on every progress tick.
  useEffect(() => {
    if (!url) return;
    let cancelled = false;
    setImg(null);
    const next = new Image();
    next.onload = () => {
      if (!cancelled) setImg(next);
    };
    next.src = url;
    return () => {
      cancelled = true;
    };
  }, [url]);

  // pixelate: redraw the canvas at increasing block resolution as it demorphs
  useEffect(() => {
    const canvas = canvasRef.current;
    if (effect !== "pixelate" || clear || !img || !canvas) return;
    const blocks = Math.max(4, Math.round(lerp(4, 170, t))); // 4 = brutally chunky
    const ar = img.height / Math.max(1, img.width);
    const tmp = document.createElement("canvas");
    tmp.width = blocks;
    tmp.height = Math.max(1, Math.round(blocks * ar));
    const tctx = tmp.getContext("2d");
    if (!tctx) return;
    tctx.drawImage(img, 0, 0, tmp.width, tmp.height);
    canvas.width = img.width;
    canvas.height = img.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(tmp, 0, 0, tmp.width, tmp.height, 0, 0, canvas.width, canvas.height);
  }, [effect, t, clear, img]);

  const tileOrder = useMemo(() => shuffledOrder(COLS * ROWS), []);
  const sliceOrder = useMemo(() => shuffledOrder(SLICES), []);

  if (!url) {
    return (
      <div className="flex aspect-video w-full items-center justify-center rounded-2xl border border-dashed border-stone-300 text-stone-400 dark:border-stone-700 dark:text-stone-500">
        {tr("play.noPicture")}
      </div>
    );
  }

  const shape = img ? img.naturalWidth / Math.max(1, img.naturalHeight) : 16 / 9;
  const picture = "block h-full w-full";
  let view;
  if (clear) view = <img src={url} alt="Reveal" className={`qn-pop ${picture}`} />;
  else if (effect === "pixelate")
    view = <canvas ref={canvasRef} className={picture} style={{ imageRendering: "pixelated" }} />;
  else if (effect === "tiles")
    view = (
      <>
        <img src={url} alt="" className={picture} />
        <Covers cols={COLS} rows={ROWS} order={tileOrder} lifted={Math.round(COLS * ROWS * t)} />
      </>
    );
  else if (effect === "slices")
    view = (
      <>
        <img src={url} alt="" className={picture} />
        <Covers cols={1} rows={SLICES} order={sliceOrder} lifted={Math.round(SLICES * t)} />
      </>
    );
  else if (effect === "zoom")
    view = (
      <img
        src={url}
        alt=""
        className={`${picture} transition-transform duration-300`}
        style={{ transform: `scale(${lerp(5, 1, t)})` }}
      />
    );
  // blur (default); a blurred picture fades out at its edges, so those lie outside the frame
  else
    view = (
      <img
        src={url}
        alt=""
        className={`${picture} transition-[filter,transform] duration-300`}
        style={{ filter: `blur(${lerp(48, 0, t).toFixed(1)}px)`, transform: `scale(${lerp(1.4, 1, t)})` }}
      />
    );

  return (
    <div
      className="relative mx-auto overflow-hidden rounded-2xl border border-stone-200 bg-stone-100 dark:border-stone-800 dark:bg-stone-800"
      style={{ aspectRatio: shape, width: `min(100%, ${shape} * max(10rem, min(58vh, 100cqh)))` }}
    >
      {view}
    </div>
  );
}
