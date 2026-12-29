/* ====================================================================
   WHO HAS ROOM FOR A PLATE, and for a name on it (Plates.jsx)
   --------------------------------------------------------------------
   Whoever was right must not be missing without a word. So the names go
   first, since a face says who it is as well. And where there isn't even room
   for all the faces, the last plate says how many more there are.

   Pure.
   ==================================================================== */

/** Names have 40 pixels, and 36 if more of them have room then. */
const SIZES = [1, 0.9];

/** Who goes last: the best one, and then the chats (that is who's watching). */
const rank = (one) => (one.place === 0 ? 0 : one.chat ? 1 : 2);

/**
 * The order in which they get what there is room for.
 * @param {Array<{place: number, chat: ?object}>} voices the best first
 * @returns {number[]} for each of them, how many come before
 */
export function turnsOf(voices) {
  const order = voices.map((_, i) => i).sort((a, b) => rank(voices[a]) - rank(voices[b]) || a - b);
  return voices.map((_, i) => order.indexOf(i));
}

/** Do things of these widths have room side by side, in so many rows? */
function haveRoom(widths, { wide, rows, gap }) {
  let [row, used] = [1, 0];
  for (const width of widths) {
    if (used && used + gap + width > wide) [row, used] = [row + 1, width];
    else used += (used ? gap : 0) + width;
  }
  return row <= rows;
}

/**
 * @param {number[]} turns see turnsOf
 * @param {{plates: number[], names: number[], more: number}} widths of the plates without a name, of the names, and of the
 *   plate that says how many there are besides
 * @param {{wide: number, rows: number, gap: number}} room
 * @returns {{shown: number, named: number, size: number}} so many of them have a plate, and so many of those a name
 */
export function seat(turns, { plates, names, more }, room) {
  const all = turns.length;
  const fits = (shown, named, size) =>
    haveRoom(
      [
        ...turns.flatMap((turn, i) => (turn < shown ? plates[i] + (turn < named ? names[i] * size : 0) : [])),
        ...(shown < all ? [more] : []),
      ],
      room,
    );
  let shown = all;
  while (shown > 1 && !fits(shown, 0, 1)) shown -= 1;
  const ways = SIZES.map((size) => {
    let named = shown;
    while (named && !fits(shown, named, size)) named -= 1;
    return { shown, named, size };
  });
  return ways.find((way) => way.named === Math.max(...ways.map((one) => one.named)));
}
