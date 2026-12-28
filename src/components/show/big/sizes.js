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
 * @property {{ask?: number, say?: number}} [lines] so many of each and no more, or it is time for a smaller size
 * @property {number} [cols] how many stand side by side
 * @property {boolean} [side] the question stands beside everything else, not above it
 * @property {number} [keep] there is only room for so many of them
 * @property {number} [names] so many rows of who said what (2 unless it says something else)
 * @property {boolean} [bare] without what isn't really needed
 * @property {boolean} [plain] the question without anything on its edge
 * @property {boolean} [broken] a word may be broken where there is no room for all of it
 * @property {number} [field] a field of the map is at least so wide
 * @property {number} [tile] a digit or letter of a puzzle
 * @property {number} [pic] how high a picture among hints is
 * @property {number} [share] so much of the width belongs to a question that has something beside it (percent)
 */

/** The same with other things different, one after the other. */
const each = (size, ...ways) => ways.map((way) => ({ ...size, ...way }));

const size = (ask, say, askLines, sayLines, more) => ({ ask, say, lines: { ask: askLines, say: sayLines }, ...more });

/** Texts that nobody has planned for: whatever it takes. */
const LAST = [size(48, 40), size(44, 40), size(40, 36), size(36, 32), size(32, 32), size(28, 28), size(24, 24)];

/** A question, and below it what was right. */
export const SPOKEN = [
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
];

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
export const introSizes = (wide) => (wide ? BESIDE_THE_GATE : BELOW_THE_GATE);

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

const BESIDE = { cols: 1, side: true };

/**
 * A question and its options.
 * @param {number} n how many there are
 * @param {boolean} wide the stage is about twice as wide as it is high
 * @returns {Size[]}
 */
export const optionSizes = (n, wide) =>
  once(`options ${n} ${wide}`, () => {
    const upright = n === 2 ? [2, 1] : [1, 2];
    const cols = (wide ? (n === 3 ? [3, 1] : n > 4 ? [2, 3] : [2]) : upright).map((cols) => ({ cols }));
    return [
      ...each(size(96, 60, 1, 1), ...cols),
      ...each(size(88, 60, 2, 1), ...cols),
      ...each(size(80, 56, 2, 1), ...cols),
      ...each(size(72, 56, 3, 1), ...cols),
      size(72, 52, 6, 1, BESIDE),
      ...each(size(64, 56, 3, 1), ...cols),
      ...each(size(64, 52, 3, 2), ...cols),
      ...each(size(64, 48, 4, 2), ...cols),
      size(64, 48, 7, 2, BESIDE),
      ...each(size(60, 48, 5, 2), ...cols, BESIDE),
      ...each(size(56, 44, 6, 2), ...cols, BESIDE),
      ...each(size(48, 40, 7, 3), ...cols, BESIDE),
      ...[
        [44, 36],
        [40, 34],
        [36, 32, { plain: true }],
        [32, 32, { plain: true }],
        [28, 28, { plain: true }],
        [24, 24, { plain: true }],
        [20, 20, { plain: true }],
      ].flatMap(([ask, say, more]) => each(size(ask, say, undefined, undefined, more), ...cols, BESIDE)),
    ];
  });

/** A question, the number it is about, and who said what. (On a wide stage the number is beside the track, not above it.) */
export const guessSizes = (wide) =>
  once(`guesses ${wide}`, () => {
    const all = (ask, askLines, tile, names, more) =>
      size(ask, ask > 64 ? 44 : 40, askLines, 1, { tile, names, ...more });
    const best = [all(88, 1, 184, 2), all(88, 1, 168, 1), all(80, 2, 168, 1), all(80, 2, 144, 1), all(72, 2, 144, 1)];
    return wide
      ? [
          ...best,
          all(72, 5, 144, 2, BESIDE),
          all(72, 5, 120, 1, BESIDE),
          all(64, 3, 120, 1),
          all(64, 6, 120, 1, BESIDE),
          ...[60, 56, 52, 48, 44, 40, 36, 32, 28, 24].map((ask) => all(ask, undefined, 104, 1, BESIDE)),
        ]
      : [
          ...best,
          all(72, 2, 120, 1),
          all(64, 3, 120, 1),
          all(64, 3, 96, 1),
          all(56, 3, 96, 1),
          all(52, 4, 96, 1),
          ...[52, 48, 44, 40, 36, 32, 28, 24].map((ask) => all(ask, undefined, 88, 1, { bare: true })),
        ];
  });

