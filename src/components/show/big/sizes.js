/* ====================================================================
   HOW LARGE THINGS GET FOR VIEWERS
   --------------------------------------------------------------------
   Lists for Fit.jsx, from the largest to the smallest; the first one that
   has room for everything is taken. Somebody on a phone sees the stream at
   half its size or less: a question has 64 px if there is any way to do it,
   what there is to choose from 48 to 56, and nothing is below 32. Only the
   very last ones of each list are: for texts that would be cut off otherwise.

   All numbers are pixels on the screen. Pure.
   ==================================================================== */

/**
 * @typedef {object} Size
 * @property {number} ask the question's type
 * @property {number} say that of answers, hints, names
 * @property {number} [reply] that of what comes later, if it can't be as large as it would like to (withReplies)
 * @property {number} [large] an answer that is shorter than the question whose place it takes is so many times as large
 * @property {number} [note] that of what is behind the answer (withNotes)
 * @property {boolean} [silent] there is no room for that
 * @property {string} [later] see useFit
 * @property {{ask?: number, say?: number, reply?: number, note?: number}} [lines] so many of each and no more, or it is time
 *   for a smaller size
 * @property {number} [cols] how many stand side by side
 * @property {boolean} [side] the question stands beside everything else, not above it
 * @property {number} [keep] there is only room for so many of them
 * @property {number} [names] so many rows of who said what (2 unless it says something else)
 * @property {boolean} [bare] without what isn't really needed
 * @property {boolean} [plain] the question without anything on its edge
 * @property {boolean} [broken] a word may be broken where there is no room for all of it
 * @property {boolean} [open] without room for what will come: rather than ask in small type, the question gets smaller then
 * @property {number} [field] a field of the map is at least so wide
 * @property {number} [tile] a digit or letter of a puzzle
 * @property {number} [pic] how high a picture among hints is, or what else needs room of its own
 * @property {number} [share] so much of the width belongs to a question that has something beside it (percent)
 * @property {number} [was] and so much of it did before its answer needed more
 */

/** Two things fit side by side on a stage that is so wide for its height. @param {{w: number, h: number}} stage */
export const isWide = ({ w, h }) => w / h >= 1.85;

/** The same with other things different, one after the other. */
const each = (size, ...ways) => ways.map((way) => ({ ...size, ...way }));

const size = (ask, say, askLines, sayLines, more) => ({ ask, say, lines: { ask: askLines, say: sayLines }, ...more });

/** An answer in the place of the question: larger than that as long as it gets by with one line. */
const inItsPlace = (one) => [
  { ...one, large: 1.4, lines: { ...one.lines, reply: 1 } },
  { ...one, large: 1.2, reply: one.ask, lines: { ...one.lines, reply: 1 } },
  { ...one, reply: one.ask, lines: { ...one.lines, reply: one.lines.ask } },
];

const REPLIES = [80, 72, 64, 60, 56, 52, 48, 44, 40, 36, 34, 32];
/** Beside something else, a question has words like "What is it?" in mind. The answer may be a "Rechtsschutzversicherung": then
    so much of the width belongs to it (percent). */
const WIDER = 54;

/**
 * Nobody knows how long the answer will be while a question gets its size. Once it is out, whatever was there before stays
 * as it is, and only the answer looks for a size that it has room in. So behind every size there are the same ones with a
 * smaller answer, and only then a smaller question.
 * @param {Size[]} list
 * @param {"ask"|"say"|number} as how large the answer would like to be: as the question, whose place it takes; as whatever
 *   has a board of its own (rather a little smaller in one line than with a single word in the second one); or so large
 * @param {number} [least] in a column beside something else: before it gets smaller than this, the column gets wider
 */
const withReplies = (list, as, least = 0) =>
  list.flatMap((one) => {
    if (one.open) return [one];
    const most = one[as] ?? as;
    const smaller = REPLIES.filter((reply) => reply < most);
    const named = (reply, lines, more) => ({ ...one, ...more, reply, lines: { ...one.lines, reply: lines } });
    const inOneLine = as === "say" && [
      { ...one, lines: { ...one.lines, reply: 1 } },
      ...smaller.filter((reply) => reply >= Math.max(52, most * 0.7)).map((reply) => named(reply, 1)),
      ...(one.lines.say === 1 ? [] : [named(most, one.lines.say)]),
    ];
    const inLines = (reply, more) => named(reply, reply > 60 ? 2 : reply > 44 ? 3 : undefined, more);
    const narrow = one.side && least && one.share < WIDER;
    return [
      ...(inOneLine || (as === "ask" ? inItsPlace(one) : [one])),
      ...smaller.filter((reply) => !narrow || reply >= least).map((reply) => inLines(reply)),
      ...(narrow ? [most, ...smaller].map((reply) => inLines(reply, { share: WIDER, was: one.share })) : []),
    ];
  });

