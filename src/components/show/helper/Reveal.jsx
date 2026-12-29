/* ====================================================================
   THE BUTTON THAT BRINGS THE ANSWER, in a show
   --------------------------------------------------------------------
   The viewers see everything some seconds later than the table. So the first
   press waits for them, and says for how long; a second one doesn't. The
   host has this button as well, and so have all helpers: whoever has pressed
   it, it says the same to all of them, or somebody's first press would be the
   second one. It is as high as it is from the start, whatever it says: the
   next press is meant for the same spot.
   ==================================================================== */

import { useEffect, useState } from "react";
import { Hourglass } from "lucide-react";
import { useI18n } from "../../../i18n/I18nProvider.jsx";
import { NO_SKIP } from "../../../lib/launch.js";
import { revealWord } from "../../../lib/stream/panel.js";
import { Button } from "../../ui.jsx";
import { useLeft } from "../panel/clocks.js";

/**
 * From then on (ms after we know of the first press), another one counts: until then it may be the other half of a
 * double click, or was meant to be the first. (The host's page may have heard of it a little later than we have.)
 */
const AGAIN = NO_SKIP + 300;

/**
 * @param {object} props Those of the Button that a living room has there, and:
 * @param {object} props.data `host.show`
 * @param {string} props.question another one has another key
 * @param {boolean} props.wanted somebody has pressed it already, on whichever page
 */
export default function Reveal({ data, question, wanted, className = "", onClick, children, ...props }) {
  const { t } = useI18n();
  const { secs, share } = useLeft(data, question);
  const [pressed, setPressed] = useState(null); // for this question it was us (it takes a moment until that is `wanted`)
  const [again, setAgain] = useState(false);
  const waits = wanted || (pressed === question && secs > 0);
  useEffect(() => {
    if (!waits) return;
    const id = setTimeout(() => setAgain(true), AGAIN);
    return () => {
      clearTimeout(id);
      setAgain(false);
    };
  }, [waits, question]);
  const word = revealWord({ closing: waits, secs });
  const has = t("show.panel.reveal.has", { n: secs });
  const below = { chatHas: has, press: again ? t("show.panel.reveal.press") : null }[word];
  return (
    <Button
      {...props}
      className={`relative min-h-17 short:min-h-14 short:py-2 ${className}`}
      onClick={() => {
        if (waits && !again) return;
        setPressed(question);
        onClick();
      }}
    >
      {waits && <Hourglass size={18} className="motion-safe:animate-pulse" />}
      <span className="min-w-0 leading-tight">
        <span className="flex items-center justify-center gap-2">
          {{ press: has, counting: t("show.panel.reveal.counting") }[word] ?? children}
        </span>
        <span
          aria-hidden={!below}
          className={`grid text-xs font-semibold transition-[grid-template-rows,opacity] duration-300 ease-glide ${below ? "grid-rows-[1fr]" : "grid-rows-[0fr] opacity-0"}`}
        >
          <span className="min-h-0 overflow-hidden">
            <span className="block pt-0.5 tabular-nums">{below ?? has}</span>
          </span>
        </span>
      </span>
      {/* their clock, once more */}
      <span
        aria-hidden
        className={`absolute inset-x-3 bottom-1.5 h-1 overflow-hidden rounded-full bg-white/25 transition-opacity duration-300 ${secs > 0 ? "" : "opacity-0"}`}
      >
        <span
          className="block size-full origin-left rounded-full bg-white/80 transition-transform duration-1000 ease-linear"
          style={{ transform: `scaleX(${share})` }}
        />
      </span>
    </Button>
  );
}
