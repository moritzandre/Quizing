/* ====================================================================
   AT THE DOOR OF A SHOW, from outside
   --------------------------------------------------------------------
   Whoever has a link may knock. Then the host sees who it is and lets them
   in, or not. Whoever is in finds their own way back after a reload.
   ==================================================================== */

import { useCallback, useEffect, useRef, useState } from "react";
import { SCREEN_BEAT } from "../../lib/screens.js";
import { ticking } from "../../lib/ticker.js";

/**
 * @param {object} room
 * @param {object} room.connRef the connection to it
 * @param {?object} room.lock null in an open room, where nobody has to knock
 * @param {?{in: boolean, role?: string, name?: string, row?: string, old?: boolean}} room.door what the host's door says
 *   to us: undefined = we haven't heard it yet, null = it doesn't know us
 * @returns {{me: {id: ?string, row: ?string, name: string, role: ?string, word: ?string, standing: ?("new"|"waiting"|
 *   "in"|"refused"|"out"|"old")}, knock: (card: {name: string, channel?: ?string, color?: ?string, emoji?: ?string}) =>
 *   void, leave: () => void}} `standing`: null = we don't know yet, "new" = nobody has knocked, "out" = we were in, and
 *   aren't any more, "old" = the host has made a new link since. `row` = our place at the table. `word` = what the host
 *   sees as well: so both can make sure that they mean the same person.
 */
export function useKnock({ connRef, lock, door }) {
  const [card, setCard] = useState(null); // how we have introduced ourselves, until somebody answers
  const wasIn = useRef(false);
  const inside = door?.in === true;
  const old = !!door?.old;
  const refused = door?.in === false;

  // Somebody has answered.
  useEffect(() => {
    if (inside) wasIn.current = true;
    if (inside || refused) setCard(null);
  }, [inside, refused]);

  // We go on knocking until then: it is our sign of life, too.
  useEffect(() => {
    if (!card) return;
    const again = () => connRef.current?.say({ type: "knock", ...card }, { key: "knock", life: SCREEN_BEAT });
    again();
    return ticking(SCREEN_BEAT, again);
  }, [card, connRef]);

  const leave = useCallback(() => {
    setCard(null);
    connRef.current?.say({ type: "leave" }, { key: "leave", life: 0 });
  }, [connRef]);

  let standing = null;
  if (inside) standing = "in";
  else if (old) standing = "old";
  else if (card) standing = "waiting";
  else if (refused) standing = wasIn.current ? "out" : "refused";
  else if (door === null) standing = "new";

  return {
    me: {
      id: lock?.id ?? null,
      row: door?.row ?? null,
      name: door?.name ?? card?.name ?? "",
      role: door?.role ?? null,
      word: lock?.word() ?? null,
      standing,
    },
    knock: setCard,
    leave,
  };
}
