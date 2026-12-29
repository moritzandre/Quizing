/* ====================================================================
   MORPH IMAGE (continuous reveal for the "morph" round)
   --------------------------------------------------------------------
   Renders an image de-obscured by a continuous `progress` (0 = fully
   morphed, 1 = clear) so it can be animated smoothly as the host runs the
   auto-demorph. Five effects: blur, pixelate (canvas) and zoom are done
   here; tiles + slices are pieces that the edition's picture stage lays
   on it. The morphed end is intentionally HARD (heavy blur, chunky pixels,
   many small pieces), and equally hard in every edition. `revealed` forces
   the clean image.
   ==================================================================== */

import { useEffect, useRef, useState } from "react";
import { PictureStage } from "./kit.jsx";
import NoPicture from "./NoPicture.jsx";
import { GRIDS } from "./scene/pictures.js";
import { usePicture, useSeen } from "./usePicture.js";

const lerp = (a, b, t) => a + (b - a) * t;
const FIRM = 0.999; // from here on nothing hides the picture any more

/** True for as long as `value` keeps growing. */
function useGrowing(value) {
  const [growing, setGrowing] = useState(false);
  const before = useRef(value);
  useEffect(() => {
    const more = value > before.current;
    before.current = value;
    setGrowing(more);
    if (!more) return;
    const timer = setTimeout(() => setGrowing(false), 900);
    return () => clearTimeout(timer);
  }, [value]);
  return growing;
}

/**
 * The picture in blocks that get finer. The canvas and what paints it belong together: when the edition's pieces only arrive
 * now, everything gets another frame, and this is another canvas in it.
 */
function Blocks({ img, t, className }) {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current;
    // 4 = brutally chunky; every second makes it finer by the same factor, or it would be easy at once
    const blocks = Math.round(4 * (170 / 4) ** t);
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
  }, [img, t]);
  return <canvas ref={ref} className={className} style={{ imageRendering: "pixelated" }} />;
}

/**
 * @param {object} props
 * @param {string} props.url Image URL or data URL.
 * @param {"blur"|"pixelate"|"tiles"|"zoom"|"slices"} props.effect Reveal effect.
 * @param {number} [props.progress] 0 = fully morphed → 1 = clear.
 * @param {boolean} [props.revealed] Force the clean image.
 * @param {number|null} [props.value] What an answer is still worth (null = it doesn't matter here).
 * @param {object} props.about `onThere` and `onFailed`, see useSeen.
 */
export default function MorphImage({ url, effect, progress = 0, revealed = false, value = null, ...about }) {
  const { img, shape, failed } = usePicture(url);
  const t = revealed ? 1 : Math.max(0, Math.min(1, progress));
  const clear = t >= FIRM;
  const running = useGrowing(t);
  useSeen([img], !url || failed, about); // (after its blocks have been painted)

  if (!url || failed) return <NoPicture />;
  if (!img) return null;

  const fill = "block h-full w-full";
  let view = null; // (the pieces of tiles and slices bring the picture with them)
  if (!(effect in GRIDS)) {
    if (clear) view = <img src={url} alt="" className={fill} />;
    else if (effect === "pixelate") view = <Blocks img={img} t={t} className={fill} />;
    else {
      const look =
        effect === "zoom"
          ? { transform: `scale(${lerp(5, 1, t)})` }
          : // blur (default); a blurred picture fades out at its edges, so those lie outside the frame
            { filter: `blur(${lerp(48, 0, t).toFixed(1)}px)`, transform: `scale(${lerp(1.4, 1, t)})` };
      view = (
        <img
          src={url}
          alt=""
          className={`${fill} transition-[filter,transform] duration-500 ease-linear`}
          style={look}
        />
      );
    }
  }

  return (
    <PictureStage
      shape={shape}
      img={img}
      effect={effect}
      progress={clear ? 1 : t}
      running={running && !clear}
      revealed={revealed}
      left={1 - t}
      value={value}
      note={effect === "zoom" && !clear ? `×${lerp(5, 1, t).toFixed(1)}` : null}
    >
      {view}
    </PictureStage>
  );
}
