/* ====================================================================
   AS LARGE AS IT GETS
   --------------------------------------------------------------------
   A text for people on a phone is as large as its place allows, and it never
   sticks out: "Chat: type A, B or C" is written larger than a long sentence.
   ==================================================================== */

import { useLayoutEffect, useRef } from "react";

const STEP = 2;

/**
 * Puts the largest type size (px) on an element at which its only child fits into it.
 * @param {*} content what stands in it; when this changes, it is measured again, and also when the box gets another size
 * @param {{most: number, least: number}} sizes
 * @returns {import("react").RefObject} for the element. It is a flex box with a size of its own
 */
export function useFit(content, { most, least }) {
  const box = useRef(null);
  useLayoutEffect(() => {
    const it = box.current;
    if (!it) return;
    let here = true;
    const fit = () => {
      if (!here) return;
      const inside = it.firstElementChild;
      inside.style.minWidth = "min-content"; // (a word that is too long makes it wider than its place)
      for (let size = most; ; size -= STEP) {
        it.style.fontSize = `${size}px`;
        // (as it is laid out: words that are still flying in, turned and a little too large, count for its scrollWidth)
        const fits = inside.offsetWidth <= it.clientWidth && inside.offsetHeight <= it.clientHeight;
        if (fits || size <= least) break;
      }
      inside.style.minWidth = ""; // (a name that is too long even then ends with "…")
    };
    fit();
    document.fonts?.ready.then(fit);
    const resized = new ResizeObserver(fit);
    resized.observe(it);
    return () => {
      here = false;
      resized.disconnect();
    };
  }, [content, most, least]);
  return box;
}
