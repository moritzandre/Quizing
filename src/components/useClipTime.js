/* ====================================================================
   USE CLIP TIME — what every player of a clip shares
   --------------------------------------------------------------------
   Where people play from home, the host says when a clip starts and where
   it stops, and a pilot (lib/clipTime.js) keeps the player to that. Without
   such a time the pilot has nothing to do, and the player does what the
   buttons say, right away.

   In both cases the page may want to know how the clip is doing: that it
   can be played (`onThere`), that it has begun to sound (`onHeard`), that it
   doesn't because nobody has clicked here yet (`onFailed("click")`), or that
   it never will (`onFailed("clip")`: ClipProblem says so).
   ==================================================================== */

import { useCallback, useEffect, useRef, useState } from "react";
import { createPilot, isTimed } from "../lib/clipTime.js";

/** Nobody has clicked here yet, and until somebody does, most browsers don't let a page make a sound. */
function untouched() {
  try {
    for (let page = window; ; page = page.parent) {
      if (page.navigator.userActivation?.hasBeenActive !== false) return false;
      if (page === page.parent) return true;
    }
  } catch {
    return false; // (somebody else's page is around ours, and we can't know)
  }
}

/**
 * @param {object} props What a pilot has to know about the player and can do with it (see `createPilot`), and:
 * @param {object|null} props.transport What the host's buttons did last, and maybe when that counts.
 * @param {() => number} [props.hostNow] What the host's clock says (ms since 1970).
 * @param {() => number} props.whole How long the clip is if nothing stops it, from where its part begins (s);
 *   Infinity = nobody knows yet.
 * @param {() => void} [props.onThere]
 * @param {(whole: number, place: number) => void} [props.onHeard] Once for every press; `place` = where it is (s).
 * @param {(what: "click") => void} [props.onFailed]
 * @returns {{look: () => void, there: () => void, heard: () => void}} For the player to say: that it can be told where
 *   to be (`look`), that it can play (`there`), and that it has begun to sound (`heard`). These three stay the same.
 */
export default function useClipTime({ transport, hostNow = Date.now, onThere, onHeard, onFailed, whole, ...player }) {
  const is = useRef(null);
  is.current = { ...player, transport, hostNow, onThere, onHeard, onFailed, whole };
  const [pilot] = useState(() => {
    const { needs, behind, slack, settle } = player;
    // (always the newest ones: they know where the clip's part ends by now)
    const newest = Object.fromEntries(
      ["hostNow", "long", "at", "sounds", "stand", "run"].map((what) => [what, (...a) => is.current[what](...a)]),
    );
    const onRefused = () => is.current.onFailed?.("click");
    return createPilot({ ...newest, needs, behind, slack, settle, untouched, onRefused });
  });

  const timed = isTimed(transport);
  useEffect(() => {
    if (!timed) return;
    pilot.obey(transport);
    return pilot.rest;
  }, [transport?.n, transport?.t, timed, pilot]); // eslint-disable-line react-hooks/exhaustive-deps

  const said = useRef(null); // the press whose sound has been reported
  const heard = useCallback(() => {
    if (!pilot.heard()) return;
    const { transport: now, onHeard: tell, whole: all, at } = is.current;
    if (said.current === now?.n) return;
    said.current = now?.n;
    tell?.(all(), at());
  }, [pilot]);
  const there = useCallback(() => is.current.onThere?.(), []);
  return { look: pilot.look, there, heard };
}
