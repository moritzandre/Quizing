/* ====================================================================
   WHAT THERE IS TO HEAR ON A GUEST'S PAGE
   ==================================================================== */

import { useCallback, useEffect, useState } from "react";
import { isMuted, onAudible, playSound, setMuted } from "../../lib/sound.js";

const PRESSES = ["pointerdown", "pointerup", "keydown"];

/**
 * Browsers keep a page quiet until somebody has pressed something on it.
 * @returns {boolean} true = it can be heard now
 */
export function useAudible() {
  const [audible, setAudible] = useState(false);
  useEffect(() => {
    if (audible) return;
    const listen = () => onAudible(() => setAudible(true));
    let stop = listen();
    const pressed = () => {
      stop();
      stop = listen(); // (asking once more is what wakes it up)
    };
    for (const type of PRESSES) window.addEventListener(type, pressed, true);
    return () => {
      stop();
      for (const type of PRESSES) window.removeEventListener(type, pressed, true);
    };
  }, [audible]);
  return audible;
}

/** The switch for all sounds of this browser: `[off, turnOff(yes)]`. */
export function useMute() {
  const [off, setOff] = useState(isMuted);
  const turnOff = useCallback((yes) => {
    setMuted(yes);
    setOff(yes);
    if (!yes) playSound("reveal"); // (so that they hear it is back)
  }, []);
  return [off, turnOff];
}
