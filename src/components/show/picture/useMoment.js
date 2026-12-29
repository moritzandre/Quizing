/* ====================================================================
   BIG MOMENTS, ONCE EACH
   --------------------------------------------------------------------
   The host's side says that something has happened (`live.show.moment`), and
   says it again with everything that comes after it. Here each of them is
   played once: not when the page has only just tuned in, and not when nobody
   could see it. Somebody who has pressed "next" doesn't want to look back,
   and whoever has the buzzer only has it until the host has said yes or no.
   ==================================================================== */

import { useEffect, useRef, useState } from "react";
import { momentOf } from "../broadcast.js";

/** How long (ms) one lasts, with its exit. */
export const LENGTH = 3000;
/** How long (ms) it waits: first the answer is to be seen, then the points land, and only then this is news. */
const WAIT = { buzzer: 0, overtakes: 1300, lead: 1300, allWrong: 900, wins: 2600 };

/** Once this has changed, it is no news any more. (The end of the game may be known a moment after the winner.) */
const isAbout = (kind, { present, live, misses }) => {
  const question = `${present?.stage} ${present?.qKey}`;
  return kind === "wins" ? "" : kind === "buzzer" ? `${question} ${misses} ${!!live?.revealed}` : question;
};

/**
 * @param {object} room
 * @param {boolean} missed nobody can see the picture right now
 * @returns {?ReturnType<typeof momentOf>} the one that is on
 */
export function useMoment(room, missed) {
  const told = momentOf(room);
  const n = room.live ? (told?.n ?? 0) : null; // (null = we don't know anything yet)
  const last = useRef(null);
  const now = useRef(null);
  now.current = { ...told, about: isAbout(told?.kind, room), missed };
  const [news, setNews] = useState(null);
  useEffect(() => {
    if (n === null) return;
    const old = last.current === null || n === last.current || n === 0;
    if (n || last.current === null) last.current = n;
    if (!old && !now.current.missed) setNews(now.current);
  }, [n]);
  // (Once it is on, it ends by itself, also if the host's page is loaded again and knows nothing of it any more.)
  const [shown, setShown] = useState(null);
  useEffect(() => {
    if (!news) return;
    const wait = WAIT[news.kind];
    const timers = [setTimeout(setShown, wait, news), setTimeout(setShown, wait + LENGTH, null)];
    return () => timers.forEach(clearTimeout);
  }, [news]);
  return shown?.about === isAbout(shown?.kind, room) ? shown : null;
}
