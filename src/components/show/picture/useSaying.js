/* ====================================================================
   ONE THING AFTER THE OTHER
   --------------------------------------------------------------------
   The chat's line often has more than one thing to say, and only room for
   one. They take turns, slowly enough to be read. And what would only be
   there for a blink isn't shown at all: between two questions, the news
   about the next one arrive in two parts.
   ==================================================================== */

import { useEffect, useRef, useState } from "react";

/** How long (ms) there has to be nothing to do before the line says so. */
const CALM = 350;
/** How long (ms) one thing stays. */
const TURN = 5000;
/** Among the news, "Next question in a moment" is none: as soon as there is something to tell, it gives way (ms). */
const FILLER = { id: "next", turn: 1500 };

/** As long as `wait` hasn't been true for a moment, the last thing before it stays. */
function useSettled(thing, wait) {
  const shown = useRef(thing);
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    if (!wait) return setSettled(false);
    const id = setTimeout(setSettled, CALM, true);
    return () => clearTimeout(id);
  }, [wait]);
  if (!wait || settled) shown.current = thing;
  return shown.current;
}

/**
 * One further. Whatever hasn't been said yet goes before what has: who was first may only be known when the line has got
 * further down its list.
 * @param {string[]} ids all there is to say
 * @param {string[]} said what has been said, the last one is on right now
 * @returns {string[]} the same with the next one at its end
 */
export function sayNext(ids, said) {
  const fresh = ids.find((id) => !said.includes(id));
  return fresh ? [...said, fresh] : [ids.find((id) => id !== said.at(-1)) ?? ids[0]];
}

/** Whose turn it is. When something joins them in the middle, the one that is on stays, but no longer than it would have. */
function useTurn({ says, topic, mood }) {
  const [turn, setTurn] = useState({ topic, said: [] });
  const said = turn.topic === topic ? turn.said : [];
  const now = says.find((one) => one.id === said.at(-1)) ?? says[0];
  const { id } = now;
  const since = useRef(0);
  useEffect(() => {
    since.current = performance.now();
  }, [topic, id]);

  const ids = says.map((one) => one.id);
  const after = sayNext(ids, [...said.filter((one) => one !== id), id]);
  const isNews = mood === "news" && after.length > 1; // (otherwise everything has been said, and starts anew)
  const ms = isNews && id === FILLER.id ? FILLER.turn : TURN;
  const next = after.join(" ");
  useEffect(() => {
    if (next === id) return; // (there is nothing else)
    const timer = setTimeout(setTurn, since.current + ms - performance.now(), { topic, said: next.split(" ") });
    return () => clearTimeout(timer);
  }, [next, topic, id, ms]);
  return now;
}

/**
 * @template {{mood: string, says: import("../broadcast.js").Said[]}} T
 * @param {T} line what `lineOf` says, and whatever else belongs to that moment
 * @param {string} about changes with the question: then everything starts anew
 * @returns {T & {said: import("../broadcast.js").Said, topic: string}}
 */
export function useSaying(line, about) {
  const topic = `${about} ${line.mood}`;
  const now = useSettled({ ...line, topic }, line.mood === "quiet");
  return { ...now, said: useTurn(now) };
}
