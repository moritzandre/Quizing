/* ====================================================================
   SOMETHING TO LOOK AT OR TO LISTEN TO, among other things (for viewers)
   --------------------------------------------------------------------
   A hint, a clue, or what comes with a tile of the board. Fills its
   positioned parent.
   ==================================================================== */

import { transportOf } from "../../../lib/clipTime.js";
import MediaPlayer from "../../MediaPlayer.jsx";
import FaceMap from "../FaceMap.jsx";
import Name from "./Name.jsx";

/**
 * @param {object} props
 * @param {{type: string}} props.medium a picture, a clip or a place (see makeHint in lib/model.js)
 * @param {number} props.n its place among the others
 * @param {?object} props.now what `live` says about the question
 * @param {boolean} props.loud clips are to be heard here
 * @param {() => number} [props.hostNow] what time it is at the host's
 */
export default function Medium({ medium, n, now, loud, hostNow }) {
  const { type, url, start, end, lat, lng } = medium;
  if (type === "image")
    return url ? <img src={url} alt="" className="absolute inset-0 size-full object-contain" /> : null;
  if (type === "audio" || type === "video")
    return url ? (
      <MediaPlayer
        fill
        small
        url={url}
        audioOnly={type === "audio"}
        start={start}
        end={end}
        stage={loud}
        transport={transportOf(now?.transport ?? null, n)}
        hostNow={hostNow}
        controls={false}
        volume={now?.volume ?? 100}
      />
    ) : null;
  if (type !== "map" || lat == null || lng == null) return null;
  const place = now?.revealed && now.reveal?.places?.[n];
  return (
    <div className="qn-atlas-map absolute inset-0 overflow-hidden rounded-[inherit] [container-type:size]">
      <FaceMap answer={{ lat, lng }} size="min(3.25rem,30cqh)" className="h-full w-full" />
      {place && (
        <div className="qn-place qn-pop absolute inset-x-2 bottom-5 flex h-[4.75rem] @max-[20rem]:bottom-7">
          <Name
            text={place}
            most={40}
            className="mx-auto mt-auto w-fit max-w-full rounded-2xl bg-stone-800 px-4 pb-1 text-center text-white dark:bg-stone-900"
          />
        </div>
      )}
    </div>
  );
}
