/* ====================================================================
   MEDIA PLAYER (source-aware clip dispatcher)
   --------------------------------------------------------------------
   One entry point for clip/video media: detects the source from the URL
   (YouTube / Spotify / direct audio-video file) and renders the matching
   player. Spotify and direct files dodge YouTube's "embedding disabled"
   wall (common for music). Every player honors the same contract: start/
   end trim (the clip ladder's growing out-point), audioOnly, and remote
   transport — so the host, the TV and the host remote all behave the same
   regardless of source. In a room a clip sounds on one screen only, its
   `stage`; the others show that it is playing. Whoever plays from home hears
   it on their own page, at the same moment as everybody (useClipTime.js).
   ==================================================================== */

import { mediaSource, onlyHeard } from "../lib/model.js";
import { useI18n } from "../i18n/I18nProvider.jsx";
import ClipProblem from "./ClipProblem.jsx";
import DistantClip from "./DistantClip.jsx";
import YouTubePlayer from "./YouTubePlayer.jsx";
import SpotifyPlayer from "./SpotifyPlayer.jsx";
import NativeMediaPlayer from "./NativeMediaPlayer.jsx";

/**
 * @param {object} props
 * @param {string} props.url YouTube / Spotify / direct-file URL.
 * @param {boolean} [props.audioOnly] Hide the video, play sound only (YouTube / file).
 * @param {number|null} [props.start] Clip start (seconds).
 * @param {number|null} [props.end] Clip out-point (seconds) — the ladder's current end.
 * @param {{n:number,action:string}|null} [props.transport] Remote transport (play | pause | restart) on n change.
 *   While people play from home, it says from where and when as well (`pos`, `t`).
 * @param {() => number} [props.hostNow] What the host's clock says: `t` goes by that. On the host's own page: Date.now.
 * @param {(action: string) => void} [props.onTransport] The clip's own buttons go through the transport too
 *   (so that other screens follow), instead of operating only this player. Only the host has them, and with them
 *   the link to a clip that can't be played here: its title is the answer.
 * @param {boolean} [props.controls] Show the player's own control bar (false = headless, transport-driven).
 * @param {boolean} [props.reverse] Play the audio reversed — only possible for direct file sources
 *   (YouTube/Spotify embeds expose no samples), so it's a no-op for those.
 * @param {boolean} [props.revealed] The answer is out.
 * @param {boolean} [props.stage] It plays on this screen (otherwise: on another one).
 * @param {object|null} [props.slices] The clip ladder, see SongCover.
 * @param {React.ReactNode} [props.note] A word below a clip that can only be heard.
 * @param {boolean} [props.small] It is one card among others.
 * @param {boolean} [props.fill] Fill the positioned parent: with a picture as large as fits, or all of it.
 * @param {() => void} [props.onThere] It can be played now.
 * @param {(whole: number, place: number) => void} [props.onHeard] It has begun to sound (see useClipTime).
 * @param {(what: "clip"|"click") => void} [props.onFailed] It can't be played, or not before somebody clicks here.
 */
export default function MediaPlayer({
  url,
  audioOnly = false,
  start = null,
  end = null,
  transport = null,
  onTransport = null,
  controls = true,
  volume = 100,
  reverse = false,
  revealed = false,
  stage = true,
  slices = null,
  note = null,
  small = false,
  fill = false,
  hostNow,
  onThere,
  onHeard,
  onFailed,
}) {
  const { t } = useI18n();
  const src = mediaSource(url);
  const heard = !stage || onlyHeard({ url, audioOnly }); // nothing to see
  const cover = { slices, note, small, revealed };
  const about = { hostNow, onThere, onHeard, onFailed };
  const common = { start, end, transport, onTransport, controls, volume, cover, ...about };

  let player;
  if (!src) player = <ClipProblem onFailed={onFailed}>{t("play.noVideo")}</ClipProblem>;
  else if (!stage)
    player = (
      <DistantClip {...common} url={src.kind === "file" ? src.url : null} reverse={reverse && src.kind === "file"} />
    );
  else if (src.kind === "spotify") player = <SpotifyPlayer {...common} uri={src.uri} />;
  else if (src.kind === "file")
    player = <NativeMediaPlayer {...common} url={src.url} media={src.media} audioOnly={audioOnly} reverse={reverse} />;
  else player = <YouTubePlayer {...common} videoId={src.id} audioOnly={audioOnly} />;

  if (!fill) return player;
  return (
    <div className={`absolute inset-0 ${heard && src ? "" : "m-auto aspect-video max-h-full max-w-full"}`}>
      {player}
    </div>
  );
}
