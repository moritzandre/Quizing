/* ====================================================================
   NATIVE MEDIA PLAYER (direct audio/video file URLs)
   --------------------------------------------------------------------
   Plays a direct .mp3/.mp4/… file via a native <audio>/<video> element —
   the most reliable clip source (no embedding restrictions, full precise
   control). Same contract as the other players (see MediaPlayer): start/end
   trim, remote transport, and the song stage where there is nothing to see.
   ==================================================================== */

import { useCallback, useEffect, useRef, useState } from "react";
import { useI18n } from "../i18n/I18nProvider.jsx";
import ClipControls from "./ClipControls.jsx";
import ClipProblem from "./ClipProblem.jsx";
import ReversePlayer from "./ReversePlayer.jsx";
import SongCover from "./SongCover.jsx";

/**
 * @param {object} props What MediaPlayer hands to every player, and:
 * @param {string} props.url Direct media file URL.
 * @param {"audio"|"video"} [props.media] Element kind (from mediaSource).
 * @param {boolean} [props.audioOnly] Only the sound of a video file.
 * @param {boolean} [props.reverse] Play it backwards, until the answer is out.
 */
export default function NativeMediaPlayer({ reverse = false, ...props }) {
  const [cantReverse, setCantReverse] = useState(null); // the file that could not be fetched or decoded (CORS)
  // …and is played forwards instead
  if (reverse && cantReverse !== props.url)
    return <ReversePlayer {...props} onFail={() => setCantReverse(props.url)} />;
  return <FilePlayer {...props} />;
}

function FilePlayer({
  url,
  media = "audio",
  audioOnly = false,
  start = null,
  end = null,
  transport = null,
  onTransport = null,
  controls = true,
  volume = 100,
  cover,
}) {
  const { t } = useI18n();
  const ref = useRef(null);
  const lo = start || 0;
  const hi = end != null && end > lo ? end : null; // (only a real point past the start is an end)
  const trim = useRef(null);
  trim.current = { lo, hi };
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [dur, setDur] = useState(0);

  const clock = useCallback(() => Math.max(0, (ref.current?.currentTime || 0) - trim.current.lo), []);
  /** Go on from here, or start `again`; so does a clip that has been heard to its end. */
  const play = (again = false) => {
    const el = ref.current;
    if (!el) return;
    const { lo: from, hi: to } = trim.current;
    if (again || el.ended || (to != null && el.currentTime >= to - 0.04)) el.currentTime = from;
    el.play()?.catch(() => {}); // (some browsers want to be tapped first)
  };

  // Remote transport: apply play / pause / restart whenever transport.n changes
  // (host driving from another screen, or a buzz auto-pause).
  useEffect(() => {
    if (!transport?.n) return;
    if (transport.action === "pause") ref.current?.pause();
    else if (transport.action === "play") play();
    else if (transport.action === "restart") play(true);
  }, [transport?.n]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (ref.current) ref.current.volume = Math.max(0, Math.min(1, volume / 100));
  }, [volume]);

  // Start over when the source changes: the same player may serve one question after the other.
  const loaded = useRef(url);
  useEffect(() => {
    if (loaded.current === url) return;
    loaded.current = url;
    setReady(false);
    setFailed(false);
    setPlaying(false);
    ref.current?.load();
  }, [url]);

  const onLoaded = () => {
    const el = ref.current;
    setReady(true);
    setDur(el.duration || 0);
    if (trim.current.lo) el.currentTime = trim.current.lo;
  };
  // React passes nothing on that happens before the element is in the page, and a file at hand is that quick.
  useEffect(() => {
    const { error, readyState } = ref.current;
    if (error) setFailed(true);
    if (readyState > 0) onLoaded();
  }, []);

  // Where a slice ends is a matter of milliseconds, and `timeupdate` comes only four times a
  // second (it's all there is while the tab is in the background).
  const stopAtEnd = useCallback(() => {
    const el = ref.current;
    if (el && !el.paused && trim.current.hi != null && el.currentTime >= trim.current.hi) el.pause();
  }, []);
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    const look = () => {
      stopAtEnd();
      raf = requestAnimationFrame(look);
    };
    raf = requestAnimationFrame(look);
    return () => cancelAnimationFrame(raf);
  }, [playing, stopAtEnd]);

  if (failed)
    return (
      <ClipProblem href={onTransport && url} link={t("play.openLink")}>
        {t("play.fileFailed")}
      </ClipProblem>
    );

  const Element = media === "video" ? "video" : "audio";
  const element = (className) => (
    <Element
      ref={ref}
      src={url}
      preload="auto"
      {...(media === "video" ? { playsInline: true } : {})}
      onLoadedMetadata={onLoaded}
      onTimeUpdate={stopAtEnd}
      onPlay={() => setPlaying(true)}
      onPause={() => setPlaying(false)}
      onEnded={() => setPlaying(false)}
      onError={() => setFailed(true)}
      className={className}
    />
  );
  const bar = controls && (
    <ClipControls
      playing={playing}
      ready={ready}
      clock={clock}
      length={Math.max(0, (hi ?? dur) - lo)}
      onToggle={() => (onTransport ? onTransport(playing ? "pause" : "play") : playing ? ref.current.pause() : play())}
      onRestart={() => (onTransport ? onTransport("restart") : play(true))}
      onSeek={(s) => (ref.current.currentTime = lo + s)}
      muted={muted}
      onMute={() => setMuted((ref.current.muted = !ref.current.muted))}
    />
  );

  if (media === "video" && !audioOnly)
    return (
      <div className="overflow-hidden rounded-2xl border border-stone-200 bg-black shadow-sm dark:border-stone-800">
        <div className="relative aspect-video w-full">{element("absolute inset-0 h-full w-full bg-black")}</div>
        {bar}
      </div>
    );
  return (
    <div className="relative flex h-full w-full flex-col">
      {/* (with display: none some browsers stop playing the sound of a video) */}
      {element(media === "video" ? "pointer-events-none absolute left-0 top-0 h-px w-px opacity-0" : "hidden")}
      <div className="min-h-0 flex-1">
        <SongCover {...cover} url={url} playing={playing} clock={clock} start={start} end={end} length={dur} />
      </div>
      {bar && <div className="mt-1 shrink-0 overflow-hidden rounded-xl">{bar}</div>}
    </div>
  );
}