/**
 * Maybe there is something to know about the answer (Note.jsx). Once that is out, nothing gets smaller for it any more: a
 * second row of names makes room for it, or else the host will have to tell it. But if it is known from the start that there
 * is a note, the question leaves room for it, as long as it has its 64 pixels.
 * @param {Size[]} list
 * @param {boolean} noted there is one, and there is something in its place already (NoteToCome)
 */
const withNotes = (list, noted) => {
  const named = (one) => {
    const said = (note, more) => ({ ...one, ...more, note, later: "note" });
    return [
      one,
      said(32),
      ...(one.names > 1 ? [36, 32].map((note) => said(note, { names: one.names - 1 })) : []),
      { ...one, silent: true, later: "note" },
    ];
  };
  if (!noted) return list.flatMap(named);
  const roomy = list.filter((one) => one.ask >= 64 && !one.open);
  return [...roomy.flatMap(named), ...list.map((one) => ({ ...one, silent: true }))];
};

/** Texts that nobody has planned for: whatever it takes. */
const LAST = [size(48, 40), size(44, 40), size(40, 36), size(36, 32), size(32, 32), size(28, 28), size(24, 24)];

/** A question, and below it what was right. */
export const SPOKEN = withReplies(
  [
    size(104, 88, 1, 1),
    size(96, 80, 2, 1),
    size(88, 80, 2, 1),
    size(80, 72, 3, 1),
    size(72, 64, 3, 2),
    size(64, 60, 4, 2),
    size(60, 56),
    size(56, 52),
    size(52, 48),
    ...LAST,
  ],
  "say",
);

const bare = { bare: true };
const broken = { broken: true };

/** What a round is called, how it is played, and what a chat does in it. Below it there are its rules and the way the quiz
    takes, if there is room for both, or only the rules (`keep`), or nothing. Beside the gate … */
const BESIDE_THE_GATE = [
  ...each(size(104, 48, 1, 1), {}, { keep: 1 }),
  ...each(size(96, 48, 1, 1), {}, { keep: 1 }),
  ...each(size(88, 44, 1, 2), {}, { keep: 1 }),
  ...each(size(80, 44, 2, 2), {}, { keep: 1 }),
  ...each(size(72, 44, 2, 2), {}, { keep: 1 }, bare),
  ...each(size(64, 44, 2, 2), { keep: 1 }, bare),
  ...each(size(64, 40, 3, 3), { keep: 1 }, bare),
  size(56, 40, 3, 3, bare),
  ...LAST.map((last) => ({ ...last, ...bare })),
];
/** … or below it (`pic` = so much of the height belongs to the gate, at least). */
const BELOW_THE_GATE = [
  size(88, 48, 1, 1, { pic: 272 }),
  size(80, 44, 2, 1, { pic: 240 }),
  size(80, 44, 2, 2, { pic: 208 }),
  ...each(size(72, 44, 2, 2, { pic: 176 }), {}, bare),
  ...each(size(64, 40, 2, 2, { pic: 144 }), {}, bare),
  size(64, 40, 3, 3, { pic: 112, ...bare }),
  ...LAST.map((last) => ({ ...last, pic: 96, ...bare })),
];

/**
 * How high a place the gate itself needs. (It stands a little above the lower edge.)
 * @param {number} high how high the edition says it is: a portal, a present, a plant
 * @param {number} reach how high its canvas is, with everything that flies around in there
 * @param {boolean} whole there is room for that as well. Otherwise there has to be room for what stays, and that is more
 *   than the present itself: what the round is about hovers above it, at two thirds of the canvas.
 */
export const gateNeeds = (high, reach, whole) =>
  whole ? Math.max(high / 0.78, reach / 1.05) : Math.max(high / 0.95, reach / 1.44);

/** The names of the categories, above the tiles of a jeopardy board. */
export const CATEGORIES = [
  [48, 1],
  [44, 1],
  [44, 2],
  [40, 2],
  [36, 2],
  [32, 2],
  [32, 3],
  [28, 3],
  [32, 3, broken],
  [28, 3, broken],
  [24, 4, broken],
  [20, undefined, broken],
].map(([say, lines, more]) => size(say, say, undefined, lines, more));

