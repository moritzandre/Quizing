/* ====================================================================
   FARM SOUNDS — what the Farm Edition sounds like
   --------------------------------------------------------------------
   Pure data: the sequences for playSound (sound.js), by kind. Plucked
   strings, wood, a flute, the band of a village (two fiddles, a guitar, a
   bass, a tuba, a washboard, and more brass on the other side of the valley),
   and the animals. A kind can have several versions, which take turns: a list
   of sequences instead of a list of steps.

   Everything is in G, so that whatever is to be heard at the same time goes
   together. One melody leads through the evening (the dance): on the ride to
   the first round it goes from season to season, every round ends with its
   beginning, and at the harvest festival everybody joins in.
   ==================================================================== */

import { noteHz, parseBars } from "../data/carols.js";
import { COUNT, LAUNCH } from "./launch.js";

/* ---- what rings when it is struck ---- */

/** A string that is plucked near its end: all overtones are there at first, and the high ones are the first to go. */
const string = (n, soft, ring, damp) =>
  Array.from({ length: n }, (_, i) => {
    const k = i + 1;
    return [k * (1 + 0.00015 * k * k), Math.sin((Math.PI * k) / 5.4) / k ** soft, ring / (1 + damp * k * k)];
  });

/**
 * Things, the way somebody would measure them: one whose note is `hz` has these partials, [how many times as high,
 * how loud, how long until only a third of it is left (s)], and `knock` is the noise of what hits it, [how loud
 * compared with all of them, how long, up to how many Hz].
 */
export const RINGS = {
  string: { hz: 330, partials: string(16, 1, 0.5, 0.055), knock: [0.15, 0.0025, 5000] },
  guitar: { hz: 220, partials: string(12, 1.35, 0.6, 0.09), knock: [0.09, 0.003, 2500] },
  bass: { hz: 110, partials: string(10, 0.7, 0.3, 0.1), knock: [0.07, 0.004, 1500] },
  cowbell: {
    hz: 587,
    partials: [
      [1, 1, 0.09],
      [1.48, 0.95, 0.085],
      [3, 0.9, 0.07],
      [4.44, 0.95, 0.06],
      [5, 0.65, 0.05],
      [7.4, 0.5, 0.032],
      [9.1, 0.3, 0.018],
    ],
    knock: [0.2, 0.003, 7000],
  },
  // the bell on the barn: like a church bell, with a hum below its note and a sad third above it
  barnbell: {
    hz: 587,
    partials: [
      [0.5, 0.35, 0.9],
      [1, 0.55, 0.55],
      [1.183, 0.6, 0.5],
      [1.506, 0.22, 0.25],
      [2, 1, 0.32],
      [2.51, 0.25, 0.16],
      [2.66, 0.3, 0.15],
      [3.01, 0.42, 0.13],
      [4.17, 0.36, 0.08],
      [5.43, 0.25, 0.05],
      [6.8, 0.15, 0.03],
    ],
    knock: [0.13, 0.003, 5000],
  },
  chime: {
    hz: 1568,
    partials: [
      [1, 1, 0.22],
      [2.01, 0.3, 0.14],
      [3.03, 0.2, 0.08],
      [4.2, 0.14, 0.05],
      [5.4, 0.1, 0.03],
    ],
  },
  tin: {
    hz: 1500,
    partials: [
      [1, 0.8, 0.05],
      [1.34, 0.5, 0.035],
      [1.87, 0.7, 0.06],
      [2.42, 0.5, 0.03],
      [3.1, 0.35, 0.022],
      [4.6, 0.2, 0.012],
    ],
    knock: [0.17, 0.002, 7000],
  },
  wood: {
    hz: 900,
    partials: [
      [0.46, 0.45, 0.02],
      [1, 1, 0.016],
      [2.57, 0.5, 0.009],
      [4.9, 0.25, 0.005],
    ],
    knock: [0.4, 0.003, 4000],
  },
  stone: {
    hz: 700,
    partials: [
      [1, 0.9, 0.02],
      [1.52, 1, 0.016],
      [2.31, 0.8, 0.011],
      [3.9, 0.6, 0.007],
      [6.3, 0.4, 0.004],
    ],
    knock: [0.55, 0.007, 4000],
  },
  // one stroke of an old engine with a single cylinder, and the puff from its exhaust
  engine: {
    hz: 72,
    partials: [
      [1, 0.5, 0.045],
      [2.1, 0.7, 0.04],
      [3.4, 0.9, 0.032],
      [5.3, 1, 0.026],
      [7.9, 1, 0.02],
      [11.7, 0.95, 0.014],
      [16.4, 0.7, 0.01],
      [24, 0.4, 0.006],
    ],
    knock: [0.8, 0.02, 900],
  },
};

/* ---- who has a voice ---- */

