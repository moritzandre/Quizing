/* ====================================================================
   WHOSE CHAT IS WHOSE
   --------------------------------------------------------------------
   Anybody can name any channel. Its chat only plays once the host has said
   yes to whoever has named it, and from then on it is theirs: it goes when
   they are sent away, and when they come back with another one because they
   had mistyped it. What somebody has only named at the door is somebody
   else's.
   ==================================================================== */

import { useEffect, useRef } from "react";

/**
 * @param {object[]} guests as in useDoor.js
 * @param {(row: string, channel: string) => void} onChanged The one at that place has another chat now, and not this one.
 * @returns {(row: string) => ?string} the channel whose chat the one at that place has brought along, and nobody else
 */
export function useBrought(guests, onChanged) {
  const chats = useRef(new Map()); // row -> { id, channel }
  const tell = useRef(onChanged);
  tell.current = onChanged;
  useEffect(() => {
    const rows = new Set(guests.map(({ row }) => row));
    for (const row of [...chats.current.keys()]) if (!rows.has(row)) chats.current.delete(row); // (they were sent away)
    for (const { id, row, role, standing, left, invited, channel } of guests) {
      if (role !== "guest" || standing === "waiting") continue;
      const before = chats.current.get(row);
      // (with another device of theirs they may not have named one, and that doesn't take back anything)
      const other = !!before && before.channel !== channel && (channel || before.id === id);
      if (other && !left) {
        chats.current.delete(row);
        tell.current(row, before.channel);
      }
      if (invited && channel) chats.current.set(row, { id, channel });
    }
  }, [guests]);
  return (row) => {
    const channel = chats.current.get(row)?.channel ?? null;
    const isShared = [...chats.current].some(([other, one]) => other !== row && one.channel === channel);
    return isShared ? null : channel;
  };
}
