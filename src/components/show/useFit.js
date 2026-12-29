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

import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from "react";

/** How a scene is told that its size has changed while it was on: it is drawn once more then, so that a Glide in it sees what
    has moved. */
export const Resized = createContext(() => {});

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
  // (to a fraction of a pixel, or a line that just fits in one of them doesn't in the other)
  const { width, height } = getComputedStyle(root);
  Object.assign(copy.style, { width, height });
  return copy;
}

const sticksOut = (box, room) =>
  box.bottom > room.bottom + 1 || box.top < room.top - 1 || box.right > room.right + 1 || box.left < room.left - 1;

/** Is there anything that sticks out or would have to be scrolled, a word that is longer than its line, a text with more lines
    than this size is meant for? */
function overflows(copy, lines = {}) {
  // (Under a CSS zoom, older browsers and Safari say in other pixels where something is, but in the same ones for all of it.)
  const room = (copy.querySelector("[data-room]") ?? copy).getBoundingClientRect();
  for (const el of copy.querySelectorAll("*")) {
    const box = el.getBoundingClientRect();
    if (!box.width || !box.height || el.closest("svg, .leaflet-container, [data-loose]")) continue;
    if (sticksOut(box, room)) return true;
    // (its boxes, not its scrollHeight: letters that stand close to each other reach further than their lines)
    if (el.dataset.tight !== undefined) {
      const [left, top] = [box.left + el.clientLeft, box.top + el.clientTop];
      const inside = { left, top, right: left + el.clientWidth, bottom: top + el.clientHeight };
      for (const child of el.children) if (sticksOut(child.getBoundingClientRect(), inside)) return true;
    }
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
 *   means at most n lines of text in whatever has `data-lines="name"`. One with a `reply` differs from the one before it only
 *   in the size of the answer (`data-lines="reply"`), and as long as there is none, nobody needs to try it. `later` = the same
 *   for something else that comes with the answer (`data-lines="<later>"`).
 * @param {(root: HTMLElement, size: object) => void} dress Puts a size on the copy, the way the component itself wears it.
 * @param {string} again When this changes, there is something else in it. Within one question it only ever gets
 *   smaller: a text that grows while somebody is reading it would be odd.
 * @returns {{ref: import("react").RefObject<HTMLElement>, size: object, settled: boolean}} `ref` belongs on the element that
 *   is as large as the room there is. `data-tight` on something in it = nothing may reach its border either,
 *   `data-loose` = whatever is in there looks after itself, `data-room` = this has a zoom, and is as large as the room, too.
 *   `settled` = it has been seen, so from now on a new size is a change.
 */
export function useFit(sizes, dress, again) {
  const ref = useRef(null);
  const [at, setAt] = useState(0);
  const [settled, setSettled] = useState(false);
  const now = useRef(0);
  const seen = useRef(false);
  const tell = useContext(Resized);
  useEffect(() => {
    // (React runs this as soon as the first size is found: that is before anybody has seen anything)
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        seen.current = true;
        setSettled(true);
      });
    });
    return () => cancelAnimationFrame(frame);
  }, []);
  useLayoutEffect(() => {
    const root = ref.current;
    const look = (from) => {
      if (!root.offsetHeight) return;
      const copy = copyOf(root);
      // (not where the real one is: that may be flying in as a whole)
      (root.closest("[data-page]") ?? document.body).append(copy);
      const missing = ["reply", "note"].filter((name) => !copy.querySelector(`[data-lines="${name}"]`));
      let n = from;
      for (; n < sizes.length - 1; n++) {
        const { reply, later } = sizes[n];
        if (missing.includes(reply ? "reply" : later) || missing.includes(later)) continue;
        dress(copy, sizes[n]);
        if (!overflows(copy, sizes[n].lines)) break;
      }
      copy.remove();
      if (seen.current && n !== now.current) tell();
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
  }, [again, sizes, dress, tell]);
  return { ref, size: sizes[at], settled };
}