/** The animals, and what sounds as if it was one. What the numbers mean is said at `throat` in sound.js. */
const THROATS = {
  crow: {
    formants: [
      [480, -9, 1],
      [1350, 17, 2.2],
      [2400, 10, 3],
    ],
    band: [420, 4600],
    hoarse: 3600,
    shake: [92, 260],
    swell: 0.012,
    shape: [0.7, 1, 0.95, 0.75, 0.4],
  },
  rooster: {
    formants: [
      [420, -5, 1],
      [1450, 13, 1.6],
      [2900, 11, 2.6],
    ],
    band: [250, 6500],
    hoarse: 420,
    swell: 0.014,
  },
  hen: {
    formants: [
      [880, 15, 3],
      [1750, 10, 3],
    ],
    band: [340, 3600],
    hoarse: 1100,
    swell: 0.006,
  },
  // it begins with its mouth shut
  cow: {
    formants: [
      [[240, 360, 500, 520, 460, 330, 250], 14, 3],
      [[560, 800, 1020, 1050, 950, 760, 560], 13, 4],
    ],
    band: [70, [420, 900, 2400, 2700, 2000, 800, 400]],
    hoarse: 420,
    swell: 0.08,
    shape: [0.35, 0.8, 1, 0.95, 0.75, 0.35],
  },
  // its voice shakes so much that it nearly breaks off
  sheep: {
    formants: [
      [720, 14, 3],
      [1500, 12, 3.5],
      [2700, 8, 3],
    ],
    band: [260, 5200],
    hoarse: 900,
    swell: 0.03,
    shape: [0.6, 1, 0.42, 1, 0.42, 0.95, 0.38, 0.8, 0.3, 0.5, 0.15],
  },
  duck: {
    formants: [
      [1150, 18, 4],
      [2350, 13, 4],
    ],
    band: [380, 4800],
    hoarse: 1800,
    shake: [58, 120],
    swell: 0.007,
    shape: [0.9, 1, 0.8, 0.35],
  },
  pig: {
    formants: [
      [[420, 1000, 1500, 1100], 17, 3],
      [2300, 9, 3],
    ],
    band: [150, 3600],
    hoarse: 3000,
    shake: [34, 260],
    swell: 0.015,
    shape: [0.5, 1, 0.9, 0.3],
  },
  bees: {
    formants: [
      [480, 9, 2],
      [1500, 8, 2],
    ],
    band: [260, 2600],
    hoarse: 500,
    shake: [27, 35],
    swell: 0.2,
    shape: [0.5, 0.9, 0.7, 1, 0.8, 1, 0.6, 0.3],
  },
  dog: {
    formants: [
      [640, 14, 2.5],
      [1350, 13, 3],
      [2700, 6, 3],
    ],
    band: [220, 4400],
    hoarse: 900,
    swell: 0.008,
    shape: [0.8, 1, 0.55, 0.15],
  },
  // a fiddle has a voice as well: its belly is the mouth
  fiddle: {
    formants: [
      [290, 4, 2.5],
      [500, 3, 2],
      [1150, 4, 2],
      [2700, 11, 1.3],
    ],
    band: [300, 4000],
    hoarse: 110,
    swell: 0.025,
    shape: [0.85, 1, 0.92, 0.85, 0.75, 0.45],
  },
  // the tractor's engine at such a speed that its strokes become a growl, its horn, and its brakes
  engine: {
    formants: [
      [190, 6, 2],
      [480, 12, 2],
      [1100, 12, 2],
    ],
    band: [120, 3000],
    hoarse: 1300,
    swell: 0.02,
  },
  horn: {
    formants: [
      [800, 13, 3],
      [1600, 12, 4],
      [2700, 6, 3],
    ],
    band: [300, 4200],
    hoarse: 250,
    swell: 0.012,
    shape: [0.8, 1, 1, 0.9, 0.7],
  },
  brakes: {
    formants: [[3300, 8, 3]],
    band: [1100, 6500],
    hoarse: 260,
    shake: [47, 45],
    swell: 0.05,
    shape: [0.5, 1, 0.9, 0.8, 0.5],
  },
};

/** Somebody says something: its pitch goes along these points. */
const says = (who, start, dur, gain, pitch, more) => ({
  ...{ voice: "throat", ...THROATS[who], start, dur, gain, pitch },
  ...more,
});
/** The same points, so many times as high. */
const raised = (pitch, high) => pitch.map((hz) => hz * high);

const caw = (start, dur, pitch) => says("crow", start, dur, 0.034, pitch);
/** A hen that is content: short, and up at the end. */
const cluck = (start, gain, high = 1, pan) =>
  says("hen", start, 0.075, gain, raised([280, 350, 450], high), { shape: [1, 0.7, 0.25], pan });
/** … and one that has laid an egg, or that has been disturbed. */
const cackle = (start, gain, high = 1, pan) =>
  says("hen", start, 0.34, gain, raised([400, 620, 730, 700, 600, 470], high), {
    ...{ swell: 0.015, shape: [0.6, 1, 0.9, 0.65, 0.3], pan },
  });
const moo = (start, dur, gain, high = 1) =>
  says("cow", start, dur, gain, raised([104, 138, 158, 162, 158, 146, 122], high));
const baa = (start, gain) => says("sheep", start, 0.56, gain, [270, 330, 322, 326, 316, 318, 306, 300, 280, 262]);
const quack = (start, gain, high = 1) => says("duck", start, 0.15, gain, raised([235, 262, 240, 196], high));
const oink = (start, gain) => [
  says("pig", start, 0.17, gain, [105, 150, 200, 165]),
  air(start + 0.01, 0.14, gain * 0.9, [700, 1700], { q: 1.6, swell: 0.03 }),
];
const woof = (start, gain, high = 1, pan) =>
  says("dog", start, 0.13, gain, raised([260, 430, 390, 230], high), { pan });
/**
 * A rooster crows: two short syllables, one that is `held` for as long as he can (s), and one that falls. The smaller
 * he is, the higher his voice.
 */
const cockcrow = (start, gain, { held = 0.42, high = 1 } = {}) => [
  says("rooster", start, 0.12, gain * 0.65, raised([380, 560, 590, 540], high), { shape: [0.7, 1, 0.8] }),
  says("rooster", start + 0.135, 0.11, gain * 0.73, raised([480, 660, 680, 620], high), { shape: [0.8, 1, 0.8] }),
  says("rooster", start + 0.265, held, gain, raised([560, 900, 975, 988, 985, 970, 950], high), {
    ...{ shape: [0.6, 0.9, 1, 1, 0.95, 0.8], shake: [6.5, 30] },
  }),
  says("rooster", start + 0.255 + held, 0.36, gain * 0.9, raised([930, 890, 800, 690, 580, 480, 410], high), {
    shape: [0.9, 1, 0.85, 0.6, 0.35, 0.15],
  }),
];
/** A fiddle: the finger slides into every note, and on a long one it trembles. */
const bow = (freq, start, dur, gain, pan) =>
  says("fiddle", start, dur, gain, raised([0.985, ...times(Math.max(2, Math.round(dur / 0.045)), () => 1)], freq), {
    ...{ pan, ...(dur > 0.3 && { shake: [5.6, 16] }) },
  });
