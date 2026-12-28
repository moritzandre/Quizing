/* ====================================================================
   FUSION IMAGE — two images blended into one, "defused" step by step
   --------------------------------------------------------------------
   Step 0 is an even 50/50 blend (hard to tell who's who). Each defuse
   step swings the blend further toward A, then B, then A… so players can
   study each contributor; on reveal both are shown side by side.
   ==================================================================== */

import { useI18n } from "../i18n/I18nProvider.jsx";
import { PictureStage } from "./kit.jsx";
import NoPicture from "./NoPicture.jsx";
import { usePicture, useSeen } from "./usePicture.js";

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** Blend weight of image B (0 = all A, 1 = all B) for a defuse step. */
function mixForStep(step, steps) {
  if (step <= 0) return 0.5;
  const amp = (Math.ceil(step / 2) / Math.max(1, Math.ceil(steps / 2))) * 0.5;
  const mix = step % 2 === 1 ? 0.5 - amp : 0.5 + amp;
  return clamp(mix, 0.04, 0.96);
}

/**
 * @param {object} props
 * @param {string} props.urlA First image.
 * @param {string} props.urlB Second image.
 * @param {number} props.steps Total defuse steps.
 * @param {number} props.step Current step (0 = even blend).
 * @param {boolean} [props.revealed] Show both images side by side.
 * @param {number|null} [props.value] What an answer is still worth (null = it doesn't matter here).
 * @param {object} props.about `onThere` and `onFailed`, see useSeen.
 */
export default function FusionImage({ urlA, urlB, steps, step, revealed = false, value = null, ...about }) {
  const { t } = useI18n();
  const a = usePicture(urlA);
  const b = usePicture(urlB);
  const failed = !urlA || !urlB || a.failed || b.failed;
  useSeen([a.img, b.img], failed, about);

  if (failed) return <NoPicture>{t("play.twoImages")}</NoPicture>;
  if (!a.img || !b.img) return null;

  // blended they share a square, afterwards each has its own shape
  const both = a.shape + b.shape;
  const picture = "absolute inset-0 h-full w-full object-cover";
  return (
    <PictureStage
      shape={revealed ? both : 1}
      revealed={revealed}
      left={1 - clamp(step / Math.max(1, steps), 0, 1)}
      value={value}
    >
      {revealed ? (
        <div className="flex h-full w-full">
          <img src={urlA} alt="A" className="h-full" style={{ width: `${(a.shape / both) * 100}%` }} />
          <img src={urlB} alt="B" className="h-full" style={{ width: `${(b.shape / both) * 100}%` }} />
        </div>
      ) : (
        <>
          <img src={urlA} alt="" className={picture} />
          <img
            src={urlB}
            alt=""
            className={`${picture} transition-opacity duration-500`}
            style={{ opacity: mixForStep(step, steps) }}
          />
        </>
      )}
    </PictureStage>
  );
}
