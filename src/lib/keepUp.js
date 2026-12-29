/* ====================================================================
   KEEPING UP — a page nobody looks after, when a newer version is online
   --------------------------------------------------------------------
   A page gets its larger parts when it needs them: an edition, the games
   of a recap. As soon as a newer version of the app is online, those of the
   one before are gone, and whoever still has that one gets no more of them.
   That is easier than it sounds: a browser takes a page out of its cache for
   ten minutes, and OBS keeps one open for as long as it runs.

   Somebody in front of such a page sees that something is missing and loads
   it again. A picture that goes on to viewers has nobody who does, and would
   be without its scenery until the end of the show. Framework-free.
   ==================================================================== */

/** A page stays for so long (ms) at least: while a version goes online, there may be the old and the new one by turns. */
const PAUSE = 10_000;

/** What everything begins with. The name is another one in every version. */
const BEGINNING = /<script type="module"[^>]* src="([^"]+)"/;

/**
 * Loads this page again when it can't get a part of itself because there is a newer version. (For any other reason it stays
 * as it is: without a connection, OBS would show nothing at all from then on.)
 * @param {Window} [win]
 */
export function keepUp(win = window) {
  const mine = win.document.querySelector("script[type=module][src]")?.getAttribute("src");
  win.addEventListener("vite:preloadError", async () => {
    const { pathname, search } = win.location;
    const online = await win.fetch(pathname + search, { cache: "no-cache" }).then(
      (answer) => (answer.ok ? answer.text() : ""),
      () => "",
    );
    const theirs = BEGINNING.exec(online)?.[1];
    if (!theirs || theirs === mine) return;
    win.setTimeout(() => win.location.reload(), Math.max(0, PAUSE - win.performance.now()));
  });
}
