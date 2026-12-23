/* ====================================================================
   LIVE CUES — what just happened in the game, as seen from the TV
   --------------------------------------------------------------------
   The host's screen announces moments through playSound() (lib/cues.js).
   The TV makes no game sounds and only receives snapshots, so this hook
   compares each snapshot with the one before and announces the same cues.
   The TV also has to be told where the journey is when it tunes in.
   ==================================================================== */

import { useEffect, useRef } from "react";
import { emitCue } from "../lib/cues.js";

/**
 * @param {object} room What usePresenterRoom returns: the validated `present` and `live` payloads,
 *   who holds the buzzer (`lockedBy`, a deviceId) and how many `misses` there were so far.
 */
export function useLiveCues({ present, live, lockedBy, misses }) {
  const before = useRef(null);
  useEffect(() => {
    if (!present || !live) return;
    const now = {
      at: `${present.stage}:${present.qKey}`,
      ri: present.ri ?? 0,
      stage: present.stage,
      revealed: !!live.revealed,
      recap: !!live.showRecap,
      buzz: lockedBy,
      misses,
      bust: live.whoknows?.result === "bust",
      // whose turn it is in a top list, and how many entries are found
      turn: live.toplist?.turn ?? 0,
      hits: live.toplist?.found.length ?? 0,
      scores: Object.fromEntries((live.standings || []).map((s) => [s.id, s.score])),
    };
    const was = before.current;
    before.current = now;
    // (an intro flies there itself, but it can be cut short)
    if (now.stage !== "intro" && now.at !== was?.at) emitCue("here", { n: now.ri });
    if (!was) return; // tuning in is not an event

    if (now.recap && !was.recap) emitCue("fanfare");
    if (now.stage === "end" && was.stage !== "end") emitCue("win");
    if (now.stage !== "question") return;
    if (now.at !== was.at) return emitCue("advance");
    if (now.buzz && now.buzz !== was.buzz) emitCue("buzz");
    const changes = Object.entries(now.scores).map(([id, score]) => ({ id, delta: score - (was.scores[id] ?? score) }));
    // (after a bust the others gain, and still it is one)
    if (now.bust ? !was.bust : now.misses > was.misses || (now.turn > was.turn && now.hits === was.hits))
      emitCue("wrong");
    else if (changes.some((c) => c.delta > 0)) emitCue("correct");
    else if (changes.some((c) => c.delta < 0)) emitCue("wrong");
    else if (now.revealed && !was.revealed) emitCue("reveal");
    for (const c of changes) if (c.delta > 0) emitCue("points", c);
  }, [present, live, lockedBy, misses]);
}
