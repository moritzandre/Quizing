/* ====================================================================
   LIVE CUES — what just happened in the game, as seen from the TV
   --------------------------------------------------------------------
   The host's screen announces moments through playSound() (lib/cues.js).
   The TV makes no game sounds and only receives snapshots, so this hook
   compares each snapshot with the one before and announces the same cues.
   The TV also has to be told where the journey is when it tunes in, and
   who travels along.
   ==================================================================== */

import { useEffect, useRef } from "react";
import { emitCue } from "../lib/cues.js";
import { DEPARTURE, crewOf } from "../lib/launch.js";
import { beforeStart } from "../lib/model.js";
import { hushSound, playSound } from "../lib/sound.js";

/**
 * @param {object} room What usePresenterRoom returns: the validated `present` and `live` payloads,
 *   whether everybody is on the way to the first round (`launching`), who holds the buzzer
 *   (`lockedBy`, a deviceId) and how many `misses` there were so far.
 * @param {{loud?: boolean, gate?: boolean}} [opts] `loud` = this screen makes the sound of that flight (the host's
 *   leaves it to us). `gate` = in an intro, <RoundGate/> takes the scenery to the round; without one, we do.
 */
export function useLiveCues({ present, live, launching, lockedBy, misses }, { loud = false, gate = true } = {}) {
  const before = useRef(null);
  const waiting = !!present && beforeStart(present.stage);

  const crew = present && live ? crewOf(live.standings) : null;
  const crewSig = JSON.stringify(crew);
  useEffect(() => {
    if (crew) emitCue("crew", crew);
  }, [crewSig]); // eslint-disable-line react-hooks/exhaustive-deps

  // Off to the first round. If the host breaks that off (its page was loaded again), everybody is back at the start.
  const flew = useRef(false);
  useEffect(() => {
    const brokenOff = flew.current && !launching && live?.stage === "start";
    flew.current = launching;
    if (brokenOff) emitCue("here", { n: DEPARTURE });
    if (!launching) return;
    if (!loud) return emitCue("launch");
    playSound("launch");
    return hushSound;
  }, [launching]); // eslint-disable-line react-hooks/exhaustive-deps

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
    // (An intro flies there itself, but it can be cut short; and to the first one, everybody has just flown.
    // Whoever has taken off already isn't called back: a show starts the game and the flight with one press.)
    if (now.at !== was?.at && !(waiting && launching) && (now.stage !== "intro" || (was && beforeStart(was.stage))))
      emitCue("here", { n: waiting ? DEPARTURE : now.ri, over: now.stage === "end" });
    else if (!gate && now.stage === "intro" && now.at !== was?.at) emitCue(was ? "warp" : "here", { n: now.ri });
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
    for (const c of changes) if (c.delta) emitCue(c.delta > 0 ? "points" : "lost", c);
  }, [present, live, waiting, launching, lockedBy, misses, gate]);
}
