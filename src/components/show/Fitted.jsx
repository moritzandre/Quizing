/* ====================================================================
   FITTED — a question on a guest's page, however low that is
   --------------------------------------------------------------------
   The TV's layout has a whole screen for it. Here there are buttons below,
   and maybe ten who score: what is too much for that gets smaller as a whole.
   When that happens in the middle of a question, because its answer needs
   room as well, it does so step by step, and nothing jumps.
   ==================================================================== */

import { useMemo } from "react";
import { useFit } from "./useFit.js";

const ZOOMS = [1, 0.92, 0.84, 0.76, 0.68, 0.6, 0.54];
/** Any smaller on the screen, nobody could read who got how much. Then it is left out instead, and everything else stays large.
    (The scores say it as well, and a guest's own pad says what is theirs.) */
const READABLE = 0.65;

const dress = (root, { zoom, bare }) => {
  root.firstElementChild.style.setProperty("--fitted", zoom);
  root.toggleAttribute("data-bare", !!bare);
};

/**
 * @param {object} props
 * @param {string} props.again see useFit
 * @param {number} props.scale see StageFrame.jsx
 * @param {import("react").ReactNode} props.children What has the class `qn-extra` is left out where there is no room for it.
 */
export default function Fitted({ again, scale, children }) {
  const sizes = useMemo(() => {
    const whole = ZOOMS.filter((zoom) => zoom * scale >= READABLE);
    return [...whole.map((zoom) => ({ zoom })), ...ZOOMS.map((zoom) => ({ zoom, bare: true }))];
  }, [scale]);
  const { ref, size, settled } = useFit(sizes, dress, again);
  const steps = "transition-[--fitted] duration-650 ease-glide motion-reduce:transition-none";
  return (
    <div ref={ref} data-bare={size.bare ? "" : undefined} className="qn-fitted flex h-full min-h-0 flex-col">
      <div
        data-room
        className={`min-h-0 flex-1 [zoom:var(--fitted)] ${settled ? steps : ""}`}
        style={{ "--fitted": size.zoom }}
      >
        {children}
      </div>
    </div>
  );
}
