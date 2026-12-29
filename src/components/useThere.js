/* ====================================================================
   USE THERE — does this page have what the question shows?
   --------------------------------------------------------------------
   Where people play from home, a question opens for all of them as soon as
   everybody has it. So a page says when everything that is to be seen or
   heard right now is there, or has failed: a broken picture keeps nobody
   waiting. Texts are there as soon as they are drawn. A new hint is
   something new, and then it says so again.
   ==================================================================== */

import { useEffect, useRef } from "react";

/**
 * @param {?object} on Who wants to know; null = nobody, and nothing is done.
 * @param {(qKey: string, open: number) => void} on.there … with as many hints or clues as are `open` by then
 * @param {() => void} on.heard A clip has begun to sound here (or would, if it wasn't silent on this page).
 * @param {(what: "clip"|"picture"|"click") => void} [on.failed] Something can't be played or shown. "click" = the browser
 *   lets nothing sound here before somebody has clicked or pressed a key.
 * @param {string} qKey The question.
 * @param {Array<string|number>} parts What of it takes a while to load.
 * @param {number} open How many hints or clues are open.
 * @returns {(part: string|number) => ?object} What the picture or clip that is this part has to be given.
 */
export default function useThere(on, qKey, parts, open) {
  const got = useRef(null); // the parts that are there or have failed, and the question they belong to
  if (got.current?.qKey !== qKey) got.current = { qKey, parts: new Set() };
  const said = useRef(null); // … and what has been said about it
  const say = useRef(null);
  say.current = () => {
    const now = `${qKey} ${open}`;
    if (!on || !qKey || said.current === now || !parts.every((part) => got.current.parts.has(part))) return;
    said.current = now;
    on.there(qKey, open);
  };
  useEffect(() => say.current());

  if (!on) return () => null;
  const mine = got.current;
  return (part) => {
    const settled = () => {
      mine.parts.add(part);
      say.current();
    };
    return {
      onThere: settled,
      onHeard: () => on.heard(),
      onFailed(what) {
        on.failed?.(what);
        if (what !== "click") settled();
      },
    };
  };
}
