/* ====================================================================
   THE PANEL: somebody is knocking, and nobody can see it
   --------------------------------------------------------------------
   The panel is longer than most windows, and whoever is at the chats or the
   scores would never learn that a guest is waiting at the door. So as long
   as their card is out of sight, this hangs below the box that never is.
   One tap, and the card is there.
   ==================================================================== */

import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import { useI18n } from "../../../i18n/I18nProvider.jsx";
import Glide from "../../Glide.jsx";
import { FOCUS, prefersReducedMotion } from "../../ui.jsx";
import { placeOf } from "./useStill.js";

/** So much (px) of the bottom of a window may be covered: there is a bar with the buttons that lead on. */
const BAR = 70;
/** So much (px) of the card has to be seen: at its top, who it is, and at its bottom, what can be done. */
const EDGE = 44;
/** Between the box and the card (px), when we have got there. */
const GAP = 12;

/** Of the first one who knocks, see Knocks.jsx. */
const cardIn = (panel) => panel.querySelector("[data-knocks]");

/** How far down the window something is (px) or is going to be: it may still be arriving, and the page around it as well. */
function topOf(element) {
  let { y } = placeOf(element);
  for (let at = element.parentElement; at; at = at.parentElement) y -= at.scrollTop;
  return y;
}

/**
 * @param {object} props
 * @param {object[]} props.knocks see `knocksOf`
 * @param {React.RefObject<HTMLElement>} props.panel all of it: when it grows, the card may be somewhere else
 */
export default function Calls({ knocks, panel }) {
  const { t } = useI18n();
  const here = useRef(null); // (at the lower edge of the box)
  const [way, setWay] = useState(null); // where to look for the card; null = it can be seen
  useEffect(() => {
    const [edge, all] = [here.current, panel.current];
    const look = () => {
      const card = cardIn(all);
      const isAbove = card && topOf(card) + card.offsetHeight - EDGE < topOf(edge);
      const isBelow = card && topOf(card) + EDGE > innerHeight - BAR;
      setWay(isAbove ? "up" : isBelow ? "down" : null);
    };
    look();
    const size = new ResizeObserver(look);
    size.observe(all);
    addEventListener("scroll", look, { capture: true, passive: true });
    addEventListener("resize", look);
    return () => {
      size.disconnect();
      removeEventListener("scroll", look, { capture: true });
      removeEventListener("resize", look);
    };
  }, [knocks[0]?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const go = () => {
    const card = cardIn(panel.current);
    const box = here.current.offsetParent;
    const covered = getComputedStyle(box).position === "sticky" ? box.offsetHeight : 0;
    card.style.scrollMarginTop = `${covered + GAP}px`;
    card.scrollIntoView({ block: "start", behavior: prefersReducedMotion() ? "auto" : "smooth" });
  };
  const Arrow = way === "down" ? ArrowDown : ArrowUp;
  return (
    <div ref={here} className="pointer-events-none absolute inset-x-0 top-full pt-2 farm:pt-3.5">
      <Glide className="flex justify-center">
        {knocks.length > 0 && way && (
          <button
            key="calls"
            type="button"
            onClick={go}
            className={`qn-arrive pointer-events-auto flex min-w-0 items-center gap-1.5 rounded-full border border-amber-500 bg-amber-200 px-3.5 py-1.5 text-[13px] font-semibold text-amber-950 shadow-lg pointer-coarse:py-2.5 dark:border-amber-400/70 dark:bg-amber-800 dark:text-amber-50 ${FOCUS}`}
          >
            <Arrow size={15} className="shrink-0" />
            <span className="truncate">
              {knocks.length > 1
                ? t("show.panel.crowd", { n: knocks.length })
                : t("show.panel.knocks", { name: knocks[0].name })}
            </span>
          </button>
        )}
      </Glide>
    </div>
  );
}
