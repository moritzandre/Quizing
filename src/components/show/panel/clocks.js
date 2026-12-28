/* ====================================================================
   THE PANEL'S CLOCKS
   --------------------------------------------------------------------
   The host only says how much time is left when something else has changed,
   too. In between, these count by themselves, and fall in line again with
   the next message. They tick in a worker: whoever runs a show has OBS or
   a game in front of this page.
   ==================================================================== */

import { useEffect, useRef, useState } from "react";
import { timeLeft, untilOf } from "../../../lib/stream/panel.js";
import { ticking } from "../../../lib/ticker.js";

const TICK = 200;
/** (A message takes a moment, so being so much (ms) ahead of it is no reason to jump back.) */
const AHEAD = 1000;

/**
 * How long the chats still have.
 * @param {object} data `host.show`
 * @param {string} question a new one has a clock of its own
 * @returns {{secs: number, share: number}} `share` = how much of the time that is (0…1)
 */
export function useLeft(data, question) {
  const said = timeLeft(data);
  const stands = !!data.cover; // (behind a card, no clock runs)
  const own = useRef({ left: said, full: said });
  const [secs, setSecs] = useState(() => Math.ceil(said / 1000));
  useEffect(() => {
    const { left, full } = own.current;
    if (said === 0 || Math.abs(left - said) > AHEAD)
      own.current = { left: said, full: said > left ? said : Math.max(full, said) };
    setSecs(Math.ceil(own.current.left / 1000));
  }, [said, question]);

  const runs = secs > 0 && !stands;
  useEffect(() => {
    if (!runs) return;
    return ticking(TICK, (passed) => {
      own.current.left = Math.max(0, own.current.left - passed);
      setSecs(Math.ceil(own.current.left / 1000));
    });
  }, [runs]);
  return { secs, share: own.current.full ? Math.min(1, (secs * 1000) / own.current.full) : 0 };
}

/**
 * Counts down to a moment.
 * @param {?number} until ms since 1970, by the host's clock; null = open end
 * @param {() => number} now that clock
 * @returns {?number} seconds
 */
export function useUntil(until, now) {
  const clock = useRef(now);
  clock.current = now;
  const [, again] = useState(0);
  const secs = untilOf(until, now());
  const runs = secs > 0;
  useEffect(() => {
    if (runs) return ticking(TICK, () => again(untilOf(until, clock.current())));
  }, [until, runs]);
  return secs;
}

/** In steps of ten seconds: nobody needs to watch that. */
const inSteps = (ms) => (ms === null ? null : Math.floor(ms / 10_000) * 10);

/**
 * For how long somebody has been away, as far as this page has seen them go.
 * @param {Array<{id: string, standing: string}>} people
 * @returns {(id: string) => ?number} seconds; null = we don't know
 */
export function useAway(people) {
  const gone = useRef(new Map()); // id → ms; null = they were gone before we came
  const isFirst = useRef(true);
  for (const { id, standing } of people) {
    if (standing !== "away") gone.current.delete(id);
    else if (!gone.current.has(id)) gone.current.set(id, isFirst.current ? null : 0);
  }
  isFirst.current = false;
  const [, setSteps] = useState("");
  const waits = people.some(({ standing }) => standing === "away");
  useEffect(() => {
    if (!waits) return;
    return ticking(1000, (passed) => {
      for (const [id, ms] of gone.current) if (ms !== null) gone.current.set(id, ms + passed);
      setSteps([...gone.current.values()].map(inSteps).join());
    });
  }, [waits]);
  return (id) => inSteps(gone.current.get(id) ?? null);
}
