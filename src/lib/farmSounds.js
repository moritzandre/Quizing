/* ====================================================================
   FARM SOUNDS — what the Farm Edition sounds like
   --------------------------------------------------------------------
   Pure data: the sequences for playSound (sound.js), by kind. Anything not
   listed here falls back to the standard edition's.
   ==================================================================== */

export const FARM_SEQUENCES = {
  // A seed falls into the soil, which starts to tremble …
  sow: [{ freq: 220, to: 90, dur: 0.16, type: "triangle", gain: 0.16 }],
  // … until the bud pops open.
  bloom: [
    { freq: 210, to: 980, dur: 0.1, type: "triangle", gain: 0.24 },
    { freq: 784, start: 0.1, dur: 0.4, type: "triangle", gain: 0.12 },
  ],
};
