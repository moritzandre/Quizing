/* ====================================================================
   THE WAY INTO A ROOM
   --------------------------------------------------------------------
   Everybody gets into an open room who knows its code. The links of a show
   carry a key instead. Then the lock has to be made first, and what a show
   adds to the messages has to be read as well. Both are only loaded for
   those who come with a key (closed.js).
   ==================================================================== */

import { useEffect, useMemo, useState } from "react";
import { isKey } from "../../lib/address.js";

/** A room code is part of an MQTT topic, so only a safe alphabet will do. */
export const safeCode = (c) => (typeof c === "string" && /^[A-Za-z0-9]{3,12}$/.test(c) ? c : null);

/**
 * @param {?string} code of an open room, or the key out of a show's link
 * @param {?string} who what this browser knows itself by in closed rooms ("seat", "helper"), so that nobody has to
 *   knock again after a reload; null = this is only a picture
 * @returns {?{code: ?string, lock?: object, extras?: object}} null = not yet. Without a `code` in it there is no such
 *   room. `lock` and `extras` (readers for what a show adds, by channel) are what `useMirror` needs in a closed one.
 */
export function useWay(code, who) {
  const open = useMemo(() => ({ code: safeCode(code) }), [code]);
  const key = isKey(code) ? code : null;
  const [closed, setClosed] = useState(null); // {key, way}

  useEffect(() => {
    if (!key) return;
    let over = false;
    const found = (way) => over || setClosed({ key, way });
    import("./closed.js").then(
      ({ unlock }) => found(unlock(key, who)),
      () => found({ code: null }),
    );
    return () => {
      over = true;
    };
  }, [key, who]);

  if (!key) return open;
  return closed?.key === key ? closed.way : null;
}
