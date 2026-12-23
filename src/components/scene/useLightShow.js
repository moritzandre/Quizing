/* ====================================================================
   LIGHT SHOW — which pattern the lamps along the top are playing
   --------------------------------------------------------------------
   The string lights and the runway lights react to the game's cues
   (lib/cues.js) in the same way. The patterns themselves are CSS, keyed off
   `data-mode` (scene.css); this only says which one is on.
   ==================================================================== */

import { useEffect, useState } from "react";
import { onCue } from "../../lib/cues.js";

/** Which show a cue sets off, and for how long (ms). */
const SHOWS = {
  buzz: ["buzz", 1300],
  first: ["party", 2500],
  reveal: ["good", 1700],
  correct: ["good", 1700],
  coin: ["good", 1700],
  levelup: ["party", 2200],
  wrong: ["bad", 2500],
  timeup: ["bad", 2500],
  unwrap: ["party", 1600],
  warp: ["party", 1600],
  fanfare: ["party", 4500],
  win: ["party", 9000],
};

/** What the patterns need to know about lamp `i` of `n` (custom properties for its style). */
export const lampVars = (i, n) => ({
  "--d4": `${(i % 4) * -0.8}s`,
  "--d3": `${(i % 3) * -0.2}s`,
  "--d2": `${(i % 2) * -0.09}s`,
  "--p": Math.abs((i + 0.5) / n - 0.5) * 2,
  "--r": ((i * 37) % 100) / 100,
});

/** Follow the game: "idle" | "good" | "bad" | "buzz" | "party". */
export function useLightShow() {
  const [mode, setMode] = useState("idle");
  useEffect(() => {
    let timer = null;
    const off = onCue((kind) => {
      const show = SHOWS[kind];
      if (!show) return;
      clearTimeout(timer);
      setMode("idle"); // restart the animation even if the same show is on
      requestAnimationFrame(() => setMode(show[0]));
      timer = setTimeout(() => setMode("idle"), show[1]);
    });
    return () => {
      off();
      clearTimeout(timer);
    };
  }, []);
  return mode;
}
