/* ====================================================================
   A CLIP (for viewers)
   --------------------------------------------------------------------
   They hear it from the host's computer, or out of the picture (`loud`). A
   film has to be seen in both cases, or nobody could answer what is asked
   about it: where it isn't to be heard, it runs along without its sound.
   ==================================================================== */

import MediaPlayer from "../../MediaPlayer.jsx";
import { isFilm } from "../onStage.js";

/**
 * Takes what MediaPlayer takes, and:
 * @param {object} props
 * @param {?object} props.now what `live` says about the question
 * @param {boolean} props.loud clips are to be heard here
 */
export default function Clip({ now, loud, ...clip }) {
  return (
    <MediaPlayer
      {...clip}
      fill
      stage={loud || isFilm(clip)}
      controls={false}
      volume={loud ? (now?.volume ?? 100) : 0}
    />
  );
}