/** A question, a scale with two ends, and who stands where on it. */
export const scaleSizes = (wide) =>
  once(`scale ${wide}`, () => {
    const all = (ask, say, askLines, names, more) => size(ask, say, askLines, 2, { names, ...more });
    const best = [all(88, 44, 1, 2), all(88, 44, 1, 1), all(80, 44, 2, 1), all(72, 44, 2, 1)];
    return wide
      ? [
          ...best,
          all(72, 44, 5, 2, BESIDE),
          all(72, 44, 5, 1, BESIDE),
          all(64, 40, 3, 1),
          all(64, 40, 6, 1, BESIDE),
          ...[60, 56, 52, 48, 44].map((ask) => all(ask, 40, undefined, 1, BESIDE)),
          ...[44, 40, 36, 32, 28, 24].map((ask) => all(ask, 32, undefined, 0, BESIDE)),
        ]
      : [
          ...best,
          all(64, 40, 3, 1),
          all(56, 40, 3, 1),
          all(56, 40, 4, 0),
          all(52, 36, 4, 0),
          ...[48, 44, 40, 36, 32, 28, 24].map((ask) => all(ask, 32, undefined, 0)),
        ];
  });

/** A question whose answer is typed, maybe with the letters it is made of, and who knew it. */
export const typedSizes = (wide) =>
  once(`typed ${wide}`, () => {
    const all = (ask, say, askLines, sayLines, tile, names, more) =>
      size(ask, say, askLines, sayLines, { tile, names, ...more });
    const last = LAST.map((one) => ({ ...one, tile: 80, names: 1, ...(wide && BESIDE) }));
    return wide
      ? [
          all(96, 88, 1, 1, 144, 2),
          all(96, 88, 2, 1, 144, 1),
          all(88, 80, 2, 1, 128, 1),
          all(80, 72, 2, 1, 120, 1),
          all(80, 72, 4, 1, 128, 2, BESIDE),
          all(72, 64, 3, 2, 112, 1),
          all(72, 64, 5, 2, 112, 1, BESIDE),
          all(64, 60, 3, 2, 104, 1),
          all(64, 56, 6, 2, 104, 1, BESIDE),
          all(60, 52, 7, 3, 104, 1, BESIDE),
          all(56, 48, 8, 3, 104, 1, BESIDE),
          ...last,
        ]
      : [
          all(88, 80, 1, 1, 128, 2),
          all(88, 80, 2, 1, 128, 1),
          all(80, 72, 2, 1, 120, 1),
          all(72, 64, 3, 1, 112, 1),
          all(64, 60, 3, 2, 104, 1),
          all(60, 56, 4, 2, 96, 1),
          all(56, 48, 4, 2, 96, 1),
          all(52, 44, 5, 2, 88, 1),
          ...last,
        ];
  });

/** Something to look at or to listen to, and a question about it: beside it on a wide stage, otherwise above it. */
export const shownSizes = (wide) =>
  once(`shown ${wide}`, () => {
    const at = wide ? { side: true } : {};
    // (German has words that need half of a small stage for themselves)
    const more = wide ? [{ ...at, share: 48 }] : [];
    return [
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
      ].map(([ask, say]) => size(ask, say, undefined, undefined, wide ? { ...at, share: 54 } : at)),
    ];
  });

/** One hint after the other. When there are many, the first ones have to go. */
export const hintSizes = (wide) =>
  once(`hints ${wide}`, () => {
    const at = wide ? { side: true } : {};
    const ask = wide ? 72 : 64;
    const all = (say, pic, more) => size(ask, say, undefined, undefined, { ...at, pic, ...more });
    return [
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
      all(48, 260, { keep: 1 }),
      all(40, 200, { keep: 1 }),
      ...LAST.map((last) => ({ ...last, ...at, pic: 160, keep: 1 })),
    ];
  });

