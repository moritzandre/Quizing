/* ====================================================================
   GHOST — so that things can leave
   --------------------------------------------------------------------
   Framework-free. React takes things away at once, so nothing could ever
   move out of the picture. A ghost stays behind in the same place with the
   same look, but nothing in it plays, loads or takes a tap. It makes its
   exit (a class of motion.css) and is gone.
   Used by Swap.jsx, Glide.jsx and Modal.jsx.
   ==================================================================== */

/** What would start all over again when it is put somewhere else. */
const PLAYERS = "iframe, video, audio";

/** A copy without the pictures in its canvases would have holes. */
function copyCanvases(from, to) {
  const originals = from.querySelectorAll("canvas");
  to.querySelectorAll("canvas").forEach((canvas, i) => {
    try {
      canvas.getContext("2d").drawImage(originals[i], 0, 0);
    } catch {
      /* it has no size yet: nothing to see */
    }
  });
}

/** A lifeless copy, for something whose insides are about to be cleared away as well. */
export function copyOf(el) {
  const copy = el.cloneNode(true);
  copyCanvases(el, copy);
  return copy;
}

/**
 * Where something is on the screen, in its real size: one that is still popping up looks smaller
 * than it is, and its text would no longer fit.
 */
export function whereabouts(el) {
  const box = el.getBoundingClientRect();
  const { width, height } = getComputedStyle(el);
  const w = parseFloat(width) || box.width;
  const h = parseFloat(height) || box.height;
  return new DOMRect(box.x + (box.width - w) / 2, box.y + (box.height - h) / 2, w, h);
}

/**
 * Let something make its exit.
 * @param {HTMLElement} body Its copy, or the element itself once React has let go of it.
 * @param {object} was What it was like before.
 * @param {DOMRect} was.box Where it was on the screen (`whereabouts`).
 * @param {number} [was.scroll] How far it was scrolled.
 * @param {string} exit The class of its exit.
 * @param {HTMLElement} home The element it is put in. It has to be positioned; without
 *   `pinned`, the ghost stays with it.
 * @param {boolean} [pinned] Stays where it is on the screen.
 * @returns {HTMLElement} The ghost.
 */
export function sendOff(body, { box, scroll = 0 }, exit, home, pinned = false) {
  for (const player of body.querySelectorAll(PLAYERS)) {
    const dark = document.createElement("div");
    dark.className = player.className;
    dark.style.cssText = `${player.style.cssText};background:#000`;
    player.replaceWith(dark);
  }
  // the effects look for these, and must find the real ones
  for (const e of [body, ...body.querySelectorAll("[data-entity]")]) e.removeAttribute("data-entity");

  const origin = pinned ? null : home.getBoundingClientRect();
  const ghost = document.createElement("div");
  ghost.className = `qn-ghost ${exit}`;
  ghost.inert = true;
  ghost.setAttribute("aria-hidden", "true");
  Object.assign(ghost.style, {
    position: pinned ? "fixed" : "absolute",
    left: `${pinned ? box.left : box.left - origin.left - home.clientLeft + home.scrollLeft}px`,
    top: `${pinned ? box.top : box.top - origin.top - home.clientTop + home.scrollTop}px`,
    width: `${box.width}px`,
    height: `${box.height}px`,
    zIndex: pinned ? "50" : "",
  });
  ghost.append(body);
  home.append(ghost);
  body.scrollTop = scroll;
  ghost.addEventListener("animationend", (e) => e.target === ghost && ghost.remove());
  setTimeout(() => ghost.remove(), 1000); // in case the tab is asleep
  return ghost;
}