/** One syllable of a bird, from tone to tone. */
const tweet = (start, freq, to, gain, pan, dur = 0.07) => ({
  ...{ freq, to, start, dur, gain, swell: 0.012, hold: dur * 0.4, pan },
});

/* ---- everything else ---- */

/** Something is struck or plucked. */
const strike = (of, freq, start, gain, dur = 0.5, more) => ({ voice: "struck", of, freq, start, gain, dur, ...more });
/** Strings plucked one after another, `step` seconds apart. */
const pluck = (names, step, dur, gain, start = 0) =>
  names.map((n, i) => strike("string", noteHz(n), start + i * step, gain, dur));

/** Noise through a filter that lets a band around `freq` pass (a list: it goes from one to the next). */
function air(start, dur, gain, freq, more) {
  return { voice: "noise", filter: "bandpass", start, dur, gain, freq, q: 1, ...more };
}
/** The dull version of it: earth, hay, mud. */
const puff = (start, dur, gain, freq, more) =>
  air(start, dur, gain, freq, { filter: "lowpass", swell: 0.004, ...more });
/** A gust that comes and goes, and gets from here to there. */
const gust = (start, dur, gain, freq, pan, q = 1.4) =>
  air(start, dur, gain, freq, { q, swell: 0.05, shape: [0.12, 0.35, 0.8, 1, 0.7, 0.3, 0.1], pan });
/** Leaves whirl by, more than twenty rustles of them in a second. */
const leaves = (start, dur, gain, pan) =>
  [3200, 5400].map((freq, k) => {
    const n = Math.round(dur * (20 + k * 5));
    const most = (i) => (0.25 + 0.75 * dice(i, k)) * (0.2 + 0.8 * Math.sin(((i + 0.5) / n) * Math.PI));
    return air(start, dur, gain * (1 - k * 0.3), [freq, freq * 1.2, freq * 0.9], {
      ...{ q: 1.3, shape: times(n, (i) => [0.04, most(i)]).flat(), pan },
    });
  });

/** A drop: the bubble that it makes under water sings upwards. */
const drop = (start, freq, gain, pan) => ({
  ...{ freq, to: freq * 2.1, start, dur: 0.07, gain, swell: 0.004, hold: 0.012, pan },
});
/** Something small bursts open. */
const pop = (start, freq, gain, pan) => ({
  ...{ type: "triangle", freq, to: freq * 1.7, start, dur: 0.032, gain, swell: 0.002, hold: 0.006, pan },
});
/** A slide whistle: something flies up, or comes down. */
const whistle = (start, dur, from, to, gain, shape) => ({
  ...{ voice: "flute", freq: noteHz(from), to: noteHz(to), start, dur, gain, shape },
});
/** Something heavy lands. */
const thump = (start, dur, gain, freq, to) => ({ type: "triangle", freq, to, start, dur, gain, swell: 0.004 });

function times(n, make) {
  return Array.from({ length: n }, (_, i) => make(i));
}
/** By chance between 0 and 1, but always the same for the same `i`. */
function dice(i, k = 0) {
  const v = Math.sin(i * 127.1 + k * 311.7 + 7) * 43758.5453;
  return v - Math.floor(v);
}

/* ---- the dance ---- */

/**
 * The melody of the evening, written like the carols in data/carols.js: a country dance with four beats in a bar. Below
 * it goes a second voice in the same rhythm, and a bass that walks from one chord to the next. There is a chord for
 * every half of a bar.
 */
export const DANCE = {
  tune: `G4 D5 D5:.5 C5:.5 B4 | A4 C5 C5:.5 B4:.5 A4 | B4:.5 C5:.5 D5 G5 D5 | E5 C5 D5:2 |
         G5 D5 D5:.5 C5:.5 B4 | A4 F5 F5:.5 E5:.5 C5 | B4:.5 C5:.5 D5 E5:.5 D5:.5 A4 | G4 B4:.5 D5:.5 G5:2`,
  second: `D4 B4 B4:.5 A4:.5 G4 | F4 A4 A4:.5 G4:.5 F4 | G4:.5 A4:.5 B4 D5 B4 | C5 G4 A4:2 |
           D5 B4 B4:.5 A4:.5 G4 | F4 C5 C5:.5 C5:.5 A4 | G4:.5 A4:.5 B4 C5:.5 A4:.5 F#4 | D4 G4:.5 B4:.5 B4:2`,
  bass: `G2:2 D3:2 | F2:2 C3 A2 | G2:2 B2:2 | C3:2 D3 F#2 |
         G2:2 D3 G2 | F2 A2 C3 A2 | G2 B2 D3 F#2 | G2 D3 G2:2`,
  chords: "G G F F G G C D G G F F G D G G",
};

/** So many ticks are in a beat; a note between two beats comes one of them late. */
const FINE = 14;

/** What the guitar strums. */
const CHORDS = {
  G: ["B3", "D4", "G4"],
  F: ["A3", "C4", "F4"],
  C: ["G3", "C4", "E4"],
  D: ["A3", "C4", "F#4"],
};

/**
 * `n` bars of the dance, from bar `from` on (0-based), played from the moment `start` to the moment `end`: the notes of
 * every part, the chords, and how long a beat takes.
 */
function bars(from, n, start, end) {
  const beat = (end - start) / (n * 4);
  const part = (name) => {
    let at = 0;
    return parseBars(DANCE[name])
      .slice(from, from + n)
      .flat()
      .map(({ note, beats }) => {
        const on = at % 4;
        // the short notes between the beats come a touch late: that's what makes people hop
        const begins = start + (at + (on % 1 ? 1 / FINE : 0)) * beat;
        at += beats;
        return { freq: noteHz(note), start: begins, dur: start + at * beat - begins, on };
      });
  };
  const chords = DANCE.chords.split(" ").slice(from * 2, (from + n) * 2);
  const halves = chords.map((name, i) => ({ chord: CHORDS[name], start: start + i * 2 * beat }));
  return { beat, halves, tune: part("tune"), second: part("second"), bass: part("bass") };
}
/** The same without the last half of a bar, for an ending of its own. */
const open = ({ beat, ...parts }) => ({
  beat,
  ...Object.fromEntries(Object.entries(parts).map(([name, part]) => [name, part.slice(0, -1)])),
});

