/* ====================================================================
   FULL SCREEN — filling the whole screen, and whether that worked
   --------------------------------------------------------------------
   Browsers only allow it right after somebody has pressed something on
   the page. So asking for it may always be refused, and whoever asks has
   to look at the answer. Older browsers on televisions only know the
   functions by their former names. Framework-free.
   ==================================================================== */

const whole = () => document.documentElement;

/** Is this page all there is to see? (F11 counts, and so does an app that was installed.) */
export const isFull = () =>
  !!(document.fullscreenElement || document.webkitFullscreenElement) ||
  !!window.matchMedia?.("(display-mode: fullscreen)").matches;

/** Can it be at all? (An iPhone only does it for videos.) */
export const canFull = () => !!(whole().requestFullscreen || whole().webkitRequestFullscreen);

/**
 * Fill the screen, or don't any more.
 * @param {boolean} on
 * @returns {Promise<boolean>} Whether it is as wished now. Never fails.
 */
export async function goFull(on) {
  try {
    if (on && !isFull()) {
      if (whole().requestFullscreen) await whole().requestFullscreen({ navigationUI: "hide" });
      else await whole().webkitRequestFullscreen?.();
    }
    if (!on && document.fullscreenElement) await document.exitFullscreen();
    if (!on && document.webkitFullscreenElement) await document.webkitExitFullscreen?.();
  } catch {
    /* refused */
  }
  return isFull() === on;
}

/**
 * Hear about every change, whoever has made it (Esc, F11, the browser).
 * @param {(full: boolean) => void} act
 * @returns {() => void} Stops it.
 */
export function onFull(act) {
  const changed = () => act(isFull());
  const mode = window.matchMedia?.("(display-mode: fullscreen)");
  const events = ["fullscreenchange", "webkitfullscreenchange"];
  for (const kind of events) document.addEventListener(kind, changed);
  mode?.addEventListener?.("change", changed);
  return () => {
    for (const kind of events) document.removeEventListener(kind, changed);
    mode?.removeEventListener?.("change", changed);
  };
}
