import { useSyncExternalStore } from "react";

const subscribe = (onChange) => {
  window.addEventListener("resize", onChange);
  return () => window.removeEventListener("resize", onChange);
};
const read = () => `${window.innerWidth} ${window.innerHeight}`;

/**
 * How big the window is, for things that are laid out in pixels.
 * @returns {{w: number, h: number}}
 */
export function useWindowSize() {
  const [w, h] = useSyncExternalStore(subscribe, read).split(" ").map(Number);
  return { w, h };
}