/** The first beat of a bar counts most, then the third; what lies between the beats is played in passing. */
const accent = ({ on }) => (on === 0 ? 1 : on === 2 ? 0.88 : on % 1 ? 0.66 : 0.76);

/** A string that trembles: it is plucked again and again, sixteen times a second, and may get louder meanwhile. */
const tremolo = (freq, start, dur, gain, end = gain) => {
  const n = Math.round(dur * 16);
  return times(n, (i) => strike("string", freq, start + (i * dur) / n, gain + ((end - gain) * i) / n, 0.1));
};

/** The melody on strings, which tremble on a long note … */
const strings = ({ tune }, gain) =>
  tune.flatMap((n) => [
    strike("string", n.freq, n.start, gain * accent(n), Math.max(0.2, n.dur * 1.5)),
    ...(n.dur > 0.36 ? tremolo(n.freq, n.start + 0.12, n.dur - 0.12, gain * 0.4) : []),
  ]);
/**
 * A fiddler plays a whole line without letting go: the bow turns round for every note, the finger slides, and what is
 * long trembles. (This way it is one voice, and not one for each note: every voice costs the computer something.)
 */
function fiddler(notes, beat, gain, pan) {
  const tick = beat / FINE;
  const { start } = notes[0];
  const dur = notes.at(-1).start + notes.at(-1).dur - start;
  /** What is to be said about every tick, going by the note that is on then, and for how long it has been. */
  const line = (say) =>
    times(Math.round(dur / tick) + 1, (i) => {
      const at = start + i * tick;
      const note = notes.findLast((n) => n.start < at + tick / 2);
      return say(note, at - note.start);
    });
  const trembles = (s) => 2 ** ((16 / 1200) * Math.sin(2 * Math.PI * 5.6 * Math.max(0, s - 0.1)));
  const pitch = line((n, s) => n.freq * (s < tick / 2 ? 0.985 : n.dur > 0.3 ? trembles(s) : 1));
  const loud = line((n, s) => accent(n) * (s < tick / 2 ? 0.3 : s > n.dur - tick * 1.5 ? 0.6 : 1 - (0.2 * s) / n.dur));
  return says("fiddle", start, dur, gain, pitch, { swell: tick, shape: loud.slice(1, -1), pan });
}
/** … on two fiddles, one for each voice … */
const fiddles = ({ tune, second, beat }, gain) => [
  fiddler(tune, beat, gain, -0.3),
  fiddler(second, beat, gain * 0.7, 0.3),
];
/** … on a flute, an octave higher … */
const fluted = ({ tune }, gain) =>
  tune.map((n) => ({
    ...{ voice: "flute", freq: n.freq * 2, start: n.start, dur: Math.max(0.1, n.dur * 0.9), gain: gain * accent(n) },
  }));
/** … and by the brass far away: in two voices, and only what is on the beat. */
const brass = ({ tune, second }, gain) =>
  [tune, second].flatMap((part, i) =>
    part.filter((n) => n.on % 1 === 0).map((n) => horn(n.freq, n.start, n.dur, gain * (1 - i * 0.2) * accent(n))),
  );
const horn = (freq, start, dur, gain) => ({
  ...{ voice: "horn", freq, start, dur: Math.max(0.15, dur * 0.85), gain, far: true },
});
/** The bass is plucked … */
const basses = ({ bass, beat }, gain) =>
  bass.map((n) => strike("bass", n.freq, n.start, gain * accent(n), Math.min(n.dur, beat * 1.5)));
/** … and blown, with round cheeks … */
const tuba = (freq, start, dur, gain) => ({
  ...{ voice: "horn", freq, start, dur: Math.max(0.15, dur * 0.85), gain, bright: 12 },
});
const tubas = ({ bass, beat }, gain) =>
  bass.map((n) => tuba(n.freq, n.start, Math.min(n.dur, beat * 1.3), gain * accent(n)));
/** … the chords come on two and four … */
const guitars = ({ halves, beat }, gain) =>
  halves.flatMap(({ chord, start }) =>
    chord.map((n, i) => strike("guitar", noteHz(n), start + beat + i * 0.007, gain, beat * 0.85)),
  );
/** … where some people clap as well … */
const claps = ({ halves, beat }, gain) => halves.map(({ start }, i) => clap(start + beat, gain, i % 2 ? 0.5 : -0.5));
const clap = (start, gain, pan) => air(start, 0.09, gain, 1250, { swell: 0.002, shape: [1, 0.3, 0.7, 0.25, 0.1], pan });
/** … thimbles run up and down the ribs of a washboard, all the time … */
const washboard = ({ halves, beat }, gain) => {
  const half = new Array(FINE * 2).fill(0.002);
  [0.45, 0.6, 1, 0.6].forEach((loud, i) =>
    [1, 0.25, 0.6, 0.1].forEach((rib, k) => (half[(i * FINE) / 2 + (i % 2) + k] = loud * rib)),
  );
  return air(halves[0].start, halves.length * 2 * beat, gain, 3600, {
    ...{ swell: 0.002, shape: halves.flatMap(() => half), pan: 0.4 },
  });
};
/** … and two blocks of wood go clip-clop. */
const blocks = ({ halves, beat }, gain) =>
  halves.flatMap(({ start }) =>
    ["G5", "D5"].map((n, i) => strike("wood", noteHz(n), start + i * beat, gain * (1 - i * 0.2), 0.12, { pan: -0.4 })),
  );

