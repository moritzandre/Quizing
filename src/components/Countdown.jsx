/* ====================================================================
   COUNTDOWN — 3, 2, 1, and then a clear view of the flight (every screen)
   --------------------------------------------------------------------
   Stands in the upper half: below it is what takes off (see lib/launch.js).
   ==================================================================== */

import { useEffect, useState } from "react";
import { COUNT } from "../lib/launch.js";
import { useI18n } from "../i18n/I18nProvider.jsx";
import { useEdition } from "./EditionProvider.jsx";

/** The size of the last word; in space it has a tall rocket next to it, on the farm it is a longer one. */
const GO =
  "text-[clamp(1.6rem,min(7.5vw,13vh),7rem)] space:landscape:text-[clamp(1.6rem,min(4.5vw,13vh),7rem)] farm:text-[clamp(1.6rem,min(7.5vw,13vh),6.2rem)]";

export default function Countdown() {
  const { t } = useI18n();
  const { edition } = useEdition();
  const [left, setLeft] = useState(COUNT); // (0 = off we go, less = nothing more to say)
  useEffect(() => {
    if (left < 0) return;
    const id = setTimeout(() => setLeft(left - 1), 1000);
    return () => clearTimeout(id);
  }, [left]);
  return (
    <div className="pointer-events-none flex h-[52vh] items-center justify-center" aria-live="assertive">
      {left >= 0 && (
        <p
          key={left}
          className={`qn-count text-center font-pixel leading-none text-white [text-shadow:0_0.07em_0_var(--qn-count-edge),0_0_0.5em_rgb(0_0_0/0.45)] ${
            left ? "text-[clamp(6rem,34vmin,22rem)]" : GO
          }`}
        >
          {left || t(`start.now.${edition}`)}
        </p>
      )}
    </div>
  );
}
