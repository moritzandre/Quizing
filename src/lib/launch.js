/* ====================================================================
   LAUNCH — how a quiz takes off
   --------------------------------------------------------------------
   Between the lobby and the first round everybody waits at the place of
   departure: the North Pole, or a launch site on Earth. Then the host
   starts the countdown, and every screen flies into round 1 together. The
   game waits until that is over and the scenery plays it, so both go by
   the numbers in here. Framework-free.
   ==================================================================== */

/** Where the journey starts, for the cues `here` and `warp`: the rounds are the stops 0, 1, 2, … after it. */
export const DEPARTURE = -1;

/** This many seconds are counted down … */
export const COUNT = 3;
/** … and this long (s) is the flight to the first round. */
export const FLIGHT = 9;
/** From the start of the countdown to the first round (s). */
export const LAUNCH = COUNT + FLIGHT;

/** A second press of the same button is not meant to skip the flight that the first one has started (ms). */
export const NO_SKIP = 1200;

/** So many of the players find a seat. */
export const SEATS = 12;

/**
 * Who travels along, as the scenery wants to know it (the cue `crew`).
 * @param {Array<{id: string, color?: ?string, emoji?: ?string}>} players
 */
export const crewOf = (players) =>
  (Array.isArray(players) ? players : [])
    .slice(0, SEATS)
    .map(({ id, color, emoji }) => ({ id, color: color || null, emoji: emoji || null }));
