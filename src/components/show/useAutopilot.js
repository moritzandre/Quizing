/* ====================================================================
   THE ANSWER COMES BY ITSELF
   --------------------------------------------------------------------
   A host who plays along has no hand free for the button, and doesn't know
   when the others are done. So once everybody at the table has answered, or
   the time is up, the answer comes out by itself, as soon as the chats are
   done as well.

   It only ever reveals. The next question is the host's to put: that is when
   people talk. And it keeps its hands off whatever it hasn't seen from the
   start, and off everything that somebody is busy with.
   ==================================================================== */

import { useEffect, useRef } from "react";
import { ticking } from "../../lib/ticker.js";

/** So long (ms) the last one can still change their mind. */
const GRACE = 1500;
/** So long (ms) somebody who has lost the page is waited for: they may only be loading it again. */
const COME_BACK = 10_000;

/**
 * Is the table done with a question?
 * @param {{people: number, answered: number, timeUp: boolean, chatsDone: boolean}} table `people` = without the chats.
 *   With nobody there but chats, it is done when they are
 */
export const tableDone = ({ people, answered, timeUp, chatsDone }) =>
  timeUp || (people > 0 ? answered >= people : chatsDone);

/**
 * @param {object} table
 * @param {boolean} table.on the answer is to come by itself, and there is a question for that
 * @param {string} table.key which one
 * @param {boolean} table.busy the clock stands still, somebody has the buzzer, a dialog is open, the picture is covered …
 * @param {boolean} table.done see `tableDone`
 * @param {boolean} table.timeUp then there is nothing left to change one's mind about
 * @param {string} table.said what has been answered so far: with every change it waits a moment longer
 * @param {number} [table.grace] so long (ms)
 * @param {string} [table.missing] who hasn't answered and has lost the page, so that they aren't counted
 * @param {() => void} table.reveal
 */
export function useAutopilot({ on, key, busy, done, timeUp, said, grace = GRACE, missing = "", reveal }) {
  const act = useRef(reveal);
  act.current = reveal;
  const seen = useRef(null); // the question that was open, with nobody done yet and its clock running
  useEffect(() => {
    if (on && !busy && !done) seen.current = key;
  }, [on, busy, done, key]);
  // (Whoever stays away is waited for once, and not again at every question.)
  const lostAt = useRef(0);
  useEffect(() => {
    if (missing) lostAt.current = performance.now();
  }, [missing]);
  useEffect(() => {
    if (!on || busy || !done || seen.current !== key) return;
    const comeBack = missing ? COME_BACK - (performance.now() - lostAt.current) : 0;
    let left = timeUp ? 0 : Math.max(grace, comeBack);
    return ticking(100, (passed) => {
      if (left == null) return;
      left -= passed;
      if (left > 0) return;
      left = null; // (once is enough: asked twice, the chats would be cut off)
      act.current();
    });
  }, [on, busy, done, timeUp, said, grace, missing, key]);
}
