/* ====================================================================
   LIVE CUES — what just happened in the game, as seen from the TV
   --------------------------------------------------------------------
   The host's screen announces moments through playSound() (lib/cues.js).
   The TV makes no game sounds and only receives snapshots, so this hook
   compares each snapshot with the one before and announces the same cues.
   ==================================================================== */

import { useEffect, useRef } from "react";
import { emitCue } from "../lib/cues.js";

/**
 * @param {object|null} present Validated present payload.
 * @param {object|null} live Validated live payload.
 * @param {string|null} lockedBy Who holds the buzzer (a deviceId), if anyone.
 */
export function useLiveCues(present, live, lockedBy) {
  const before = useRef(null);
  useEffect(() => {
    if (!present || !live) return;
    const now = {
      at: `${present.stage}:${present.ri ?? 0}-${present.qi ?? 0}`,
      stage: present.stage,
      revealed: !!live.revealed,
      recap: !!live.showRecap,
      buzz: lockedBy,
      scores: Object.fromEntries((live.standings || []).map((s) => [s.id, s.score])),
    };
    const was = before.current;
    before.current = now;
    if (!was) return; // tuning in is not an event

    if (now.recap && !was.recap) emitCue("fanfare");
    if (now.stage === "end" && was.stage !== "end") emitCue("win");
    if (now.stage !== "question") return;
    if (now.at !== was.at) return emitCue("advance");
    if (now.buzz && now.buzz !== was.buzz) emitCue("buzz");
    const changes = Object.entries(now.scores).map(([id, score]) => score - (was.scores[id] ?? score));
    if (changes.some((d) => d > 0)) emitCue("correct");
    else if (changes.some((d) => d < 0)) emitCue("wrong");
    else if (now.revealed && !was.revealed) emitCue("reveal");
  }, [present, live, lockedBy]);
}
