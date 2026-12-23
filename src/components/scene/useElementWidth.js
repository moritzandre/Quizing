import { useEffect, useRef, useState } from "react";

/**
 * How wide an element is, for things that are laid out in pixels.
 * @returns {[React.RefObject<HTMLElement>, number]} A ref for the element, and its width
 *   (0 until it is known).
 */
export function useElementWidth() {
  const ref = useRef(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    const measure = () => setWidth(el.clientWidth);
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  return [ref, width];
}
