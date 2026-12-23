/* ====================================================================
   CAROLS — public-domain Christmas melodies as note tables
   --------------------------------------------------------------------
   Used twice: lib/sound.js plays a few of them as the Christmas Edition's
   fanfares, and scripts/xmas-assets.mjs bakes the full tunes into the
   8-bit clips of the built-in Christmas quiz (public/xmas/*.wav).

   Notation: bars separated by "|", notes as NAME[:beats] (1 beat when
   omitted), "-" is a rest. `meter` is the number of beats in a full bar
   (the first and last bar may be shorter: a pickup), `beat` the length of
   one beat in seconds, `chords` one entry per bar for the bass line, with
   "/" splitting a bar in two. Framework-free, imported by node as well.
   ==================================================================== */

export const CAROLS = {
  jingle: {
    meter: 4,
    beat: 0.27,
    tune: `E5 E5 E5:2 | E5 E5 E5:2 | E5 G5 C5:1.5 D5:.5 | E5:4 |
           F5 F5 F5:1.5 F5:.5 | F5 E5 E5 E5:.5 E5:.5 | E5 D5 D5 E5 | D5:2 G5:2 |
           E5 E5 E5:2 | E5 E5 E5:2 | E5 G5 C5:1.5 D5:.5 | E5:4 |
           F5 F5 F5:1.5 F5:.5 | F5 E5 E5 E5:.5 E5:.5 | G5 G5 F5 D5 | C5:4`,
    chords: "C C C C F C D G C C C C F C G C",
  },
  silent: {
    meter: 6,
    beat: 0.29,
    tune: `G4:1.5 A4:.5 G4 E4:3 | G4:1.5 A4:.5 G4 E4:3 | D5:2 D5 B4:3 | C5:2 C5 G4:3 |
           A4:2 A4 C5:1.5 B4:.5 A4 | G4:1.5 A4:.5 G4 E4:3 | A4:2 A4 C5:1.5 B4:.5 A4 | G4:1.5 A4:.5 G4 E4:3 |
           D5:2 D5 F5:1.5 D5:.5 B4 | C5:3 E5:3 | C5:1.5 G4:.5 E4 G4:1.5 F4:.5 D4 | C4:6`,
    chords: "C C G C F C F C G C C/G C",
  },
  tannenbaum: {
    meter: 6,
    beat: 0.29,
    tune: `G4 | C5:1.5 C5:.5 C5:2 D5:2 | E5:1.5 E5:.5 E5:3 E5 | D5 E5 F5:2 B4:2 | D5:2 C5:2 - G5 |
           G5 E5 A5:3 G5 | G5 F5 F5:3 F5 | F5 D5 G5:3 F5 | F5 E5 E5:2 - G4 |
           C5:1.5 C5:.5 C5:2 D5:2 | E5:1.5 E5:.5 E5:3 E5 | D5 E5 F5:2 B4:2 | D5:2 C5:3`,
    chords: "C C/G C F/G G/C F G G C C/G C F/G G/C",
  },
  wish: {
    meter: 3,
    beat: 0.31,
    tune: `G4 | C5 C5:.5 D5:.5 C5:.5 B4:.5 | A4 A4 A4 | D5 D5:.5 E5:.5 D5:.5 C5:.5 | B4 G4 G4 |
           E5 E5:.5 F5:.5 E5:.5 D5:.5 | C5 A4 G4:.5 G4:.5 | A4 D5 B4 | C5:2 G4 |
           C5 C5 C5 | B4:2 B4 | C5 B4 A4 | G4:2 D5 | E5 D5 C5 | G5 G4 G4:.5 G4:.5 | A4 D5 B4 | C5:2`,
    chords: "C C F D G E Am F/G C C G D G C C F/G C",
  },
  deck: {
    meter: 4,
    beat: 0.27,
    tune: `G5:1.5 F5:.5 E5 D5 | C5 D5 E5 C5 | D5:.5 E5:.5 F5:.5 D5:.5 E5:1.5 D5:.5 | C5 B4 C5:2 |
           G5:1.5 F5:.5 E5 D5 | C5 D5 E5 C5 | D5:.5 E5:.5 F5:.5 D5:.5 E5:1.5 D5:.5 | C5 B4 C5:2 |
           D5:1.5 E5:.5 F5 D5 | E5:1.5 F5:.5 G5 D5 | E5:.5 F#5:.5 G5 A5:.5 B5:.5 C6 | B5 A5 G5:2 |
           G5:1.5 F5:.5 E5 D5 | C5 D5 E5 C5 | A5:.5 A5:.5 A5:.5 A5:.5 G5:1.5 F5:.5 | E5 D5 C5:2`,
    chords: "C C G/C G/C C C G/C G/C G C/G G D/G C C F/C G/C",
  },
  joy: {
    meter: 4,
    beat: 0.25,
    tune: `C5:2 B4:1.5 A4:.5 | G4:3 F4 | E4:2 D4:2 | C4:3 G4 | A4:3 A4 | B4:3 B4 | C5:3 C5 |
           C5 B4 A4 G4 | G4:1.5 F4:.5 E4 C5 | C5 B4 A4 G4 | G4:1.5 F4:.5 E4 E4 |
           E4 E4 E4 E4:.5 F4:.5 | G4:3 F4:.5 E4:.5 | D4 D4 D4 D4:.5 E4:.5 | F4:3 E4:.5 D4:.5 |
           C4 C5:2 A4 | G4:1.5 F4:.5 E4 F4 | E4:2 D4:2 | C4:4`,
    chords: "C C C/G C F G C C C C C C C G G C C C/G C",
  },
  kinderlein: {
    meter: 4,
    beat: 0.24,
    tune: `G4 | G4:2 E4 G4 | G4:2 E4 G4 | F4:2 D4 F4 | E4:3 G4 | G4:2 E4 G4 | G4:2 E4 G4 | F4:2 D4 F4 | E4:3 E4 |
           D4:2 D4 D4 | F4:2 F4 F4 | E4:2 E4 E4 | A4:3 A4 | G4:2 G4 G4 | C5:2 G4 E4 | F4:2 D4 B3 | C4:3`,
    chords: "C C C G C C C G C G G C F C C G C",
  },
};

