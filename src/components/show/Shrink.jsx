/* ====================================================================
   SHRINK — all of it can be seen, however low the window is
   --------------------------------------------------------------------
   The buzzers and toys of the editions have a size of their own, made for a
   phone that shows nothing else. On a guest's page there is a stage as
   well. What is in here gives way when there is less room than it would
   like: it is drawn smaller as a whole, and never larger.
   ==================================================================== */

import { useLayoutEffect, useRef } from "react";

/**
 * An item of a column (whose other items stay as they are).
 * @param {object} props
 * @param {number} [props.steps] So many screen pixels has an art pixel in there; whatever size it gets, they stay whole.
 *   Without it, any size will do.
 * @param {boolean} [props.stands] What is below belongs to it: it stands at the bottom of its room, not in the middle.
 * @param {string} [props.className]
 * @param {import("react").ReactNode} props.children
 */
export default function Shrink({ steps, stands = false, className = "", children }) {
  const room = useRef(null);
  const thing = useRef(null);
  useLayoutEffect(() => {
    // (How large it is drawn doesn't change how much room it asks for. So this settles at once, and it can grow again.)
    const fit = () => {
      const [there, wished] = [room.current.clientHeight, thing.current.offsetHeight];
      const most = Math.min(1, wished ? there / wished : 1);
      const scale = steps ? Math.max(1, Math.floor(most * steps + 0.02)) / steps : most; // (one pixel is no reason)
      thing.current.style.scale = scale < 1 ? scale : "";
    };
    const watch = new ResizeObserver(fit);
    watch.observe(room.current);
    watch.observe(thing.current);
    return () => watch.disconnect();
  }, [steps]);
  return (
    <div
      ref={room}
      className={`qn-shrink flex min-h-0 w-full flex-col ${stands ? "justify-end" : "justify-center"} ${className}`}
    >
      <div ref={thing} className={`flex shrink-0 justify-center ${stands ? "origin-bottom" : ""}`}>
        {children}
      </div>
    </div>
  );
}