const memo = new Map();
const once = (key, make) => memo.get(key) ?? memo.set(key, make()).get(key);

/** @param {boolean} wide @param {boolean} plays for somebody who plays, the rules are worth more than large type */
export const introSizes = (wide, plays) =>
  once(`intro ${wide} ${plays}`, () => {
    const list = wide ? BESIDE_THE_GATE : BELOW_THE_GATE;
    return plays ? list.toSorted((a, b) => !!a.bare - !!b.bare) : list;
  });

/** A name or a sentence that has room for one line, or for two small ones. @param {number} most the largest type */
export const lineSizes = (most) =>
  once(`line ${most}`, () => {
    const smaller = (list) => list.filter((say) => say < most);
    return [
      ...[most, ...smaller([48, 44, 40, 36, 32])].map((say) => [say, 1]),
      ...smaller([32, 30, 28, 26]).flatMap((say) => [
        [say, 2],
        [say - 2, 1],
      ]),
      // (names of channels are often one long word)
      ...smaller([28, 24, 20]).map((say) => [say, 2, broken]),
      [16, undefined, broken],
    ].map(([say, lines, more]) => size(say, say, undefined, lines, more));
  });

const BESIDE = { cols: 1, side: true, share: 40 };
/** On a wide stage: long words need all of the width, and many short ones more of the height. */
const BOTH_WAYS = [{}, BESIDE];
const open = { open: true };

/**
 * A question and its options. More than four of them are only large enough if the question has nothing on its edge.
 * @param {number} n how many there are
 * @param {boolean} wide the stage is about twice as wide as it is high
 * @param {boolean} [noted] see withNotes
 * @returns {Size[]}
 */
export const optionSizes = (n, wide, noted = false) =>
  once(`options ${n} ${wide} ${noted}`, () => {
    const many = n > 4;
    const upright = n === 2 || many ? [2, 1] : [1, 2];
    const cols = (wide ? (n === 3 ? [3, 1] : many ? [2, 3] : [2, 1]) : upright).map((cols) => ({ cols }));
    const beside = [BESIDE, { ...BESIDE, share: 54 }]; // (for a long word in the question, or for one in the options)
    const below = many ? [...cols, ...cols.map((one) => ({ ...one, plain: true }))] : cols;
    const all = [...below, ...beside];
    const list = [
      ...each(size(96, 60, 1, 1), ...cols),
      ...each(size(88, 60, 2, 1), ...cols),
      ...each(size(80, 56, 2, 1), ...cols),
      ...each(size(72, 56, 3, 1), ...cols),
      ...each(size(72, 52, 6, 1), ...beside),
      ...each(size(64, 56, 3, 1), ...cols),
      ...each(size(64, 52, 3, 2), ...cols),
      ...each(size(64, 48, 4, 2), ...below),
      ...each(size(64, 48, 7, 2), ...beside),
      ...each(size(60, 48, 5, 2), ...all),
      ...each(size(60, 44, 5, 2), ...all),
      ...each(size(56, 44, 6, 2), ...all),
      ...each(size(56, 40, 6, 2), ...all),
      ...each(size(52, 40, 7, 2), ...all),
      ...each(size(48, 40, 7, 3), ...all),
      ...[
        [44, 36],
        [40, 34],
        [36, 32, { plain: true }],
        [32, 32, { plain: true }],
        [28, 28, { plain: true }],
        [24, 24, { plain: true }],
        [20, 20, { plain: true }],
      ].flatMap(([ask, say, more]) => each(size(ask, say, undefined, undefined, more), ...cols, ...beside)),
    ];
    return withNotes(list, noted);
  });

/** A question, the number it is about, and who said what. (On a wide stage the number is beside the track, not above it.) */
export const guessSizes = (wide, noted = false) =>
  once(`guesses ${wide} ${noted}`, () => {
    const all = (ask, askLines, tile, names, more) =>
      size(ask, ask > 64 ? 44 : 40, askLines, 1, { tile, names, ...more });
    const best = [all(88, 1, 184, 2), all(88, 1, 168, 1), all(80, 2, 168, 1), all(80, 2, 144, 1), all(72, 2, 144, 1)];
    return withNotes(
      wide
        ? [
            ...best,
            all(72, 5, 144, 2, BESIDE),
            all(72, 5, 120, 1, BESIDE),
            all(64, 3, 120, 1),
            all(64, 4, 104, 1),
            all(64, 6, 120, 1, BESIDE),
            ...each(all(64, undefined, 104, 1, open), ...BOTH_WAYS),
            ...[60, 56, 52, 48, 44, 40, 36, 32, 28, 24].flatMap((ask) =>
              each(all(ask, undefined, 104, 1), ...BOTH_WAYS),
            ),
          ]
        : [
            ...best,
            all(72, 2, 120, 1),
            all(64, 3, 120, 1),
            all(64, 3, 96, 1),
            all(64, undefined, 96, 1, open),
            all(56, 3, 96, 1),
            all(52, 4, 96, 1),
            ...[52, 48, 44, 40, 36, 32, 28, 24].map((ask) => all(ask, undefined, 88, 1, { bare: true })),
          ],
      noted,
    );
  });