/** The chords of an ending, from the bass upwards. */
const HOME = ["G2", "G3", "D4", "G4", "B4", "D5", "G5"];
const LEADS_HOME = ["D3", "A3", "D4", "F#4", "A4", "C5", "F#5"];
/** One chord for everybody. */
const tutti = (start, gain, dur, [low, ...high] = HOME) => [
  strike("bass", noteHz(low), start, gain * 1.1, dur),
  tuba(noteHz(low), start, dur, gain * 0.38),
  ...pluck(high, Math.min(0.011, dur * 0.03), dur, gain, start),
  ...high.slice(2, 5).map((n) => horn(noteHz(n), start, dur * 0.8, gain * 0.25)),
  bow(noteHz(high.at(-1)), start, dur * 0.95, gain * 0.35, -0.3),
  bow(noteHz(high.at(-3)), start, dur * 0.95, gain * 0.25, 0.3),
];
/** How a village band ends: bum, bum, and on the next beat they all stamp their feet. */
const ending = (start, beat, gain) => [
  ...tutti(start, gain, beat * 0.95),
  ...tutti(start + beat, gain * 0.9, beat * 0.95, LEADS_HOME),
  ...tutti(start + beat * 2, gain * 1.15, 0.5),
  thump(start + beat * 2, 0.14, gain * 2, 150, 58),
  ...[0, 1, 2].map((i) => clap(start + beat * i, gain * 3.4, 0.5 - i * 0.5)),
];

/* ---- the ride to the first round ---- */

/**
 * The timetable of the ride, in seconds, with the same names as in `TIMES` (farm/rideRoad.js). Whoever moves something
 * there moves it here as well: the music and all noises go by these numbers. And because we drive to the right, all that
 * stands beside the road comes from the right, and is gone on the left.
 *
 *    0.1  1.1  2.1   the cowbell counts down
 *    0.5  1.4        the tractor coughs …
 *    0.9 – 2.6       everybody jumps into the hay
 *    2.2             … and starts, and chugs faster and faster
 *    3.0             it blows its horn, and off we go: two bars of the dance for every season
 *    3.1  3.3        the dog can't believe it
 *    3.0 – 4.7       spring, on strings; birds
 *    4.3 – 5.8       we pass the hives
 *    4.7 – 6.2       summer: a flute and a bass join in
 *    5.4 – 6.9       a wind, and behind it the leaves are coming down
 *    6.2 – 7.7       autumn: the whole band
 *    7.7 – 9.3       winter: uphill, half as fast, and on bells; twice the wheels slip
 *    9.3 – 10.6      we jump: the dance holds its breath, and everything hangs in the air
 *   10.6             we land: a bump, the last bar of the dance, and the hens are beside themselves
 *   10.9 – 11.5      the brakes
 *   11.3             a bag of seeds whistles up into the air, and the strings can hardly wait
 *   12.0             we are there. What comes down again is the first round (`sow`)
 */
export const RIDE = {
  countdown: [0.1, 1.1, 2.1],
  coughs: [0.5, 1.4],
  hay: [0.9, 1.325, 1.75, 2.175, 2.6],
  engine: 2.2,
  go: COUNT,
  barks: [3.08, 3.3],
  bees: 4.25,
  summer: 4.7,
  wind: 5.35,
  autumn: 6.2,
  winter: 7.7,
  slips: [8.32, 8.82],
  jump: 9.3,
  land: 10.6,
  brake: [10.9, 11.5],
  seeds: 11.3,
  end: LAUNCH,
};

/** One stroke of the engine. */
const chug = (start, gain, hz = 78) => strike("engine", hz, start, gain, 0.12);
/** The strokes between two moments: every `a` seconds at first, and every `b` at the end. */
function strokes(from, to, a, b) {
  const out = [];
  for (let at = from; at < to - Math.min(a, b) / 2; at += a + (b - a) * ((at - from) / (to - from))) out.push(at);
  return out;
}

