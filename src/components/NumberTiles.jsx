/* ====================================================================
   NUMBER TILES — the number everybody guesses at (host + TV)
   --------------------------------------------------------------------
   A question mark, as long as nobody may know it (one, however long the
   number is). Then the reels spin and come to a stand, digit by digit. The
   tiles are those of the word puzzles, so every edition has its own.
   ==================================================================== */

import { useEffect, useState } from "react";
import { numberGlyphs } from "../lib/guess.js";
import { useI18n } from "../i18n/I18nProvider.jsx";
import { LetterTile } from "./kit.jsx";
import { SCENE_PLATE, prefersReducedMotion } from "./ui.jsx";
import Glide from "./Glide.jsx";

const TURN = 55; // ms from one digit of a spinning reel to the next
const FIRST = 420; // ms until the first reel stops …
const NEXT = 150; // … and from one to the next

/** For how long (ms) the reels have been spinning; null when they stand still. */
function useSpin(value, reels) {
  const [shown, setShown] = useState(value); // (what is there from the start needs no show)
  const [ms, setMs] = useState(null);
  if (!Object.is(shown, value)) {
    setShown(value);
    setMs(value == null || prefersReducedMotion() ? null : 0);
  }
  const spinning = ms != null;
  useEffect(() => {
    if (!spinning) return;
    const start = performance.now();
    const timer = setInterval(() => {
      const now = performance.now() - start;
      setMs(now < FIRST + reels * NEXT ? now : null);
    }, TURN);
    return () => clearInterval(timer);
  }, [spinning, reels]);
  return ms;
}

/**
 * @param {object} props
 * @param {number|null} props.value Null until it may be seen.
 * @param {string} [props.unit] What it counts.
 * @param {boolean} [props.compact] For the small mirror on the host's phone.
 * @param {string} [props.className]
 */
export default function NumberTiles({ value, unit = "", compact = false, className = "" }) {
  const { lang } = useI18n();
  const secret = value == null;
  const glyphs = secret ? [{ digit: "?" }] : numberGlyphs(value, lang);
  const reels = glyphs.filter((glyph) => glyph.digit).length;
  const ms = useSpin(value, reels);
  const wide = glyphs.reduce((sum, glyph) => sum + (glyph.digit ? 1 : 0.4), 0);
  const ink = "font-bold leading-none text-stone-900 dark:text-white";
  let n = -1;
  return (
    <div
      className={`w-full [container-type:inline-size] ${className}`}
      role="img"
      aria-label={`${secret ? "?" : value} ${unit}`.trim()}
    >
      <div
        className={compact ? "[--tile:2.1rem]" : "[--tile:min(4.25rem,9.5vh)] [.qn-present_&]:[--tile:min(11vh,7vw)]"}
        style={{ fontSize: `min(var(--tile), ${97 / Math.max(1, wide)}cqw)` }}
        aria-hidden
      >
        <Glide className="flex flex-wrap items-center justify-center">
          {glyphs.map(({ digit, sign }, i) => {
            if (!digit)
              return (
                <span key={`gap-${i}`} className={`qn-drop w-[0.4em] self-end pb-[0.1em] text-center ${ink}`}>
                  {sign}
                </span>
              );
            n += 1;
            const still = ms == null || ms >= FIRST + n * NEXT;
            return (
              <span key={n} className="qn-drop size-[1em] shrink-0">
                <span className={`relative block size-full ${secret ? "qn-jumble" : still ? "qn-thud" : ""}`}>
                  <LetterTile
                    letter={still ? digit : String((Math.floor(ms / TURN) * 3 + n * 7) % 10)}
                    n={n}
                    solved={!secret && still}
                  />
                </span>
              </span>
            );
          })}
          {unit && (
            <span key="unit" className="px-[0.3em]">
              <span className={`${SCENE_PLATE} block text-[0.5em] ${ink}`}>{unit}</span>
            </span>
          )}
        </Glide>
      </div>
    </div>
  );
}
