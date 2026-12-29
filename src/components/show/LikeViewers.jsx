/* ====================================================================
   THE SAME AS VIEWERS SEE, at a guest's desk
   --------------------------------------------------------------------
   Between the questions, the TV (Stage.jsx) counts on a whole screen. On the
   part of a page that a guest's stage is, its podium cuts names short, and
   the way through the quiz ends below the scores. The scenes for viewers have
   room anywhere. So they are laid out on a stage as wide as that of a stream,
   and then all of it gets as much smaller as this one is.
   ==================================================================== */

import { useLayoutEffect, useRef, useState } from "react";
import { useWindowSize } from "../useWindowSize.js";
import "./big/big.css";

/** So wide (px) is the stage that viewers see. A wider one here only means that more has room on it. */
const WIDE = 1176;
/** What is around it: the edge of the page (StagePage.jsx), and the title above it (Stage.jsx). */
const ASIDE = 32;
const ABOVE = 24 + 56;

/**
 * @param {object} props
 * @param {number} props.scale see StageFrame.jsx
 * @param {(space: {w: number, h: number}, fine: number, smaller: number) => import("react").ReactNode} props.children
 *   `space` = the stage; `fine` = so many pixels of the screen are in one of its own; `smaller` = so many times smaller
 *   all of it gets
 */
export default function LikeViewers({ scale, children }) {
  const { w, h } = useWindowSize();
  const times = Math.max(1, WIDE / (w - ASIDE));
  const box = useRef(null);
  const [space, setSpace] = useState({ w: (w - ASIDE) * times, h: (h - ABOVE) * times });
  // (the scores below it take up one line, or two)
  useLayoutEffect(() => {
    const el = box.current;
    const look = () => el.offsetHeight && setSpace({ w: el.offsetWidth, h: el.offsetHeight });
    look();
    const resized = new ResizeObserver(look);
    resized.observe(el);
    return () => resized.disconnect();
  }, []);
  const fine = (scale * (window.devicePixelRatio || 1)) / times;
  return (
    <div ref={box} data-page className="qn-picture relative flex min-h-0 flex-1 flex-col" style={{ zoom: 1 / times }}>
      {children(space, fine, times)}
    </div>
  );
}