/** A question, a scale with two ends, and who stands where on it. */
export const scaleSizes = (wide, noted = false) =>
  once(`scale ${wide} ${noted}`, () => {
    const all = (ask, say, askLines, names, more) => size(ask, say, askLines, 2, { names, ...more });
    const best = [all(88, 44, 1, 2), all(88, 44, 1, 1), all(80, 44, 2, 1), all(72, 44, 2, 1)];
    return withNotes(
      wide
        ? [
            ...best,
            all(72, 44, 5, 2, BESIDE),
            all(72, 44, 5, 1, BESIDE),
            all(64, 40, 4, 1),
            all(64, 40, 6, 1, BESIDE),
            ...each(all(64, 40, undefined, 1, open), ...BOTH_WAYS),
            ...[60, 56, 52, 48, 44].flatMap((ask) => each(all(ask, 40, undefined, 1), ...BOTH_WAYS)),
            ...[44, 40, 36, 32, 28, 24].flatMap((ask) => each(all(ask, 32, undefined, 0), ...BOTH_WAYS)),
          ]
        : [
            ...best,
            all(64, 40, 3, 1),
            all(64, 40, undefined, 1, open),
            all(56, 40, 3, 1),
            all(56, 40, 4, 0),
            all(52, 36, 4, 0),
            ...[48, 44, 40, 36, 32, 28, 24].map((ask) => all(ask, 32, undefined, 0)),
          ],
      noted,
    );
  });

/** A question whose answer is typed, maybe with the letters it is made of, and who knew it. */
export const typedSizes = (wide, noted = false) =>
  once(`typed ${wide} ${noted}`, () => {
    const all = (ask, say, askLines, sayLines, tile, names, more) =>
      size(ask, say, askLines, sayLines, { tile, names, ...more });
    const last = LAST.flatMap((one) => each({ ...one, tile: 80, names: 1 }, ...(wide ? BOTH_WAYS : [{}])));
    const list = wide
      ? [
          all(96, 88, 1, 1, 144, 2),
          all(96, 88, 2, 1, 144, 1),
          all(88, 80, 2, 1, 128, 1),
          all(80, 72, 2, 1, 120, 1),
          all(80, 72, 4, 1, 128, 2, BESIDE),
          all(72, 64, 3, 2, 112, 1),
          all(72, 64, 5, 2, 112, 1, BESIDE),
          all(64, 60, 3, 2, 104, 1),
          all(64, 56, 4, 2, 88, 1),
          all(64, 56, 6, 2, 104, 1, BESIDE),
          ...each(all(64, 56, undefined, 2, 88, 1, open), ...BOTH_WAYS),
          ...each(all(60, 52, 7, 3, 88, 1), ...BOTH_WAYS),
          ...each(all(56, 48, 8, 3, 88, 1), ...BOTH_WAYS),
          ...last,
        ]
      : [
          all(88, 80, 1, 1, 128, 2),
          all(88, 80, 2, 1, 128, 1),
          all(80, 72, 2, 1, 120, 1),
          all(72, 64, 3, 1, 112, 1),
          all(64, 60, 3, 2, 104, 1),
          all(64, 56, undefined, 2, 96, 1, open),
          all(60, 56, 4, 2, 96, 1),
          all(56, 48, 4, 2, 96, 1),
          all(52, 44, 5, 2, 88, 1),
          ...last,
        ];
    return withNotes(withReplies(list, "say"), noted);
  });

/**
 * Something to look at or to listen to, and a question about it: beside it on a wide stage, otherwise above it.
 * @param {boolean} wide
 * @param {boolean} asked it is a question of its own, so the answer doesn't take its place
 */
