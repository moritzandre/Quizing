/* ====================================================================
   HINT MEDIA — render one hint-ladder hint by type
   --------------------------------------------------------------------
   A hint is either a plain string (text) or a typed object:
   { type: "image"|"audio"|"video"|"map", url|lat/lng/name }.
   Audio/video hints may carry an optional trim window { start, end }. Like
   every clip they sound on one screen, and the others show that they do.
   ==================================================================== */

import { onlyHeard } from "../lib/model.js";
import { useI18n } from "../i18n/I18nProvider.jsx";
import LeafletMap from "./LeafletMap.jsx";
import MediaPlayer from "./MediaPlayer.jsx";

/** How high something to hear, to watch and to look at gets. */
const SIZES = {
  // one among others
  card: { sound: "max(9.5rem, 22vh)", film: "40vh", picture: "max(10rem, 28vh)" },
  // alone between a question and the host's buttons
  solo: { sound: "max(10rem, 46vh - 9rem)", film: "max(10rem, 52vh - 9.5rem)", picture: "max(10rem, 52vh - 9.5rem)" },
  // alone on the TV
  tv: { sound: "42vh", film: "50vh", picture: "46vh" },
};

/**
 * @param {object} props
 * @param {string|object} props.hint The hint to render.
 * @param {"card"|"solo"|"tv"} [props.size]
 * @param {boolean} [props.stage] Clips play on this screen (otherwise: on another one).
 * @param {{n: number, action: string, at: number|null}|null} [props.transport] What the host's buttons did
 *   last, and to which hint (null = to whatever is playing).
 * @param {number} [props.n] This hint's place among them.
 * @param {(action: string, n: number) => void} [props.onTransport] For the host: puts buttons below a clip.
 * @param {number} [props.volume]
 * @param {string} [props.place] What the place on a map is called. Only once the answer is out: the name
 *   would often give it away.
 */
export default function HintMedia({
  hint,
  size = "card",
  stage = true,
  transport = null,
  n = 0,
  onTransport = null,
  volume = 100,
  place = "",
}) {
  const { t } = useI18n();
  if (typeof hint === "string") return <p className="qn-read text-base md:text-lg">{hint}</p>;
  if (!hint || typeof hint !== "object") return null;
  const { sound, film, picture } = SIZES[size];

  if (hint.type === "image") {
    return hint.url ? (
      <img
        src={hint.url}
        alt={t("play.hintPicture")}
        className="mx-auto block max-w-full rounded-xl object-contain"
        style={{ height: picture }}
      />
    ) : null;
  }

  if (hint.type === "video" || hint.type === "audio") {
    if (!hint.url) return null;
    const heard = !stage || onlyHeard({ url: hint.url, audioOnly: hint.type === "audio" }); // nothing to see
    // when another clip starts, this one stops
    const mine = !transport || transport.at == null || transport.at === n;
    return (
      <div className="mx-auto w-full" style={heard ? { height: sound } : { maxWidth: `calc((${film}) * 16 / 9)` }}>
        <MediaPlayer
          url={hint.url}
          audioOnly={hint.type === "audio"}
          start={hint.start}
          end={hint.end}
          stage={stage}
          transport={mine ? transport : { ...transport, action: "pause" }}
          onTransport={onTransport && ((action) => onTransport(action, n))}
          controls={!!onTransport}
          volume={volume}
          note={stage || hint.type === "audio" ? null : t(onTransport ? "play.playingOnTv" : "play.clipElsewhere")}
          small
        />
      </div>
    );
  }

  if (hint.type === "map" && hint.lat != null && hint.lng != null) {
    return (
      <div style={{ height: picture }}>
        <LeafletMap answer={{ lat: hint.lat, lng: hint.lng, label: place }} className="h-full" />
      </div>
    );
  }

  return null;
}
