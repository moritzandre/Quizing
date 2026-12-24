/* ====================================================================
   THE TV'S WINDOW — a TV page on the very computer that hosts the game
   --------------------------------------------------------------------
   It may be cast from there, or lie on a second display. A page can only
   fill the screen after somebody has pressed something on it, and nobody
   can press anything on a television. But a press on the host's page can
   be passed on to a window that this page has opened, along with a
   message. ("Capability delegation". Chrome and Edge know it; elsewhere
   the message arrives without the permission, and the TV asks for a
   press of its own.)

   It has to be a window: in a tab next to the host's the TV page would be
   refused, because only the tab in front may fill the screen.

   After one of the two has been loaded again, they find each other by the
   greeting of the TV page. Framework-free.
   ==================================================================== */

const NAME = "quiznight-tv"; // (one window: opening it twice brings back the first)
const GREETING = "quiznight:tv";
const FULL = "quiznight:full";

let tv = null;

/** Host: is there a TV window of this page? */
export const hasTvWindow = () => !!tv && !tv.closed;

/** Host: open the TV page in a window of its own, or bring it to the front. */
export function openTvWindow(url) {
  tv = window.open(url, NAME, "popup,width=1280,height=720");
  tv?.focus();
  return hasTvWindow(); // (a browser can refuse new windows)
}

/**
 * Host: pass a press on to the TV's window. Call it from the click or the key itself, or shortly after.
 * @param {boolean} on Fill the screen, or stop it.
 * @returns {boolean} Whether there was a window to tell.
 */
export function helpTvWindow(on) {
  if (!hasTvWindow()) return false;
  const to = { targetOrigin: window.location.origin };
  const message = { kind: FULL, on };
  try {
    tv.postMessage(message, on ? { ...to, delegate: "fullscreen" } : to);
  } catch {
    tv.postMessage(message, to); // (there was no press to pass on; the TV may still have one)
  }
  return true;
}

/** Host: get to know a window that was opened before this page was loaded again. Returns a function that stops it. */
export function awaitTvWindow() {
  const hear = (e) => {
    if (e.origin === window.location.origin && e.data?.kind === GREETING) tv = e.source;
  };
  window.addEventListener("message", hear);
  return () => window.removeEventListener("message", hear);
}

/** TV: tell the page that has opened this window, if there is one, that it is here. */
export function greetHost() {
  try {
    window.opener?.postMessage({ kind: GREETING }, window.location.origin);
  } catch {
    /* it has gone somewhere else */
  }
}

/**
 * TV: the host's page passes a press on.
 * @param {(on: boolean) => void} act
 * @returns {() => void} Stops it.
 */
export function onHelp(act) {
  const hear = (e) => {
    if (e.source && e.source === window.opener && e.origin === window.location.origin && e.data?.kind === FULL)
      act(!!e.data.on);
  };
  window.addEventListener("message", hear);
  return () => window.removeEventListener("message", hear);
}
