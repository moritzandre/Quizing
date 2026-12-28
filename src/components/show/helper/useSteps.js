/* ====================================================================
   A HELPER'S WAY IN, step by step
   ==================================================================== */

import { useEffect, useRef, useState } from "react";
import { useKept } from "../panel/useKept.js";
import { pageOf, stepAfter } from "./steps.js";

/** Mostly the host's page answers within a moment. So long (ms) we wait before we ask for a name, … */
const SOON = 1500;
/** … and so long before we say why nothing happens. */
const LONG = 4000;

/** Whether `what` has been the same for so long (ms). */
function useLong(what, ms) {
  const [old, setOld] = useState(null);
  useEffect(() => {
    const id = setTimeout(() => setOld(what), ms);
    return () => clearTimeout(id);
  }, [what, ms]);
  return old === what;
}

/**
 * @param {?object} room what usePresenterRoom returns; null = the link has lost its last part
 * @param {string} called what somebody is called who hasn't said their name yet
 * @returns {{page: string, name: string, since: number, busy: boolean, long: boolean, knock: (name: string) => void,
 *   leave: () => void}} `page` = see `pageOf`, `since` = when it came to that (ms since 1970), `busy` = they have just
 *   asked, and the host will answer at any moment: until then, everything stays as it is; `long` = nothing has happened
 *   for a while
 */
export function useSteps(room, called) {
  const [kept, keep] = useKept("helper", { name: called, id: null, was: null, at: 0 });
  const id = room?.me.id ?? null;
  const standing = room?.me.standing ?? null;
  const was = id !== null && kept.id === id ? kept.was : null; // (in another show, we are new)
  const goTo = (step, name = kept.name) => keep({ name, id, was: step, at: Date.now() });
  const knock = (name) => {
    goTo("asked", name);
    room.knock({ name });
  };

  const step = stepAfter(standing, was);
  const at = pageOf(room, was);
  useEffect(() => {
    if (step !== was) goTo(step);
  }, [step, was]); // eslint-disable-line react-hooks/exhaustive-deps
  const again = at === "connecting" && was === "asked"; // (the page was loaded anew while they waited)
  useEffect(() => {
    if (again) knock(kept.name);
  }, [again]); // eslint-disable-line react-hooks/exhaustive-deps

  const soon = useLong(at, SOON);
  const long = useLong(at, LONG);
  const busy = at === "waiting" && !room.me.word && !long;
  const before = useRef("connecting");
  const page = busy ? before.current : at === "connecting" && soon ? "form" : at;
  useEffect(() => {
    before.current = page;
  }, [page]);

  return {
    page,
    name: kept.name,
    since: kept.at,
    busy,
    long,
    knock,
    leave() {
      goTo("left");
      room.leave();
    },
  };
}
