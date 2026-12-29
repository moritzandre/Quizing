/* ====================================================================
   SPOTIFY PLAYER (embed iFrame API, masked)
   --------------------------------------------------------------------
   Plays a Spotify track/episode for clips that YouTube blocks from
   embedding (common for music). The Spotify embed always loads, but it
   shows the title + cover — which would spoil the answer — so we cover it
   completely and drive playback through Spotify's iFrame API (play/pause/
   seek), with the song stage + our own controls in its place. Note: without a
   Spotify Premium session in the browser only the ~30s preview plays, so
   the clip ladder runs over that preview.
   ==================================================================== */

import { useCallback, useEffect, useRef, useState } from "react";
import { useI18n } from "../i18n/I18nProvider.jsx";
import { isTimed } from "../lib/clipTime.js";
import { ticking } from "../lib/ticker.js";
import ClipControls from "./ClipControls.jsx";
import ClipProblem from "./ClipProblem.jsx";
import SongCover from "./SongCover.jsx";
import useClipTime from "./useClipTime.js";

/** How long (ms) it took the last time until it played, went on, was somewhere else; before that, a guess. (Only counts
    where people play from home, and all of them are to hear the same: see useClipTime.) */
const needs = { first: 600, again: 150, jump: 300 };
/** By so much (s) it may be off: it loads again after every jump. */
const CLOSE = 0.25;

/** Load the Spotify iFrame API once and resolve with the IFrameAPI namespace. */
let spotifyApiPromise = null;
function loadSpotifyAPI() {
  if (spotifyApiPromise) return spotifyApiPromise;
  spotifyApiPromise = new Promise((resolve, reject) => {
    if (window.SpotifyIframeApi) return resolve(window.SpotifyIframeApi);
    const prev = window.onSpotifyIframeApiReady;
    window.onSpotifyIframeApiReady = (IFrameAPI) => {
      window.SpotifyIframeApi = IFrameAPI;
      if (typeof prev === "function") prev(IFrameAPI);
      resolve(IFrameAPI);
    };
    const tag = document.createElement("script");
    tag.src = "https://open.spotify.com/embed/iframe-api/v1";
    tag.async = true;
    tag.onerror = () => {
      spotifyApiPromise = null; // (the next clip tries again)
      tag.remove();
      reject(new Error("Could not load the Spotify player."));
    };
    document.head.appendChild(tag);
  });
  return spotifyApiPromise;
}

/**
 * @param {object} props What MediaPlayer hands to every player, and:
 * @param {string} props.uri Spotify URI (spotify:track:ID / spotify:episode:ID).
 */
