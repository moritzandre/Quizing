/* ====================================================================
   THE BUTTON THAT BRINGS THE ANSWER, in a show
   --------------------------------------------------------------------
   The viewers see everything some seconds later than the table. So the first
   press waits for them, and says for how long; a second one doesn't. It is
   as high as it is from the start, whatever it says: the next press is meant
   for the same spot.
   ==================================================================== */

import { useState } from "react";
import { Hourglass } from "lucide-react";
import { useI18n } from "../../../i18n/I18nProvider.jsx";
import { revealWord } from "../../../lib/stream/panel.js";
import { Button } from "../../ui.jsx";
import { useLeft } from "../panel/clocks.js";

/**
 * @param {object} props Those of the Button that a living room has there, and:
 * @param {object} props.data `host.show`
 * @param {string} props.question another one has another key
 * @param {boolean} props.closing the table is done with this question
 */
export default function Reveal({ data, question, closing, className = "", onClick, children, ...props }) {
  const { t } = useI18n();
  const { secs, share } = useLeft(data, question);
  const [pressed, setPressed] = useState(null); // the question for which that was
  // (When the time was up, the table closes by itself. Then it still takes a press.)
  const waits = pressed === question && (closing || secs > 0);
  const word = revealWord({ closing: waits, secs });
  const has = t("show.panel.reveal.has", { n: secs });
  const below = { chatHas: has, press: t("show.panel.reveal.press") }[word];
  return (
    <Button
      {...props}
      className={`relative min-h-17 ${className}`}
      onClick={() => {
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
          className={`grid text-xs font-medium transition-[grid-template-rows,opacity] duration-300 ease-glide ${below ? "grid-rows-[1fr]" : "grid-rows-[0fr] opacity-0"}`}
        >
          <span className="min-h-0 overflow-hidden">
            <span className="block pt-0.5 tabular-nums opacity-85">{below ?? has}</span>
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