/** Clues on a table, all of them the same size. @param {number} n how many there will be */
export const clueSizes = (n, wide) =>
  once(`clues ${n} ${wide}`, () => {
    // (short words have more room in a row of four, long ones where there are two and two)
    const best = wide ? (n < 4 ? n : n < 7 ? 3 : 4) : 2;
    const ways = (wide && n === 4 ? [4, 2] : [best]).map((cols) => ({ cols }));
    const others = [...ways, { cols: Math.max(1, best - 1) }];
    return [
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
          [88, 72, 3, 40],
          [80, 64, 4, 40],
          [80, 64, 4, 36],
          [72, 64, 5, 40],
          [72, 64, 5, 36],
          [64, 60, 6, 40],
          [64, 60, 6, 36],
          [64, 60, 7, 33],
          [60, 56, 7, 33],
          [56, 52, 8, 32],
          [52, 48, undefined, 31],
          [48, 44, undefined, 30],
          [44, 40, undefined, 29],
          [40, 36, undefined, 28],
          [36, 32, undefined, 27],
          [32, 32, undefined, 26],
          [28, 28, undefined, 24],
          [24, 24, undefined, 22],
        ]
      : [
          [80, 72, 1, 36],
          [72, 64, 2, 35],
          [64, 60, 2, 34],
          [64, 60, 3, 32],
          [64, 60, 3, 29, plain],
          [60, 56, 3, 30, plain],
          [56, 52, 3, 30],
          [56, 52, 3, 29, plain],
          [52, 48, 3, 28, plain],
          [52, 48, 4, 25, plain],
          [48, 44, 3, 28, plain],
          [48, 44, 4, 24, plain],
          [44, 40, 5, 23, plain],
          [40, 36, 6, 22, plain],
          [36, 32, undefined, 21, plain],
          [32, 32, undefined, 20, plain],
          [28, 28, undefined, 18, plain],
          [24, 24, undefined, 16, plain],
        ];
    return list.map(([ask, say, lines, field, more]) => size(ask, say, lines, 2, { field, side: beside, ...more }));
  });

/**
 * A list with places that are named one by one. Where there isn't room for everything, the names stay and what is known
 * about them (`bare`) has to go.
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
    const all = (ask, say, askLines, sayLines, more) =>
      each(size(ask, say, askLines, sayLines, more), ...(ask < 64 ? ways : [ways[0]]));
    const plain = { bare: true, plain: true };
    return [
      ...all(80, 52, 1, 1),
      ...all(72, 48, 1, 1),
      ...all(64, 44, 1, 1),
      ...all(64, 44, 2, 1),
      ...all(64, 40, 2, 1),
      ...all(64, 40, 2, 2),
      ...all(64, 36, 2, 2),
      ...all(64, 40, 2, 1, bare),
      ...all(64, 36, 2, 2, bare),
      ...all(64, 34, 2, 2, bare),
      ...all(56, 36, 2, 2),
      ...all(56, 34, 2, 2),
      ...all(56, 36, 2, 2, bare),
      ...all(56, 34, 3, 2, bare),
      ...all(56, 34, 3, 2, plain),
      ...all(48, 34, 3, 2, plain),
      ...all(48, 32, 4, 2, plain),
      ...all(40, 32, undefined, 3, plain),
      ...all(32, 32, undefined, undefined, plain),
      ...all(28, 28, undefined, undefined, plain),
      ...all(24, 24, undefined, undefined, plain),
    ];
  });
};

/** A question and a heap of short answers. @param {number} n how many there are */
export const chipSizes = (n) =>
  once(`chips ${n > 14}`, () =>
    [
      ...(n > 14 ? [] : [[80, 60], [72, 60], [72, 56]]), // prettier-ignore
      [64, 56],
      [64, 52],
      [64, 48],
      [64, 44],
      [64, 40],
      [64, 36],
      [64, 32],
      [56, 32],
      [48, 32],
      [44, 32],
      [40, 32],
      [36, 32],
      [32, 32],
      [28, 28],
      [24, 24],
    ].map(([ask, say]) => size(ask, say)),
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
    ];
  });
