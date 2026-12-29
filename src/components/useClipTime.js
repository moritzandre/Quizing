/* ====================================================================
   USE CLIP TIME — what every player of a clip shares
   --------------------------------------------------------------------
   Where people play from home, the host says when a clip starts and where
   it stops, and a pilot (lib/clipTime.js) keeps the player to that. Without
   such a time the pilot has nothing to do, and the player does what the
   buttons say, right away.

   In both cases the page may want to know how the clip is doing: that it
   can be played (`onThere`), that it has begun to sound (`onHeard`), that it
   doesn't until somebody clicks here (`onFailed("click")`: the browser wants
   that first, or something else has stopped it), or that it never will
   (`onFailed("clip")`, which is mostly said by ClipProblem).
   ==================================================================== */

import { useCallback, useEffect, useRef, useState } from "react";
import { createPilot, isTimed } from "../lib/clipTime.js";

/** This page and those around it: the stage of a seat lies in a frame, and whoever clicks does so beside it. */
function pages() {
  const all = [window];
  try {
    for (let page = window.parent; page?.navigator && page !== all.at(-1); page = page.parent) all.push(page);
  } catch {
    // (the next one is somebody else's, and tells us nothing)
  }
  return all;
}

/** Nobody has clicked here yet, and until somebody does, most browsers don't let a page make a sound. */
const unclicked = () => pages().every(({ navigator }) => navigator?.userActivation?.hasBeenActive === false);

/** What lets a page make a sound, if it happens on it. */
const CLICKS = ["pointerup", "click", "keydown"];

/**
 * @param {object} props What a pilot has to know about the player and can do with it (see `createPilot`), and:
 * @param {object|null} props.transport What the host's buttons did last, and maybe when that counts.
 * @param {() => number} [props.hostNow] What the host's clock says (ms since 1970).
 * @param {() => number} props.whole How long the clip is if nothing stops it, from where its part begins (s);
 *   Infinity = nobody knows yet.
 * @param {() => void} [props.onThere]
 * @param {(whole: number, place: number) => void} [props.onHeard] Once for every start, and once more when it sounds after a
 *   click was missing; `place` = where it is (s).
 * @param {(what: "click"|"clip") => void} [props.onFailed]
 * @returns {{look: () => void, there: () => void, heard: () => void, refused: () => void, moved: (place: number) => void,
 *   failed: () => void}} For the player to say: that it can be told where to be (`look`), that it can play (`there`), that it
 *   has begun to sound (`heard`), that the browser doesn't let it (`refused`), that somebody has moved it to another place
 *   with its own bar (`moved`), and that it will never play this (`failed`). All of them stay the same.
 */
export default function useClipTime({ transport, hostNow = Date.now, onThere, onHeard, onFailed, whole, ...player }) {
  const is = useRef(null);
  is.current = { ...player, transport, hostNow, onThere, onHeard, onFailed, whole };
  const said = useRef(null); // the start whose sound has been reported
  const [pilot] = useState(() => {
    const { needs, behind, slack, settle, untouched = unclicked } = player;
    // (always the newest ones: they know where the clip's part ends by now)
    const newest = Object.fromEntries(
      ["hostNow", "long", "at", "sounds", "stand", "run"].map((what) => [what, (...a) => is.current[what](...a)]),
    );
    const onRefused = () => {
      said.current = null; // (when it sounds after that, somebody waits to hear it)
      is.current.onFailed?.("click");
    };
    return createPilot({ ...newest, needs, behind, slack, settle, untouched, onRefused });
  });

  const timed = isTimed(transport);
  useEffect(() => {
    if (!timed) return;
    pilot.obey(transport);
    return pilot.rest;
  }, [transport?.n, transport?.t, timed, pilot]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!timed) return;
    const all = pages().flatMap((page) => CLICKS.map((what) => [page, what]));
    for (const [page, what] of all) page.addEventListener(what, pilot.touched, true);
    return () => all.forEach(([page, what]) => page.removeEventListener(what, pilot.touched, true));
  }, [timed, pilot]);

  const heard = useCallback(() => {
    if (!pilot.heard()) return;
    const { transport: now, onHeard: tell, whole: all, at } = is.current;
    // (`n` alone isn't enough: when the host's page is loaded again, it counts from 1 once more)
    const start = `${now?.n} ${now?.t}`;
    if (said.current === start) return;
    said.current = start;
    tell?.(all(), at());
  }, [pilot]);
  const there = useCallback(() => is.current.onThere?.(), []);
  const moved = useCallback((place) => is.current.onHeard?.(is.current.whole(), place), []);
  const failed = useCallback(() => is.current.onFailed?.("clip"), []);
  return { look: pilot.look, there, heard, refused: pilot.refused, moved, failed };
}
