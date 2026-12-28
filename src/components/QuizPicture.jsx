/* ====================================================================
   QUIZ PICTURE — the picture of a picture round, in the edition's frame
   ==================================================================== */

import { PictureStage } from "./kit.jsx";
import NoPicture from "./NoPicture.jsx";
import { usePicture, useSeen } from "./usePicture.js";

/**
 * @param {object} props
 * @param {string} props.url
 * @param {boolean} [props.revealed] The answer is out: something to celebrate.
 * @param {object} props.about `onThere` and `onFailed`, see useSeen.
 */
export default function QuizPicture({ url, revealed = false, ...about }) {
  const { img, shape, failed } = usePicture(url);
  useSeen([img], !url || failed, about);
  if (!url || failed) return <NoPicture />;
  if (!img) return null;
  return (
    <PictureStage shape={shape} img={img} revealed={revealed}>
      <img src={url} alt="" className="block h-full w-full" />
    </PictureStage>
  );
}
