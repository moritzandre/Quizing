/* ====================================================================
   THE PICTURE IN A WINDOW OF ITS OWN: a look at what the viewers see
   --------------------------------------------------------------------
   Its link never stands in an address, not even for a moment: the browser
   would write it into its history. So the window is opened empty, gets the
   link into its own memory, where the page would have put it anyway
   (address.js), and only then loads the page.

   A window that a page opens starts with a copy of what that page's tab
   remembers. In the studio these are the viewers' names, among other
   things, and they are none of the picture's business. Framework-free.
   ==================================================================== */

import { guestPage, linkTo } from "../address.js";

const NAME = "quiznight-picture"; // (one window: opening it twice brings back the first)
/** The longer side of the window. It has to fit beside OBS on a laptop. */
const LONG = 960;

/**
 * Open it, or bring it to the front. Call it right from a click, or the browser refuses.
 * @param {string} key the picture's link, as the room knows it (`links.picture`)
 * @param {{width: number, height: number}} size of the picture
 * @param {Window} [win] the studio's
 * @returns {boolean} false = the browser hasn't let us
 */
export function openPicture(key, { width, height }, win = window) {
  const scale = LONG / Math.max(width, height);
  const size = `width=${Math.round(width * scale)},height=${Math.round(height * scale)}`;
  const picture = win.open("", NAME, `popup,${size}`);
  if (!picture) return false;
  const page = linkTo("#/live", win.location);
  picture.sessionStorage.clear();
  guestPage({
    location: { hash: `#/live/${key}` },
    sessionStorage: picture.sessionStorage,
    history: { replaceState() {} },
  });
  if (picture.location.href === page) picture.location.reload();
  else picture.location.replace(page);
  picture.focus();
  return true;
}
