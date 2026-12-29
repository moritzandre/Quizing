/* ====================================================================
   USE SONG — what a song stage needs to know about a clip
   --------------------------------------------------------------------
   `useEars` listens to the file itself, so that the stage dances to the
   real notes; the playback is not touched by that. `useDistantClip` is the
   clock of a clip that plays on another screen: it follows what the host's
   buttons do, and stops where the clip stops.
   ==================================================================== */

import { useCallback, useEffect, useRef, useState } from "react";
import { isTimed } from "../lib/clipTime.js";
import { RATE, listen, pretend } from "../lib/spectrum.js";
import useClipTime from "./useClipTime.js";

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

/** How long a file is (s). Infinity = that isn't known (yet). @param {boolean} asked It is looked up only then. */
function useLength(url, asked) {
  const [got, setGot] = useState(null);
  useEffect(() => {
    if (!url || !asked) return;
    const file = new Audio();
    file.preload = "metadata";
    file.onloadedmetadata = () => setGot({ url, long: file.duration });
    file.src = url;
    return () => {
      file.onloadedmetadata = null;
    };
  }, [url, asked]);
  return got && got.url === url ? got.long : Infinity;
}

/**
 * @param {object} clip
 * @param {{n: number, action: string}|null} clip.transport What the host's buttons did last.
 * @param {number|null} [clip.start] The clip's first and last second; without a last one it just goes on.
 * @param {number|null} [clip.end]
 * @param {string|null} [clip.url] The file, for the page that operates the clip: while people play from home, it has to know
 *   where that ends (lib/stream/clips.js).
 * @param {boolean} [clip.replays] The answer is out, and with it the clip plays once more by itself.
 * @param {object} clip.about `hostNow`, `onThere` and `onHeard`, see useClipTime.
 * @returns {{playing: boolean, clock: () => number}} `clock` = how many seconds of it have been heard.
 */
export function useDistantClip({ transport, start, end, url = null, replays = false, ...about }) {
  const timed = isTimed(transport);
  const lo = start || 0;
  const all = useLength(url, timed) - lo;
  const long = Math.min(end != null && end > lo ? end - lo : Infinity, all);
  const run = useRef({ from: 0, since: null }); // seconds heard before the moment `since`
  const limit = useRef(long);
  limit.current = long;
  const [since, setSince] = useState(null); // the same moment: when it is another one, it also ends at another one

  const clock = useCallback(() => {
    const { from, since } = run.current;
    return since == null ? from : Math.min(limit.current, from + (performance.now() - since) / 1000);
  }, []);
  const hold = useCallback((from) => {
    run.current = { from, since: null };
    setSince(null);
  }, []);
  const { there, heard, moved } = useClipTime({
    ...about,
    transport,
    long: () => long,
    whole: () => all,
    at: clock,
    sounds: () => run.current.since != null,
    stand: hold,
    run: (place) => play(place),
  });
  const play = useCallback(
    (from) => {
      run.current = { from, since: performance.now() };
      setSince(run.current.since);
      heard();
    },
    [heard],
  );
  useEffect(() => there(), [there]); // (there is nothing to load)
  useEffect(() => {
    if (all < Infinity) moved(clock()); // (it plays already when that comes out)
  }, [all, moved, clock]);

  useEffect(() => {
    if (timed) return;
    const heard = clock();
    if (!transport?.n) hold(0);
    else if (transport.action === "pause") hold(heard);
    else if (transport.action === "restart" || heard >= limit.current - 0.05) play(0);
    else if (transport.action === "play") play(heard);
  }, [transport?.n]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (replays && !timed) play(0); // (otherwise the host says when)
  }, [replays, play]); // eslint-disable-line react-hooks/exhaustive-deps

  // it ends by itself
  useEffect(() => {
    if (since == null || long === Infinity) return;
    const id = setTimeout(() => hold(long), Math.max(0, long - clock()) * 1000);
    return () => clearTimeout(id);
  }, [since, long, clock, hold]);

  return { playing: since != null, clock };
}
