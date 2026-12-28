/* ====================================================================
   ONCE — what has been counted, so that nothing counts twice
   --------------------------------------------------------------------
   Chats arrive over several connections, and a message may come over each
   of them. Whoever reads them keeps the ids of the latest ones.
   Pure and framework-free.
   ==================================================================== */

/** So many of them are kept: with a hundred messages a second that is still three minutes. */
const MANY = 20_000;

/**
 * Forgets the oldest entries of a list that has become too long. A quarter of them goes at once: one at a time gets slow,
 * because whoever looks for the oldest one has to walk past all those that were taken out before.
 * @param {Set|Map} list
 * @param {number} [most] how many entries may stay
 */
export function trim(list, most = MANY) {
  if (list.size <= most) return;
  let left = Math.ceil(most / 4);
  for (const oldest of list.keys()) {
    if (!left--) return;
    list.delete(oldest);
  }
}
