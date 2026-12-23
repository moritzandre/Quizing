/* ====================================================================
   RECAP MINIGAME SHARED HELPERS
   --------------------------------------------------------------------
   The minigames between the rounds all tell the same story: how everybody
   got from their score before the round to the one after it. What they need
   for that is here. Pure, no JSX.
   ==================================================================== */

/**
 * How long a minigame takes (ms): the more points there were in the round, the
 * longer, within reason. Not long at all if there were none.
 * @param {Array<{from:number,to:number}>} entities
 */
export function playTime(entities) {
  if (entities.every((e) => e.to === e.from)) return 700;
  const points = entities.reduce((sum, e) => sum + Math.max(0, e.to - e.from), 0);
  return Math.min(7000, 3400 + points * 80);
}

/**
 * The entities by their final scores, and who scored most in this round (null
 * if nobody did).
 * @param {Array<{id:string,from:number,to:number}>} entities
 */
export function rankRecap(entities) {
  const topMover = entities.reduce((best, e) => (e.to - e.from > (best ? best.to - best.from : 0) ? e : best), null);
  return { ranked: [...entities].sort((a, b) => b.to - a.to), topMoverId: topMover?.id ?? null };
}

/**
 * Stagger one entity's local 0→1 progress out of the shared clock so rows
 * resolve one-by-one for drama (instead of all at once). `resolveIndex` is the
 * order this entity should finish in (0 = first, n-1 = last); pass
 * `n - 1 - rank` to make the leader land last. `spread` (0..1) is how
 * sequential it feels (0 = simultaneous).
 * @param {number} p shared progress 0..1
 * @param {number} resolveIndex
 * @param {number} n entity count
 * @param {number} [spread]
 */
export const phaseFor = (p, resolveIndex, n, spread = 0.4) => {
  if (n <= 1) return p;
  const span = 1 - spread;
  const start = (Math.max(0, Math.min(n - 1, resolveIndex)) / (n - 1)) * spread;
  return Math.max(0, Math.min(1, (p - start) / span));
};

/**
 * How many things to show for a round's points: one per point, but capped so a
 * big gain stays on screen (the real number is the score itself). None for a
 * round without points, or with lost ones.
 * @param {number} delta to - from
 * @param {number} [max]
 */
export const glyphsForDelta = (delta, max = 12) => {
  const d = Math.round(delta);
  return d <= 0 ? 0 : Math.max(1, Math.min(max, d));
};