export const shownSizes = (wide, asked) =>
  once(`shown ${wide} ${asked}`, () => {
    const at = wide ? { side: true, share: 39 } : {};
    // (German has words that need half of a small stage for themselves)
    const more = wide ? [{ ...at, share: 48 }] : [];
    const list = [
      size(80, 72, wide ? 3 : 1, 1, at),
      size(72, 64, wide ? 4 : 2, wide ? 2 : 1, at),
      size(64, 60, wide ? 5 : 3, 2, at),
      size(64, 56, wide ? 6 : 3, 2, at),
      ...more.map((way) => size(64, 56, 5, 2, way)),
      size(60, 52, undefined, 2, at),
      ...more.map((way) => size(60, 52, 6, 2, way)),
      ...[
        [56, 48],
        [52, 44],
        [48, 40],
        [44, 40],
        [40, 36],
        [36, 32],
        [32, 32],
        [28, 28],
        [24, 24],
      ].map(([ask, say]) => size(ask, say, undefined, undefined, wide ? { ...at, share: WIDER } : at)),
    ];
    return withReplies(list, asked ? "say" : "ask", 56);
  });

/** One hint after the other. When there are many, the first ones have to go. */
export const hintSizes = (wide) =>
  once(`hints ${wide}`, () => {
    const at = wide ? { side: true, share: 37 } : {};
    const ask = wide ? 72 : 64;
    const all = (say, pic, more) => size(ask, say, undefined, undefined, { ...at, pic, ...more });
    const list = [
      all(60, 300),
      all(56, 260),
      all(52, 220),
      all(48, 200),
      all(48, 220, { keep: 4 }),
      all(44, 180, { keep: 4 }),
      all(48, 220, { keep: 3 }),
      all(44, 180, { keep: 3 }),
      all(48, 240, { keep: 2 }),
      all(44, 180, { keep: 2 }),
      all(40, 160, { keep: 2 }),
      all(40, 140, { keep: 2 }),
      all(48, 260, { keep: 1 }),
      all(40, 200, { keep: 1 }),
      ...LAST.map((last) => ({ ...last, ...at, pic: 160, keep: 1 })),
    ];
    return withReplies(list, "ask", 56);
  });

/** Clues on a table, all of them the same size. @param {number} n how many there will be */
export const clueSizes = (n, wide) =>
  once(`clues ${n} ${wide}`, () => {
    // (short words have more room in a row of four, long ones where there are two and two)
    const best = wide ? (n < 4 ? n : n < 7 ? 3 : 4) : 2;
    const ways = (wide && n === 4 ? [4, 2] : [best]).map((cols) => ({ cols }));
    const others = [...ways, { cols: Math.max(1, best - 1) }];
    const list = [
      [80, 72],
      [72, 64],
      [72, 56],
      [64, 52],
      [64, 48],
      [64, 44],
      [64, 40],
      [56, 36],
      [48, 34],
      [44, 32, { plain: true }],
      [40, 32, { plain: true }],
      [32, 32, { plain: true }],
      [32, 28, { plain: true }],
      [32, 24, { plain: true }],
    ].flatMap(([ask, say, more]) =>
      each(size(ask, say, ask > 48 ? 1 : undefined, undefined, more), ...(say < 40 ? others : ways)),
    );
    return withReplies(list, "ask");
  });

/**
 * A map with 24 fields side by side, and what is asked about it. Both of them want all the room there is: nobody can name a
 * field that they can't read, nor answer a question they can't read.
 * @param {boolean} beside the question stands beside the map, not above it
 */
export const mapSizes = (beside) =>
  once(`map ${beside}`, () => {
    const plain = { plain: true };
    const list = beside
      ? [
          [88, 3, 40],
          [80, 4, 40],
          [80, 4, 36],
          [72, 5, 40],
          [72, 5, 36],
          [64, 6, 40],
          [64, 6, 36],
          [64, 7, 33],
          [60, 7, 33],
          [56, 8, 32],
          [52, undefined, 31],
          [48, undefined, 30],
          [44, undefined, 29],
          [40, undefined, 28],
          [36, undefined, 27],
          [32, undefined, 26],
          [28, undefined, 24],
          [24, undefined, 22],
        ]
      : [
          [80, 1, 36],
          [72, 2, 35],
          [64, 2, 34],
          [64, 3, 32],
          [64, 3, 29, plain],
          [60, 3, 30, plain],
          [56, 3, 30],
          [56, 3, 29, plain],
          [52, 3, 28, plain],
          [52, 4, 25, plain],
          [48, 3, 28, plain],
          [48, 4, 24, plain],
          [44, 5, 23, plain],
          [40, 6, 22, plain],
          [36, undefined, 21, plain],
          [32, undefined, 20, plain],
          [28, undefined, 18, plain],
          [24, undefined, 16, plain],
        ];
    return withReplies(
      list.map(([ask, lines, field, more]) => size(ask, ask, lines, undefined, { field, side: beside, ...more })),
      "ask",
    );
  });

