/* ====================================================================
   THE BUTTON THAT BRINGS THE ANSWER, in a show
   --------------------------------------------------------------------
   The viewers see everything some seconds later than the table. So the first
   press waits for them, and says for how long; a second one doesn't, as soon
   as it can't be the other half of a double click any more. It is as high as
   it is from the start, whatever it says: the next press is meant for the
   same spot.
   ==================================================================== */

import { useEffect, useState } from "react";
import { Hourglass } from "lucide-react";
import { useI18n } from "../../../i18n/I18nProvider.jsx";
import { NO_SKIP } from "../../../lib/launch.js";
import { revealWord } from "../../../lib/stream/panel.js";
import { Button } from "../../ui.jsx";
import { useLeft } from "../panel/clocks.js";

/** From then on (ms after the first press), the host's page takes another one. (The first may have been the slower one.) */
const AGAIN = NO_SKIP + 300;

/**
 * @param {object} props Those of the Button that a living room has there, and:
 * @param {object} props.data `host.show`
 * @param {string} props.question another one has another key
 * @param {boolean} props.closing the table is done with this question
 */
export default function Reveal({ data, question, closing, className = "", onClick, children, ...props }) {
  const { t } = useI18n();
  const { secs, share } = useLeft(data, question);
  const [pressed, setPressed] = useState(null); // {question, again}: for which one that was, and if one more counts yet
  // (When the time was up, the table closes by itself. Then it still takes a press.)
  const waits = pressed?.question === question && (closing || secs > 0);
  useEffect(() => {
    if (!pressed || pressed.again) return;
    const id = setTimeout(() => setPressed({ ...pressed, again: true }), AGAIN);
    return () => clearTimeout(id);
  }, [pressed]);
  const word = revealWord({ closing: waits, secs });
  const has = t("show.panel.reveal.has", { n: secs });
  const below = { chatHas: has, press: pressed?.again ? t("show.panel.reveal.press") : null }[word];
  return (
    <Button
      {...props}
      className={`relative min-h-17 ${className}`}
      onClick={() => {
        if (waits && !pressed.again) return;
        setPressed({ question, again: false });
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
