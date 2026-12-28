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
 * @param {*} content what stands in it; when this changes, it is measured again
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
      for (let size = most; ; size -= STEP) {
        it.style.fontSize = `${size}px`;
        // (its height without the words that are still flying in from below, which its scrollHeight would count)
        const fits = inside.scrollWidth <= it.clientWidth && inside.offsetHeight <= it.clientHeight;
        if (fits || size <= least) return;
      }
    };
    fit();
    document.fonts?.ready.then(fit);
    return () => {
      here = false;
    };
  }, [content, most, least]);
  return box;
}
