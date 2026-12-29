/* ====================================================================
   WHERE CARDS LIE
   --------------------------------------------------------------------
   In the pixels of the picture. Where the journey starts, the scenery below
   belongs to those who are waiting there, and in space the right side as
   well: a rocket is tall.
   ==================================================================== */

export const PLACE = {
  upright: { left: 40, top: 152, width: 1000, height: 1116 },
  wide: { left: 96, top: 128, width: 1728, height: 660 },
  beside: { left: 96, top: 128, width: 1244, height: 692 },
};

const GAP = 12;
/** About how wide one of the crew is (px): two faces and a name, of which 16 letters say enough. */
const widthOf = ({ person, chat }) => 100 + 19 * Math.min(16, (person ?? chat).name.length);

/**
 * How those who come along stand below the first card. What is above them needs its room, so there are two rows at the
 * most (upright three), however many they are and whatever names they give themselves.
 * @template {{person: ?{name: string}, chat: ?{name: string}}} T
 * @param {T[]} crew see `partiesOf`
 * @param {{width: number, upright?: boolean}} place
 * @returns {{rows: T[][], large: boolean}} `large` = there is room for a larger size
 */
export function crewOf(crew, { width, upright = false }) {
  const all = crew.reduce((sum, one) => sum + widthOf(one) + GAP, 0);
  const many = Math.min(Math.max(1, Math.ceil(all / (width + GAP))), upright ? 3 : 2);
  const across = Math.ceil(crew.length / many);
  return {
    rows: Array.from({ length: many }, (_, i) => crew.slice(i * across, (i + 1) * across)),
    large: all * 1.25 <= width,
  };
}
