/* ====================================================================
   SOMETHING TO LOOK AT OR TO LISTEN TO, among other things (for viewers)
   --------------------------------------------------------------------
   A hint, a clue, or what comes with a tile of the board. Fills its
   positioned parent.
   ==================================================================== */

import LeafletMap from "../../LeafletMap.jsx";
import MediaPlayer from "../../MediaPlayer.jsx";

/**
 * @param {object} props
 * @param {{type: string}} props.medium a picture, a clip or a place (see makeHint in lib/model.js)
 * @param {number} props.n its place among the others
 * @param {?object} props.now what `live` says about the question
 * @param {boolean} props.loud clips are to be heard here
 */
export default function Medium({ medium, n, now, loud }) {
  const { type, url, start, end, lat, lng } = medium;
  if (type === "image")
    return url ? <img src={url} alt="" className="absolute inset-0 size-full object-contain" /> : null;
  if (type === "audio" || type === "video") {
    const transport = now?.transport ?? null;
    // when another clip starts, this one stops
    const mine = !transport || transport.at == null || transport.at === n;
    return url ? (
      <MediaPlayer
        fill
        small
        url={url}
        audioOnly={type === "audio"}
        start={start}
        end={end}
        stage={loud}
        transport={mine ? transport : { ...transport, action: "pause" }}
        controls={false}
        volume={now?.volume ?? 100}
      />
    ) : null;
  }
  if (type !== "map" || lat == null || lng == null) return null;
  const place = (now?.revealed && now.reveal?.places?.[n]) || "";
  return (
    <div className="absolute inset-0">
      <LeafletMap answer={{ lat, lng, label: place }} className="h-full w-full" />
    </div>
  );
}
