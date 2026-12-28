/* What somebody has folded away in the panel, or has read already, stays like that when the page is loaded again. */

import { useState } from "react";
import { memory } from "../../../lib/memory.js";

const kept = memory("sessionStorage", "quiznight.panel");

/**
 * Like useState, for something small that this tab remembers.
 * @template T
 * @param {string} name
 * @param {T} first as long as there is nothing else
 * @returns {[T, (next: T) => void]}
 */
export function useKept(name, first) {
  const [value, setValue] = useState(() => kept.read()?.[name] ?? first);
  const keep = (next) => {
    setValue(next);
    kept.write({ ...kept.read(), [name]: next });
  };
  return [value, keep];
}
