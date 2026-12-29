/* ====================================================================
   SOMEBODY OF THE SAME NAME
   --------------------------------------------------------------------
   Jonas' laptop has given up, now he knocks with his phone, and is to get
   his place and his points back. But anybody can type a name they have read
   somewhere, and with it they would get what belongs to somebody else. So:
   who may that be, and is there any doubt about it?

   Pure and framework-free.
   ==================================================================== */

/** Do two people go by the same name? (Capitals are a matter of taste.) */
const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * Is there no doubt that two of the same name are one person? Whoever is still here would be thrown out, so the host
 * should ask first; and it isn't the same person who comes with the chat of another channel.
 * @param {object} other who has a place
 * @param {object} one who comes now
 */
export const isSurely = (other, one) => other.standing === "away" && other.channel === one.channel;

/**
 * Somebody has a place already, or has had one, and is back: probably with another device.
 * @param {object[]} guests of the room, as in `host.show` (payload.js)
 * @param {object} one of them, who knocks, or has come in by themselves (then the other one has to be away)
 * @returns {?object} the one they may be; the likeliest, if several have this name
 */
export function knownAs(guests, one) {
  const others = guests.filter(
    ({ id, role, standing, name }) =>
      id !== one.id &&
      role === one.role &&
      (one.standing === "waiting" ? standing !== "waiting" : standing === "away") &&
      same(name, one.name),
  );
  const gone = ({ standing }) => standing === "away";
  return others.find((other) => isSurely(other, one)) ?? others.find(gone) ?? others[0] ?? null;
}
