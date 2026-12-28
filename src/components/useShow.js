/* ====================================================================
   A SHOW, for as long as it goes on
   --------------------------------------------------------------------
   The conductor (lib/stream/chats.js) reads the chats and counts what they
   say. It is there from the moment the studio opens until the show is
   ended, whichever page is up in between, and a reload brings it back with
   everything it knew. In a game without a show, nothing of it is loaded.
   ==================================================================== */

import { useEffect, useRef, useState } from "react";
import { memory } from "../lib/memory.js";
import { loadJSON, saveJSON } from "../lib/storage.js";
import { isFresh } from "../lib/stream/leftover.js";
import { ticking } from "../lib/ticker.js";

/** Who takes part and what they have won so far: only for this tab, and gone with it. */
const viewers = memory("sessionStorage", "quiznight.viewers");

/**
 * @param {boolean} needed
 * @param {(press: object) => boolean} onBuzz a chat has the answer: `buzzFor` of the host's room
 * @param {{signs: any[], onAbandoned: () => void}} host `signs` = whenever one of them is another one, the host is
 *   still at it. If nothing has happened for half a day, `onAbandoned` is called: a page that was left open doesn't
 *   read chats for ever, and nobody who was in the show is remembered for longer than they would be otherwise.
 * @returns {?ReturnType<import("../lib/stream/chats.js").createConductor>} null until it is there
 */
export function useShow(needed, onBuzz, { signs, onAbandoned }) {
  const [show, setShow] = useState(null);
  const buzz = useRef(onBuzz);
  buzz.current = onBuzz;
  const abandoned = useRef(onAbandoned);
  abandoned.current = onAbandoned;
  const lastSign = useRef(0);
  useEffect(() => void (lastSign.current = Date.now()), [show, ...signs]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (show) return ticking(60_000, () => isFresh(lastSign.current) || abandoned.current());
  }, [show]);

  useEffect(() => {
    if (!needed) return;
    let made = null;
    let over = false;
    const open = async () => {
      const [{ createConductor }, { normalizeStudio }, { deskOf }, saved] = await Promise.all([
        import("../lib/stream/chats.js"),
        import("../lib/stream/studio.js"),
        import("../lib/stream/desk.js"),
        loadJSON("studio", null),
      ]);
      if (over) return;
      const desk = deskOf();
      made = createConductor(
        { memory: viewers, settings: normalizeStudio(saved), onBuzz: (press) => buzz.current(press) },
        // As soon as the host logs in, the chats are read with that account. Without one, that is how they are read anyway.
        desk.ready ? { openChat: desk.openChat } : {},
      );
      setShow(made);
    };
    open().catch((problem) =>
      setShow(() => {
        throw problem; // (the page that needs it can't be shown, and says so)
      }),
    );
    const save = () => made?.save();
    window.addEventListener("pagehide", save);
    return () => {
      over = true;
      window.removeEventListener("pagehide", save);
      made?.close();
      setShow(null);
    };
  }, [needed]);

  // How it was set up is kept for the next evening.
  useEffect(() => {
    if (!show) return;
    let was = show.get().settings;
    return show.subscribe(() => {
      const { settings } = show.get();
      if (settings === was) return;
      saveJSON("studio", (was = settings));
      lastSign.current = Date.now();
    });
  }, [show]);

  return show;
}
