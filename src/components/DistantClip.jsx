/* ====================================================================
   DISTANT CLIP — a clip that sounds on another screen
   --------------------------------------------------------------------
   No player, only the song stage: it follows the host's buttons, moves to
   the real notes where the file can be looked into, and stops where the
   clip stops.
   ==================================================================== */

import ClipControls from "./ClipControls.jsx";
import SongCover from "./SongCover.jsx";
import { useDistantClip } from "./useSong.js";

/** Takes what every player takes (see MediaPlayer); `url` is null where there is no file. */
export default function DistantClip({ url, start, end, transport, onTransport, controls, reverse = false, ...more }) {
  const { cover, hostNow, onThere, onHeard } = more;
  const about = { url: onTransport ? url : null, replays: reverse && cover.revealed, hostNow, onThere, onHeard };
  const { playing, clock } = useDistantClip({ transport, start, end, ...about });
  const lo = start || 0;
  return (
    <div className="flex h-full w-full flex-col">
      <div className="min-h-0 flex-1">
        <SongCover
          {...cover}
          url={url}
          playing={playing}
          clock={clock}
          start={start}
          end={end}
          backwards={reverse && !cover.revealed}
        />
      </div>
      {controls && onTransport && (
        <div className="mt-1 shrink-0 overflow-hidden rounded-xl">
          <ClipControls
            playing={playing}
            clock={clock}
            length={end != null && end > lo ? end - lo : 0}
            onToggle={() => onTransport(playing ? "pause" : "play")}
            onRestart={() => onTransport("restart")}
          />
        </div>
      )}
    </div>
  );
}
