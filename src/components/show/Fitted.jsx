/* ====================================================================
   FITTED — a question on a guest's page, however low that is
   --------------------------------------------------------------------
   The TV's layout has a whole screen for it. Here there are buttons below,
   and maybe ten who score: what is too much for that gets smaller as a whole.
   When that happens in the middle of a question, because its answer needs
   room as well, it does so step by step, and nothing jumps.
   ==================================================================== */

import { useFit } from "./useFit.js";

const ZOOMS = [1, 0.92, 0.84, 0.76, 0.68, 0.6, 0.54];
const dress = (root, zoom) => root.firstElementChild.style.setProperty("--fitted", zoom);

/**
 * @param {object} props
 * @param {string} props.again see useFit
 * @param {import("react").ReactNode} props.children
 */
export default function Fitted({ again, children }) {
  const { ref, size, settled } = useFit(ZOOMS, dress, again);
  const steps = "transition-[--fitted] duration-650 ease-glide motion-reduce:transition-none";
  return (
    <div ref={ref} className="qn-fitted flex h-full min-h-0 flex-col">
      <div className={`min-h-0 flex-1 [zoom:var(--fitted)] ${settled ? steps : ""}`} style={{ "--fitted": size }}>
        {children}
      </div>
    </div>
  );
}