function ride() {
  const { countdown, coughs, hay, engine, go, barks, bees, summer, wind, autumn, winter } = RIDE;
  const { slips, jump, land, brake, seeds, end } = RIDE;
  const inSpring = bars(0, 2, go, summer);
  const inSummer = bars(2, 2, summer, autumn);
  const inAutumn = bars(4, 2, autumn, winter);
  const inWinter = bars(6, 1, winter, jump);
  const aloft = land - jump;
  const home = bars(7, 1, land, land + 0.8);
  return [
    ...countdown.map((start, i) => strike("cowbell", noteHz("D5"), start, 0.2 + i * 0.03, 0.5)),
    // it doesn't want to: once it runs out of breath, and once there is a bang
    ...[0, 0.12, 0.27].map((at, i) => chug(coughs[0] + at, 0.19 - i * 0.04, 74 - i * 7)),
    air(coughs[0] + 0.3, 0.3, 0.13, [1300, 500], { swell: 0.05, shape: [0.6, 1, 0.5] }),
    ...[0, 0.1, 0.21, 0.35].map((at, i) => chug(coughs[1] + at, 0.19 - i * 0.025, 78 - i * 5)),
    puff(coughs[1] + 0.5, 0.12, 0.3, [2000, 300]),
    thump(coughs[1] + 0.5, 0.12, 0.1, 170, 62),
    ...hay.flatMap((at, i) => [
      puff(at, 0.1, 0.09, [520, 180], { pan: i * 0.12 - 0.5 }),
      air(at, 0.2, 0.05, [2300 + dice(i, 14) * 900, 1500], {
        ...{ q: 0.8, swell: 0.008, shape: [1, 0.35, 0.6, 0.2, 0.3], pan: i * 0.12 - 0.5 },
      }),
    ]),
    // it does, faster and faster, and then twice on every beat of the dance
    ...strokes(engine, go - 0.02, 0.2, 0.1).map((at, i) => chug(at, 0.17, 66 + i * 2)),
    ...[inSpring, inSummer, inAutumn].flatMap(({ beat, halves }, season) =>
      times(16, (i) => chug(halves[0].start + (i * beat) / 2, i % 2 ? 0.045 : 0.085, 78 + season * 3)),
    ),
    says("horn", go, 0.09, 0.052, raised([0.94, 1, 1, 0.95], noteHz("G4"))),
    says("horn", go + 0.13, 0.24, 0.052, raised([0.94, 1, 1, 0.99, 0.95], noteHz("G4"))),
    ...barks.map((at, i) => woof(at, 0.045, 1 + i * 0.08, -0.8)),
    ...tutti(go, 0.05, 0.4),

    ...strings(inSpring, 0.135),
    ...guitars(inSpring, 0.042),
    ...[0.32, 0.4, 0.48, 0.98, 1.05, 1.12, 1.19].map((at, i) =>
      tweet(go + at, 3100 + (i % 3) * 420, 4300 - (i % 2) * 700, 0.024, i < 3 ? -0.6 : 0.5),
    ),

    ...strings(inSummer, 0.13),
    ...fluted(inSummer, 0.045),
    ...basses(inSummer, 0.15),
    ...guitars(inSummer, 0.055),
    says("bees", bees, 1.5, 0.03, [205, 238, 222, 250, 226, 244, 215, 232, 205], { pan: [0.9, -0.9] }),

    ...brass(inAutumn, 0.037),
    ...fiddles(inAutumn, 0.039),
    ...strings(inAutumn, 0.088),
    ...basses(inAutumn, 0.115),
    ...tubas(inAutumn, 0.032),
    ...guitars(inAutumn, 0.044),
    gust(wind, 1.55, 0.18, [300, 520, 900, 640], [0.9, -0.9]),
    ...leaves(autumn - 0.5, 2.2, 0.063, [0.8, -0.6]),

    ...inWinter.tune.flatMap((n) => [
      strike("chime", n.freq * 2, n.start, 0.092 * accent(n), Math.max(0.35, n.dur * 1.6)),
      strike("cowbell", n.freq, n.start, 0.027 * accent(n), 0.4),
    ]),
    ...inWinter.second.map((n) => strike("chime", n.freq * 2, n.start, 0.046 * accent(n), Math.max(0.35, n.dur * 1.6))),
    ...basses(inWinter, 0.117),
    gust(winter, 1.7, 0.09, [700, 900, 500], [0.6, -0.4]),
    ...strokes(winter, jump - 0.05, 0.12, 0.21).map((at, i) => chug(at, 0.107, 80 - i * 1.6)),
    ...slips.flatMap((at) => [
      says("engine", at, 0.36, 0.04, [28, 52, 60, 34], { shape: [0.6, 1, 0.8, 0.3] }),
      air(at, 0.32, 0.053, [1800, 3800], { swell: 0.05, shape: [0.5, 1, 0.6] }),
    ]),

    // up in the air, where the engine has nothing to pull
    air(jump - 0.1, 0.6, 0.155, [400, 2600], { swell: 0.2, shape: [1, 0.7, 0.3] }),
    says("engine", jump, aloft - 0.2, 0.036, [16, 44, 58, 62, 56, 42, 28], { shape: [0.9, 1, 0.75, 0.55, 0.4, 0.25] }),
    ...pluck(["D4", "F#4", "A4", "D5", "E5", "F#5", "A5", "D6"], 0.032, 1.1, 0.085, jump),
    { voice: "flute", freq: noteHz("A5"), start: jump + 0.1, dur: aloft - 0.18, gain: 0.045 },
    ...["D4", "A4", "E5"].map((n) => horn(noteHz(n), jump + 0.1, aloft, 0.023)),
    ...times(11, (i) =>
      strike("chime", noteHz(["D6", "A6", "E6", "F#6", "D7", "B6"][(i * 5) % 6]), jump + 0.22 + i * 0.085, 0.046, 0.6, {
        pan: dice(i, 3) * 1.6 - 0.8,
      }),
    ),
    whistle(land - 0.3, 0.3, "G6", "G4", 0.03, [0.6, 1]),

    // and down: a bump and a smaller one, and all the boards rattle
    thump(land, 0.28, 0.24, 130, 46),
    puff(land, 0.22, 0.3, [1500, 200]),
    thump(land + 0.25, 0.18, 0.12, 112, 52),
    ...[0.03, 0.07, 0.12, 0.16, 0.25, 0.29].map((at, i) =>
      strike("wood", 300 + dice(i, 1) * 420, land + at, 0.1 - i * 0.008, 0.12, { pan: dice(i, 2) * 1.6 - 0.8 }),
    ),
    ...strings(open(home), 0.13),
    ...fiddles(open(home), 0.032),
    ...basses(open(home), 0.14),
    ...tubas(open(home), 0.032),
    ...tutti(home.halves[1].start, 0.056, 0.75),
    cackle(land + 0.07, 0.027, 1.05, -0.7),
    cluck(land + 0.13, 0.025, 1.2, 0.6),
    cluck(land + 0.23, 0.025, 1.25, 0.6),
    cackle(land + 0.33, 0.026, 1.22, 0.7),
    cluck(land + 0.52, 0.025, 0.95, -0.5),
    cluck(land + 0.62, 0.024, 1, -0.4),
    cluck(land + 0.98, 0.022, 1.05, 0.1),
    says("brakes", brake[0], brake[1] - brake[0], 0.016, [1500, 1720, 1690, 1640, 1500, 1200]),
    ...strokes(brake[0], brake[1] + 0.2, 0.11, 0.2).map((at, i) => chug(at, 0.09 - i * 0.01, 78 - i * 3)),
    whistle(seeds, end - seeds, "D5", "A6", 0.045, [0.8, 1, 1, 0.7, 0.35]),
    ...["D5", "A5"].flatMap((n) => tremolo(noteHz(n), seeds + 0.1, end - seeds - 0.14, 0.015, 0.075)),
  ];
}

/* ---- the sequences ---- */

/** The prize for the fastest finger (farm/firstEngine.js): when its rooster flies up, stands on it, and crows. */
export const PRIZE = { flies: 0.1, lands: 0.56, crows: 0.74 };

