/* ====================================================================
   BEFORE THE START: does the buzzer work, and does anybody hear it?
   --------------------------------------------------------------------
   One press answers both. It is also the press without which a browser
   keeps a page quiet, so that later on every clip can be heard.
   ==================================================================== */

import { useEffect, useState } from "react";
import { playSound } from "../../lib/sound.js";
import { checkOf } from "./seatSteps.js";

/** So long (ms) after the buzzer comes the sound of whoever was first. */
const AND_THEN = 350;

/**
 * @param {object} kept what this browser remembers (useSeatMemory.js) …
 * @param {(news: object) => void} keep … and how it remembers more
 * @param {?string} id ours in this show: the check counts for it
 * @returns `at` = "press" (the buzzer waits), "hear" (did you hear that?), "deaf" (no), "done"; `tried` = the buzzer
 *   works, `heard` = the sound does, too (null = nobody has said so yet). `press()` = there is something to hear now
 */
export function useSeatCheck(kept, keep, id) {
  const made = checkOf(kept, id);
  const [at, setAt] = useState(made ? "done" : "press");

  const [presses, setPresses] = useState(0);
  useEffect(() => {
    if (!presses) return;
    const next = setTimeout(() => playSound("first"), AND_THEN);
    return () => clearTimeout(next);
  }, [presses]);

  const done = (sound) => {
    keep({ check: { id, at: Date.now(), sound } });
    setAt("done");
    if (sound) playSound("correct");
  };
  return {
    at,
    tried: at !== "press",
    heard: made ? made.sound : null,
    press() {
      setAt("hear");
      setPresses(presses + 1);
    },
    yes: () => done(true),
    no: () => setAt("deaf"),
    without: () => done(false),
  };
}
