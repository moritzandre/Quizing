/* ====================================================================
   SIDE BY SIDE
   --------------------------------------------------------------------
   When eight people guess a number, five of them guess about the same. On a
   scale their faces would hide each other, so whoever has no room steps
   aside, and a string leads from the face to where it belongs.

   Pure.
   ==================================================================== */

const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

/**
 * @param {number[]} spots Where everybody belongs (0–100), in any order.
 * @param {number} width How much of that a face takes up.
 * @returns {number[]} Where their faces are, in the same order: as close to their spots as they can be, never over an end.
 */
export function sideBySide(spots, width) {
  const step = Math.min(width, 100 / Math.max(1, spots.length - 1));
  const place = ({ all, sum }) => {
    const reach = ((all.length - 1) / 2) * step;
    const middle = clamp(sum / all.length, reach, 100 - reach);
    return [middle - reach, middle + reach];
  };
  const groups = [];
  for (const i of spots.map((_, i) => i).sort((a, b) => spots[a] - spots[b] || a - b)) {
    let group = { all: [i], sum: spots[i] };
    // (whoever touches the group before joins it, and together they may touch the one before that)
    while (groups.length && place(group)[0] - place(groups.at(-1))[1] < step) {
      const before = groups.pop();
      group = { all: [...before.all, ...group.all], sum: before.sum + group.sum };
    }
    groups.push(group);
  }
  const places = [];
  for (const group of groups) {
    const [first] = place(group);
    group.all.forEach((i, n) => (places[i] = first + n * step));
  }
  return places;
}
