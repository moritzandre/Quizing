/* ====================================================================
   A QUESTION OPENS FOR EVERYBODY AT ONCE, on the pages that watch or play
   --------------------------------------------------------------------
   With people at home a question arrives covered: all of it is laid out
   already, but nobody sees it (COVERED in ui.jsx). A guest's page says when
   it has everything, and as soon as all of them have, the host says when it
   opens (lib/stream/buzzer.js). From then on it counts how long a guest takes
   to press, because only their own page knows when they got to see something.

   For the seat of a guest (with useSeat.js) and for the picture of the stream
   (usePresenterRoom in ../useRoom.js): its viewers mustn't know the question
   earlier than those who play. Without anybody at home there is no opening,
   and a question is simply there.
   ==================================================================== */

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { HOST_RUN_TYPES } from "../../lib/model.js";
import { NOTICE, readyFor, toGoBy } from "../../lib/stream/buzzer.js";
import { usePress } from "./usePress.js";

/**
 * @param {object} room what useSeat or usePresenterRoom returns
 * @returns {{covered: boolean, open: boolean, buzzer: {dark: boolean, early: boolean, press: () => boolean}, there: (qKey:
 *   string, open?: number) => void, heard: () => void}} `covered` = nobody sees the question yet: it is to be there, but
 *   invisible.
 *   `open` = there is something to answer here (for the prop `open` of a pad). `buzzer` = ours, which is there while the
 *   question is still covered: `dark` = it takes nothing right now, `early` = because we were too early, `press` = what it
 *   does (true: it counts). The other two are for the stage to say: `there` = everything that this question shows is here,
 *   with as many hints or clues as are `open`, or will never be (the others wait for it), `heard` = a clip has begun to
 *   sound (only then there is something to go by)
 */
export function useOpening({ state, present, live, qKey, opened, opens, hostNow, show, tell, buzz }) {
  const onStage = present?.stage === "question";
  const key = onStage ? present.qKey : null;
  const now = !live?.qKey || live.qKey === present?.qKey ? live : null; // (it may still be about the last question)
  const asks = onStage && !HOST_RUN_TYPES.includes(present.roundType);
  // (What the host says about answering is there a moment before the question itself.)
  const isIt = asks && qKey === key;
  const opening = isIt && opened ? readyFor(key, opened) : null;

  /* ---- we have it ---- */
  const [has, setHas] = useState(null); // the question that is complete on our stage, and what is open of it: { key, open }
  if (has && has.key !== key) setHas(null); // (that was another one)
  const there = useCallback((what, open = 0) => setHas({ key: what, open }), []);
  // (a clip among the hints begins when everybody has that hint: so we say it again for every new one)
  const ready = opening && has?.key === key ? readyFor(key, opened, has.open) : null;
  useEffect(() => {
    if (ready) tell?.({ ready });
  }, [ready, tell]);

  /* ---- it opens ---- */
  // (whoever comes in the middle of a question has it from the first moment, or their pad would wait for an instant)
  const [openFor, setOpenFor] = useState(() => (opens != null && opens <= hostNow() ? opening : null));
  useEffect(() => {
    if (!opening || opens == null) return;
    // (never later than that, whatever we believe about the host's clock)
    const id = setTimeout(() => setOpenFor(opening), Math.min(NOTICE, Math.max(0, opens - hostNow())));
    return () => clearTimeout(id);
  }, [opening, opens, hostNow]);
  const isOpen = isIt && (!opened || openFor === opening);
  // When a buzzer opens once more, everybody has seen the question already. It is never covered again.
  const seen = useRef(null);
  const atHome = !!tell || !!show?.cast.some((one) => !one.host && !one.chat);
  const mayBeSeen = !!now?.revealed || !!now?.review || seen.current === key;
  const covered = asks && !mayBeSeen && (isIt ? !isOpen : atHome);
  useEffect(() => {
    seen.current = onStage && !covered ? key : null;
  });

  /* ---- since when we have had the newest thing there is to go by (null: a clip that we don't hear yet) ---- */
  const since = useRef(null);
  const step = toGoBy(now);
  useLayoutEffect(() => {
    if (isOpen) since.current = performance.now();
  }, [isOpen, opening, step]);
  const { n: started = 0, action = "" } = now?.transport ?? {};
  useLayoutEffect(() => {
    if (action === "play" || action === "restart") since.current = null;
  }, [started, action]);
  const heard = useCallback(() => {
    since.current = performance.now();
  }, []);

  const buzzer = usePress(!isOpen, () => {
    const hears = since.current != null;
    // (whoever presses before a clip has begun here didn't go by it)
    buzz?.({ opened, step: hears ? step : step - 1, ms: hears ? Math.round(performance.now() - since.current) : 0 });
  });
  const phase = state?.phase ?? "idle"; // (idle: nothing is asked, or a round that the host runs alone)
  const asked = isIt && phase !== "idle" && !now?.revealed && !now?.closing;
  return { covered, open: asked && (phase === "buzz" || !covered), buzzer, there, heard };
}
