/* ====================================================================
   MUSIC — what a song stage makes of what it hears
   --------------------------------------------------------------------
   Framework-free. The ears (lib/spectrum.js) say how loud every band is at
   this very moment. Things on a stage are heavier than that: they start
   turning, coast to a halt, and jump when a new note begins. The stages of
   all editions move to this, so they feel the same music.
   ==================================================================== */

import { BANDS } from "../../lib/spectrum.js";
import { clamp, rasterise, withOutline } from "./pixelTools.js";

// prettier-ignore
const NOTES = [
  ["   XX ", "   XXX", "   X X", "   X  ", " XXX  ", "XXXX  ", "XXXX  ", " XX   "],
  ["  XXXXXX", "  XXXXXX", "  X    X", "  X    X", " XX   XX", "XXX  XXX", "XXX  XXX", " X    X "],
];

/** The notes that fly out of a stage, single and in pairs: a list of them for every colour. */
export const noteSprites = (colors, line) =>
  colors.map((X) => NOTES.map((rows) => withOutline(rasterise(rows, { X }), line)));

/** A hit stronger than this is a new note … */
const NOTE = 0.35;
/** … unless the last one is less than this many seconds ago. */
const APART = 0.12;

/**
 * @returns {(dt: number, now: {levels: ArrayLike<number>, hit: number, played?: number,
 *   playing: boolean, backwards?: boolean, revealed?: boolean}) => object} Call it once per frame.
 *   It returns, always as the same object:
 *   `levels` — the bands, falling softly; `peaks` — the same, falling slowly;
 *   `loud` — the bass (0..1); `beat` — 1 when a note begins, then dying away;
 *   `note` — true in the one frame in which a note begins; `band` — the loudest band;
 *   `count` — how many notes there were;
 *   `speed` — −1 (backwards) … 0 (still) … 1, with some inertia; `turn` — how far that got (seconds);
 *   `played` — how much of the clip has been heard (0..1); `cheer` — seconds since the answer is out, or −1.
 */
export function createMusic() {
  const m = {
    levels: new Float32Array(BANDS),
    peaks: new Float32Array(BANDS),
    loud: 0,
    beat: 0,
    note: false,
    band: 0,
    count: 0,
    speed: 0,
    turn: 0,
    played: 0,
    cheer: -1,
  };
  let wait = 0;
  return (dt, { levels, hit, played = 0, playing, backwards = false, revealed = false }) => {
    let best = 0;
    for (let b = 0; b < BANDS; b++) {
      const level = playing ? levels[b] : 0;
      m.levels[b] = Math.max(level, m.levels[b] - dt * 1.9);
      m.peaks[b] = Math.max(m.levels[b], m.peaks[b] - dt * 0.45);
      if (m.levels[b] > m.levels[best]) best = b;
    }
    m.band = best;
    m.loud = (m.levels[0] + m.levels[1] + m.levels[2]) / 3;
    wait -= dt;
    m.note = playing && hit > NOTE && wait <= 0;
    if (m.note) {
      wait = APART;
      m.count += 1;
    }
    m.beat = m.note ? 1 : m.beat * Math.exp(-6 * dt);
    const goal = playing ? (backwards ? -1 : 1) : 0;
    // it takes longer to come to rest than to get going
    m.speed += (goal - m.speed) * clamp(dt * (goal ? 5 : 2.2), 0, 1);
    m.turn += m.speed * dt;
    m.played = played;
    m.cheer = revealed ? Math.max(0, m.cheer) + (m.cheer < 0 ? 0 : dt) : -1;
    return m;
  };
}
