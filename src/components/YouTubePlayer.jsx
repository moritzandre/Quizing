/* ====================================================================
   YOUTUBE PLAYER (chrome-free, custom controls)
   --------------------------------------------------------------------
   Wraps the YouTube IFrame Player API instead of a bare embed so the
   clip's TITLE never shows (it would give the answer away): native
   controls are off, the iframe is non-interactive, a strip masks the
   title region, and we render our own play/seek/mute controls. In
   audioOnly mode the video stays hidden and the song stage dances in
   its place.
   ==================================================================== */

import { useCallback, useEffect, useRef, useState } from "react";
import { Film, Play, RotateCcw } from "lucide-react";
import { useI18n } from "../i18n/I18nProvider.jsx";
import { withoutHash } from "../lib/address.js";
import { isTimed } from "../lib/clipTime.js";
import { ticking } from "../lib/ticker.js";
import ClipControls from "./ClipControls.jsx";
import ClipProblem from "./ClipProblem.jsx";
import SongCover from "./SongCover.jsx";
import useClipTime from "./useClipTime.js";

/** How long (ms) it took the last time until it played, went on, was somewhere else; before that, a guess. (Only counts
    where people play from home, and all of them are to hear the same: see useClipTime.) */
const needs = { first: 500, again: 100, jump: 200 };
/** By so much (s) it may be off: it loads again after every jump. */
const CLOSE = 0.25;

/** Load the IFrame API once and resolve with the global YT namespace. */
let apiPromise = null;
function loadYouTubeAPI() {
  if (apiPromise) return apiPromise;
  apiPromise = new Promise((resolve, reject) => {
    if (window.YT && window.YT.Player) return resolve(window.YT);
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      if (typeof prev === "function") prev();
      resolve(window.YT);
    };
    const tag = document.createElement("script");
    tag.src = "https://www.youtube.com/iframe_api";
    tag.onerror = () => {
      apiPromise = null; // (the next clip tries again)
      tag.remove();
      reject(new Error("Could not load the YouTube player."));
    };
    document.head.appendChild(tag);
  });
  return apiPromise;
}

const hush = (on) => import("./show/silence.js").then(({ silence }) => silence(on), console.error);

/**
 * @param {object} props What MediaPlayer hands to every player, and:
 * @param {string} props.videoId YouTube video ID (validated by the caller).
 * @param {boolean} [props.audioOnly] Only the sound of it.
 */
