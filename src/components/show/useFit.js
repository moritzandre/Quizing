/* ====================================================================
   AS LARGE AS IT FITS
   --------------------------------------------------------------------
   Nobody can scroll in a picture, and authors write questions of three
   words as well as of three hundred letters. So there is a list of sizes,
   the largest one first, and the first one that has room for everything is
   taken.

   It is tried out on a copy that nobody gets to see: in the real one, things
   are still flying in, and from where they are nobody could tell where they
   are going to be.
   ==================================================================== */

import { useLayoutEffect, useRef, useState } from "react";

/** What would load or play as soon as it is on the page a second time. */
const LIVELY = "iframe, video, audio";

function copyOf(root) {
  const copy = root.cloneNode(true);
  const originals = root.querySelectorAll(LIVELY);
  copy.querySelectorAll(LIVELY).forEach((el, i) => {
    const { videoWidth, videoHeight, offsetWidth } = originals[i];
    if (!offsetWidth) return el.remove();
    // An empty canvas has proportions of its own as well, so it takes up the same room, whatever size it is given.
    const dummy = document.createElement("canvas");
    dummy.className = el.className;
    dummy.style.cssText = el.style.cssText;
    if (videoWidth) Object.assign(dummy, { width: videoWidth, height: videoHeight });
    el.replaceWith(dummy);
  });
  for (const ghost of copy.querySelectorAll(".qn-ghost")) ghost.remove();
  copy.classList.add("qn-double");
  copy.setAttribute("aria-hidden", "true");
  copy.inert = true;
  copy.style.width = `${root.offsetWidth}px`;
  copy.style.height = `${root.offsetHeight}px`;
  return copy;
}

const sticksOut = (box, room) =>
  box.bottom > room.bottom + 1 || box.top < room.top - 1 || box.right > room.right + 1 || box.left < room.left - 1;

/** Is there anything that sticks out or would have to be scrolled, a word that is longer than its line, a text with more lines
    than this size is meant for? */
function overflows(copy, lines = {}) {
  const room = copy.getBoundingClientRect();
  for (const el of copy.querySelectorAll("*")) {
    const box = el.getBoundingClientRect();
    if (!box.width || !box.height || el.closest("svg, .leaflet-container, [data-loose]")) continue;
    if (sticksOut(box, room)) return true;
    // (its boxes, not its scrollHeight: letters that stand close to each other reach further than their lines)
    if (el.dataset.tight !== undefined)
      for (const child of el.children) if (sticksOut(child.getBoundingClientRect(), box)) return true;
    const wide = el.scrollWidth > el.clientWidth + 1;
    const tall = el.scrollHeight > el.clientHeight + 1;
    if (wide && el.dataset.lines !== undefined) return true;
    if (tall && /auto|scroll/.test(getComputedStyle(el).overflowY)) return true;
    const most = lines[el.dataset.lines];
    if (most && el.offsetHeight > (most + 0.5) * parseFloat(getComputedStyle(el).lineHeight)) return true;
  }
  return false;
}

/**
 * @param {object[]} sizes From the largest to the smallest; always the same list. A size may have `lines`: {name: n}, which
 *   means at most n lines of text in whatever has `data-lines="name"`.
 * @param {(root: HTMLElement, size: object) => void} dress Puts a size on the copy, the way the component itself wears it.
 * @param {string} again When this changes, there is something else in it. Within one question it only ever gets
 *   smaller: a text that grows while somebody is reading it would be odd.
 * @returns {{ref: import("react").RefObject<HTMLElement>, size: object}} `ref` belongs on the element that is as large as
 *   the room there is. `data-tight` on something in it = nothing may stick out of this one either, `data-loose` = whatever
 *   is in there looks after itself.
 */
export function useFit(sizes, dress, again) {
  const ref = useRef(null);
  const [at, setAt] = useState(0);
  const now = useRef(0);
  useLayoutEffect(() => {
    const root = ref.current;
    const look = (from) => {
      if (!root.offsetHeight) return;
      const copy = copyOf(root);
      // (not where the real one is: that may be flying in as a whole)
      (root.closest("[data-page]") ?? document.body).append(copy);
      let n = from;
      for (; n < sizes.length - 1; n++) {
        dress(copy, sizes[n]);
        if (!overflows(copy, sizes[n].lines)) break;
      }
      copy.remove();
      now.current = n;
      setAt(n);
    };
    look(now.current);
    // (letters get wider or narrower once their own font is there)
    let gone = false;
    if (document.fonts.status !== "loaded") document.fonts.ready.then(() => gone || look(0));
    let size = `${root.offsetWidth} ${root.offsetHeight}`;
    const resized = new ResizeObserver(() => {
      const other = `${root.offsetWidth} ${root.offsetHeight}`;
      if (other !== size) look(0);
      size = other;
    });
    resized.observe(root);
    return () => {
      gone = true;
      resized.disconnect();
    };
  }, [again, sizes, dress]);
  return { ref, size: sizes[at] };
}
