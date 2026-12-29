/* What somebody has folded away in the panel, or has read already, stays like that when the page is loaded again. */

import { useEffect, useState } from "react";
import { memory } from "../../../lib/memory.js";

const kept = memory("sessionStorage", "quiznight.panel");
/** All places on this page that show something of it: what is changed in one of them changes in the others. */
const places = new Set();

/**
 * Like useState, for something small that this tab remembers.
 * @template T
 * @param {string} name
 * @param {T} first as long as there is nothing else
 * @returns {[T, (next: T) => void]}
 */
export function useKept(name, first) {
  const [value, setValue] = useState(() => kept.read()?.[name] ?? first);
  useEffect(() => {
    const hear = (what, next) => what === name && setValue(next);
    places.add(hear);
    return () => places.delete(hear);
  }, [name]);
  const keep = (next) => {
    kept.write({ ...kept.read(), [name]: next });
    for (const hear of places) hear(name, next);
  };
  return [value, keep];
}