export default function YouTubePlayer({
  videoId,
  audioOnly = false,
  start = null,
  end = null,
  transport = null,
  onTransport = null,
  controls = true,
  volume = 100,
  cover,
  ...about
}) {
  const { t } = useI18n();
  const hostRef = useRef(null);
  const playerRef = useRef(null);
  const startRef = useRef(start);
  startRef.current = start;
  const endRef = useRef(end);
  endRef.current = end;
  const retriesRef = useRef(0); // one-shot recovery budget for onError (per source)
  const wantedRef = useRef(false); // "play" came before the player was ready
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [state, setState] = useState("unstarted"); // unstarted | playing | paused | ended
  const [muted, setMuted] = useState(false);
  const [dur, setDur] = useState(0);
  const clock = useCallback(() => {
    const p = playerRef.current;
    const now = typeof p?.getCurrentTime === "function" ? p.getCurrentTime() || 0 : 0;
    return Math.max(0, now - (startRef.current || 0));
  }, []);
  /** Trim: stop at the out-point so only the chosen clip plays (only when `end` is a real point past the start). */
  const stopAtEnd = useCallback(() => {
    const p = playerRef.current;
    const out = endRef.current;
    if (out == null || out <= (startRef.current || 0) || typeof p?.getPlayerState !== "function") return;
    if (p.getCurrentTime() >= out && p.getPlayerState() === window.YT?.PlayerState?.PLAYING) p.pauseVideo();
  }, []);

  // Everybody at once, where people play from home
  const timed = isTimed(transport);
  const lo = start || 0;
  const goesRef = useRef(false); // it plays, or has been told to
  const restsRef = useRef(null); // where it has been put while it is silent (it takes a while until it says so itself)
  const length = () => playerRef.current?.getDuration?.() || Infinity;
  const at = () => (playerRef.current?.getCurrentTime?.() || 0) - lo;
  const { look, there, heard, refused, moved } = useClipTime({
    ...{ ...about, transport: failed ? null : transport, at, needs, slack: CLOSE, settle: 300 },
    long: () => Math.min(end != null && end > lo ? end : Infinity, length()) - lo,
    whole: () => length() - lo,
    sounds: () => goesRef.current,
    stand(place) {
      const p = playerRef.current;
      const { PLAYING, PAUSED, BUFFERING } = window.YT?.PlayerState || {};
      const is = p?.getPlayerState?.();
      const goes = goesRef.current || is !== PAUSED;
      wantedRef.current = goesRef.current = false;
      // (a jump would make it play if it hasn't begun yet, or has come to its very end. And as long as YouTube's script is
      // on its way, there is no player, and none of these states has a number)
      if (is == null || ![PLAYING, PAUSED, BUFFERING].includes(is)) return null;
      const far = Math.abs(at() - place) > CLOSE;
      restsRef.current = far ? place : at();
      if (goes) p.pauseVideo();
      if (far) p.seekTo(lo + place, true);
      return restsRef.current;
    },
    run(place, jump) {
      const p = playerRef.current;
      if (typeof p?.playVideo !== "function") return false;
      const { UNSTARTED, CUED } = window.YT.PlayerState;
      const fresh = [UNSTARTED, CUED].includes(p.getPlayerState());
      const from = restsRef.current ?? at();
      const far = !fresh && (jump || Math.abs(from - place) > CLOSE); // (a jump before it has begun can leave it stuck)
      restsRef.current = null;
      goesRef.current = true;
      if (far) p.seekTo(lo + place, true);
      p.playVideo();
      return fresh ? Math.floor(lo) - lo : far ? place : from;
    },
  });

  useEffect(() => {
    let cancelled = false;
    let poll = null;
    let names = null;
    const host = hostRef.current;
    retriesRef.current = 0; // fresh recovery budget whenever the source changes
    wantedRef.current = false;
    // YT.Player replaces its target element with an iframe, so give it a
    // disposable inner div (not the React-managed host) — this survives
    // StrictMode's mount→unmount→remount without detaching the host ref.
    loadYouTubeAPI()
      .then((YT) => {
        if (cancelled || !host) return;
        const inner = document.createElement("div");
        host.appendChild(inner);
        const wanted = {
          videoId,
          playerVars: {
            controls: 0,
            modestbranding: 1,
            rel: 0,
            iv_load_policy: 3,
            fs: 0,
            disablekb: 1,
            playsinline: 1,
            ...(start ? { start: Math.floor(start) } : {}),
          },
          events: {
            onReady: (e) => {
              if (cancelled) return;
              setReady(true);
              setDur(e.target.getDuration() || 0);
              // Start position is handled natively by playerVars.start — calling
              // seekTo() here too can leave the player stuck, so we don't.
              const f = e.target.getIframe();
              if (f) {
                f.style.position = "absolute";
                f.style.inset = "0";
                f.style.width = "100%";
                f.style.height = "100%";
                f.style.pointerEvents = "none";
              }
              if (wantedRef.current) e.target.playVideo();
              there();
              look();
              // (often enough that a short slice doesn't get longer than it should be)
              poll = setInterval(() => {
                const p = playerRef.current;
                if (!p || typeof p.getCurrentTime !== "function") return;
                setDur(p.getDuration() || 0);
                setMuted(typeof p.isMuted === "function" ? p.isMuted() : false);
                stopAtEnd();
              }, 60);
            },
            onStateChange: (e) => {
              if (cancelled) return;
              const YTP = window.YT.PlayerState;
              // Track the state so the cover logic can hide YouTube's title bar
              // (while paused) and its end-screen related-videos grid (on ended)
              // — both leak clip titles. BUFFERING keeps the previous state.
              if (e.data === YTP.PLAYING) setState("playing");
              else if (e.data === YTP.PAUSED) setState("paused");
              else if (e.data === YTP.ENDED) setState("ended");
              else if (e.data === YTP.UNSTARTED || e.data === YTP.CUED) setState("unstarted");
              if (e.data === YTP.PLAYING) heard();
              if ([YTP.PLAYING, YTP.PAUSED, YTP.ENDED].includes(e.data)) goesRef.current = e.data === YTP.PLAYING;
            },
            onAutoplayBlocked: () => !cancelled && refused(),
            onError: () => {
              if (cancelled) return;
              // Recover once before giving up: a clip whose start point sits past
              // the video's end errors out, as do transient load glitches. Re-cue
              // the video from the beginning (dropping the start) — if it still
              // errors (e.g. embedding disabled by the uploader) we show the
              // fallback. This is the common case for music clips.
              const p = playerRef.current;
              if (retriesRef.current < 1 && p && typeof p.cueVideoById === "function") {
                retriesRef.current += 1;
                try {
                  p.cueVideoById({ videoId });
                  return;
                } catch {
                  /* fall through to the failed state */
                }
              }
              setFailed(true);
            },
          },
        };
        playerRef.current = withoutHash(() => new YT.Player(inner, wanted));
        // As soon as YouTube's script knows the video's title, it writes it on the frame, for screen readers: that's the
        // answer, long before anybody has heard a note. So whatever it writes there goes away again.
        const frame = playerRef.current.getIframe();
        const untitle = () => frame.title && frame.removeAttribute("title");
        names = new MutationObserver(untitle);
        names.observe(frame, { attributeFilter: ["title"] });
        untitle();
      })
      .catch(() => !cancelled && setFailed(true));

    return () => {
      cancelled = true;
      names?.disconnect();
      if (poll) clearInterval(poll);
      const p = playerRef.current;
      playerRef.current = null;
      if (p && typeof p.destroy === "function") {
        try {
          p.destroy();
        } catch {
          /* player already torn down */
        }
      }
      if (host) host.innerHTML = "";
    };
  }, [videoId, start, look, there, heard, refused, stopAtEnd]);

  /** Go on from here, or start `again`; so does a clip that has been played to its end. */
  const play = (again = false) => {
    const p = playerRef.current;
    if (typeof p?.playVideo !== "function") {
      wantedRef.current = true;
      return;
    }
    const out = endRef.current;
    if (again || (out != null && out > (startRef.current || 0) && p.getCurrentTime() >= out - 0.05))
      p.seekTo(startRef.current || 0, true);
    p.playVideo();
  };
  const pause = () => {
    wantedRef.current = false;
    playerRef.current?.pauseVideo?.();
  };

  // Remote transport: apply play / pause / restart whenever transport.n changes
  // (host driving from another screen, or a buzz auto-pause).
  useEffect(() => {
    if (!transport?.n || timed) return;
    if (transport.action === "pause") pause();
    else if (transport.action === "play") play();
    else if (transport.action === "restart") play(true);
  }, [transport?.n]); // eslint-disable-line react-hooks/exhaustive-deps

  // Volume (0-100), applied once the player is ready and whenever it changes.
  useEffect(() => {
    const p = playerRef.current;
    if (!p || typeof p.setVolume !== "function") return;
    try {
      p.setVolume(Math.max(0, Math.min(100, volume)));
      if (volume > 0 && typeof p.isMuted === "function" && p.isMuted() && typeof p.unMute === "function") p.unMute();
    } catch {
      /* player not ready */
    }
  }, [volume, ready]);

  const playing = state === "playing";
  // (Behind other windows a page is slow to notice that. Where people play from home, a slice ends for all of them at once.)
  useEffect(() => {
    if (playing && timed) return ticking(60, stopAtEnd);
  }, [playing, timed, stopAtEnd]);
  // Nor is the browser to tell somebody at home what they hear (see show/silence.js): from when the host starts it.
  const secret = timed && !onTransport;
  useEffect(() => {
    if (secret) hush(true);
  }, [secret, playing]);
  useEffect(() => {
    if (secret) return () => hush(false);
  }, [secret]);

  // operated here, or by way of the transport, so that other screens follow
  const toggle = () => (onTransport ? onTransport(playing ? "pause" : "play") : playing ? pause() : play());
  const seek = (s) => {
    playerRef.current?.seekTo(lo + s, true);
    moved(s);
  };
  const toggleMute = () => {
    const p = playerRef.current;
    if (!p) return;
    if (muted) p.unMute();
    else p.mute();
    setMuted(!muted);
  };

  if (failed)
    return (
      <ClipProblem
        href={onTransport && `https://www.youtube.com/watch?v=${videoId}`}
        link={t("play.openOnYoutube")}
        onFailed={about.onFailed}
      >
        {t(onTransport ? "play.clipBlocked" : "play.clipNotHere")}
      </ClipProblem>
    );

  const bar = controls && (
    <ClipControls
      playing={playing}
      ready={ready}
      clock={clock}
      length={Math.max(0, (end && end > lo ? end : dur) - lo)}
      onToggle={toggle}
      onRestart={() => (onTransport ? onTransport("restart") : play(true))}
      onSeek={timed ? undefined : seek} // (nobody else would jump along)
      muted={muted}
      onMute={toggleMute}
    />
  );

  if (audioOnly)
    return (
      <div className="relative flex h-full w-full flex-col">
        <div ref={hostRef} className="pointer-events-none absolute inset-0 opacity-0" aria-hidden />
        <div className="relative min-h-0 flex-1">
          <SongCover {...cover} playing={playing} clock={clock} start={start} end={end} length={dur || null} />
        </div>
        {bar && <div className="relative mt-1 shrink-0 overflow-hidden rounded-xl">{bar}</div>}
      </div>
    );

  // Fully cover the frame before first play and after it ends (both show
  // YouTube thumbnails/related-videos with titles).
  // While paused, the frame stays visible but the title bar is masked.
  const fullCover = state === "unstarted" || state === "ended";

  return (
    <div className="overflow-hidden rounded-2xl border border-stone-200 bg-black shadow-sm dark:border-stone-800">
      <div className="relative aspect-video w-full">
        <div ref={hostRef} className="absolute inset-0" aria-hidden />

        {/* Mask YouTube's title bar (top-left, shown for the first seconds of
            playback and can't be disabled) whenever the frame is visible. A
            solid-to-fade band sized to the player reliably hides it. */}
        {!fullCover && (
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-[24%] min-h-[64px]"
            style={{
              background: "linear-gradient(to bottom, #000 0%, #000 70%, transparent 100%)",
            }}
          />
        )}

        {/* full cover: a poster that hides the thumbnail + title. The host can play it from there; on
            every other page it would only play there, so nothing can be pressed on those */}
        {fullCover && (
          <div className="absolute inset-0 flex items-center justify-center bg-stone-900">
            {onTransport ? (
              <button
                onClick={toggle}
                disabled={!ready}
                aria-label={t(state === "ended" ? "play.restart" : "play.play")}
                className="flex h-20 w-20 items-center justify-center rounded-full bg-white/95 text-stone-900 shadow-lg transition hover:scale-105 active:scale-95 disabled:opacity-40"
              >
                {state === "ended" ? <RotateCcw size={32} /> : <Play size={34} className="ml-1" fill="currentColor" />}
              </button>
            ) : (
              <Film size={72} strokeWidth={1.25} className="text-white/25" aria-hidden />
            )}
          </div>
        )}
      </div>

      {bar}
    </div>
  );
}
