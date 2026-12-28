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

/** Whose turn it is. When something joins them in the middle, the one that is on stays. */
function useTurn(says, topic) {
  const [turn, setTurn] = useState({ topic, id: null });
  const now = (turn.topic === topic && says.find((one) => one.id === turn.id)) || says[0];
  const { id } = now;
  const all = says.map((one) => one.id).join(" ");
  useEffect(() => {
    const ids = all.split(" ");
    if (ids.length < 2) return;
    const timer = setTimeout(() => setTurn({ topic, id: ids[(ids.indexOf(id) + 1) % ids.length] }), TURN);
    return () => clearTimeout(timer);
  }, [all, topic, id]);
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
  return { ...now, said: useTurn(now.says, now.topic) };
}
