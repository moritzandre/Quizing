/* ====================================================================
   WHAT A REMOTE IS ABOUT RIGHT NOW
   --------------------------------------------------------------------
   Reads from what the room says which buttons make sense at this moment.
   The parts of the remote (Mirror, Judge, Buttons, Scores) all draw from
   the same answer, so the host's phone and the page of somebody who helps
   along with a show have the same remote in two different layouts.
   ==================================================================== */

import { useMemo, useState } from "react";
import { beforeStart, clipLadderActive, isBuzzRace, isClip, momentOf, openCards } from "../../lib/model.js";
import { useClickGuard } from "../useClickGuard.js";

/** Is there another step that makes it easier: the next hint or clue, a longer clip, a defuse, a morph that goes on? */
function hasLadder(type, q, { hintsShown, step, morphProgress }) {
  if (type === "hints" || type === "connect") return openCards(type, q, Infinity).length > hintsShown;
  if (type === "fusion" || (type === "clip" && clipLadderActive(q))) return step < (q?.steps || 0);
  return type === "morph" && morphProgress < 1; // (it runs by itself; there it stops and goes on)
}

/**
 * @param {object} room What usePresenterRoom returns.
 * @returns {object} The room itself, and what follows from it: `stage`, `type`, `qKey`, `now` (what is said about the
 *   present question, or null), `revealed`, `value`, `standings`, `players` (the same, the best on top), …; `guard` = for
 *   the `onClickCapture` around everything that can be pressed.
 */
export function useRemote(room) {
  const { present, live, buzzer } = room;
  const naming = useState(""); // anythingle: the name that is being typed (kept when the line drops for a moment)
  const stage = live?.stage || present?.stage || "idle";
  const waiting = beforeStart(stage); // the first round is still to come
  const type = present?.roundType;
  // What `live` says about a question only counts when it is about the present one (same guard the TV
  // uses) — otherwise a just-changed question briefly shows how the previous one came out.
  const qKey = present?.qKey || "";
  const now = !live?.qKey || live.qKey === qKey ? live : null;
  const revealed = !!now?.revealed;
  // Pub-quiz round phases: collect (lock answers, no reveals) vs the review pass.
  const review = !!now?.review;
  const collecting = present?.roundReveal === "end" && !review;
  const value = now?.value || 0;
  const step = now?.step || 0;
  const morphProgress = now?.morphProgress || 0;
  const hintsShown = review ? Infinity : now?.hintsShown || 1; // (the review shows them all)
  const asking = stage === "question" && !!present?.q && !!type;

  // The best on top. Sorted anew with every question, and not under the very finger that
  // is handing out the points.
  const standings = live?.standings || [];
  const order = useMemo(
    () => [...standings].sort((a, b) => b.score - a.score).map((s) => s.id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [stage, qKey, standings.length],
  );

  /* What the buttons are about. Whenever that changes, others take their place. */
  const guard = useClickGuard(
    [live && momentOf(live), hintsShown, now?.step, now?.whoknows?.phase || "auction", buzzer?.id]
      .concat(now?.toplist?.active?.name, now?.anythingle?.active?.name)
      .join(),
  );

  return {
    ...room,
    stage,
    waiting,
    type,
    qKey,
    now,
    revealed,
    review,
    collecting,
    value,
    step,
    morphProgress,
    asking,
    racing: asking && !revealed && isBuzzRace({ type, reveal: present.roundReveal }),
    // Points are handed out once the answer is known, as on the main screen. (Never in a
    // whoknows round: it isn't revealed, and does its own scoring.)
    awarding: asking && revealed && value > 0,
    ladder: hasLadder(type, present?.q, { hintsShown, step, morphProgress }),
    // Something to play: the clip itself, or one among the open hints and clues.
    hasClip: type === "video" || type === "clip" || openCards(type, present?.q, hintsShown).some(isClip),
    standings,
    players: [...standings].sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id)),
    naming,
    guard,
  };
}