/** The beginning of the dance, for a round that is over: two quick bars and the last chord. */
const REFRAIN = 1.48;
const refrain = bars(0, 2, 0, REFRAIN);
const overture = [
  ...strings(refrain, 0.092),
  ...fiddles(refrain, 0.028),
  ...basses(refrain, 0.078),
  ...tubas(refrain, 0.026),
  ...guitars(refrain, 0.034),
  washboard(refrain, 0.13),
  ...tutti(REFRAIN, 0.046, 0.7),
];
/** All of it, for the end of the evening: how long a beat takes, and when the last one comes. */
const BEAT = 0.2;
const LAST = BEAT * 32;
const festival = {
  all: open(bars(0, 8, 0, LAST)),
  small: bars(0, 4, 0, LAST / 2),
  flute: open(bars(2, 6, LAST / 4, LAST)),
  full: open(bars(4, 4, LAST / 2, LAST)),
};

export const FARM_SEQUENCES = {
  // Knock on wood.
  select: ["A5", "B5", "G5"].map((n) => [strike("wood", noteHz(n), 0, 0.16, 0.12)]),
  // A seed falls into a tin, and hops. Several of them one after the other are a little tune.
  coin: [
    ["D6", "F#6", "G6", "B6"],
    ["E6", "A6", "A6", "D7"],
    ["G6", "B6", "B6", "D7"],
  ].map(([first, itsTin, second, bigger]) => [
    strike("tin", noteHz(itsTin), 0, 0.08, 0.2),
    strike("chime", noteHz(first), 0, 0.05, 0.2),
    strike("tin", noteHz(bigger), 0.085, 0.1, 0.3),
    strike("chime", noteHz(second), 0.085, 0.1, 0.5),
    strike("tin", noteHz("D7"), 0.15, 0.035, 0.2),
    strike("tin", noteHz("E7"), 0.19, 0.018, 0.2),
  ]),
  levelup: [
    ...pluck(["G4", "A4", "B4", "D5", "E5"], 0.06, 0.24, 0.095),
    ...pluck(["G5", "B5"], 0.012, 0.6, 0.107, 0.3),
  ],
  // Two shutters fly open, and in comes the light.
  reveal: [
    strike("wood", noteHz("D5"), 0, 0.14, 0.12, { pan: -0.4 }),
    strike("wood", noteHz("E5"), 0.06, 0.17, 0.12, { pan: 0.4 }),
    ...pluck(["G4", "D5", "G5", "B5"], 0.018, 0.65, 0.118, 0.1),
  ],
  // There are three ways up there, but it always is the same place, and the same little bell.
  correct: [
    ["D5", "E5", "G5"],
    ["B4", "D5", "G5"],
    ["E5", "D5", "G5"],
  ].map((way) => [
    ...pluck(way, 0.075, 0.4, 0.135),
    ...["G3", "D4", "G4"].map((n, i) => strike("guitar", noteHz(n), 0.225 + i * 0.007, 0.055, 0.6)),
    strike("string", noteHz("B5"), 0.225, 0.145, 0.7),
    strike("chime", noteHz("D7"), 0.3, 0.06, 0.6),
  ]),
  // The crow has seen it. It doesn't always say the same about it.
  wrong: [
    [caw(0, 0.2, [430, 540, 560, 530, 460]), caw(0.25, 0.33, [420, 520, 510, 450, 360])],
    [caw(0, 0.42, [400, 530, 550, 510, 440, 340])],
    [caw(0, 0.13, [450, 560, 520]), caw(0.17, 0.13, [450, 560, 520]), caw(0.35, 0.3, [420, 510, 490, 430, 340])],
  ],
  // The bell on the barn, by hand.
  timeup: times(4, (i) => strike("barnbell", noteHz("D5"), i * 0.27, i % 2 ? 0.17 : 0.21, i === 3 ? 1.5 : 0.6)),
  // A cow turns its head. There are several of them, and each has a bell of its own.
  buzz: [
    ["D5", 0.35],
    ["G5", 0.39],
    ["E5", 0.37],
  ].map(([n, gain]) => [
    strike("cowbell", noteHz(n), 0, gain, 0.5),
    strike("cowbell", noteHz(n), 0.13, gain * 0.78, 0.5),
    strike("cowbell", noteHz(n), 0.3, gain * 0.25, 0.5),
  ]),
  // This phone was the first. That has to be heard at once, because now somebody has to say the answer. The rooster
  // still has to get up there before he can tell the whole valley.
  first: [
    ...pluck(["D5", "G5"], 0.07, 0.4, 0.13),
    strike("chime", noteHz("D7"), 0.07, 0.06, 0.5),
    ...times(5, (i) => puff(PRIZE.flies + i * 0.09, 0.07, 0.17 - i * 0.015, [1700, 500], { swell: 0.02 })),
    thump(PRIZE.lands, 0.06, 0.07, 210, 120),
    ...cockcrow(PRIZE.crows, 0.052),
  ],
  // The animals on the meadow hop, and one of them says something.
  toy: [
    [cluck(0.1, 0.022), cluck(0.19, 0.022, 1.06), cackle(0.29, 0.019)],
    [baa(0.09, 0.019)],
    [quack(0.1, 0.021), quack(0.27, 0.018, 0.95)],
    [...oink(0.1, 0.024), ...oink(0.33, 0.02)],
    [moo(0.08, 0.6, 0.019, 1.2)],
  ].map((words) => [strike("string", 196, 0, 0.045, 0.14, { to: 392 }), ...words]),
  // A fish on the hook …
  zap: [1, 1.19, 0.89].map((high) => [
    drop(0, 330 * high, 0.055),
    air(0.02, 0.11, 0.06, [900, 3200], { swell: 0.01, shape: [0.6, 1, 0.4] }),
    drop(0.07, 620 * high, 0.035),
  ]),
  // … a stone that breaks …
  shatter: [1, 0.87, 1.12].map((high) => [
    strike("stone", 640 * high, 0, 0.1, 0.12),
    ...[0.045, 0.075, 0.12, 0.15].map((at, i) =>
      strike("stone", (1200 + dice(i, 3) * 900) * high, at, 0.042 - i * 0.007, 0.06),
    ),
  ]),
  // … and something that lands in the mud, which doesn't want to let go of it.
  thud: [1, 0.9, 1.11].map((high) => [
    thump(0, 0.12, 0.12, 190 * high, 64),
    puff(0, 0.1, 0.2, [1500 * high, 300]),
    air(0.05, 0.09, 0.06, [500, 1500], { q: 3, swell: 0.02, shape: [0.5, 1, 0.5] }),
    { freq: 260 * high, to: 680 * high, start: 0.09, dur: 0.05, gain: 0.035, swell: 0.01 },
  ]),
  moo: [[moo(0, 0.75, 0.02)], [moo(0, 0.62, 0.021, 1.18)]],
  // The game is over, and the small rooster behind the crate crows, for as long as his beak is open
  // (farm/games/crateLife.js).
  cockcrow: cockcrow(0, 0.028, { held: 0.315, high: 1.12 }),
  // A lark goes up.
  sparkle: [
    ...["D6", "G6", "B6", "D7"].map((n, i) => strike("chime", noteHz(n), i * 0.06, 0.065, 0.5)),
    ...times(6, (i) => tweet(0.2 + i * 0.075, 2700 + i * 130, 3700 + i * 180, 0.028, i % 2 ? 0.3 : -0.3, 0.06)),
  ],
  // Somebody on the other side of the valley has heard it.
  fanfare: [cockcrow(REFRAIN + 0.2, 0.016), [moo(REFRAIN + 0.25, 0.8, 0.025)], [baa(REFRAIN + 0.25, 0.021)]].map(
    (answer) => [...overture, ...answer.map((step) => ({ ...step, far: true }))],
  ),
  // The strings begin, a flute joins in, and then the whole village. And the last word …
  win: [
    ...strings(festival.small, 0.105),
    ...strings(festival.full, 0.09),
    ...basses(festival.all, 0.095),
    ...guitars(festival.all, 0.038),
    ...blocks(festival.small, 0.08),
    ...fluted(festival.flute, 0.035),
    ...fiddles(festival.full, 0.03),
    ...tubas(festival.full, 0.027),
    ...brass(festival.full, 0.022),
    ...claps(festival.full, 0.16),
    washboard(festival.full, 0.12),
    ...ending(LAST - BEAT * 2, BEAT, 0.06),
    moo(LAST + 0.45, 0.8, 0.027), // … is the cow's.
  ],
  launch: ride(),

  // The wind rises, sweeps through the valley and takes the leaves along: another season. It is to be heard where its
  // front is to be seen (farm/farmGust.js): that comes in from the left at 0.6 s, and is gone at 1.9 s.
  warp: [
    { ...gust(0, 1.57, 0.27, [260, 420, 700, 800, 520], [-1, -0.15]), shape: [0.14, 0.32, 0.55, 0.8, 1, 0.5, 0.15] },
    gust(0.73, 1.15, 0.34, [300, 620, 1100, 700], [-0.6, 0.7]),
    gust(1.14, 1, 0.25, [700, 900, 520, 260], [0.05, 1]),
    gust(0.4, 1.7, 0.24, [330, 480, 760, 820, 600, 420, 300], [-0.95, 0.95], 9), // it howls a little
    ...leaves(0.35, 1.8, 0.1, [-0.95, 0.95]),
  ],

  /**
   * How a round begins (farm/plantEngine.js), from the moment the seed has landed:
   *   0             it drops into the soil
   *   0.25 – 0.65   it is watered
   *   0.5 – 0.7     something stirs down there, and the earth crumbles
   *   0.7           the shoot breaks through
   *   0.7 0.88 1.04 the bud gets a size bigger …
   *   0.93          (the can is put down)
   *   1.2           … holds its breath …
   *   1.3           … and pops: `bloom`
   */
  sow: [
    thump(0, 0.13, 0.15, 190, 80),
    puff(0, 0.1, 0.13, [1500, 300]),
    ...times(9, (i) =>
      drop(0.27 + i * 0.041 + dice(i, 5) * 0.02, 430 + dice(i, 6) * 520, 0.05 + dice(i, 7) * 0.035, dice(i, 8) - 0.5),
    ),
    air(0.25, 0.44, 0.035, [2300, 3000], { swell: 0.05, shape: [0.5, 1, 1, 0.8, 0.4] }),
    puff(0.48, 0.23, 0.14, [420, 800], { swell: 0.02, shape: times(4, (i) => [0.45 + i * 0.18, 0.12]).flat() }),
    ...times(6, (i) => strike("stone", 1500 + dice(i, 12) * 1300, 0.49 + i * 0.036, 0.022 + i * 0.004, 0.05)),
    puff(0.7, 0.1, 0.16, [1100, 300]),
    strike("string", noteHz("G3"), 0.7, 0.1, 0.19, { to: noteHz("D4") }),
    strike("string", noteHz("C4"), 0.88, 0.115, 0.17, { to: noteHz("G4") }),
    strike("string", noteHz("F4"), 1.04, 0.13, 0.17, { to: noteHz("D5") }),
    strike("tin", noteHz("D5"), 0.93, 0.035, 0.18, { pan: 0.5 }),
    puff(0.93, 0.06, 0.05, [600, 200], { pan: 0.5 }),
  ],
  // Out jumps what the round is about, and lots of small things after it, like popcorn.
  bloom: [
    { type: "triangle", freq: 210, to: 980, dur: 0.08, gain: 0.2, swell: 0.003, hold: 0.015 },
    air(0, 0.035, 0.12, 1500, { swell: 0.002 }),
    ...pluck(["G4", "B4", "D5", "G5", "B5", "D6"], 0.036, 0.9, 0.075, 0.06),
    ...["G5", "A5", "B5"].map((n, i) => ({
      ...{ voice: "flute", freq: noteHz(n), start: 0.24 + i * 0.07, dur: i < 2 ? 0.07 : 0.42, gain: 0.035 + i * 0.005 },
    })),
    ...times(13, (i) =>
      pop(0.12 + i * 0.062 + dice(i, 9) * 0.035, 420 + dice(i, 10) * 560, 0.1 - i * 0.005, dice(i, 11) * 1.4 - 0.7),
    ),
  ],
};
