/* ====================================================================
   REVERSE PLAYER — a file played backwards
   --------------------------------------------------------------------
   Through the Web Audio API: the file is fetched, decoded and turned around
   as soon as the question is there, and its trim window runs from the end
   to the beginning. Once the answer is out, the clip plays forwards, so
   that everybody hears what it really sounded like. Where the file can't be
   fetched (CORS), `onFail` tells NativeMediaPlayer to play it as it is.
   ==================================================================== */

import { useCallback, useEffect, useRef, useState } from "react";
import { isTimed } from "../lib/clipTime.js";
import ClipControls from "./ClipControls.jsx";
import SongCover from "./SongCover.jsx";
import useClipTime from "./useClipTime.js";

const loud = (volume) => Math.max(0, Math.min(1, volume / 100));

/** The file as it is, and turned around. */
async function load(url) {
  const answer = await fetch(url);
  if (!answer.ok) throw new Error(`HTTP ${answer.status}`);
  // (a context that makes no sound may do this before anybody has tapped the page)
  const Context = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const forwards = await new Context(2, 1, 44100).decodeAudioData(await answer.arrayBuffer());
  const { numberOfChannels, length, sampleRate } = forwards;
  const backwards = new AudioBuffer({ numberOfChannels, length, sampleRate });
  for (let c = 0; c < numberOfChannels; c++)
    backwards.copyToChannel(Float32Array.from(forwards.getChannelData(c)).reverse(), c);
  return { forwards, backwards };
}

/** Takes what every player takes (see MediaPlayer). */
export default function ReversePlayer({
  url,
  start = null,
  end = null,
  transport = null,
  onTransport = null,
  controls = true,
  volume = 100,
  cover,
  onFail,
  ...about
}) {
  const { revealed } = cover;
  const sound = useRef(null); // { forwards, backwards }
  const audio = useRef(null); // { ctx, gain }, from the first time it plays
  const node = useRef(null); // what is playing right now
  const from = useRef({ heard: 0, since: 0 }); // seconds heard when it started, and the moment it did
  const wanted = useRef(false); // "play" came before the file did
  const timed = isTimed(transport); // everybody at once: people play from home
  const clip = useRef(null); // what useClipTime wants to be told
  const props = useRef(null);
  props.current = { start, end, revealed, volume, onFail };
  const [dur, setDur] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);

  /** The part to play, in seconds of the song. */
  const part = useCallback(() => {
    const all = sound.current?.forwards.duration || 0;
    const lo = Math.max(0, props.current.start || 0);
    const hi = props.current.end > lo ? Math.min(props.current.end, all) : all;
    return { all, lo, hi, long: Math.max(0, hi - lo) };
  }, []);
  const clock = useCallback(() => {
    const { heard, since } = from.current;
    return node.current ? Math.min(part().long, heard + audio.current.ctx.currentTime - since) : heard;
  }, [part]);

  const silence = useCallback(() => {
    const playingNow = node.current;
    node.current = null;
    if (!playingNow) return;
    playingNow.onended = null;
    playingNow.stop();
    playingNow.disconnect();
  }, []);
  const pause = useCallback(() => {
    from.current = { heard: clock(), since: 0 };
    wanted.current = false;
    silence();
    setPlaying(false);
  }, [clock, silence]);
  /** Switches the sound on, which takes a moment. (Some browsers want to be tapped first.) */
  const tune = useCallback(() => {
    if (!audio.current) {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const gain = ctx.createGain();
      gain.gain.value = loud(props.current.volume);
      gain.connect(ctx.destination);
      audio.current = { ctx, gain };
    }
    return audio.current.ctx.resume();
  }, []);
  /** Plays from there on: `heard` seconds of it are over. */
  const begin = useCallback(
    (heard) => {
      silence();
      tune().then(
        () => clip.current.heard(),
        () => {},
      );
      const { ctx, gain } = audio.current;
      const { all, lo, hi, long } = part();
      if (long <= 0) return;
      const forwards = props.current.revealed;
      const next = ctx.createBufferSource();
      next.buffer = forwards ? sound.current.forwards : sound.current.backwards;
      next.connect(gain);
      next.onended = () => {
        node.current = null;
        from.current = { heard: long, since: 0 };
        setPlaying(false);
      };
      next.start(0, (forwards ? lo : all - hi) + heard, long - heard);
      node.current = next;
      from.current = { heard, since: ctx.currentTime };
      setPlaying(true);
    },
    [part, silence, tune],
  );
  const play = useCallback(
    (again = false) => {
      if (node.current && !again) return; // it does already
      const heard = again || clock() >= part().long - 0.02 ? 0 : clock();
      if (sound.current) return begin(heard);
      silence();
      wanted.current = true;
    },
    [begin, clock, part, silence],
  );

  useEffect(() => {
    let here = true;
    load(url).then(
      (both) => {
        if (!here) return;
        sound.current = both;
        setDur(both.forwards.duration);
        if (wanted.current) play(true);
        clip.current.there();
        clip.current.look();
      },
      () => here && props.current.onFail(),
    );
    return () => {
      here = false;
      silence();
      sound.current = null;
      from.current = { heard: 0, since: 0 };
      audio.current?.ctx.close();
      audio.current = null;
    };
  }, [url, play, silence]);

  // The answer is out: now forwards. (Not on arrival: whoever comes back to it has heard it.)
  const before = useRef(revealed);
  useEffect(() => {
    if (before.current === revealed) return;
    before.current = revealed;
    pause();
    from.current = { heard: 0, since: 0 };
    if (revealed && !timed) play(true); // (otherwise the host says when)
  }, [revealed, pause, play]); // eslint-disable-line react-hooks/exhaustive-deps

  clip.current = useClipTime({
    ...about,
    transport,
    long: () => (sound.current ? part().long : Infinity),
    whole: () => part().all - (start || 0),
    at: clock,
    sounds: () => !!node.current && audio.current.ctx.state === "running", // (a call halts all of it, and leaves it there)
    untouched: () => true, // (nothing is left to load, so if it stays silent, a click is missing: in some browsers every time)
    stand(place) {
      pause();
      from.current = { heard: place, since: 0 };
      tune().catch(() => {});
    },
    run(place) {
      if (!sound.current) return false;
      begin(place);
      return place;
    },
  });

  // remote transport (host / TV stage / buzz auto-pause)
  useEffect(() => {
    if (!transport?.n || timed) return;
    if (transport.action === "pause") pause();
    else if (transport.action === "play") play();
    else if (transport.action === "restart") play(true);
  }, [transport?.n]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (audio.current) audio.current.gain.gain.value = muted ? 0 : loud(volume);
  }, [volume, muted, playing]);

  return (
    <div className="flex h-full w-full flex-col">
      <div className="min-h-0 flex-1">
        <SongCover
          {...cover}
          url={url}
          playing={playing}
          clock={clock}
          start={start}
          end={end ?? (dur || null)}
          backwards={!revealed}
        />
      </div>
      {controls && (
        <div className="mt-1 shrink-0 overflow-hidden rounded-xl">
          <ClipControls
            playing={playing}
            clock={clock}
            length={(end || dur) - (start || 0)}
            onToggle={() => (onTransport ? onTransport(playing ? "pause" : "play") : playing ? pause() : play())}
            onRestart={() => (onTransport ? onTransport("restart") : play(true))}
            muted={muted}
            onMute={() => setMuted((m) => !m)}
          />
        </div>
      )}
    </div>
  );
}