/** Names that are too long for their places: the type of all of them, and in how many lines. */
const NAMES = [
  [48, 1],
  [44, 1],
  [40, 1],
  [36, 1],
  [40, 2],
  [36, 2],
  [34, 2],
  [32, 2],
];

/**
 * A list with places that are named one by one. Where there isn't room for everything, the names stay and what is known
 * about them (`bare`) has to go, and then the question has to get smaller: once they are out, it is about the names.
 * @param {number} n how many there are
 * @param {number} shape the stage is so many times as wide as it is high
 */
export const listSizes = (n, shape) => {
  const broad = shape > 2.4;
  const wide = shape > 1.5;
  return once(`list ${n} ${broad} ${wide}`, () => {
    // (always the same number of columns if there is any way to do it: a place that somebody has found stays where it is)
    const best = broad ? (n > 12 ? 4 : n > 6 ? 3 : 2) : n > 12 ? 3 : wide || n > 5 ? 2 : 1;
    const ways = [best, best > 1 ? best - 1 : 2].map((cols) => ({ cols, rows: Math.ceil(n / cols) }));
    // `say` is what every place has room for from the start, before anything is known about any of them.
    const all = (ask, say, askLines, more) =>
      each(size(ask, say, askLines, undefined, more), ...(ask < 64 ? ways : [ways[0]])).flatMap((one) => {
        const named = (reply, lines, less) => ({ ...one, ...less, reply, lines: { ...one.lines, reply: lines } });
        return [
          { ...one, lines: { ...one.lines, reply: 1 } },
          ...NAMES.filter(([reply]) => reply < say).map(([reply, lines]) => named(reply, lines)),
          ...NAMES.filter(([reply]) => reply < 44).map(([reply, lines]) => named(reply, lines, bare)),
          ...(ask > 48 ? [] : [30, 28].map((reply) => named(reply, 2, bare))),
        ];
      });
    const plain = { plain: true };
    return [
      ...all(80, 52, 1),
      ...all(72, 48, 1),
      ...all(64, 44, 1),
      ...all(64, 44, 2),
      ...all(64, 40, 2),
      ...all(64, 36, 2),
      ...all(56, 36, 2),
      ...all(56, 34, 3),
      ...all(56, 34, 3, plain),
      ...all(48, 34, 3, plain),
      ...all(48, 32, 4, plain),
      ...all(40, 32, undefined, plain),
      ...[32, 28, 24].flatMap((px) => each(size(px, px, undefined, undefined, { ...plain, ...bare }), ...ways)),
    ];
  });
};

/**
 * A question and a heap of short answers. In the end there are all of them, so a question is only larger than it has to be
 * if there will be room for them, too (`pic`).
 * @param {boolean} many so many that nobody will read each of them: they may be a little smaller than usual
 */
export const chipSizes = (many) =>
  once(`chips ${many}`, () =>
    [
      [80, 999],
      [72, 999],
      [64, many ? 240 : 84],
      [56, 0],
      [48, 0],
      [40, 0],
    ].flatMap(([ask, pic]) => {
      const least = ask === 40 ? 20 : many ? 28 : 32;
      const replies = [56, 52, 48, 44, 40, 36, 34, 32, 28, 24, 20].filter((reply) => reply >= least);
      return [undefined, ...replies].map((reply) => size(ask, 60, undefined, undefined, { pic, reply }));
    }),
  );

/** The newest guess at a character, and as many of those before it as there is room for. */
export const traitSizes = (wide) =>
  once(`traits ${wide}`, () => {
    const more = [5, 4, 3, 2, 1].map((keep) => ({ keep }));
    const none = { bare: true, keep: 1 };
    return [
      ...each(size(72, 44, wide ? 3 : 1, 1), ...more),
      ...each(size(64, 40, wide ? 4 : 2, 2), ...more, none),
      ...each(size(64, 36, wide ? 5 : 2, 2), ...more, none),
      ...each(size(56, 36, undefined, 2), ...more, none),
      size(48, 34, undefined, 2, none),
      ...LAST.map((last) => ({ ...last, say: 32, ...none })),
    ].flatMap(inItsPlace);
  });
