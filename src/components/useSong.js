/* ====================================================================
   USE SONG — what a song stage needs to know about a clip
   --------------------------------------------------------------------
   `useEars` listens to the file itself, so that the stage dances to the
   real notes; the playback is not touched by that. `useDistantClip` is the
   clock of a clip that plays on another screen: it follows what the host's
   buttons do, and stops where the clip stops.
   ==================================================================== */

import { useCallback, useEffect, useRef, useState } from "react";
import { RATE, listen, pretend } from "../lib/spectrum.js";

const TOO_BIG = 2e7; // bytes: nobody downloads a whole film a second time for dancing lights
const known = new Map(); // address → promise of its ears (null when nobody may look into it)

async function open(url) {
  const answer = await fetch(url);
  if (!answer.ok || +answer.headers.get("content-length") > TOO_BIG) return null;
  const Context = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const sound = await new Context(1, 1, RATE).decodeAudioData(await answer.arrayBuffer());
  return listen(sound.getChannelData(0), sound.sampleRate);
}

function earsFor(url) {
  if (!known.has(url)) {
    known.set(
      url,
      open(url).catch(() => null),
    );
    if (known.size > 4) known.delete(known.keys().next().value);
  }
  return known.get(url);
}

/**
 * Ears for a song: `ref.current(t)` says what is to be heard at second `t` (see lib/spectrum.js).
 * Until the file is there, and for good where nobody may look into it, they make up a tune.
 * @param {string|null} url A media file that can be fetched; null for everything else.
 */
export function useEars(url) {
  const ears = useRef(pretend);
  useEffect(() => {
    let here = true;
    ears.current = pretend;
    if (url)
      earsFor(url).then((real) => {
        if (here && real) ears.current = real;
      });
    return () => {
      here = false;
    };
  }, [url]);
  return ears;
}

/**
 * @param {object} clip
 * @param {{n: number, action: string}|null} clip.transport What the host's buttons did last.
 * @param {number|null} [clip.start] The clip's first and last second; without a last one it just goes on.
 * @param {number|null} [clip.end]
 * @param {boolean} [clip.replays] The answer is out, and with it the clip plays once more by itself.
 * @returns {{playing: boolean, clock: () => number}} `clock` = how many seconds of it have been heard.
 */
export function useDistantClip({ transport, start, end, replays = false }) {
  const lo = start || 0;
  const long = end != null && end > lo ? end - lo : Infinity;
  const run = useRef({ from: 0, since: null }); // seconds heard before the moment `since`
  const limit = useRef(long);
  limit.current = long;
  const [playing, setPlaying] = useState(false);

  const clock = useCallback(() => {
    const { from, since } = run.current;
    return since == null ? from : Math.min(limit.current, from + (performance.now() - since) / 1000);
  }, []);
  const play = useCallback((from) => {
    run.current = { from, since: performance.now() };
    setPlaying(true);
  }, []);
  const hold = useCallback((from) => {
    run.current = { from, since: null };
    setPlaying(false);
  }, []);

  useEffect(() => {
    const heard = clock();
    if (!transport?.n) hold(0);
    else if (transport.action === "pause") hold(heard);
    else if (transport.action === "restart" || heard >= limit.current - 0.05) play(0);
    else if (transport.action === "play") play(heard);
  }, [transport?.n]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (replays) play(0);
  }, [replays, play]);

  // it ends by itself
  useEffect(() => {
    if (!playing || long === Infinity) return;
    const id = setTimeout(() => hold(long), Math.max(0, long - clock()) * 1000);
    return () => clearTimeout(id);
  }, [playing, long, transport?.n, clock, hold]);

  return { playing, clock };
}