const SEMITONE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** Frequency of a note name ("A4" = 440, sharps as "F#5"); 0 for a rest. */
export function noteHz(name) {
  const m = /^([A-G])(#?)(\d)$/.exec(name);
  if (!m) return 0;
  const midi = 12 * (Number(m[3]) + 1) + SEMITONE[m[1]] + (m[2] ? 1 : 0);
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/** Split a tune string into bars of { note, beats }. */
export const parseBars = (tune) =>
  tune
    .split("|")
    .map((bar) =>
      bar
        .trim()
        .split(/\s+/)
        .filter(Boolean)
        .map((tok) => {
          const [note, beats] = tok.split(":");
          return { note, beats: beats ? Number(beats) : 1 };
        }),
    )
    .filter((bar) => bar.length);

/**
 * The melody (or `bars` bars of it, starting at bar `from`) as timed notes.
 * @param {keyof typeof CAROLS} key
 * @param {{from?:number, bars?:number, beat?:number}} [opts] `beat` overrides the tempo.
 * @returns {Array<{freq:number, start:number, dur:number}>} rests are skipped
 */
export function carolNotes(key, { from = 0, bars = Infinity, beat } = {}) {
  const c = CAROLS[key];
  const b = beat || c.beat;
  const out = [];
  let at = 0;
  for (const bar of parseBars(c.tune).slice(from, from + bars))
    for (const { note, beats } of bar) {
      const freq = noteHz(note);
      if (freq) out.push({ freq, start: at * b, dur: beats * b });
      at += beats;
    }
  return out;
}
