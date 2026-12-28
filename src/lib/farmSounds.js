/* ====================================================================
   FARM SOUNDS — what the Farm Edition sounds like
   --------------------------------------------------------------------
   Pure data: the sequences for playSound (sound.js), by kind. Plucked
   strings, wood, a flute, a brass band on the other side of the valley, and
   the animals. A kind can have several versions, which take turns: a list of
   sequences instead of a list of steps.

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
    hz: 540,
    partials: [
      [1, 1, 0.09],
      [1.48, 0.9, 0.08],
      [3, 0.75, 0.05],
      [4.44, 0.8, 0.045],
      [5, 0.55, 0.036],
      [7.4, 0.45, 0.024],
      [9.1, 0.3, 0.014],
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
/** A rooster crows: two short syllables, one that is held for as long as he can, and one that falls. */
const cockcrow = (start) => [
  says("rooster", start, 0.12, 0.034, [380, 560, 590, 540], { shape: [0.7, 1, 0.8] }),
  says("rooster", start + 0.135, 0.11, 0.038, [480, 660, 680, 620], { shape: [0.8, 1, 0.8] }),
  says("rooster", start + 0.265, 0.42, 0.052, [560, 860, 920, 935, 930, 915, 900], {
    ...{ shape: [0.6, 0.9, 1, 1, 0.95, 0.8], shake: [6.5, 30] },
  }),
  says("rooster", start + 0.675, 0.52, 0.047, [880, 850, 780, 690, 590, 500, 420], {
    shape: [0.9, 1, 0.85, 0.6, 0.35, 0.15],
  }),
];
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
/** Leaves whirl by from left to right, more than twenty rustles of them in a second. */
const leaves = (start, dur, gain) =>
  [3200, 5400].map((freq, k) => {
    const n = Math.round(dur * (20 + k * 5));
    const most = (i) => (0.25 + 0.75 * dice(i, k)) * (0.2 + 0.8 * Math.sin(((i + 0.5) / n) * Math.PI));
    return air(start, dur, gain * (1 - k * 0.3), [freq, freq * 1.2, freq * 0.9], {
      ...{ q: 1.3, shape: times(n, (i) => [0.04, most(i)]).flat(), pan: [-0.9, 0.9] },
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
 * The melody of the evening, written like the carols in data/carols.js: a country dance with four beats in a bar, and
 * with a chord for every half of it.
 */
export const DANCE = {
  tune: `G4 D5 D5:.5 C5:.5 B4 | A4 C5 C5:.5 B4:.5 A4 | B4:.5 C5:.5 D5 G5 D5 | E5 C5 D5:2 |
         G5 D5 D5:.5 C5:.5 B4 | A4 F5 F5:.5 E5:.5 C5 | B4:.5 C5:.5 D5 E5:.5 D5:.5 A4 | G4 B4:.5 D5:.5 G5:2`,
  chords: "G G F F G G C D G G F F G D G G",
};

/** The bass takes turns between the first two notes, and the rest of the band plays the others. */
const CHORDS = {
  G: ["G2", "D3", "B3", "D4", "G4"],
  F: ["F2", "C3", "A3", "C4", "F4"],
  C: ["C3", "G2", "G3", "C4", "E4"],
  D: ["D3", "A2", "A3", "C4", "F#4"],
};

/**
 * `n` bars of the dance, from bar `from` on (0-based), played from the moment `start` to the moment `end`: the notes of
 * the melody, the chords, and how long a beat takes.
 */
function bars(from, n, start, end) {
  const beat = (end - start) / (n * 4);
  const chords = DANCE.chords.split(" ").slice(from * 2, (from + n) * 2);
  let at = 0;
  const notes = parseBars(DANCE.tune)
    .slice(from, from + n)
    .flat()
    .map(({ note, beats }) => {
      const on = at % 4;
      // the short notes between the beats come a touch late: that's what makes people hop
      const begins = start + (at + (on % 1 ? 0.07 : 0)) * beat;
      const chord = CHORDS[chords[Math.floor(at / 2)]];
      at += beats;
      return { freq: noteHz(note), start: begins, dur: start + at * beat - begins, on, chord };
    });
  return { beat, notes, halves: chords.map((name, i) => ({ chord: CHORDS[name], start: start + i * 2 * beat })) };
}

/** The first beat of a bar counts most, then the third; what lies between the beats is played in passing. */
const accent = ({ on }) => (on === 0 ? 1 : on === 2 ? 0.88 : on % 1 ? 0.66 : 0.76);
/** The next lower note of the chord that sounds good below this one. */
const below = ({ freq, chord }) =>
  Math.max(...chord.flatMap((n) => [1, 2, 4].map((octave) => noteHz(n) * octave)).filter((hz) => hz < freq * 0.85));

/** The melody on strings … */
const strings = ({ notes }, gain) =>
  notes.map((n) => strike("string", n.freq, n.start, gain * accent(n), Math.max(0.2, n.dur * 1.5)));
/** … on a flute, an octave higher … */
const fluted = ({ notes }, gain) =>
  notes.map((n) => ({
    ...{ voice: "flute", freq: n.freq * 2, start: n.start, dur: Math.max(0.1, n.dur * 0.9), gain: gain * accent(n) },
  }));
/** … and by the brass band far away: in two parts, and only what is on the beat. */
const brass = ({ notes }, gain) =>
  notes
    .filter((n) => n.on % 1 === 0)
    .flatMap((n) => [
      horn(n.freq, n.start, n.dur, gain * accent(n)),
      horn(below(n), n.start, n.dur, gain * accent(n) * 0.8),
    ]);
const horn = (freq, start, dur, gain) => ({
  ...{ voice: "horn", freq, start, dur: Math.max(0.15, dur * 0.85), gain, far: true },
});
/** The bass on one and three … */
const basses = ({ halves, beat }, gain) =>
  halves.map(({ chord, start }, i) =>
    strike("bass", noteHz(chord[i % 2]), start, gain * (i % 2 ? 0.8 : 1), beat * 1.5),
  );
/** … the chords on two and four … */
const guitars = ({ halves, beat }, gain) =>
  halves.flatMap(({ chord, start }) =>
    chord.slice(2).map((n, i) => strike("guitar", noteHz(n), start + beat + i * 0.007, gain, beat * 0.85)),
  );
/** … where some people clap as well. */
const claps = ({ halves, beat }, gain) =>
  halves.map(({ start }, i) =>
    air(start + beat, 0.09, gain, 1250, { swell: 0.002, shape: [1, 0.3, 0.7, 0.25, 0.1], pan: i % 2 ? 0.5 : -0.5 }),
  );
/** The last chord: everybody. */
const tutti = (start, gain, dur) => [
  strike("bass", noteHz("G2"), start, gain * 1.3, dur),
  ...pluck(["G3", "D4", "G4", "B4", "D5", "G5"], 0.011, dur, gain, start),
  ...["G4", "B4", "D5"].map((n) => horn(noteHz(n), start, dur * 0.8, gain * 0.25)),
];

/* ---- the ride to the first round ---- */

/**
 * The timetable of the ride, in seconds, with the same names as in `TIMES` (farm/rideRoad.js). Whoever moves something
 * there moves it here as well: the music and all noises go by these numbers.
 *
 *    0.1  1.1  2.1   the cowbell counts down
 *    0.5  1.4        the tractor coughs …
 *    2.2             … and starts, and chugs faster and faster
 *    3.0             it blows its horn, and off we go: two bars of the dance for every season
 *    3.0 – 4.7       spring, on strings; birds
 *    4.7 – 6.2       summer: a flute and a bass join in; bees
 *    6.2 – 7.7       autumn: the brass band; a gust of leaves
 *    7.7 – 9.3       winter: uphill, half as fast, and on bells; twice the wheels slip
 *    9.3 – 10.6      we jump: the dance holds its breath, and everything hangs in the air
 *   10.6             we land: a bump, the last bar of the dance, and the hens are beside themselves
 *   10.9 – 11.5      the brakes
 *   11.3             a bag of seeds whistles up into the air
 *   12.0             we are there. What comes down again is the first round (`sow`)
 */
export const RIDE = {
  countdown: [0.1, 1.1, 2.1],
  coughs: [0.5, 1.4],
  engine: 2.2,
  go: COUNT,
  summer: 4.7,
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
  const { countdown, coughs, engine, go, summer, autumn, winter, slips, jump, land, brake, seeds, end } = RIDE;
  const inSpring = bars(0, 2, go, summer);
  const inSummer = bars(2, 2, summer, autumn);
  const inAutumn = bars(4, 2, autumn, winter);
  const inWinter = bars(6, 1, winter, jump);
  const aloft = land - jump;
  const home = bars(7, 1, land, land + 0.8);
  return [
    ...countdown.map((start, i) => strike("cowbell", 540, start, 0.22 + i * 0.03, 0.5)),
    // it doesn't want to: once it runs out of breath, and once there is a bang
    ...[0, 0.12, 0.27].map((at, i) => chug(coughs[0] + at, 0.19 - i * 0.04, 74 - i * 7)),
    air(coughs[0] + 0.3, 0.3, 0.13, [1300, 500], { swell: 0.05, shape: [0.6, 1, 0.5] }),
    ...[0, 0.1, 0.21, 0.35].map((at, i) => chug(coughs[1] + at, 0.19 - i * 0.025, 78 - i * 5)),
    puff(coughs[1] + 0.5, 0.12, 0.3, [2000, 300]),
    thump(coughs[1] + 0.5, 0.12, 0.1, 170, 62),
    // it does, faster and faster, and then twice on every beat of the dance
    ...strokes(engine, go - 0.02, 0.2, 0.1).map((at, i) => chug(at, 0.17, 66 + i * 2)),
    ...[inSpring, inSummer, inAutumn].flatMap(({ beat, halves }, season) =>
      times(16, (i) => chug(halves[0].start + (i * beat) / 2, i % 2 ? 0.05 : 0.095, 78 + season * 3)),
    ),
    says("horn", go, 0.09, 0.052, raised([0.94, 1, 1, 0.95], noteHz("G4"))),
    says("horn", go + 0.13, 0.24, 0.052, raised([0.94, 1, 1, 0.99, 0.95], noteHz("G4"))),

    ...strings(inSpring, 0.145),
    ...guitars(inSpring, 0.045),
    ...[0.32, 0.4, 0.48, 0.98, 1.05, 1.12, 1.19].map((at, i) =>
      tweet(go + at, 3100 + (i % 3) * 420, 4300 - (i % 2) * 700, 0.024, i < 3 ? -0.6 : 0.5),
    ),

    ...strings(inSummer, 0.145),
    ...fluted(inSummer, 0.05),
    ...basses(inSummer, 0.17),
    ...guitars(inSummer, 0.062),
    says("bees", summer + 0.05, autumn - summer - 0.1, 0.03, [205, 238, 222, 250, 226, 244, 215, 232, 205], {
      pan: [-0.8, 0.8],
    }),

    ...brass(inAutumn, 0.06),
    ...strings(inAutumn, 0.13),
    ...basses(inAutumn, 0.18),
    ...guitars(inAutumn, 0.05),
    gust(autumn - 0.1, 1.6, 0.2, [300, 520, 900, 640], [-0.9, 0.9]),
    ...leaves(autumn, 1.4, 0.07),

    ...inWinter.notes.flatMap((n) => [
      strike("chime", n.freq * 2, n.start, 0.1 * accent(n), 0.9),
      strike("cowbell", n.freq, n.start, 0.035 * accent(n), 0.4),
    ]),
    ...basses(inWinter, 0.13),
    gust(winter, 1.7, 0.1, [700, 900, 500], [0.6, -0.4]),
    ...strokes(winter, jump - 0.05, 0.12, 0.21).map((at, i) => chug(at, 0.12, 80 - i * 1.6)),
    ...slips.flatMap((at) => [
      says("engine", at, 0.36, 0.045, [28, 52, 60, 34], { shape: [0.6, 1, 0.8, 0.3] }),
      air(at, 0.32, 0.06, [1800, 3800], { swell: 0.05, shape: [0.5, 1, 0.6] }),
    ]),

    // up in the air, where the engine has nothing to pull
    air(jump - 0.1, 0.6, 0.18, [400, 2600], { swell: 0.2, shape: [1, 0.7, 0.3] }),
    says("engine", jump, aloft - 0.2, 0.04, [16, 44, 58, 62, 56, 42, 28], { shape: [0.9, 1, 0.75, 0.55, 0.4, 0.25] }),
    ...pluck(["D4", "F#4", "A4", "D5", "E5", "F#5", "A5", "D6"], 0.032, 1.1, 0.095, jump),
    { voice: "flute", freq: noteHz("A5"), start: jump + 0.1, dur: aloft - 0.18, gain: 0.05 },
    ...["D4", "A4", "E5"].map((n) => horn(noteHz(n), jump + 0.1, aloft, 0.026)),
    ...times(11, (i) =>
      strike("chime", noteHz(["D6", "A6", "E6", "F#6", "D7", "B6"][(i * 5) % 6]), jump + 0.22 + i * 0.085, 0.05, 0.6, {
        pan: dice(i, 3) * 1.6 - 0.8,
      }),
    ),
    { freq: 1500, to: 420, start: land - 0.3, dur: 0.3, gain: 0.03, swell: 0.06, shape: [0.6, 1] },

    // and down: a bump and a smaller one, and all the boards rattle
    thump(land, 0.28, 0.24, 130, 46),
    puff(land, 0.22, 0.3, [1500, 200]),
    thump(land + 0.25, 0.18, 0.12, 112, 52),
    ...[0.03, 0.07, 0.12, 0.16, 0.25, 0.29].map((at, i) =>
      strike("wood", 300 + dice(i, 1) * 420, land + at, 0.1 - i * 0.008, 0.12, { pan: dice(i, 2) * 1.6 - 0.8 }),
    ),
    ...strings(home, 0.15),
    ...basses(home, 0.17),
    ...brass(home, 0.045),
    cackle(land + 0.07, 0.034, 1.05, -0.7),
    cluck(land + 0.13, 0.03, 1.2, 0.6),
    cluck(land + 0.23, 0.03, 1.25, 0.6),
    cackle(land + 0.33, 0.034, 1.22, 0.7),
    cluck(land + 0.52, 0.03, 0.95, -0.5),
    cluck(land + 0.62, 0.028, 1, -0.4),
    cluck(land + 0.98, 0.022, 1.05, 0.1),
    says("brakes", brake[0], brake[1] - brake[0], 0.016, [1500, 1720, 1690, 1640, 1500, 1200]),
    ...strokes(brake[0], brake[1] + 0.2, 0.11, 0.2).map((at, i) => chug(at, 0.09 - i * 0.01, 78 - i * 3)),
    { freq: 520, to: 1750, start: seeds, dur: end - seeds, gain: 0.045, swell: 0.04, shape: [0.8, 1, 1, 0.7, 0.35] },
  ];
}

/* ---- the sequences ---- */

/** The prize for the fastest finger (farm/firstEngine.js): when its rooster flies up, stands on it, and crows. */
export const PRIZE = { flies: 0.1, lands: 0.56, crows: 0.74 };

/** The beginning of the dance, for a round that is over: two quick bars and the last chord. */
const refrain = bars(0, 2, 0, 1.48);
/** All of it, for the end of the evening. */
const LAST = 6.88;
const festival = { all: bars(0, 8, 0, LAST), flute: bars(2, 6, LAST / 4, LAST), full: bars(4, 4, LAST / 2, LAST) };

export const FARM_SEQUENCES = {
  // Knock on wood.
  select: [strike("wood", 860, 0, 0.16, 0.12)],
  // A seed falls into a tin, and hops.
  coin: [
    strike("tin", 1480, 0, 0.08, 0.2),
    strike("chime", noteHz("D6"), 0, 0.05, 0.2),
    strike("tin", 1976, 0.085, 0.1, 0.3),
    strike("chime", noteHz("G6"), 0.085, 0.1, 0.5),
    strike("tin", 2200, 0.15, 0.035, 0.2),
    strike("tin", 2350, 0.19, 0.018, 0.2),
  ],
  levelup: [
    ...pluck(["G4", "A4", "B4", "D5", "E5"], 0.06, 0.24, 0.095),
    ...pluck(["G5", "B5"], 0.012, 0.6, 0.107, 0.3),
  ],
  // Two shutters fly open, and in comes the light.
  reveal: [
    strike("wood", 560, 0, 0.14, 0.12, { pan: -0.4 }),
    strike("wood", 650, 0.06, 0.17, 0.12, { pan: 0.4 }),
    ...pluck(["G4", "D5", "G5", "B5"], 0.018, 0.65, 0.118, 0.1),
  ],
  correct: [
    ...pluck(["D5", "E5", "G5"], 0.075, 0.4, 0.14),
    strike("string", noteHz("B5"), 0.225, 0.15, 0.7),
    strike("chime", noteHz("D7"), 0.3, 0.06, 0.6),
  ],
  // The crow has seen it. It doesn't always say the same about it.
  wrong: [
    [caw(0, 0.2, [430, 540, 560, 530, 460]), caw(0.25, 0.33, [420, 520, 510, 450, 360])],
    [caw(0, 0.42, [400, 530, 550, 510, 440, 340])],
    [caw(0, 0.13, [450, 560, 520]), caw(0.17, 0.13, [450, 560, 520]), caw(0.35, 0.3, [420, 510, 490, 430, 340])],
  ],
  // The bell on the barn, by hand.
  timeup: times(4, (i) => strike("barnbell", 587, i * 0.27, i % 2 ? 0.17 : 0.21, i === 3 ? 1.5 : 0.6)),
  // A cow turns its head.
  buzz: [
    strike("cowbell", 540, 0, 0.36, 0.5),
    strike("cowbell", 565, 0.13, 0.28, 0.6),
    strike("cowbell", 540, 0.3, 0.09, 0.4),
  ],
  // This phone was the first. That has to be heard at once, because now somebody has to say the answer. The rooster
  // still has to get up there before he can tell the whole valley.
  first: [
    ...pluck(["D5", "G5"], 0.07, 0.4, 0.13),
    strike("chime", noteHz("D7"), 0.07, 0.06, 0.5),
    ...times(5, (i) => puff(PRIZE.flies + i * 0.09, 0.07, 0.17 - i * 0.015, [1700, 500], { swell: 0.02 })),
    thump(PRIZE.lands, 0.06, 0.07, 210, 120),
    ...cockcrow(PRIZE.crows),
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
  moo: [[moo(0, 0.75, 0.023)], [moo(0, 0.62, 0.021, 1.18)]],
  // A lark goes up.
  sparkle: [
    ...["D6", "G6", "B6", "D7"].map((n, i) => strike("chime", noteHz(n), i * 0.06, 0.065, 0.5)),
    ...times(6, (i) => tweet(0.2 + i * 0.075, 2700 + i * 130, 3700 + i * 180, 0.028, i % 2 ? 0.3 : -0.3, 0.06)),
  ],
  fanfare: [
    ...strings(refrain, 0.108),
    ...basses(refrain, 0.09),
    ...guitars(refrain, 0.033),
    ...brass(refrain, 0.022),
    ...tutti(1.48, 0.05, 0.7),
  ],
  // The strings begin, a flute joins in, and then everybody. And the last word …
  win: [
    ...strings(festival.all, 0.107),
    ...basses(festival.all, 0.112),
    ...guitars(festival.all, 0.038),
    ...fluted(festival.flute, 0.032),
    ...brass(festival.full, 0.03),
    ...claps(festival.full, 0.2),
    ...tutti(LAST * (15 / 16), 0.045, 0.65),
    moo(LAST + 0.15, 0.8, 0.027), // … is the cow's.
  ],
  launch: ride(),

  // A gust of wind sweeps through the valley and takes the leaves along: another season.
  warp: [
    gust(0, 1.05, 0.27, [230, 420, 800, 620], [-1, 0]),
    gust(0.35, 1.1, 0.34, [300, 620, 1100, 700], [-0.6, 0.6]),
    gust(0.8, 1.05, 0.25, [700, 900, 520, 260], [0, 1]),
    gust(0.1, 1.6, 0.24, [330, 480, 760, 820, 600, 420, 300], [-0.8, 0.8], 9), // it howls a little
    ...leaves(0.05, 1.75, 0.1),
  ],

  /**
   * How a round begins (farm/plantEngine.js), from the moment the seed has landed:
   *   0             it drops into the soil
   *   0.25 – 0.65   it is watered
   *   0.5 – 0.7     something stirs down there, and the earth crumbles
   *   0.7           the shoot breaks through
   *   0.7 0.88 1.04 the bud gets a size bigger …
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