export default function SpotifyPlayer({
  uri,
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
  const ctrlRef = useRef(null);
  const wantedRef = useRef(false); // "play" came before the player was ready
  const stopRef = useRef(0); // the timer that ends the clip in time
  const jumpRef = useRef({ from: 0, when: -Infinity }); // the last jump within the song
  const startRef = useRef(start);
  startRef.current = start;
  const endRef = useRef(end);
  endRef.current = end;
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [dur, setDur] = useState(0);
  // Spotify reports where it is only now and then; in between the clock runs on by itself.
  const seenRef = useRef({ at: 0, when: null }); // seconds of the song, and the moment that was true (null = paused)
  const now = useCallback(() => {
    const { at, when } = seenRef.current;
    return when == null ? at : at + (performance.now() - when) / 1000;
  }, []);
  const clock = useCallback(() => Math.max(0, now() - (startRef.current || 0)), [now]);
  /** The out-point, if the clip has one (only a real point past its start counts). */
  const out = () => (endRef.current != null && endRef.current > (startRef.current || 0) ? endRef.current : null);

  // Everybody at once, where people play from home
  const timed = isTimed(transport);
  const lo = start || 0;
  const loadedRef = useRef(false); // the song is there: the player comes long before it
  const goesRef = useRef(false); // it plays, or has been told to
  const begunRef = useRef(false); // it has played before: until then it can't be told to be somewhere else
  const isClose = (place) => Math.abs(now() - lo - place) <= CLOSE;
  const player = useClipTime({
    ...{ ...about, transport: failed ? null : transport, needs, slack: CLOSE, settle: 300 },
    long: () => Math.min(out() ?? Infinity, dur || Infinity) - lo,
    whole: () => (dur || Infinity) - lo,
    at: () => now() - lo,
    sounds: () => goesRef.current,
    // (if it is too far off, it goes to its place when it plays again)
    stand(place) {
      if (goesRef.current) pause();
      wantedRef.current = goesRef.current = false;
      seenRef.current = { at: now(), when: null };
      return isClose(place) ? now() - lo : place;
    },
    run(place, jump) {
      const c = ctrlRef.current;
      if (!c || !loadedRef.current) return false;
      const from = now() - lo;
      const far = begunRef.current && (jump || !isClose(place));
      go(c, far ? lo + place : null);
      return far ? place : begunRef.current ? from : Math.floor(lo) - lo;
    },
  });
  const { look, there, heard, failed: never } = player;

  useEffect(() => {
    let cancelled = false;
    const host = hostRef.current;
    wantedRef.current = loadedRef.current = begunRef.current = false;
    seenRef.current = { at: startRef.current || 0, when: null };
    // (a jump within the song only works once it plays, so it has to be loaded at the right place)
    const startAt = Math.floor(startRef.current || 0);
    loadSpotifyAPI()
      .then((IFrameAPI) => {
        if (cancelled || !host) return;
        const inner = document.createElement("div");
        host.appendChild(inner);
        IFrameAPI.createController(inner, { uri, startAt, width: "100%", height: "100%" }, (ctrl) => {
          if (cancelled) {
            try {
              ctrl.destroy();
            } catch {
              /* already gone */
            }
            return;
          }
          ctrlRef.current = ctrl;
          setReady(true);
          const pause = () => {
            try {
              ctrl.pause();
            } catch {
              /* ignore */
            }
            seenRef.current = { at: now(), when: null };
            setPlaying(false); // keep our state accurate even if no follow-up update fires
          };
          ctrl.addListener("playback_update", (e) => {
            const d = (e && e.data) || {};
            const at = (d.position || 0) / 1000;
            // (whoever isn't logged in only gets half a minute of it, and this part may come later)
            const beyond = d.duration > 0 && d.duration / 1000 <= startAt;
            if (beyond) never();
            // Right after a jump the old place is reported once more.
            const { from, when } = jumpRef.current;
            if (performance.now() - when < 400 && Math.abs(at - from) < 0.3) return;
            const runs = !d.isPaused && !d.isBuffering;
            const begins = runs && seenRef.current.when == null;
            seenRef.current = { at, when: runs ? performance.now() : null };
            goesRef.current = !d.isPaused;
            setPlaying(!d.isPaused);
            setDur((d.duration || 0) / 1000);
            // Trim: stop at the out-point, which is rarely the moment of an update.
            clearTimeout(stopRef.current);
            const last = out();
            if (last != null && runs) stopRef.current = setTimeout(pause, Math.max(0, last - at) * 1000);
            if (runs) begunRef.current = true;
            if (begins && !beyond) heard();
          });
          ctrl.addListener("ready", () => {
            loadedRef.current = true;
            there();
            look();
          });
          ctrl.addListener("error", never);
          if (wantedRef.current) play(true);
        });
      })
      .catch(() => !cancelled && setFailed(true));

    return () => {
      cancelled = true;
      clearTimeout(stopRef.current);
      const c = ctrlRef.current;
      ctrlRef.current = null;
      if (c) {
        try {
          c.destroy();
        } catch {
          /* already gone */
        }
      }
      if (host) host.innerHTML = "";
    };
  }, [uri, start]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Play from there on (a second of the song), or from where it is. */
  const go = (c, to = null) => {
    clearTimeout(stopRef.current); // (it belongs to where the clip was before)
    goesRef.current = true;
    try {
      const from = now();
      if (to != null) {
        c.seek(to);
        if (Math.abs(from - to) > 0.6) jumpRef.current = { from, when: performance.now() };
        seenRef.current = { at: to, when: null };
      }
      // resume() goes on from where the song is, also if it hasn't been started yet;
      // play() would always begin with its first second.
      if (typeof c.resume === "function") c.resume();
      else c.play();
    } catch {
      /* not ready */
    }
  };
  /** Go on from here, or start `again`; so does a clip that has been heard to its end. */
  const play = (again = false) => {
    const c = ctrlRef.current;
    if (!c) {
      wantedRef.current = true;
      return;
    }
    const last = out();
    go(c, again || (last != null && now() >= last - 0.05) ? startRef.current || 0 : null);
  };
  const pause = () => {
    wantedRef.current = false;
    try {
      ctrlRef.current?.pause();
    } catch {
      /* not ready */
    }
  };
  // (Behind other windows a page is late to stop. Where people play from home, a slice ends for all of them at once.)
  useEffect(() => {
    if (playing && timed) return ticking(60, () => out() != null && now() >= out() && pause());
  }, [playing, timed]); // eslint-disable-line react-hooks/exhaustive-deps

  // Remote transport: apply play / pause / restart whenever transport.n changes
  // (host driving from another screen, or a buzz auto-pause).
  useEffect(() => {
    if (!transport?.n || timed) return;
    if (transport.action === "pause") pause();
    else if (transport.action === "play") play();
    else if (transport.action === "restart") play(true);
  }, [transport?.n]); // eslint-disable-line react-hooks/exhaustive-deps

  // Volume (0-100). Best-effort: the Spotify embed API may not expose setVolume,
  // in which case the volume follows the device — the slider is a no-op there.
  useEffect(() => {
    const c = ctrlRef.current;
    if (c && typeof c.setVolume === "function") {
      try {
        c.setVolume(Math.max(0, Math.min(1, volume / 100)));
      } catch {
        /* unsupported */
      }
    }
  }, [volume, ready]);

  if (failed)
    return (
      <ClipProblem onFailed={about.onFailed}>{t(onTransport ? "play.spotifyFailed" : "play.clipNotHere")}</ClipProblem>
    );

  return (
    <div className="relative flex h-full w-full flex-col">
      {/* The real Spotify embed shows the title/cover, which would give the answer
          away. It stays rendered — never display:none — so audio keeps playing. */}
      <div ref={hostRef} className="pointer-events-none absolute inset-0 opacity-0" aria-hidden />
      <div className="relative min-h-0 flex-1">
        <SongCover {...cover} playing={playing} clock={clock} start={start} end={end} length={dur || null} />
      </div>
      {controls && (
        <div className="relative mt-1 shrink-0 overflow-hidden rounded-xl">
          <ClipControls
            playing={playing}
            ready={ready}
            clock={clock}
            length={Math.max(0, (end && end > lo ? end : dur) - lo)}
            onToggle={() => (onTransport ? onTransport(playing ? "pause" : "play") : playing ? pause() : play())}
            onRestart={() => (onTransport ? onTransport("restart") : play(true))}
          />
        </div>
      )}
    </div>
  );
}
