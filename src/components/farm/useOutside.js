/* ====================================================================
   USE OUTSIDE — what it is like outside: day or night, and which season
   --------------------------------------------------------------------
   For pieces that are painted once and then kept (a plot, the long bed):
   they have to know when the theme or the season changes, whoever has
   changed it. Both are written on <html>.
   ==================================================================== */

import { useSyncExternalStore } from "react";

const now = () => {
  const { classList, dataset } = document.documentElement;
  return `${classList.contains("dark") ? "night" : "day"} ${dataset.season || "summer"}`;
};

function watch(tell) {
  const eye = new MutationObserver(tell);
  eye.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-season"] });
  return () => eye.disconnect();
}

/** @returns {{night: boolean, season: string}} `season` is "spring", "summer", "autumn" or "winter". */
export function useOutside() {
  const [time, season] = useSyncExternalStore(watch, now).split(" ");
  return { night: time === "night", season };
}
