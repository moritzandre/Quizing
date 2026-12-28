/* ====================================================================
   WHAT IS BEING TYPED, before it counts
   --------------------------------------------------------------------
   Everything in the studio is taken over at once, and everybody in the show
   hears of it: a name goes into the picture, a channel's chat is joined. So
   what is typed only counts after a short rest, on Enter, or when the field
   is left.
   ==================================================================== */

import { useEffect, useRef, useState } from "react";

/**
 * @param {string} value how it is set right now
 * @param {(text: string) => (void|false)} take false = that can't be taken; then it stays in the field as it is
 * @param {number} [rest] ms
 * @returns {{text: string, rested: boolean, field: object}} `rested` = nobody is typing any more, but it couldn't be
 *   taken; `field` = props for the input
 */
export function useDraft(value, take, rest = 900) {
  const [draft, setDraft] = useState(null);
  const [rested, setRested] = useState(false);
  const settle = useRef(null);
  settle.current = () => {
    if (draft === null) return;
    if (take(draft) === false) setRested(true);
    else setDraft(null);
  };
  useEffect(() => {
    if (draft === null || rested) return;
    const id = setTimeout(() => settle.current(), rest);
    return () => clearTimeout(id);
  }, [draft, rested, rest]);
  const text = draft ?? value;
  return {
    text,
    rested,
    field: {
      value: text,
      onChange: (e) => {
        setRested(false);
        setDraft(e.target.value);
      },
      onBlur: () => settle.current(),
      onKeyDown: (e) => e.key === "Enter" && settle.current(),
    },
  };
}
